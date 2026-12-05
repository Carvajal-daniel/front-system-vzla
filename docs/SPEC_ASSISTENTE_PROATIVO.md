# SPEC: Assistente IA Executivo & Gerente Proativo (WhatsApp do Dono + Painel Web)

## 1. Objetivo e Visão Geral
Transformar o módulo de **Assistente IA** (`backend-saaS` + `Fronted`) em um **Cérebro Executivo Proativo** para o proprietário do estabelecimento.
Em vez de exigir que o dono abra várias telas ou redija mensagens manualmente, o sistema deve detectar oportunidades/pendências, preparar a solução pronta (rascunho de WhatsApp ou ação operacional) e permitir a execução em **1 clique no painel** ou por **resposta simples (texto/áudio) no WhatsApp pessoal do dono**.

### Princípio Arquitetural Obrigatório
- **Cérebro Único (Zero Duplicação):** Tanto o **WhatsApp do Proprietário** (via webhook Evolution API) quanto o **Copiloto Centralizado do Painel Web** (`/owner/intelligence` ou drawer global do Assistente) devem consumir os **mesmos Casos de Uso (`UseCases` / `Tools`)** da camada `application` do `backend-saaS`.
- **Respeito Estrito à Arquitetura:** Arquitetura Hexagonal (`domain`, `application`, `infra`), isolamento multi-tenant obrigatório (`companyId` em todas as queries/ações) e compatibilidade total com PT/ES, Light/Dark Mode e as 11 paletas semânticas do `Fronted`.

---

## 2. Bloco 1: Identidade do Dono, Roteamento de Papel e Áudio Multimodal

### 2.1. Cadastro e Validação do WhatsApp do Proprietário
- **Banco de Dados (`backend-saaS`):**
  - Adicionar configuração na empresa (ou tabela dedicada `company_owner_phones` / colunas na configuração de IA da empresa) suportando até 2 números autorizados de gestores (`phone`, `label`, `verifiedAt`, `dailyBriefingEnabled`, `nightlySummaryEnabled`, `realtimeAlertsEnabled`).
- **Endpoints (`backend-saaS`):**
  - `POST /settings/owner-whatsapp/request-code`: gera código de 6 dígitos (TTL 10 min) e envia via instância Evolution API da empresa para o número informado.
  - `POST /settings/owner-whatsapp/verify-code`: valida o código e ativa o número como gestor verificado.
  - `PATCH /settings/owner-whatsapp/preferences`: ativa/desativa Briefing Matinal, Fechamento Noturno e Alertas Críticos, ou remove o número.
- **Interface (`Fronted` — Configurações de Empresa / IA):**
  - Seção limpa para cadastrar o WhatsApp do Proprietário, validar com o código de 6 dígitos e alternar as preferências de notificações proativas.

### 2.2. Roteamento de Papel no Webhook (`RoleResolver`)
- Na entrada de `messages.upsert` da Evolution API (`infra -> application`), identificar o remetente (`phone` + `companyId`):
  1. **Proprietário/Gestor verificado:** roteia para `ManagerCopilotAgent` (System Prompt executivo + Tools administrativas + contexto de `pending_copilot_actions`).
  2. **Profissional/Colaborador ativo:** roteia para `BarberAssistantAgent` (escopo restrito apenas à própria agenda, metas e comissões).
  3. **Cliente ou desconhecido:** mantém intacta a máquina de estados atual de agendamento e pesquisa de satisfação (1–5).

### 2.3. Suporte Nativo a Áudio (Multimodal Gemini)
- Quando o webhook receber `messageType === 'audioMessage'` vindo do Proprietário:
  - Baixar o buffer/base64 da mídia via Evolution API.
  - Enviar diretamente no payload multimodal do Gemini (`inlineData` com `mimeType: 'audio/ogg'`), sem API externa de transcrição.
  - O Gemini interpreta o áudio e executa a Tool ou confirmação correspondente na mesma chamada.

---

## 3. Bloco 2: Arsenal de Tools do Gerente & Trava de Confirmação (`Human-in-the-Loop`)

### 3.1. Tools de Leitura (Execução Imediata)
1. `getDailySummary(companyId, date)`:
   - Faturamento realizado hoje, faturamento previsto (agendamentos restantes), ticket médio, taxa de no-show e comparativo percentual real com o mesmo dia da semana anterior.
2. `getScheduleGaps(companyId, date, barberId?)`:
   - Horários livres hoje ou amanhã cruzados com clientes na lista de espera ou na lista de sumidos.
3. `getTopClientsAndRisk(companyId, period)`:
   - Clientes com maior faturamento no período e assinantes do Clube VIP sem agendar há mais de 20 dias (risco de cancelamento).
4. `getTeamPerformance(companyId, period)`:
   - Progresso real de cada profissional em relação às metas cadastradas.

### 3.2. Tools de Ação (Exigem Confirmação Prévia)
1. `blockTimeSlot(companyId, barberId, start, end, reason)`:
   - Cria bloqueio de horário na agenda.
2. `sendApprovedWhatsAppMessage(companyId, clientId, message, opportunityId?)`:
   - Dispara mensagem individual aprovada pelo dono (ex.: retratação por avaliação baixa, convite VIP ou lembrete Pix) pela Evolution API e marca a oportunidade como concluída.
3. `triggerRecoveryBatch(companyId, slotId?, targetGroup, customMessage, clientIds)`:
   - Dispara convites controlados via Evolution API para clientes selecionados da fila de espera ou sumidos.
4. `resolvePendingAppointment(companyId, appointmentId, action: 'COMPLETE' | 'NO_SHOW', paymentMethod?)`:
   - Conclui atendimento pendente ou marca falta, atualizando agenda/financeiro conforme regras de negócio existentes.

### 3.3. Persistência de Confirmação (`pending_copilot_actions`)
- Criar tabela `pending_copilot_actions` (`id`, `companyId`, `channel: 'WHATSAPP' | 'WEB'`, `actorPhoneOrUserId`, `toolName`, `payloadJson`, `previewText`, `status: 'PENDING' | 'EXECUTED' | 'EXPIRED' | 'CANCELED'`, `expiresAt` com TTL de 30 min).
- Quando o Assistente sugerir uma ação (no WhatsApp ou no Painel Web), salva o registro `PENDING`. Se o dono responder `"Sim"`, `"Pode mandar"` ou clicar em **"Aprovar e Executar"**, o backend executa exatamente o `payloadJson` validado.

---

## 4. Bloco 3: Motor Proativo (Cron Jobs + Eventos de Domínio)

1. **Briefing Matinal (Cron diário às 08:00 no fuso da empresa):**
   - Executa `getDailySummary` + `getScheduleGaps`.
   - Se o dono tiver `dailyBriefingEnabled = true`, envia resumo limpo no WhatsApp do dono e, havendo horários ociosos + clientes sumidos, cria uma `pending_copilot_action` perguntando se pode disparar o convite de preenchimento.
2. **Fechamento Noturno (Cron diário às 20:30 no fuso da empresa):**
   - Se `nightlySummaryEnabled = true`, envia consolidado financeiro real do dia (Pix, Cartão, Dinheiro), status das metas da equipe e agendamentos concluídos vs. faltas.
3. **Alerta Imediato de Detrator (`RatingSubmitted` com nota ≤ 3):**
   - Gera uma oportunidade com rascunho de mensagem empática já redigido pelo Gemini e, se `realtimeAlertsEnabled = true`, envia alerta imediato no WhatsApp do dono com opção de aprovar o envio da retratação respondendo `"Sim"`.
4. **Alerta de Cancelamento (`AppointmentCanceled` para hoje/amanhã):**
   - Verifica se há clientes na fila de espera/sumidos compatíveis com o horário liberado e prepara oportunidade/alerta para preenchimento rápido.

---

## 5. Bloco 4: Evolução da Interface do Assistente (`Fronted`)

### 5.1. Aba `Criar` — Execução em 1 Clique no Drawer
- Ao clicar em **"Criar com o Assistente"** em qualquer card de oportunidade:
  - O drawer lateral já deve carregar **a proposta pronta gerada pela IA**:
    - **Para oportunidades de comunicação** (avaliação negativa, clientes sumidos, aniversário, convite para o Clube VIP, cobrança Pix): exibe textarea editável com a mensagem pronta gerada pelo Gemini, destinatário(s) e botão primário **"Aprovar e Enviar WhatsApp"** (com feedback imediato via toast e atualização da lista).
    - **Para pendências de agenda** (atendimento parado >2h após horário): exibe botões diretos **"Concluir Atendimento"** e **"Marcar Falta (No-Show)"** dentro do próprio drawer, sem obrigar a navegar para outra página.
    - Mantém o campo *"Peça ao Assistente para ajustar"* para refinar o tom ou texto antes do envio.

### 5.2. Aba `Perguntar` — Copiloto com Cards de Confirmação
- Quando o dono pedir uma ação no chat (ex.: *"Bloqueia a agenda do Nicolas amanhã das 14h às 18h"*), renderizar um **Card de Confirmação** estruturado dentro da conversa com botões **"Confirmar"** e **"Cancelar"**.

### 5.3. Aba `Analisar` — Diagnósticos Estratégicos Acionáveis
- Exibir diagnósticos calculados com dados reais (mapa de ociosidade por dia/turno, previsibilidade de receita do Clube VIP e taxa de retorno por profissional), cada um com botão **"Transformar em Ação"** que abre o rascunho correspondente na aba `Criar`.

---

## 6. Critérios de Aceite e Validação
1. Nenhum dado fictício, mock ou valor hardcodeado.
2. Nenhuma alteração nas regras existentes de agendamento de clientes finais no WhatsApp.
3. Compatibilidade total com as **11 paletas**, **Light/Dark Mode** e idiomas **PT / ES** (sem cores hex fixas).
4. **Validação Backend (`backend-saaS`):** migrations aplicadas, `npx tsc --noEmit` e `npx vitest run` passando 100%.
5. **Validação Frontend (`Fronted`):** `npx tsc --noEmit`, `npm run check:encoding`, `npx eslint` nos arquivos modificados e `npm run build` sem erros.