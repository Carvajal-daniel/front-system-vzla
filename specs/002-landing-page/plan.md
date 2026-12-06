# Implementation Plan: Landing Page Oficial (`[NomeGo]` by `iLevenGo`)

**Branch**: `main` | **Date**: 2026-12-06 | **Spec**: [docs/especifica_o_da_landing_page.md](../../docs/especifica_o_da_landing_page.md)

**Input**: Especificação da Landing Page em `docs/especifica_o_da_landing_page.md` + Regra Obrigatória de Isolamento do usuário.

---

## Summary

Construir a Landing Page oficial de marketing do produto `[NomeGo]` by `iLevenGo` (11 seções completas com identidade Off-White `#FAFAFB`, Grafite `#121215` e Verde Esmeralda `#15803D`, sem roxo e sem gradientes em botões), utilizando tipografia `Plus Jakarta Sans` + `Instrument Serif` isolada na própria página, micro-interações e animações fluidas com `framer-motion` (já instalado no repositório) respeitando `prefers-reduced-motion`, e **isolamento total** em relação ao dashboard, rotas autenticadas, `app/layout.tsx` e `app/globals.css`.

---

## Technical Context

**Language/Version**: TypeScript `^5` (`"strict": true`) sobre React `19.3.0` e Next.js `16.4.6` (App Router).  
**Primary Dependencies**: `next@16.4.6`, `react@19.3.0`, `tailwindcss@4.3.3` (`@tailwindcss/turbopack`), `framer-motion@^14.14.0`, `lucide-react@^1.88.0`. **Nenhuma dependência nova será instalada.**  
**Storage**: N/A (página estática de marketing; dados e copy centralizados em `src/constants/landing-data.ts` e assets opcionais em `public/images/landing/`).  
**Testing**: Portões automatizados obrigatórios (`npx tsc --noEmit`, `npm run lint`, `npm run check:encoding`, `npm run build`) + validação visual/responsiva/a11y em `320px`, `375px`, `768px` e `1440px` com `prefers-reduced-motion`.  
**Target Platform**: Web (Desktop e Mobile-first `320px–1440px`, navegadores modernos).  
**Project Type**: Aplicação Web Frontend (Next.js App Router — módulo isolado de Landing Page).  
**Performance Goals**: Renderização estática via Server Components com zero erros de hidratação; metas `SITE.md` (Lighthouse Performance ≥ 90, Acessibilidade ≥ 95, Boas Práticas ≥ 95, SEO ≥ 90; LCP ≤ 2,5 s, CLS ≤ 0,1, INP ≤ 200 ms — reportar como "não medido" até medição real em build de produção).  
**Constraints**:
- **Isolamento absoluto (Regra Obrigatória)**: PROIBIDO modificar dashboard (`app/(owner)/*`, `app/(collaborator)/*`), rotas autenticadas (`app/(auth)/*`), layouts globais (`app/layout.tsx`), estilos globais (`app/globals.css`), `components/*` ou `lib/*`.
- **Descoberta arquitetural crítica (`app/` vs `src/app/`)**: O repositório usa App Router na raiz (`app/`). No Next.js, quando `app/` existe na raiz, `src/app/` é ignorado pelo roteador. Portanto, o ponto de entrada da rota `/` DEVE ser `app/page.tsx`, enquanto todos os componentes e dados ficam 100% isolados em `src/components/landing/` e `src/constants/landing-data.ts` (ver `research.md §1`).
- **Next.js 16**: Compatibilidade total com `cacheComponents: true` e `partialPrefetching: true` em `next.config.ts`.
- **Encoding**: UTF-8 sem BOM, validado por `npm run check:encoding`.

**Scale/Scope**: 1 rota pública (`/`), 11 seções modulares, 1 arquivo de constantes/dados tipados, ~14 arquivos de componentes isolados em `src/components/landing/`.

---

## Constitution Check

*GATE: Verificado pré-pesquisa e revalidado pós-design (Phase 1).*

| Princípio da Constituição | Status | Evidência / Conformidade no Design |
|---|---|---|
| **I. Stack, Renderização e Fronteira com a API REST** | **PASS** | Usa exclusivamente Next.js `16.4.6`, React `19.3.0`, TypeScript `strict`, Tailwind v4, `lucide-react` e `framer-motion` já instalados (zero novas libs). `app/page.tsx`, `HeroSection`, `SegmentsBar`, `FeaturesGrid` e `LandingFooter` são Server Components; `"use client"` restrito às folhas interativas/animadas. Zero Server Actions, Route Handlers ou regras de domínio. Fontes carregadas com `next/font/google` no escopo da página. |
| **II. Interface, Mobile-First, Movimento e Acessibilidade** | **PASS** | Mobile-first `320px–1440px` sem scroll horizontal (`overflow-x-clip`), alvos táteis `>= 44×44px` (`min-h-11`), `cursor-pointer` em todos os controles, tipografia fluida `clamp()` + `text-balance` + `tabular-nums` em preços/métricas/timers. HTML semântico (`header`, `nav`, `main`, `section`, `footer`), 1 único `<h1>`, contraste WCAG 2.2 AA verificado (`research.md §7`), ARIA em tabs e acordeão, `<MotionConfig reducedMotion="user">` + `useReducedMotion()` em todas as animações. |
| **III. Hidratação, Segurança e Multi-País** | **PASS** *(com nota de escopo)* | Zero leituras de `window`/`document`/`matchMedia`/`Date.now()`/`Math.random()` durante render inicial (zero mismatch SSR/CSR). Nenhum segredo exposto. Todos os textos, rótulos, preços e constantes isolados em `src/constants/landing-data.ts` (zero strings hardcoded no JSX). **Nota de escopo**: A spec define copy em `pt-BR` e preços em BRL (`R$`); o isolamento em `landing-data.ts` preserva total compatibilidade para futura extensão `es`/VE sem refatorar componentes. |
| **IV. Fluxo Spec-Kit e Portões de Qualidade** | **PASS** | Plano formal em `specs/002-landing-page/`, sem `any` injustificado, sem `console.log`, com checklist de `npx tsc --noEmit`, `npm run lint`, `npm run check:encoding` e `npm run build` em `quickstart.md`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/002-landing-page/
├── plan.md                              # Este arquivo (/speckit-plan)
├── research.md                          # Decisões técnicas e resoluções (Phase 0)
├── data-model.md                        # Entidades tipadas e estados de UI (Phase 1)
├── quickstart.md                        # Guia de validação e portões (Phase 1)
├── contracts/
│   └── landing-ui-contracts.md          # Fronteiras Server/Client, rotas e a11y (Phase 1)
└── tasks.md                             # A ser gerado pelo /speckit-tasks (Phase 2)
```

### Source Code (repository root)

```text
app/
└── page.tsx                             # ÚNICO arquivo em app/ alterado (Server Component + fontes isoladas + metadata)

src/
├── constants/
│   └── landing-data.ts                  # BRAND_NAME, AGENCY_NAME e todos os dados/textos das 11 seções
└── components/
    └── landing/
        ├── LandingMotionProvider.tsx    # Client: <MotionConfig reducedMotion="user">
        ├── motion-primitives.tsx        # Client: BlurText, CountUp (useInView), SpotlightCard
        ├── LandingNavbar.tsx            # Client: Seção 1 — Navbar pílula flutuante + menu mobile
        ├── HeroSection.tsx              # Server: Seção 2 — Hero + aura radial + H1 + CTAs
        ├── HeroShowcase.tsx             # Client: Seção 2 — Mockup interativo 2 cenas (AnimatePresence + layoutId)
        ├── HeroMetricsStrip.tsx         # Client: Seção 2 — Faixa escura #121215 com CountUp
        ├── SegmentsBar.tsx              # Server: Seção 3 — 7 pílulas minimalistas de segmentos
        ├── OwnerVoiceFeature.tsx        # Client: Seção 4 — 2 colunas + card WhatsApp áudio/transcrição
        ├── FeaturesGrid.tsx             # Server: Seção 5 — Grid de 3 cards clean
        ├── HowItWorks.tsx               # Client: Seção 6 — 4 passos com linha vertical animada no scroll
        ├── SystemShowcase.tsx           # Client: Seção 7 — 3 abas + next/image + fallback elegante
        ├── ProofNumbers.tsx             # Client: Seção 8 — 3 círculos pontilhados SVG + CountUp
        ├── PricingSection.tsx           # Client: Seção 9 — 3 planos (Pro com SpotlightCard #15803D)
        ├── FaqSection.tsx               # Client: Seção 10 — Acordeão animado com 5 perguntas
        └── LandingFooter.tsx            # Server: Seção 11 — Footer #121215 + tipografia gigante {BRAND_NAME}

public/
└── images/
    └── landing/                         # Diretório de destino para screen-copiloto.webp, screen-agenda.webp, screen-estoque.webp
```

**Structure Decision**:
- Mantém 100% do código novo em `src/components/landing/` e `src/constants/landing-data.ts`, exatamente como solicitado pelo usuário.
- Conecta a página na rota ativa real `app/page.tsx` (pois o repositório usa App Router na raiz e o Next.js ignora `src/app/` quando `app/` existe).
- **Arquivos preservados sem qualquer modificação**: `app/layout.tsx`, `app/globals.css`, `app/_components/landing-content.tsx`, `app/(auth)/*`, `app/(owner)/*`, `app/(collaborator)/*`, `app/book/*`, `app/[slug]/*`, `components/*`, `lib/*`.

---

## Arquitectura das 11 Seções e Decisões de Implementação

1. **Seção 1 — `LandingNavbar.tsx`**: Pílula centralizada fixa (`sticky top-4 z-40`, `bg-white/85 backdrop-blur-md border border-[#E4E4E7] rounded-full`). Esquerda: `{BRAND_NAME}` + tag discreta `by {AGENCY_NAME}`. Centro: `Recursos` • `Como Funciona` • `Planos` • `FAQ`. Direita: `Entrar` (`/login`) + botão pílula sólido `#121215` `Testar Grátis` (`/register`). Em mobile (`< md`), menu dropdown acessível com fechamento por `Escape` ou clique em âncora.
2. **Seção 2 — `HeroSection.tsx` + `HeroShowcase.tsx` + `HeroMetricsStrip.tsx`**:
   - Fundo `#FAFAFB` com aura radial esmeralda muito sutil (`radial-gradient(ellipse at top, rgba(21,128,61,0.05), transparent 65%)`) restrita ao fundo do Hero.
   - Headline `<h1>` com `BlurText` e destaque *"no piloto automático."* em `Instrument Serif` itálico.
   - CTAs sólidos sem gradiente: `#15803D` (hover `#166534`) + secundário `#FFFFFF` borda `#E4E4E7`.
   - `HeroShowcase.tsx` 100% ilustrativo (zero imports do dashboard): seletor em pílula com `layoutId`, `AnimatePresence mode="wait"`, auto-rotação pausável ao interagir. Cena 1 mostra celular WhatsApp + mini-dashboard com entrada `spring` do card VIP (`#FFFBEB` / `#D97706`). Cena 2 mostra áudio `0:08` com equalizador animado + mini-dashboard separando Revenda (`+10`, `#EFF6FF` / `#2563EB`), Insumos (`+3`, `#F0FDFA` / `#0D9488`) e despesa `R$ 420,00`.
   - `HeroMetricsStrip.tsx`: faixa `#121215` `rounded-2xl` com `CountUp` (`24/7`, `Por Áudio`, `-70%`).
3. **Seção 3 — `SegmentsBar.tsx`**: 7 pílulas minimalistas com ícones `lucide-react`, borda `#E4E4E7`, hover suave sem fotos.
4. **Seção 4 — `OwnerVoiceFeature.tsx`**: 2 colunas (`lg:grid-cols-12`); copy + CTA `#121215` à esquerda; card visual de WhatsApp com player de áudio, equalizador, transcrição automática e resumo estruturado IA à direita.
5. **Seção 5 — `FeaturesGrid.tsx`**: Grid de 3 cards clean (`bg-white border border-[#E4E4E7] rounded-2xl`) destacando Recepcionista Virtual 24h, Agenda Blindada & Clube VIP, e Comandas, Comissões & Copiloto (com menção explícita a PIN e Radar de clientes sumidos).
6. **Seção 6 — `HowItWorks.tsx`**: 2 colunas; à esquerda título + resumo + CTA `#121215`; à direita 4 passos numerados com linha conectora vertical preenchida progressivamente em `#15803D` via `useScroll` + `useTransform` (com fallback estático em `prefers-reduced-motion`).
7. **Seção 7 — `SystemShowcase.tsx`**: 3 abas interativas (`layoutId` + `AnimatePresence`) para `WhatsApp & Copiloto IA`, `Agenda Inteligente & VIP` e `Estoque Revenda/Insumos & Comandas`, prontas para `/images/landing/screen-*.webp` via `next/image` e equipadas com placeholders visuais estruturados de alta fidelidade enquanto os `.webp` não forem adicionados.
8. **Seção 8 — `ProofNumbers.tsx`**: 3 círculos pontilhados SVG (`< 5 seg`, `+38%`, `3x mais`) com animação sequencial dos pontos e `CountUp` disparados por `useInView` (`once: true`).
9. **Seção 9 — `PricingSection.tsx`**: 3 planos (`Essencial R$ 89,90/mês`, `Pro R$ 149,90/mês` com `SpotlightCard` em `#15803D` e badge `Mais Escolhido`, `Scale R$ 269,90/mês`). Botões pílula sólidos sem gradiente e valores com `tabular-nums`.
10. **Seção 10 — `FaqSection.tsx`**: Acordeão animado com as 5 perguntas exatas da spec, acessibilidade ARIA completa e `cursor-pointer`.
11. **Seção 11 — `LandingFooter.tsx`**: Fundo `#121215`, frase *"Gestão inteligente começa no WhatsApp."* à esquerda, 3 colunas (`Produto`, `{AGENCY_NAME}`, `Suporte`) à direita, copyright e tipografia gigante branca `{BRAND_NAME}` cortada sutilmente na borda inferior (`overflow-hidden`, `select-none`, `aria-hidden="true"`).

---

## Complexity Tracking

| Desvio / Ajuste | Por que é necessário | Alternativa mais simples rejeitada porque |
|---|---|---|
| Entrada da rota em `app/page.tsx` em vez de `src/app/page.tsx` | O repositório já usa App Router na raiz (`app/`); no Next.js, `src/app/` é completamente ignorado quando `app/` existe. | Criar `src/app/page.tsx` nunca seria renderizado em `/` pelo Next.js. Alterar apenas `app/page.tsx` (5 linhas) mantendo todos os novos módulos em `src/components/landing/` e `src/constants/landing-data.ts` preserva 100% de isolamento. |
| Fontes `Plus Jakarta Sans` e `Instrument Serif` escopadas na página (em vez de `app/layout.tsx`) | Cumpre a regra obrigatória de não alterar layouts globais nem `app/globals.css`. | Editar `app/layout.tsx` violaria a regra de isolamento e afetaria a tipografia das rotas autenticadas/dashboard. |
