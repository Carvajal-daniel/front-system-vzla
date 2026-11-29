"use client";

import { ClientProfileFields } from "../../../_components/client-profile-fields";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Edit2,
  ExternalLink,
  Flame,
  Gift,
  History,
  Loader2,
  MessageCircle,
  Plus,
  Save,
  ShieldAlert,
  MessageSquareText,
  Trash2,
  User,
  UserCheck,
  UserX,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { formatDateTimeInTimezone, formatPriceFromCents } from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale-context";
import { sendInternalWhatsApp } from "@/lib/internal-whatsapp";
import { AgendaDialog } from "@/components/ui/agenda-controls";
import { Button } from "@/components/ui/button";
import { InternalWhatsAppModal } from "@/components/ui/internal-whatsapp-modal";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useSession } from "@/components/ui/auth-guard";
import { SensitiveValue } from "@/components/ui/sensitive-value";
import { selectedClientFields } from "@/lib/company-settings";
import { useCompanySettings } from "@/lib/use-company-settings";
import { clientPhoneKey, useClients } from "@/lib/use-clients";
import { useLoyalty } from "@/lib/use-loyalty";
import { AgendaStatusBadge } from "@/components/ui/agenda-status";

function getClientInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ClientProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: rawId } = use(params);
  const clientId = decodeURIComponent(rawId);
  const searchParams = useSearchParams();
  const appointmentPhone = searchParams.get("phone") ?? "";
  const appointmentName = (searchParams.get("name") ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase();

  const { session } = useSession();
  const { locale, t } = useLocale();
  const timezone = session.company.timezone;
  const currency = session.company.currency ?? "BRL";
  const companyId = session.company.id;
  const { settings } = useCompanySettings(companyId);
  const visibleFields = new Set(selectedClientFields(settings).map(({ id }) => id));

  const router = useRouter();
  const { clients, getClient, fetchClientById, saveClientDetails, toggleBlockClient, deleteClient, loading } =
    useClients(companyId);
  const { program, getClientLoyalty, addPoints, redeemReward } = useLoyalty(companyId);

  const phoneKey = clientPhoneKey(appointmentPhone);
  const client = getClient(clientId)
    ?? clients.find((entry) => phoneKey && clientPhoneKey(entry.phone) === phoneKey)
    ?? clients.find((entry) => appointmentName && entry.name.trim().replace(/\s+/g, " ").toLocaleLowerCase() === appointmentName);
  const resolvedClientId = client?.id ?? clientId;
  const loyalty = getClientLoyalty(resolvedClientId);

  const [activeTab, setActiveTab] = useState<"history" | "anamnesis" | "loyalty">("history");
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingClient, setDeletingClient] = useState(false);
  const [whatsAppModalOpen, setWhatsAppModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    phone: "",
  });

  useEffect(() => {
    void fetchClientById(clientId).catch(() => undefined);
  }, [clientId, fetchClientById]);

  // Atualiza campos quando o cliente é carregado
  useEffect(() => {
    if (client) {
      setEditForm({
        name: client.name,
        phone: client.phone,
      });
    }
  }, [client]);

  // Salvar dados cadastrais na API (/v1/clients/:id)
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingEdit) return;
    setSavingEdit(true);
    try {
      await saveClientDetails(resolvedClientId, {
        name: editForm.name.trim(),
        phone: editForm.phone.trim(),
      });
      setEditModalOpen(false);
      toast.success("Dados do cliente atualizados com sucesso!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível atualizar os dados do cliente.");
    } finally {
      setSavingEdit(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className="size-8 animate-spin text-accent" />
        <p className="mt-3 text-xs text-ink-muted">Carregando ficha do cliente...</p>
      </div>
    );
  }

  if (!client) {
    return (
      <div className="space-y-4 py-12 text-center">
        <h3 className="text-base font-bold text-ink">Cliente não encontrado</h3>
        <p className="text-xs text-ink-muted">
          O cliente solicitado não foi localizado na base da empresa.
        </p>
        {searchParams.get("phone") && (
          <Link href={`/owner/clients?action=new-client&name=${encodeURIComponent(searchParams.get("name") ?? "")}&phone=${encodeURIComponent(searchParams.get("phone") ?? "")}`} className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-subtle">
            Cadastrar este cliente
          </Link>
        )}
        <Link
          href="/owner/clients"
          className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover transition-colors"
        >
          <ArrowLeft size={14} />
          Voltar para Base de Clientes
        </Link>
      </div>
    );
  }

  const phoneDigits = client.phone.replace(/\D/g, "");
  const debtMessageText = `Olá ${client.name}! Notamos um saldo pendente de R$ ${(client.pendingDebtCents / 100).toFixed(2)} referente aos seus atendimentos no ${session.company.companyName}. Gostaria de acertar via PIX?`;

  return (
    <div className="space-y-6">
      {/* Botão Voltar */}
      <div className="flex items-center justify-between">
        <Link
          href="/owner/clients"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-ink transition-colors"
        >
          <ArrowLeft size={14} />
          Voltar para Clientes
        </Link>
      </div>

      {/* Cartão de Identificação do Cliente */}
      <div className="rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="grid size-14 place-items-center rounded-2xl border border-border-subtle bg-subtle text-xl font-bold text-ink shrink-0">
              {getClientInitials(client.name)}
            </span>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-ink truncate">{client.name}</h1>
                {client.isBlocked ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-500">
                    <ShieldAlert size={12} />
                    Bloqueado para Agendamento
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    <UserCheck size={12} />
                    Cliente Ativo
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                <span className="font-mono">{client.phone}</span>
                {visibleFields.has("email") && client.email && <span>· {client.email}</span>}
                {visibleFields.has("birthDate") && client.birthDate && <span>· Nasc: {client.birthDate}</span>}
                {visibleFields.has("document") && client.document && <span>· CPF / C.I.: {client.document}</span>}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setEditModalOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-xs font-semibold text-ink hover:border-accent transition-colors cursor-pointer"
            >
              <Edit2 size={13} />
              Editar Dados
            </button>

            {phoneDigits && (
              <button
                type="button"
                onClick={() => setWhatsAppModalOpen(true)}
                className="flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1fb858] transition-colors cursor-pointer"
              >
                <WhatsAppIcon className="size-3.5" color="#FFFFFF" />
                WhatsApp
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                void toggleBlockClient(resolvedClientId)
                  .then(() => {
                    toast.info(
                      client.isBlocked
                        ? "Cliente desbloqueado com sucesso!"
                        : "Cliente bloqueado para agendamentos online.",
                    );
                  })
                  .catch(() => {
                    toast.error("Não foi possível atualizar o bloqueio do cliente.");
                  });
              }}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                client.isBlocked
                  ? "bg-slate-700 text-white hover:bg-slate-800"
                  : "border border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20"
              }`}
            >
              <ShieldAlert size={14} />
              {client.isBlocked ? "Desbloquear Agendamento" : "Bloquear Agendamento"}
            </button>

            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-surface px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer dark:text-rose-400"
              title="Excluir cliente"
            >
              <Trash2 size={14} />
              Excluir cliente
            </button>
          </div>
        </div>
      </div>

      <InternalWhatsAppModal
        open={whatsAppModalOpen}
        title={client.pendingDebtCents > 0 ? "Cobrar débito via WhatsApp" : "Enviar WhatsApp"}
        contactName={client.name}
        phone={client.phone}
        initialMessage={
          client.pendingDebtCents > 0
            ? debtMessageText
            : `Olá ${client.name}! Tudo bem? Aqui é da equipe ${session.company.companyName}.`
        }
        originModule="CLIENTS"
        purpose={client.pendingDebtCents > 0 ? "REMINDER" : "INDIVIDUAL"}
        defaultCountry={timezone === "America/Caracas" ? "VE" : "BR"}
        onClose={() => setWhatsAppModalOpen(false)}
      />

      {deleteModalOpen && (
        <AgendaDialog
          title="Excluir cliente?"
          onClose={() => !deletingClient && setDeleteModalOpen(false)}
          closeDisabled={deletingClient}
        >
          <p className="text-sm text-ink-secondary">
            Tem certeza que deseja excluir <strong className="text-ink">{client.name}</strong>? Esta ação não pode ser desfeita.
            Os registros históricos de agendamentos e financeiro serão preservados.
          </p>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={deletingClient}
              onClick={() => setDeleteModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingClient}
              onClick={async () => {
                setDeletingClient(true);
                try {
                  await deleteClient(client);
                  toast.success("Cliente excluído com sucesso.");
                  router.push("/owner/clients");
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Não foi possível excluir o cliente.");
                  setDeletingClient(false);
                }
              }}
            >
              {deletingClient ? "Excluindo..." : "Excluir cliente"}
            </Button>
          </div>
        </AgendaDialog>
      )}

      {/* 5 KPIs de Resumo Financeiro e Visitas */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wide">
            Visitas Realizadas
          </span>
          <div className="mt-1 text-2xl font-bold text-ink">{client.totalVisits}</div>
          <p className="mt-0.5 text-[10px] text-ink-muted">Atendimentos concluídos</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wide">
            Faltas / No-Show
          </span>
          <div className="mt-1 text-2xl font-bold text-ink">
            <span className={client.noShows > 0 ? "text-rose-500" : ""}>{client.noShows}</span>
          </div>
          <p className="mt-0.5 text-[10px] text-ink-muted">Ausências registradas</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wide">
            Última Visita
          </span>
          <div className="mt-1 text-sm font-bold text-ink">
            {client.lastVisitAt
              ? formatDateTimeInTimezone(client.lastVisitAt, timezone, locale).split(" ")[0]
              : "Nunca visitou"}
          </div>
          <p className="mt-0.5 text-[10px] text-ink-muted">Data do último serviço</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wide">
            Total Gasto
          </span>
          <div className="mt-1 text-xl font-bold text-accent">
            <SensitiveValue>
              {formatPriceFromCents(client.totalSpentCents, locale, currency)}
            </SensitiveValue>
          </div>
          <p className="mt-0.5 text-[10px] text-ink-muted">Faturamento histórico</p>
        </div>

        <div
          className={`rounded-2xl p-4 shadow-xs col-span-2 sm:col-span-1 border ${
            client.pendingDebtCents > 0
              ? "border-rose-500/30 bg-rose-500/5"
              : "border-border-subtle bg-surface"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[11px] font-semibold uppercase tracking-wide ${
                client.pendingDebtCents > 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-ink-muted"
              }`}
            >
              Saldo Devedor (Fiado)
            </span>
          </div>

          <div
            className={`mt-1 text-xl font-bold ${
              client.pendingDebtCents > 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-ink-muted"
            }`}
          >
            <SensitiveValue>
              {formatPriceFromCents(client.pendingDebtCents, locale, currency)}
            </SensitiveValue>
          </div>

          {client.pendingDebtCents > 0 && phoneDigits && (
            <button
              type="button"
              onClick={() =>
                void sendInternalWhatsApp({
                  to: client.phone,
                  content: debtMessageText,
                  originModule: "CLIENTS",
                  contactName: client.name,
                })
              }
              className="mt-2 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline"
            >
              <MessageCircle size={12} />
              Cobrar no WhatsApp
            </button>
          )}
        </div>
      </div>

      {/* Abas Inferiores */}
      <div className="space-y-4">
        <div className="flex border-b border-border-subtle gap-4 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`pb-3 px-1 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === "history"
                ? "border-b-2 border-accent text-accent"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <History size={14} />
            Histórico de Agendamentos ({client.appointments.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("anamnesis")}
            className={`pb-3 px-1 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === "anamnesis"
                ? "border-b-2 border-accent text-accent"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <Edit2 size={14} />
            Ficha Técnica / Anamnese
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("loyalty")}
            className={`pb-3 px-1 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === "loyalty"
                ? "border-b-2 border-accent text-accent"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <Gift size={14} />
            Programa de Fidelidade ({loyalty.points} pts)
          </button>
        </div>

        {/* Conteúdo Aba 1: Histórico de Agendamentos */}
        {activeTab === "history" && (
          <div className="rounded-2xl border border-border-subtle bg-surface shadow-xs overflow-hidden">
            {client.appointments.length === 0 ? (
              <div className="py-16 text-center text-xs text-ink-muted">
                Nenhum atendimento registrado para este cliente.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-canvas/50 border-b border-border-subtle text-ink-muted font-semibold">
                    <tr>
                      <th className="py-3 px-4">Data e Hora</th>
                      <th className="py-3 px-4">Serviço</th>
                      <th className="py-3 px-4">Duração</th>
                      <th className="py-3 px-4">Valor</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Observações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle/50">
                    {client.appointments.map((app) => (
                      <tr key={app.id} className="hover:bg-canvas/30 transition-colors">
                        <td className="py-3 px-4 font-mono font-medium text-ink whitespace-nowrap">
                          {formatDateTimeInTimezone(app.startsAt, timezone, locale)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-ink">
                          {app.serviceNameSnapshot}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-ink-muted">
                          {app.serviceDurationMinutesSnapshot} min
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-bold text-ink">
                          <SensitiveValue>
                            {formatPriceFromCents(
                              app.servicePriceInCentsSnapshot,
                              locale,
                              currency,
                            )}
                          </SensitiveValue>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <AgendaStatusBadge
                            status={app.status}
                            label={t.status[app.status]}
                          />
                        </td>
                        <td className="py-3 px-4 text-ink-muted max-w-[200px] truncate">
                          {app.notes || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === "anamnesis" && <ClientProfileFields key={client.id} companyId={companyId} client={client}
          onSaved={(values) => { void saveClientDetails(client.id, values); }} />}

        {/* Conteúdo Aba 3: Fidelidade */}
        {activeTab === "loyalty" && (
          <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                  <MessageSquareText size={16} className="text-amber-500" />
                  Cartela de Fidelidade — {program.name}
                </h3>
                <p className="text-xs text-ink-muted">
                  Meta para resgate: {program.pointsRequired} pontos · Prêmio:{" "}
                  <strong className="text-ink">{program.rewardDescription}</strong>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    addPoints(resolvedClientId, 1);
                    toast.success("+1 Ponto adicionado para o cliente!");
                  }}
                  className="flex items-center gap-1 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-accent transition-colors"
                >
                  <Plus size={13} />
                  +1 Ponto
                </button>

                <button
                  type="button"
                  disabled={loyalty.points < program.pointsRequired}
                  onClick={() => {
                    redeemReward(resolvedClientId);
                    toast.success("Prêmio resgatado com sucesso!");
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-xs"
                >
                  <Gift size={13} />
                  Resgatar Prêmio
                </button>
              </div>
            </div>

            {/* Barra de Progresso da Cartela */}
            <div className="rounded-xl border border-border-subtle/80 bg-canvas/40 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-ink">Progresso da Cartela</span>
                <span className="font-bold text-accent">
                  {loyalty.points} de {program.pointsRequired} pontos (
                  {Math.min(100, Math.round((loyalty.points / program.pointsRequired) * 100))}%)
                </span>
              </div>

              <div className="h-3 w-full rounded-full bg-border-subtle overflow-hidden">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(5, (loyalty.points / program.pointsRequired) * 100),
                    )}%`,
                  }}
                />
              </div>

              {loyalty.points >= program.pointsRequired && (
                <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  🎉 Cartela completa! O cliente tem direito ao resgate de:{" "}
                  {program.rewardDescription}
                </p>
              )}
            </div>

            {/* Histórico de Pontuação do Cliente */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-ink-secondary">Histórico de Pontos e Resgates</h4>
              {loyalty.history.length === 0 ? (
                <p className="text-xs text-ink-muted">Nenhuma movimentação de pontos registrada.</p>
              ) : (
                <div className="space-y-1.5">
                  {loyalty.history.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between rounded-xl border border-border-subtle/60 bg-canvas/30 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium text-ink">{h.note}</p>
                        <p className="text-[10px] text-ink-muted">
                          {formatDateTimeInTimezone(h.date, timezone, locale)}
                        </p>
                      </div>

                      <span
                        className={`font-bold ${
                          h.action === "REDEEMED"
                            ? "text-rose-500"
                            : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        {h.action === "REDEEMED" ? `${h.amount} pts` : `+${h.amount} pts`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal de Edição de Dados */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h3 className="text-base font-bold text-ink flex items-center gap-2">
                <Edit2 size={16} className="text-accent" />
                Editar Dados do Cliente
              </h3>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="text-ink-muted hover:text-ink transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-ink-secondary mb-1">Nome Completo</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-xs text-ink"
                />
              </div>

              <div>
                <label className="block font-semibold text-ink-secondary mb-1">Telefone / WhatsApp</label>
                <input
                  type="text"
                  required
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-xs text-ink"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="rounded-xl border border-border-subtle px-4 py-2 text-xs font-semibold text-ink hover:bg-canvas transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover transition-colors"
                >
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
