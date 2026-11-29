# Guia de Execução e Prompts — Sistema SaaS (Barbearia & Salão)

Este guia organiza todas as etapas pendentes em sequência lógica para evitar bloqueios de permissão entre pastas e garantir que o **Backend (`backend-saaS`)** e o **Frontend (`Fronted` — Next.js)** fiquem 100% sincronizados.

---

## Etapa 0 — Preparação Rápida (Evitar bloqueio de pasta)

* **Recomendação:** Abra o Antigravity diretamente na pasta raiz **`D:\sistema-1`** para que ele tenha permissão de leitura/escrita tanto em `backend-saaS` quanto em `Fronted` na mesma sessão.
* Caso prefira manter duas janelas separadas, execute primeiro a **Etapa 1** na janela do `backend-saaS` e, logo em seguida, a **Etapa 2** na janela do `Fronted`.

---

## Etapa 1 — Backend (`backend-saaS`): Regras de Negócio, IA e Relatórios

### O que será feito nesta etapa:
1. **Substituição automática de agendamento:** Ao criar um novo agendamento para um cliente que já possui horário futuro ativo (exceto dependentes distintos no plano *Pai & Filho*), cancelar automaticamente o agendamento anterior e informar a substituição na resposta da Recepcionista IA.
2. **Suporte completo a Venezuela (`VE` / `+58`):** Registrar explicitamente `PATCH /companies/me` aceitando `country: "VE"` (moeda padrão `USD` e fuso `America/Caracas` quando não enviada região explícita) e validar telefones `+58`.
3. **Sinal em valor fixo (`fixedAmountCents`) ou porcentagem:** Persistir `fixedAmountCents` nas configurações de pagamento online e aplicar no cálculo de cobrança Pix/Sandbox do Portal Público.
4. **Endpoint universal de "Gerar com IA" para descrições:** Permitir gerar descrições comerciais curtas a partir do título/nome para Serviços, Produtos, Pacotes, Planos do Clube e Promoções usando `GEMINI_MODEL`.
5. **Extrato detalhado + Novos Relatórios Estratégicos:**
   * Enriquecer `GET /finance/cash-movements` com os detalhes completos de cada lançamento para o modal do Controle Financeiro.
   * Criar `GET /analytics/revenue-breakdown` (entradas por Pix, Cartão, Transferência, Dinheiro e por origem: IA WhatsApp, Portal/Manual, Assinaturas, Pacotes, Produtos).
   * Criar `GET /analytics/expenses-breakdown` e `POST /analytics/expenses-ai-insights` (ranking de maiores saídas, maior gasto individual e 3 recomendações práticas geradas pela IA).

### Prompt para copiar e colar (Etapa 1 — Backend):

```text
Implemente todas as entregas pendentes no `backend-saaS` seguindo a Arquitetura Hexagonal e os schemas Zod/OpenAPI:

1. CANCELAMENTO AUTOMÁTICO DO AGENDAMENTO ANTERIOR DO MESMO CLIENTE:
- Em `CreateAppointmentUseCase`, `DrizzleAppointmentsRepository` e na Recepcionista IA (`drizzle-ai-booking-context.provider.ts` / `ai-booking-tool-definitions.ts`), quando um cliente já possuir um agendamento futuro ativo (`PENDING` ou `CONFIRMED`) e não for caso de dependente distinto no plano Pai & Filho (`allowMultipleBookingsPerDay` com `dependentName`), cancele automaticamente o agendamento anterior dentro da transação e crie o novo normalmente (eliminando o erro 409 "Já existe um agendamento futuro. Ofereça somente a remarcação atômica desse agendamento.").
- Retorne `replacedAppointment` e instrua a Recepcionista IA a informar explicitamente ao cliente sempre que um agendamento anterior foi cancelado e substituído pelo novo.

2. SUPORTE A VENEZUELA (`VE` / `+58`):
- Garanta que `PATCH /companies/me` esteja registrado antes de `/companies/:companyId` e aceite `country: "VE" | "BR"`, configurando automaticamente `America/Caracas` e moneda `USD` quando `region` não for enviada explicitamente.
- Valide e cubra com testes números de telefone da Venezuela (`+58`) nos validadores compartilhados.

3. SINAL COM VALOR FIXO EM CENTAVOS (`fixedAmountCents`) OU PORCENTAGEM:
- Adicione `fixedAmountCents` (`number().int().min(0).nullable().optional()`) ao schema de `onlinePayment` em `company-settings-schema.ts`.
- Atualize `DepositPolicyService`, `DepositPolicyLookup` e `PublicPortalService` para priorizar `fixedAmountCents` quando `> 0` (limitado ao valor total dos serviços) e usar `depositPercentage` caso contrário.

4. ENDPOINT DE GERAÇÃO DE DESCRIÇÃO COM IA POR TÍTULO:
- Garanta um endpoint de geração de descrição por IA que aceite `title` e `context` (`service`, `product`, `package`, `club_plan`, `promotion`) e utilize `GEMINI_MODEL` para gerar uma descrição comercial curta e atrativa em português.

5. EXTRATO DETALHADO E NOVOS RELATÓRIOS ESTRATÉGICOS:
- Enriqueça cada item retornado por `GET /finance/cash-movements` com `orderId`, `orderCode`, `appointmentId`, `clientName`, `clientPhone`, `items`, `collaboratorName`, `commissionCents`, `grossCents`, `discountCents`, `netCents` e `paymentMethods` (em lote, sem N+1).
- Crie `GET /analytics/revenue-breakdown` (período `from..to`) retornando totais e percentuais por meio de pagamento (`PIX`, `CREDIT_CARD`, `DEBIT_CARD`, `CASH`, `TRANSFER`) e por origem (`AI_WHATSAPP`, `PORTAL_OR_MANUAL`, `SUBSCRIPTIONS`, `PACKAGES`, `PRODUCTS`).
- Crie `GET /analytics/expenses-breakdown` (período `from..to`) retornando o ranking de categorias com maior saída, o maior gasto individual do período e variação frente ao período anterior, além de `POST /analytics/expenses-ai-insights` que envia esse resumo ao Gemini (`GEMINI_MODEL`) e retorna 3 sugestões práticas de redução de custos e otimização financeira.

Ao finalizar, valide com `npx tsc --noEmit` e `npx vitest run`.
```

---

## Etapa 2 — Frontend (`Fronted` — Next.js): Visual, UX, Menus, Cores e Relatórios

### O que será feito nesta etapa:
1. **Remoção de bordas duplas/grossas:** Padronizar o foco de todos os inputs, buscas e selects para uma borda fina e limpa.
2. **"Gerar com IA" universal:** Adicionar o botão `Gerar com IA` em todos os formulários que possuem descrição (Produtos/Insumos, Pacotes, Planos do Clube, Promoções, etc.).
3. **Disponibilidade imediata no modal de Agendamento:** Mostrar logo abaixo da escolha do profissional se existem horários livres na data selecionada antes de avançar para o próximo passo.
4. **Correção do Estoque:** Corrigir o corte e a sobreposição dos menus `Movimentar` e `...`, e dar cores semânticas + pulso de alerta nos cards quando houver estoque crítico.
5. **Menu lateral (`Configurações > Pacotes` e `Inteligência`):** Manter `Configurações` aberto ao navegar para `Pacotes` e trocar o ícone de `Inteligência` para um cérebro de IA (`BrainCircuit`).
6. **Cores suaves nos cards do sistema (sem mexer em Financeiro e Relatórios):** Eliminar o excesso de branco aplicando tonalidades suaves nos cards de Agenda, Clientes, Serviços, Estoque, Equipe, Inteligência e Configurações.
7. **Relatórios de Entradas por Canal/Meio + Saídas & Custos IA:** Exibir os novos gráficos/cards de receitas e o submenu de análise de despesas com sugestões da IA.

### Prompt para copiar e colar (Etapa 2 — Frontend):

```text
Implemente os seguintes ajustes de UI/UX e funcionalidades no `Fronted` (Next.js App Router + Tailwind + Lucide):

1. REMOVER BORDAS DUPLAS / GROSSAS DE FOCO EM TODO O SISTEMA:
- Audite os inputs, campos de busca e selects (incluindo busca de serviços, modal Novo Serviço, modal Novo Agendamento e formulários gerais) que estão exibindo borda dupla vermelha/grossa (`ring-2` + `border-2` somados) e padronize para uma borda de foco fina e limpa (`focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/35 focus-visible:border-primary`).

2. BOTÃO "GERAR COM IA" EM TODOS OS CAMPOS DE DESCRIÇÃO:
- Adicione o botão `"Gerar com IA"` (seguindo o padrão visual do modal *Novo serviço*) em TODOS os formulários do sistema que possuam campo de descrição (Produtos/Insumos, Pacotes de Sessões, Planos do Clube de Assinaturas, Promoções, etc.), preenchendo a descrição automaticamente com base no título/nome digitado.

3. DISPONIBILIDADE IMEDIATA AO SELECIONAR PROFISSIONAL NO AGENDAMENTO (`agenda-editor.tsx`):
- No Passo 1 ("Serviço") do modal **Novo Agendamento**, logo abaixo dos botões de seleção do **Profissional**, exiba imediatamente um indicador informando se o profissional possui horários disponíveis na data atual selecionada (ex: `✅ X horários livres hoje` ou `⚠️ Sem horários livres nesta data — escolha outro profissional ou data`) antes mesmo de clicar em *Continuar*.
- Garanta que o botão *Salvar* no Passo 3 funcione normalmente quando houver aviso de substituição de agendamento anterior.

4. CORRIGIR MENUS CORTADOS E DAR CORES/ALERTA CRÍTICO NO ESTOQUE:
- No cabeçalho da página de **Estoque**, remova `overflow-hidden` do container superior e ajuste `z-index` e posicionamento (`right-0`) dos menus dropdown `"Movimentar"` e `"..."` para que não fiquem sobrepostos nem cortados pelo card.
- Aplique cores semânticas nos 4 cards superiores do Estoque e faça o card **`Estoque baixo ou crítico`** iluminar/pulsar em vermelho/âmbar (`animate-pulse` + borda e fundo destacados) sempre que houver itens críticos (`> 0`).

5. MANTER MENU `CONFIGURAÇÕES` EXPANDIDO EM `PACOTES` + NOVO ÍCONE EM `INTELIGÊNCIA` (`owner-shell.tsx`):
- Corrija o estado de expansão da barra lateral para que clicar em `Configurações > Pacotes` mantenha o grupo `Configurações` aberto e marcado como ativo (em vez de fechar Configurações e abrir Serviços).
- Troque o ícone de balão de conversa do item **Inteligência** na barra lateral por um ícone de cérebro com IA (`BrainCircuit` ou `Brain` do `lucide-react`).

6. CORES SUAVES NOS CARDS DO SISTEMA (EXCETO FINANCEIRO E RELATÓRIOS):
- Aplique paletas de cores suaves e modernas (fundos levemente tonalizados, bordas semânticas e badges de ícones coloridos) nos cards das páginas de **Agenda, Clientes, Serviços, Estoque, Equipe, Inteligência e Configurações** para eliminar o visual todo branco.
- **Importante:** Não altere o visual dos cards dos módulos **Financeiro** e **Relatórios**.

7. NOVOS RELATÓRIOS ESTRATÉGICOS NO MENU `RELATÓRIOS`:
- **Entradas por Meio de Pagamento e Origem (no `Painel Financeiro`):** Exiba cards e barras de participação mostrando quanto entrou por **Pix, Cartão de Crédito, Cartão de Débito, Transferência e Dinheiro**, além do detalhamento por origem (**Agendamentos via IA**, **Portal/Manual**, **Clube de Assinaturas**, **Pacotes** e **Venda de Produtos**).
- **Novo submenu `Saídas & Custos IA` dentro de `Relatórios`:**
  - Exiba o ranking de categorias com maior saída, um card de destaque com o **Maior Gasto do Período** e o comparativo percentual com o período anterior.
  - Adicione o card **Sugestões da IA Financeira** (conectado a `POST /analytics/expenses-ai-insights`) com botão para gerar/atualizar as recomendações práticas diretamente na tela.

Valide tudo com `npx tsc --noEmit` e `npm run check:encoding`.
```

---

## Etapa 3 — Checklist de Validação Final (Teste ao Vivo)

Após o Antigravity finalizar as duas etapas e você reiniciar o backend/recarregar o navegador (`F5`):

- [ ] **Agendamento:** Selecionar profissional mostra se há horários livres imediatamente; criar novo agendamento para cliente que já tem horário cancela o anterior automaticamente e avisa.
- [ ] **Inputs:** Nenhuma borda dupla grossa ao clicar em campos de busca ou formulários.
- [ ] **Gerar com IA:** Botão presente e gerando texto nos modais de Serviços, Produtos, Pacotes e Planos do Clube.
- [ ] **Estoque:** Dropdowns `Movimentar` e `...` abrem limpos sem cortar; card crítico pulsa quando há item abaixo do mínimo.
- [ ] **Menu Lateral:** `Configurações > Pacotes` mantém `Configurações` aberto; `Inteligência` exibe ícone de cérebro IA.
- [ ] **Relatórios:** `Painel Financeiro` detalha entradas por Pix/Cartão/IA/Assinaturas/Pacotes/Produtos; `Saídas & Custos IA` mostra maior gasto e sugestões da IA.