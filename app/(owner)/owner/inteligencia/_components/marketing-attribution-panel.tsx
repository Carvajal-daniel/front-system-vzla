"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Clock,
  Copy,
  DollarSign,
  Link2,
  MessageSquare,
  Scissors,
  MessageSquareText,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  type MarketingAttributionResponse,
  type MarketingChannelKey,
} from "@/lib/marketing-attribution-api";

const CHANNEL_LABELS: Record<MarketingChannelKey, string> = {
  instagram_ads: "Instagram Ads",
  facebook_ads: "Facebook Ads",
  tiktok_ads: "TikTok Ads",
  instagram_bio: "Bio do Instagram",
  google: "Google / Maps",
  referral: "Indicação",
  organic: "Orgânico / Direto",
};

function formatBrl(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function MarketingAttributionPanel({
  data,
  companySlug,
}: {
  data: MarketingAttributionResponse | null;
  companySlug?: string | null;
}) {
  const [utmSource, setUtmSource] = useState("instagram_ads");
  const [utmCampaign, setUtmCampaign] = useState("promocao-semana");
  const [utmContent, setUtmContent] = useState("reels-01");

  const builtUrl = useMemo(() => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://app.seusistema.com";
    const slug = companySlug?.trim() || "sua-barbearia";
    const params = new URLSearchParams();
    if (utmSource.trim()) params.set("utm_source", utmSource.trim());
    if (utmCampaign.trim()) params.set("utm_campaign", utmCampaign.trim());
    if (utmContent.trim()) params.set("utm_content", utmContent.trim());
    return `${origin}/${slug}?${params.toString()}`;
  }, [companySlug, utmCampaign, utmContent, utmSource]);

  async function handleCopyUtm() {
    try {
      await navigator.clipboard.writeText(builtUrl);
      toast.success("Link rastreável (UTM) copiado!");
    } catch {
      toast.error("Não foi possível copiar o link.");
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Indicador Real de Receita Gerada pela IA */}
      <section className="rounded-2xl border border-accent/30 bg-surface p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-accent/12 text-accent">
            <DollarSign className="size-5" />
          </span>
          <div>
            <p className="text-xs font-semibold text-ink-muted">
              Receita Gerada pela IA & Portal Público ({data?.periodDays ?? 30}d)
            </p>
            <p className="text-2xl font-extrabold tabular-nums text-ink">
              {formatBrl(data?.aiRevenueInCents ?? 0)}
            </p>
          </div>
        </div>
        <p className="text-xs text-ink-secondary max-w-md">
          Soma real de todas as comandas pagas vinculadas a agendamentos criados pela Recepcionista IA e pelo Portal Público na data do pagamento.
        </p>
      </section>

      {/* 1.5. Top Serviços Solicitados via IA / Portal & Horários de Pico Digital */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
              <Scissors className="size-4 text-accent" />
              Top Serviços Solicitados via IA / Portal
            </h2>
            <span className="text-xs text-ink-muted">
              {data?.periodDays ?? 30}d
            </span>
          </div>

          {!data || data.topDigitalServices.length === 0 ? (
            <p className="py-4 text-center text-xs text-ink-muted">
              Nenhum serviço agendado via IA ou Portal no período selecionado.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle/60">
              {data.topDigitalServices.map((svc, idx) => (
                <div
                  key={svc.serviceName}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid size-6 shrink-0 place-items-center rounded-md bg-subtle font-bold text-ink-secondary tabular-nums">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{svc.serviceName}</p>
                      <p className="text-[11px] text-ink-muted tabular-nums">
                        {svc.count} {svc.count === 1 ? "agendamento" : "agendamentos"}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono font-bold text-ink tabular-nums">
                    {formatBrl(svc.revenueInCents)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
              <Clock className="size-4 text-accent" />
              Horários de Pico de Atendimento Digital
            </h2>
            <span className="text-xs text-ink-muted">WhatsApp & Portal</span>
          </div>

          {!data || data.peakDigitalHours.every((h) => h.count === 0) ? (
            <p className="py-4 text-center text-xs text-ink-muted">
              Ainda não há volume digital suficiente para mapear faixas de pico.
            </p>
          ) : (
            <div className="space-y-3 pt-1">
              {data.peakDigitalHours.map((slot) => (
                <div key={slot.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-semibold text-ink">{slot.label}</span>
                    <span className="text-ink-secondary">
                      {slot.count} agend. ({slot.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-border-subtle">
                    <div
                      className="h-full rounded-full bg-accent transition-all duration-300"
                      style={{ width: `${Math.max(slot.count > 0 ? 6 : 0, slot.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 2. Leads Mornos com Resumo de 1 Linha + Abrir no Inbox (100% interno) */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
            <MessageSquareText className="size-4 text-accent" />
            Leads Mornos (Última mensagem real)
          </h2>
          <span className="text-xs text-ink-muted">
            {data?.warmLeads.length ?? 0} conversa(s) aguardando retorno
          </span>
        </div>

        {!data || data.warmLeads.length === 0 ? (
          <p className="py-4 text-center text-xs text-ink-muted">
            Nenhum lead morno aguardando resposta no momento.
          </p>
        ) : (
          <div className="divide-y divide-border-subtle/60">
            {data.warmLeads.slice(0, 6).map((lead) => (
              <div
                key={lead.conversationId}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink truncate">
                    {lead.contactName}{" "}
                    <span className="font-mono font-normal text-ink-muted">
                      ({lead.phone})
                    </span>
                  </p>
                  <p className="mt-0.5 text-ink-secondary truncate">
                    &ldquo;{lead.oneLineSummary}&rdquo;
                  </p>
                </div>
                <Link
                  href={`/owner/whatsapp?conversationId=${encodeURIComponent(lead.conversationId)}`}
                  className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-border-subtle bg-canvas/50 px-3 text-xs font-semibold text-ink hover:border-accent hover:text-accent transition-colors"
                >
                  <MessageSquare className="size-3.5" />
                  Abrir no Inbox
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Funil de Marketing por Canal (Meta / TikTok / Google / UTM) */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="size-4 text-accent" />
          <h2 className="text-sm font-bold text-ink">
            Funil de Marketing & Atribuição por Canal
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-subtle text-ink-muted">
              <tr>
                <th className="py-2 pr-4">Canal</th>
                <th className="py-2 pr-4 text-right">Leads</th>
                <th className="py-2 pr-4 text-right">Agendamentos</th>
                <th className="py-2 pr-4 text-right">Comparecimentos</th>
                <th className="py-2 pr-4 text-right">Receita (R$)</th>
                <th className="py-2 text-right">Ticket Médio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle/60">
              {(data?.funnelByChannel ?? []).map((row) => (
                <tr key={row.channel}>
                  <td className="py-2.5 pr-4 font-semibold text-ink">
                    {CHANNEL_LABELS[row.channel]}
                  </td>
                  <td className="py-2.5 pr-4 text-right tabular-nums text-ink-secondary">
                    {row.leads}
                  </td>
                  <td className="py-2.5 pr-4 text-right tabular-nums text-ink-secondary">
                    {row.appointments}
                  </td>
                  <td className="py-2.5 pr-4 text-right tabular-nums text-ink-secondary">
                    {row.completed}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono font-semibold text-ink">
                    {formatBrl(row.revenueInCents)}
                  </td>
                  <td className="py-2.5 text-right font-mono text-ink-secondary">
                    {formatBrl(row.avgTicketInCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Gerador de Links Rastreáveis (UTM Builder) */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Link2 className="size-4 text-accent" />
          <h2 className="text-sm font-bold text-ink">
            Gerador de Links Rastreáveis (UTM Builder)
          </h2>
        </div>
        <p className="text-xs text-ink-muted">
          Crie links para Bio do Instagram, anúncios no Meta Ads e TikTok Ads para rastrear automaticamente quais campanhas geram clientes pagantes.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-ink">Origem (utm_source)</span>
            <select
              value={utmSource}
              onChange={(e) => setUtmSource(e.target.value)}
              className="h-10 w-full rounded-xl border border-border-subtle bg-canvas/50 px-3 text-xs text-ink"
            >
              <option value="instagram_ads">Instagram Ads</option>
              <option value="facebook_ads">Facebook Ads</option>
              <option value="tiktok_ads">TikTok Ads</option>
              <option value="instagram_bio">Bio do Instagram</option>
              <option value="google">Google / Maps</option>
              <option value="referral">Indicação</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-ink">Campanha (utm_campaign)</span>
            <input
              type="text"
              value={utmCampaign}
              onChange={(e) => setUtmCampaign(e.target.value)}
              placeholder="ex.: corte-terca"
              className="h-10 w-full rounded-xl border border-border-subtle bg-canvas/50 px-3 text-xs text-ink"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-ink">Criativo (utm_content)</span>
            <input
              type="text"
              value={utmContent}
              onChange={(e) => setUtmContent(e.target.value)}
              placeholder="ex.: video-antes-depois"
              className="h-10 w-full rounded-xl border border-border-subtle bg-canvas/50 px-3 text-xs text-ink"
            />
          </label>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            readOnly
            value={builtUrl}
            className="h-10 flex-1 rounded-xl border border-border-subtle bg-canvas/60 px-3 font-mono text-xs text-ink-secondary"
          />
          <Button
            type="button"
            onClick={() => void handleCopyUtm()}
            className="min-h-10 shrink-0 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover cursor-pointer"
          >
            <Copy className="size-3.5" />
            Copiar Link UTM
          </Button>
        </div>
      </section>
    </div>
  );
}
