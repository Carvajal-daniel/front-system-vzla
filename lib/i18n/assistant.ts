import type { Locale } from "./index";

export interface AssistantCopy {
  tabs: {
    ask: string;
    create: string;
    analyze: string;
  };
  modules: {
    AGENDA: string;
    FINANCE: string;
    CLIENTS: string;
    SERVICES: string;
    INVENTORY: string;
    TEAM: string;
    WHATSAPP: string;
  };
  header: {
    greetingPrefix: string;
    greetingSuffix: string;
    subtitle: string;
    placeholder: string;
    companyData: string;
    enterHint: string;
    newConversation: string;
    confirmClear: string;
    copy: string;
    copied: string;
    regenerate: string;
    stop: string;
    send: string;
    goToEnd: string;
    typing: string;
  };
  askShortcuts: Array<{ id: string; title: string; prompt: string }>;
  confirmationCard: {
    stockPurchase: {
      title: string;
      resale: string;
      supplies: string;
      total: string;
      payment: string;
      dueDate: string;
      supplier: string;
      boxes: (quantity: number) => string;
    };
    badge: string;
    confirm: string;
    confirming: string;
    cancel: string;
    canceling: string;
    confirmedLabel: string;
    canceledLabel: string;
    expiresPrefix: string;
    confirmToast: string;
    cancelToast: string;
  };
  create: {
    title: string;
    subtitle: string;
    refresh: string;
    all: string;
    loading: string;
    emptyTitle: string;
    emptySubtitle: string;
    dismiss: string;
    dismissing: string;
    openWithAssistant: string;
    loadError: string;
    retry: string;
    refreshedCreated: string;
    refreshedNone: string;
  };
  drawer: {
    close: string;
    doneTitle: string;
    sentCount: string;
    skippedQuota: string;
    invalidCount: string;
    viewInbox: string;
    whatsappInstance: string;
    checking: string;
    connected: string;
    disconnected: string;
    connectHintPrefix: string;
    connectHintLink: string;
    connectHintSuffix: string;
    recipients: string;
    valid: string;
    invalid: string;
    noRecipients: string;
    invalidPhoneAlert: string;
    messageLabel: string;
    generatingDraft: string;
    undo: string;
    messagePlaceholder: string;
    batchPersonalizationHint: string;
    batchPreviewPrefix: string;
    quickChips: string[];
    askAdjustTitle: string;
    askAdjustPlaceholder: string;
    adjustBtn: string;
    cancel: string;
    dismiss: string;
    closeBtn: string;
    approveAndSendWhatsapp: string;
    sending: string;
    markAsDone: string;
    pendingAppointmentTitle: string;
    paymentMethodLabel: string;
    paymentNone: string;
    paymentPix: string;
    paymentCredit: string;
    paymentDebit: string;
    paymentCash: string;
    completeAppointment: string;
    completingAppointment: string;
    markNoShow: string;
    markingNoShow: string;
    appointmentCompletedToast: string;
    appointmentNoShowToast: string;
  };
  analyze: {
    title: string;
    subtitle: string;
    refresh: string;
    loading: string;
    error: string;
    retry: string;
    transformToAction: string;
    creatingAction: string;
    idlenessTitle: string;
    idlenessSubtitle: string;
    idlenessEmpty: string;
    vipTitle: string;
    vipSubtitle: string;
    vipActiveLabel: string;
    vipMrrLabel: string;
    vipRiskLabel: string;
    vipRiskDays: string;
    vipNoRisk: string;
    teamTitle: string;
    teamSubtitle: string;
    teamReturnLabel: string;
    teamCompletedLabel: string;
    teamEmpty: string;
    highlightsTitle: string;
    highlightsSubtitle: string;
    daysShort: string[];
    shifts: {
      MORNING: string;
      AFTERNOON: string;
      EVENING: string;
    };
  };
  ownerWhatsapp: {
    title: string;
    subtitle: string;
    limitBadge: string;
    phoneLabel: string;
    nameLabel: string;
    namePlaceholder: string;
    requestCodeBtn: string;
    requestingCode: string;
    codeSentToast: string;
    verifyTitle: string;
    codeLabel: string;
    codePlaceholder: string;
    verifyBtn: string;
    verifying: string;
    resendBtn: string;
    verifiedToast: string;
    verifiedBadge: string;
    pendingBadge: string;
    dailyBriefingTitle: string;
    dailyBriefingDesc: string;
    nightlySummaryTitle: string;
    nightlySummaryDesc: string;
    realtimeAlertsTitle: string;
    realtimeAlertsDesc: string;
    commandsTitle: string;
    commandsDesc: string;
    removeBtn: string;
    confirmRemove: string;
    removedToast: string;
    updatedToast: string;
    emptyList: string;
  };
}

const PT_COPY: AssistantCopy = {
  tabs: {
    ask: "Perguntar",
    create: "Criar",
    analyze: "Analisar",
  },
  modules: {
    AGENDA: "Agenda",
    FINANCE: "Financeiro",
    CLIENTS: "Clientes",
    SERVICES: "Serviços",
    INVENTORY: "Estoque",
    TEAM: "Equipe",
    WHATSAPP: "WhatsApp",
  },
  header: {
    greetingPrefix: "Olá! Como posso ajudar",
    greetingSuffix: "hoje?",
    subtitle: "Pergunte, execute ações em 1 clique ou analise os gargalos do negócio.",
    placeholder: "Peça uma ação ou pergunte algo sobre",
    companyData: "Dados reais da empresa",
    enterHint: "Enter envia · Shift+Enter quebra linha",
    newConversation: "Nova conversa",
    confirmClear: "Confirmar?",
    copy: "Copiar",
    copied: "Copiado",
    regenerate: "Gerar novamente",
    stop: "Parar",
    send: "Enviar",
    goToEnd: "Ir para o fim",
    typing: "Digitando",
  },
  askShortcuts: [
    {
      id: "daily-summary",
      title: "Resumo financeiro e agenda de hoje",
      prompt:
        "Me dê o resumo real de hoje: faturamento realizado, previsão restante, ticket médio e faltas comparados à semana passada.",
    },
    {
      id: "schedule-gaps",
      title: "Horários vagos e clientes para encaixe",
      prompt:
        "Quais horários estão livres hoje e amanhã e quais clientes da fila de espera ou sumidos podemos convidar?",
    },
    {
      id: "team-vip",
      title: "Clube VIP: MRR, atrasos e risco",
      prompt:
        "Me mostre o resumo do Clube VIP: assinantes ativos, MRR, inadimplentes e quem está há mais de 20 dias sem agendar.",
    },
    {
      id: "finance-commissions",
      title: "Financeiro, despesas e comissões",
      prompt:
        "Qual é o resumo financeiro dos últimos 30 dias com faturamento bruto, despesas pagas, contas a vencer nos próximos 7 dias, comissões por profissional e lucro líquido estimado?",
    },
    {
      id: "inventory-status",
      title: "Estoque baixo e mais vendidos",
      prompt:
        "Quais produtos estão com estoque baixo ou zerado e quais foram os mais vendidos nos últimos 30 dias?",
    },
    {
      id: "services-performance",
      title: "Ranking de serviços e ociosos",
      prompt:
        "Quais serviços mais faturaram nos últimos 30 dias e quais estão sem procura recente?",
    },
    {
      id: "stock-purchase",
      title: "Registrar compra de estoque (ex.: 5 shampoos e 10 pomadas)",
      prompt: "Quero registrar uma compra de estoque de 5 shampoos e 10 pomadas.",
    },
  ],
  confirmationCard: {
    stockPurchase: {
      title: "Compra de Estoque",
      resale: "Revenda",
      supplies: "Insumo",
      total: "Valor total",
      payment: "Pagamento",
      dueDate: "Vencimento",
      supplier: "Fornecedor",
      boxes: (quantity) => quantity === 1 ? "caixa" : "caixas",
    },
    badge: "Confirmação necessária",
    confirm: "Confirmar",
    confirming: "Executando…",
    cancel: "Cancelar",
    canceling: "Cancelando…",
    confirmedLabel: "Ação confirmada e executada",
    canceledLabel: "Ação cancelada",
    expiresPrefix: "Expira em 30 min",
    confirmToast: "Ação executada com sucesso.",
    cancelToast: "Ação cancelada.",
  },
  create: {
    title: "Oportunidades sugeridas",
    subtitle: "Cada card já vem com a proposta pronta para aprovar e executar em 1 clique.",
    refresh: "Atualizar oportunidades",
    all: "Todos",
    loading: "Buscando oportunidades…",
    emptyTitle: "Nenhuma oportunidade pendente neste filtro",
    emptySubtitle:
      "Clique em \"Atualizar oportunidades\" para buscar novas sugestões com base nos dados reais.",
    dismiss: "Dispensar",
    dismissing: "Dispensando…",
    openWithAssistant: "Criar com o Assistente",
    loadError: "Não foi possível carregar as oportunidades pendentes.",
    retry: "Tentar de novo",
    refreshedCreated: "nova(s) oportunidade(s) encontrada(s).",
    refreshedNone: "Radar atualizado: nenhuma nova oportunidade pendente no momento.",
  },
  drawer: {
    close: "Fechar painel",
    doneTitle: "Ação concluída",
    sentCount: "Enviadas",
    skippedQuota: "Puladas (cota)",
    invalidCount: "Inválidos",
    viewInbox: "Ver no Inbox",
    whatsappInstance: "Instância WhatsApp",
    checking: "Verificando…",
    connected: "Conectado",
    disconnected: "Desconectado",
    connectHintPrefix: "Conecte sua instância do WhatsApp em",
    connectHintLink: "Config. do WhatsApp",
    connectHintSuffix: "antes de enviar mensagens.",
    recipients: "Destinatários",
    valid: "válido(s)",
    invalid: "inválido(s)",
    noRecipients: "Nenhum destinatário informado neste insight.",
    invalidPhoneAlert:
      "Há número(s) sem DDI ou com formato inválido. Corrija o cadastro do cliente antes de enviar.",
    messageLabel: "Mensagem pronta (editável)",
    generatingDraft: "Preparando proposta com IA…",
    undo: "Desfazer",
    messagePlaceholder: "Escreva ou ajuste a mensagem antes de enviar…",
    batchPersonalizationHint:
      "No envio em lote, cada cliente recebe a saudação personalizada automaticamente com o próprio primeiro nome.",
    batchPreviewPrefix: "Prévia para",
    quickChips: ["Mais curta", "Mais amigável", "Convidar para agendar"],
    askAdjustTitle: "Peça ao Assistente para ajustar",
    askAdjustPlaceholder: "Ex.: deixe mais direto, sugira horário ou argumento…",
    adjustBtn: "Ajustar",
    cancel: "Cancelar",
    dismiss: "Dispensar",
    closeBtn: "Fechar",
    approveAndSendWhatsapp: "Aprovar e Enviar WhatsApp",
    sending: "Enviando…",
    markAsDone: "Marcar como feito",
    pendingAppointmentTitle: "Pendência de Agenda (+2h após horário)",
    paymentMethodLabel: "Forma de pagamento (opcional ao concluir)",
    paymentNone: "Apenas concluir atendimento",
    paymentPix: "Pix",
    paymentCredit: "Cartão de Crédito",
    paymentDebit: "Cartão de Débito",
    paymentCash: "Dinheiro",
    completeAppointment: "Concluir Atendimento",
    completingAppointment: "Concluindo…",
    markNoShow: "Marcar Falta (No-Show)",
    markingNoShow: "Registrando falta…",
    appointmentCompletedToast: "Atendimento concluído e pendência resolvida!",
    appointmentNoShowToast: "Falta (No-Show) registrada com sucesso.",
  },
  analyze: {
    title: "Diagnósticos Estratégicos Acionáveis",
    subtitle: "Calculados com dados reais do seu estabelecimento. Transforme qualquer diagnóstico em campanha pronta.",
    refresh: "Atualizar diagnósticos",
    loading: "Calculando diagnósticos reais…",
    error: "Não foi possível carregar os diagnósticos estratégicos.",
    retry: "Tentar de novo",
    transformToAction: "Transformar em Ação",
    creatingAction: "Preparando ação…",
    idlenessTitle: "Mapa de Ociosidade por Dia e Turno",
    idlenessSubtitle: "Capacidade da grade comparada aos agendamentos reais dos últimos 30 dias.",
    idlenessEmpty: "Configure a grade horária da equipe para visualizar o mapa de ociosidade.",
    vipTitle: "Previsibilidade de Receita do Clube VIP",
    vipSubtitle: "Assinaturas recorrentes ativas e assinantes sem agendar há mais de 20 dias.",
    vipActiveLabel: "Assinantes ativos",
    vipMrrLabel: "Receita mensal (MRR)",
    vipRiskLabel: "Em risco (+20d sem agendar)",
    vipRiskDays: "dias sem visita",
    vipNoRisk: "Nenhum assinante VIP em risco no momento.",
    teamTitle: "Taxa de Retorno por Profissional",
    teamSubtitle: "Recorrência de clientes atendidos nos últimos 60 dias por membro da equipe.",
    teamReturnLabel: "retorno",
    teamCompletedLabel: "atendimentos",
    teamEmpty: "Sem atendimentos concluídos suficientes nos últimos 60 dias.",
    highlightsTitle: "Destaques Analíticos do Negócio",
    highlightsSubtitle:
      "Observações informativas de Financeiro, Equipe, Serviços e Estoque para acompanhamento estratégico.",
    daysShort: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
    shifts: {
      MORNING: "Manhã",
      AFTERNOON: "Tarde",
      EVENING: "Noite",
    },
  },
  ownerWhatsapp: {
    title: "WhatsApp do Proprietário (Assistente Proativo)",
    subtitle:
      "Cadastre até 2 números de gestores verificados para receber o Briefing Matinal, Fechamento Noturno, alertas críticos e enviar comandos por texto ou áudio.",
    limitBadge: "Máx. 2 gestores",
    phoneLabel: "WhatsApp pessoal do gestor",
    nameLabel: "Identificação",
    namePlaceholder: "Ex.: Dono, Sócio, Gerente",
    requestCodeBtn: "Enviar código de 6 dígitos",
    requestingCode: "Enviando código…",
    codeSentToast: "Código de 6 dígitos enviado para o seu WhatsApp!",
    verifyTitle: "Digite o código recebido no WhatsApp (válido por 10 min)",
    codeLabel: "Código de verificação",
    codePlaceholder: "000000",
    verifyBtn: "Validar código",
    verifying: "Validando…",
    resendBtn: "Reenviar código",
    verifiedToast: "WhatsApp do gestor verificado e ativado!",
    verifiedBadge: "Verificado",
    pendingBadge: "Aguardando código",
    dailyBriefingTitle: "Briefing Matinal (08:00)",
    dailyBriefingDesc: "Resumo do dia e vagas ociosas no fuso da empresa.",
    nightlySummaryTitle: "Fechamento Noturno (20:30)",
    nightlySummaryDesc: "Consolidado financeiro (Pix/Cartão/Dinheiro) e metas.",
    realtimeAlertsTitle: "Alertas Críticos em Tempo Real",
    realtimeAlertsDesc: "Avaliação 1–3 estrelas (com rascunho pronto) e cancelamentos.",
    commandsTitle: "Comandos por Texto ou Áudio no WhatsApp",
    commandsDesc:
      "Envie mensagens ou áudios direto para o WhatsApp da barbearia para consultar caixa, horários vagos, equipe ou disparar ações com confirmação.",
    removeBtn: "Remover",
    confirmRemove: "Confirmar remoção?",
    removedToast: "Número removido.",
    updatedToast: "Preferência atualizada.",
    emptyList: "Nenhum WhatsApp de gestor cadastrado ainda.",
  },
};

const ES_COPY: AssistantCopy = {
  tabs: {
    ask: "Preguntar",
    create: "Crear",
    analyze: "Analizar",
  },
  modules: {
    AGENDA: "Agenda",
    FINANCE: "Finanzas",
    CLIENTS: "Clientes",
    SERVICES: "Servicios",
    INVENTORY: "Inventario",
    TEAM: "Equipo",
    WHATSAPP: "WhatsApp",
  },
  header: {
    greetingPrefix: "¡Hola! ¿Cómo puedo ayudar a",
    greetingSuffix: "hoy?",
    subtitle: "Pregunta, ejecuta acciones en 1 clic o analiza los cuellos de botella del negocio.",
    placeholder: "Pide una acción o pregunta algo sobre",
    companyData: "Datos reales de la empresa",
    enterHint: "Enter envía · Shift+Enter salto de línea",
    newConversation: "Nueva conversación",
    confirmClear: "¿Confirmar?",
    copy: "Copiar",
    copied: "Copiado",
    regenerate: "Generar de nuevo",
    stop: "Detener",
    send: "Enviar",
    goToEnd: "Ir al final",
    typing: "Escribiendo",
  },
  askShortcuts: [
    {
      id: "daily-summary",
      title: "Resumen financiero y agenda de hoy",
      prompt:
        "Dame el resumen real de hoy: facturación realizada, previsión restante, ticket promedio y faltas frente a la semana pasada.",
    },
    {
      id: "schedule-gaps",
      title: "Horarios libres y clientes para reubicar",
      prompt:
        "¿Qué horarios están libres hoy y mañana y a qué clientes en lista de espera o ausentes podemos invitar?",
    },
    {
      id: "team-vip",
      title: "Club VIP: MRR, atrasos y riesgo",
      prompt:
        "Muéstrame el resumen del Club VIP: suscriptores activos, MRR, morosos y quién lleva más de 20 días sin agendar.",
    },
    {
      id: "finance-commissions",
      title: "Finanzas, gastos y comisiones",
      prompt:
        "¿Cuál es el resumen financiero de los últimos 30 días con facturación bruta, gastos pagados, cuentas por vencer en los próximos 7 días, comisiones por profesional y ganancia neta estimada?",
    },
    {
      id: "inventory-status",
      title: "Stock bajo y más vendidos",
      prompt:
        "¿Qué productos tienen stock bajo o agotado y cuáles fueron los más vendidos en los últimos 30 días?",
    },
    {
      id: "services-performance",
      title: "Ranking de servicios y sin demanda",
      prompt:
        "¿Qué servicios facturaron más en los últimos 30 días y cuáles no tuvieron demanda reciente?",
    },
    {
      id: "stock-purchase",
      title: "Registrar compra de inventario (p. ej., 5 champús y 10 pomadas)",
      prompt: "Quiero registrar una compra de inventario de 5 champús y 10 pomadas.",
    },
  ],
  confirmationCard: {
    stockPurchase: {
      title: "Compra de inventario",
      resale: "Reventa",
      supplies: "Insumo",
      total: "Importe total",
      payment: "Pago",
      dueDate: "Vencimiento",
      supplier: "Proveedor",
      boxes: (quantity) => quantity === 1 ? "caja" : "cajas",
    },
    badge: "Confirmación necesaria",
    confirm: "Confirmar",
    confirming: "Ejecutando…",
    cancel: "Cancelar",
    canceling: "Cancelando…",
    confirmedLabel: "Acción confirmada y ejecutada",
    canceledLabel: "Acción cancelada",
    expiresPrefix: "Expira en 30 min",
    confirmToast: "Acción ejecutada con éxito.",
    cancelToast: "Acción cancelada.",
  },
  create: {
    title: "Oportunidades sugeridas",
    subtitle: "Cada tarjeta incluye la propuesta lista para aprobar y ejecutar en 1 clic.",
    refresh: "Actualizar oportunidades",
    all: "Todos",
    loading: "Buscando oportunidades…",
    emptyTitle: "Sin oportunidades pendientes en este filtro",
    emptySubtitle:
      "Haz clic en \"Actualizar oportunidades\" para buscar nuevas sugerencias basadas en datos reales.",
    dismiss: "Descartar",
    dismissing: "Descartando…",
    openWithAssistant: "Crear con el Asistente",
    loadError: "No fue posible cargar las oportunidades pendientes.",
    retry: "Intentar de nuevo",
    refreshedCreated: "nueva(s) oportunidad(es) encontrada(s).",
    refreshedNone: "Radar actualizado: no hay nuevas oportunidades pendientes ahora.",
  },
  drawer: {
    close: "Cerrar panel",
    doneTitle: "Acción completada",
    sentCount: "Enviados",
    skippedQuota: "Omitidos (cuota)",
    invalidCount: "Inválidos",
    viewInbox: "Ver en el Inbox",
    whatsappInstance: "Instancia de WhatsApp",
    checking: "Verificando…",
    connected: "Conectado",
    disconnected: "Desconectado",
    connectHintPrefix: "Conecta tu instancia de WhatsApp en",
    connectHintLink: "Config. de WhatsApp",
    connectHintSuffix: "antes de enviar mensajes.",
    recipients: "Destinatarios",
    valid: "válido(s)",
    invalid: "inválido(s)",
    noRecipients: "No hay destinatarios en esta oportunidad.",
    invalidPhoneAlert:
      "Hay número(s) sin código de país o formato inválido. Corrige la ficha del cliente antes de enviar.",
    messageLabel: "Mensaje listo (editable)",
    generatingDraft: "Preparando propuesta con IA…",
    undo: "Deshacer",
    messagePlaceholder: "Escribe o ajusta el mensaje antes de enviar…",
    batchPersonalizationHint:
      "En el envío por lote, cada cliente recibe el saludo personalizado automáticamente con su propio primer nombre.",
    batchPreviewPrefix: "Vista previa para",
    quickChips: ["Más corta", "Más amigable", "Invitar a agendar"],
    askAdjustTitle: "Pide al Asistente que lo ajuste",
    askAdjustPlaceholder: "Ej.: hazlo más directo, sugiere horario o argumento…",
    adjustBtn: "Ajustar",
    cancel: "Cancelar",
    dismiss: "Descartar",
    closeBtn: "Cerrar",
    approveAndSendWhatsapp: "Aprobar y Enviar WhatsApp",
    sending: "Enviando…",
    markAsDone: "Marcar como hecho",
    pendingAppointmentTitle: "Pendiente de Agenda (+2h tras la hora)",
    paymentMethodLabel: "Método de pago (opcional al concluir)",
    paymentNone: "Solo concluir cita",
    paymentPix: "Pix / Transferencia",
    paymentCredit: "Tarjeta de Crédito",
    paymentDebit: "Tarjeta de Débito",
    paymentCash: "Efectivo",
    completeAppointment: "Concluir Cita",
    completingAppointment: "Concluyendo…",
    markNoShow: "Marcar Falta (No-Show)",
    markingNoShow: "Registrando falta…",
    appointmentCompletedToast: "¡Cita concluida y pendiente resuelto!",
    appointmentNoShowToast: "Falta (No-Show) registrada con éxito.",
  },
  analyze: {
    title: "Diagnósticos Estratégicos Accionables",
    subtitle: "Calculados con datos reales de tu negocio. Convierte cualquier diagnóstico en una campaña lista.",
    refresh: "Actualizar diagnósticos",
    loading: "Calculando diagnósticos reales…",
    error: "No fue posible cargar los diagnósticos estratégicos.",
    retry: "Intentar de nuevo",
    transformToAction: "Transformar en Acción",
    creatingAction: "Preparando acción…",
    idlenessTitle: "Mapa de Ociosidad por Día y Turno",
    idlenessSubtitle: "Capacidad de horarios comparada con citas reales de los últimos 30 días.",
    idlenessEmpty: "Configura los horarios del equipo para ver el mapa de ociosidad.",
    vipTitle: "Previsibilidad de Ingresos del Club VIP",
    vipSubtitle: "Suscripciones activas y miembros sin agendar hace más de 20 días.",
    vipActiveLabel: "Suscriptores activos",
    vipMrrLabel: "Ingreso mensual (MRR)",
    vipRiskLabel: "En riesgo (+20d sin cita)",
    vipRiskDays: "días sin visita",
    vipNoRisk: "No hay suscriptores VIP en riesgo por ahora.",
    teamTitle: "Tasa de Retorno por Profesional",
    teamSubtitle: "Recurrencia de clientes atendidos en los últimos 60 días por miembro del equipo.",
    teamReturnLabel: "retorno",
    teamCompletedLabel: "citas",
    teamEmpty: "Sin suficientes citas concluidas en los últimos 60 días.",
    highlightsTitle: "Destacados Analíticos del Negocio",
    highlightsSubtitle:
      "Observaciones informativas de Finanzas, Equipo, Servicios e Inventario para seguimiento estratégico.",
    daysShort: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"],
    shifts: {
      MORNING: "Mañana",
      AFTERNOON: "Tarde",
      EVENING: "Noche",
    },
  },
  ownerWhatsapp: {
    title: "WhatsApp del Propietario (Asistente Proactivo)",
    subtitle:
      "Registra hasta 2 números de gestores verificados para recibir el Briefing Matinal, Cierre Nocturno, alertas críticas y enviar comandos por texto o audio.",
    limitBadge: "Máx. 2 gestores",
    phoneLabel: "WhatsApp personal del gestor",
    nameLabel: "Identificación",
    namePlaceholder: "Ej.: Dueño, Socio, Gerente",
    requestCodeBtn: "Enviar código de 6 dígitos",
    requestingCode: "Enviando código…",
    codeSentToast: "¡Código de 6 dígitos enviado a tu WhatsApp!",
    verifyTitle: "Ingresa el código recibido en WhatsApp (válido 10 min)",
    codeLabel: "Código de verificación",
    codePlaceholder: "000000",
    verifyBtn: "Validar código",
    verifying: "Validando…",
    resendBtn: "Reenviar código",
    verifiedToast: "¡WhatsApp del gestor verificado y activado!",
    verifiedBadge: "Verificado",
    pendingBadge: "Esperando código",
    dailyBriefingTitle: "Briefing Matinal (08:00)",
    dailyBriefingDesc: "Resumen del día y espacios libres en la zona horaria del negocio.",
    nightlySummaryTitle: "Cierre Nocturno (20:30)",
    nightlySummaryDesc: "Consolidado financiero (Pix/Tarjeta/Efectivo) y metas.",
    realtimeAlertsTitle: "Alertas Críticas en Tiempo Real",
    realtimeAlertsDesc: "Reseña 1–3 estrellas (con borrador listo) y cancelaciones.",
    commandsTitle: "Comandos por Texto o Audio en WhatsApp",
    commandsDesc:
      "Envía mensajes o audios directo al WhatsApp de la barbería para consultar caja, horarios libres, equipo o ejecutar acciones con confirmación.",
    removeBtn: "Eliminar",
    confirmRemove: "¿Confirmar eliminación?",
    removedToast: "Número eliminado.",
    updatedToast: "Preferencia actualizada.",
    emptyList: "Aún no hay ningún WhatsApp de gestor registrado.",
  },
};

export function getAssistantCopy(locale: Locale): AssistantCopy {
  return locale === "es" ? ES_COPY : PT_COPY;
}
