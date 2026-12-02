"use client";

import { useState } from "react";
import Image from "next/image";
import { Scissors } from "lucide-react";

function companyInitials(name?: string | null): string | null {
  const trimmed = name?.trim();
  if (!trimmed) return null;
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function CompanyAvatar({
  url,
  name,
  variant = "default",
}: {
  url?: string | null;
  name?: string | null;
  variant?: "default" | "on-gradient";
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const src = url?.trim();
  const initials = companyInitials(name);
  const onGradient = variant === "on-gradient";

  return (
    <span
      aria-hidden="true"
      className={
        onGradient
          ? "flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-0 ring-0 bg-accent text-xs font-semibold text-accent-ink"
          : "flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border-subtle bg-accent text-xs font-semibold text-accent-ink shadow-xs"
      }
    >
      {src && src !== failedUrl ? (
        <Image
          src={src}
          alt=""
          width={36}
          height={36}
          unoptimized
          className={
            onGradient
              ? "size-full rounded-full object-cover"
              : "size-full object-cover"
          }
          onError={() => setFailedUrl(src)}
        />
      ) : initials ? (
        <span>{initials}</span>
      ) : (
        <Scissors className="size-4" />
      )}
    </span>
  );
}
