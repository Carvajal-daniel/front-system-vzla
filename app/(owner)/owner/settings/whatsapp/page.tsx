"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  ChevronDown,
  ChevronUp,
  Crown,
  FlaskConical,
  Loader2,
  Megaphone,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/components/ui/auth-guard";
import { Button } from "@/components/ui/button";
import { StatusBadge, StatusDot } from "@/components/ui/status-badge";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { ApiError } from "@/lib/api-client";
import { useLocale } from "@/lib/i18n/locale-context";
import {
  intelligenceApi,
  type BillingUsageSummaryResponse,
} from "@/lib/intelligence-api";
import { useCompanySettings } from "@/lib/use-company-settings";
import { usePlanLimits } from "@/lib/use-plan-limits";
import {
  notifyWhatsAppConnectionUpdated,
  whatsappConnectionApi,
  type ConnectEvolutionResponse,
  type TenantWhatsAppChannelStatusDTO,
  type WhatsAppChannelsStatusResponse,
  type WhatsAppConnectionState,
} from "@/lib/whatsapp-connection";
import {
  whatsappInboxApi,
  type WhatsAppConversationItem,
} from "@/lib/whatsapp-inbox";
import {
  whatsappChannelsApi,
  type WhatsAppChannelsOverviewResponse,
} from "@/lib/whatsapp-channels-api";
import {
  WhatsAppConnectionWizard,
  type MutedContactItem,
} from "./_components/connection-wizard";
import { GuidedAiConfigurator } from "./_components/guided-ai-configurator";
import {
  compileGuidedConfigToPrompt,
  DEFAULT_GUIDED_CONFIG,
  parsePromptToGuidedConfig,
  type GuidedReceptionistConfig,
} from "./_components/guided-prompt-config";
import { WhatsAppOverviewCards } from "./_components/overview-cards";
import { WhatsAppChannelsSplitPanel } from "./_components/whatsapp-channels-split-panel";

const fieldClass =
  "h-10 w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/25";

function getMutedStorageKey(companyId: string): string {
  return `cloudgo:whatsapp:muted-contacts:${companyId}`;
}

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

export default function WhatsAppSettingsPage() {
  const { locale } = useLocale();
  const es = locale === "es";
  const { session } = useSession();
  const { currentPlan } = usePlanLimits();

  const companyId = session.company.id;
  const companyName = session.company.companyName;
  const { settings: companySettings } = useCompanySettings(
    companyId,
    undefined,
    Boolean(companyId),
    true,
  );

  const [connection, setConnection] = useState<WhatsAppConnectionState | null>(
    null,
  );
  const [channelsState, setChannelsState] =
    useState<WhatsAppChannelsStatusResponse | null>(null);
  const [channelsOverview, setChannelsOverview] =
    useState<WhatsAppChannelsOverviewResponse | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<
    "channels" | "receptionist" | "reminders" | "inbox"
  >("channels");
  // Etapa 5: Pesquisa de satisfaÃƒÂ§ÃƒÂ£o automÃƒÂ¡tica (+10 min) e link Google Meu NegÃƒÂ³cio
  const [surveyEnabled, setSurveyEnabled] = useState(true);
  const [googleReviewUrl, setGoogleReviewUrl] = useState("");
  const [savingSurveySettings, setSavingSurveySettings] = useState(false);
  const [conversations, setConversations] = useState<WhatsAppConversationItem[]>(
    [],
  );
  const [billingUsage, setBillingUsage] =
    useState<BillingUsageSummaryResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Estado do Wizard Evolution (QR Code / Pairing Code e tela de sucesso)
  const [wizardOpen, setWizardOpen] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [connectResult, setConnectResult] =
    useState<ConnectEvolutionResponse | null>(null);

  // Estado da Recepcionista IA e Configurador Guiado
  const [aiAutopilotEnabled, setAiAutopilotEnabled] = useState(true);
  const [guidedConfig, setGuidedConfig] = useState<GuidedReceptionistConfig>(
    DEFAULT_GUIDED_CONFIG,
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Contatos silenciados (nÃƒÂ£o clientes) persistidos localmente por empresa
  const [mutedContacts, setMutedContacts] = useState<MutedContactItem[]>([]);

  // Bloco secundÃƒÂ¡rio Datafy (Campanhas em Massa)
  const [showDatafy, setShowDatafy] = useState(false);
  const [datafyEnabled, setDatafyEnabled] = useState(false);
  const [datafyInstanceId, setDatafyInstanceId] = useState("");
  const [datafyApiToken, setDatafyApiToken] = useState("");
  const [savingDatafy, setSavingDatafy] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !companyId) return;
    try {
      const raw = window.localStorage.getItem(getMutedStorageKey(companyId));
      if (!raw) return;
      const parsed = JSON.parse(raw) as MutedContactItem[];
      if (Array.isArray(parsed)) {
        setMutedContacts(parsed);
      }
    } catch {
      // Ignora conteÃƒÂºdo invÃƒÂ¡lido no storage local
    }
  }, [companyId]);

  const persistMutedContacts = useCallback(
    (next: MutedContactItem[]) => {
      setMutedContacts(next);
      if (typeof window !== "undefined" && companyId) {
        try {
          window.localStorage.setItem(
            getMutedStorageKey(companyId),
            JSON.stringify(next),
          );
        } catch {
          // Ignora erro de quota do storage
        }
      }
    },
    [companyId],
  );

  const syncFromState = useCallback((state: WhatsAppConnectionState) => {
    setConnection(state);
    setAiAutopilotEnabled(state.settings.aiAutopilotEnabled);
    setGuidedConfig(parsePromptToGuidedConfig(state.settings.aiSystemPrompt));
    setDatafyEnabled(state.datafy.enabled);
    setDatafyInstanceId(state.datafy.instanceId ?? "");
  }, []);

  const evolutionChannel: TenantWhatsAppChannelStatusDTO | undefined =
    channelsState?.channels.find((channel) => channel.provider === "EVOLUTION");

  const loadAll = useCallback(
    async (showLoader = true) => {
      if (showLoader) setLoading(true);
      else setRefreshing(true);

      try {
        const [state, channels, convRes, usageRes] = await Promise.all([
          whatsappConnectionApi.get(),
          whatsappConnectionApi.getChannelsStatus(),
          whatsappInboxApi
            .listConversations()
            .catch(() => ({ conversations: [] as WhatsAppConversationItem[] })),
          intelligenceApi.getBillingUsage().catch(() => null),
        ]);
        syncFromState(state);
        setChannelsState(channels);
        setConversations(convRes.conversations ?? []);
        setBillingUsage(usageRes);

        const evo = channels.channels.find((c) => c.provider === "EVOLUTION");
        const resolvedStatus =
          evo?.status ?? state.evolution.status ?? "DISCONNECTED";
        notifyWhatsAppConnectionUpdated(resolvedStatus);
        if (resolvedStatus === "CONNECTED") {
          setConnectResult(null);
        }
      } catch (error) {
        const message =
          error instanceof ApiError
            ? error.message
            : es
              ? "No fue posible cargar el estado de WhatsApp."
              : "NÃƒÂ£o foi possÃƒÂ­vel carregar o status do WhatsApp.";
        toast.error(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [es, syncFromState],
  );

  useEffect(() => {
    void loadAll(true);
    void whatsappChannelsApi
      .getOverview()
      .then((res) => setChannelsOverview(res))
      .catch(() => undefined);
    void whatsappChannelsApi
      .getSurveySettings()
      .then((res) => {
        setSurveyEnabled(res.enablePostVisitSurvey);
        setGoogleReviewUrl(res.googleReviewUrl ?? "");
      })
      .catch(() => undefined);
  }, [loadAll]);

  const currentEvolutionStatus =
    evolutionChannel?.status ?? connection?.evolution.status ?? "DISCONNECTED";
  const isEvolutionConnected = currentEvolutionStatus === "CONNECTED";
  const evolutionPhoneNumber =
    evolutionChannel?.phoneNumber ?? connection?.evolution.phoneNumber ?? null;

  // Polling leve a cada 5s em /v1/whatsapp/channels/status enquanto aguarda leitura do QR Code
  useEffect(() => {
    const shouldPoll =
      Boolean(connectResult) || currentEvolutionStatus === "QRCODE_PENDING";
    if (!shouldPoll || isEvolutionConnected) return;

    const interval = setInterval(() => {
      void whatsappConnectionApi
        .getChannelsStatus()
        .then((channels) => {
          setChannelsState(channels);
          const evo = channels.channels.find((c) => c.provider === "EVOLUTION");
          if (evo?.status) {
            notifyWhatsAppConnectionUpdated(evo.status);
          }
          if (evo?.status === "CONNECTED") {
            setConnectResult(null);
            setWizardOpen(true);
            toast.success(
              es
                ? "Ã‚Â¡WhatsApp conectado con ÃƒÂ©xito!"
                : "WhatsApp conectado com sucesso!",
            );
          }
        })
        .catch(() => undefined);
    }, 5000);
    return () => clearInterval(interval);
  }, [connectResult, currentEvolutionStatus, isEvolutionConnected, es]);

  // Conversas pausadas ou em modo HUMAN aguardando atendente humano
  const humanQueueCount = useMemo(() => {
    const nowMs = Date.now();
    return conversations.filter((conv) => {
      if (conv.assignedMode === "HUMAN") return true;
      if (conv.aiPausedUntil) {
        const untilMs = new Date(conv.aiPausedUntil).getTime();
        if (Number.isFinite(untilMs) && untilMs > nowMs) return true;
      }
      return false;
    }).length;
  }, [conversations]);

  const handleGenerateConnection = useCallback(async () => {
    setConnecting(true);
    try {
      const response = await whatsappConnectionApi.connectEvolution();
      notifyWhatsAppConnectionUpdated(response.status);
      if (response.status === "CONNECTED") {
        setConnectResult(null);
        await loadAll(false);
        toast.success(
          es ? "WhatsApp ya estÃƒÂ¡ conectado." : "WhatsApp jÃƒÂ¡ estÃƒÂ¡ conectado.",
        );
      } else {
        setConnectResult(response);
      }
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : es
            ? "No fue posible iniciar la conexiÃƒÂ³n de WhatsApp."
            : "NÃƒÂ£o foi possÃƒÂ­vel iniciar a conexÃƒÂ£o do WhatsApp.",
      );
    } finally {
      setConnecting(false);
    }
  }, [es, loadAll]);

  async function handleDisconnectEvolution() {
    setDisconnecting(true);
    try {
      await whatsappConnectionApi.disconnectEvolution();
      setConnectResult(null);
      notifyWhatsAppConnectionUpdated("DISCONNECTED");
      await loadAll(false);
      toast.success(
        es ? "WhatsApp desconectado." : "WhatsApp desconectado com sucesso.",
      );
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : es
            ? "No fue posible desconectar WhatsApp."
            : "NÃƒÂ£o foi possÃƒÂ­vel desconectar o WhatsApp.",
      );
    } finally {
      setDisconnecting(false);
    }
  }

  async function persistSettings(params: {
    nextAutopilot: boolean;
    nextConfig: GuidedReceptionistConfig;
    successMessage?: string;
  }) {
    setSavingSettings(true);
    try {
      const compiledPrompt = compileGuidedConfigToPrompt(params.nextConfig);
      const updated = await whatsappConnectionApi.saveSettings({
        aiAutopilotEnabled: params.nextAutopilot,
        aiSystemPrompt: compiledPrompt,
      });
      syncFromState(updated);
      toast.success(
        params.successMessage ??
          (es
            ? "ConfiguraciÃƒÂ³n de la Recepcionista IA guardada."
            : "ConfiguraÃƒÂ§ÃƒÂµes da Recepcionista IA salvas!"),
      );
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : es
            ? "No fue posible guardar la configuraciÃƒÂ³n."
            : "NÃƒÂ£o foi possÃƒÂ­vel salvar as configuraÃƒÂ§ÃƒÂµes.",
      );
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleToggleAutopilot(enabled: boolean) {
    setAiAutopilotEnabled(enabled);
    await persistSettings({
      nextAutopilot: enabled,
      nextConfig: guidedConfig,
      successMessage: enabled
        ? es
          ? "Recepcionista IA activada."
          : "Recepcionista IA ativada!"
        : es
          ? "Recepcionista IA pausada (solo recordatorios activos)."
          : "Recepcionista IA desativada (apenas lembretes ativos).",
    });
  }

  async function handleSelectWizardMode(enableAi: boolean) {
    setAiAutopilotEnabled(enableAi);
    await persistSettings({
      nextAutopilot: enableAi,
      nextConfig: guidedConfig,
      successMessage: enableAi
        ? es
          ? "Modo Recepcionista IA seleccionado."
          : "Modo Recepcionista IA selecionado."
        : es
          ? "Modo Solo Recordatorios seleccionado."
          : "Modo Apenas Lembretes selecionado.",
    });
  }

  async function handleSaveGuidedTopic(nextConfig: GuidedReceptionistConfig) {
    setGuidedConfig(nextConfig);
    await persistSettings({
      nextAutopilot: aiAutopilotEnabled,
      nextConfig,
      successMessage: es
        ? "Tema guardado y compilado en tu agente IA."
        : "TÃƒÂ³pico salvo e compilado na sua Recepcionista IA!",
    });
  }

  async function handleAddMutedContact(input: { label: string; phone: string }) {
    const newItem: MutedContactItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label: input.label,
      phone: input.phone,
    };
    const next = [newItem, ...mutedContacts];
    persistMutedContacts(next);

    // Se jÃƒÂ¡ existir conversa com esse nÃƒÂºmero no Inbox, pausa a IA imediatamente (24h)
    const targetDigits = normalizePhoneDigits(input.phone);
    const matchingConv = conversations.find((conv) => {
      const convDigits = normalizePhoneDigits(conv.phone);
      return (
        convDigits === targetDigits ||
        convDigits.endsWith(targetDigits) ||
        targetDigits.endsWith(convDigits)
      );
    });

    if (matchingConv) {
      try {
        await whatsappInboxApi.pauseAi(matchingConv.id, 1440);
        await loadAll(false);
      } catch {
        // MantÃƒÂ©m o contato registrado mesmo se a pausa imediata falhar
      }
    }

    toast.success(
      es
        ? "Contacto agregado a la lista de silenciados."
        : "Contato adicionado aos silenciados.",
    );
  }

  function handleRemoveMutedContact(id: string) {
    persistMutedContacts(mutedContacts.filter((item) => item.id !== id));
    toast.info(es ? "Contacto eliminado." : "Contato removido dos silenciados.");
  }

  async function handleSaveDatafy(event: React.FormEvent) {
    event.preventDefault();
    setSavingDatafy(true);
    try {
      const updated = await whatsappConnectionApi.saveDatafy({
        enabled: true,
        datafyInstanceId: datafyInstanceId.trim(),
        ...(datafyApiToken.trim()
          ? { datafyApiToken: datafyApiToken.trim() }
          : {}),
      });
      syncFromState(updated);
      setDatafyApiToken("");
      toast.success(
        es
          ? "Credenciales de Datafy validadas y guardadas."
          : "Credenciais da Datafy validadas e salvas com sucesso.",
      );
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : es
            ? "No fue posible guardar las credenciales de Datafy."
            : "NÃƒÂ£o foi possÃƒÂ­vel salvar as credenciais da Datafy.",
      );
    } finally {
      setSavingDatafy(false);
    }
  }

  async function handleDisableDatafy() {
    setSavingDatafy(true);
    try {
      const updated = await whatsappConnectionApi.saveDatafy({
        enabled: false,
      });
      syncFromState(updated);
      toast.info(
        es ? "Canal de campaÃƒÂ±as desactivado." : "Canal de campanhas desativado.",
      );
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : es
            ? "No fue posible desactivar Datafy."
            : "NÃƒÂ£o foi possÃƒÂ­vel desativar a Datafy.",
      );
    } finally {
      setSavingDatafy(false);
    }
  }

  const shouldShowWizard = !isEvolutionConnected || wizardOpen;
  const isDatafyConnected =
    Boolean(connection?.datafy.enabled) &&
    connection?.datafy.status === "CONNECTED";

  const aiUsed = billingUsage?.aiSessions.used ?? 0;
  const aiLimit = billingUsage?.aiSessions.limit ?? 0;
  const aiPercent =
    billingUsage?.aiSessions.percentage ??
    (aiLimit > 0 ? Math.min(100, Math.round((aiUsed / aiLimit) * 100)) : 0);

  return (
    <div className="w-full space-y-6 sm:space-y-8">

      {/* CabeÃƒÂ§alho */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2.5 text-xl sm:text-2xl font-bold tracking-tight text-ink">
            <span className="grid size-9 place-items-center rounded-xl border border-border-subtle bg-subtle text-ink-secondary">
              <WhatsAppIcon className="size-5" />
            </span>
            WhatsApp
          </h1>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => void loadAll(false)}
          disabled={loading || refreshing}
          className="min-h-11 rounded-xl border-border-subtle bg-surface text-xs font-semibold text-ink hover:border-border-strong hover:bg-subtle cursor-pointer sm:min-h-9"
        >
          <RefreshCw
            size={14}
            className={refreshing ? "animate-spin" : ""}
            aria-hidden="true"
          />
          {es ? "Actualizar estado" : "Atualizar status"}
        </Button>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface py-20 shadow-xs">
          <Loader2 className="size-8 animate-spin text-accent" />
          <p className="mt-3 text-xs text-ink-muted">
            {es
              ? "Cargando estado de canales y mÃƒÂ©tricas..."
              : "Carregando status dos canais e mÃƒÂ©tricas..."}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Sub-abas unificadas na mesma pÃƒÂ¡gina (Etapa 2) */}
          <nav
            role="tablist"
            aria-label="SeÃƒÂ§ÃƒÂµes de WhatsApp"
            className="flex min-w-0 gap-1.5 overflow-x-auto rounded-2xl border border-border-subtle bg-surface p-1.5 shadow-xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {(
              [
                { id: "channels", label: "ConexÃƒÂ£o & Canais" },
                { id: "receptionist", label: "Recepcionista" },
                { id: "reminders", label: "Lembretes & Regras" },
                { id: "inbox", label: "Inbox & Atendimento" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                id={`whatsapp-settings-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={activeSubTab === tab.id}
                tabIndex={activeSubTab === tab.id ? 0 : -1}
                onClick={() => setActiveSubTab(tab.id)}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                  event.preventDefault();
                  const index = tab.id === "channels" ? 0 : tab.id === "receptionist" ? 1 : tab.id === "reminders" ? 2 : 3;
                  const next = ["channels", "receptionist", "reminders", "inbox"][(index + (event.key === "ArrowRight" ? 1 : 3)) % 4] as typeof activeSubTab;
                  setActiveSubTab(next);
                  document.getElementById(`whatsapp-settings-tab-${next}`)?.focus();
                }}
                className={`min-h-10 shrink-0 rounded-xl px-3.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  activeSubTab === tab.id
                    ? "bg-accent text-accent-ink shadow-xs"
                    : "text-ink-secondary hover:bg-subtle hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* 1. Cards de VisÃƒÂ£o Geral no topo */}
          <WhatsAppOverviewCards
            es={es}
            status={currentEvolutionStatus}
            phoneNumber={evolutionPhoneNumber}
            remindersSent30d={billingUsage?.outboundMessages.used ?? 0}
            humanQueueCount={humanQueueCount}
          />

          {/* ABA 1: ConexÃƒÂ£o & Canais (Evolution API vs. API Oficial Datafy / YCloud) */}
          {activeSubTab === "channels" && (
            <div role="tabpanel" className="space-y-6">
            <div className="space-y-6">
              <WhatsAppChannelsSplitPanel
                overview={channelsOverview}
                connectingEvolution={connecting}
                disconnectingEvolution={disconnecting}
                onConnectEvolution={() => setWizardOpen(true)}
                onDisconnectEvolution={() => void handleDisconnectEvolution()}
                onSavedOfficial={() => {
                  void loadAll(false);
                  void whatsappChannelsApi
                    .getOverview()
                    .then((res) => setChannelsOverview(res))
                    .catch(() => undefined);
                }}
              />

              {shouldShowWizard && (
                <WhatsAppConnectionWizard
                  es={es}
                  companyId={companyId}
                  status={currentEvolutionStatus}
                  phoneNumber={evolutionPhoneNumber}
                  aiAutopilotEnabled={aiAutopilotEnabled}
                  connecting={connecting}
                  connectResult={connectResult}
                  mutedContacts={mutedContacts}
                  onSelectServiceMode={handleSelectWizardMode}
                  onGenerateConnection={handleGenerateConnection}
                  onRefreshStatus={async () => {
                    await loadAll(false);
                    await whatsappChannelsApi
                      .getOverview()
                      .then((res) => setChannelsOverview(res))
                      .catch(() => undefined);
                  }}
                  onAddMutedContact={handleAddMutedContact}
                  onRemoveMutedContact={handleRemoveMutedContact}
                  onClose={
                    isEvolutionConnected ? () => setWizardOpen(false) : undefined
                  }
                />
              )}
            </div>
            </div>
          )}

          {/* ABA 2: Recepcionista IA (com toggle simples "Apenas Lembretes (Pausar IA)") */}
          {activeSubTab === "receptionist" && (
            <div className="grid gap-4 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
              <section className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-5 lg:sticky lg:top-16">
                <div>
                  <h2 className="text-base font-semibold text-ink">Atendimento automático</h2>
                  <p className="mt-1 text-sm text-ink-secondary">Responda mensagens recebidas automaticamente.</p>
                </div>
                <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 rounded-xl border border-border-subtle bg-subtle/50 px-3">
                  <span className="text-sm font-medium text-ink">Responder mensagens automaticamente</span>
                  <span className="relative inline-flex shrink-0 items-center">
                    <input type="checkbox" role="switch" aria-checked={aiAutopilotEnabled} className="peer sr-only" disabled={savingSettings} checked={aiAutopilotEnabled} onChange={(event) => void handleToggleAutopilot(event.target.checked)} />
                    <span className="h-6 w-11 rounded-full bg-border-strong transition-colors peer-checked:bg-accent after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-surface after:transition-transform peer-checked:after:translate-x-5" />
                  </span>
                </label>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-sm"><span className="text-ink-secondary">Uso do mês</span>{billingUsage && <span className="font-semibold tabular-nums text-ink">{aiUsed} / {aiLimit}</span>}</div>
                  {billingUsage && <div className="h-2 overflow-hidden rounded-full bg-subtle"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, aiPercent)}%` }} /></div>}
                </div>
                <Link href="/owner/whatsapp" className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border-subtle px-4 text-sm font-semibold text-ink hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"><FlaskConical size={16} aria-hidden="true" />Testar no simulador</Link>
              </section>
              <GuidedAiConfigurator es={es} companyName={companyName} config={guidedConfig} saving={savingSettings} onSaveConfig={handleSaveGuidedTopic} />
            </div>
          )}
          {/* ABA 3: Lembretes & Regras (inclui Etapa 5: Pesquisa PÃƒÂ³s-Atendimento +10 min & Google Meu NegÃƒÂ³cio) */}
          {activeSubTab === "reminders" && (
            <div className="space-y-4">
              <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-ink">
                      Pesquisa de ExperiÃƒÂªncia PÃƒÂ³s-Atendimento (+10 min)
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Enviada automaticamente 10 minutos apÃƒÂ³s concluir o atendimento (janela comercial 08h30Ã¢â‚¬â€œ21h00, mÃƒÂ¡x. 1 pesquisa a cada 15 dias por cliente).
                    </p>
                  </div>
                  <label className="inline-flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border border-border-subtle bg-subtle/50 px-3">
                    <span className="text-xs font-semibold text-ink">
                      Pesquisa de satisfaÃƒÂ§ÃƒÂ£o automÃƒÂ¡tica (10 min apÃƒÂ³s concluir)
                    </span>
                    <span className="relative inline-flex items-center shrink-0">
                      <input
                        type="checkbox"
                        role="switch"
                        aria-checked={surveyEnabled}
                        className="peer sr-only"
                        disabled={savingSurveySettings}
                        checked={surveyEnabled}
                        onChange={(e) => setSurveyEnabled(e.target.checked)}
                      />
                      <span className="h-6 w-11 rounded-full bg-border-strong transition-colors peer-checked:bg-accent after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-surface after:transition-transform peer-checked:after:translate-x-5" />
                    </span>
                  </label>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="google-review-url-input"
                    className="text-xs font-semibold text-ink"
                  >
                    Link de avaliaÃƒÂ§ÃƒÂ£o do Google Meu NegÃƒÂ³cio (enviado quando o cliente der nota 4 ou 5)
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      id="google-review-url-input"
                      type="url"
                      value={googleReviewUrl}
                      onChange={(e) => setGoogleReviewUrl(e.target.value)}
                      placeholder="https://g.page/r/seu-estabelecimento/review"
                      className={fieldClass}
                    />
                    <Button
                      type="button"
                      disabled={savingSurveySettings}
                      onClick={async () => {
                        setSavingSurveySettings(true);
                        try {
                          const saved = await whatsappChannelsApi.updateSurveySettings({
                            enablePostVisitSurvey: surveyEnabled,
                            googleReviewUrl: googleReviewUrl.trim() || null,
                          });
                          setSurveyEnabled(saved.enablePostVisitSurvey);
                          setGoogleReviewUrl(saved.googleReviewUrl ?? "");
                          toast.success("ConfiguraÃƒÂ§ÃƒÂµes da pesquisa pÃƒÂ³s-atendimento salvas!");
                        } catch (err) {
                          toast.error(
                            err instanceof ApiError
                              ? err.message
                              : "NÃƒÂ£o foi possÃƒÂ­vel salvar as configuraÃƒÂ§ÃƒÂµes da pesquisa.",
                          );
                        } finally {
                          setSavingSurveySettings(false);
                        }
                      }}
                      className="min-h-10 shrink-0 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover cursor-pointer"
                    >
                      {savingSurveySettings && <Loader2 className="size-3.5 animate-spin" />}
                      Salvar Regras da Pesquisa
                    </Button>
                  </div>
                </div>
              </section>

              <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-ink">
                      Lembretes AutomÃƒÂ¡ticos & Regras de Disparo
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Lembretes transacionais (24h e 2h antes do atendimento) continuam ativos mesmo quando a Recepcionista IA estiver pausada e nÃƒÂ£o consomem cota de SessÃƒÂµes de IA.
                    </p>
                  </div>
                  <StatusBadge
                    tone={companySettings.reminders?.enabled ? "success" : "neutral"}
                    label={
                      companySettings.reminders?.enabled
                        ? "Lembretes Ativos"
                        : "Desativados"
                    }
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                  <div className="rounded-xl border border-border-subtle bg-canvas/40 p-3.5">
                    <p className="font-semibold text-ink">Lembrete 24h & 2h</p>
                    <p className="mt-1 text-ink-secondary">
                      Enviado automaticamente pelo canal conectado e registrado no Inbox interno.
                    </p>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-canvas/40 p-3.5">
                    <p className="font-semibold text-ink">Notas 1 a 3 (Resgate)</p>
                    <p className="mt-1 text-ink-secondary">
                      Pausa a IA por 2h, notifica o dono e cria card de resgate no Assistente.
                    </p>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-canvas/40 p-3.5">
                    <p className="font-semibold text-ink">ProteÃƒÂ§ÃƒÂ£o Anti-Ban (Evolution)</p>
                    <p className="mt-1 text-ink-secondary">
                      MÃƒÂ¡x. 20 envios/hora e 80/dia com intervalo aleatÃƒÂ³rio de 15Ã¢â‚¬â€œ45s.
                    </p>
                  </div>
                </div>

                <div className="pt-1">
                  <Link
                    href="/owner/settings"
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 text-xs font-semibold text-ink hover:bg-subtle transition-colors"
                  >
                    Personalizar templates de lembrete em ConfiguraÃƒÂ§ÃƒÂµes Gerais
                  </Link>
                </div>
              </section>
            </div>
          )}

          {/* ABA 4: Inbox & Atendimento */}
          {activeSubTab === "inbox" && (
            <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-6 shadow-xs sm:flex-row sm:items-center">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-ink">
                  Inbox & Atendimento em Tempo Real
                </h2>
                <p className="text-xs text-ink-muted">
                  Acompanhe todas as mensagens enviadas pela IA, lembretes, agenda e clientes no histÃƒÂ³rico interno unificado Ã¢â‚¬â€ sem links externos.
                </p>
              </div>
              <Link
                href="/owner/whatsapp"
                className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover transition-colors"
              >
                Abrir Inbox Completo
              </Link>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
