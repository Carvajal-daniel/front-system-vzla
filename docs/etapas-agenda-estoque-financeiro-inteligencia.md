# Etapas H2 e J–M: Agendamento, Estoque, Financeiro, Painel Principal e Inteligência

## Ordem de execução
1. **H2**: Modal Novo Agendamento em 3 passos
2. **J**: Estoque
3. **K**: Painel Financeiro Analítico
4. **L**: Painel Principal (Relatórios)
5. **M**: Inteligência

Executar **uma etapa por vez**. Ao terminar cada uma: commit, relatório e **parar**. Só avançar quando eu responder "continuar".

---

## Regras comuns (valem para todas as etapas)
- Ler `AGENTS.md`, `DESIGN.md` e `docs/design-audit.md` antes de começar.
- **Não mudar a paleta.** Antes de usar qualquer cor, conferir os tokens existentes (`globals.css` / `tailwind.config`) e reutilizá-los (`bg-card`, `border-border`, `text-muted-foreground`, `primary`, `btn-primary-gradient`). Não criar tokens novos.
- "Melhores cores" = hierarquia, não cores novas:
  - Fundo de card neutro (`bg-card`, `border-border`). Nada de card rosa, âmbar ou verde.
  - `primary` só em: valor principal, ação primária, item selecionado e série principal de gráfico.
  - Cor semântica (`destructive` etc.) só para estado real (atraso, saída, alerta), nunca para decorar.
  - Gráficos: série principal em `primary`; comparativo em `muted-foreground` com opacidade. Eixos e rótulos em `text-muted-foreground`.
  - Se não existir token de aviso/sucesso, usar `primary`, `destructive` ou `muted`.
- Tema escuro é o principal; o claro também precisa funcionar. Usar 90–100% da largura.
- Sem aparência de IA: seguir a tabela de substituição da Etapa G. Se a Etapa G já definiu um termo, ele vale mais que o sugerido aqui. Nenhum ícone de brilho/robô e nenhuma sigla "IA" introduzidos.
- Não alterar regras de negócio, fórmulas, payloads, nomes de campos nem chamadas de API sem avisar. Se algo precisar de dado novo no backend, **registrar e propor**, sem inventar.
- Fazer somente o que a etapa pede, sem refatorações fora do escopo.
- **Botão flutuante com robô** (cobre conteúdo em várias telas): padrão conservador até eu decidir: manter a função, trocar o ícone por um neutro (`MessageCircle`), e garantir que não cubra ações (reservar espaço no fim do conteúdo). Se eu responder "remover", o botão sai e o "Assistente" da sidebar vira o único acesso. O mesmo padrão conservador vale para o menu "Inteligência" (manter o nome, trocar o ícone).

## Validação (a cada etapa)
- [ ] ESLint **somente nos arquivos alterados**, sem erros novos (baseline: 107 erros / 237 avisos).
- [ ] `npx tsc --noEmit` sem erros.
- [ ] `git diff --check` limpo.
- [ ] **Um commit por etapa**, com a mensagem indicada na etapa.

## Relatório do agente ao fim de cada etapa
- Arquivos alterados.
- Decisões tomadas.
- Causas reais encontradas (quando a etapa pedir para registrar).
- O que ficou apenas "registrado" e não implementado.
- Prints nos temas escuro e claro (1366x768).
- Critérios de aceite marcados como cumpridos ou não, com justificativa.

---

# Etapa H2: Novo Agendamento em passos (wizard)

## Objetivo
Transformar o modal "Novo Agendamento" em um fluxo de **3 passos** com altura fixa e **sem rolagem** em 1366x768. Cada passo mostra uma decisão só. Esta etapa **substitui o layout** da Etapa H (coluna única) e mantém o que já funciona (regras, payload, validações).

## Leitura adicional
O componente atual do modal (caminho registrado na Etapa H).

## Problemas atuais (a corrigir)
- 7 chips de "serviços complementares" sempre visíveis.
- Calendário em meia largura com a outra metade vazia; horários dentro do card do calendário.
- Faixas grandes de "Saldo devedor" e "Assinante VIP".
- Faixa de resumo ("1 serviço · Duração · Total") ocupando uma linha inteira.
- Tudo em uma coluna só; Salvar e "Criar já como confirmado" ficam longe do que o usuário preencheu.

## Estrutura geral
- Largura `max-w-[760px]`, altura do corpo **fixa** (~400px) igual nos 3 passos, para o modal não "pular" de tamanho.
- Abas de topo (Novo Agendamento / Bloquear Agenda / Fila de Espera) continuam. **O stepper aparece só na aba Novo Agendamento.** Bloquear Agenda e Fila de Espera continuam em passo único, compactas, no mesmo visual.
- Stepper no topo, compacto: `① Serviço  ─  ② Data e horário  ─  ③ Cliente`. Passo atual em `primary`, concluídos com check, futuros em `muted-foreground`. Passos concluídos são clicáveis para voltar.
- Rodapé fixo, sempre igual:
  - Esquerda: **resumo em uma linha**, só quando houver dados (`Barba Terapia · Daniel · 29/11 16:00 · R$ 55,00`), em `text-xs text-muted-foreground`, com truncamento.
  - Direita: **Voltar** (ghost, oculto no passo 1) e **Continuar** (`btn-primary-gradient`). No passo 3, "Continuar" vira **Salvar**.
- "Continuar" fica desabilitado até o passo estar válido. Enter avança; Esc fecha (com confirmação se houver dados preenchidos).
- Ao voltar, nada do que foi preenchido é perdido (estado único para os 3 passos).

## Passo 1: Serviço e profissional
```
Serviço
[ 🔍 Barba Terapia · R$ 55,00             ▾ ]
[ + Adicionar outro serviço ]        ← botão discreto (ghost)
   Barba Terapia   R$ 55  35min  ✕   ← serviços escolhidos viram chips compactos
Profissional
(◉ Daniel) (○ Rafael) (○ Nicolas) (○ Diego) (○ Bruno)   ← avatares selecionáveis
```
- [ ] Serviço: combobox com busca (não select nativo).
- [ ] "Adicionar outro serviço": abre um popover com a lista dos serviços (checkbox), em vez de 7 chips fixos. Os escolhidos aparecem como chips removíveis com preço e duração.
- [ ] Profissional: avatares/chips selecionáveis em uma linha (rolagem horizontal se necessário); usar o fallback de iniciais quando a imagem falhar. Manter a regra atual de profissionais disponíveis para o serviço.
- [ ] Total e duração: **não** ficam numa faixa; entram só no resumo do rodapé (ex.: `2 serviços · 70 min · R$ 120,00`).
- [ ] Continuar habilitado com ≥1 serviço e 1 profissional.

## Passo 2: Data e horário
```
┌─ Novembro 2026   ‹ › ───────┬─ Sexta, 29/11 ────────────┐
│ S T Q Q S S D               │ Manhã                      │
│ (calendário compacto,       │ [09:00][09:30][10:00]      │
│  células 32px)              │ Tarde                      │
│                             │ [16:00][16:30][17:00][17:30]│
└─────────────────────────────┴────────────────────────────┘
```
- [ ] Duas colunas: calendário compacto à esquerda, horários livres à direita (agrupados em Manhã / Tarde / Noite, em chips, 4 por linha).
- [ ] Dias sem horário livre aparecem desabilitados; hoje com marca discreta.
- [ ] Sem data selecionada: a coluna direita mostra uma linha curta ("Escolha uma data"), nunca um painel grande vazio.
- [ ] Sem horários no dia: mensagem curta + botão "Ver próximo dia livre" e atalho "Entrar na fila de espera" (leva à aba Fila de Espera com dados preenchidos).
- [ ] Ao trocar serviço ou profissional no passo 1, recalcular os horários e limpar horário que deixou de ser válido, avisando com toast discreto (sonner).
- [ ] Continuar habilitado com data e horário escolhidos.

## Passo 3: Cliente e confirmação
```
Cliente
[ 🔍 Buscar por nome ou WhatsApp... ]          ← preenche nome + telefone
[ BR +55 ▾ ][ (85) 92184-2910 ]   [ Nome do cliente ]
(Saldo devedor R$ 65,00) (Clube VIP · sem sinal)  ← badges pequenos, não faixas
┌ Resumo ───────────────────────────────────────┐
│ Barba Terapia · Daniel                         │
│ Sex, 29/11 às 16:00 · 35 min        R$ 55,00   │
│ Sinal: isento (Clube VIP)                      │
└────────────────────────────────────────────────┘
▸ Mais opções (observações, recorrente, lembrete)
[x] Criar já como confirmado
```
- [ ] Busca de cliente existente por nome ou telefone (se já existir a busca, reutilizar; se não, **só registrar a necessidade**, sem alterar o payload nesta etapa). WhatsApp continua obrigatório.
- [ ] "Saldo devedor" e "Assinante VIP" viram **badges** ao lado/abaixo do nome: saldo devedor com `destructive` discreto, VIP com `primary`. Nada de faixa de largura total.
- [ ] Resumo em card compacto (serviços, profissional, data/hora, total, sinal). O aviso do sinal anti-no-show aparece **só aqui**, dentro do resumo, e apenas quando se aplica.
- [ ] "Mais opções" recolhido por padrão (observações, recorrente, lembrete); abre sozinho se algum já tiver valor. O lembrete segue desabilitado com a nota curta "Requer 6h de antecedência".
- [ ] "Criar já como confirmado": switch pequeno acima do rodapé, marcado por padrão como hoje.
- [ ] Salvar habilitado com WhatsApp válido. Validação inline de uma linha, sem bloco grande.

## Atalhos do fluxo
- [ ] Se o modal abrir a partir de um clique em horário da agenda (profissional, data e hora já conhecidos), já vir preenchido e **começar no passo 1 com tudo pré-selecionado**, com o stepper mostrando o passo 2 como concluído.
- [ ] Se abrir a partir da ficha do cliente, pré-preencher o passo 3.
- [ ] Respeitar `prefers-reduced-motion`: transição entre passos curta (fade/slide de 150ms), sem animação pesada.

## Regras de preservação
- [ ] Não alterar regras de negócio, cálculo de duração/valor, payload, chamadas de API ou nomes de campos.
- [ ] Recorrência, lembrete, confirmado, múltiplos serviços, saldo devedor, VIP e sinal funcionam exatamente como antes.
- [ ] Se algo no payload hoje depender da ordem dos campos na tela, registrar e informar.

## Critério de aceite
- [ ] Em 1366x768 os 3 passos cabem sem rolagem, com altura de corpo igual nos três.
- [ ] Nenhum painel vazio; nenhuma faixa de largura total para avisos.
- [ ] Voltar e avançar preservam os dados; passos concluídos são clicáveis.
- [ ] Resumo visível no rodapé a partir do passo 1 e no card do passo 3, sem repetir a mesma informação na mesma tela.
- [ ] Abas Bloquear Agenda e Fila de Espera funcionam e seguem o mesmo visual.
- [ ] Teclado: Tab, Enter avança, Esc fecha; foco visível.
- [ ] Mobile: mesmos 3 passos em tela cheia, calendário e horários empilhados, rodapé fixo.
- [ ] Só tokens existentes; sem ícone de brilho/robô; ok em tema escuro e claro.

## Commit
`refactor(agenda): modal Novo Agendamento em 3 passos`

Relatório: além do padrão, informar o que ficou como "só registrado" (ex.: busca de cliente) e incluir prints dos 3 passos nos dois temas.

---

# Etapa J: Estoque

## Objetivo
Tela de estoque limpa e rápida de ler: ações por linha reduzidas a ícones, status só quando há problema, filtros claros e cabeçalho com hierarquia.

## Problemas atuais
- Cabeçalho com 5 botões de mesmo peso; "Registrar entrada/saída" repetido em cada linha.
- 6 botões de texto por linha (duas linhas de botões), coluna chamada "Filtros e ações".
- Selo "Estoque regular" em todas as linhas; categoria repetida igual em todas.
- Select de categoria nativo; filtro "Estoque baixo ou crítico" sem estado visual claro.
- Item de submenu "Listagem e Movimentações" duplica as abas internas.
- Não mostra margem.

## Wireframe
```
┌──────────────────────────────────────────────────────────────────────────┐
│ Estoque                          [ Movimentar ▾ ]  [ ⋯ ]  [ + Novo item ] │
│ Produtos e insumos                                                         │
├──────────────┬──────────────┬──────────────┬─────────────────────────────┤
│ Itens ativos │ Valor (custo)│ Alertas      │ Saídas do mês               │
│ 6            │ R$ 2.421     │ 0 · Tudo ok  │ 1 · R$ 46 em vendas         │
├──────────────┴──────────────┴──────────────┴─────────────────────────────┤
│ [ Itens ] [ Movimentações ]                                                │
│ [🔍 Buscar por nome ou SKU]  [Categoria ▾]  (Todos · Baixo · Crítico · Zerado) │
├──────────────────────────────────────────────────────────────────────────┤
│ Item                 Categoria  Saldo    Custo   Venda  Margem   Ações     │
│ Balm Pós-Barba 100ml Revenda    15 un    R$ 21   R$ 45   53%    [+] [−] [⋯]│
│ CORREIO-BAL-03                  mín. 4                                     │
└──────────────────────────────────────────────────────────────────────────┘
```
"Movimentar ▾" abre: Registrar entrada, Registrar saída, Ajustar estoque. "⋯" abre: Importar planilha, Salvar em CSV.

## Tarefas
- [ ] Cabeçalho: título + subtítulo, **um** botão primário ("Novo produto ou insumo"), menu "Movimentar" (entrada, saída, ajuste) e menu "⋯" (importar, exportar).
- [ ] Cards de KPI neutros e compactos. O card "Alertas" é clicável e aplica o filtro; com 0 alertas mostra "Tudo em dia". No card de valor, adicionar "Potencial de venda" (saldo × preço de venda) só se os campos existirem.
- [ ] Barra de filtros: busca com ícone, categoria em Select estilizado (não nativo) e chips de status com contagem (Todos, Baixo, Crítico, Zerado), com estado ativo em `primary`.
- [ ] Tabela: colunas Item (nome + SKU pequeno abaixo), Categoria (texto discreto), Saldo (valor + unidade, "mín. X" abaixo em muted), Custo, Venda, Margem % (calculada, só se houver custo e venda), Ações.
- [ ] Ações por linha: ícones com tooltip para **entrada (+)** e **saída (−)** e menu "⋯" com Ajustar estoque, Editar, Ver movimentações, Arquivar item. Renomear a coluna para "Ações" (ou deixar sem título).
- [ ] Selo de status **somente** para baixo, crítico ou zerado (usando tokens existentes). Estoque normal não mostra selo.
- [ ] Altura de linha ~56px; números alinhados à direita; cabeçalho de tabela sticky.
- [ ] Aba "Movimentações": aplicar o mesmo padrão (filtros por período e tipo; ícone de entrada/saída/ajuste; sem colunas repetidas). Registrar as colunas atuais antes de mexer.
- [ ] Sidebar: renomear o item "Listagem e Movimentações" para "Estoque" (as abas internas já cobrem as duas visões), sem quebrar a rota.
- [ ] Mobile: linhas viram cards (nome, saldo, ações).
- [ ] Confirmar que nada cobre as ações da última linha (botão flutuante).

## Critério de aceite
- [ ] Em 1366x768 aparecem ao menos 6 linhas sem rolagem horizontal.
- [ ] Nenhuma linha com mais de 3 controles visíveis de ação.
- [ ] Estoque normal sem selo; alerta destacado só quando existe.
- [ ] Entrada, saída, ajuste, editar, arquivar e importar/exportar funcionam como antes.
- [ ] Só tokens existentes; sem ícone de brilho/robô novo.

## Commit
`refactor(estoque): redesign da listagem, filtros e ações por linha`

---

# Etapa K: Painel Financeiro Analítico

## Objetivo
Organizar o painel por pergunta ("quanto entrou, quanto saiu, quem produziu, o que está pendente"), sem repetição e sem painéis vazios ocupando espaço.

## Problemas atuais
- 4 cards com fundos coloridos diferentes (rosa, âmbar, verde) e sem faturamento/resultado.
- "Próximas contas a pagar" vazio ocupa a altura toda do painel.
- Barras do ranking não proporcionais (780 vs 700 aparecem muito diferentes).
- Ranking de profissionais repetido em 3 lugares (aqui, "Volume de serviços" e Painel Principal).
- Filtro de período com datas + atalhos apertados; links de ação espalhados.

## Wireframe
```
Painel Financeiro                          [Hoje|7 dias|Mês|Personalizado ▾]  [Comandas ↗]
┌ Faturamento ─┬ Comissões ───┬ Saídas ──────┬ Fiado em aberto ─┐
│ R$ x         │ R$ 1.654     │ R$ 0         │ R$ 0 · 0 comandas│
│ 45 comandas  │ a pagar equipe│ contas+vales │                  │
├──────────────┴──────────────┴──────────────┴──────────────────┤
│ Desempenho por profissional                    [Ver comissões ↗]│  │ A pagar | Fiado a receber │
│ # Nome   Atend.  Faturado   Ticket   Comissão   barra           │  │ (lista compacta;          │
│ 1 Nicolas  10    R$ 780     R$ 78    R$ x       ██████████      │  │  vazio = 1 linha curta)   │
└─────────────────────────────────────────────────────────────────┴───────────────────────────┘
```

## Tarefas
- [ ] Período: controle segmentado (Hoje, 7 dias, Este mês) + "Personalizado" abrindo popover com as duas datas. Mostrar o intervalo ativo em texto pequeno.
- [ ] KPIs neutros (`bg-card`), 4 cards: **Faturamento** (com "N comandas fechadas" no subtítulo, absorvendo o card "Comandas fechadas"), Comissões, Saídas/sangrias, Fiado em aberto (valor + nº de comandas). Cor semântica só no valor quando relevante (ex.: saídas > 0).
- [ ] Se houver dado confiável, adicionar "Resultado" (faturamento − comissões − saídas) e **registrar a fórmula usada**. Se não houver, não inventar.
- [ ] Unificar "Serviços faturados por profissional" e "Volume de serviços por profissional" em **uma tabela** (atendimentos, faturado, ticket médio, comissão). Se os dados forem diferentes, manter ambos como colunas; se forem os mesmos, remover a duplicata.
- [ ] Barras proporcionais: largura = valor ÷ maior valor da lista. Registrar a causa da escala atual (ela não segue o valor).
- [ ] Coluna direita: um card com abas **A pagar** e **Fiado a receber** (substitui "Próximas contas a pagar" e "Clientes com débitos"). Estado vazio com altura curta (1 linha + ícone), nunca o card inteiro.
- [ ] Ações nos lugares certos: "Ver comissões" no cabeçalho da tabela de profissionais, "Cobrar comandas" dentro da aba Fiado, "Ver todas" dentro de A pagar. Só "Ir para Comandas" fica no topo.
- [ ] Nomes de profissionais consistentes (usar o mesmo nome em todo o sistema).
- [ ] Reposicionar o selo "1 Insight" para que não sobreponha o botão Sair (ver Etapa L).

## Critério de aceite
- [ ] Nenhum card com fundo colorido; hierarquia clara por tamanho e peso.
- [ ] Nenhum painel vazio ocupando mais de ~80px de altura.
- [ ] Cada informação aparece em um único lugar nesta tela.
- [ ] Barras proporcionais ao valor.
- [ ] Valores batem com os de antes para o mesmo período.

## Commit
`refactor(financeiro): reorganiza painel financeiro analítico`

---

# Etapa L: Painel Principal (Relatórios)

## Objetivo
Corrigir inconsistências visuais e de dados do dashboard, sem mudar a estrutura geral.

## Tarefas
- [ ] Avatar quebrado (Rafael Monteiro): fallback com iniciais (`onError` + componente de avatar) em todas as listas.
- [ ] "Ranking da equipe": ordenar por faturamento (hoje 780, 695, 700...). Rotular o valor secundário (ex.: "R$ 362") ou removê-lo. **Registrar o que ele representa**: o Painel Financeiro mostra ticket médio de R$ 78 para o mesmo profissional.
- [ ] Repetição: o "Ranking do período" tem toggle Serviços/Profissionais e duplica o ranking da equipe. Manter só Serviços e remover o toggle.
- [ ] Cores de gráfico: eixos e rótulos em `text-muted-foreground` (hoje avermelhados); sparkline do ticket médio sem preenchimento vermelho: linha neutra, e a cor semântica só no chip de variação.
- [ ] Gauge "Meta mensal": remover os 4 rótulos (Início, Em evolução, Quase lá, Meta batida), que repetem o 92%; mostrar só "92% · faltam R$ 280".
- [ ] "Receita avulsa vs MRR" (R$ 3.480) difere do "Faturamento do mês" (R$ 3.120). Deixar explícito no rótulo que é avulsa + Clube, ou alinhar os totais.
- [ ] Selo "1 Insight": hoje fica sobre o botão Sair. Mover para o cabeçalho da página (ou popover), com ícone neutro e token existente (hoje é laranja fixo).
- [ ] Comparar com "Dashboard Executivo" e **informar o que se repete**; sem fundir nesta etapa.

## Critério de aceite
- [ ] Nenhuma imagem quebrada; rankings ordenados; sem rótulos de número sem significado.
- [ ] Nenhum elemento sobrepondo a sidebar ou o botão Sair.
- [ ] Só tokens existentes nos gráficos.

## Commit
`fix(relatorios): consistência visual e de dados no painel principal`

---

# Etapa M: Inteligência

## Objetivo
Separar a Inteligência em páginas por assunto (submenus da sidebar, no padrão de Equipe → Profissionais e Relatórios), eliminar repetições, tirar a linguagem de IA e adicionar uma área de ações prioritárias.

## Estrutura (sidebar)
```
Inteligência ▾
  ├ Visão geral
  ├ Atendimento
  ├ Leads
  ├ Marketing
  └ Atividade
```
Cada item é uma rota própria. Sem segundo menu lateral dentro da página.

## Problemas atuais
- Tudo numa página só; receita repetida (card + faixa).
- Leads quentes/mornos em duas listas; conversas paradas em card, KPI e lista.
- Cores aleatórias nos números do funil.
- Dados incoerentes (agendamentos > leads; conversão 100%; UTM com `localhost`).
- Linguagem de IA no título, KPIs e linha do tempo.

## Substituição de termos (conferir com a Etapa G)
| Atual | Novo |
|---|---|
| Recepcionista IA | Recepcionista |
| Receita gerada pela IA | Receita do atendimento automático |
| Tempo economizado pela IA | Tempo economizado |
| O que a IA fez | Atividade automática |
| Convertido pela IA | Convertido automaticamente |
| Top serviços solicitados via IA / Portal | Serviços mais pedidos (WhatsApp e Portal) |
| Receita gerada pela IA & Portal Público | Receita via WhatsApp e Portal |
| Insights executados | Ações executadas |

## Wireframe: Visão geral
```
Inteligência · Visão geral                      [7d|30d|90d]  [Atualizar]
┌ Receita ──────┬ Agendamentos ─┬ Conversão ────┬ Tempo economizado ┐
│ R$ 2.485      │ 25            │ x%            │ 3h 22min          │
│ ↑ vs anterior │ ↑ vs anterior │ ↑ vs anterior │ ↑ vs anterior     │
├───────────────┴───────────────┴───────────────┴───────────────────┤
│ Receita por dia (linha, primary)           │ Fazer agora           │
│                                            │ 1. 6 conversas paradas há +24h  [Retomar]  │
│                                            │ 2. 9 leads mornos aguardando    [Ver leads] │
│                                            │ 3. Faixa 15h–18h sem agendamentos [Criar campanha] │
├─ Serviços mais pedidos ────────────────────┴─ Horários de pico (mapa dia × faixa) ┤
```

## Conteúdo por página
- **Visão geral:** 4 KPIs com variação vs período anterior; gráfico de receita por dia; "Fazer agora" (máx. 3 ações priorizadas, montadas com dados já existentes: conversas paradas, leads mornos, faixa horária ociosa; o botão "Criar campanha" leva ao Assistente); serviços mais pedidos; horários de pico.
- **Atendimento:** KPIs de conversas (total, resolvidas sem humano, transferidas para humano; tempo de resposta só se existir dado), conversas paradas (com "Retomar no Inbox") e horários de pico como mapa de calor (dia da semana × faixa).
- **Leads:** lista **única** (substitui "Clientes com alta chance" e "Leads mornos") com filtro Quentes/Mornos, ordenação por último contato, resumo da conversa e ações "Abrir conversa" e "Agendar".
- **Marketing:** funil por canal (leads → agendamentos → comparecimentos) com taxa em %, receita e ticket médio; barra proporcional na receita; abaixo, o gerador de links.
- **Atividade:** linha do tempo com os filtros atuais (Tudo, Agendamentos, Mensagens, Transferidos, Ações), agrupada por dia, com link "Ver conversa/agenda".

## Tarefas
- [ ] Criar o grupo "Inteligência" na sidebar com os 5 itens e rotas, seguindo o padrão de Equipe/Relatórios (estado ativo, expandir/recolher, sidebar recolhida).
- [ ] Mover cada bloco atual para sua página, **sem duplicar**: remover a faixa "Receita gerada" (já é KPI) e o banner "Oportunidades proativas" (vira um item de "Fazer agora").
- [ ] Unificar as duas listas de leads em uma.
- [ ] Construir "Fazer agora" com dados existentes. Se alguma ação precisar de dado novo, registrar e não inventar.
- [ ] Variação vs período anterior nos KPIs, só se o dado já estiver disponível; senão, omitir.
- [ ] Funil: documentar como Leads, Agendamentos e Comparecimentos são calculados. Hoje há canais com mais agendamentos que leads. **Registrar a causa** (definição diferente ou dado de teste) e só exibir taxa quando coerente.
- [ ] Documentar a fórmula de "Taxa de conversão" (hoje 100%) e "Tempo economizado". Não alterar o cálculo sem avisar.
- [ ] UTM Builder: a URL base deve vir da configuração do negócio (domínio público), nunca `localhost` em produção. Manter origem/campanha/criativo e copiar link.
- [ ] Cores: números do funil em `text-foreground`/`text-muted-foreground`; status "Quente" com `destructive` discreto e "Morno" em `muted-foreground`; barras e linhas em `primary`.
- [ ] Aplicar a tabela de substituição de termos em títulos, KPIs, linha do tempo e mensagens; trocar o ícone do item "Inteligência" na sidebar mantendo o nome (padrão conservador).
- [ ] Mobile: KPIs em 2 colunas, listas em cards.

## Critério de aceite
- [ ] Cada página cabe no assunto dela; nenhuma informação aparece em mais de um lugar.
- [ ] Nenhuma ocorrência de "IA", ícone de brilho ou robô nas telas de Inteligência (exceto onde a Etapa G autorizar).
- [ ] Recarregar mantém a página; rotas acessíveis pelo submenu.
- [ ] Números iguais aos anteriores para o mesmo período (salvo correções registradas).
- [ ] Só tokens existentes, nos dois temas.

## Commit
`refactor(inteligencia): separa em páginas, remove duplicações e aparência de IA`
