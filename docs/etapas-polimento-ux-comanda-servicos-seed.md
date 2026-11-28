# Plano de Polimento UX, Correções de Comanda/Pix, Serviços com IA, Notificações por Slug e Seed `correo@gmail.com`

> **Objetivo:** Refinar a experiência visual e operacional antes do piloto comercial, corrigindo bugs críticos no fluxo de pagamento/Pix da comanda, modernizando o modal de pagamento e impressão de recibo, aprimorando o calendário, sidebar, catálogo de serviços com IA, filtros de notificações por slug e gerando uma base limpa e realista para a conta `correo@gmail.com`.

---

## Etapa 1: Sidebar Compacta & Menu Agenda Fechado por Padrão

### Objetivo
Deixar a navegação lateral mais leve, proporcional e sem ocupar espaço vertical desnecessário ao abrir o sistema.

### Especificação de UI (`Fronted`)
1. **Menu `Agenda` Recolhido por Padrão:**
   - Alterar o estado inicial do grupo `Agenda` (`Calendário`, `Bloqueios`, `Listagem`, `Restaurar`) na sidebar do proprietário para **`false` (fechado por padrão)**, seguindo o mesmo comportamento dos demais grupos (`Clientes`, `Financeiro`, `Serviços`, `Produtos e Estoque`, `Equipe`).
   - Expandir apenas quando o usuário clicar no item ou se o usuário abrir manualmente na sessão.
2. **Escala Visual da Sidebar (Ícones e Tipografia Menores):**
   - Reduzir levemente os ícones dos itens principais e submenus (ex.: de `20px`/`h-5 w-5` para **`16px`/`h-4 w-4`**).
   - Ajustar o tamanho da fonte dos títulos dos menus principais para **`13px` (`text-[13px] font-medium`)**, submenus para **`12.5px` (`text-[12.5px]`)** e rótulos de seção (`ATENDIMENTO`, `GESTÃO`, `ANÁLISE`, `SISTEMA`) para **`10px` (`text-[10px] tracking-wider`)**, reduzindo o padding vertical dos botões (`py-2` → `py-1.5`) para um visual mais refinado.

---

## Etapa 2: Alertas de Ação Pendente no Calendário (Agenda)

### Objetivo
Garantir que o dono ou recepcionista visualize imediatamente na própria tela do calendário quais atendimentos precisam de interação (concluir serviço já iniciado/encerrado ou cobrar comanda em aberto).

### Especificação Funcional e Visual (`Fronted`)
1. **Barra de Alerta Contextual no Topo da Agenda:**
   - Exibir um banner compacto e acionável acima da grade (ou integrado ao cabeçalho do dia) sempre que houver pendências no dia selecionado:
     - **Aguardando conclusão:** *"⏰ X atendimento(s) já encerraram o horário e aguardam conclusão"* com botão rápido **"Revisar"** (filtra ou destaca os cards pendentes).
     - **Aguardando fechamento / saldo em aberto:** *"💰 X atendimento(s) concluído(s) com pagamento pendente"* com filtro rápido.
2. **Badges Pulsantes nos Cards da Grade:**
   - Nos cards do calendário cujo horário já passou (`now >= startsAt`) e ainda estão como `CONFIRMED`, exibir badge sutil de atenção (**"Concluir agora"**) para lembrar o operador de finalizar o atendimento.
   - Nos cards em status `Aguardando fechamento` ou com saldo pendente, destacar ícone/chip de cobrança rápida para abrir direto o modal de pagamento.

---

## Etapa 3: Redesign do Modal de Pagamento, Auto-Seleção Pix & Recibo Profissional

### Objetivo
Tornar o fluxo de cobrança moderno e intuitivo, corrigir a seleção automática de Pix ao gerar QR Code e corrigir o contraste do recibo na impressão.

### Especificação Técnica (`Fronted`)
1. **Auto-Seleção do Método `Pix` ao Clicar em "Gerar QR Code Pix":**
   - No modal **Registrar pagamento**, ao clicar no botão **"Gerar QR Code Pix"**, atualizar imediatamente o estado `paymentMethod` para **`PIX`** (em vez de manter `"Dinheiro"` selecionado) antes/durante a geração do QR Code.
2. **Redesign Moderno do Modal de Pagamento:**
   - Reestruturar o layout em hierarquia visual clara:
     - **Topo:** Resumo compacto do cliente, serviço/profissional e cards de métricas (`Valor Total`, `Já Pago`, `Saldo Restante` em destaque).
     - **Seleção de Forma de Pagamento em Pills/Cards visuais** (`Pix`, `Dinheiro`, `Cartão de Crédito`, `Cartão de Débito`) com ícones, substituindo o `<select>` nativo simples, mantendo valor editável, botão `"Usar saldo restante"` e opção `"Dividir pagamento"`.
     - **Rodapé:** Histórico colapsável/limpo de pagamentos e estornos.
3. **Recibo Profissional com CSS de Impressão (`@media print`) Corrigido:**
   - **Corrigir bug visual da impressão:** atualmente o recibo herda classes do tema escuro (`bg-zinc-900`, textos claros) que ficam ilegíveis ao imprimir em folha branca.
   - Criar template dedicado de recibo (`ReceiptPrintable`) com estilo de **comprovante profissional de alto contraste** (fundo branco `#FFFFFF`, texto escuro `#111827`, bordas finas `#E5E7EB`, cabeçalho com nome/telefone/endereço da barbearia, número do recibo `#REC-...`, data/hora, cliente, tabela limpa de serviços/produtos com profissional executor, subtotal, descontos/fidelidade, total pago, formas de pagamento e mensagem de agradecimento).
   - Garantir que no `@media print` apenas a área do recibo seja impressa, sem cortar margens e sem cabeçalhos/rodapés poluídos.

---

## Etapa 4: Correção Crítica do Pix na Comanda & Vendedor Padrão nos Produtos

### Objetivo
Eliminar o erro que expulsa o usuário da comanda ao gerar Pix e preencher automaticamente o profissional correto ao adicionar produtos.

### 4.1 Correção do Bug "O cliente não corresponde ao agendamento da comanda" + Preservação de Estado
1. **Backend (`backend-saaS` — rota de geração de Pix da comanda):**
   - Localizar a validação que lança `"O cliente não corresponde ao agendamento da comanda"` ao gerar cobrança Pix de uma comanda vinculada a agendamento.
   - **Regra correta:** Permitir gerar Pix normalmente mesmo que o operador tenha atualizado dados do cliente (telefone, CPF, nome) ou vinculado um cadastro de cliente na comanda; validar apenas se a comanda pertence ao `companyId` autenticado e possui `saldoRestante > 0`. Se não houver cliente vinculado e o gateway exigir pagador, usar os dados preenchidos na própria comanda (nome/telefone/CPF) ou fallback seguro da empresa.
2. **Frontend (`Fronted` — tela de Comanda):**
   - **Nunca redirecionar para `/owner/orders` (lista de comandas) em caso de erro de API/Pix.**
   - Manter o modal de Pix aberto exibindo a mensagem de erro tratada com botão **"Tentar novamente"** ou **"Fechar"**, preservando 100% dos itens, descontos, cliente e pagamentos já lançados na comanda.

### 4.2 Profissional Padrão ao Adicionar Produto na Comanda
1. **Regra de Preenchimento Automático (`Fronted`):**
   - Ao clicar em **`+ Produto (Estoque)`** dentro da comanda:
     - Verificar qual profissional está vinculado ao **serviço da comanda** (ou ao agendamento de origem).
     - Definir esse profissional **como valor padrão (`defaultValue`)** no seletor de vendedor/profissional do novo item de produto (em vez de pegar o primeiro profissional da lista alfabética).
     - Manter o `<select>` totalmente habilitado para que o administrador possa alterar manualmente caso outro barbeiro tenha realizado a venda do produto.

---

## Etapa 5: Redesign da Tela de Serviços + Geração de Descrição com IA

### Objetivo
Modernizar o catálogo de serviços com suporte claro a imagens e adicionar um gerador rápido de descrição via IA diretamente no modal de criação/edição.

### 5.1 Backend: Endpoint Rápido de Descrição com IA (`backend-saaS`)
- Criar endpoint `POST /v1/services/ai-description` (protegido por auth `OWNER`/`COLLABORATOR`, validado com Zod):
  - **Input:** `{ title: string, durationMinutes?: number, price?: number, category?: string }`.
  - **Execução:** Chama o serviço de IA configurado (Gemini Flash / modelo de baixo custo) com prompt especializado em barbearias/salões para gerar uma descrição curta, persuasiva e comercial (máx. 180–220 caracteres) destacando benefícios e experiência do cliente.
  - **Output:** `{ description: string }`.

### 5.2 Frontend: Novo Layout de Serviços + Modal Atualizado (`Fronted`)
1. **Cards de Serviços Modernos:**
   - Exibir **thumbnail/imagem do serviço** (ou placeholder elegante com ícone de tesoura/navalha quando sem foto), título, descrição curta em 2 linhas, badges de **duração** e **preço** em destaque, status (`Ativo`/`Inativo`) e botões de ação compactos (`Editar`, `Comissões`, toggle ativar/desativar, excluir).
2. **Modal Novo / Editar Serviço:**
   - Corrigir o rótulo de upload de *"Foto de perfil"* para **"Imagem do serviço"**.
   - Adicionar botão **"✨ Gerar com IA"** ao lado do campo **Descrição** (habilitado assim que o título tiver 3+ caracteres), com estado de loading e possibilidade de clicar novamente para gerar outra variação.

---

## Etapa 6: Notificações Organizadas Estritamente por Slug / Módulo

### Objetivo
Impedir que itens de um módulo apareçam dentro da aba de outro módulo no sino de notificações.

### Especificação Técnica (`Fronted` & `backend-saaS`)
1. **Filtragem Estrita por Slug:**
   - Mapear cada aba do componente `NotificationsBell` ao seu slug exato:
     - `todas` → exibe todas as notificações agrupadas claramente por seção/slug (`Agenda`, `Financeiro`, `Fidelidade & Clientes`, `Insights IA`).
     - `agenda` → exibe **exclusivamente** notificações com `category === 'AGENDA'` (ex.: agendamentos aguardando confirmação, atendimentos encerrados aguardando conclusão, agendamentos esquecidos). **Nunca** exibir itens financeiros aqui.
     - `financeiro` → exibe **exclusivamente** notificações com `category === 'FINANCE'` (ex.: comandas aguardando fechamento, saldos em aberto). **Remover** a seção *"Atendimentos encerrados aguardando conclusão"* de dentro da aba `Financeiro`.
     - `fidelidade-clientes` → exibe **exclusivamente** `category === 'LOYALTY_CLIENTS'` (metas de fidelidade atingidas, avaliações recebidas).
     - `insights-ia` → exibe **exclusivamente** `category === 'AI_INSIGHTS'`.
2. **Contadores Sincronizados:**
   - Garantir que o badge numérico de cada aba reflita exatamente a contagem de itens daquela categoria.

---

## Etapa 7: Novo Seed Limpo e Completo com Imagens para `correo@gmail.com`

### Objetivo
Criar um script de seed idempotente e seguro direcionado exclusivamente à conta **`correo@gmail.com`**, limpando dados de teste poluídos e populando uma barbearia modelo completa com imagens reais para demonstrações e relatórios.

### Especificação Técnica (`backend-saaS`)
1. **Script dedicado (`src/shared/database/seeds/seed-correo-demo.ts` + comando `npm run seed:correo` no `package.json`):**
   - Localizar o usuário `correo@gmail.com` e sua empresa (`companyId`). Abortar com erro claro se o usuário não existir, **sem afetar outras empresas do banco**.
2. **Limpeza Segura (Escopo `companyId` de `correo@gmail.com`):**
   - Remover registros antigos/teste dessa empresa na ordem correta de FKs: `loyalty_ledger`, `loyalty_rewards`, `loyalty_balances`, `order_items`, `order_payments`, `orders`, `appointments`, `whatsapp_messages`, `whatsapp_conversations`, `notifications`, `ai_proactive_insights`, `service_packages`, `services`, `products` e `clients` (preservando o usuário dono `correo@gmail.com`, configurações da empresa e profissionais ativos, ou atualizando fotos dos profissionais).
3. **População Rica com Imagens Reais (URLs públicas estáveis / Unsplash otimizadas):**
   - **Serviços (8 serviços com imagens reais):** *Corte Masculino Degradê*, *Barba Terapia com Ozônio*, *Combo Corte + Barba*, *Hidratação Capilar Profunda*, *Pigmentação de Barba*, *Sobrancelha na Navalha*, *Corte Infantil* e *Platinado / Luzes* — todos com descrições profissionais, preços, durações e comissões vinculadas aos profissionais.
   - **Pacotes / Combos (3 pacotes com imagens):** *Pacote Mensal Corte + Barba (4x)*, *Combo Dia do Noivo / VIP* e *Combo Pai & Filho*.
   - **Produtos de Estoque (6 produtos com imagens e estoque real):** *Pomada Modeladora Matte 120g*, *Óleo para Barba Cedro 30ml*, *Balm Pós-Barba Refrescante 100ml*, *Shampoo Anticaspa Mentolado 250ml*, *Cera Efeito Teia 100g* e *Minoxidil Tônico Capilar*.
   - **Clientes (25 clientes brasileiros realistas):** nomes completos, telefones válidos no formato E.164 (`+55859...`), origens variadas (`instagram_ads`, `facebook_ads`, `tiktok_ads`, `instagram_bio`, `organic`), saldos de fidelidade variados e histórico consistente.
   - **Histórico de Agendamentos, Comandas Pagas e Relatórios (últimos 45 dias + hoje + próximos 7 dias):**
     - ~60 atendimentos concluídos e pagos (distribuídos entre Pix, Cartão de Crédito, Débito e Dinheiro) para popular gráficos de faturamento, comissões, ranking de serviços e funil de marketing.
     - Agendamentos de **hoje** (alguns concluídos, 1 aguardando conclusão, 1 aguardando fechamento/pagamento e 3 futuros confirmados) para validar visualmente todos os alertas da Agenda e Comanda.

---

## Checklist de Execução para o Agente

- [x] **Etapa 1:** Fechar submenu `Agenda` por padrão na sidebar e reduzir tamanho de ícones (`16px`) e títulos (`13px`).
- [x] **Etapa 2:** Adicionar alertas visuais e badges de pendência no calendário (atendimentos aguardando conclusão e aguardando pagamento).
- [x] **Etapa 3:** Modernizar modal de pagamento, selecionar `Pix` automaticamente ao clicar em *"Gerar QR Code Pix"* e corrigir contraste/layout `@media print` do recibo.
- [x] **Etapa 4:** Corrigir erro *"O cliente não corresponde ao agendamento da comanda"* no Pix sem expulsar o usuário da aba, e preencher o profissional do serviço como vendedor padrão ao adicionar produto.
- [x] **Etapa 5:** Redesenhar cards e modal de Serviços (corrigir label *"Imagem do serviço"*) e implementar botão **"✨ Gerar com IA"** (`POST /v1/services/ai-description`).
- [x] **Etapa 6:** Filtrar notificações estritamente por slug/categoria em cada aba (`Agenda`, `Financeiro`, `Fidelidade & Clientes`, `Insights IA`) sem misturar seções.
- [x] **Etapa 7:** Criar e executar `npm run seed:correo` limpando dados antigos de `correo@gmail.com` e populando serviços, pacotes, produtos, clientes, agendamentos e relatórios completos com imagens.