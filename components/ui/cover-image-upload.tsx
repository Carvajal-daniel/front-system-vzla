"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { ImagePlus, Loader2, RefreshCw, Trash2, UploadCloud } from "lucide-react";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const TARGET_WIDTH = 960;
const TARGET_HEIGHT = 540;

export interface ProcessedCoverFile {
  blob: Blob;
  filename: string;
  previewUrl: string;
}

export interface CoverImageUploadLabels {
  label: string;
  dropHint: string;
  formatHint: string;
  replace: string;
  remove: string;
  optimizing: string;
  uploading: string;
  invalidFormat: string;
  fileTooLarge: string;
  processError: string;
}

export interface CoverImageUploadProps {
  id?: string;
  /** URL já persistida ou preview atual exibido no componente. */
  previewUrl: string | null;
  disabled?: boolean;
  uploading?: boolean;
  labels: CoverImageUploadLabels;
  onSelect: (processed: ProcessedCoverFile) => void;
  onRemove: () => void;
}

/**
 * Redimensiona e comprime a imagem de capa no cliente para proporção 16:9 (960x540)
 * com recorte centralizado (cover), reduzindo banda e tempo de upload.
 */
function optimizeCoverImage(file: File): Promise<{ blob: Blob; filename: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Invalid image"));
    };

    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = TARGET_WIDTH;
        canvas.height = TARGET_HEIGHT;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Canvas unavailable"));
          return;
        }

        const scale = Math.max(TARGET_WIDTH / img.width, TARGET_HEIGHT / img.height);
        const drawWidth = img.width * scale;
        const drawHeight = img.height * scale;
        const offsetX = (TARGET_WIDTH - drawWidth) / 2;
        const offsetY = (TARGET_HEIGHT - drawHeight) / 2;

        ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
        URL.revokeObjectURL(objectUrl);

        canvas.toBlob(
          (webpBlob) => {
            if (webpBlob && webpBlob.type === "image/webp" && webpBlob.size > 0) {
              resolve({ blob: webpBlob, filename: "plan-cover.webp" });
              return;
            }
            canvas.toBlob(
              (jpegBlob) => {
                if (!jpegBlob || jpegBlob.size === 0) {
                  reject(new Error("Compression failed"));
                  return;
                }
                resolve({ blob: jpegBlob, filename: "plan-cover.jpg" });
              },
              "image/jpeg",
              0.84,
            );
          },
          "image/webp",
          0.84,
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.src = objectUrl;
  });
}

export function CoverImageUpload({
  id = "cover-image-upload",
  previewUrl,
  disabled = false,
  uploading = false,
  labels,
  onSelect,
  onRemove,
}: CoverImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const ownedObjectUrlRef = useRef<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      if (ownedObjectUrlRef.current) {
        URL.revokeObjectURL(ownedObjectUrlRef.current);
        ownedObjectUrlRef.current = null;
      }
    };
  }, []);

  const isBusy = disabled || uploading || optimizing;

  async function processFile(file: File) {
    setError("");
    if (!ALLOWED_TYPES.has(file.type)) {
      setError(labels.invalidFormat);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError(labels.fileTooLarge);
      return;
    }

    setOptimizing(true);
    try {
      const { blob, filename } = await optimizeCoverImage(file);
      if (ownedObjectUrlRef.current) {
        URL.revokeObjectURL(ownedObjectUrlRef.current);
      }
      const nextPreviewUrl = URL.createObjectURL(blob);
      ownedObjectUrlRef.current = nextPreviewUrl;
      onSelect({ blob, filename, previewUrl: nextPreviewUrl });
    } catch {
      setError(labels.processError);
    } finally {
      setOptimizing(false);
    }
  }

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || isBusy) return;
    void processFile(file);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!isBusy) setDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (isBusy) return;
    const file = event.dataTransfer.files?.[0];
    if (file) void processFile(file);
  }

  function handleRemove() {
    if (isBusy) return;
    setError("");
    if (ownedObjectUrlRef.current) {
      URL.revokeObjectURL(ownedObjectUrlRef.current);
      ownedObjectUrlRef.current = null;
    }
    onRemove();
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="flex items-center gap-1.5 text-sm font-medium text-ink">
          <ImagePlus className="size-4 text-accent" aria-hidden="true" />
          <span>{labels.label}</span>
        </label>
        {previewUrl && !isBusy && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-border-strong hover:bg-subtle"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              {labels.replace}
            </button>
            <button
              type="button"
              onClick={handleRemove}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-1 text-xs font-medium text-[var(--status-danger-ink)] transition-opacity hover:opacity-90"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              {labels.remove}
            </button>
          </div>
        )}
      </div>

      <input
        id={id}
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={isBusy}
        onChange={handleInputChange}
        className="sr-only"
      />

      {previewUrl ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={[
            "relative aspect-[16/9] w-full overflow-hidden rounded-xl border bg-subtle transition-colors",
            dragging ? "border-accent ring-2 ring-accent/30" : "border-border-subtle",
          ].join(" ")}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt={labels.label}
            className="h-full w-full object-cover"
          />
          {(optimizing || uploading) && (
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/55 text-xs font-semibold text-white backdrop-blur-[2px]">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>{uploading ? labels.uploading : labels.optimizing}</span>
            </div>
          )}
        </div>
      ) : (
        <div
          role="button"
          tabIndex={isBusy ? -1 : 0}
          aria-disabled={isBusy}
          onClick={() => {
            if (!isBusy) inputRef.current?.click();
          }}
          onKeyDown={(event) => {
            if (!isBusy && (event.key === "Enter" || event.key === " ")) {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={[
            "flex min-h-32 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-5 text-center transition-colors",
            isBusy ? "cursor-not-allowed opacity-60" : "cursor-pointer",
            dragging
              ? "border-accent bg-accent-soft/60"
              : "border-border-strong bg-subtle/40 hover:border-accent/70 hover:bg-subtle/70",
          ].join(" ")}
        >
          {optimizing || uploading ? (
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <Loader2 className="size-4 animate-spin text-accent" aria-hidden="true" />
              <span>{uploading ? labels.uploading : labels.optimizing}</span>
            </div>
          ) : (
            <>
              <span className="flex size-10 items-center justify-center rounded-xl border border-border-subtle bg-surface text-accent shadow-xs">
                <UploadCloud className="size-5" aria-hidden="true" />
              </span>
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-ink sm:text-sm">{labels.dropHint}</p>
                <p className="text-[11px] text-ink-muted">{labels.formatHint}</p>
              </div>
            </>
          )}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--status-danger-ink)]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
