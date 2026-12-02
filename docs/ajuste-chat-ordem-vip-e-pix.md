# Refinamento Final: Ordem Cronológica do Chat, Ícones Numéricos, Serviços do Clube VIP, Exclusão de Conversa e Confirmação Automática de Pix

## 0. Diretrizes Gerais
- Aplicar as correções nos repositórios **`backend-saaS`** (Arquitetura Hexagonal) e **`Fronted`** (Next.js App Router, Tailwind CSS, `ConfirmDialog`, Light & Dark Mode).
- Validar o backend com `npx tsc --noEmit` e `npx vitest run`, e o frontend com `npx tsc --noEmit`, `npm run check:encoding` e `npm run build`.

---

## 1. Backend (`backend-saaS`)

### 1.1 Ordem Cronológica Exata das Mensagens no Chat
- **Problema:** Quando o cliente manda uma mensagem e a IA responde no mesmo segundo/minuto (ex.: `18:00`), a resposta da IA aparece **antes** da mensagem do cliente (ou a lista retorna em ordem invertida).
- **Correção (`drizzle-whatsapp-conversations.repository.ts`, `get-whatsapp-conversation-messages.use-case.ts`):**
  1. Ordenar sempre em **ordem cronológica crescente** (`createdAt ASC`, mais antigas no topo → mais recentes embaixo).
  2. Aplicar **critério de desempate determinístico** quando duas mensagens tiverem o mesmo timestamp: mensagens recebidas do cliente (`INBOUND`) vêm **sempre antes** das enviadas (`OUTBOUND`), seguidas pelo identificador sequencial/ID de inserção.

### 1.2 Ícones Numéricos (`1️⃣`, `2️⃣`, `3️⃣`) nas Opções Rápidas
- **Correção (`canonical-templates.service.ts`, `ai-booking-tool-definitions.ts`):**
  - Substituir o formato seco `1 - 19:30` por opções com **ícone numérico** (`1️⃣ *19:30*`, `2️⃣ *20:00*`, `3️⃣ *20:30*`) em todos os templates e instruções do prompt da IA, mantendo o parser compatível tanto com `"1"` quanto com `"1️⃣"` ou o horário direto (`"19:30"`).

### 1.3 Boas-Vindas Acolhedoras e Leitura de Todos os Serviços/Combos do Plano VIP
- **Problema:** Para assinante `VIP_SUBSCRIBER`, a IA estava dando uma resposta seca assumindo apenas um serviço isolado (ex.: *Corte Masculino Degradê*), ignorando que o plano do cliente cobre múltiplos serviços ou combos (ex.: *Corte + Barba*).
- **Correção (`drizzle-ai-booking-context.provider.ts`, `deterministic-receptionist.service.ts`, `canonical-templates.service.ts`, `ai-booking-tool-definitions.ts`):**
  1. Carregar **todos os serviços e combos cobertos** pelo plano ativo do cliente (`clubPlanServices`), além do seu histórico recente.
  2. Tornar a saudação inicial do `VIP_SUBSCRIBER` acolhedora e consultiva (nunca seca):
     - Se o plano cobrir **mais de um serviço/combo** (ex.: *Corte*, *Barba*, *Combo Corte + Barba*), apresentar os itens cobertos pelo plano como opções numeradas com ícones (`1️⃣`, `2️⃣`, `3️⃣`) junto com os horários disponíveis de hoje, permitindo que o cliente escolha o serviço/combo desejado (ex.: *Corte + Barba*) com 1 toque.
     - Se o cliente já tiver um combo habitual coberto pelo plano (ex.: *Combo Corte + Barba*), priorizar esse combo como `1️⃣` e listar os demais serviços cobertos pelo plano nas opções seguintes (`2️⃣`, `3️⃣`).

### 1.4 Verificação Ativa e Confirmação Automática de Pix (Sandbox e Produção)
- **Problema:** Após enviar o código Pix Copia e Cola, a IA precisa garantir a verificação do pagamento (tanto via webhook/simulação Sandbox quanto quando o cliente perguntar ou aguardar) e enviar imediatamente a mensagem de pagamento aprovado e agendamento/assinatura confirmados.
- **Correção (`process-payment-webhook.use-case.ts`, `simulate-payment-approval.use-case.ts`, `deterministic-receptionist.service.ts`, `whatsapp-outbox-scheduler.ts`):**
  1. Ao aprovar o pagamento (seja via webhook real do gateway ou via `POST /payments/:chargeId/simulate-approval` no **Sandbox**), garantir que:
     - O agendamento mude imediatamente de `PENDING_PAYMENT` para `CONFIRMED` (ou a assinatura VIP seja ativada);
     - A mensagem de confirmação (`PIX_PAID` ou `CLUB_WELCOME`) seja gravada na `whatsapp_outbox` e **disparada imediatamente** (sem esperar o próximo ciclo longo do cron, acionando o processamento imediato da outbox logo após a transação) e persistida no histórico do chat.
  2. **Verificação sob demanda na conversa:** Se o cliente tiver uma cobrança `PENDING` na sessão e responder qualquer mensagem (ex.: *"já paguei"*, *"paguei"*, *"confere aí"*, *"?"*), a IA deve consultar `getChargeStatus` no gateway/banco **antes de responder**:
     - Se já constar como `PAID`/`CONFIRMED`, executar o fluxo de aprovação na hora e responder com a confirmação oficial do pagamento e do agendamento;
     - Se ainda estiver pendente, informar de forma educada que o pagamento ainda está sendo processado e reenviar o Pix Copia e Cola.

### 1.5 Exclusão Lógica (Arquivamento) de Conversas (`DELETE /v1/whatsapp/conversations/:id`)
- **Boa prática:** Usar **soft-delete (`deletedAt`)** na tabela `whatsapp_conversations` para remover a conversa da caixa de entrada sem quebrar vínculos históricos de agendamentos, cobranças ou mensagens de auditoria.
- **Correção (`whatsapp-conversations-schema.ts`, migração Drizzle, `whatsapp-conversations.repository.ts`, `drizzle-whatsapp-conversations.repository.ts`, `whatsapp.routes.ts`):**
  1. Adicionar coluna `deleted_at` (`timestamp with time zone`, nullable) em `whatsapp_conversations` e filtrar `WHERE deleted_at IS NULL` na listagem do Inbox.
  2. Criar endpoint autenticado `DELETE /v1/whatsapp/conversations/:id` (isolado por `companyId`) que marca `deletedAt = now()` e encerra qualquer oferta pendente da sessão. Se o cliente enviar uma nova mensagem no futuro, a conversa reabre limpa automaticamente (`deletedAt = null`).

---

## 2. Frontend (`Fronted`)

### 2.1 Ordem Cronológica no Chat e Botão de Apagar Conversa
- **Arquivo (`app/(owner)/owner/whatsapp/page.tsx` e `lib/whatsapp-inbox.ts`):**
  1. Garantir na renderização da timeline do chat que as mensagens estejam ordenadas estritamente do **mais antigo (topo) para o mais recente (embaixo)**, respeitando o critério `INBOUND` antes de `OUTBOUND` em caso de timestamps iguais.
  2. Adicionar no cabeçalho da conversa ativa (com `ConfirmDialog`) a ação **"Apagar conversa"** acionando `DELETE /v1/whatsapp/conversations/:id`, removendo a conversa da lista lateral e exibindo toast de confirmação.
  3. Ao clicar em **"Simular Pagamento Aprovado"** no card Sandbox, refazer imediatamente o fetch das mensagens da conversa para exibir na hora o balão de *"Pagamento confirmado e horário garantido"* enviado pela IA.

---

## 3. Validação Obrigatória
- **Backend (`backend-saaS`):** Gerar/aplicar migração Drizzle de `deleted_at`, rodar `npx tsc --noEmit` e `npx vitest run` até passar 100% (incluindo testes de ordenação `INBOUND` → `OUTBOUND`, planos VIP multi-serviço, verificação ativa de Pix e `DELETE /v1/whatsapp/conversations/:id`).
- **Frontend (`Fronted`):** Rodar `npx tsc --noEmit`, `npm run check:encoding` e `npm run build` até passar 100%.