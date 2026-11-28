"use client";

import { useRef, useState } from "react";
import { useBarGrow } from "@/lib/motion";
import {
  Check,
  CheckCheck,
  ChevronRight,
  CreditCard,
  Crown,
  Loader2,
  MessageSquareText,
  Repeat,
  Save,
  Sparkles,
  UserRoundCog,
} from "lucide-react";
import { AgendaDialog } from "@/components/ui/agenda-controls";
import { Button } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/status-badge";
import {
  countConfiguredTopics,
  HANDOFF_TRIGGER_OPTIONS,
  isTopicConfigured,
  type GuidedReceptionistConfig,
  type GuidedTopicId,
} from "./guided-prompt-config";

const inputClass =
  "h-10 w-full rounded-xl border border-border-subtle bg-canvas/50 px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/25";

const textareaClass =
  "w-full rounded-xl border border-border-subtle bg-canvas/50 p-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/25";

export interface GuidedAiConfiguratorProps {
  es: boolean;
  companyName: string;
  config: GuidedReceptionistConfig;
  saving: boolean;
  onSaveConfig: (nextConfig: GuidedReceptionistConfig) => Promise<void>;
}

export function GuidedAiConfigurator({
  es,
  companyName,
  config,
  saving,
  onSaveConfig,
}: GuidedAiConfiguratorProps) {
  const [activeTopic, setActiveTopic] = useState<GuidedTopicId | null>(null);
  const [draft, setDraft] = useState<GuidedReceptionistConfig>(config);

  const configuredCount = countConfiguredTopics(config);
  const allConfigured = configuredCount === 6;
  const progressPercent = Math.round((configuredCount / 6) * 100);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useBarGrow(progressBarRef, {
    axis: "x",
    duration: 0.4,
    ready: !allConfigured,
  });

  const topics: Array<{
    id: GuidedTopicId;
    index: string;
    title: string;
    subtitle: string;
    icon: typeof Sparkles;
  }> = [
    {
      id: "presentation",
      index: "01",
      title: es
        ? "Nombre y presentación del asistente"
        : "Nome e apresentação do atendente",
      subtitle: config.attendantName
        ? `${config.attendantName} · ${
            config.attendantTone === "professional"
              ? es
                ? "Profesional"
                : "Profissional"
              : config.attendantTone === "casual"
                ? es
                  ? "Cercano"
                  : "Descontraído"
                : "Cordial"
          }`
        : es
          ? "Define nombre, tono y vista previa en burbuja de WhatsApp"
          : "Defina nome, tom de voz e veja o preview ao vivo no WhatsApp",
      icon: Sparkles,
    },
    {
      id: "recurring",
      index: "02",
      title: es
        ? "Sugerencia para clientes recurrentes"
        : "Sugestão para clientes recorrentes",
      subtitle:
        config.recurringBehavior === "suggest_usual"
          ? es
            ? "Sugerir el servicio/barbero habitual"
            : "Sugerir 'o de sempre' automaticamente"
          : config.recurringBehavior === "ask_every_time"
            ? es
              ? "Preguntar servicio/barbero cada vez"
              : "Perguntar serviço/barbeiro a cada visita"
            : es
              ? "Elige entre sugerir 'lo de siempre' o preguntar cada vez"
              : "Escolha entre sugerir o de sempre ou perguntar a cada vez",
      icon: Repeat,
    },
    {
      id: "policies",
      index: "03",
      title: es
        ? "Pagos y reglas de atraso / cancelación"
        : "Formas de pagamento e regras de cancelamento/atraso",
      subtitle: config.paymentMethods
        ? config.paymentMethods
        : es
          ? "PIX, tarjeta, tolerancia de atraso y cancelación"
          : "PIX, cartão, tolerância de atraso e cancelamento",
      icon: CreditCard,
    },
    {
      id: "plans",
      index: "04",
      title: es
        ? "Divulgación de planes de suscripción"
        : "Divulgação de planos de assinatura",
      subtitle:
        config.promotePlans === true
          ? es
            ? "Promoción activa de clubes y suscripciones"
            : "Divulgação ativa de clubes e assinaturas"
          : config.promotePlans === false
            ? es
              ? "Solo responder si el cliente pregunta"
              : "Informar apenas quando o cliente perguntar"
            : es
              ? "Cómo presentar tus clubes o planes mensuales"
              : "Defina como apresentar seus clubes e assinaturas",
      icon: Crown,
    },
    {
      id: "handoff",
      index: "05",
      title: es
        ? "Cuándo transferir a atención humana"
        : "Quando transferir para atendimento humano",
      subtitle:
        config.handoffTriggers.length > 0
          ? `${config.handoffTriggers.length} ${
              es ? "regla(s) activa(s)" : "regra(s) ativa(s)"
            }`
          : es
            ? "Quejas, descuentos, eventos o solicitud directa"
            : "Reclamações, descontos, eventos ou pedido direto",
      icon: UserRoundCog,
    },
    {
      id: "extra",
      index: "06",
      title: es ? "Instrucciones extras libres" : "Instruções extras livres",
      subtitle: config.extraInstructions
        ? `${config.extraInstructions.slice(0, 68)}${
            config.extraInstructions.length > 68 ? "..." : ""
          }`
        : es
          ? "Estacionamiento, café de cortesía o detalles únicos"
          : "Estacionamento, cortesias ou orientações extras",
      icon: MessageSquareText,
    },
  ];

  function openTopic(id: GuidedTopicId) {
    setDraft({
      ...config,
      handoffTriggers: [...config.handoffTriggers],
    });
    setActiveTopic(id);
  }

  async function handleConfirmTopic(event: React.FormEvent) {
    event.preventDefault();
    await onSaveConfig(draft);
    setActiveTopic(null);
  }

  function toggleHandoffTrigger(id: string) {
    setDraft((prev) => ({
      ...prev,
      handoffTriggers: prev.handoffTriggers.includes(id)
        ? prev.handoffTriggers.filter((item) => item !== id)
        : [...prev.handoffTriggers, id],
    }));
  }

  // Mensagem renderizada ao vivo no balão de WhatsApp (Tópico 1)
  const previewGreeting = (() => {
    const attendant = draft.attendantName.trim();
    const customLine = draft.welcomeGreeting.trim();
    const brand = companyName || "Barbearia";
    const intro =
      customLine ||
      (draft.attendantTone === "professional"
        ? es
          ? `Hola, bienvenido a ${brand}.${attendant ? ` Soy ${attendant}, tu asistente virtual.` : ""}`
          : `Olá! Seja bem-vindo à ${brand}.${attendant ? ` Sou ${attendant}, seu assistente virtual.` : ""}`
        : draft.attendantTone === "casual"
          ? es
            ? `¡Hola! ¿Todo bien? 💈✂️${attendant ? ` Aquí ${attendant} de ${brand}.` : ` Bienvenido a ${brand}.`}`
            : `Olá! Tudo bem? 💈✂️${attendant ? ` Aqui é ${attendant}, da ${brand}.` : ` Seja bem-vindo à ${brand}!`}`
          : es
            ? `¡Hola! ¿Cómo estás? 💈✂️ Bienvenido a ${brand}.${attendant ? ` Soy ${attendant}.` : ""}`
            : `Olá! Tudo bem? 💈✂️ Seja bem-vindo à ${brand}!${attendant ? ` Sou ${attendant}.` : ""}`);

    return [
      intro,
      "",
      es ? "Cómo puedo ayudarte hoy:" : "Como posso te ajudar hoje:",
      es
        ? "1️⃣ Agendar un horario"
        : '1️⃣ Agendar um horário (diga o serviço, barbeiro ou "tanto faz", e o dia/hora)',
      es
        ? "2️⃣ Ver catálogo completo de servicios"
        : "2️⃣ Ver catálogo completo de serviços",
      es
        ? "3️⃣ Conocer planes de suscripción 👑"
        : "3️⃣ Conhecer nossos planos de assinatura 👑",
      es ? "4️⃣ Hablar con un humano" : "4️⃣ Falar com um atendente",
    ].join("\n");
  })();

  const activeTopicMeta = topics.find((t) => t.id === activeTopic);

  return (
    <section className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 shadow-xs">
      {/* Cabeçalho e progresso: 6/6 mostra texto + check neutro; barra só aparece se incompleto */}
      <div className="space-y-3 border-b border-border-subtle pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">
              {es
                ? "Configurador Guiado de la Recepcionista IA"
                : "Configurador Guiado da Recepcionista IA"}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {es
                ? "Personaliza cada tema sin escribir prompts desde cero. Al guardar, se compila automáticamente para tu agente."
                : "Personalize cada tópico sem precisar escrever prompts do zero. Ao salvar, compilamos automaticamente para o seu agente."}
            </p>
          </div>

          {allConfigured ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary tabular-nums">
              <Check size={14} aria-hidden="true" className="text-ink-secondary" />
              {es ? "6 de 6 configurados" : "6 de 6 configurados"}
            </span>
          ) : (
            <span className="text-xs font-semibold text-ink-secondary tabular-nums">
              {configuredCount} {es ? "de 6 configurados" : "de 6 configurados"}
            </span>
          )}
        </div>

        {!allConfigured && (
          <div ref={progressBarRef} className="h-1.5 w-full overflow-hidden rounded-full border border-border-subtle bg-subtle">
            <div
              data-motion-bar
              className="h-full w-full origin-left rounded-full bg-accent transition-transform duration-300"
              style={{ transform: `scaleX(${progressPercent / 100})` }}
            />
          </div>
        )}
      </div>

      {/* Lista clicável dos 6 tópicos: cartões neutros, título em até 2 linhas, índice discreto */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {topics.map((topic) => {
          const Icon = topic.icon;
          const done = isTopicConfigured(config, topic.id);
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => openTopic(topic.id)}
              className="group flex min-h-20 items-start justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 text-left transition-[color,background-color,border-color] hover:border-border-strong hover:bg-subtle/40 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-border-subtle bg-subtle text-ink-secondary">
                  <Icon size={17} aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 shrink-0 text-xs font-medium text-ink-muted tabular-nums">
                      {topic.index}
                    </span>
                    <p className="line-clamp-2 text-sm font-semibold leading-snug text-ink">
                      {topic.title}
                    </p>
                  </div>
                  <p className="line-clamp-1 text-xs text-ink-muted">
                    {topic.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 pt-0.5">
                {done ? (
                  <span
                    className="inline-flex items-center text-ink-secondary"
                    aria-label={es ? "Configurado" : "Configurado"}
                    title={es ? "Configurado" : "Configurado"}
                  >
                    <Check size={15} aria-hidden="true" />
                  </span>
                ) : (
                  <StatusDot
                    tone="warning"
                    label={es ? "Pendiente" : "Pendente"}
                  />
                )}
                <ChevronRight
                  size={16}
                  aria-hidden="true"
                  className="text-ink-muted transition-transform group-hover:translate-x-0.5"
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Modal de edição do tópico selecionado */}
      {activeTopic && activeTopicMeta && (
        <AgendaDialog
          centered
          title={`${activeTopicMeta.index}. ${activeTopicMeta.title}`}
          onClose={() => setActiveTopic(null)}
        >
          <form onSubmit={handleConfirmTopic} className="space-y-4">
            {activeTopic === "presentation" && (
              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink-secondary">
                    {es
                      ? "Nombre del asistente (opcional)"
                      : "Nome do atendente (opcional)"}
                  </span>
                  <input
                    type="text"
                    maxLength={60}
                    value={draft.attendantName}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        attendantName: e.target.value,
                      }))
                    }
                    placeholder={es ? "Ej.: Sofía / Lucas" : "Ex.: Bia / Léo"}
                    className={inputClass}
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-ink-secondary">
                    {es ? "Tono de conversación" : "Tom de voz"}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        {
                          id: "friendly",
                          pt: "Cordial",
                          es: "Cordial",
                        },
                        {
                          id: "casual",
                          pt: "Descontraído",
                          es: "Cercano",
                        },
                        {
                          id: "professional",
                          pt: "Profissional",
                          es: "Profesional",
                        },
                      ] as const
                    ).map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={draft.attendantTone === option.id}
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            attendantTone: option.id,
                          }))
                        }
                        className={`min-h-11 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-9 ${
                          draft.attendantTone === option.id
                            ? "border-accent bg-accent text-accent-ink shadow-xs"
                            : "border-border-subtle bg-surface text-ink-secondary hover:bg-subtle hover:text-ink"
                        }`}
                      >
                        {es ? option.es : option.pt}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink-secondary">
                    {es
                      ? "Frase de bienvenida personalizada (opcional)"
                      : "Frase de boas-vindas personalizada (opcional)"}
                  </span>
                  <input
                    type="text"
                    maxLength={220}
                    value={draft.welcomeGreeting}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        welcomeGreeting: e.target.value,
                      }))
                    }
                    placeholder={
                      es
                        ? "Ej.: ¡Hola! Qué gusto recibirte en nuestra barbería 💈"
                        : "Ex.: Fala, campeão! Bem-vindo à nossa barbearia 💈✂️"
                    }
                    className={inputClass}
                  />
                </label>

                {/* Preview ao vivo de balão de WhatsApp */}
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    {es
                      ? "Vista previa en vivo (WhatsApp)"
                      : "Preview ao vivo (WhatsApp)"}
                  </span>
                  <div className="rounded-2xl border border-border-subtle bg-[#0b141a] p-4">
                    <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-[#005c4b] px-3.5 py-2.5 text-xs leading-relaxed text-[#e9edef] shadow-sm whitespace-pre-line">
                      {previewGreeting}
                      <div className="mt-1 flex items-center justify-end gap-1 text-xs text-[#aebac1]">
                        <span>14:32</span>
                        <CheckCheck size={13} className="text-[#53bdeb]" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTopic === "recurring" && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={draft.recurringBehavior === "suggest_usual"}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        recurringBehavior: "suggest_usual",
                      }))
                    }
                    className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      draft.recurringBehavior === "suggest_usual"
                        ? "border-border-strong border-l-[3px] border-l-accent bg-subtle text-ink"
                        : "border-border-subtle bg-surface hover:border-border-strong"
                    }`}
                  >
                    <p className="text-sm font-semibold text-ink">
                      {es
                        ? "Sugerir 'lo de siempre' automáticamente"
                        : "Sugerir 'o de sempre' automaticamente"}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {es
                        ? "Menciona el servicio y barbero más frecuentes del cliente para agilizar la reserva."
                        : "Cita o serviço e barbeiro habituais do cliente logo na primeira mensagem para agilizar o agendamento."}
                    </p>
                  </button>

                  <button
                    type="button"
                    aria-pressed={draft.recurringBehavior === "ask_every_time"}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        recurringBehavior: "ask_every_time",
                      }))
                    }
                    className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      draft.recurringBehavior === "ask_every_time"
                        ? "border-border-strong border-l-[3px] border-l-accent bg-subtle text-ink"
                        : "border-border-subtle bg-surface hover:border-border-strong"
                    }`}
                  >
                    <p className="text-sm font-semibold text-ink">
                      {es
                        ? "Preguntar servicio y barbero cada vez"
                        : "Perguntar serviço e barbeiro a cada vez"}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {es
                        ? "Saluda por su nombre pero siempre pregunta qué desea hacerse hoy."
                        : "Cumprimenta pelo nome, mas sempre pergunta qual serviço e profissional ele prefere hoje."}
                    </p>
                  </button>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink-secondary">
                    {es ? "Nota adicional (opcional)" : "Observação extra (opcional)"}
                  </span>
                  <input
                    type="text"
                    maxLength={200}
                    value={draft.recurringNote}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        recurringNote: e.target.value,
                      }))
                    }
                    placeholder={
                      es
                        ? "Ej.: Ofrecer también perfilado de cejas como adicional."
                        : "Ex.: Oferecer sobrancelha ou barba como adicional."
                    }
                    className={inputClass}
                  />
                </label>
              </div>
            )}

            {activeTopic === "policies" && (
              <div className="space-y-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink-secondary">
                    {es ? "Formas de pago aceptadas" : "Formas de pagamento aceitas"}
                  </span>
                  <input
                    type="text"
                    maxLength={220}
                    value={draft.paymentMethods}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        paymentMethods: e.target.value,
                      }))
                    }
                    placeholder="Ex.: PIX, Cartão de Crédito/Débito e Dinheiro"
                    className={inputClass}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink-secondary">
                    {es ? "Tolerancia de atraso" : "Tolerância de atraso"}
                  </span>
                  <input
                    type="text"
                    maxLength={220}
                    value={draft.delayTolerance}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        delayTolerance: e.target.value,
                      }))
                    }
                    placeholder="Ex.: Tolerância máxima de 10 minutos."
                    className={inputClass}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink-secondary">
                    {es
                      ? "Regla de cancelación / reprogramación"
                      : "Regra de cancelamento / remarcação"}
                  </span>
                  <input
                    type="text"
                    maxLength={220}
                    value={draft.cancellationPolicy}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        cancellationPolicy: e.target.value,
                      }))
                    }
                    placeholder="Ex.: Avisar com pelo menos 2 horas de antecedência."
                    className={inputClass}
                  />
                </label>
              </div>
            )}

            {activeTopic === "plans" && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={draft.promotePlans === true}
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, promotePlans: true }))
                    }
                    className={`min-h-11 rounded-xl border p-3 text-left text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      draft.promotePlans === true
                        ? "border-accent bg-accent text-accent-ink shadow-xs"
                        : "border-border-subtle bg-surface text-ink-secondary hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    {es
                      ? "Promover activamente"
                      : "Divulgar ativamente"}
                  </button>
                  <button
                    type="button"
                    aria-pressed={draft.promotePlans === false}
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, promotePlans: false }))
                    }
                    className={`min-h-11 rounded-xl border p-3 text-left text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      draft.promotePlans === false
                        ? "border-accent bg-accent text-accent-ink shadow-xs"
                        : "border-border-subtle bg-surface text-ink-secondary hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    {es
                      ? "Solo si preguntan"
                      : "Apenas se perguntarem"}
                  </button>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink-secondary">
                    {es
                      ? "Resumen o argumento de tus planes"
                      : "Resumo ou destaque dos planos de assinatura"}
                  </span>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={draft.plansPitch}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        plansPitch: e.target.value,
                      }))
                    }
                    placeholder="Ex.: Clube Prime por R$ 149/mês com cortes ilimitados de segunda a quarta e 10% OFF em produtos."
                    className={textareaClass}
                  />
                </label>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border-subtle bg-canvas/40 p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={draft.offerPlansToNewClients}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        offerPlansToNewClients: event.target.checked,
                      }))
                    }
                    className="mt-0.5 size-4 cursor-pointer accent-accent"
                  />
                  <span>
                    <span className="block font-semibold text-ink">
                      {es
                        ? "Ofrecer el Club a clientes nuevos"
                        : "Oferecer o Clube a clientes novos"}
                    </span>
                    <span className="mt-0.5 block text-ink-muted">
                      {es
                        ? "Presentar los planes en el primer contacto sin inventar precios ni beneficios."
                        : "Apresentar os planos no primeiro contato sem inventar preços ou benefícios."}
                    </span>
                  </span>
                </label>
              </div>
            )}

            {activeTopic === "handoff" && (
              <div className="space-y-3">
                <div className="space-y-2">
                  {HANDOFF_TRIGGER_OPTIONS.map((opt) => {
                    const checked = draft.handoffTriggers.includes(opt.id);
                    return (
                      <label
                        key={opt.id}
                        className={`flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium cursor-pointer transition-colors sm:min-h-10 ${
                          checked
                            ? "border-border-strong border-l-[3px] border-l-accent bg-subtle text-ink"
                            : "border-border-subtle bg-surface text-ink-secondary hover:bg-subtle/50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleHandoffTrigger(opt.id)}
                          className="size-4 accent-accent cursor-pointer"
                        />
                        <span>{es ? opt.labelEs : opt.labelPt}</span>
                      </label>
                    );
                  })}
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink-secondary">
                    {es
                      ? "Otro motivo personalizado (opcional)"
                      : "Outro motivo personalizado (opcional)"}
                  </span>
                  <input
                    type="text"
                    maxLength={220}
                    value={draft.customHandoffTrigger}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        customHandoffTrigger: e.target.value,
                      }))
                    }
                    placeholder="Ex.: Quando o cliente quiser falar direto com o dono."
                    className={inputClass}
                  />
                </label>
              </div>
            )}

            {activeTopic === "extra" && (
              <div className="space-y-4">
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border-subtle bg-canvas/40 p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={draft.pauseAfterConfirmedBooking}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        pauseAfterConfirmedBooking: event.target.checked,
                      }))
                    }
                    className="mt-0.5 size-4 cursor-pointer accent-accent"
                  />
                  <span>
                    <span className="block font-semibold text-ink">
                      {es
                        ? "Pausar IA después de confirmar una cita"
                        : "Pausar IA automaticamente após agendamento confirmado"}
                    </span>
                    <span className="mt-0.5 block text-ink-muted">
                      {es
                        ? "Pasar a atención humana y avisar al dueño si el cliente vuelve a escribir."
                        : "Passar para atendimento humano e avisar o dono se o cliente mandar novas mensagens."}
                    </span>
                  </span>
                </label>
                {(
                  [
                    [
                      "storeParking",
                      es ? "Estacionamiento" : "Estacionamento",
                      es
                        ? "Indica si hay estacionamiento y cómo llegar."
                        : "Informe se há estacionamento e como acessar.",
                    ],
                    [
                      "storePaymentMethods",
                      es
                        ? "Formas de pago en el local"
                        : "Formas de pagamento no balcão",
                      es
                        ? "Ej.: efectivo, tarjeta y Pix."
                        : "Ex.: dinheiro, cartão e Pix.",
                    ],
                    [
                      "storeLandmark",
                      es ? "Punto de referencia" : "Ponto de referência",
                      es
                        ? "Una referencia cercana para encontrar la tienda."
                        : "Uma referência próxima para localizar a loja.",
                    ],
                  ] as const
                ).map(([key, label, placeholder]) => (
                  <label key={key} className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink-secondary">
                      {label}
                    </span>
                    <input
                      type="text"
                      maxLength={220}
                      value={draft[key]}
                      onChange={(event) =>
                        setDraft((prev) => ({
                          ...prev,
                          [key]: event.target.value,
                        }))
                      }
                      placeholder={placeholder}
                      className={inputClass}
                    />
                  </label>
                ))}
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink-secondary">
                    {es
                      ? "Instrucciones adicionales libres"
                      : "Instruções extras livres para a Recepcionista IA"}
                  </span>
                  <textarea
                    rows={5}
                    maxLength={1500}
                    value={draft.extraInstructions}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        extraInstructions: e.target.value,
                      }))
                    }
                    placeholder="Ex.: Temos estacionamento gratuito nos fundos e café expresso cortesia na recepção."
                    className={textareaClass}
                  />
                </label>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-border-subtle pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveTopic(null)}
                className="min-h-11 rounded-xl text-xs font-semibold cursor-pointer sm:min-h-9"
              >
                {es ? "Cancelar" : "Cancelar"}
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="min-h-11 rounded-xl bg-accent text-xs font-semibold text-accent-ink hover:bg-accent-hover cursor-pointer sm:min-h-9"
              >
                {saving ? (
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Save size={14} aria-hidden="true" />
                )}
                {es ? "Guardar tópico" : "Salvar tópico"}
              </Button>
            </div>
          </form>
        </AgendaDialog>
      )}
    </section>
  );
}
