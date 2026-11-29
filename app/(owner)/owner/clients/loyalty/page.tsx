"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Gift,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Settings,
  MessageSquareText,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AiDescriptionButton } from "@/components/ui/ai-description-button";
import { formatDateTimeInTimezone } from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale-context";
import { useSession } from "@/components/ui/auth-guard";
import { AgendaDialog } from "@/components/ui/agenda-controls";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { loyaltyApi } from "@/lib/loyalty-api";
import { useClients } from "@/lib/use-clients";
import { useLoyalty, type LoyaltyProgram, type RedeemModalMode } from "@/lib/use-loyalty";

function normalizeLoyaltySearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export default function LoyaltyProgramPage() {
  const { session } = useSession();
  const { locale } = useLocale();
  const timezone = session.company.timezone;
  const companyId = session.company.id;

  const { clients, loading: clientsLoading, refresh } = useClients(companyId);
  const { program, updateProgram, getClientLoyalty, addPoints, resetPoints, redemptions, syncFromBackend } =
    useLoyalty(companyId);

  const [activeTab, setActiveTab] = useState<"members" | "redemptions">("members");
  const [search, setSearch] = useState("");
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<{
    id: string;
    name: string;
    phone: string;
    points: number;
  } | null>(null);
  const [recordRedemptionOnReset, setRecordRedemptionOnReset] = useState(false);
  const [redeemMode, setRedeemMode] = useState<RedeemModalMode>("DEFAULT_REWARD");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [discountValue, setDiscountValue] = useState("20");
  const [sendCongratsWhatsApp, setSendCongratsWhatsApp] = useState(false);
  const [resettingBusy, setResettingBusy] = useState(false);
  const [addingPointClientId, setAddingPointClientId] = useState<string | null>(null);

  // Formulário de configuração do programa
  const [programForm, setProgramForm] = useState<LoyaltyProgram>(program);

  // Sincroniza formulário com o programa atual
  const handleOpenSettings = () => {
    setProgramForm(program);
    setSettingsModalOpen(true);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateProgram(programForm);
    void loyaltyApi
      .updateProgram({
        name: programForm.name,
        isActive: programForm.active,
        pointsTarget: programForm.pointsRequired,
        expirationDays: programForm.validityDays || null,
        rewardType: "FREE_SERVICE",
        commissionOnFreeService: "FULL",
        autoScoreOnComplete: programForm.autoPointOnCompletion,
      })
      .catch(() => undefined);
    setSettingsModalOpen(false);
    toast.success("Regras do Programa de Fidelidade salvas no PostgreSQL!");
  };

  // Clientes com progresso da cartela (busca normalizada sem acentos, por tokens e telefone)
  const clientProgressList = useMemo(() => {
    const normalizedQuery = normalizeLoyaltySearch(search);
    const queryTokens = normalizedQuery ? normalizedQuery.split(" ").filter(Boolean) : [];
    const phoneDigitsQuery = normalizedQuery.replace(/\D/g, "");

    const mapped = clients.map((c) => {
      const loyalty = getClientLoyalty(c.id);
      const progress = Math.min(100, Math.round((loyalty.points / program.pointsRequired) * 100));
      const canRedeem = loyalty.points >= program.pointsRequired;

      return {
        ...c,
        points: loyalty.points,
        totalEarned: loyalty.totalEarned,
        totalRedeemed: loyalty.totalRedeemed,
        progress,
        canRedeem,
      };
    });

    if (!normalizedQuery) {
      return mapped.sort((a, b) => b.points - a.points);
    }

    const strictMatches = mapped.filter((c) => {
      const normalizedName = normalizeLoyaltySearch(c.name);
      const nameMatchesAllTokens =
        queryTokens.length > 0 &&
        queryTokens.every((token) => normalizedName.includes(token));
      const phoneMatches =
        phoneDigitsQuery.length > 0 &&
        c.phone.replace(/\D/g, "").includes(phoneDigitsQuery);
      return nameMatchesAllTokens || phoneMatches;
    });

    // Se houver busca com múltiplos tokens (ex.: "Daniel Carvajal") e nenhum nome contiver todos,
    // exibe também correspondências parciais por token relevante (ex.: "Daniel Santos").
    const results =
      strictMatches.length > 0 || queryTokens.length <= 1
        ? strictMatches
        : mapped.filter((c) => {
            const normalizedName = normalizeLoyaltySearch(c.name);
            return queryTokens.some(
              (token) => token.length >= 2 && normalizedName.includes(token),
            );
          });

    return results.sort((a, b) => b.points - a.points);
  }, [clients, getClientLoyalty, program.pointsRequired, search]);

  // KPIs da fidelidade
  const kpis = useMemo(() => {
    let accumulatingCount = 0;
    for (const c of clientProgressList) {
      if (c.points > 0) accumulatingCount += 1;
    }
    return {
      accumulatingCount,
      totalRedeemedCount: redemptions.length,
    };
  }, [clientProgressList, redemptions]);

  // Mapa de clientes para tabela de resgates
  const clientsMap = useMemo(() => {
    const map = new Map<string, (typeof clients)[0]>();
    for (const c of clients) map.set(c.id, c);
    return map;
  }, [clients]);

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink flex items-center gap-2">
            <Gift className="size-6 text-accent" />
            Programa de Fidelidade (Cartela de Pontos)
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-ink-muted">
            Incentive a recorrência dos clientes pontuando automaticamente a cada comanda e premiando
            os mais fiéis.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenSettings}
            className="flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-xs font-semibold text-ink hover:border-accent transition-colors cursor-pointer shadow-xs"
          >
            <Settings size={14} />
            Configurar Programa
          </button>

          <button
            type="button"
            onClick={() => {
              void refresh();
              void syncFromBackend();
            }}
            disabled={clientsLoading}
            className="grid size-9 place-items-center rounded-xl border border-border-subtle bg-surface text-ink-secondary hover:text-ink disabled:opacity-50 transition-colors"
            title="Atualizar lista"
          >
            <RefreshCw size={14} className={clientsLoading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* 3 KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-accent/20 bg-accent/5 p-5 shadow-xs">
          <span className="text-xs font-semibold text-accent uppercase tracking-wide">
            Programa Ativo
          </span>
          <div className="mt-2 text-xl font-bold text-ink truncate">{program.name}</div>
          <p className="mt-1 text-xs text-ink-muted">
            Meta: {program.pointsRequired} pontos = {program.rewardDescription}
          </p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
          <span className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
            Clientes Pontuando
          </span>
          <div className="mt-2 text-3xl font-bold text-ink">{kpis.accumulatingCount}</div>
          <p className="mt-1 text-xs text-ink-muted">Clientes com saldo positivo na cartela</p>
        </div>

        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5 shadow-xs">
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">
            Prêmios Resgatados
          </span>
          <div className="mt-2 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
            {kpis.totalRedeemedCount}
          </div>
          <p className="mt-1 text-xs text-ink-muted">Recompensas entregues no histórico</p>
        </div>
      </div>

      {/* Abas */}
      <div className="space-y-4">
        <div className="flex border-b border-border-subtle gap-4 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab("members")}
            className={`pb-3 px-1 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === "members"
                ? "border-b-2 border-accent text-accent"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <Users size={14} />
            Clientes na Cartela ({clientProgressList.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("redemptions")}
            className={`pb-3 px-1 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === "redemptions"
                ? "border-b-2 border-accent text-accent"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <History size={14} />
            Histórico de Resgates ({redemptions.length})
          </button>
        </div>

        {/* Aba 1: Clientes na Cartela */}
        {activeTab === "members" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
              <div className="relative w-64 sm:w-80">
                <Search className="absolute left-3 top-2.5 size-4 text-ink-muted" />
                <input
                  type="text"
                  placeholder="Buscar cliente na cartela..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border border-border-subtle bg-canvas/40 pl-9 pr-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
                />
              </div>

              <span className="text-xs text-ink-muted">
                {clientProgressList.length} cliente(s)
              </span>
            </div>

            <div className="rounded-2xl border border-border-subtle bg-surface shadow-xs overflow-hidden">
              {clientsLoading ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <Loader2 className="size-8 animate-spin text-accent" />
                  <p className="mt-3 text-xs text-ink-muted">Carregando cartelas...</p>
                </div>
              ) : clientProgressList.length === 0 ? (
                <div className="py-16 text-center text-xs text-ink-muted">
                  Nenhum cliente encontrado.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-canvas/50 border-b border-border-subtle text-ink-muted font-semibold">
                      <tr>
                        <th className="py-3 px-4">Cliente</th>
                        <th className="py-3 px-4">Progresso na Cartela</th>
                        <th className="py-3 px-4">Pontos Atuais</th>
                        <th className="py-3 px-4">Resgates Feitos</th>
                        <th className="py-3 px-4 text-right">Ações Rápidas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle/50">
                      {clientProgressList.map((client) => (
                        <tr key={client.id} className="hover:bg-canvas/30 transition-colors">
                          <td className="py-3 px-4">
                            <Link
                              href={`/owner/clients/${client.id}`}
                              className="font-semibold text-ink hover:text-accent hover:underline block truncate"
                            >
                              {client.name}
                            </Link>
                            <span className="text-[11px] text-ink-muted font-mono">
                              {client.phone}
                            </span>
                          </td>

                          <td className="py-3 px-4 min-w-[180px]">
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-semibold text-ink">
                                  {client.points} / {program.pointsRequired} pts
                                </span>
                                <span className="text-ink-muted">{client.progress}%</span>
                              </div>
                              <div className="h-2 w-full rounded-full bg-border-subtle overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    client.canRedeem ? "bg-emerald-500" : "bg-accent"
                                  }`}
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      Math.max(5, (client.points / program.pointsRequired) * 100),
                                    )}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="font-bold text-sm text-ink">{client.points} pts</span>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap text-ink-secondary">
                            {client.totalRedeemed} resgate(s)
                          </td>

                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              disabled={addingPointClientId === client.id}
                              onClick={async () => {
                                setAddingPointClientId(client.id);
                                try {
                                  const result = await addPoints(client.id, 1);
                                  if (result.targetReached) {
                                    toast.success(
                                      result.whatsAppSent
                                        ? `🎉 ${client.name} completou a cartela! Mensagem de parabéns enviada via WhatsApp interno.`
                                        : `🎉 +1 Ponto! ${client.name} completou a cartela e já pode resgatar o prêmio.`,
                                    );
                                  } else {
                                    toast.success(`+1 Ponto para ${client.name}!`);
                                  }
                                } finally {
                                  setAddingPointClientId(null);
                                }
                              }}
                              className="cursor-pointer rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:border-accent disabled:opacity-50 transition-colors"
                              title="Adicionar 1 Ponto"
                            >
                              {addingPointClientId === client.id ? "Salvando..." : "+1 Ponto"}
                            </button>

                            <button
                              type="button"
                              disabled={client.points <= 0}
                              onClick={() => {
                                setResetTarget({
                                  id: client.id,
                                  name: client.name,
                                  phone: client.phone,
                                  points: client.points,
                                });
                                setRecordRedemptionOnReset(client.canRedeem);
                                setRedeemMode("DEFAULT_REWARD");
                                setDiscountType("PERCENT");
                                setDiscountValue("20");
                                setSendCongratsWhatsApp(false);
                              }}
                              className="cursor-pointer rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-40 transition-colors shadow-xs dark:text-amber-300"
                              title={
                                client.points > 0
                                  ? "Zerar pontos para iniciar novo ciclo"
                                  : "Cliente já está com 0 pontos"
                              }
                            >
                              Resetar Pontos
                            </button>

                            <Link
                              href={`/owner/clients/${client.id}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2 py-1 text-xs font-semibold text-ink hover:border-accent transition-colors"
                            >
                              <ExternalLink size={12} />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Aba 2: Resgatados */}
        {activeTab === "redemptions" && (
          <div className="rounded-2xl border border-border-subtle bg-surface shadow-xs overflow-hidden">
            {redemptions.length === 0 ? (
              <div className="py-16 text-center text-xs text-ink-muted">
                Nenhum prêmio foi resgatado ainda.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-canvas/50 border-b border-border-subtle text-ink-muted font-semibold">
                    <tr>
                      <th className="py-3 px-4">Data do Resgate</th>
                      <th className="py-3 px-4">Cliente</th>
                      <th className="py-3 px-4">Prêmio Entregue</th>
                      <th className="py-3 px-4">Pontos Baixados</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle/50">
                    {redemptions.map((red) => {
                      const client = clientsMap.get(red.clientId);
                      const dt = formatDateTimeInTimezone(red.date, timezone, locale);

                      return (
                        <tr key={red.id} className="hover:bg-canvas/30 transition-colors">
                          <td className="py-3 px-4 font-mono font-medium text-ink whitespace-nowrap">
                            {dt}
                          </td>
                          <td className="py-3 px-4">
                            {client ? (
                              <Link
                                href={`/owner/clients/${client.id}`}
                                className="font-semibold text-ink hover:text-accent hover:underline"
                              >
                                {client.name}
                              </Link>
                            ) : (
                              <span className="font-semibold text-ink">Cliente #{red.clientId}</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">
                            {red.reward}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap font-mono text-rose-500 font-semibold">
                            -{red.pointsDeducted} pontos
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal de Configuração do Programa */}
      {settingsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h3 className="text-base font-bold text-ink flex items-center gap-2">
                <Settings size={18} className="text-accent" />
                Configurar Cartela de Fidelidade
              </h3>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(false)}
                className="text-ink-muted hover:text-ink transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-ink-secondary mb-1">
                  Nome do Programa
                </label>
                <input
                  type="text"
                  required
                  value={programForm.name}
                  onChange={(e) => setProgramForm({ ...programForm, name: e.target.value })}
                  className="w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-xs text-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink-secondary mb-1">
                    Pontos para Resgate
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={programForm.pointsRequired}
                    onChange={(e) =>
                      setProgramForm({ ...programForm, pointsRequired: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-xs text-ink"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-ink-secondary mb-1">
                    Validade em Dias
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={730}
                    required
                    value={programForm.validityDays}
                    onChange={(e) =>
                      setProgramForm({ ...programForm, validityDays: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-xs text-ink"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block font-semibold text-ink-secondary">
                    Descrição da Premiação / Recompensa
                  </label>
                  <AiDescriptionButton
                    title={programForm.name}
                    context="promotion"
                    onGenerated={(desc) =>
                      setProgramForm((prev) => ({ ...prev, rewardDescription: desc }))
                    }
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Ex: 1 Corte de Cabelo ou Hidratação Grátis"
                  value={programForm.rewardDescription}
                  onChange={(e) =>
                    setProgramForm({ ...programForm, rewardDescription: e.target.value })
                  }
                  className="w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-xs text-ink"
                />
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={programForm.autoPointOnCompletion}
                    onChange={(e) =>
                      setProgramForm({ ...programForm, autoPointOnCompletion: e.target.checked })
                    }
                    className="rounded border-border-subtle accent-accent size-4"
                  />
                  <span className="font-medium text-ink">
                    Pontuar automaticamente (+1 ponto) ao concluir atendimento
                  </span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => setSettingsModalOpen(false)}
                  className="rounded-xl border border-border-subtle px-4 py-2 text-xs font-semibold text-ink hover:bg-canvas transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover transition-colors"
                >
                  Salvar Regras
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Resetar Pontos (com opção opcional de registrar prêmio/desconto entregue no histórico) */}
      {resetTarget && (
        <AgendaDialog
          title="Resetar Pontos da Cartela"
          onClose={() => !resettingBusy && setResetTarget(null)}
          closeDisabled={resettingBusy}
        >
          <form
            className="space-y-4"
            onSubmit={async (event) => {
              event.preventDefault();
              if (resettingBusy) return;
              const effectiveMode: RedeemModalMode =
                redeemMode === "DISCOUNT_PERCENT" || redeemMode === "DISCOUNT_FIXED"
                  ? discountType === "PERCENT"
                    ? "DISCOUNT_PERCENT"
                    : "DISCOUNT_FIXED"
                  : redeemMode;
              const numericDiscount = Number(discountValue.replace(",", "."));
              if (
                recordRedemptionOnReset &&
                (effectiveMode === "DISCOUNT_PERCENT" || effectiveMode === "DISCOUNT_FIXED") &&
                (!Number.isFinite(numericDiscount) || numericDiscount <= 0)
              ) {
                toast.error("Informe um valor de desconto válido maior que zero.");
                return;
              }
              setResettingBusy(true);
              try {
                const res = await resetPoints(resetTarget.id, {
                  recordRedemption: recordRedemptionOnReset,
                  mode: recordRedemptionOnReset ? effectiveMode : undefined,
                  discountValue:
                    recordRedemptionOnReset &&
                    (effectiveMode === "DISCOUNT_PERCENT" || effectiveMode === "DISCOUNT_FIXED")
                      ? numericDiscount
                      : undefined,
                  sendWhatsApp: recordRedemptionOnReset ? sendCongratsWhatsApp : false,
                });
                toast.success(
                  res.rewardName
                    ? `Pontos de ${resetTarget.name} resetados para 0 / ${program.pointsRequired} pts e prêmio registrado (${res.rewardName})!`
                    : `Pontos de ${resetTarget.name} resetados para 0 / ${program.pointsRequired} pts!`,
                );
                setResetTarget(null);
              } catch (err) {
                toast.error(
                  err instanceof Error
                    ? err.message
                    : "Não foi possível resetar os pontos do cliente.",
                );
              } finally {
                setResettingBusy(false);
              }
            }}
          >
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/8 p-3 text-xs">
              <p className="font-bold text-ink text-sm">{resetTarget.name}</p>
              <p className="mt-1 text-ink-secondary">
                Deseja zerar a pontuação atual de{" "}
                <strong className="text-ink">
                  {resetTarget.points} / {program.pointsRequired} pts
                </strong>{" "}
                para <strong className="text-ink">0 / {program.pointsRequired} pts</strong> e iniciar um novo ciclo?
              </p>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border-subtle bg-canvas/40 p-3 text-xs">
              <input
                type="checkbox"
                checked={recordRedemptionOnReset}
                onChange={(e) => setRecordRedemptionOnReset(e.target.checked)}
                className="size-4 accent-accent"
              />
              <span className="font-semibold text-ink">
                Registrar prêmio ou desconto entregue no histórico de resgates
              </span>
            </label>

            {recordRedemptionOnReset && (
              <div className="space-y-2.5 pl-1">
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border-subtle bg-canvas/40 p-3 text-xs has-[:checked]:border-accent has-[:checked]:bg-accent/8">
                  <input
                    type="radio"
                    name="redeem-mode"
                    checked={redeemMode === "DEFAULT_REWARD"}
                    onChange={() => setRedeemMode("DEFAULT_REWARD")}
                    className="mt-0.5 accent-accent"
                  />
                  <div>
                    <p className="font-semibold text-ink">1. Prêmio Padrão da Cartela</p>
                    <p className="text-ink-muted">{program.rewardDescription}</p>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border-subtle bg-canvas/40 p-3 text-xs has-[:checked]:border-accent has-[:checked]:bg-accent/8">
                  <input
                    type="radio"
                    name="redeem-mode"
                    checked={redeemMode === "DISCOUNT_PERCENT" || redeemMode === "DISCOUNT_FIXED"}
                    onChange={() =>
                      setRedeemMode(discountType === "PERCENT" ? "DISCOUNT_PERCENT" : "DISCOUNT_FIXED")
                    }
                    className="mt-0.5 accent-accent"
                  />
                  <div className="flex-1 space-y-2">
                    <div>
                      <p className="font-semibold text-ink">2. Conceder Desconto (% ou R$)</p>
                      <p className="text-ink-muted">
                        Registra cupom/desconto para a próxima comanda ou atendimento atual.
                      </p>
                    </div>
                    {(redeemMode === "DISCOUNT_PERCENT" || redeemMode === "DISCOUNT_FIXED") && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <select
                          value={discountType}
                          onChange={(e) => {
                            const next = e.target.value as "PERCENT" | "FIXED";
                            setDiscountType(next);
                            setRedeemMode(next === "PERCENT" ? "DISCOUNT_PERCENT" : "DISCOUNT_FIXED");
                          }}
                          className="h-9 rounded-lg border border-border-subtle bg-surface px-2.5 text-xs text-ink"
                        >
                          <option value="PERCENT">Percentual (% OFF)</option>
                          <option value="FIXED">Valor Fixo (R$)</option>
                        </select>
                        <input
                          type="number"
                          min={1}
                          max={discountType === "PERCENT" ? 100 : 10000}
                          step={discountType === "PERCENT" ? 1 : 0.5}
                          required
                          value={discountValue}
                          onChange={(e) => setDiscountValue(e.target.value)}
                          placeholder={discountType === "PERCENT" ? "Ex: 50" : "Ex: 30,00"}
                          className="h-9 rounded-lg border border-border-subtle bg-surface px-2.5 text-xs text-ink"
                        />
                      </div>
                    )}
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border-subtle bg-canvas/40 p-3 text-xs has-[:checked]:border-accent has-[:checked]:bg-accent/8">
                  <input
                    type="radio"
                    name="redeem-mode"
                    checked={redeemMode === "PROFILE_CREDIT"}
                    onChange={() => setRedeemMode("PROFILE_CREDIT")}
                    className="mt-0.5 accent-accent"
                  />
                  <div>
                    <p className="font-semibold text-ink">3. Salvar como Crédito no Perfil</p>
                    <p className="text-ink-muted">
                      Disponível como crédito ativo no cadastro do cliente para o próximo agendamento.
                    </p>
                  </div>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={sendCongratsWhatsApp}
                    onChange={(e) => setSendCongratsWhatsApp(e.target.checked)}
                    className="size-4 accent-[#25D366]"
                  />
                  <WhatsAppIcon className="size-4 shrink-0" color="#25D366" />
                  <span className="font-medium text-ink">
                    Enviar confirmação do prêmio via WhatsApp interno agora
                  </span>
                </label>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-border-subtle pt-3">
              <Button
                type="button"
                variant="outline"
                disabled={resettingBusy}
                onClick={() => setResetTarget(null)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={resettingBusy}
                className="bg-amber-600 text-white hover:bg-amber-700"
              >
                {resettingBusy
                  ? "Resetando..."
                  : `Confirmar Reset (0 / ${program.pointsRequired} pts)`}
              </Button>
            </div>
          </form>
        </AgendaDialog>
      )}
    </div>
  );
}
