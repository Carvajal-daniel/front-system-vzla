/**
 * Rótulos canônicos de navegação do painel do proprietário.
 * Centraliza os nomes visíveis de "Assistente" e "Inteligência" e os títulos
 * dos setores da sidebar para evitar divergências entre componentes.
 */
export const NAV_LABELS = {
  assistant: "Assistente",
  intelligence: "Inteligência",
  sections: {
    attendance: "ATENDIMENTO",
    management: "GESTÃO",
    analysis: "ANÁLISE",
    system: "SISTEMA",
  },
} as const;

export const NAV_LABELS_ES = {
  assistant: "Asistente",
  intelligence: "Inteligencia",
  sections: {
    attendance: "ATENCIÓN",
    management: "GESTIÓN",
    analysis: "ANÁLISIS",
    system: "SISTEMA",
  },
} as const;

export function getNavLabels(locale: string) {
  return locale === "es" ? NAV_LABELS_ES : NAV_LABELS;
}
