# Plano de Evolução v3: Arquitetura Unificada (WhatsApp Interno, Asaas, Fidelidade, Pós-Atendimento, Notificações, Assistente IA e Marketing)

> **Regra de Ouro do WhatsApp (Diretriz Global Obrigatória):**  
> **NENHUMA** ação de WhatsApp no sistema pode abrir link externo (`wa.me`, `api.whatsapp.com` ou app externo). Todo envio de mensagem — Agenda, Pós-Atendimento (+10 min), Clientes, Assistente/Oportunidades, Fidelidade ou Campanhas — passa **exclusivamente** pelo `MessagingService` no backend, utilizando a instância conectada da empresa (Evolution API ou API Oficial Datafy/YCloud), gravando a mensagem no histórico interno do Inbox e registrando auditoria.

---

## 0. Fundações Compartilhadas & Decisões de Negócio Fechadas

Construir esta base primeiro para sustentar todas as etapas seguintes sem retrabalho, aproveitando o multi-tenant (`companyId`), auth/roles (`OWNER`, `COLLABORATOR`) e schemas Drizzle já existentes no `backend-saaS`:

### 0.1 Componentes Técnicos Compartilhados
1. **Utilitário Único de Telefone E.164 (`normalizePhoneE164`):**
   - Biblioteca padrão (`libphonenumber-js`) usada em todo o backend e frontend (drawer de oportunidades, clientes, portal público, webhooks e fidelidade).
   - Garante parsing correto de `+5585921842910`, números sem DDI (`85921842910`) e fixos de 8 dígitos, eliminando o truncamento do 9º dígito.
2. **`MessagingService` Unificado (Backend):**
   - Único ponto de saída de mensagens WhatsApp do sistema.
   - Resolve o canal ativo da empresa (Evolution API ou API Oficial Datafy/YCloud), verifica limites do plano (`planFeatures`), valida janela de 24h/templates na API Oficial, aplica rate limit/fila na Evolution, grava a mensagem no Inbox interno e salva log de auditoria (`approvedByUserId`, `originModule`, `opportunityId`).
3. **Fila Persistente de Jobs / Outbox (`scheduled_jobs` no PostgreSQL):**
   - Tabela persistente com `status` (`PENDING`, `PROCESSING`, `SENT`, `FAILED`, `CANCELLED`), `scheduledFor`, `attempts`, `idempotencyKey` e lock atômico (`FOR UPDATE SKIP LOCKED`), garantindo que reinicializações do servidor no Render não percam nem dupliquem envios.
4. **Matriz de Recursos por Plano (`planFeatures` — Fonte Única de Verdade no Backend):**

| Recurso | Starter (`R$ 79/mês`) | Pro (`R$ 149/mês`) | Scale (`R$ 249/mês`) |
| :--- | :--- | :--- | :--- |
| **Profissionais ativos** | Até 3 | Até 8 | Ilimitados |
| **Agenda + Portal Público + Pix** | Sim | Sim | Sim |
| **WhatsApp Evolution (Receptivo, Lembretes, Pesquisa, Inbox)** | Sim | Sim | Sim |
| **WhatsApp API Oficial (Datafy / YCloud)** | Não | Sim | Sim (Dedicada) |
| **Campanhas / Disparos em Lote** | Não | Somente via API Oficial | Somente via API Oficial |
| **Sessões de IA / mês** | 50 sessões | 300 sessões | 1.000 sessões |
| **Programa de Fidelidade** | Básico (Painel + Comanda) | Completo (+ WhatsApp IA automático) | Completo (+ WhatsApp IA automático) |
| **Inteligência + Marketing UTM** | Não | Sim | Sim |
| **Relatórios Avançados & Suporte Prioritário** | Não | Não | Sim |

### 0.2 Decisões de Negócio Fechadas (Sem Pendências)
1. **Definição de "Sessão de IA":** 1 sessão = 1 janela de conversa de 24h com um cliente no WhatsApp. Ao atingir o teto mensal, a Recepcionista IA pausa automaticamente, notifica o dono e mantém os lembretes transacionais (24h/2h) funcionando sem consumo de cota.
2. **Excesso de Profissionais (`5/3`) e Inadimplência Asaas:** Não trava a operação em andamento; bloqueia apenas o cadastro de **novos** profissionais acima do limite e concede **5 dias de carência** após vencimento antes de pausar recursos Pro (nunca apaga dados).
3. **Comissão em Serviço Grátis de Fidelidade:** Configurável por programa; padrão = **calcular comissão normalmente sobre o valor cheio do serviço** para não penalizar o profissional no resgate.
4. **Janela e Frequência da Pesquisa Pós-Atendimento (+10 min):** Disparo permitido entre **08h30 e 21h00** (fora desse horário, agendar automaticamente para **09h00** do dia seguinte) e limite máximo de **1 pesquisa a cada 15 dias** por cliente.
5. **Fila de Segurança na Evolution API:** Máximo de **20 envios/hora** e **80/dia** com intervalo aleatório de 15–45s entre mensagens individuais; campanhas em lote ficam bloqueadas na Evolution e restritas à API Oficial.
6. **Receita Gerada pela IA:** Soma de todas as comandas **pagas** vinculadas a agendamentos com `createdBy IN ('AI', 'PUBLIC_PORTAL')`, contabilizada na data do pagamento.

---

## Ordem de Execução Recomendada

1. **Etapa 0:** Fundações (`normalizePhoneE164`, `MessagingService`, `scheduled_jobs`, `planFeatures`).
2. **Etapa 1:** Trava operacional de horário no Calendário (Agenda).
3. **Etapa 2:** Reestruturação da tela de Canais WhatsApp (Evolution vs. API Oficial Datafy/YCloud).
4. **Etapa 3:** Módulo "Meu Plano" & Assinaturas via Asaas.
5. **Etapa 4:** Programa de Fidelidade Completo (PostgreSQL + Automação IA + Comanda).
6. **Etapa 5:** Pesquisa de Experiência Pós-Atendimento (+10 min via WhatsApp IA).
7. **Etapa 6:** Central de Notificações Categorizada.
8. **Etapa 7:** Assistente IA Acionável & Oportunidades Conectadas.
9. **Etapa 8:** Inteligência + Módulo de Marketing e Atribuição (Meta / TikTok / UTM).

---

## Etapa 1: Trava Operacional de Horário no Calendário (Agenda)

### Objetivo
Impedir alterações retroativas que comprometam a integridade operacional e financeira, mantendo flexibilidade auditada para o administrador.

### Regras de Negócio e UI
1. **Bloqueio Visual na Grade:**
   - Desabilitar drag-and-drop e resize para qualquer agendamento com `startAt <= now()` (cursor `not-allowed` e tooltip: *"Não é possível mover um atendimento que já iniciou"*).
   - Cards em status `COMPLETED`, `CANCELLED` e `NO_SHOW` ficam 100% travados na grade.
2. **Validação no Backend (`PATCH /appointments/:id`):**
   - Comparar timestamps sempre em UTC. Rejeitar com `HTTP 422` tentativas de alterar `startAt`, `endAt` ou `collaboratorId` quando `startAt <= new Date()`.
3. **Override Auditado de Administrador (`OWNER`):**
   - Permitir ajuste excepcional via modal de edição apenas para `OWNER` mediante preenchimento de **motivo obrigatório** (`overrideReason`), gravado em log de auditoria (`userId`, `appointmentId`, `before`, `after`, `reason`, `timestamp`).
4. **Concluir Atendimento:**
   - Permitido apenas quando `now() >= startAt`.
5. **Rotina de Agendamentos Esquecidos:**
   - Job diário/horário sinaliza agendamentos passados há mais de 2h do `endAt` ainda em `CONFIRMED` e gera notificação para o dono confirmar se foi `COMPLETED` ou `NO_SHOW` (nunca altera status sozinho).

---

## Etapa 2: Reestruturação da Tela de Canais WhatsApp (`/configuracoes/whatsapp`)

### Objetivo
Separar claramente os dois motores de conexão lado a lado, eliminar o fluxo obsoleto "Menu Numérico vs. IA" e orientar o dono com transparência sobre riscos e recursos.

### Especificação de Layout e Arquitetura
1. **Navegação por Sub-abas na Mesma Página:**
   - `Conexão & Canais` | `Recepcionista IA` | `Lembretes & Regras` | `Inbox & Atendimento`
2. **Dois Módulos Lado a Lado na Aba `Conexão & Canais`:**
   - **Card Esquerdo — API Não Oficial (Evolution API):**
     - Badge de status em tempo real (`Conectado`, `Desconectado`, `QR Expirado`) + pareamento via QR Code / Código.
     - **Recursos liberados:** Atendimento receptivo 24/7 com IA, lembretes automáticos (24h/2h), pesquisa pós-atendimento (+10 min), Inbox e envios individuais manuais.
     - **Box de Aviso de Risco:** Explica que por usar protocolo WhatsApp Web (não oficial), **disparos em massa são bloqueados** para proteger o número contra banimento e não há botões interativos nativos da Meta.
   - **Card Direito — API Oficial da Meta (Datafy / YCloud):**
     - Badge: `Estabilidade Máxima • Recomendado para Escala`.
     - Formulário: `Provedor (Datafy | YCloud)`, `API Token` (criptografado em repouso no banco), `Phone Number ID`, `Webhook URL` (com botão copiar) e botão **"Testar Conexão"** antes de salvar.
     - **Vantagens destacadas:** Zero risco de banimento por protocolo, templates aprovados pela Meta, campanhas/reativações em lote e alta disponibilidade.
     - Se a empresa estiver no plano `Starter`, exibir botão **"Fazer Upgrade para Liberar API Oficial"** redirecionando para `/configuracoes/meu-plano`.
3. **Regra de Canal Ativo Único & Remoção do Menu Numérico:**
   - Apenas um motor responde mensagens receptivas por vez (evitando resposta duplicada).
   - Remover a tela de escolha *"Menu Numérico vs. IA"*; migrar configurações legadas para a **Recepcionista IA** com um toggle simples **"Apenas Lembretes (Pausar IA)"**.

---

## Etapa 3: Módulo "Meu Plano" & Assinaturas via Asaas (`/configuracoes/meu-plano`)

### Objetivo
Substituir o botão estático `"Assine Agora"` e o alerta de profissionais (`5/3`) por um fluxo completo de assinatura recorrente integrado ao **Asaas**.

### Especificação Técnica
1. **Painel de Consumo e Comparativo:**
   - Exibir plano atual, data de renovação, barra de uso de **Profissionais** (`5/3` com alerta claro de upgrade) e barra de uso de **Sessões de IA** (`19/50`).
   - Cards comparativos (`Starter`, `Pro`, `Scale`) com toggle **Mensal / Anual (20% OFF)**.
2. **Checkout Transparente & Webhook Idempotente:**
   - Integração com API do **Asaas** suportando `PIX` e `Cartão de Crédito` (tokenizado no frontend, sem trafegar dados sensíveis de cartão no backend).
   - Endpoint `POST /webhooks/asaas` validando `asaas-access-token`, persistindo `eventId` para **idempotência** (ignorando reenvios duplicados) e atualizando status da assinatura (`ACTIVE`, `OVERDUE`, `CANCELLED`).
   - Upgrade imediato ao confirmar pagamento; downgrade agendado para o fim do ciclo vigente validando se a empresa se enquadra nos limites do plano menor.
   - Histórico de faturas com status e link de comprovante/boleto/Pix.

---

## Etapa 4: Programa de Fidelidade Completo (PostgreSQL + IA + Comanda)

### Objetivo
Substituir a implementação `localStorage` por persistência real no PostgreSQL com ledger auditável, premiação flexível, notificação via WhatsApp IA e resgate automático na agenda e na comanda.

### Modelo de Dados & Fluxo
1. **Tabelas Drizzle:**
   - `loyalty_programs`: `companyId`, `name`, `pointsTarget`, `expirationDays`, `rewardType` (`FREE_SERVICE`, `FREE_PRODUCT`, `DISCOUNT_PERCENT`, `DISCOUNT_FIXED`), `rewardServiceId`, `rewardProductId`, `rewardValue`, `commissionOnFreeService` (`FULL` | `NONE`), `autoScoreOnComplete`.
   - `loyalty_balances`: `companyId`, `clientId`, `currentPoints`, `availableRewardsCount`.
   - `loyalty_ledger`: livro-razão imutável de entradas/saídas (`EARN`, `REDEEM`, `REVERSAL`, `EXPIRE`) com `orderId` (chave única de idempotência para nunca pontuar duas vezes na mesma comanda).
   - `loyalty_rewards`: ciclo de vida `EARNED` → `RESERVED` (vinculado a um `appointmentId`) → `REDEEMED` (aplicado na comanda) ou `EXPIRED` / `CANCELLED`.
2. **Gatilho Automático ao Atingir a Meta:**
   - Ao fechar a comanda, se `currentPoints >= pointsTarget`, emite o prêmio (`EARNED`), cria **notificação interna ao Admin** e (nos planos Pro/Scale) enfileira mensagem da **Recepcionista IA via WhatsApp** parabenizando o cliente e convidando a agendar. Se não agendar na hora, o prêmio fica salvo no perfil.
3. **Aplicação na Agenda e na Comanda:**
   - **Novo Agendamento:** Exibe badge *"🎁 Cliente possui 1 prêmio disponível: [Nome]"* permitindo reservar o prêmio (`RESERVED`).
   - **Fechamento da Comanda:**
     - `FREE_SERVICE`: zera o valor do serviço na comanda como `Resgate Fidelidade`.
     - `FREE_PRODUCT`: adiciona o produto (ex.: Pomada) com valor `R$ 0,00` e dá baixa automática no estoque.
     - `DISCOUNT_*`: aplica o desconto no subtotal com linha descritiva.
   - **Estorno:** Se uma comanda fechada for cancelada/reaberta, lança `REVERSAL` no ledger e desfaz pontos/prêmio gerados por ela.

---

## Etapa 5: Pesquisa de Experiência Pós-Atendimento (+10 min via WhatsApp IA)

### Objetivo
Coletar avaliação automática 10 minutos após a conclusão de cada atendimento, alimentando métricas da equipe e gatilhos de resgate.

### Fluxo Técnico
1. **Enfileiramento Persistente:**
   - Ao marcar atendimento como `COMPLETED`, verificar elegibilidade (cliente não recebeu pesquisa nos últimos 15 dias e não está em opt-out) e criar job em `scheduled_jobs` para `completedAt + 10 min` (ajustando para `09h00` do dia seguinte se cair fora da janela `08h30–21h00`).
2. **Disparo via `MessagingService`:**
   - Envia mensagem personalizada citando cliente, serviço e profissional, grava no Inbox e marca a conversa com estado `awaitingReviewForAppointmentId` (válido por 24h).
3. **Interpretação pela IA:**
   - Extrai nota (`1` a `5`) e sentimento. Se ambíguo, pede confirmação simples antes de gravar.
   - **Nota 4 ou 5:** Agradece e, se configurado, envia link de avaliação do Google Meu Negócio.
   - **Nota 1 a 3:** Pausa a IA por 2h para atendimento humano, dispara **Notificação prioritária** ao dono e cria automaticamente o card de **Avaliação Negativa / Resgate** no Assistente com pedido de desculpas pronto para aprovação.

---

## Etapa 6: Central de Notificações Categorizada

### Objetivo
Organizar o sino de notificações em abas limpas com ações diretas e sem duplicidade.

### Especificação
1. **Modelo Único `notifications`:** Campos `category` (`AGENDA`, `FINANCE`, `LOYALTY_CLIENTS`, `AI_INSIGHTS`), `priority`, `entityType`, `entityId`, `dedupeKey`, `readAt` e `resolvedAt`.
2. **Interface em Abas:**
   - `Todas` | `Agenda` | `Financeiro` | `Fidelidade & Clientes` | `Insights IA` — cada aba com contador real de não lidas.
   - Cards compactos com botão de ação rápida (*Fechar Comanda*, *Ver Agendamento*, *Resgatar Prêmio*, *Abrir no Assistente*).
   - Quando a pendência é resolvida no sistema (ex.: comanda fechada), a notificação é marcada como resolvida automaticamente.

---

## Etapa 7: Assistente IA Acionável & Oportunidades Conectadas

### Objetivo
Corrigir o contexto da IA nos drawers e tornar todos os cards de oportunidade executáveis dentro do próprio modal.

### Especificação
1. **Correções Críticas:**
   - Aplicar `normalizePhoneE164` no drawer de oportunidades (corrigindo o erro de DDI/9º dígito).
   - Enviar `opportunityId`, `type`, `metricsPayload` e `entityContext` em toda requisição de ajuste ("Peça ao Assistente para ajustar"), restringindo a resposta estritamente ao card aberto.
   - Na home do Assistente: adicionar **chips por módulo** (`Todos`, `Agenda`, `Financeiro`, `Clientes`, `Marketing`, `Equipe`, `Estoque`), 4 a 6 perguntas dinâmicas cacheadas (1h) com dados reais da empresa e seletor clicável no badge `Dados da empresa`.
2. **Fluxos de Execução por Tipo de Card (Sempre com Aprovação Humana):**
   - **Clientes (Avaliação negativa, Resgate, Inativos, Aniversariantes):** Composer de WhatsApp interno com ajustes de tom (*Mais curta*, *Mais amigável*, *Convidar para agendar*) e botão **"Aprovar e Enviar via WhatsApp"**.
   - **Agenda (Horários ociosos 48h):** Lista de clientes recorrentes compatíveis + convite com link direto do Portal Público (`?collaboratorId=...&date=...`) para disparo individual ou em fila controlada.
   - **Serviços (Combo):** Formulário pré-preenchido + botão **"Criar Combo no Catálogo"** + opção opcional de divulgação.
   - **Estoque (Nível mínimo):** Lista de itens críticos com sugestão de compra (giro 30d) + botão **"Gerar Pedido de Reposição"**.
   - **Financeiro & Equipe:** Gerador de cupom/campanha para dias fracos e pauta de feedback 1:1 para queda de nota do profissional.

---

## Etapa 8: Inteligência + Módulo de Marketing e Atribuição (Meta / TikTok / UTM)

### Objetivo
Consolidar o retorno financeiro real da IA e permitir que o dono acompanhe quais anúncios (Instagram, Facebook, TikTok, Google) trazem clientes pagantes.

### Especificação
1. **Indicadores Reais de IA:**
   - Exibir **Receita Gerada pela IA (`R$`)** com base nas comandas pagas originadas pela Recepcionista IA e Portal Público.
   - Substituir o texto genérico dos **Leads Mornos** por um resumo automático de 1 linha da última mensagem do cliente + botão **"Abrir no Inbox"**.
2. **Rastreamento de Origem & Funil de Marketing:**
   - Adicionar `acquisitionSource` (`instagram_ads`, `facebook_ads`, `tiktok_ads`, `instagram_bio`, `google`, `referral`, `organic`), `utmCampaign`, `utmContent`, `clickId` (`fbclid`/`ttclid`/`ctwa_clid`) e `sourceConfidence` (`HIGH` | `LOW`) em `clients` e `appointments`.
   - Capturar UTMs automaticamente no Portal Público (`/agendar/:slug?utm_source=...`) e dados de referral/gatilhos no WhatsApp.
   - **Painel de Marketing na Tela Inteligência:** Funil comparativo por canal (*Leads → Agendamentos → Comparecimentos → Receita R$ → Ticket Médio*) + **Gerador de Links Rastreáveis (UTM Builder)** para Bio e anúncios.

---

## Checklist de Execução para o Agente

- [x] **Etapa 0:** Implementar `normalizePhoneE164`, `MessagingService`, tabela `scheduled_jobs` e matriz `planFeatures`.
- [x] **Etapa 1:** Implementar trava de horário iniciado no calendário (front + backend `422`), override auditado para `OWNER` e alerta de agendamentos esquecidos.
- [x] **Etapa 2:** Reestruturar `/configuracoes/whatsapp` com sub-abas e cards lado a lado (**Evolution API com aviso de risco** vs. **API Oficial Datafy/YCloud**), canal ativo único e zero links externos `wa.me`.
- [x] **Etapa 3:** Criar `/configuracoes/meu-plano` com planos `Starter/Pro/Scale`, limites dinâmicos e checkout/webhook idempotente **Asaas**.
- [x] **Etapa 4:** Migrar Fidelidade para PostgreSQL com `loyalty_ledger`, prêmios de Serviço/Produto/Desconto, WhatsApp IA ao bater meta e aplicação/estorno automático na Agenda e Comanda.
- [x] **Etapa 5:** Implementar pesquisa pós-atendimento (+10 min via `scheduled_jobs`), janela comercial `08h30–21h00`, interpretação de nota (1–5) pela IA e alerta automático em notas ≤ 3.
- [x] **Etapa 6:** Redesenhar Central de Notificações com abas por categoria, `dedupeKey` e ações rápidas.
- [x] **Etapa 7:** Corrigir telefone E.164 e contexto no drawer do Assistente, adicionar chips/perguntas dinâmicas e implementar ações reais em todos os cards de oportunidade.
- [x] **Etapa 8:** Conectar receita real da IA, resumos nos leads mornos, captura UTM/referral e painel de Marketing (Instagram, Facebook, TikTok) + UTM Builder na tela Inteligência.