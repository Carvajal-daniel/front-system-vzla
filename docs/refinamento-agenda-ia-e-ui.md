# Especificação de Refinamento: Regras de Agenda, Clube VIP, IA Conversacional, Exclusão de Cliente e UI

## 0. Diretrizes Gerais
- Aplicar as alterações nos repositórios **`backend-saaS`** (Arquitetura Hexagonal) e **`Fronted`** (Next.js App Router, Tailwind CSS, Light & Dark Mode).
- Validar o backend com `npx tsc --noEmit` e `npx vitest run`, e o frontend com `npx tsc --noEmit`, `npm run check:encoding` e `npm run build`.

---

## 1. Backend (`backend-saaS`)

### 1.1 Cancelamento na IA com Política de Sinal e Estorno
- **Regra (`deterministic-receptionist.service.ts`, `ai-booking-tool-definitions.ts`, `drizzle-ai-booking-context.provider.ts`):**
  - Antes de concluir ou responder sobre um cancelamento solicitado pelo cliente no WhatsApp, o backend deve verificar:
    1. Se a empresa exige sinal nas regras de agendamento;
    2. Se o agendamento possui sinal efetivamente pago (`depositPaidCents > 0` ou cobrança `PAID`);
    3. A regra/prazo de antecedência mínima para cancelamento com reembolso configurada na empresa.
  - **Dentro do prazo / elegível a estorno:** acionar o estorno do sinal no gateway (`refundCharge`) e informar claramente ao cliente que o agendamento foi cancelado e que **o valor pago do sinal será estornado**.
  - **Fora do prazo / não elegível a estorno:** avisar explicitamente antes/na confirmação do cancelamento que, por estar fora do prazo da política da barbearia, **o valor pago do sinal não será estornado**.
  - **Sem sinal pago (ou cliente VIP isento):** confirmar o cancelamento normalmente sem mencionar estorno.

### 1.2 Jornada de Trabalho do Profissional na Disponibilidade
- **Regra (`proactive-slots.service.ts`, `availability-calculator.ts`, `get-availability.use-case.ts`):**
  - Tanto a consulta de horários da IA quanto a disponibilidade da agenda devem cruzar rigorosamente o dia da semana solicitado com a **jornada de trabalho cadastrada (`work_schedules`)** do profissional.
  - Se o profissional não tiver expediente ativo naquele dia da semana (folga/ausência), retornar **zero horários** para ele nesse dia e nunca sugeri-lo como opção livre.

### 1.3 Atendimento Concluído para Assinante Clube VIP (`R$ 0,00`)
- **Regra (`complete-appointment.use-case.ts` / `appointments.routes.ts`):**
  - Ao concluir um atendimento (`COMPLETED`) cujo serviço está **coberto pela assinatura ativa do Clube VIP** do cliente:
    - Registrar o valor cobrado/a pagar do serviço como **`0` centavos (`R$ 0,00`)**;
    - Não gerar pendência financeira nem solicitar cobrança do serviço concluído (mantendo apenas a opção avulsa caso o operador venda algum produto extra separadamente).

### 1.4 Blindagem Contra Saldo Pendente Inventado pela IA
- **Regra (`drizzle-ai-booking-context.provider.ts`, `ai-booking-tool-definitions.ts`):**
  - Injetar explicitamente no contexto da IA o saldo devedor real (`openDebtCents`).
  - Se `openDebtCents === 0`, instruir e validar na saída que a IA **jamais mencione saldo pendente, débito em aberto ou valores atrasados**.

### 1.5 Troca de Método no Clube VIP (Pix → Cartão) com Cancelamento Imediato do Pix
- **Regra (`payments.repository.ts`, `drizzle-ai-booking-context.provider.ts`, `deterministic-receptionist.service.ts`, `ai-booking-tool-definitions.ts`):**
  - Quando o cliente já tiver uma cobrança `PENDING` do Clube VIP via **Pix** e pedir para pagar no **Cartão** (mesmo em `SANDBOX`), o backend deve na mesma operação:
    1. **Cancelar imediatamente** a cobrança Pix pendente (no gateway via `cancelCharge` e no banco como `CANCELLED`);
    2. Gerar a cobrança/assinatura no **Cartão** (via `createSubscriptionLink`, inclusive no `SandboxPaymentAdapter`) e retornar o `checkoutUrl`;
    3. Enviar imediatamente a mensagem `CLUB_CARD` contendo o **link de pagamento do cartão** (nunca encerrar o turno apenas dizendo *"Só um instante!"* sem enviar o link).

### 1.6 Formato Simples de Escolha de Horários na IA
- **Regra (`canonical-templates.service.ts`, `ai-booking-tool-definitions.ts`):**
  - Sempre que a IA listar horários disponíveis, exibir de forma limpa, direta e numerada para resposta rápida com 1 toque, no padrão:
    ```text
    1 - 18:30
    2 - 19:00
    3 - 20:00
    ```
  - Garantir que responder `1`, `2`, `3` ou o horário direto (`18:30`) feche o agendamento sem repetir a lista.

---

## 2. Frontend (`Fronted`)

### 2.1 Modal de Detalhes do Agendamento (`agenda-card.tsx` / `agenda-workspace.tsx`)
- **Botão "Concluir Atendimento":**
  - Deve ficar **visível/habilitado somente após o horário agendado do serviço** (`now >= appointment.startAt`). Antes desse horário, ocultar ou manter desabilitado com aviso claro.
- **Botão "Registrar Pagamento":**
  - Deve ser **secundário/opcional** (voltado apenas para consumo extra de produtos/itens avulsos).
  - **Ocultar completamente** o botão *"Registrar Pagamento"* quando:
    - O agendamento estiver com status **`CANCELLED`** ou **`NO_SHOW`**;
    - O agendamento estiver **`COMPLETED`** e coberto pelo **Clube VIP** (`isClubCovered` / valor `R$ 0,00`).
- **Cliente Clube VIP:**
  - Exibir o valor do serviço coberto pelo Clube como **`R$ 0,00`** (com badge *"Coberto pelo Clube VIP"*).
- **Botão "Enviar WhatsApp" em Agendamento Cancelado ou Não Compareceu:**
  - Se o status for `CANCELLED` (cancelado pelo administrador/cliente) ou `NO_SHOW` (não compareceu), a mensagem pré-preenchida para o WhatsApp **não** deve falar de compromisso confirmado, e sim informar que **o agendamento foi cancelado** (ou registrar a ausência) e colocar a barbearia à disposição para remarcar.

### 2.2 Horários Cancelados na Grade da Agenda & Jornada do Profissional
- **Slot Cancelado Não Bloqueia Novo Agendamento (`agenda-calendar.tsx` / `agenda-workspace.tsx`):**
  - Um agendamento `CANCELLED` **não** deve bloquear a célula de horário do profissional nem impedir o clique para agendar um novo cliente naquele horário.
  - Clicar no horário livre deve abrir normalmente o modal de **Novo Agendamento**; o agendamento cancelado deve aparecer apenas como um indicador/etiqueta discreta de histórico (clicável apenas no próprio badge se o usuário quiser inspecionar o motivo), deixando a área do horário livre para clicar e agendar.
- **Profissional Ausente / Folga no Dia:**
  - Cruzar a grade diária/semanal com a jornada de trabalho (`workSchedules`) de cada profissional.
  - Quando o profissional não trabalhar naquele dia da semana, exibir a coluna/faixa como **Ausente / Folga** e bloquear a criação de horários livres (`+ 18:30`) naquele dia.

### 2.3 Aviso de Perda de Assinatura ao Excluir Cliente (`Base de Clientes`)
- **Arquivo (`app/(owner)/owner/clients/page.tsx`):**
  - Ao clicar em excluir um cliente, verificar se ele possui assinatura do Clube VIP (ativa ou pendente).
  - Se possuir assinatura, exibir um aviso destacado dentro do `ConfirmDialog` informando que **o cliente possui assinatura do Clube VIP e ela será cancelada/perdida permanentemente** junto com a exclusão.

### 2.4 Menu Lateral: "Assistente" e "WhatsApp" Lado a Lado
- **Arquivo (`app/(owner)/_components/owner-shell.tsx`):**
  - Posicionar os quadros/atalhos de **Assistente** e **WhatsApp** em **grid de 2 colunas lado a lado** (`grid-cols-2 gap-2`) na barra lateral, em vez de empilhados um abaixo do outro.

### 2.5 Preservar Ícone Original (`favicon.ico` e `fa.png`) Ajustando Apenas a Proporção
- **Arquivos (`public/favicon.ico`, `app/favicon.ico`, `public/fa.png`, `app/layout.tsx`):**
  - **Não substituir o desenho/arte do ícone original do usuário.** Restaurar/manter exatamente a arte original do `favicon.ico`, salvar uma cópia também como `public/fa.png`, e ajustar apenas a proporção/largura (enquadramento quadrado sem distorção horizontal) para que apareça nítido na aba do navegador.

### 2.6 Bordas do Sistema Um Pouco Menos Arredondadas
- **Arquivos (`app/globals.css` e componentes de UI):**
  - Reduzir suavemente o raio de borda global e dos componentes (`cards`, `modais`, `inputs`, `botões`, `badges` e itens da `sidebar`):
    - Onde se usa `rounded-3xl` / `rounded-2xl` em modais e cards principais → ajustar para `rounded-xl` / `rounded-lg`;
    - Onde se usa `rounded-xl` em cards internos e inputs → ajustar para `rounded-lg` / `rounded-md`;
    - Onde se usa `rounded-full` em botões de ação, filtros e quadros da sidebar → ajustar para `rounded-lg` / `rounded-md` (mantendo `rounded-full` apenas em avatares circulares e pontos indicadores de status).