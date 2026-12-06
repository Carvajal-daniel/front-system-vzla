# Phase 1 Data Model: Landing Page Oficial (`[NomeGo]` by `iLevenGo`)

**Feature**: `002-landing-page`  
**Target Module**: `src/constants/landing-data.ts`  
**Date**: 2026-12-06

Todos os textos, rótulos, constantes de marca, cenas interativas, métricas, planos, FAQ e links de navegação da Landing Page serão tipados estritamente em TypeScript e centralizados em `src/constants/landing-data.ts` (zero strings hardcoded de UI no JSX, em conformidade com o Princípio III da Constituição).

---

## 1. Constantes Editáveis de Marca

```ts
export const BRAND_NAME = "[NomeGo]";
export const AGENCY_NAME = "iLevenGo";
```

**Regras de validação / manutenção**:
- Qualquer ocorrência de nome do produto ou da agência na Landing Page (Navbar, Badge do Hero, Mockups ilustrativos, Footer e Metadata SEO) DEVE derivar exclusivamente de `BRAND_NAME` e `AGENCY_NAME`.
- Alterar `BRAND_NAME` em um único ponto atualiza toda a Landing Page sem edições adicionais.

---

## 2. Entidades e Interfaces (`src/constants/landing-data.ts`)

### `LandingNavItem`
Representa um link de navegação central na `LandingNavbar`.
- `label`: `string` (`"Recursos"`, `"Como Funciona"`, `"Planos"`, `"FAQ"`)
- `href`: `` `#${string}` `` (`"#recursos"`, `"#como-funciona"`, `"#planos"`, `"#faq"`)

### `HeroSceneId` & `HeroScene`
Modela as 2 cenas do `HeroShowcase` (alternância via pílula ou auto-rotação com pausa ao interagir).
- `HeroSceneId`: `"client-24h" | "owner-audio"`
- `HeroScene`:
  - `id`: `HeroSceneId`
  - `tabLabel`: `string` (`"Cliente Agendando 24h"` | `"Dono no Comando (Áudio)"`)
  - `shortLabel`: `string` (rótulo compacto para telas `320px`)
  - `whatsappHeader`: `{ contactName: string; statusText: string; badgeText: string }`
  - `messages`: `HeroWhatsAppMessage[]`
  - `dashboardPanel`: `HeroDashboardClientScene | HeroDashboardOwnerScene` (união discriminada por `kind: "client-24h" | "owner-audio"`)

**Regras dos dados das cenas**:
- **Cena 1 (`client-24h`)**:
  - Cliente pede horário no WhatsApp -> IA confirma.
  - Mini-Dashboard à direita exibe grade de agenda com card animado (`spring`) contendo selo semântico **Assinante VIP • Sem cobrança avulsa** (âmbar `#D97706` / `#FFFBEB`).
- **Cena 2 (`owner-audio`)**:
  - Áudio do dono (`0:08`) com equalizador animado e transcrição: *"Comprei 10 pomadas para revenda e 3 galões de shampoo de lavatório, deu 420 reais"*.
  - IA confirma o lançamento estruturado.
  - Mini-Dashboard à direita exibe atualização de estoque separando **Revenda** (`+10`, azul `#2563EB` / `#EFF6FF`) e **Insumos** (`+3`, teal `#0D9488` / `#F0FDFA`) + lançamento financeiro de `R$ 420,00`.

### `HeroMetricItem`
Modela os 3 indicadores da faixa escura (`#121215`) na base do Hero.
- `id`: `string`
- `type`: `"counter" | "static"`
- `displayValue`: `string` (`"24/7"`, `"Por Áudio"`, `"-70%"`)
- `numericTarget?`: `number` (`24`, `70`)
- `prefix?`: `string` (`"-"`)
- `suffix?`: `string` (`"/7"`, `"%"`)
- `label`: `string`

### `SegmentItem`
Modela os 7 nichos da `SegmentsBar` (sem fotos que limitem nichos).
- `id`: `string`
- `label`: `string` (`"Salões de Beleza"`, `"Barbearias"`, `"Clínicas de Estética"`, `"Esmalterias"`, `"Studios de Sobrancelhas & Cílios"`, `"Spas & Bem-Estar"`, `"Negócios com Hora Marcada"`)
- `iconKey`: `"scissors" | "sparkles" | "heart-pulse" | "palette" | "eye" | "flower" | "calendar-clock"` (mapeado para ícones `lucide-react` no componente)

### `OwnerVoiceDemo`
Modela a seção `OwnerVoiceFeature` (2 colunas).
- `eyebrow`: `string`
- `title`: `string`
- `description`: `string`
- `ctaLabel`: `string` (`"Testar comandos por voz"`)
- `ctaHref`: `string` (`"/register"`)
- `audioDuration`: `string` (`"0:08"`)
- `transcript`: `string`
- `aiSummaryItems`: `Array<{ category: "resale" | "supplies" | "expense"; label: string; value: string; tone: "blue" | "teal" | "emerald" }>`

### `FeatureCardItem`
Modela os 3 cards de `FeaturesGrid`.
- `id`: `string`
- `title`: `string` (`"Recepcionista Virtual 24h"`, `"Agenda Blindada & Clube VIP"`, `"Comandas, Comissões & Copiloto"`)
- `description`: `string`
- `highlights`: `string[]` (3 itens objetivos por card)
- `iconKey`: `"message-circle" | "shield-check" | "receipt"`

### `HowItWorksStep`
Modela os 4 passos numerados de `HowItWorks`.
- `stepNumber`: `"01" | "02" | "03" | "04"`
- `title`: `string`
- `description`: `string`

### `SystemShowcaseTab`
Modela as 3 abas de `SystemShowcase`.
- `id`: `"copiloto" | "agenda" | "estoque"`
- `label`: `string` (`"WhatsApp & Copiloto IA"`, `"Agenda Inteligente & VIP"`, `"Estoque Revenda/Insumos & Comandas"`)
- `caption`: `string`
- `imageSrc`: `string` (`"/images/landing/screen-copiloto.webp"`, `"/images/landing/screen-agenda.webp"`, `"/images/landing/screen-estoque.webp"`)
- `imageAlt`: `string`
- `imageAvailable`: `boolean` (padrão `false` enquanto os arquivos `.webp` não estiverem em `public/images/landing/`; quando `true`, renderiza `next/image` com fallback automático em `onError`)
- `fallbackPreview`: dados estruturados para o placeholder visual de alta fidelidade da aba.

### `ProofStatItem`
Modela os 3 círculos pontilhados animados de `ProofNumbers`.
- `id`: `string`
- `displayValue`: `string` (`"< 5 seg"`, `"+38%"`, `"3x mais"`)
- `numericTarget`: `number` (`5`, `38`, `3`)
- `prefix`: `string` (`"< "`, `"+"`, `""`)
- `suffix`: `string` (`" seg"`, `"%"`, `"x mais"`)
- `label`: `string`
- `dotCount`: `number` (ex.: `24` pontos no anel SVG preenchidos em sequência quando `useInView` dispara)

### `PricingPlanItem`
Modela os 3 planos de `PricingSection`.
- `id`: `"essencial" | "pro" | "scale"`
- `name`: `string` (`"Essencial"`, `"Pro"`, `"Scale"`)
- `priceCents`: `number` (`8990`, `14990`, `26990`)
- `formattedPrice`: `string` (`"R$ 89,90"`, `"R$ 149,90"`, `"R$ 269,90"` — determinístico em SSR/CSR, formatado em `pt-BR`)
- `billingPeriod`: `string` (`"/mês"`)
- `badge?`: `string` (`"Mais Escolhido"` apenas no `pro`)
- `highlighted`: `boolean` (`true` apenas no `pro` — ativa `SpotlightCard` + borda `#15803D`)
- `description`: `string`
- `features`: `string[]`
- `ctaLabel`: `string`
- `ctaHref`: `string` (`"/register?plan=essencial"`, `"/register?plan=pro"`, `"/register?plan=scale"`)

### `FaqItem`
Modela as 5 perguntas frequentes de `FaqSection`.
- `id`: `string`
- `question`: `string`
- `answer`: `string`

### `FooterColumn`
Modela as 3 colunas de links à direita do `LandingFooter` (`Produto`, `{AGENCY_NAME}`, `Suporte`).
- `title`: `string`
- `links`: `Array<{ label: string; href: string }>`

---

## 3. Transições de Estado de UI (Client Components Isolados)

1. **`HeroShowcase` (Cena Ativa)**:
   - Estado inicial: `activeScene = "client-24h"`, `isPaused = false`.
   - Auto-rotação: a cada `6500ms` alterna entre `"client-24h"` e `"owner-audio"` **somente** se `!isPaused && !prefersReducedMotion`.
   - Interação manual (clique/teclado na pílula ou hover/focus dentro do showcase): define `isPaused = true` e muda `activeScene` imediatamente com `AnimatePresence mode="wait"` + indicador `layoutId="hero-scene-pill"`.
2. **`SystemShowcase` (Aba Ativa + Fallback de Imagem)**:
   - Estado inicial: `activeTab = "copiloto"`, `failedImages = Record<string, boolean>`.
   - Ao selecionar aba: troca painel via `AnimatePresence mode="wait"` + indicador `layoutId="system-showcase-tab"`.
   - Se `!tab.imageAvailable || failedImages[tab.id]`: renderiza o placeholder visual estruturado sem erro de rede 404.
3. **`FaqSection` (Acordeão)**:
   - Estado inicial: `openId = faqItems[0].id` (ou `null` — primeira pergunta aberta ou todas fechadas; optar por `faqItems[0].id` aberto ou `null` consistente entre SSR e CSR).
   - Clique/Enter/Space alterna `openId === item.id ? null : item.id`, atualizando `aria-expanded` e animando altura/opacidade com `AnimatePresence`.
4. **`LandingNavbar` (Menu Mobile)**:
   - Estado inicial: `mobileOpen = false`.
   - Em `< md`, botão hamburguer (`min-h-11 min-w-11`, `aria-expanded`, `aria-controls`) abre drawer/dropdown mobile; clicar em qualquer âncora ou pressionar `Escape` fecha o menu.
