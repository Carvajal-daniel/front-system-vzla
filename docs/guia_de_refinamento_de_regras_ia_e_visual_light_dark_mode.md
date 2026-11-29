# Guia de Refinamento — Regras de Negócio, Recepcionista IA, Relatórios e Identidade Visual (Light & Dark Mode)

Este documento consolida todos os ajustes identificados nos últimos testes ao vivo no **Backend (`backend-saaS`)** e no **Frontend (`Fronted` — Next.js)**.

## Etapa 1 — Backend (`backend-saaS`): Regras VIP, Recepcionista IA, Regras de Agendamento e Saídas/Custos

### 1.1. Regra de Agendamento para Assinantes Clube VIP em Dias/Serviços Não Cobertos

* **Problema atual:** Quando um cliente VIP tenta agendar em um dia da semana ou serviço não coberto pelo plano (ex.: domingo), o backend bloqueia a reserva com erro `"O benefício não vale nesse dia. Ofereça agendamento avulso pelo preço cheio ou upgrade de plano."`
* **Nova regra obrigatória:**
  * **Nunca bloquear o agendamento:** Se o plano VIP não cobrir o dia ou o serviço escolhido, o agendamento **deve seguir normalmente** como atendimento avulso cobrado pelo valor integral do serviço (`coverageStatus: "OUT_OF_PLAN_COVERAGE"`), sem exigir pagamento antecipado de **sinal** (`depositAmountCents = 0`, pois o cliente continua sendo assinante ativo do Clube VIP).
  * **Na Recepcionista IA (`drizzle-ai-booking-context.provider.ts` e `ai-booking-tool-definitions.ts`):** Ao agendar em dia/serviço fora da cobertura do plano VIP, concluir o agendamento normalmente e instruir a IA a avisar o cliente no WhatsApp de forma clara e cordial: *"Seu agendamento foi confirmado! Como o seu plano VIP não cobre este dia/serviço, o atendimento será realizado no valor avulso (R\$ XX,XX), mantendo sua isenção de sinal."*

### 1.2. Corrigir Escalada Indevida de Clientes VIP na Recepcionista IA

* **Problema atual:** Quando um cliente VIP envia um simples `"Oi"` no WhatsApp, a Recepcionista IA responde automaticamente: *"Como você é assinante do nosso Clube VIP, passei sua solicitação para a nossa equipe humana..."*, encerrando o autoatendimento.
* **Correção obrigatória:**
  * Remover qualquer regra/gatilho no orquestrador ou prompt (`whatsapp-ai-turn-orchestrator.ts`, `ai-booking-tool-definitions.ts`, `process-inbound-whatsapp-message.use-case.ts`) que transfira assinantes VIP automaticamente para atendimento humano.
  * Clientes VIP devem ser atendidos normalmente pela Recepcionista IA (saudação, consulta de horários, agendamento, remarcação, cancelamento, consulta de saldo/benefícios), transferindo para humano **somente** quando o cliente pedir explicitamente falar com um atendente/gerente ou em reclamações críticas.

### 1.3. Garantir Persistência Completa das Regras de Agendamento Online

* **Correção obrigatória:**
  * Garantir que o schema e o endpoint `PATCH /companies/me/settings` aceitem e persistam todos os campos da aba **Agendamento online > Regras** (`slotIntervalMinutes`, `maxAdvanceDays`, `minAdvanceMinutes`, `allowClientCancel`, `cancelDeadlineHours`, `allowClientConfirm`, `allowClientReschedule`, `maxActiveBookingsPerClient` e `autoCancelPreviousBooking`), devolvendo os valores atualizados no `GET`.

### 1.4. Corrigir Módulo `Saídas & Custos IA` (`GET /analytics/expenses-breakdown` e `POST /analytics/expenses-ai-insights`)

* **Problema atual:** A tela `Relatórios > Saídas & Custos IA` retorna `R$ 0,00` e `"Nenhuma despesa registrada neste período"`, mesmo havendo despesas/saídas lançadas no sistema.
* **Correção obrigatória:**
  * Auditar `financial-breakdowns.repository.ts` e verificar quais tabelas e status reais armazenam as despesas/saídas (ex.: `outflows` / `expenses` com status `PAID` e `PENDING` no período `from..to`, compras de estoque `STOCK_IN` com custo unitário e comissões liquidadas), corrigindo filtros de data/timezone ou nomes de colunas que estejam zerando o resultado.
  * Garantir que `POST /analytics/expenses-ai-insights` gere 3 recomendações práticas e contextualizadas via `GEMINI_MODEL` (e fallback inteligente quando não houver despesas ou chave externa).

## Etapa 2 — Frontend (`Fronted` — Next.js): Regras Online, UX, Modais, Estoque, Inteligência e Cores (Light & Dark)

### 2.1. Corrigir Seleção na Aba `Agendamento online > Regras`

* **Problema atual:** Na tela `Configurações > Agendamento online > Regras`, os seletores (`Intervalo entre horários`, `Dias de antecedência máxima`, `Antecedência mínima para agendar`, `Prazo para cancelar`, `Máximo de agendamentos ativos por cliente`) e toggles (`Novo agendamento cancela o anterior`, etc.) não deixam selecionar/alterar nenhuma opção.
* **Correção obrigatória:**
  * Investigar por que o estado/evento está travado ou sendo sobrescrito (ex.: `useEffect` de hidratação rodando a cada re-render/foco da janela ou `<select>` nativo perdendo estado controlado).
  * Substituir os `<select>` nativos problemáticos por dropdowns customizados controlados (ou corrigir definitivamente o state binding com flag `isDirty` para não sobrescrever alterações do usuário), garantindo que todas as opções possam ser clicadas, alteradas e salvas normalmente tanto no Light Mode quanto no Dark Mode.

### 2.2. Substituir Todos os Alertas Nativos do Navegador (`window.confirm` / `window.alert`)

* **Problema atual:** Ao fechar o modal de Novo Agendamento com dados preenchidos (ou em outras ações de confirmação), o navegador exibe o pop-up nativo `"localhost:3000 diz: Descartar os dados deste agendamento?"`.
* **Correção obrigatória:**
  * Criar/padronizar um componente visual `<ConfirmModal />` integrado ao design system do sistema (com suporte completo a Light e Dark mode) e substituir **todas** as chamadas de `window.confirm` e `window.alert` em todo o `Fronted` (incluindo `agenda-editor.tsx`, exclusões, bloqueios e confirmações).

### 2.3. Permitir Salvar Agendamento VIP Fora de Cobertura no Modal (`agenda-editor.tsx`)

* **Correção obrigatória:**
  * No Passo 3 do modal **Novo Agendamento**, quando o benefício VIP não cobrir a data/serviço escolhido, exibir apenas um aviso informativo amigável (*"ℹ️ Benefício VIP não cobre este dia/serviço — será cobrado o valor avulso no atendimento, sem exigência de sinal."*), mantendo o botão **Salvar** habilitado e permitindo concluir o agendamento normalmente.

### 2.4. Corrigir Sobreposição e Alinhamento dos Menus no `Estoque` (`inventory-panel.tsx`)

* **Problema atual:** No cabeçalho do Estoque, clicar em `Movimentar` e depois em `...` abre ambos os menus sobrepostos, e a seta dentro de `Movimentar` está desalinhada (`v` solto).
* **Correção obrigatória:**
  * Controlar os dropdowns com estado mutuamente exclusivo (ao abrir `Movimentar`, fechar `...`; ao abrir `...`, fechar `Movimentar`; fechar ambos ao clicar fora ou pressionar `Esc`).
  * Substituir o caractere `v` desalinhado por `<ChevronDown className="h-4 w-4 shrink-0" />` alinhado com `inline-flex items-center gap-1.5`.

### 2.5. Dar Vida e Cores à Área de `Inteligência` (Atendimento, Leads, Marketing e Atividade)

* **Leads (`Inteligência > Leads`):**
  * Aplicar cores semânticas vibrantes nos cards e badges conforme a chance de conversão (tanto no modo claro quanto no escuro):
    * **Quente (alta chance de venda):** borda e fundo levemente tonalizados em rosa/âmbar (`border-rose-500/30 bg-rose-500/[0.06] dark:bg-rose-500/10`), badge vibrante e destaque visual de oportunidade.
    * **Morno:** tonalidade âmbar/azul (`border-amber-500/30 bg-amber-500/[0.05] dark:bg-amber-500/10`).
    * **Frio:** tonalidade azul-acinzentada (`border-sky-500/25 bg-sky-500/[0.04] dark:bg-sky-500/10`).
* **Marketing (`Inteligência > Marketing`):**
  * Adicionar ícones próprios e coloridos para cada canal/rede social no **Funil por canal** e no **Gerador de Links (UTM Builder)**: Instagram Ads / Bio do Instagram (ícone Instagram com gradiente/cor rosa-roxo), Facebook Ads (ícone Facebook azul), TikTok Ads (ícone TikTok/vídeo), Google / Maps (ícone MapPin/Search verde-azul), Indicação (ícone Users/Gift esmeralda) e Orgânico / Direto (ícone Globe/MessageCircle).
* **Atendimento & Atividade Automática:**
  * Adicionar badges de ícones coloridos, bordas laterais/sutis por tipo de evento (agendamento convertido em esmeralda, atendimento automático em violeta/índigo, transferido para humano em âmbar, conversas paradas em rosa/laranja) nos modos Light e Dark.

### 2.6. Dar Mais Vida, Cores e Funcionalidades ao Painel de `Comandas`

* **Correção obrigatória:**
  * Revitalizar os cards superiores do módulo **Comandas** com cores semânticas (Light & Dark mode), informações relevantes (quantidade, valor total, ticket médio, saldo em aberto) e **interatividade**: clicar em cada card filtra imediatamente a listagem de comandas abaixo (ex.: Todas, Em Aberto / Fiado, Fechadas / Pagas, Faturamento do Dia).

### 2.7. Paleta Viva de Cores em Todos os Cards do Sistema (Light Mode + Dark Mode)

* **Objetivo:** Eliminar o visual opaco/todo branco do sistema aplicando uma identidade visual moderna e colorida em **todos os cards** das áreas de **Dashboard, Agenda, Clientes, Serviços, Estoque, Equipe, Comandas, Inteligência e Configurações**, garantindo contraste perfeito tanto no **Modo Claro** quanto no **Modo Escuro (`dark:`)** (com superfícies tonalizadas `bg-*-500/[0.06] dark:bg-*-500/[0.12]`, bordas `border-*-500/25 dark:border-*-500/30` e contêineres de ícones coloridos).

## Checklist de Validação

* \[ \] `backend-saaS`: `npx tsc --noEmit` e `npx vitest run` passando sem erros.
* \[ \] `Fronted`: `npx tsc --noEmit` e `npm run check:encoding` passando sem erros.
* \[ \] Teste ao vivo: `Agendamento online > Regras` permite selecionar e salvar todas as opções; VIP agendando em dia não coberto conclui com aviso de cobrança avulsa e sem sinal; VIP enviando `"Oi"` no WhatsApp é atendido pela IA sem escalada indevida; nenhum `window.confirm` nativo aparece; Estoque abre menus sem sobreposição; `Saídas & Custos IA` exibe valores e gera sugestões; todos os cards têm vida e cor no Light e Dark mode.