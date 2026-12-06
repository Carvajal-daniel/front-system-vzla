// Dados e constantes centralizados da Landing Page — NomeGo by iLevenGo.
export const BRAND_NAME = "NomeGo";
export const AGENCY_NAME = "iLevenGo";

export interface LandingNavItem {
  label: string;
  targetId: string;
}

export interface HeroChatMessage {
  id: string;
  sender: "client" | "ai" | "owner";
  kind?: "text" | "audio";
  audioDuration?: string;
  badge?: string;
  text: string;
  time: string;
}

export interface HeroAgendaAppointment {
  id: string;
  columnIndex: 0 | 1 | 2 | 3;
  slotIndex: number;
  time: string;
  client: string;
  service: string;
  status: string;
  syncStep?: number;
  isLiveVip?: boolean;
}

export type HeroShowcaseNicheId =
  | "salao"
  | "barbearia"
  | "estetica"
  | "spa"
  | "esmalteria";

export interface HeroShowcaseProfessional {
  name: string;
  color: string;
}

export interface HeroShowcaseAppointment {
  professional: 0 | 1 | 2 | 3;
  time: string;
  slot: number;
  client: string;
  service: string;
  status: "Concluído" | "Confirmado" | "Via IA";
}

export interface HeroShowcaseNiche {
  id: HeroShowcaseNicheId;
  label: string;
  businessName: string;
  clientName: string;
  audioDuration: string;
  audioTime: string;
  voiceNoteText: string;
  aiQuestion: string;
  clientReply: string;
  aiConfirmation: string;
  confirmedDetail: string;
  reminderDetail: string;
  professionals: readonly [
    HeroShowcaseProfessional,
    HeroShowcaseProfessional,
    HeroShowcaseProfessional,
    HeroShowcaseProfessional,
  ];
  appointments: readonly HeroShowcaseAppointment[];
}

export interface FactItem {
  id: string;
  value: string;
  label: string;
}

export type SegmentIconKey =
  | "sparkles"
  | "scissors"
  | "heart-pulse"
  | "palette"
  | "eye"
  | "flower";

export interface SegmentItem {
  id: string;
  label: string;
  iconKey: SegmentIconKey;
}

export interface OwnerCommandRow {
  label: string;
  example: string;
}

export interface OwnerChatStep {
  id: string;
  sender: "owner" | "ai";
  kind: "audio" | "report";
  time: string;
  audioDuration?: string;
  text: string;
  bullets?: string[];
  suggestion?: string;
}

export interface WeeklyBarPoint {
  day: string;
  previousPct: number;
  currentPct: number;
}

export type FeatureIconKey =
  | "message-square"
  | "shield-check"
  | "lock"
  | "mic"
  | "send"
  | "user-check"
  | "cpu"
  | "bar-chart";

export type FeatureMiniUiType =
  | "chat"
  | "slots"
  | "pin"
  | "bars"
  | "broadcast"
  | "rescue"
  | "ai-prompt"
  | "kpis";

export type FeatureAccent = "violet" | "coral" | "emerald" | "amber";

export interface FeatureCardItem {
  id: string;
  title: string;
  description: string;
  iconKey: FeatureIconKey;
  accent: FeatureAccent;
  span: "wide" | "narrow";
  miniUi: FeatureMiniUiType;
}

export interface HowItWorksStep {
  stepNumber: "01" | "02" | "03" | "04";
  title: string;
  description: string;
}

export type ShowcaseTabId =
  | "whatsapp-dono"
  | "agenda-inteligente"
  | "financeiro-copiloto"
  | "disparos-resgate"
  | "inteligencia-ia";

export interface SystemShowcaseTab {
  id: ShowcaseTabId;
  label: string;
  accentColor: string;
  accentSoft: string;
  eyebrow: string;
  title: string;
  description: string;
  bullets: string[];
  badge: string;
  hasBarChart?: boolean;
  metrics: Array<{ label: string; value: string }>;
  rows: Array<{ title: string; detail: string; status: string }>;
}

export interface WhatsAppApiOption {
  id: "qr-unofficial" | "meta-official";
  badge: string;
  title: string;
  planAvailability: string;
  summary: string;
  recommendedFor: string;
  points: Array<{ label: string; warning?: boolean }>;
  transparencyNote: string;
  isRecommended?: boolean;
}

export interface PricingPlanItem {
  id: "essencial" | "pro" | "scale";
  name: string;
  price: string;
  period: string;
  professionalsLimit: string;
  apiBadge: string;
  badge?: string;
  highlighted: boolean;
  description: string;
  features: string[];
  ctaLabel: string;
  ctaHref: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface FooterColumn {
  title: string;
  links: Array<{ label: string; href: string; targetId?: string }>;
}

export const LANDING_METADATA = {
  title: `${BRAND_NAME} by ${AGENCY_NAME} — Gestão de beleza pelo WhatsApp no piloto automático`,
  description:
    "Atendimento e agenda 24h no WhatsApp, gestão por áudio para o dono, agenda blindada, financeiro com PIN, API Oficial da Meta e inteligência operacional.",
} as const;

export const LANDING_NAV = {
  brandByLabel: `by ${AGENCY_NAME}`,
  items: [
    { label: "Recursos", targetId: "recursos" },
    { label: "WhatsApp & API", targetId: "whatsapp-api" },
    { label: "Como funciona", targetId: "como-funciona" },
    { label: "Planos", targetId: "planos" },
    { label: "FAQ", targetId: "faq" },
  ] satisfies LandingNavItem[],
  loginLabel: "Entrar",
  loginHref: "/login",
  ctaLabel: "Testar grátis",
  ctaHref: "/register",
} as const;

export const HERO_CONTENT = {
  titleLines: [
    "Gerencie seu negócio",
    "de beleza pelo WhatsApp",
    "no piloto automático.",
  ],
  subtitle:
    "Sua recepcionista com IA atende clientes 24h no WhatsApp, preenche sua agenda sozinha, organiza o faturamento e obedece aos seus comandos por áudio.",
  primaryCta: {
    label: "Começar teste grátis de 7 dias",
    href: "/register",
  },
  secondaryCta: {
    label: "Ver como funciona",
    targetId: "como-funciona",
  },
  microcopy: "Sem cartão de crédito • Setup em 3 minutos",
  phoneHeader: {
    name: `${BRAND_NAME} IA`,
    status: "online · 24h",
  },
  phoneMessages: [
    {
      id: "hm-1",
      sender: "client",
      kind: "audio",
      audioDuration: "0:06",
      badge: "Cliente",
      text: "Oi! Tem corte + barba com o Rafael às 11:00?",
      time: "09:42",
    },
    {
      id: "hm-2",
      sender: "ai",
      kind: "text",
      text: "Confirmado! 11:00 com Rafael Monteiro garantido no seu plano VIP.",
      time: "09:42",
    },
    {
      id: "hm-3",
      sender: "owner",
      kind: "audio",
      audioDuration: "0:07",
      badge: "Dono",
      text: "Lance R$ 180 de energia e me passe o caixa de hoje.",
      time: "12:10",
    },
    {
      id: "hm-4",
      sender: "ai",
      kind: "text",
      text: "Lançado! Faturamento hoje: R$ 2.840 (+22%).",
      time: "12:10",
    },
  ] satisfies HeroChatMessage[],
  agendaMockup: {
    brand: BRAND_NAME,
    todayLabel: "Hoje",
    dateFilter: "7 de dezembro de 2026",
    viewModes: ["Dia", "Semana", "Mês"],
    newBookingButton: "+ Novo agendamento",
    timeSlots: ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00"],
    professionals: [
      "Bruno Almeida",
      "Diego Nascimento",
      "Rafael Monteiro",
      "Nicolas Ferreira",
    ],
    appointments: [
      {
        id: "ag-1",
        columnIndex: 0,
        slotIndex: 0,
        time: "08:00",
        client: "Carvajal Daniel",
        service: "Botox Capilar",
        status: "Concluído",
      },
      {
        id: "ag-2",
        columnIndex: 1,
        slotIndex: 1,
        time: "09:00",
        client: "David",
        service: "Corte + Hidratação",
        status: "Concluído",
      },
      {
        id: "ag-3",
        columnIndex: 2,
        slotIndex: 3,
        time: "11:00",
        client: "Rafael Costa • VIP",
        service: "Corte + Barba",
        status: "Via WhatsApp IA",
        syncStep: 1,
        isLiveVip: true,
      },
      {
        id: "ag-4",
        columnIndex: 3,
        slotIndex: 2,
        time: "10:00",
        client: "Cliente 0001",
        service: "Corte Degradê",
        status: "Confirmado",
      },
    ] satisfies HeroAgendaAppointment[],
  },
  floatingTopCard: {
    title: "Agendamento confirmado",
    subtitle: "WhatsApp IA · 11:00",
  },
  floatingBottomCard: {
    title: "Assinante VIP",
    subtitle: "Prioridade aplicada",
  },
} as const;

export const HERO_SHOWCASE_NICHES: readonly HeroShowcaseNiche[] = [
  {
    id: "salao",
    label: "Salão de Beleza",
    businessName: "Studio Bella",
    clientName: "Camila",
    audioDuration: "0:06",
    audioTime: "16:12",
    voiceNoteText: "Quero agendar mechas + hidratação hoje às 19h",
    aiQuestion: "Oi, Camila! Tenho horário às 19:00 com a Letícia Rocha. Confirmo?",
    clientReply: "Pode confirmar sim 🙌",
    aiConfirmation:
      "Confirmado! Mechas + Hidratação hoje às 19:00. Te aviso 1h antes ✨",
    confirmedDetail: "Mechas + Hidratação · 19:00 via IA",
    reminderDetail: "Camila Souza foi avisada pelo WhatsApp",
    professionals: [
      { name: "Marina Costa", color: "#7C3AED" },
      { name: "Carla Mendes", color: "#EC4899" },
      { name: "Letícia Rocha", color: "#10B981" },
      { name: "Bianca Alves", color: "#F97316" },
    ],
    appointments: [
      { professional: 0, time: "17:00", slot: 1, client: "Juliana Lima", service: "Botox Capilar", status: "Concluído" },
      { professional: 1, time: "17:00", slot: 1, client: "Mariana Rocha", service: "Hidratação Profunda", status: "Concluído" },
      { professional: 2, time: "17:00", slot: 1, client: "Paula Teixeira", service: "Escova Lisa", status: "Concluído" },
      { professional: 3, time: "17:00", slot: 1, client: "Fernanda Dias", service: "Escova Modelada", status: "Confirmado" },
      { professional: 2, time: "18:00", slot: 3, client: "Ana Beatriz", service: "Coloração Raiz", status: "Confirmado" },
      { professional: 3, time: "18:00", slot: 3, client: "Lívia Nogueira", service: "Nutrição Capilar", status: "Confirmado" },
      { professional: 0, time: "19:00", slot: 5, client: "Patrícia Melo", service: "Corte + Escova", status: "Confirmado" },
      { professional: 2, time: "19:00", slot: 5, client: "Camila Souza", service: "Mechas + Hidratação", status: "Via IA" },
      { professional: 3, time: "19:00", slot: 5, client: "Tatiane Alves", service: "Progressiva", status: "Confirmado" },
      { professional: 0, time: "20:00", slot: 7, client: "Renata Prado", service: "Escova Modelada", status: "Confirmado" },
      { professional: 1, time: "20:00", slot: 7, client: "Luana Vieira", service: "Corte Bordado", status: "Confirmado" },
      { professional: 0, time: "21:00", slot: 9, client: "Sofia Martins", service: "Escova", status: "Confirmado" },
      { professional: 1, time: "21:00", slot: 9, client: "Clara Borges", service: "Manicure", status: "Confirmado" },
    ],
  },
  {
    id: "barbearia",
    label: "Barbearia",
    businessName: "Barber Club",
    clientName: "Marcos",
    audioDuration: "0:06",
    audioTime: "18:12",
    voiceNoteText: "Quero agendar corte + barba hoje às 19h",
    aiQuestion: "Oi, Marcos! Tenho horário às 19:00 com o Rafael Monteiro. Confirmo?",
    clientReply: "Pode sim 🙌",
    aiConfirmation:
      "Confirmado! Corte + Barba hoje às 19:00. Te aviso 1h antes ✂️",
    confirmedDetail: "Corte + Barba · 19:00 via IA",
    reminderDetail: "Marcos Lima foi avisado pelo WhatsApp",
    professionals: [
      { name: "Bruno Almeida", color: "#7C3AED" },
      { name: "Diego Nascimento", color: "#EC4899" },
      { name: "Rafael Monteiro", color: "#10B981" },
      { name: "Nicolas Ferreira", color: "#F97316" },
    ],
    appointments: [
      { professional: 0, time: "17:00", slot: 1, client: "Daniel Carvajal", service: "Corte Degradê", status: "Concluído" },
      { professional: 1, time: "17:00", slot: 1, client: "David Silva", service: "Barba Terapia", status: "Concluído" },
      { professional: 2, time: "17:00", slot: 1, client: "Felipe Duarte", service: "Corte Navalhado", status: "Concluído" },
      { professional: 3, time: "17:00", slot: 1, client: "Thiago Moura", service: "Pigmentação", status: "Confirmado" },
      { professional: 2, time: "18:00", slot: 3, client: "Gustavo Reis", service: "Corte Social", status: "Confirmado" },
      { professional: 3, time: "18:00", slot: 3, client: "André Lopes", service: "Barba + Toalha", status: "Confirmado" },
      { professional: 0, time: "19:00", slot: 5, client: "Matheus Costa", service: "Corte Degradê", status: "Confirmado" },
      { professional: 2, time: "19:00", slot: 5, client: "Marcos Lima", service: "Corte + Barba", status: "Via IA" },
      { professional: 3, time: "19:00", slot: 5, client: "Vitor Santos", service: "Sobrancelha + Corte", status: "Confirmado" },
      { professional: 0, time: "20:00", slot: 7, client: "Lucas Prado", service: "Corte Degradê", status: "Confirmado" },
      { professional: 1, time: "20:00", slot: 7, client: "Pedro Alves", service: "Barba + Sobrancelha", status: "Confirmado" },
      { professional: 0, time: "21:00", slot: 9, client: "Caio Mendes", service: "Corte Social", status: "Confirmado" },
      { professional: 1, time: "21:00", slot: 9, client: "Igor Batista", service: "Barba Express", status: "Confirmado" },
    ],
  },
  {
    id: "estetica",
    label: "Clínica de Estética",
    businessName: "Clínica Essence",
    clientName: "Beatriz",
    audioDuration: "0:07",
    audioTime: "15:40",
    voiceNoteText: "Consigo encaixar limpeza de pele hoje às 19h?",
    aiQuestion: "Oi, Beatriz! Tenho horário às 19:00 com a Dra. Helena Pires. Confirmo?",
    clientReply: "Sim, perfeito!",
    aiConfirmation:
      "Confirmado! Limpeza de Pele hoje às 19:00. Te envio lembrete 1h antes ✨",
    confirmedDetail: "Limpeza de Pele · 19:00 via IA",
    reminderDetail: "Beatriz Ramos foi avisada pelo WhatsApp",
    professionals: [
      { name: "Dra. Sofia Neri", color: "#7C3AED" },
      { name: "Dra. Paula Cruz", color: "#EC4899" },
      { name: "Dra. Helena Pires", color: "#10B981" },
      { name: "Dra. Clara Mota", color: "#F97316" },
    ],
    appointments: [
      { professional: 0, time: "17:00", slot: 1, client: "Vanessa Duarte", service: "Botox Facial", status: "Concluído" },
      { professional: 1, time: "17:00", slot: 1, client: "Mônica Castro", service: "Peeling Diamante", status: "Concluído" },
      { professional: 2, time: "17:00", slot: 1, client: "Renata Farias", service: "Skinbooster", status: "Concluído" },
      { professional: 3, time: "17:00", slot: 1, client: "Aline Teixeira", service: "Drenagem Linfática", status: "Confirmado" },
      { professional: 2, time: "18:00", slot: 3, client: "Larissa Gomes", service: "Bioestimulador", status: "Confirmado" },
      { professional: 3, time: "18:00", slot: 3, client: "Camila Viana", service: "Radiofrequência", status: "Confirmado" },
      { professional: 0, time: "19:00", slot: 5, client: "Juliana Pires", service: "Microagulhamento", status: "Confirmado" },
      { professional: 2, time: "19:00", slot: 5, client: "Beatriz Ramos", service: "Limpeza de Pele", status: "Via IA" },
      { professional: 3, time: "19:00", slot: 5, client: "Elaine Prado", service: "Drenagem Facial", status: "Confirmado" },
      { professional: 0, time: "20:00", slot: 7, client: "Gabriela Nunes", service: "Drenagem Linfática", status: "Confirmado" },
      { professional: 1, time: "20:00", slot: 7, client: "Priscila Lemos", service: "Botox Facial", status: "Confirmado" },
      { professional: 0, time: "21:00", slot: 9, client: "Tatiana Rocha", service: "Hidratação Facial", status: "Confirmado" },
      { professional: 1, time: "21:00", slot: 9, client: "Lorena Silva", service: "LED Terapia", status: "Confirmado" },
    ],
  },
  {
    id: "spa",
    label: "Massagem & Spa",
    businessName: "Espaço Zen Spa",
    clientName: "Eduardo",
    audioDuration: "0:06",
    audioTime: "17:05",
    voiceNoteText: "Tem massagem relaxante de 60min hoje às 19h?",
    aiQuestion: "Oi, Eduardo! Tenho horário às 19:00 com a Natália Luz. Posso reservar?",
    clientReply: "Sim, pode reservar 🙏",
    aiConfirmation:
      "Confirmado! Massagem Relaxante 60min hoje às 19:00. Te aviso 1h antes 🌿",
    confirmedDetail: "Massagem Relaxante · 19:00 via IA",
    reminderDetail: "Eduardo Klein foi avisado pelo WhatsApp",
    professionals: [
      { name: "Aline Sato", color: "#7C3AED" },
      { name: "Tatiana Melo", color: "#EC4899" },
      { name: "Natália Luz", color: "#10B981" },
      { name: "Rodrigo Paz", color: "#F97316" },
    ],
    appointments: [
      { professional: 0, time: "17:00", slot: 1, client: "Helena Prado", service: "Pedras Quentes", status: "Concluído" },
      { professional: 1, time: "17:00", slot: 1, client: "Sônia Freitas", service: "Aromaterapia", status: "Concluído" },
      { professional: 2, time: "17:00", slot: 1, client: "Bruno Tavares", service: "Shiatsu 60min", status: "Concluído" },
      { professional: 3, time: "17:00", slot: 1, client: "Marcelo Dias", service: "Reflexologia", status: "Confirmado" },
      { professional: 2, time: "18:00", slot: 3, client: "Fábio Rocha", service: "Liberação Miofascial", status: "Confirmado" },
      { professional: 3, time: "18:00", slot: 3, client: "Carla Duarte", service: "Banho de Ofurô", status: "Confirmado" },
      { professional: 0, time: "19:00", slot: 5, client: "Marcos Pinto", service: "Ventosaterapia", status: "Confirmado" },
      { professional: 2, time: "19:00", slot: 5, client: "Eduardo Klein", service: "Massagem Relaxante 60min", status: "Via IA" },
      { professional: 3, time: "19:00", slot: 5, client: "Lúcia Campos", service: "Reflexologia Podal", status: "Confirmado" },
      { professional: 0, time: "20:00", slot: 7, client: "Cláudia Neves", service: "Pedras Quentes", status: "Confirmado" },
      { professional: 1, time: "20:00", slot: 7, client: "Ricardo Lima", service: "Reflexologia", status: "Confirmado" },
      { professional: 0, time: "21:00", slot: 9, client: "Beatriz Luz", service: "Escalda-Pés", status: "Confirmado" },
      { professional: 1, time: "21:00", slot: 9, client: "Paulo César", service: "Quick Massage", status: "Confirmado" },
    ],
  },
  {
    id: "esmalteria",
    label: "Esmalteria",
    businessName: "Nail Studio",
    clientName: "Isabela",
    audioDuration: "0:05",
    audioTime: "16:48",
    voiceNoteText: "Quero alongamento em gel hoje às 19h, tem vaga?",
    aiQuestion: "Oi, Isabela! Tenho horário às 19:00 com a Vitória Lima. Confirmo?",
    clientReply: "Sim! Quero esse horário 💅",
    aiConfirmation:
      "Confirmado! Alongamento em Gel hoje às 19:00. Te aviso 1h antes ✨",
    confirmedDetail: "Alongamento em Gel · 19:00 via IA",
    reminderDetail: "Isabela Duarte foi avisada pelo WhatsApp",
    professionals: [
      { name: "Amanda Reis", color: "#7C3AED" },
      { name: "Jéssica Rosa", color: "#EC4899" },
      { name: "Vitória Lima", color: "#10B981" },
      { name: "Thais Souza", color: "#F97316" },
    ],
    appointments: [
      { professional: 0, time: "17:00", slot: 1, client: "Bruna Martins", service: "Spa dos Pés", status: "Concluído" },
      { professional: 1, time: "17:00", slot: 1, client: "Débora Moura", service: "Esmaltação em Gel", status: "Concluído" },
      { professional: 2, time: "17:00", slot: 1, client: "Marina Alves", service: "Banho de Gel", status: "Concluído" },
      { professional: 3, time: "17:00", slot: 1, client: "Lívia Castro", service: "Blindagem", status: "Confirmado" },
      { professional: 2, time: "18:00", slot: 3, client: "Carol Freitas", service: "Manutenção Fibra", status: "Confirmado" },
      { professional: 3, time: "18:00", slot: 3, client: "Sabrina Dias", service: "Nail Art Francesinha", status: "Confirmado" },
      { professional: 0, time: "19:00", slot: 5, client: "Bianca Rocha", service: "Pedicure + Spa", status: "Confirmado" },
      { professional: 2, time: "19:00", slot: 5, client: "Isabela Duarte", service: "Alongamento em Gel", status: "Via IA" },
      { professional: 3, time: "19:00", slot: 5, client: "Luiza Nunes", service: "Blindagem + Cutícula", status: "Confirmado" },
      { professional: 0, time: "20:00", slot: 7, client: "Rafaela Gomes", service: "Spa dos Pés", status: "Confirmado" },
      { professional: 1, time: "20:00", slot: 7, client: "Natasha Alves", service: "Blindagem", status: "Confirmado" },
      { professional: 0, time: "21:00", slot: 9, client: "Helena Dias", service: "Manicure Clássica", status: "Confirmado" },
      { professional: 1, time: "21:00", slot: 9, client: "Letícia Ramos", service: "Esmaltação Simples", status: "Confirmado" },
    ],
  },
] as const;

export const FACTS_ITEMS: FactItem[] = [
  {
    id: "f-1",
    value: "24/7",
    label: "Atendimento e agenda automática no WhatsApp",
  },
  {
    id: "f-2",
    value: "Por Áudio",
    label: "Despesas, estoque, relatórios e sugestões falando",
  },
  {
    id: "f-3",
    value: "-70%",
    label: "Redução de faltas com lembretes e confirmação ativa",
  },
];

export const SEGMENTS_ITEMS: SegmentItem[] = [
  { id: "seg-1", label: "Salões de beleza", iconKey: "sparkles" },
  { id: "seg-2", label: "Barbearias", iconKey: "scissors" },
  { id: "seg-3", label: "Clínicas de estética", iconKey: "heart-pulse" },
  { id: "seg-4", label: "Esmalterias", iconKey: "palette" },
  { id: "seg-5", label: "Studios de sobrancelhas & cílios", iconKey: "eye" },
  { id: "seg-6", label: "Spas", iconKey: "flower" },
];

export const OWNER_COMMAND_CONTENT = {
  eyebrow: "O DONO NO COMANDO",
  title: "Você fala. O negócio responde.",
  subtitle:
    "Grave um áudio no WhatsApp e a IA lança despesas, atualiza o estoque, compara resultados e sugere o próximo passo — tudo na própria conversa.",
  commandRows: [
    { label: "Lançar despesa", example: "“Paguei 180 reais de energia”" },
    {
      label: "Atualizar estoque",
      example: "“Comprei 10 pomadas revenda e 3 shampoos insumos”",
    },
    {
      label: "Comparar períodos",
      example: "“Compare esta semana com o mês passado”",
    },
    {
      label: "Pedir sugestões",
      example: "“Como posso preencher a terça à tarde?”",
    },
  ] satisfies OwnerCommandRow[],
  chatHeader: {
    title: `Assistente ${BRAND_NAME}`,
    status: "Áudio transcrito e sincronizado",
  },
  chatSteps: [
    {
      id: "oc-1",
      sender: "owner",
      kind: "audio",
      audioDuration: "0:09",
      time: "14:18",
      text: "Compare esta semana com a semana passada e me dê sugestões para vender mais.",
    },
    {
      id: "oc-2",
      sender: "ai",
      kind: "report",
      time: "14:18",
      text: "Esta semana vs. semana passada:",
      bullets: [
        "Faturamento: R$ 14.820 (+24%)",
        "Atendimentos: 126 (+18%)",
        "Ticket médio: R$ 118 (+6%)",
      ],
      suggestion:
        "Terça à tarde tem 6 horários livres. Posso disparar uma oferta para 14 clientes que não vêm há 30 dias?",
    },
  ] satisfies OwnerChatStep[],
} as const;

export const FEATURES_CONTENT = {
  sectionId: "recursos",
  eyebrow: "RECURSOS",
  titlePrefix: "Do atendimento ao retorno do cliente,",
  titleItalic: "tudo no WhatsApp.",
  cards: [
    {
      id: "feat-1",
      title: "Recepcionista virtual 24h",
      description:
        "A IA responde, tira dúvidas sobre serviços e preços e marca horários a qualquer hora, inclusive de madrugada e aos domingos.",
      iconKey: "message-square",
      accent: "emerald",
      span: "wide",
      miniUi: "chat",
    },
    {
      id: "feat-2",
      title: "Agenda blindada & VIP",
      description:
        "Horários protegidos contra encaixes indevidos e faltas, com prioridade automática para clientes VIP e assinantes.",
      iconKey: "shield-check",
      accent: "violet",
      span: "narrow",
      miniUi: "slots",
    },
    {
      id: "feat-3",
      title: "Comandas & PIN",
      description:
        "Cada atendimento vira uma comanda rápida no balcão. Ações sensíveis e caixa só passam com o PIN do dono.",
      iconKey: "lock",
      accent: "amber",
      span: "narrow",
      miniUi: "pin",
    },
    {
      id: "feat-4",
      title: "Relatórios e sugestões por áudio",
      description:
        "Peça o resumo da semana, compare com o mês passado ou pergunte como vender mais. A resposta chega no mesmo chat.",
      iconKey: "mic",
      accent: "coral",
      span: "wide",
      miniUi: "bars",
    },
    {
      id: "feat-5",
      title: "Disparos em massa",
      description:
        "Envie promoções, avisos e lembretes pelo WhatsApp para o público que você escolher com mensagem personalizada via API Oficial.",
      iconKey: "send",
      accent: "violet",
      span: "wide",
      miniUi: "broadcast",
    },
    {
      id: "feat-6",
      title: "Resgate de clientes sumidos",
      description:
        "A IA identifica quem não volta há semanas, chama de volta pelo WhatsApp e reagenda sozinha na sua grade.",
      iconKey: "user-check",
      accent: "emerald",
      span: "narrow",
      miniUi: "rescue",
    },
    {
      id: "feat-7",
      title: "IA integrada ao painel",
      description:
        "Pergunte em linguagem natural, peça análises instantâneas e acelere decisões diretamente dentro do sistema.",
      iconKey: "cpu",
      accent: "coral",
      span: "narrow",
      miniUi: "ai-prompt",
    },
    {
      id: "feat-8",
      title: "Área de inteligência",
      description:
        "Indicadores, tendências e oportunidades do seu negócio em um só lugar para decidir com dados reais.",
      iconKey: "bar-chart",
      accent: "amber",
      span: "wide",
      miniUi: "kpis",
    },
  ] satisfies FeatureCardItem[],
  featureBars: [
    { day: "S", previousPct: 48, currentPct: 62 },
    { day: "T", previousPct: 52, currentPct: 64 },
    { day: "Q", previousPct: 58, currentPct: 76 },
    { day: "Q2", previousPct: 64, currentPct: 82 },
    { day: "S2", previousPct: 74, currentPct: 92 },
    { day: "Sáb", previousPct: 80, currentPct: 100 },
  ] satisfies WeeklyBarPoint[],
} as const;

export const HOW_IT_WORKS_CONTENT = {
  sectionId: "como-funciona",
  eyebrow: "COMO FUNCIONA",
  title: "Do primeiro acesso ao piloto automático em minutos.",
  subtitle:
    "Você configura serviços e profissionais uma única vez. Depois, a IA cuida do atendimento e você comanda a gestão por áudio.",
  ctaLabel: "Começar teste grátis de 7 dias",
  ctaHref: "/register",
  steps: [
    {
      stepNumber: "01",
      title: "Conecte seu WhatsApp",
      description:
        "Ative seu número atual via QR Code (Essencial) ou API Oficial da Meta (Pro e Scale), informe serviços e horários em cerca de 3 minutos.",
    },
    {
      stepNumber: "02",
      title: "A IA atende e agenda 24h",
      description:
        "Seus clientes mandam texto ou áudio, a IA responde na hora, confere a agenda real sem conflitos e confirma o horário.",
    },
    {
      stepNumber: "03",
      title: "Você comanda por áudio",
      description:
        "Lance despesas, atualize estoque de revenda e insumos, compare períodos e peça sugestões falando direto no WhatsApp.",
    },
    {
      stepNumber: "04",
      title: "Cresça com inteligência",
      description:
        "Dispare campanhas segmentadas, resgate clientes sumidos e acompanhe indicadores estratégicos no painel.",
    },
  ] satisfies HowItWorksStep[],
} as const;

export const SYSTEM_SHOWCASE_CONTENT = {
  eyebrow: "POR DENTRO DO SISTEMA",
  title: "Um painel simples, alimentado pelo WhatsApp.",
  subtitle:
    "Cada conversa vira informação organizada. Explore as cinco áreas que você vai usar todos os dias.",
  tabs: [
    {
      id: "whatsapp-dono",
      label: "WhatsApp do dono",
      accentColor: "#15803D",
      accentSoft: "#DCFCE7",
      eyebrow: "WHATSAPP DO DONO",
      title: "Seu painel de controle cabe numa conversa.",
      description:
        "Mande áudio ou texto e a IA registra despesas, atualiza estoque, compara semanas e sugere ações. Comandos sensíveis pedem seu PIN.",
      bullets: [
        "Despesas, vendas e estoque separados (revenda e insumos)",
        "Relatórios comparando semana, mês e períodos",
        "Sugestões práticas da IA para aumentar ocupação",
      ],
      badge: "Copiloto por Áudio",
      metrics: [
        { label: "Áudios hoje", value: "14" },
        { label: "Tempo médio", value: "4 seg" },
        { label: "Caixa", value: "PIN ativo" },
      ],
      rows: [
        {
          title: "Reposição separada automaticamente",
          detail: "10 itens Revenda · 3 itens Insumos",
          status: "Sincronizado",
        },
        {
          title: "Despesa lançada no caixa",
          detail: "Fornecedor · R$ 420,00",
          status: "Registrado",
        },
      ],
    },
    {
      id: "agenda-inteligente",
      label: "Agenda inteligente",
      accentColor: "#7C3AED",
      accentSoft: "#F3F0FF",
      eyebrow: "AGENDA INTELIGENTE",
      title: "Grade limpa por profissional sem conflitos.",
      description:
        "Bloqueia agendamentos duplicados do mesmo cliente, destaca assinantes VIP e envia lembretes automáticos.",
      bullets: [
        "Colunas claras por profissional e serviço",
        "Reconhecimento imediato de assinantes VIP",
        "Redução de faltas com lembretes no WhatsApp",
      ],
      badge: "Agenda Blindada",
      metrics: [
        { label: "Ocupação", value: "91%" },
        { label: "Conflitos evitados", value: "3" },
        { label: "VIPs hoje", value: "9" },
      ],
      rows: [
        {
          title: "08:15 · Carvajal Daniel — Botox Capilar",
          detail: "Bruno Almeida · Concluído",
          status: "Concluído",
        },
        {
          title: "19:00 · Rafael Costa — Corte + Barba",
          detail: "Rafael Monteiro · WhatsApp IA",
          status: "VIP",
        },
      ],
    },
    {
      id: "financeiro-copiloto",
      label: "Financeiro & Copiloto",
      accentColor: "#F97316",
      accentSoft: "#FFF4ED",
      eyebrow: "FINANCEIRO E COPILOTO",
      title: "Comandas rápidas, comissões exatas e caixa protegido.",
      description:
        "Feche comandas no balcão em segundos, calcule comissões por profissional e proteja relatórios com PIN.",
      bullets: [
        "Fechamento ágil com baixa automática na revenda",
        "Comissões calculadas sem planilhas manuais",
        "Gráficos comparativos de evolução semanal",
      ],
      badge: "Financeiro + PIN",
      hasBarChart: true,
      metrics: [
        { label: "Semana atual", value: "R$ 14.820" },
        { label: "Crescimento", value: "+24%" },
        { label: "Comissões", value: "100%" },
      ],
      rows: [
        {
          title: "Comanda #1084 fechada no balcão",
          detail: "Serviço + produto de revenda",
          status: "Pago",
        },
      ],
    },
    {
      id: "disparos-resgate",
      label: "Disparos & Resgate",
      accentColor: "#EC4899",
      accentSoft: "#FDF2F8",
      eyebrow: "DISPAROS E RESGATE",
      title: "Recupere clientes sumidos com segurança oficial.",
      description:
        "Envie campanhas segmentadas e reative clientes inativos usando a API Oficial da Meta nos planos Pro e Scale.",
      bullets: [
        "Radar automático de clientes há +30 dias sem visita",
        "Campanhas segmentadas para preencher horários vazios",
        "Conformidade com a Cloud API Oficial da Meta",
      ],
      badge: "API Oficial Meta",
      metrics: [
        { label: "Elegíveis", value: "34" },
        { label: "Retorno médio", value: "31%" },
        { label: "Canal", value: "Cloud API" },
      ],
      rows: [
        {
          title: "Resgate automático · +35 dias sem visita",
          detail: "Convite personalizado com link de horário",
          status: "Ativo",
        },
        {
          title: "Campanha terça à tarde",
          detail: "Segmento: clientes recorrentes",
          status: "Programado",
        },
      ],
    },
    {
      id: "inteligencia-ia",
      label: "Inteligência & IA",
      accentColor: "#10B981",
      accentSoft: "#ECFDF5",
      eyebrow: "INTELIGÊNCIA E IA",
      title: "Decida com dados reais todos os dias.",
      description:
        "Veja taxa de retorno, ticket médio, horários de pico e sugestões práticas geradas continuamente pela IA.",
      bullets: [
        "Indicadores de retenção e recorrência por período",
        "Serviços e combos com maior margem",
        "Sugestões acionáveis prontas para executar",
      ],
      badge: "Área de Inteligência",
      hasBarChart: true,
      metrics: [
        { label: "Retenção 60d", value: "76%" },
        { label: "Ticket médio", value: "R$ 118" },
        { label: "Ações IA", value: "11" },
      ],
      rows: [
        {
          title: "Combo Corte + Barba em alta (+29%)",
          detail: "Oportunidade de destaque na recepção 24h",
          status: "Insight",
        },
      ],
    },
  ] satisfies SystemShowcaseTab[],
  showcaseBars: [
    { label: "Sem 1", valuePct: 54 },
    { label: "Sem 2", valuePct: 68 },
    { label: "Sem 3", valuePct: 78 },
    { label: "Sem 4", valuePct: 100 },
  ],
} as const;

export const WHATSAPP_API_CONTENT: {
  sectionId: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  options: WhatsAppApiOption[];
} = {
  sectionId: "whatsapp-api",
  eyebrow: "TRANSPARÊNCIA TÉCNICA · WHATSAPP",
  title: "Como funciona a conexão com o WhatsApp.",
  subtitle:
    "Explicamos com total clareza a diferença entre a conexão via QR Code e a API Oficial da Meta antes de você escolher seu plano.",
  options: [
    {
      id: "qr-unofficial",
      badge: "Exclusiva do Plano Essencial",
      title: "Conexão via QR Code (API Não Oficial)",
      planAvailability: "Essencial · R$ 89,90/mês",
      summary:
        "Ideal para começar rápido sem burocracia de aprovação, conectando o número atual pelo celular em poucos minutos.",
      recommendedFor: "Indicada apenas para atendimento receptivo básico.",
      points: [
        { label: "Ativação rápida escaneando o QR Code no número atual" },
        { label: "Sem cobrança de conversas por template da Meta" },
        {
          label:
            "Usa protocolo web não oficial da Meta — sujeito a desconexões ou instabilidades pontuais",
          warning: true,
        },
        {
          label:
            "Risco de bloqueio temporário em caso de disparos em massa ou uso fora das diretrizes da Meta",
          warning: true,
        },
      ],
      transparencyNote:
        "Para proteger seu número, disparos em massa não são liberados nessa conexão.",
    },
    {
      id: "meta-official",
      badge: "Planos Pro e Scale",
      title: "API Oficial da Meta (WhatsApp Cloud API)",
      planAvailability: "Pro e Scale · Máxima estabilidade",
      summary:
        "Conexão homologada diretamente pelo WhatsApp Business Platform, projetada para operação contínua, alta estabilidade e escala.",
      recommendedFor:
        "Recomendada para atendimento intenso, disparos em massa e resgate automático.",
      points: [
        { label: "Infraestrutura oficial da Meta com estabilidade contínua" },
        { label: "Conformidade oficial e proteção contra bloqueios de protocolo" },
        { label: "Suporte seguro a disparos em massa segmentados e resgate de clientes" },
        { label: "Automações 24h sem depender de celular ligado na internet" },
      ],
      transparencyNote:
        "Oferecemos setup guiado da Cloud API para você operar com segurança desde o primeiro dia.",
      isRecommended: true,
    },
  ],
};

export const TESTIMONIALS_CONTENT = {
  eyebrow: "QUEM USA",
  editableBadge: "Exemplo editável — substitua por um depoimento real",
  quote:
    "Antes eu perdia agendamentos à noite e passava o domingo fechando comissões em planilhas. Hoje a IA confirma os horários pelo WhatsApp e eu lanço as compras do salão mandando um áudio de dez segundos.",
  authorName: "Marina Tavares",
  authorRole: "Proprietária · Studio Exemplo (substituir por cliente real)",
  partnerSlots: [
    "Espaço Parceiro 01",
    "Barbearia Parceira 02",
    "Clínica Parceira 03",
    "Studio Parceiro 04",
  ],
} as const;

export const PRICING_CONTENT = {
  sectionId: "planos",
  eyebrow: "PLANOS",
  title: "Simples de contratar. Fácil de começar.",
  subtitle:
    "Todos os planos começam com 7 dias grátis, sem cartão de crédito e sem fidelidade.",
  plans: [
    {
      id: "essencial",
      name: "Essencial",
      price: "R$ 89,90",
      period: "/mês",
      professionalsLimit: "Até 3 profissionais",
      apiBadge: "QR Code (API não oficial)",
      highlighted: false,
      description:
        "Para começar rápido com recepção automática no WhatsApp e agenda online organizada.",
      features: [
        "Até 3 profissionais cadastrados",
        "Recepcionista virtual 24h no WhatsApp",
        "Agenda online organizada por profissional",
        "Cadastro completo de clientes",
        "Conexão WhatsApp via QR Code (API não oficial — indicada para operação receptiva inicial)",
      ],
      ctaLabel: "Começar 7 dias grátis",
      ctaHref: "/register?plan=essencial",
    },
    {
      id: "pro",
      name: "Pro",
      price: "R$ 149,90",
      period: "/mês",
      professionalsLimit: "Até 8 profissionais",
      apiBadge: "API Oficial da Meta inclusa",
      badge: "Mais Escolhido",
      highlighted: true,
      description:
        "Operação completa com API Oficial da Meta, agenda blindada, gestão por áudio e disparos segmentados.",
      features: [
        "Até 8 profissionais cadastrados",
        "Tudo do plano Essencial",
        "API Oficial da Meta (estabilidade e segurança contra bloqueios)",
        "Agenda blindada contra duplicidade e Clube VIP",
        "Gestão por áudio com relatórios comparativos e sugestões",
        "Comandas rápidas e financeiro protegido por PIN",
        "Disparos em massa segmentados",
      ],
      ctaLabel: "Testar Pro por 7 dias grátis",
      ctaHref: "/register?plan=pro",
    },
    {
      id: "scale",
      name: "Scale",
      price: "R$ 269,90",
      period: "/mês",
      professionalsLimit: "Até 20 profissionais (ou ilimitados)",
      apiBadge: "API Oficial da Meta prioritária",
      highlighted: false,
      description:
        "Máxima inteligência para equipes maiores com resgate automático de clientes e copiloto estratégico.",
      features: [
        "Até 20 profissionais (ou profissionais ilimitados sob consulta)",
        "Tudo do plano Pro",
        "API Oficial da Meta prioritária",
        "Resgate automático de clientes sumidos",
        "IA integrada em todo o painel",
        "Área completa de inteligência e indicadores",
        "Financeiro avançado e copiloto estratégico",
      ],
      ctaLabel: "Começar no Scale",
      ctaHref: "/register?plan=scale",
    },
  ] satisfies PricingPlanItem[],
} as const;

export const FAQ_CONTENT = {
  sectionId: "faq",
  eyebrow: "PERGUNTAS FREQUENTES",
  title: "Dúvidas comuns antes de começar.",
  items: [
    {
      id: "faq-1",
      question: "Preciso trocar meu número atual de WhatsApp?",
      answer:
        "Não. Você continua usando o número que seus clientes já conhecem. No setup guiado explicamos o passo a passo tanto para conexão via QR Code (Essencial) quanto para vinculação à API Oficial da Meta (Pro e Scale).",
    },
    {
      id: "faq-2",
      question:
        "Como funciona o controle de estoque, despesas e relatórios por áudio?",
      answer:
        "Basta enviar um áudio natural no WhatsApp do Copiloto do Dono. A IA transcreve, separa itens de revenda e insumos internos, lança despesas no financeiro protegido por PIN e responde comparações de períodos com sugestões práticas.",
    },
    {
      id: "faq-3",
      question: "Como a Agenda Blindada e o Clube VIP funcionam na prática?",
      answer:
        "O sistema verifica horários reais por profissional e impede que o mesmo cliente faça agendamentos paralelos duplicados. Quando um assinante VIP entra em contato ou chega ao balcão, o plano é reconhecido automaticamente.",
    },
    {
      id: "faq-4",
      question: "Posso cadastrar vários profissionais e comissões diferentes?",
      answer:
        "Sim. Cada profissional tem sua agenda própria, serviços habilitados e regras individuais de comissão por serviço ou produto de revenda, calculadas automaticamente no fechamento da comanda.",
    },
    {
      id: "faq-5",
      question: "Como funciona a proteção por PIN no financeiro?",
      answer:
        "O dono define um PIN exclusivo para proteger telas financeiras sensíveis, relatórios de faturamento e lançamentos de caixa. Assim a equipe opera agenda e comandas no balcão sem expor o resultado gerencial.",
    },
    {
      id: "faq-6",
      question: "Quanto tempo leva para configurar e começar a usar?",
      answer:
        "O setup inicial leva cerca de 3 minutos: você cadastra os serviços, adiciona os profissionais e conecta o WhatsApp para ativar o atendimento automático 24h.",
    },
    {
      id: "faq-7",
      question: "Existe fidelidade, multa ou cobrança de cartão nos 7 dias grátis?",
      answer:
        "Não. O teste de 7 dias é totalmente gratuito e não exige cartão de crédito. Depois, você escolhe o plano ideal e pode alterar ou cancelar a qualquer momento sem multa.",
    },
    {
      id: "faq-8",
      question:
        "Qual a diferença entre a API não oficial (QR Code) e a API Oficial do WhatsApp nos planos?",
      answer:
        "O plano Essencial utiliza conexão via QR Code (API não oficial), que permite começar rápido no atendimento receptivo básico, mas está sujeita às regras da Meta e a riscos de instabilidade ou bloqueio caso seja usada para alto volume ou disparos em massa. Já os planos Pro e Scale operam com a API Oficial da Meta (Cloud API), homologada pelo WhatsApp Business Platform para máxima estabilidade, proteção contra bloqueios e suporte seguro a disparos em massa e resgate automático de clientes.",
    },
  ] satisfies FaqItem[],
} as const;

export const FOOTER_CONTENT: {
  tagline: string;
  ctaLabel: string;
  ctaHref: string;
  copyright: string;
  columns: FooterColumn[];
} = {
  tagline: "Gestão inteligente começa no WhatsApp.",
  ctaLabel: "Começar teste grátis de 7 dias",
  ctaHref: "/register",
  copyright: `© 2026 ${BRAND_NAME} by ${AGENCY_NAME}. Todos os direitos reservados.`,
  columns: [
    {
      title: "Produto",
      links: [
        { label: "Recursos", href: "#recursos", targetId: "recursos" },
        {
          label: "WhatsApp & API",
          href: "#whatsapp-api",
          targetId: "whatsapp-api",
        },
        {
          label: "Como funciona",
          href: "#como-funciona",
          targetId: "como-funciona",
        },
        { label: "Planos", href: "#planos", targetId: "planos" },
        { label: "FAQ", href: "#faq", targetId: "faq" },
      ],
    },
    {
      title: "Segmentos",
      links: [
        { label: "Salões de beleza", href: "#recursos", targetId: "recursos" },
        { label: "Barbearias", href: "#recursos", targetId: "recursos" },
        { label: "Clínicas de estética", href: "#recursos", targetId: "recursos" },
        { label: "Esmalterias", href: "#recursos", targetId: "recursos" },
      ],
    },
    {
      title: "Empresa",
      links: [
        { label: AGENCY_NAME, href: "/register" },
        { label: "Entrar no painel", href: "/login" },
        { label: "Teste grátis 7 dias", href: "/register" },
      ],
    },
  ],
};
