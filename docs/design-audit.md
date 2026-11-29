# Auditoria de UI/UX — painel do dono

**Escopo:** rotas sob `app/(owner)/owner/**` (`/owner/**`), compartilhamentos utilizados por elas; sem Landing e sem Super-Admin. Leitura estática do código em 28/11/2026. Não alterei código. A análise de 1366/768/390 px é inferida de breakpoints/classes, não validada em navegador nesta auditoria.

## 1. Arquitetura de layout

| Camada | Arquivo / evidência | Onde é renderizada |
| --- | --- | --- |
| Root layout | `app/layout.tsx:3-4,46-50` | Envolve a aplicação toda com `ThemeProvider` externo a `LocaleProvider`; também inclui fonte/estilos globais. |
| Providers de tema e idioma | `lib/theme-context.tsx:98-150`; `lib/i18n/locale-context.tsx:39-83` | Providers globais; o shell lê `useTheme()` e aplica modo/paleta em `app/(owner)/_components/owner-shell.tsx:517,525,743-752`. |
| Layout do dono / autenticação | `app/(owner)/layout.tsx:3-18` | `AuthGuard(requiredRole="OWNER")` envolve `OwnerShell`; portanto aplica-se a todas as páginas no route group, incluindo subrotas `/owner/**`. |
| Shell / header | `app/(owner)/_components/owner-shell.tsx:757-795` | Barra sticky de 56 px com empresa/nota, criação rápida, tema, notificações e perfil; compartilhada por todas as rotas owner. |
| Sidebar desktop | `owner-shell.tsx:908-1040` | Fixa abaixo do header (`lg:top-14`, `lg:bottom-0`, `lg:z-30`); largura recolhida/aberta refletida no padding do conteúdo (`1043-1047`). Logout fica no rodapé (`1026-1038`). |
| Drawer de navegação | `owner-shell.tsx:796-906` | Menu fixo em viewport abaixo de `lg`, overlay `z-50`; tem logout e avatar do usuário. |
| Bottom navigation | `owner-shell.tsx:1055-1086` | Só abaixo de `lg`, fixa embaixo com `z-40`, seis colunas e safe-area. |
| Conteúdo | `owner-shell.tsx:1049-1051` | `<main>` envolve a página; padding responsivo. Agenda recebe altura/overflow diferentes (`748-750`, `1049`). |
| Floating IA e drawer | `owner-shell.tsx:1088-1105` | `Toaster`, botão flutuante e drawer de IA são montados uma vez ao final do shell; botão usa callback para abrir drawer. O drawer usa overlay `z-50` (`owner-shell.tsx:374-377`). |
| Floating button | `components/ui/floating-assistant-button.tsx:21-23,118` | Renderizado no OwnerShell para todas as páginas owner; `fixed`, 48×48, `z-40`, inicialmente ancorado por coordenadas. |
| Página raiz do dono | `app/(owner)/owner/page.tsx` | Rota `/owner`; conferir redirects/comportamento do arquivo antes de tratar como dashboard. Dashboard executivo explícito em `/owner/dashboard`. |

## 2. Cores e tokens

**Inventário mecânico** de ocorrências nas fontes `.ts/.tsx/.css` de `app/(owner)` (código e CSS de impressão, excluídos compartilhamentos globais de `components/ui`). Foram encontradas **1.059 ocorrências de utilitários cromáticos enumerados** e **129 literais hex (70 hex distintos)**. A lista completa por classe e contagem está no inventário abaixo; a lista de hex distintos aparece depois. Classes sem sufixo de paleta (ex.: `bg-surface`, `text-ink`, `bg-accent`) usam tokens semânticos, mas grande parte dos estados e componentes codifica cores diretamente.

### Classes Tailwind cromáticas por contagem

| Classe | Ocorrências |
| --- | ---: |
| `bg-amber-400` | 3 |
| `bg-amber-400/95` | 1 |
| `bg-amber-500` | 7 |
| `bg-amber-500/10` | 22 |
| `bg-amber-500/12` | 4 |
| `bg-amber-500/15` | 10 |
| `bg-amber-500/20` | 1 |
| `bg-amber-500/5` | 7 |
| `bg-amber-600/15` | 1 |
| `bg-black` | 2 |
| `bg-black/50` | 1 |
| `bg-black/60` | 15 |
| `bg-blue-500/10` | 5 |
| `bg-blue-500/5` | 1 |
| `bg-emerald-100` | 2 |
| `bg-emerald-400` | 6 |
| `bg-emerald-50` | 1 |
| `bg-emerald-500` | 21 |
| `bg-emerald-500/10` | 39 |
| `bg-emerald-500/12` | 4 |
| `bg-emerald-500/15` | 23 |
| `bg-emerald-500/20` | 7 |
| `bg-emerald-500/5` | 12 |
| `bg-emerald-500/60` | 1 |
| `bg-emerald-500/8` | 1 |
| `bg-emerald-500/90` | 1 |
| `bg-emerald-600` | 8 |
| `bg-emerald-600/15` | 1 |
| `bg-emerald-700` | 7 |
| `bg-indigo-500` | 1 |
| `bg-purple-500/10` | 2 |
| `bg-red-500` | 2 |
| `bg-red-500/10` | 8 |
| `bg-red-500/12` | 2 |
| `bg-red-500/5` | 1 |
| `bg-rose-500` | 2 |
| `bg-rose-500/10` | 21 |
| `bg-rose-500/12` | 2 |
| `bg-rose-500/15` | 4 |
| `bg-rose-500/20` | 1 |
| `bg-rose-500/5` | 10 |
| `bg-rose-500/8` | 1 |
| `bg-rose-500/80` | 1 |
| `bg-rose-600` | 1 |
| `bg-sky-500` | 1 |
| `bg-sky-500/10` | 1 |
| `bg-sky-500/12` | 2 |
| `bg-sky-500/15` | 1 |
| `bg-sky-500/5` | 1 |
| `bg-sky-600` | 1 |
| `bg-sky-700` | 1 |
| `bg-slate-300` | 1 |
| `bg-slate-400` | 3 |
| `bg-slate-500` | 1 |
| `bg-slate-500/10` | 7 |
| `bg-slate-500/15` | 2 |
| `bg-slate-700` | 1 |
| `bg-slate-700/85` | 1 |
| `bg-slate-800` | 1 |
| `bg-slate-900` | 2 |
| `bg-slate-900/75` | 1 |
| `bg-slate-950` | 2 |
| `bg-slate-950/55` | 2 |
| `bg-slate-950/75` | 1 |
| `bg-slate-950/80` | 1 |
| `bg-violet-500` | 2 |
| `bg-violet-500/12` | 1 |
| `bg-violet-500/15` | 1 |
| `bg-violet-500/5` | 1 |
| `bg-white` | 4 |
| `bg-white/10` | 2 |
| `bg-white/5` | 2 |
| `bg-white/8` | 1 |
| `border-amber-400` | 1 |
| `border-amber-400/40` | 1 |
| `border-amber-500/20` | 5 |
| `border-amber-500/25` | 4 |
| `border-amber-500/30` | 15 |
| `border-amber-500/35` | 2 |
| `border-amber-500/40` | 2 |
| `border-amber-500/50` | 1 |
| `border-amber-500/60` | 1 |
| `border-amber-600` | 1 |
| `border-blue-500/20` | 2 |
| `border-blue-500/30` | 1 |
| `border-emerald-500` | 14 |
| `border-emerald-500/20` | 16 |
| `border-emerald-500/25` | 9 |
| `border-emerald-500/30` | 24 |
| `border-emerald-500/35` | 2 |
| `border-emerald-500/40` | 3 |
| `border-emerald-500/50` | 1 |
| `border-emerald-500/60` | 2 |
| `border-emerald-700/40` | 1 |
| `border-purple-500/20` | 1 |
| `border-purple-500/30` | 1 |
| `border-red-200` | 1 |
| `border-red-500/30` | 7 |
| `border-red-500/40` | 1 |
| `border-red-500/50` | 1 |
| `border-rose-500` | 1 |
| `border-rose-500/20` | 7 |
| `border-rose-500/25` | 3 |
| `border-rose-500/30` | 15 |
| `border-rose-500/35` | 1 |
| `border-rose-500/40` | 2 |
| `border-sky-500/20` | 1 |
| `border-sky-500/25` | 1 |
| `border-sky-500/30` | 2 |
| `border-slate-200` | 1 |
| `border-slate-300` | 1 |
| `border-slate-500/20` | 5 |
| `border-slate-500/30` | 1 |
| `border-slate-800` | 2 |
| `border-violet-500/25` | 1 |
| `border-violet-500/40` | 1 |
| `border-white/10` | 2 |
| `border-white/15` | 1 |
| `border-white/20` | 1 |
| `dark:bg-amber-500/10` | 1 |
| `dark:bg-emerald-500/10` | 1 |
| `dark:bg-emerald-900` | 1 |
| `dark:bg-emerald-950` | 1 |
| `dark:bg-rose-500/10` | 1 |
| `dark:border-amber-400/35` | 1 |
| `dark:border-emerald-400/35` | 1 |
| `dark:border-red-500/30` | 1 |
| `dark:border-rose-400/35` | 1 |
| `dark:text-amber-200` | 2 |
| `dark:text-amber-300` | 18 |
| `dark:text-amber-400` | 19 |
| `dark:text-blue-400` | 1 |
| `dark:text-emerald-200` | 1 |
| `dark:text-emerald-300` | 16 |
| `dark:text-emerald-400` | 56 |
| `dark:text-emerald-50` | 1 |
| `dark:text-purple-400` | 1 |
| `dark:text-red-300` | 2 |
| `dark:text-red-400` | 8 |
| `dark:text-rose-300` | 6 |
| `dark:text-rose-400` | 35 |
| `dark:text-sky-300` | 3 |
| `dark:text-sky-400` | 3 |
| `dark:text-violet-300` | 1 |
| `dark:text-violet-400` | 2 |
| `fill-amber-400` | 5 |
| `fill-amber-500` | 2 |
| `fill-rose-500` | 1 |
| `ring-amber-400/30` | 1 |
| `ring-amber-600/30` | 1 |
| `ring-emerald-500/20` | 2 |
| `ring-emerald-500/25` | 3 |
| `ring-emerald-500/50` | 1 |
| `ring-slate-300/30` | 1 |
| `ring-slate-700` | 1 |
| `ring-slate-700/50` | 1 |
| `text-amber-400` | 7 |
| `text-amber-500` | 24 |
| `text-amber-600` | 17 |
| `text-amber-700` | 19 |
| `text-amber-800` | 4 |
| `text-blue-500` | 5 |
| `text-blue-600` | 1 |
| `text-emerald-400` | 1 |
| `text-emerald-500` | 46 |
| `text-emerald-600` | 52 |
| `text-emerald-700` | 24 |
| `text-emerald-800` | 1 |
| `text-emerald-950` | 1 |
| `text-purple-500` | 1 |
| `text-purple-600` | 1 |
| `text-red-400` | 1 |
| `text-red-600` | 9 |
| `text-red-700` | 2 |
| `text-rose-500` | 40 |
| `text-rose-600` | 36 |
| `text-rose-700` | 6 |
| `text-sky-500` | 1 |
| `text-sky-600` | 2 |
| `text-sky-700` | 4 |
| `text-slate-100` | 2 |
| `text-slate-200` | 1 |
| `text-slate-300` | 2 |
| `text-slate-400` | 6 |
| `text-slate-500` | 7 |
| `text-slate-950` | 14 |
| `text-violet-600` | 2 |
| `text-violet-700` | 1 |
| `text-white` | 26 |

**Hex (distintos, contagem por ocorrência):** `#005C4B` (1), `#0092AD` (1), `#00A8C6` (2), `#06B6D4` (3), `#087655` (1), `#087E96` (2), `#0B141A` (1), `#0E7490` (1), `#0F172A` (10), `#0F766E` (3), `#10B981` (6), `#131B2E` (1), `#134E4A` (1), `#1647B8` (1), `#1D4ED8` (1), `#1E293B` (3), `#1EBE5D` (1), `#20BD5A` (1), `#2563EB` (2), `#25D366` (16), `#334155` (3), `#3730A3` (1), `#3B82F6` (4), `#4338CA` (1), `#5220B1` (1), `#53BDEB` (1), `#5EEAD4` (2), `#64748B` (2), `#67E8F9` (2), `#68E4BC` (1), `#6EE7F4` (1), `#7BA8FF` (1), `#7C3AED` (3), `#8B5CF6` (3), `#8CECCF` (1), `#92400E` (1), `#93C5FD` (1), `#96B9FF` (1), `#99F6E4` (1), `#9A3412` (1), `#A1F3FA` (1), `#A5B4FC` (1), `#A5F3FC` (1), `#A71137` (1), `#AEBAC1` (1), `#B290FF` (1), `#B91C1C` (1), `#BE123C` (1), `#C2410C` (1), `#C4B5FD` (2), `#C7D2FE` (1), `#CBADFF` (1), `#CBD5E1` (4), `#D97706` (1), `#E11D48` (1), `#E2E8F0` (2), `#E9EDEF` (1), `#EC4899` (2), `#EF4444` (1), `#F1F5F9` (1), `#F43F5E` (1), `#F59E0B` (4), `#F8FAFC` (1), `#FBBF24` (1), `#FDA4AF` (1), `#FDBA74` (1), `#FDE68A` (1), `#FED7AA` (1), `#FF8CAA` (1), `#FFABBF` (1).

O script inclui as grafias exatas que aparecem no código; `dark:` é variante de classe. As famílias mais frequentes são `text-emerald-*` (199 ocorrências), `text-rose-*` (123), `text-amber-*` (110), `bg-emerald-*` (137), `border-emerald-*` (73), `bg-amber-*` (57) e `bg-rose-*` (44). Classes sem sufixo cromático em Tailwind (ex.: `bg-surface`, `text-ink`) não estão nessa contagem; são tokens definidos em `app/globals.css`.

- **Família usada em fundo e texto:** emerald, rose, amber, red, blue, sky, slate, violet e white têm uso de fundo e texto. Há pares diretos por status, por exemplo `bg-emerald-500/10` + `text-emerald-700 dark:text-emerald-300` em WhatsApp, além de rosa/vermelho em erros. Isso não garante contraste AA: alfa de fundo e tema mudam a cor composta.
- **Sem tokens/variáveis:** há utilitários de paleta (`bg-emerald-500`, `text-rose-600`, etc.) e hex inline (notavelmente WhatsApp `#25D366`, `#0F172A`, paletas dos gráficos e preview do booking) misturados a `--status-*`, `--surface-*`, `--ink-*`, `--accent-*`. Exemplos: `app/(owner)/owner/whatsapp/page.tsx:454,617,983`; `app/(owner)/_components/revenue-charts.tsx:9-30`; `app/(owner)/owner/booking-link/page.tsx:43,335`. CSS de impressão define paleta própria, intencionalmente isolada (`finance-print.css:27-35`, `receipt-print.css:41-53`).
- **Fundo/texto desalinhados:** `owner-shell.tsx:1032` combina hover `hover:text-white` com fundo `hover:bg-subtle`, sem garantir que o fundo seja escuro; `1071` repete `hover:text-white` na navegação mobile. Sob tema claro isso pode apagar o rótulo. Os alertas com fundo translúcido e texto de tom semelhante precisam auditoria de contraste por tema.

## 3. Duplicações e redundância

### Logo/avatar da empresa

Logo/avatar da empresa aparece em **3 pontos de renderização no escopo owner**: header global via `CompanyAvatar` (`app/(owner)/_components/owner-shell.tsx:771`), preview público via `CompanyAvatar` (`app/(owner)/owner/booking-link/page.tsx:447`) e relatório financeiro de impressão via `<img>` (`app/(owner)/_components/finance-print-report.tsx:131-133`). Assim, `CompanyAvatar` é reutilizado em 2 locais; a terceira renderização tem markup próprio. Logo/avatars são editáveis em Configurações (`_components/settings-panel.tsx:221,275`). Avatar pessoal do dono é separado, renderizado no header, drawer e sidebar (`owner-shell.tsx:788-791,1002-1008`), não é logo da empresa.

### Pontos de entrada de IA

1. Botão flutuante em todas as rotas owner → Copiloto contextual (`owner-shell.tsx:1091-1105`; botão em `components/ui/floating-assistant-button.tsx:118`).
2. Ação “Perguntar ao Copiloto” na inteligência/dash (`owner/intelligence/page.tsx:362-366`), abre via evento global (`owner-shell.tsx:630-637`).
3. IA em Clientes > churn: “Analisar Motivos” e “Gerar Mensagem com IA” (`owner/clients/churn/page.tsx:71,75,631,648`).
4. IA da Recepcionista/WhatsApp: aba operacional e controles em `owner/whatsapp/page.tsx:481,718-738`; configuração e simulador em `owner/settings/whatsapp/page.tsx:567-624,900-909`.
5. Ações assistidas contextuais em outras telas: relatório de agenda (`_components/agenda-report-panel.tsx:668`), satisfação (`_components/satisfaction-settings.tsx:277`), cadastro/perfil de equipe (`_components/team-panel.tsx:262`; `collaborator-profile/overview-bento-tab.tsx:612`), cadastro de horário (`owner/appointments/restore/page.tsx:635`), booking link (`owner/booking-link/page.tsx:370,528`), cliente (`owner/clients/[id]/page.tsx:444`) e recebimentos (`_components/receipt-dialog.tsx:559`). Esses são botões locais ou indicadores Sparkles, não necessariamente lançam o mesmo Copiloto.

**Problema de arquitetura de informação:** “Copiloto”, “IA da Recepcionista” e ações pontuais de geração/análise aparecem no mesmo painel sem distinção consistente entre assistência transversal, automação operacional e IA generativa. Recomendo rotular finalidade e escopo no próprio ponto de entrada.

### “Novo/Nova …” redundante

- Criação rápida no header oferece agendamento, bloqueio, venda, cliente e conta a pagar (`owner-shell.tsx:99-155,779-780`), além dos botões próprios nas páginas. Em Agenda, “Novo agendamento” local (`components/ui/agenda-workspace.tsx:1187`) duplica o atalho global; em Financeiro, “Nova venda” local (`_components/finance-panel.tsx:455-462`) duplica a criação global; Clientes e Estoque também têm CTAs locais (`owner/clients/page.tsx:400`, `owner/inventory/suppliers/page.tsx:149`, `inventory/purchase-orders/page.tsx:273`, `services/packages/page.tsx:201`). O atalho global pode continuar como affordance consistente, mas CTAs da própria página devem ser a primária e evitar competição visual.
- Há rótulo+CTA+instrução vazia+modal repetindo “Nova Ordem de Compra” em `owner/inventory/purchase-orders/page.tsx:273,282,351,358`; o texto vazio é útil apenas enquanto lista vazia.
- Categorias de serviços/estoque mostram CTA de criação e título de modal quase idênticos (`owner/services/categories/page.tsx:103,197`; `owner/inventory/categories/page.tsx:102,196`). Verificar se título do modal deve indicar ação ou formulário.

### Informação repetida na mesma tela

- **Fila de Espera:** a agenda tem widget na sidebar auxiliar com título e CTA (`components/ui/agenda-workspace.tsx:1099-1116`) e outro botão “Fila de Espera” no toolbar da agenda (`1173-1180`), ambos abrem `SmartWaitlistDrawer` (`1337-1342`). É repetição de entrada/conceito na mesma tela, embora em breakpoints distintos um deles possa não aparecer.
- **Valores em modal:** operações de despesas exibem quantidade × valor unitário e total calculado (`_components/finance-operation-dialog.tsx:207-221`), correto como feedback. Liquidação apresenta período/revisão, detalhes de descontos e total líquido (`231-242`): confirmar se o `FinanceDeductionDetails` repete valores que a linha “Líquido a pagar” resume. Exclusão repete descrição/valor e texto de impacto (`245-254`), risco de redundância menor. A auditoria estática não consegue decidir se os dados são literalmente duplicados para cada operação sem fixture real.
- **Nome do dashboard:** grupo da sidebar “Visão executiva” + item “Dashboard executivo” (`owner-shell.tsx:641-643`), e no conteúdo eyebrow “Visão geral” + título “Dashboard executivo” (`owner-executive-dashboard.tsx:149-151`). Há três nomes para o mesmo destino/conteúdo; alinhar um nome de navegação e um título de página.

## 4. Bugs e camadas de desenvolvimento

### Botão flutuante de IA

- É `position: fixed`, começa na coordenada próxima ao canto inferior direito com deslocamento de 112 px (`floating-assistant-button.tsx:9-10,44-48,118`), mas salva coordenadas absolutas em `localStorage` e permite arrastar (`:6,31-34,54-95`). Em resize apenas limita a posição atual ao viewport (`:36-41`); em mudança de orientação/viewport a posição antiga pode ser reajustada de forma abrupta. A mesma posição persistida se mantém entre telas, portanto não existe ancoragem semântica ao conteúdo nem zona livre específica por rota.
- Montado dentro do OwnerShell (`owner-shell.tsx:1091`), tem `z-40`; header e bottom-nav também são `z-40` (`:757`, `1058`). O drawer da IA e menu mobile são `z-50` (`:374`, `798`). Há conflito de camada com navegação fixa: no mobile, a posição pode cobrir toolbar, FAB ou a bottom-nav; no desktop, pode cobrir botões/conteúdo e pode se sobrepor ao logout no rodapé da sidebar quando arrastado para a esquerda/baixo. `touch-none` também desativa rolagem nativa iniciada sobre o botão (`floating-assistant-button.tsx:118`).
- A agenda do dono usa `h-dvh overflow-hidden` no shell (`owner-shell.tsx:748-750`) e conteúdo `overflow-hidden` (`:1049`); calendário tem scroll interno (`agenda-workspace.tsx:1150-1153,1220`). Isso reduz a área de conteúdo e torna a sobreposição do botão especialmente provável. Como o botão é `fixed`, `overflow-hidden` sozinho não prova clipping; investigar um ancestral que crie containing block/stacking context antes de atribuir o bug a um pai específico. O código atual aponta primeiro para posição global persistida + camadas concorrentes, não para um container comprovadamente transformado.
- Correção proposta: prender o botão a uma zona responsiva calculada (safe area e nav), manter bounds no resize/orientation, padronizar layer acima do conteúdo mas abaixo de modais, e impedir que o usuário o solte sobre ações críticas; considerar portal direto em `body` se DevTools comprovar clipping/containing block. Preservar drag apenas se for requisito de produto.

### Indicador de desenvolvimento Next.js e “Sair”

`next.config.ts` não define `devIndicators`, então vale o default da versão instalada. A documentação local da versão em `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/devIndicators.md:6-22` diz que o indicador de rota em desenvolvimento é on-screen e o default é `bottom-left`. O logout fica no rodapé da sidebar desktop (`owner-shell.tsx:1026-1038`), também no quadrante inferior esquerdo: a colisão observada é plausível no dev, e é chrome externo do Next, não componente da aplicação. Não esconder o indicador para mascarar; ajustar sua posição no config (`next.config.ts`) para um canto livre ou reservar espaço no logout conforme o layout final. Confirmar visualmente em dev com viewport desktop.

## 5. Inconsistências de componentes

- **Checkbox vs switch:** checkbox nativo aparece no formulário financeiro (`_components/finance-operation-dialog.tsx:225-227`) e no configurador de IA (`owner/settings/whatsapp/_components/guided-ai-configurator.tsx:628`); controles de liga/desliga usam abstração `toggle`/switch em configurações (`_components/settings-panel.tsx:616` e comentários de `owner/settings/whatsapp/page.tsx:567`). Checkbox é apropriado para seleção/recorrência; booleano de ativação deve usar switch acessível de forma consistente. Confirmar semântica e `role`/label de todos os switches.
- **Segmented controls:** agenda usa quatro views em grid de quatro colunas no mobile, flex a partir de `sm`, `aria-pressed` (`components/ui/agenda-workspace.tsx:1165-1167`); dashboard usa group de período (`owner-executive-dashboard.tsx:153+`); nova comanda usa tabs segmentadas (`owner/finance/orders/new/page.tsx:904`). Aparência/altura/estado ativo e semântica não parecem centralizados; a agenda usa 12 px (`text-xs`) enquanto controles menores usam 11 px.
- **Monoespaçada em dinheiro:** usada em valores financeiros (`_components/finance-panel.tsx:466,484,642`) e detalhes de comissão (`owner/finance/commissions/_components/commission-detail-drawer.tsx:374,428`). `tabular-nums` já aparece sem `font-mono` em vários locais. Para moeda, preferir números tabulares sem atribuir estética de código; manter monoespaço apenas em identificadores/códigos.
- **Fontes abaixo de 12 px:** existem classes `text-[9px]`, `text-[10px]`, `text-[11px]` e `text-xs` (12 px). Exemplos explícitos: aniversário `birthdays/page.tsx:280`; dashboard executivo `_components/executive-kpis-section.tsx:188-199`; resumo da agenda `agenda-workspace.tsx:1009`; tabela/modal de comissões `commission-detail-drawer.tsx:374,388`. Baixo contraste e zoom podem prejudicar leitura; 9-10 px é inadequado para conteúdo operacional/status.
- **Bordas e raios:** padrões variam entre `rounded-lg/xl/2xl`, `border-border-subtle/strong`, borda de status direta (`emerald/rose/amber-500/20–60`), e bordas removidas em cards de módulos; modal genérico `rounded-2xl` (`_components/owner-modal.tsx:10,30`), diálogos de finanças `rounded-2xl` (`finance-operation-dialog.tsx:159`), alguns controles `rounded-full` (`services-panel.tsx:1140`). Consolidar por tipo/elevação e documentar exceções de gráfico/preview. Há regra `shadow-xs` frequente coexistindo com sombras arbitrárias nos cards (`finance-panel.tsx:448`).

## 6. Inconsistências de dados e semântica

- **“Total Recebido” vs “Total no Meio”:** na página de Financeiro, o primeiro é soma de `comandasTotals.paidCents` das comandas filtradas (`_components/finance-panel.tsx:338-355,479-487`); o segundo é a soma de `summary.collections.paidByMethod` (`:357-379,640-645`). Podem divergir por janela, filtros, origem de cobranças ou contrato de API. A UI não explica escopo; não afirmar erro de cálculo até confrontar contratos e regras de inclusão. Exibir mesmo período/filtro e definir se ambos incluem Pix, clube e lançamentos de terceiros.
- **“Economia L0 1,9%”:** `owner-executive-dashboard.tsx:139-142` apresenta número API `data.ai.l0SavingsPercent` como “Economia L0”. “L0” é termo interno sem explicação; valor de percentual sugere uma economia sem base/denominador visível. Precisamos saber a definição e se é percentual efetivamente economizado ou eficiência estimada.
- **Rótulos “—”:** usados como fallback de vazio, dado ausente e estado de carregamento. Agenda exibe `—` durante loading (`agenda-workspace.tsx:1010`); relatórios e drilldowns usam para ausência de dado ou denominador zero (`finance-report-data.ts:86,192`; `finance-drilldown.tsx:104`). Isso colapsa “carregando”, “sem dado”, “não aplicável” e “zero”; distinguir skeleton/loading, vazio e indisponível. Listas extensas também em `executive-kpis-section.tsx:186-199` e `commission-detail-drawer.tsx:464`.

## 7. Acessibilidade e contraste

- Base global define `:focus-visible` e ajuste dentro do dashboard (`app/globals.css:611-620`); ainda assim, floating assistant remove outline (`floating-assistant-button.tsx:118` `focus-visible:outline-none`) sem ring alternativo visível. Há controles em shell sem `focus-visible` explícito (`owner-shell.tsx:760-768`); verificar se recebem estilo global efetivo.
- Muitos estados dependem de cor; exemplo indicador WhatsApp é um ponto colorido `aria-hidden` sem rótulo textual associado no badge (`owner-shell.tsx:811-813,911-913`). Erros/status precisam ícone + texto ou `aria-label`, não apenas vermelho/verde/âmbar. Botões icon-only têm aria-label em vários pontos, mas fazer auditoria automatizada/manual do conjunto.
- **Contraste abaixo de AA ou suspeito:** não foi calculado em runtime; alvos prováveis são `text-ink-muted` em fundos sutis, `text-emerald-500`/`text-amber-500` sobre tintas de baixa opacidade, `text-[10px]` e `hover:text-white` em fundo sutil no tema claro (`owner-shell.tsx:1032,1071`). `dark:text-*` ajuda no tema escuro mas não corrige o tema claro. Medir pares compostos com as 5 paletas e modo claro/escuro antes de concluir conformidade numérica.
- Cursor: há seletor global de cursor para botões/links do sidebar (`owner-shell.tsx:803,908`) e agenda (`agenda-workspace.tsx:1134`), e muitos CTAs explícitos com `cursor-pointer`. Ocorrências sem cursor explícito incluem controles do header (`owner-shell.tsx:760-768,781-789`) e checkbox do modal (`finance-operation-dialog.tsx:226`); revisar elementos não cobertos pelo seletor global. Não marcar inputs textuais com pointer.
- Tamanho de alvos móveis no header geralmente 44×44 (`owner-shell.tsx:760-784`); o FAB 48×48 (`floating-assistant-button.tsx:118`). Alvos de toolbar de agenda usam 32 px (`agenda-workspace.tsx:1161-1162`) e podem ser menores que recomendável, sobretudo em toque.

## 8. Responsividade (previsão por código)

| Viewport | Agenda | Tabelas | Modais |
| --- | --- | --- | --- |
| **1366 px** | Sidebar fixa de 232 px reduz área do conteúdo; Agenda mostra calendário lateral de 13rem (15rem em `xl`) e conteúdo. A altura usa `100dvh`, scroll interno; proteger toolbar e calendário do FAB. Evidência: `owner-shell.tsx:1045-1050`; `agenda-workspace.tsx:1149-1158`. | Financeiro tem overflow horizontal (`finance-panel.tsx:777-778`); tabela continua legível se colunas mínimas mantiverem scroll interno. | Modal genérico até 72rem (ou 36rem) e altura 92dvh; confortável no desktop, mas não depender de viewport vertical sem scroll (`owner-modal.tsx:30-31`). |
| **768 px** | Ainda abaixo de `lg`: drawer/sidebar substitui sidebar persistente e bottom-nav fica ativa; agenda oculta calendário lateral e usa toolbar/filter mobile. O espaço horizontal fica apertado por header + seis atalhos na bottom-nav (`owner-shell.tsx:796-906,1055-1086`; `agenda-workspace.tsx:1153,1184`). | Espera-se scroll horizontal interno, não página inteira. Checar tabelas que não tenham wrapper explícito e ações no último campo. | `w-[min(94vw,...)]` deixa cerca de 722 px disponíveis; modal de 72rem poderia quase ocupar tela. Conteúdo precisa manter scroll e rodapé alcançável. |
| **390 px** | Toolbar pode quebrar linhas (`flex-wrap`), segmented control ocupa largura em quatro colunas; layout calendário em lista/grade tem scroll interno. FAB pode sobrepor nav de seis colunas ou botão “Novo”; testar safe area e altura curta. Evidência: `agenda-workspace.tsx:1158-1187,1220-1231`; bottom-nav `owner-shell.tsx:1058-1081`. | Exigir rolagem horizontal localizada e colunas-chave fixadas ou versão de cartões; não cortar totais/ações nem permitir overflow no body. Verificar views independentes, pois algumas tabelas não compartilham componente. | Modal usa 94vw e até 90/92dvh, com `overflow-y-auto` nos exemplos; teclado virtual pode reduzir altura e encobrir botões. Conferir scroll, foco preso, Escape, safe area e foco de retorno (`owner-modal.tsx:30`; `finance-operation-dialog.tsx:159`). |

## 9. Priorização (impacto × esforço)

| Prioridade | Problema | Impacto / esforço | Arquivos afetados | Correção proposta |
| --- | --- | --- | --- | --- |
| P0 | FAB pode cobrir conteúdo/navegação e persistir em zona ruim | Alto / médio | `components/ui/floating-assistant-button.tsx`; `app/(owner)/_components/owner-shell.tsx`; `app/globals.css` | Definir área segura por breakpoint/safe-area, z-index único entre shell/modal, bounds responsivos e regra de persistência; validar agenda e mobile. |
| P0 | Indicador dev colide com logout no rodapé desktop | Médio em dev / baixo | `next.config.ts`; `owner-shell.tsx` | Mover indicador para canto livre via `devIndicators.position` segundo docs instaladas; confirmar com layout aberto. |
| P1 | Totais “Recebido” e “no Meio” sem explicação e fontes diferentes | Alto financeiro / médio | `_components/finance-panel.tsx`; `lib/intelligence-api.ts` ou contrato endpoint correspondente | Confirmar escopo API, aplicar filtros/período equivalentes e rotular totais distintos. |
| P1 | Texto/contraste em status e hover pode falhar no tema claro | Alto / médio | `owner-shell.tsx`; `app/globals.css`; componentes com status | Substituir branco em hover por token de texto; medir pares AA para estados e tons em claro/escuro. |
| P1 | Baixo texto 9–11 px e alvos de 32 px na agenda | Médio / baixo | `agenda-workspace.tsx`; `executive-kpis-section.tsx`; relatórios/comissões | Subir conteúdo operacional para ≥12 px e alvos de toque para 44 px sem inflar densidade desktop. |
| P1 | `—` usado para loading, vazio e não aplicável | Médio / médio | `agenda-workspace.tsx`; `finance-report-data.ts`; `finance-drilldown.tsx`; KPIs | Definir estados distintos (skeleton, vazio, n/a) e usar fallback consistente. |
| P2 | Entradas redundantes para Fila de Espera, Novo, dashboard executivo | Médio / baixo | `components/ui/agenda-workspace.tsx`; `owner-shell.tsx`; `owner-executive-dashboard.tsx` | Consolidar CTAs e nomenclatura; manter atalho global somente se hierarquia visual preservar CTA contextual. |
| P2 | Sistema cromático mistura tokens e cores Tailwind/hex | Médio / médio | fontes em `app/(owner)`, `app/globals.css` | Migrar cores de estado para tokens semânticos; manter marca WhatsApp/gráficos como exceções documentadas. |
| P2 | Checkbox/switch e segmented controls não seguem padrão comum | Médio / médio | `settings-panel.tsx`; `finance-operation-dialog.tsx`; config WhatsApp; dashboard/agenda | Especificar semântica, altura, estado ativo, foco e aria; centralizar componentes comuns. |
| P3 | Avatar/branding duplicado ou sem fallback compartilhado | Baixo / baixo | `owner-shell.tsx`; `booking-link/page.tsx`; `finance-print-report.tsx` | Reutilizar componente de marca onde contextos permitirem e definir fallback consistente; preservar impressão. |

## 10. Perguntas em aberto (sem assumir contratos)

1. **Recebimentos:** qual endpoint/contrato define `summary.collections.paidByMethod` e qual define as comandas filtradas? Ambos devem representar o mesmo período, empresa, recebimento PIX e assinaturas do clube?
2. **Economia L0:** o que significa `l0SavingsPercent`, qual denominador/fórmula, e como o dono deve interpretar “L0”?
3. **Uso do plano:** a tela de configuração WhatsApp busca `usageRes` em `/v1/billing/usage` (`owner/settings/whatsapp/page.tsx:168-179`; `lib/intelligence-api.ts:175`). Qual produto/contrato origina esse uso e quais unidades/limites devem ser apresentados? Existe outra fonte exibida no shell?
4. **PIN:** o frontend valida formato 4–6 dígitos e confirmação antes do `POST /companies/me/security/pin` (`settings-panel.tsx:968-986`). O backend valida a senha atual, guarda hash/expiração e exige PIN também em qual ação de reabertura? Como o PIN é verificado no fluxo de uso?
5. **CTA de IA:** “Copiloto” global, IA de churn e Recepcionista IA são produtos separados? Quais ações devem abrir o mesmo painel e quais devem permanecer locais?
6. **Modal de liquidação:** `FinanceDeductionDetails` e `netPayable` repetem o mesmo valor bruto/descontos ou representam resumo + decomposição deliberados (`finance-operation-dialog.tsx:239-242`)?
7. **Logo/avatar:** o avatar fallback para `session.avatarUrl` quando `company.avatarUrl` está vazio é escolha de marca desejada ou confusão entre foto do usuário e identidade da empresa (`owner-shell.tsx:771`)?
8. **Indicador Next em dev:** prefere indicador no topo ou canto direito? Ele pode ocupar espaço de notificações/toasts nas rotas atuais?

## Resumo em 10 linhas

1. Todas as rotas owner herdam `AuthGuard` e o mesmo `OwnerShell`.
2. Tema e idioma são providos globalmente, mas cores semânticas coexistem com muitos valores diretos.
3. O logo da empresa surge no header e no preview de booking; avatar pessoal é outro dado.
4. A IA tem FAB global, Copiloto contextual e diversos pontos locais de IA.
5. A agenda oferece dois caminhos para abrir a mesma Fila de Espera.
6. CTAs globais “Novo” competem com ações primárias das páginas.
7. O FAB arrastável e persistido compartilha camada com navegação fixa e pode sobrepor conteúdo.
8. O indicador Next padrão bottom-left pode colidir com Sair no dev; o config não o reposiciona.
9. Totais financeiros e “Economia L0” exigem contrato e definição de produto antes de serem julgados incorretos.
10. Os maiores ganhos estão em posição segura do FAB, contraste, estados vazios/loading e padronização de controles.


## Refinamento das telas de Configurações, Equipe, Plano, Notificações e Ficha

Execução das Etapas 2–9 em commits separados (`etapa 2` a `etapa 9`). Foram extraídos os painéis de Horários, Dados de Clientes e Comunicação para `app/(owner)/_components/settings/`; `settings-primitives.tsx` centraliza Card, Field, Options, Save, Toggle e o mecanismo de gravação compartilhado. A Equipe recebeu cards compactos; Meu Plano ganhou entrada na navegação, resumo e faturas em lista; o popover de notificações oculta seções vazias; e a ficha do cliente usa fallback por telefone/nome.

**Bugs e causas:**
- Comunicação: a escolha do modelo era derivada de estado geral compartilhado, sem estado explícito da seleção; passou a usar estado dedicado para manter a escolha no formulário até salvar.
- Ficha do Cliente: `Appointment` não tem `clientId`; o menu sempre construía um id canônico enquanto clientes cadastrados usam UUID, e a ficha não buscava por telefone/nome. O link agora passa dados do agendamento e a ficha procura na base completa por telefone normalizado e depois nome.

**Componentes compartilhados criados:** `app/(owner)/_components/settings-primitives.tsx` (Card, Field, Options, Save, Toggle e contexto de salvamento). Componentes de cada seção foram extraídos para `_components/settings/`.

**Limitações registradas:** `billingPlanApi` não oferece ação para desfazer downgrade. O contrato frontend e backend disponível não confirma suporte a `Appointment.clientId`; portanto a persistência desse campo ficou pendente de extensão compatível da API. Na Etapa 8, os cartões de destaque no topo e o formato unificado com avatar não foram implementados; as notificações preservam os layouts de origem. Na Etapa 6 a API não fornece atributo de nível.

**Verificação visual:** o servidor local respondeu HTTP 200 em `/owner/settings`, mas o host de navegador usado pela captura/automação estava indisponível. Não foi possível conferir renderização em 390, 768 e 1280 px nem tema escuro/claro. Não declarar validação visual feita; classes responsivas foram revisadas no código.

**Lint:** conforme instrução do projeto, ESLint foi executado apenas nos arquivos alterados por etapa; achados preexistentes foram comparados com `HEAD` e não corrigidos fora do escopo. O baseline completo registrado no roteiro era 107 erros e 237 avisos em 29/11/2026.

## Etapas H–L — codificação e Inbox (execução atual)

- `scripts/check-encoding.mjs`, `check:encoding` no `package.json`, `.editorconfig` e regras de codificação no `AGENTS.md` foram adicionados. Os arquivos afetados nesta execução foram `app/(owner)/owner/settings/whatsapp/page.tsx` e `app/(owner)/_components/settings/schedule-panel.tsx`; a causa era texto UTF-8 corrompido em múltiplas conversões. `npm run check:encoding` passou após a correção.
- A Inbox ganhou altura travada no shell, área de mensagens com rolagem própria e botão “Ir para a última mensagem”; novas mensagens só acompanham o fim se a pessoa já estava no fim. O campo de resposta continua fora da área rolável.
- Rótulos de cota e fornecedor/modelo foram substituídos em componentes tocados. Restam termos de IA em outras áreas do produto e nomes internos/rotas; a remoção completa da aparência de IA ainda não está concluída.
- `git stash push -m "F parcial - acentos corrompidos"` falhou porque o ambiente negou a criação de `.git/index.lock`. As alterações rastreadas da etapa parcial continuam na árvore de trabalho e não foram descartadas. Não foi possível criar commits.
- `npm run check:encoding` e `npm run build` passaram. `npx tsc --noEmit` foi executado sem erros. `git diff --check` não apontou whitespace, apenas avisos de conversão LF/CRLF.
- Não foram feitas capturas visuais nem comparação de ESLint com o baseline por arquivo. Inbox em 390/768/1280/1920 px e temas claro/escuro permanece sem validação visual.
- Decisões pendentes do roteiro: trocar ícones dos botões Assistente/Insights; confirmar se esses atalhos devem permanecer. Persistência do canal ativo não foi investigada nesta execução.
