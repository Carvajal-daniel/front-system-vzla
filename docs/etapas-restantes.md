# Etapas restantes: B4, B5, B2, D2

Contexto: etapas A1, A2, B, B3, D e C já foram aplicadas (branch `fix/owner-ux-and-copilot`). Preserve as classes `motion-*`. Não importe gsap em header, sidebar nem agenda (exceto na D2, onde o gsap passa a ser carregado uma vez no OwnerShell).

Regras comuns a todas as etapas: tokens existentes de globals.css, sem dependência nova (exceto o que a D2 permite), texto >=12px, alvos >=44px no mobile, cursor-pointer, focus-visible, StatusDot/StatusBadge para status, nunca tinta + texto da mesma família, não invente campos de API, não altere cálculos financeiros. Cada etapa termina com `npx tsc --noEmit`, `npm run build`, grep (bg-white, hover:text-white, text-[9..11px], transition-all) e commit próprio.

---

## ETAPA B4: sidebar por setores, nomes, Inteligência e header

ANTES DE EDITAR: plano curto. Para a Inteligência, recupere a página antiga com `git show d3b343c^:"app/(owner)/owner/intelligence/page.tsx"` e mapeie os endpoints já existentes (lib/intelligence-api.ts, whatsapp-intelligence.ts, inbox, insights). Não invente endpoints nem campos.

1) Nomes (constante única, ex.: lib/nav-labels.ts)
- "Copiloto IA" vira "Assistente" em toda a UI visível (sidebar, FAB, título, tooltips). Mantenha a rota /owner/copiloto.
- Nova área "Inteligência", rota /owner/inteligencia. /owner/intelligence e /owner/whatsapp/intelligence redirecionam para ela.
- Remova o selo "IA" do item do Assistente.

2) Sidebar por setores
- Topo: botão "Assistente" (ícone sparkle no acento, texto neutro, sem selo) e abaixo o bloco compacto do WhatsApp: ícone com a COR DE MARCA (#25D366, só o glifo, sem fundo verde; exceção documentada), StatusDot + "Conectado/Desconectado", "Inbox" (contador de não lidas se existir; atualização no máximo a cada 60s, só com aba visível, falha silenciosa) e "Config.".
- Seções com rótulo pequeno (12px, caixa alta, tracking leve, cor secundária):
  ATENDIMENTO: Agenda, Clientes
  GESTÃO: Financeiro, Serviços, Produtos e Estoque, Equipe
  ANÁLISE: Inteligência, Relatórios (primeiro subitem: Dashboard Executivo)
  SISTEMA: Configurações
- Item ativo SEM barra lateral: superfície elevada neutra com borda sutil, texto semibold, ícone no acento. Subitem ativo: texto principal + ponto de 6px no acento à esquerda, sem barra e sem fundo de tinta.
- Largura 264px (nenhum rótulo truncado; "Produtos e Estoque" inteiro). Itens de 40px, ícones de 18px, ritmo de 8px, subitens com guia vertical fina, chevron que rotaciona, transições só em color/background/transform.
- Colapsada: ícones com alvo de 44px, tooltip, submenu em popover, divisores finos no lugar dos rótulos. O item ativo deve aparecer com superfície elevada neutra, borda sutil e ícone no acento (hoje nenhum aparece como ativo). Tile do Assistente neutro com ícone no acento. Avatar do usuário no rodapé com tooltip do nome.
- Rodapé: "Recolher menu", cartão do usuário (avatar + nome; e-mail só em tooltip) e "Sair" sempre visível e nunca coberto.

3) Página Inteligência (/owner/inteligencia)
- Cabeçalho: título, subtítulo curto, seletor 7/30/90 dias (segmented padrão).
- 4 KPIs neutros: Receita gerada pela IA, Agendamentos automáticos, Taxa de conversão, Conversas paradas (>24h). Reaproveite os dados da página antiga. Sem fonte hoje: "Sem dados" e liste como pendência.
- "Clientes com alta chance de fechar": leads quentes e mornos. Linha: avatar de iniciais, nome, telefone formatado, temperatura (StatusDot + texto "Quente"/"Morno"), motivo ou última mensagem em 1 linha, tempo desde a última interação. Ações: "Abrir conversa" (Inbox naquela conversa) e "Enviar mensagem" (use o envio assistido do B2 se já existir; senão só "Abrir conversa"). Filtro Quentes/Mornos/Todos e estado vazio.
- "O que a IA fez": linha do tempo agrupada por dia com filtros (Agendamentos criados, Mensagens e lembretes, Transferidos para humano, Insights executados). Item: horário, ícone neutro, descrição humana ("Agendou Corte Masculino para Carvajal Daniel, hoje 10:00"), resultado e link ("Ver agenda", "Ver conversa"). Componha no frontend com dados existentes; liste o que faltaria no backend.
- "Conversas paradas": lista curta com "Retomar no Inbox".
- Um único link "Ver oportunidades no Assistente" (aba Criar). Não duplique a lista de oportunidades.
- Visual: cards neutros, um acento, tabular-nums, respiro de 24–32px, largura máx. ~1200px, cards empilham em 390px.

4) Header
- Chip do plano: usado > limite = "Acima do limite" (tooltip: "Você usa 5 profissionais; o plano Trial inclui 3"). Entre 90% e 100%: "Quase no limite". Sempre ícone + texto.
- Só um CTA sólido: "Assine Agora". "Novo" outline.

Aceite: 1366, 768 e 390px, claro e escuro, 2 paletas; sem barra lateral; sem rótulo truncado; WhatsApp verde de marca; /owner/inteligencia com dados reais ou "Sem dados".
Commit: "feat(owner): sidebar por setores, inteligencia e header".

---

## ETAPA B5: indicador de ativo e mobile

ANTES DE EDITAR: liste TODOS os lugares com borda/faixa lateral colorida como indicador (border-l-*, before:w-[3px], etc.) e o tile do sparkle com faixa rosa (sidebar recolhida e drawer mobile).

1) Remova toda faixa lateral colorida de item ativo/destaque em /owner/**. Item ativo: superfície elevada neutra, borda 1px sutil em todos os lados, texto semibold, ícone no acento. Nada de cor fora do token --accent (o rosa do print não vem da paleta).
2) Tile do Assistente: 40x40 (44x44 no toque), radius uniforme, fundo neutro elevado, ícone 20px no acento, sem overflow cortando, padding 12px, alinhamento centralizado.
3) Mobile (360, 390, 430px):
- Drawer: largura min(86vw, 320px), padding 16px, ritmo 8/12/16px, seções com rótulo e divisores, itens de 48px, rodapé fixo com usuário e Sair visíveis (safe-area), scroll interno no meio.
- Bottom-nav: colunas iguais, ícone 22px + rótulo 12px sem truncar, alvo >=48px, safe-area, ativo neutro elevado + ícone no acento.
- Header: logo + nome da empresa sem quebrar, ações à direita com 8px; abaixo de 390px o chip do plano vira ícone + percentual e "Agenda" vira só ícone com aria-label.
- Botão flutuante: não sobrepor bottom-nav nem CTAs (pb suficiente no main).
- Sem scroll horizontal no body.

Commit: "fix(owner): indicador de ativo e mobile".

---

## ETAPA B2: Assistente (chat, criação assistida e envio)

ANTES DE EDITAR, investigue e mostre plano curto:
- Backend: tipos de insight existentes, o que POST /v1/intelligence/insights/:id/execute faz em cada tipo e o formato de actionPayload. Endpoints de criação para combos, pacotes, cupons e preço, e se as telas aceitam pré-preenchimento.
- Erro "Evolution API (HTTP 400)": descubra qual número é enviado e como é normalizado (esperado 55 + DDD + 9 dígitos). Relate a causa raiz. Os telefones de teste parecem estar sem 55 ou sem o 9.
- De onde vem o nome "Copiloto IA de Gestão da **Daniel Carvajal**" (stream-business-copilot.use-case.ts). Se a correção for pequena no backend-saaS, mostre o diff e pergunte antes de aplicar.
- Verifique se há lib de markdown. Se não, escreva um renderizador mínimo e seguro (negrito, itálico, listas, quebras de linha, links), sem dependência e sem dangerouslySetInnerHTML.

1) Identidade: saudação e persona usam o nome da EMPRESA (session.company.companyName), ex.: "Olá! Como posso ajudar o Tapa no Corte hoje?". Use "Assistente" como nome visível.

2) Layout de chat (/owner/copiloto)
- Vazio: hero centralizado (sparkle em tile neutro com acento, saudação, subtítulo), composer grande centralizado e, abaixo, abas Perguntar / Criar / Analisar.
- Após a primeira mensagem: transição suave (respeite reduced-motion) para modo conversa: coluna centralizada (~768px) com scroll próprio, mensagens novas embaixo com auto-scroll (sem forçar se o usuário rolou para cima, com botão "ir para o fim"), composer sticky na base (safe-area). Abas viram chips compactos acima do composer.
- Usuário: bolha neutra elevada à direita. Assistente: sem bolha, avatar sparkle pequeno, nome "Assistente", markdown renderizado. Indicador "digitando", botão Parar, por resposta: Copiar e Gerar novamente. Erro com "Tentar de novo".
- Composer: textarea autoajustável (Enter envia, Shift+Enter quebra), botão enviar redondo em acento sólido, contador só perto de 2000, anel de foco no acento com brilho sutil. Limpar conversa com confirmação. Histórico preservado ao navegar.
- Visual de IA elegante: um acento, sem gradientes coloridos, sem cor da mesma família em fundo e texto.

3) Aba Criar: cards neutros; tag do módulo com StatusDot neutro + texto; métrica à direita; chips de filtro por módulo com contagem; CTA "Criar com o Assistente" outline (nunca 19 botões sólidos); "Dispensar" terciário.

4) Criação assistida ao clicar numa oportunidade: painel lateral (drawer à direita >=lg, tela cheia no mobile) com resumo, rascunho editável e mini-conversa com contexto do insight.
a) Insights que enviam mensagem: lista de destinatários (nome, telefone formatado, validação), textarea editável, ajustes rápidos ("Mais curta", "Mais amigável", "Convidar para agendar"), campo "Peça ao Assistente para ajustar" via streaming com Desfazer. Pré-checagem: instância WhatsApp conectada e número válido; normalize para 55+DDD+número; se faltar DDI ou o 9, avise e não envie. "Enviando…" com bloqueio de duplo clique. Ao concluir: resumo (enviadas / puladas por cota / falhas por número) e "Ver no Inbox".
b) Insights de criação (combo, pacote, cupom, preço): o Assistente propõe os campos; "Abrir formulário preenchido" leva à tela existente com pré-preenchimento (query ou state). Só chame endpoint de criação direto se existir e estiver verificado. Se não aceitar pré-preenchimento, mostre rascunho com "Copiar" e abra o formulário. Diga no resumo qual caminho foi possível por tipo.
c) Demais (estoque, alinhamento com profissional): ação existente, "Marcar como feito" (se execute suportar) ou Dispensar.
d) Erros humanos: "Não conseguimos enviar para este número. Confira se tem DDD e 9 dígitos", com "Detalhes técnicos" expansível. Mantenha a mensagem do 402 (cota).

5) Sem PIN visual. NÃO envie mensagens reais para clientes. Para testar o envio, pergunte qual número de teste usar; sem resposta, valide só a normalização e o bloqueio por número inválido, e diga que o envio real não foi testado.

Commit: "feat(owner): assistente chat e criacao assistida". Resumo com causa raiz do 400, o que cada tipo de insight consegue fazer e pendências de backend.

---

## ETAPA D2: GSAP em todo o painel, movimento mais suave

A Etapa D (fa9bba6) já existe; refatore em cima dela.

ANTES DE EDITAR: leia a skill emil-design-eng e mostre plano curto: telas e componentes que ganham movimento, o que fica sem movimento, impacto no bundle.

1) Camada global
- Carregue gsap e @gsap/react uma vez no OwnerShell (via lib/motion.ts), valendo em /owner/**. Remova imports duplicados por tela.
- Componente PageMotion no shell: a cada troca de rota anima o conteúdo e os elementos marcados por atributo.
- Atributos: data-motion="stagger", "bar" (scaleX/scaleY), "count" (count-up), "list" (só as 10 primeiras linhas), "fade".
- Marque todas as telas: Dashboard Executivo, Financeiro, Clientes, Serviços, Produtos e Estoque, Equipe, Relatórios, Configurações, Inbox, Recepcionista IA, Inteligência, Assistente, Pagamento Online. Liste o que foi marcado por tela.

2) Suavidade
- expo.out para entradas, power2.inOut para barras e progressos. Sem elastic/bounce.
- Cards e blocos: 400–500ms, deslocamento 12–16px, scale 0.985 a 1.
- Gráficos, barras, contadores: 600–900ms, atraso inicial 100ms.
- Stagger 50–70ms com sobreposição entre seções.
- Menus, popovers, modais: abrir 220–260ms, fechar 140ms. Drawers 300ms expo.out. Overlay fade 200ms. Ajuste as classes motion-* em globals.css (cubic-bezier 0.16, 1, 0.3, 1).
- Hover: 150–200ms em transform e box-shadow; cards clicáveis sobem 1–2px; botões afundam 1px no active.
- Troca de abas e filtros: crossfade 200ms.

3) Regras
- reduced-motion desliga tudo.
- Só transform e opacity (e box-shadow em hover). Nunca width, height, top, left, margin (exceção: strokeDashoffset em SVG ou clip-path nos gráficos).
- Roda só na primeira exibição; polling, atualização de dados e filtro não reiniciam. Rota já visitada: entrada de 200ms.
- Sem flash de conteúdo invisível: estado inicial só após hidratação, com fallback visível.
- SEM movimento: grade da agenda, cards de agendamento, mudança de dia/semana, tabelas com mais de 10 itens, inputs, toasts, hover de itens de menu (só cor).
- Header e sidebar: menus e popovers por CSS (data-starting-style/ending-style); GSAP só na entrada inicial do shell (sidebar fade + 8px da esquerda, header fade, uma vez por sessão).

3b) Dashboard Executivo: gráficos específicos (a tela que mais quero animada). Mapeie os componentes reais (sparklines dos 3 KPIs, "Receita acumulada" com duas áreas, medidor "Meta mensal", barras de "Faturamento mensal", receita diária, ranking de equipe) e anime só na primeira exibição:
- Sparklines: linha se desenha da esquerda para a direita em 800ms (power2.inOut); a área entra com fade após 300ms.
- Receita acumulada: as duas áreas se revelam da esquerda para a direita (clip-path) em 1000ms, linha do mês atual 150ms depois da do mês passado. Eixos e grades entram com fade primeiro. "R$ 4.245" com count-up. Tooltip com fade de 120ms.
- Meta mensal: arco preenche do início até o valor em 900ms, porcentagem com count-up junto. Acima de 100%, o arco termina em 100% e o excedente aparece só no número.
- Faturamento mensal: barras crescem de baixo (scaleY, origin-bottom), stagger 60ms, 700ms cada; a do mês atual por último.
- KPIs: fade + 14px + scale 0.985, stagger 60ms; setas de variação com fade de 200ms após o número.
- "Atualizado: …" e botões: sem animação.
Corrija também neste dashboard:
- Valores em R$ em monoespaçada: troque por tabular-nums.
- Barras de "Faturamento mensal" 3D com gradiente: planas, cantos de 4px na ponta, acento (mês atual) e neutro (anteriores).
- Medidor com 4 cores: um único acento, trilho neutro, marcadores textuais (Início, Em evolução, Quase lá, Meta batida).
- "Receita acumulada": mês atual no acento, mês passado em cinza neutro (não roxo).
- Botões sólidos de acento: "Definir meta" vira outline.

4) Verificação: tsc, build, tamanho do JS por rota antes e depois. Verifique no navegador se possível (reduced-motion, CPU 4x, navegação entre rotas sem flash). Se o Chrome DevTools ainda estiver bloqueado, diga e pare por aí.

Commit: "feat(owner): gsap global e movimento mais suave".
