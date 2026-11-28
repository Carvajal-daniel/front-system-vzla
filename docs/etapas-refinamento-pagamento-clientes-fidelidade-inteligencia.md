# Plano de Refinamento: Fluxo de Pagamento em 2 Etapas, Base de Clientes, Fidelidade Interativa & Inteligência Rica

> **Objetivo:** Refinar a experiência visual e funcional dos módulos de Pagamento/Recibo, Base de Clientes, Programa de Fidelidade e Inteligência, corrigindo filtros/ações pendentes e enriquecendo os dados analíticos e o seed demonstrativo (`correo@gmail.com`).

---

## Etapa 1: Divisão da Tela de Pagamento em 2 Etapas & Botão Pix Contextual

### Problema Atual (Prints 1 e 2)
- O recibo (`COMPROVANTE / RECIBO`) aparece no topo do modal mesmo antes de qualquer pagamento ser efetuado (`Saldo pendente: R$ 65,00`).
- O botão `Gerar QR Code Pix` fica visível o tempo todo ao lado de `Confirmar pagamento`, mesmo quando `Dinheiro` ou `Cartão` está selecionado.

### Especificação Técnica (`Fronted` — `receipt-dialog.tsx`)
1. **Separação em 2 Estados/Etapas Visuais:**
   - **Etapa A — Registro de Pagamento (quando `totalPaid <= 0` ou modo "Novo Pagamento" ativo):**
     - Exibir **apenas** o cabeçalho do cliente/serviço, os cards de valores (`Valor bruto`, `Efetivamente cobrado`, `Saldo pendente`), a pontuação de fidelidade que será gerada e o seletor de forma de pagamento.
     - **Ocultar completamente o card branco de `COMPROVANTE / RECIBO`** antes do pagamento ser confirmado.
   - **Etapa B — Comprovante / Recibo (após confirmar o pagamento, `totalPaid > 0`):**
     - Exibir em destaque o **Recibo Profissional** (`#REC-...`) com o botão **"Imprimir Recibo"** e opção **"Enviar Recibo via WhatsApp"** (pelo `MessagingService` interno).
     - Caso o pagamento tenha sido parcial (`remainingBalance > 0`), exibir botão discreto **"+ Registrar pagamento restante"** para voltar ao formulário de pagamento, além da opção de estorno no histórico colapsável.
2. **Exibição Condicional do Botão `Gerar QR Code Pix`:**
   - Exibir o botão **"Gerar QR Code Pix"** **somente** quando o card **`Pix`** estiver selecionado em `Forma de pagamento`.
   - Quando `Dinheiro`, `Cartão de débito`, `Cartão de crédito`, `Transferência` ou `Outro` estiverem selecionados, exibir apenas o botão principal **"Confirmar pagamento"**.

---

## Etapa 2: Base de Clientes — Exclusão Real, Cobrança via WhatsApp e Ícone Corrigido

### Problema Atual (Print 3)
- Na coluna `Ações` da Base de Clientes, o primeiro botão aparece apenas como um círculo verde vazio (`○`) sem o ícone do WhatsApp.
- Falta fluxo completo para **excluir clientes** com segurança e para **enviar cobrança / lembrete de débito via WhatsApp** diretamente pela listagem.

### Especificação Técnica (`backend-saaS` & `Fronted`)
1. **Correção do Ícone do WhatsApp (`Fronted`):**
   - Substituir o botão vazio na coluna `Ações` por um ícone nítido e oficial do **WhatsApp** em verde (`#25D366` / `text-emerald-500`) com tooltip `"Enviar WhatsApp"`.
2. **Cobrança e Lembrete via WhatsApp Interno (`Fronted`):**
   - Ao clicar no ícone de **WhatsApp** ou no botão **`$` (Cobrar débito)** de um cliente na Base de Clientes:
     - Abrir modal de envio interno (`InternalWhatsAppModal`) conectado ao `MessagingService` (`POST /whatsapp/messages/dispatch`).
     - Se o cliente possuir `saldoDevedor > 0` (ex.: `R$ 65,00`), pré-preencher automaticamente uma mensagem cordial de lembrete de pagamento citando o valor em aberto e o nome da barbearia (permitindo editar antes de disparar).
     - Se o cliente não tiver débito, pré-preencher mensagem de relacionamento/convite para agendar.
3. **Exclusão Real de Clientes (`backend-saaS` + `Fronted`):**
   - **Backend:** Garantir endpoint `DELETE /v1/clients/:clientId` (e alias `/clients/:clientId`) isolado por `companyId` e protegido para `OWNER`.
     - Remover ou desvincular registros dependentes com segurança (ou realizar exclusão limpa removendo registros de fidelidade/notificações e desvinculando históricos financeiros preservando a integridade contábil, ou removendo em cascata quando solicitado).
   - **Frontend:** Habilitar o botão de **lixeira (`Excluir cliente`)** na coluna `Ações` da tabela e na Ficha do Cliente, abrindo modal de confirmação claro (*"Tem certeza que deseja excluir [Nome]? Esta ação não pode ser desfeita."*) e atualizando a lista e os contadores imediatamente após excluir.

---

## Etapa 3: Programa de Fidelidade — Busca Funcional, Entrega de Prêmio com Desconto e Mensagem de Parabéns

### Problema Atual (Prints 4, 5, 6 e 7)
- O campo `"Buscar cliente na cartela..."` não filtra a lista ao digitar (ex.: digitar `"Daniel Carvajal"` mantém todos os 26 clientes na tela).
- Ao clicar em **`Resgatar Prêmio`**, o sistema apenas zera os pontos e mostra um toast, sem permitir escolher/aplicar um **desconto** ou vincular o prêmio a um serviço/produto, e sem disparar a mensagem de parabéns no WhatsApp.

### Especificação Técnica (`backend-saaS` & `Fronted`)
1. **Correção do Buscador da Cartela (`Fronted`):**
   - Corrigir o filtro de busca na página `/owner/clients/loyalty` para filtrar em tempo real por **nome** (usando busca normalizada sem acentos e por tokens — ex.: `"Daniel Carvajal"` encontra `"Carvajal Daniel"` e `"Daniel Santos"`) e por **telefone**.
   - Atualizar o contador lateral (`X cliente(s)`) conforme o resultado filtrado.
2. **Modal Interativo de Resgate de Prêmio + Opção de Desconto (`backend-saaS` + `Fronted`):**
   - Ao clicar em **"Resgatar Prêmio"** (ou quando o cliente completar a cartela), abrir o **Modal de Resgate & Premiação** em vez de apenas zerar os pontos silenciosamente:
     - **Escolher Modalidade do Prêmio na Hora:**
       1. **Prêmio Padrão da Cartela** (Serviço ou Produto configurado no programa);
       2. **Conceder Desconto** (escolher `Percentual %` ou `Valor Fixo R$`, ex.: `50% OFF` ou `R$ 30,00`, gerando cupom/crédito ativo para o cliente usar na próxima comanda ou aplicando direto em comanda aberta);
       3. **Salvar como Crédito no Perfil** (fica disponível para o próximo agendamento).
     - **Checkbox ativo por padrão:** `"Enviar mensagem de parabéns via WhatsApp agora"` — dispara via `MessagingService` interno uma mensagem personalizada parabenizando o cliente por completar a cartela e informando o prêmio/desconto ganho.
3. **Disparo Automático ao Atingir a Meta (`+1 Ponto` Manual ou Fechamento de Comanda):**
   - Garantir que tanto ao fechar comanda quanto ao clicar em **`+1 Ponto`** manualmente e atingir `points >= pointsTarget`, o backend dispare a mensagem de parabéns via `MessagingService` (com tratamento gracioso caso o número seja fictício de teste, sem quebrar a operação).

---

## Etapa 4: Enriquecimento da Área de Inteligência & Atualização do Seed (`correo@gmail.com`)

### Problema Atual (Print 8)
- A tela **Inteligência** exibe `Receita gerada pela IA: Sem dados`, `Agendamentos automáticos: 0`, `Taxa de conversão: 0%` e leads mornos com placeholder `"Conversa ativa aguardando análise detalhada."`.

### Especificação Técnica (`backend-saaS` & `Fronted`)
1. **Novos Indicadores e Análises na Tela Inteligência (`backend-saaS` + `Fronted`):**
   - Expandir `GET /v1/intelligence/marketing-attribution` (e o dashboard de Inteligência) para retornar e exibir:
     - **Receita Gerada pela IA (`R$`)**, **Agendamentos Automáticos**, **Taxa de Conversão (%)** e **Tempo Economizado pela Recepcionista IA** (estimativa baseada nas conversas/agendamentos resolvidos automaticamente).
     - **Top Serviços Solicitados via IA / Portal** (ranking com quantidade e faturamento).
     - **Horários de Pico de Atendimento Digital** (faixas horárias em que os clientes mais agendam pelo WhatsApp/Portal).
     - **Resumo Real em Todos os Leads:** Garantir que **nenhum** lead quente ou morno exiba `"Conversa ativa aguardando análise detalhada."` — usar sempre o resumo da última mensagem trocada ou o contexto do agendamento/interesse do cliente.
2. **Atualização do Script `seed:correo` (`backend-saaS`):**
   - Enriquecer `src/shared/database/seeds/seed-correo-demo.ts` para popular também:
     - **12 conversas realistas no WhatsApp** (com histórico de mensagens reais, resumos preenchidos, 4 leads quentes e 8 mornos);
     - **18 agendamentos marcados com `createdBy = 'AI'` e `'PUBLIC_PORTAL'`** vinculados a comandas pagas (para que `Receita gerada pela IA`, `Agendamentos automáticos`, `Taxa de conversão`, `O que a IA fez` e o **Funil de Marketing Instagram/Facebook/TikTok/Google** apareçam totalmente populados com números reais e consistentes).
   - Executar `npm run seed:correo` ao finalizar.

---

## Checklist de Execução para o Agente

- [x] **Etapa 1:** Dividir o modal de pagamento em 2 etapas (formulário antes de pagar; recibo + impressão apenas após pagamento) e exibir `Gerar QR Code Pix` somente quando `Pix` estiver selecionado.
- [x] **Etapa 2:** Corrigir ícone verde do WhatsApp na Base de Clientes, habilitar cobrança/lembrete via WhatsApp interno e implementar exclusão real de clientes (`DELETE /v1/clients/:id`).
- [x] **Etapa 3:** Corrigir filtro de busca na Cartela de Fidelidade, criar modal de resgate com opção de **Desconto (`%` ou `R$`)** e disparo de mensagem de parabéns via WhatsApp interno.
- [x] **Etapa 4:** Enriquecer a tela **Inteligência** (receita IA, serviços mais pedidos, horários de pico, resumos reais nos leads) e atualizar + executar `npm run seed:correo`.