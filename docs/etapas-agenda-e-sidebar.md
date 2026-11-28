# Etapas E1, E2, E3: agenda, responsivo e sidebar compacta

Contexto: já foram aplicadas A1, A2, B, B3, C, B4, B5, B2, B6, D e D2 (branch `fix/owner-ux-and-copilot`). Preserve as classes `motion-*` e os atributos `data-motion`. Sem GSAP na grade da agenda.

Regras comuns: tokens existentes de globals.css, sem dependência nova, texto >= 12px, alvos >= 44px no toque (a sidebar desktop é exceção, veja E3), cursor-pointer, focus-visible, StatusDot/StatusBadge para status, nunca tinta + texto da mesma família, não invente campos de API.

Antes de cada etapa: rode `git status`. Se houver alteração não commitada que você não fez, pare e me mostre. Leia o código atual, mostre um plano de até 10 linhas com a causa raiz de cada bug (arquivo e linha). Ao final de cada etapa: `npx tsc --noEmit` e `npm run build` (saída completa), grep (bg-white, text-[9..11px], transition-all), commit com a mensagem indicada e resumo de 5 linhas. Diga o que NÃO conseguiu verificar no navegador.

---

## ETAPA E1: scroll e posição da grade (visões Dia, Semana e Mês)

Bugs observados (hipóteses a confirmar ou descartar no código):
- Visão Dia: o nome do primeiro profissional aparece cortado ("icolas Ferreira"), e a barra de rolagem horizontal já nasce deslocada.
- Visões Semana e Mês: a página inteira rola para a direita (o painel da esquerda aparece cortado).
- Causas prováveis: (a) scroll-snap sem scroll-padding sob a coluna de horas sticky; (b) scrollIntoView movendo a página; (c) falta de min-w-0 nos pais flex/grid do contêiner de scroll.

1) Primeira coluna
- scroll-padding-inline-start igual à largura da coluna de horas (variável --agenda-hours-w: 44px abaixo de sm, 56px a partir de sm), snap-align start, scrollLeft inicial 0. O nome do profissional nunca é cortado no começo (ellipsis só no fim). Cabeçalho sticky acima das colunas, com z-index correto.

2) Página empurrada
- Troque qualquer scrollIntoView por container.scrollTo({ left }) calculado só no eixo do contêiner (offsetLeft menos a largura da coluna de horas), respeitando reduced-motion.
- min-w-0 em todos os pais flex/grid entre o shell e o contêiner de scroll; contêiner com overflow-x: auto e overscroll-behavior-x: contain; shell e <main> com overflow-x: clip. Painel lateral com largura fixa (flex-none, ~288px); área principal flex-1 min-w-0.
- Ao trocar de visão: Dia com scrollLeft 0; Semana com a coluna de hoje visível, nunca atrás da coluna de horas.
- Meça (document.documentElement.scrollWidth <= clientWidth) em 390, 430, 480, 820, 1024 e 1366px, nas visões Dia, Semana, Mês e Lista.

Aceite: nome do primeiro profissional inteiro; nenhuma rolagem horizontal na página em nenhuma visão.
Commit: "fix(owner): agenda scroll e posicao da grade".

---

## ETAPA E2: Semana, Mês, barra da agenda e header no mobile (mobile-first)

1) Semana
- Largura de coluna por dia: max(132px, (100% - coluna de horas) / 7); a partir de ~1280px cabem os 7 sem rolagem; abaixo, rolagem horizontal com snap.
- No máximo 2 cards lado a lado; excedentes viram chip "+N" que abre aquele dia. Card estreito: uma linha "hh:mm Nome" com StatusDot; se o nome não couber com pelo menos 6 caracteres, só StatusDot + horário, com o nome em title/tooltip. Nada de texto cortado em 1 ou 2 letras.

2) Mês
- Cabeçalho "Seg Ter Qua Qui Sex Sáb Dom" a partir de 640px (abaixo, iniciais). Chip: StatusDot + primeiro nome, sem ícone de check (cancelado = riscado), máx. 2 chips + "+N". Abaixo de md: até 3 pontos + contador. Clicar no dia abre a visão Dia.

3) Barra da agenda (390, 430, 480 e 820px)
- Duas linhas. Linha 1: Hoje, ‹ ›, data (com ellipsis) e "+ Novo" compacto ("Novo agendamento" a partir de sm). Linha 2: segmented Dia/Semana/Mês/Lista ocupando o espaço + botão de filtros só com ícone e contador. "Atualizar" vai para dentro do drawer de filtros abaixo de md.
- O ícone de recolher o painel lateral só aparece a partir de lg (hidden lg:inline-flex). Abaixo de lg existe apenas "Calendário e filtros" (drawer). O hambúrguer do header (menu) continua.
- Resumo "67 total · 39 concluídos · 16 cancelados" na barra a partir de md; abaixo, dentro do drawer.
- Em 390px a grade começa a no máximo ~130px do topo da área de conteúdo.
- Abaixo de sm, colunas de profissionais com largura min(260px, 74vw), cabeçalho sticky, snap, coluna de horas de 44px com rótulo "08h".

4) Header abaixo de 640px
- Só o logo (nome e nota a partir de sm, e somente se couberem sem truncar). O botão "Agenda" do header some abaixo de lg (a bottom-nav já tem Agenda). Chip do plano: ícone + % (ou ícone + "Acima do limite" quando couber). Gap de 8px, nada sobreposto em 360, 390, 430, 480 e 820px.

Aceite: 390, 430, 480, 820 e 1366px, nas 4 visões, sem rolagem horizontal na página; ícone do painel lateral ausente abaixo de lg; header sem sobreposição; claro e escuro.
Commit: "fix(owner): agenda semana, mes e responsivo".

---

## ETAPA E3: sidebar compacta e acabamento

1) Sidebar compacta (desktop >= lg)
- Itens menores e com menos espaço vertical: altura 36px (hoje ~48px), texto 14px (peso 500; semibold no ativo), ícones 16px, padding horizontal 10px, gap de 2px entre itens (hoje ~8px), subitens de 32px com texto 13px e guia vertical fina.
- Rótulos de seção (ATENDIMENTO, GESTÃO, ANÁLISE, SISTEMA): 11px é proibido pela regra de 12px; use 12px, caixa alta, tracking leve, margem superior de 12px e inferior de 4px (hoje ~24px). Sem divisores extras entre seções.
- Largura 248px (mantendo "Produtos e Estoque" inteiro, sem truncar).
- Topo: botão "Assistente" com 40px de altura (tile de 28px); bloco do WhatsApp em uma linha de 36px: ícone na cor de marca, StatusDot + "Conectado", e "Inbox" e "Config." como botões compactos de 28px de altura lado a lado.
- Rodapé: "Recolher menu" (32px), cartão do usuário (40px, avatar de 28px) e "Sair" (36px). Em janelas com altura < 900px, só o grupo ativo fica expandido (acordeão) e o rodapé usa 2 linhas no máximo. A rolagem interna só aparece se ainda não couber.
- Meta: com a janela em 1366x768 devem caber todos os itens, de Agenda até Configurações, sem rolar.
- Alvos: a sidebar desktop pode ter 36px (ponteiro fino). Abaixo de lg (drawer mobile) mantenha itens de 48px.
- Colapsada: ícones de 16px em alvo de 40px, tooltip, submenu em popover.
- Item ativo: superfície neutra elevada com borda sutil (sem faixa lateral), ícone no acento.

2) Acabamento
- Iniciais dos profissionais (RM, DN, BA) e demais avatares de iniciais em /owner/**: tile neutro com texto neutro (sem rosa sobre rosa escuro).
- next.config.ts: devIndicators: false (só afeta desenvolvimento; o botão "N" do Next cobre o botão do Assistente). Confirme que erros de build continuam aparecendo.

Aceite: sidebar em 1366x768 sem rolar; texto legível e alinhado; claro e escuro; 2 paletas; nenhum rótulo truncado; drawer mobile inalterado.
Commit: "fix(owner): sidebar compacta e acabamento".

---

## Passo a passo para você (fora do agente)

1. Salve este arquivo em `D:\sistema-1\Fronted\docs\etapas-agenda-e-sidebar.md`.
2. Abra o chat do agente e cole o comando que está na resposta do Claude.
3. Acompanhe: ele deve parar se `git status` mostrar alteração que você não fez. Se perguntar algo, responda.
4. Quando ele terminar cada etapa, rode `git log --oneline -5` e confirme o commit.
5. Pare o servidor e suba de novo com `npm run dev` (não `yarn dev`). Ctrl+Shift+R no navegador.
6. Conferência visual (F12 e o ícone de celular para os tamanhos):
   - 390, 430 e 820px: agenda nas visões Dia, Semana e Mês; nenhuma rolagem horizontal da página; o nome do primeiro profissional inteiro; barra da agenda em 2 linhas; header sem sobreposição.
   - 1366px: Dia, Semana e Mês; sidebar compacta sem rolar até Configurações.
   - Tema escuro e uma paleta diferente.
7. Mande prints para o Claude: Semana em 390px, barra da agenda no celular, sidebar em 1366px.
8. Se algo ainda estiver errado, volte uma etapa com `git revert <hash>` do commit da etapa em questão.
