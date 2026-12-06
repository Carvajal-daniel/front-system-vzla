# Phase 0 Research: Landing Page Oficial (`[NomeGo]` by `iLevenGo`)

**Feature**: `002-landing-page`  
**Date**: 2026-12-06  
**Source Spec**: `docs/especifica_o_da_landing_page.md`

---

## 1. Resolução de Rotas: `app/page.tsx` vs `src/app/page.tsx`

- **Decision**: Manter todos os componentes e dados isolados em `src/components/landing/*` e `src/constants/landing-data.ts`, mas registrar a entrada da rota `/` em `app/page.tsx` (raiz do App Router ativo no repositório).
- **Rationale**: O repositório utiliza o App Router na raiz (`app/layout.tsx`, `app/page.tsx`, `app/(auth)/`, `app/(owner)/`, `app/(collaborator)/`). No Next.js, quando existe um diretório `app/` na raiz do projeto, qualquer diretório `src/app/` é **completamente ignorado** pelo roteador. Portanto, criar `src/app/page.tsx` deixaria a rota `/` servindo o antigo `app/page.tsx`. Substituir apenas as 5 linhas de `app/page.tsx` (mantendo `app/_components/landing-content.tsx`, `app/layout.tsx`, `app/globals.css`, dashboards e rotas autenticadas 100% intactos) garante que a nova Landing Page seja renderizada em `/` com isolamento total.
- **Alternatives considered**:
  - Criar `src/app/page.tsx` sem tocar em `app/page.tsx`: rejeitado porque o Next.js ignora `src/app/` quando `app/` existe na raiz.
  - Migrar todo o projeto de `app/` para `src/app/`: rejeitado por violar tanto a regra de isolamento quanto o Princípio I da Constituição (proibição de migrações unilaterais de estrutura).

---

## 2. Tipografia Isolada (`Plus Jakarta Sans` + `Instrument Serif`) sem Alterar `app/layout.tsx`

- **Decision**: Instanciar `Plus_Jakarta_Sans` (pesos `400`, `500`, `600`, `700`, `800`) e `Instrument_Serif` (peso `400`, estilos `normal` e `italic`) via `next/font/google` em `src/components/landing/landing-fonts.ts` (ou diretamente em `app/page.tsx`), aplicando suas variáveis CSS (`--font-landing-sans`, `--font-landing-serif`) exclusivamente no wrapper raiz da Landing Page (`<div className={...}>`).
- **Rationale**: A documentação oficial do Next.js 16 (`node_modules/next/dist/docs/01-app/01-getting-started/13-fonts.md`) confirma que `next/font` aplica fontes com escopo restrito ao componente onde são montadas e faz self-hosting automático em build-time com `display: "swap"` e zero layout shift. Isso atende à tipografia da especificação sem modificar `app/layout.tsx` nem `app/globals.css`.
- **Alternatives considered**:
  - Adicionar fontes no `app/layout.tsx` e `@theme` em `app/globals.css`: rejeitado pela regra obrigatória de não modificar layouts ou estilos globais.
  - Importar Google Fonts via `<link>` externo: rejeitado por violar a Constituição (obrigatório uso de `next/font`) e degradar LCP/CLS.

---

## 3. Biblioteca de Animação: `framer-motion` Já Instalada

- **Decision**: Utilizar `framer-motion` (`^14.14.0`, já instalada em `package.json` e já usada em `components/ui/motion.tsx`) para `AnimatePresence`, `layoutId`, `useInView`, `useScroll`, `useTransform`, `useReducedMotion` e `<MotionConfig reducedMotion="user">`.
- **Rationale**: Atende integralmente aos requisitos de animação da especificação (troca de cenas no Hero com `AnimatePresence` + `layoutId`, equalizador de áudio, `BlurText`/`SplitText` na headline, `CountUp` em `useInView`, linha conectora progressiva no scroll em `HowItWorks`, `SpotlightCard` no plano Pro e acordeão suave no FAQ) **sem instalar nenhuma dependência nova**. Além disso, mantém alinhamento com a biblioteca já adotada no projeto.
- **Alternatives considered**:
  - Instalar pacotes externos (ex. `react-bits` ou bibliotecas de animação adicionais): rejeitado porque a Constituição exige evitar novas dependências quando o stack atual resolve e limita bibliotecas de animação. Os efeitos inspirados em React Bits (`BlurText`, `CountUp`, `SpotlightCard`) são implementáveis de forma enxuta e tipada em `src/components/landing/motion-primitives.tsx` usando `framer-motion` + CSS/pointer coordinates.
  - Usar `gsap` para a landing page: rejeitado porque a spec pede explicitamente `AnimatePresence` e `layoutId` (primitivas de Framer Motion), e misturar GSAP + Framer Motion na mesma página aumentaria o bundle desnecessariamente.

---

## 4. Compatibilidade com Tailwind CSS v4 e `src/`

- **Decision**: Utilizar classes utilitárias do Tailwind CSS v4 diretamente nos arquivos de `src/components/landing/*` e `src/constants/landing-data.ts`, aproveitando a detecção automática de fontes do Tailwind v4 e o alias `@/*` configurado em `tsconfig.json`.
- **Rationale**: Em Tailwind CSS v4 (`@import "tailwindcss";` em `app/globals.css`), o scanner automático varre todos os arquivos do repositório não listados no `.gitignore`, incluindo `src/`. O `tsconfig.json` já define `"@/*": ["./*"]`, permitindo imports limpos como `@/src/components/landing/...` e `@/src/constants/landing-data`. O script `scripts/check-encoding.mjs` também já inclui `"src"` em `ROOTS`.
- **Alternatives considered**:
  - Criar arquivos `.module.css` para cada componente: rejeitado por aumentar verbosidade e divergir do padrão Tailwind v4 do projeto (apenas pequenas utilidades como gradiente radial do Hero ou `font-family` via CSS variable inline no wrapper são necessárias).

---

## 5. Compatibilidade com Next.js 16 (`cacheComponents: true` e `partialPrefetching: true`)

- **Decision**: Manter `app/page.tsx` como Server Component estático puro (sem chamadas a `cookies()`, `headers()`, `Date.now()` ou `Math.random()`), com `export const metadata: Metadata` próprio e fronteira `"use client"` apenas nas folhas interativas/animadas.
- **Rationale**: Com `cacheComponents: true` ativo em `next.config.ts`, páginas estáticas sem acesso a APIs dinâmicas de requisição pré-renderizam de forma determinística e instantânea, sem necessidade de `<Suspense>` artificial no topo da página e com zero risco de erros de hidratação (Princípios I e III da Constituição).
- **Alternatives considered**:
  - Marcar `app/page.tsx` como `"use client"`: rejeitado por violar o Princípio I da Constituição (Server Components por padrão) e impedir `export const metadata`.

---

## 6. Estratégia para Screenshots Reais (`public/images/landing/*.webp`) com Fallback Elegante

- **Decision**: Em `SystemShowcase.tsx`, renderizar `next/image` apontando para `/images/landing/screen-copiloto.webp`, `/images/landing/screen-agenda.webp` e `/images/landing/screen-estoque.webp`, com estado controlado `onError` (ou verificação declarativa de disponibilidade) que exibe um mockup/placeholder visual refinado de alta fidelidade enquanto os arquivos `.webp` não existirem na pasta `public/images/landing/`.
- **Rationale**: Atualmente `public/images/landing/` ainda não possui os arquivos `.webp`. A especificação exige explicitamente incluir um placeholder visual elegante caso o arquivo `.webp` ainda não esteja na pasta. Usar um flag booleano ou fallback por aba evita requisições 404 ruidosas no console em produção enquanto os screenshots reais não são adicionados, ou alternativamente tenta carregar e degrada limpidamente com UI rica (cards estruturados que espelham cada módulo). Melhor abordagem: incluir um campo opcional `imageAvailable` em `landing-data.ts` (padrão `false` até os `.webp` serem colocados em `public/images/landing/`, mais fallback `onError` no `Image` quando `true`) para garantir **zero erros 404 no console do navegador** e troca de 1 linha quando os `.webp` forem adicionados.
- **Alternatives considered**:
  - Renderizar `<Image src="/images/landing/..." />` sem controle prévio: geraria 404 no console e imagem quebrada antes do evento `onError`, prejudicando Lighthouse "Boas Práticas".

---

## 7. Contraste WCAG 2.2 AA e Ergonomia da Paleta Oficial

- **Decision**: Adotar integralmente a paleta especificada (`#FAFAFB`, `#FFFFFF`, `#E4E4E7`, `#121215`, `#15803D` / hover `#166534`, `#25D366`) e garantir contraste ≥ 4.5:1 em todos os textos e badges semânticos.
- **Rationale**:
  - `#15803D` (Verde Esmeralda) com texto `#FFFFFF`: razão de contraste `~5.02:1` (PASS AA).
  - `#166534` (Hover) com texto `#FFFFFF`: `~7.14:1` (PASS AAA).
  - `#121215` (Grafite profundo) com texto `#FFFFFF`: `~18.7:1` (PASS AAA).
  - `#121215` sobre `#FAFAFB`: `~18.0:1` (PASS AAA).
  - Texto secundário sobre `#FAFAFB`/`#FFFFFF`: usar `#52525B` (`zinc-600`, `~7.0:1` PASS) em vez de cinzas muito claros.
  - Texto secundário sobre `#121215`: usar `#A1A1AA` (`zinc-400`, `~7.5:1` PASS) ou `#D4D4D8` (`zinc-300`).
  - Badges semânticos nos mockups:
    - VIP (`#FFFBEB` fundo): texto `#B45309` (`~4.8:1` PASS) + ícone/borda `#D97706` (mantendo o âmbar da spec com legibilidade AA garantida).
    - Revenda (`#EFF6FF` fundo): texto `#1D4ED8` / `#2563EB` (`~4.8:1` PASS).
    - Insumos (`#F0FDFA` fundo): texto `#0F766E` (`~5.3:1` PASS) + acento `#0D9488`.
  - `#25D366` (WhatsApp): usado apenas em ícones, bolinhas de status e elementos gráficos (nunca como cor de texto branco pequeno sobre `#25D366`, pois `#FFFFFF` sobre `#25D366` tem contraste ~1.9:1; caso haja texto sobre badge WhatsApp, usar `#052E16` escuro).
- **Alternatives considered**:
  - Usar `#25D366` com texto branco em badges pequenos: rejeitado por falhar em WCAG 2.2 AA.

---

## 8. Rotas de Destino dos CTAs

- **Decision**:
  - `Entrar` → `/login` (rota existente em `app/(auth)/login/page.tsx`).
  - `Testar Grátis`, `Começar teste grátis de 7 dias`, `Testar comandos por voz`, `Criar minha conta`, botões de assinatura dos planos → `/register` (rota existente em `app/(auth)/register/page.tsx`; os botões dos planos podem passar query param informativo como `/register?plan=essencial`, `/register?plan=pro`, `/register?plan=scale`, que é ignorado com segurança caso `/register` não o consuma ainda).
  - `Ver como funciona` e links de navegação da Navbar (`Recursos`, `Como Funciona`, `Planos`, `FAQ`) → âncoras internas (`#recursos`, `#como-funciona`, `#planos`, `#faq`) com `scroll-mt-28` para compensar a navbar flutuante.
- **Rationale**: Integra-se imediatamente às rotas de autenticação reais existentes no projeto sem modificar nenhum arquivo de `app/(auth)/`.
