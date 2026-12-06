# Phase 1 UI & Component Contracts: Landing Page Oficial

**Feature**: `002-landing-page`  
**Date**: 2026-12-06

Esta feature é uma Landing Page puramente de marketing/apresentação sem novos endpoints REST, Server Actions ou Route Handlers. Os contratos abaixo definem as fronteiras de módulos, fronteiras Server/Client, rotas de navegação e contratos de acessibilidade/interação.

---

## 1. Mapa de Fronteiras Server vs. Client

| Arquivo | Tipo | Responsabilidade | Dependências Externas |
|---|---|---|---|
| `app/page.tsx` | **Server Component** | Entrypoint da rota `/`, `export const metadata`, carregamento isolado de `Plus_Jakarta_Sans` e `Instrument_Serif`, composição vertical das 11 seções com wrapper de fonte e `<LandingMotionProvider>` | `next/font/google`, `src/components/landing/*`, `src/constants/landing-data.ts` |
| `src/constants/landing-data.ts` | **Pure TS Module** | Constantes `BRAND_NAME`, `AGENCY_NAME` e todos os textos/dados tipados das 11 seções | Nenhuma |
| `src/components/landing/LandingMotionProvider.tsx` | **Client Component** | Envolve a árvore com `<MotionConfig reducedMotion="user">` | `framer-motion` |
| `src/components/landing/motion-primitives.tsx` | **Client Component** | Primitivas reutilizáveis: `BlurText` (headline), `CountUp` (`useInView` + `tabular-nums`), `SpotlightCard` (glow `#15803D` no plano Pro) | `framer-motion` |
| `src/components/landing/LandingNavbar.tsx` | **Client Component** | Navbar pílula flutuante (`bg-white/85 backdrop-blur-md border-zinc-200 rounded-full`), logo `{BRAND_NAME} by {AGENCY_NAME}`, âncoras centrais, `Entrar` + `Testar Grátis`, menu mobile acessível | `next/link`, `lucide-react`, `framer-motion` |
| `src/components/landing/HeroSection.tsx` | **Server Component** | Estrutura do Hero (aura radial esmeralda `rgba(21,128,61,0.05)`), badge, `<h1>` com `BlurText` e destaque em *Instrument Serif* itálico, subheadline, CTAs sólidos sem gradiente, microcopy, compõe `HeroShowcase` e `HeroMetricsStrip` | `next/link`, `src/components/landing/HeroShowcase`, `src/components/landing/HeroMetricsStrip`, `src/components/landing/motion-primitives` |
| `src/components/landing/HeroShowcase.tsx` | **Client Component** | Seletor em pílula com `layoutId`, `AnimatePresence` entre Cena 1 (Cliente 24h + card VIP `spring`) e Cena 2 (Áudio dono `0:08` + equalizador + estoque Revenda/Insumos + despesa `R$ 420,00`). 100% ilustrativo, zero imports do dashboard real | `framer-motion`, `lucide-react` |
| `src/components/landing/HeroMetricsStrip.tsx` | **Client Component** | Faixa escura `#121215` `rounded-2xl` na base do Hero com `CountUp` (`24/7`, `Por Áudio`, `-70%`) | `framer-motion`, `motion-primitives` |
| `src/components/landing/SegmentsBar.tsx` | **Server Component** | Pílulas minimalistas dos 7 segmentos com ícones `lucide-react` e hover suave | `lucide-react` |
| `src/components/landing/OwnerVoiceFeature.tsx` | **Client Component** | Seção 2 colunas: copy + CTA `#121215` à esquerda; card visual de WhatsApp com player de áudio animado, transcrição e resumo estruturado IA à direita | `next/link`, `framer-motion`, `lucide-react` |
| `src/components/landing/FeaturesGrid.tsx` | **Server Component** | Grid responsivo de 3 cards clean (`bg-white border-zinc-200 rounded-2xl`) | `lucide-react` |
| `src/components/landing/HowItWorks.tsx` | **Client Component** | Seção 2 colunas: intro + CTA à esquerda; 4 passos numerados com linha conectora vertical preenchida via `useScroll` + `useTransform` (respeitando `prefers-reduced-motion`) à direita | `next/link`, `framer-motion` |
| `src/components/landing/SystemShowcase.tsx` | **Client Component** | 3 abas interativas (`layoutId` + `AnimatePresence`), `next/image` para `/images/landing/screen-*.webp` + fallback visual estruturado elegante | `next/image`, `framer-motion`, `lucide-react` |
| `src/components/landing/ProofNumbers.tsx` | **Client Component** | 3 círculos pontilhados SVG com preenchimento sequencial dos pontos + `CountUp` em `useInView` (`< 5 seg`, `+38%`, `3x mais`) | `framer-motion`, `motion-primitives` |
| `src/components/landing/PricingSection.tsx` | **Client Component** | 3 cards (`Essencial`, `Pro` com `SpotlightCard` + borda `#15803D` + badge `Mais Escolhido`, `Scale`) com botões sólidos pílula e preços `tabular-nums` | `next/link`, `lucide-react`, `motion-primitives` |
| `src/components/landing/FaqSection.tsx` | **Client Component** | Acordeão animado com 5 perguntas frequentes, operação completa por teclado e `aria-expanded` / `aria-controls` | `framer-motion`, `lucide-react` |
| `src/components/landing/LandingFooter.tsx` | **Server Component** | Footer `#121215`, frase à esquerda, 3 colunas de links à direita (`Produto`, `{AGENCY_NAME}`, `Suporte`), copyright e tipografia gigante branca `{BRAND_NAME}` cortada sutilmente na borda inferior (`overflow-hidden`, `aria-hidden="true"`) | `next/link` |

---

## 2. Contrato de Rotas e Âncoras

| Origem | Ação / Link | Destino | Notas |
|---|---|---|---|
| Navbar (`Entrar`) | `<Link>` | `/login` | Rota existente em `app/(auth)/login/page.tsx` |
| Navbar (`Testar Grátis`) | `<Link>` | `/register` | Rota existente em `app/(auth)/register/page.tsx` |
| Hero CTA Primário | `<Link>` | `/register` | Cor `#15803D`, hover `#166534`, `rounded-full` |
| Hero CTA Secundário | `<a>` | `#como-funciona` | Scroll para seção 6 (`scroll-mt-28`) |
| Navbar Centro | `<a>` | `#recursos`, `#como-funciona`, `#planos`, `#faq` | Âncoras com `id` nas respectivas `<section>` |
| `OwnerVoiceFeature` CTA | `<Link>` | `/register` | Cor `#121215`, hover `#27272A`, `rounded-full` |
| `HowItWorks` CTA | `<Link>` | `/register` | Cor `#121215`, hover `#27272A`, `rounded-full` |
| `PricingSection` CTAs | `<Link>` | `/register?plan=essencial \| pro \| scale` | Botão Pro em `#15803D`; Essencial e Scale em `#121215` |
| `LandingFooter` Links | `<Link>` / `<a>` | Âncoras da página, `/login`, `/register` | Sem links mortos (`#` vazio proibido) |

---

## 3. Contratos de Acessibilidade e Interação (WCAG 2.2 AA)

1. **Hierarquia semântica**:
   - Exatamente 1 `<header>`, 1 `<nav aria-label="Navegação principal">`, 1 `<main>`, 1 `<footer>` e exatamente 1 `<h1>` (no Hero).
   - Cada `<section>` tem `aria-labelledby` apontando para seu `<h2>`.
2. **Tabs (`HeroShowcase` e `SystemShowcase`)**:
   - Container com `role="tablist"` e `aria-label`.
   - Cada botão de aba com `role="tab"`, `aria-selected`, `aria-controls`, `id`, `min-h-11`, `cursor-pointer`.
   - Painel correspondente com `role="tabpanel"` e `aria-labelledby`.
3. **Acordeão (`FaqSection`)**:
   - Cada pergunta usa `<button type="button">` dentro de `<h3>`, com `aria-expanded`, `aria-controls`, `min-h-11`, `cursor-pointer`.
   - Painel de resposta com `id` e `role="region"` + `aria-labelledby`.
4. **Ergonomia & Cursor**:
   - Todos os elementos clicáveis (`a`, `button`) têm `cursor-pointer`, alvo tátil mínimo `44px × 44px` (`min-h-11`) e anel de foco visível (`focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]`).
5. **Redução de Movimento**:
   - Com `prefers-reduced-motion: reduce`: auto-rotação do Hero desativada, `CountUp` mostra valor final imediato, anéis pontilhados aparecem preenchidos sem loop, linha de `HowItWorks` aparece completa e `MotionConfig reducedMotion="user"` desativa transições de deslocamento.
6. **Zero Gradientes em Botões & Zero Roxo**:
   - Nenhum botão usa `bg-gradient-*` ou `from-*/to-*`.
   - Nenhuma classe `purple-*`, `violet-*`, `indigo-*` ou `fuchsia-*` em qualquer arquivo da Landing Page.
