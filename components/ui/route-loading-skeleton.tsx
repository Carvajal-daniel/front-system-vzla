import { Skeleton } from "@/components/ui/skeleton";

export interface RouteLoadingSkeletonProps {
  variant?: "owner" | "collaborator";
}

/**
 * Placeholder animado de cards skeleton compartilhado entre a transição imediata
 * no <main> dos shells e os arquivos loading.tsx, garantindo continuidade visual.
 */
export function RouteLoadingSkeleton({
  variant = "owner",
}: RouteLoadingSkeletonProps) {
  const isCollaborator = variant === "collaborator";

  return (
    <div
      aria-busy="true"
      aria-label={
        isCollaborator
          ? "Carregando portal do colaborador"
          : "Carregando conteúdo do painel"
      }
      className="motion-page-enter space-y-5"
    >
      {/* Cabeçalho skeleton (título, subtítulo e ações) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="skeleton-shimmer h-6 w-48 rounded-lg" />
          <Skeleton className="skeleton-shimmer h-3.5 w-72 max-w-[70vw] rounded-md" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="skeleton-shimmer h-9 w-24 rounded-xl" />
          {!isCollaborator && (
            <Skeleton className="skeleton-shimmer h-9 w-32 rounded-xl" />
          )}
        </div>
      </div>

      {/* Grade de cards KPI/resumo com shimmer suave */}
      <div
        className={
          isCollaborator
            ? "grid grid-cols-2 gap-3 md:grid-cols-4"
            : "grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
        }
      >
        {[1, 2, 3, 4].map((card) => (
          <div
            key={card}
            className="skeleton-shimmer relative overflow-hidden rounded-2xl border border-border-subtle bg-surface p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="size-8 rounded-xl" />
            </div>
            <Skeleton className="h-7 w-24" />
            {!isCollaborator && <Skeleton className="h-3 w-36" />}
          </div>
        ))}
      </div>

      {/* Card principal simulando tabela ou grade de agendamentos */}
      <div className="skeleton-shimmer relative overflow-hidden rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-36 rounded-md" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-44 max-w-[55vw] rounded-xl" />
            <Skeleton className="hidden h-8 w-24 rounded-xl sm:block" />
          </div>
        </div>

        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="flex items-center justify-between gap-3 border-t border-border-subtle/60 pt-3"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Skeleton className="size-9 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-48 max-w-[65%]" />
                  <Skeleton className="h-3 w-32 max-w-[45%]" />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Skeleton className="hidden h-6 w-20 rounded-lg sm:block" />
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
