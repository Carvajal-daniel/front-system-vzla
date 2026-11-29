"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { ApiError, apiRequest } from "@/lib/api-client";

export type AiDescriptionContext =
  | "service"
  | "product"
  | "package"
  | "club_plan"
  | "promotion";

interface AiDescriptionButtonProps {
  title: string;
  context: AiDescriptionContext;
  onGenerated: (description: string) => void;
  price?: number;
  durationMinutes?: number;
  category?: string;
  locale?: string;
}

export function AiDescriptionButton({
  title,
  context,
  onGenerated,
  price,
  durationMinutes,
  category,
  locale = "pt-BR",
}: AiDescriptionButtonProps) {
  const [generating, setGenerating] = useState(false);
  const trimmedTitle = title.trim();

  const handleGenerate = async () => {
    if (trimmedTitle.length < 3 || generating) return;
    setGenerating(true);
    try {
      const res = await apiRequest<{ description: string }>("/v1/ai/generate-description", {
        method: "POST",
        auth: true,
        body: {
          title: trimmedTitle,
          context,
          ...(typeof durationMinutes === "number" && Number.isFinite(durationMinutes) && durationMinutes >= 5
            ? { durationMinutes: Math.round(durationMinutes) }
            : {}),
          ...(typeof price === "number" && Number.isFinite(price) && price >= 0 ? { price } : {}),
          ...(category?.trim() ? { category: category.trim() } : {}),
        },
      });
      if (res?.description) {
        onGenerated(res.description);
        toast.success(
          locale === "es" ? "¡Descripción generada con IA!" : "Descrição gerada com IA!",
        );
      }
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : locale === "es"
            ? "No se pudo generar la descripción con IA."
            : "Não foi possível gerar a descrição com IA.",
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <button
      type="button"
      disabled={trimmedTitle.length < 3 || generating}
      onClick={() => void handleGenerate()}
      title={
        trimmedTitle.length < 3
          ? locale === "es"
            ? "Escribe un título de al menos 3 caracteres para usar la IA"
            : "Digite um título com pelo menos 3 caracteres para usar a IA"
          : undefined
      }
      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-2.5 py-1 text-[11px] font-semibold text-accent transition-colors hover:bg-accent/20 disabled:cursor-not-allowed disabled:opacity-45"
    >
      {generating ? (
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
      ) : (
        <Sparkles className="h-3 w-3" aria-hidden="true" />
      )}
      <span>
        {generating
          ? locale === "es"
            ? "Generando..."
            : "Gerando..."
          : locale === "es"
            ? "Gerar con IA"
            : "Gerar com IA"}
      </span>
    </button>
  );
}
