# Quickstart & Validation Guide: Landing Page Oficial

**Feature**: `002-landing-page`  
**Plan**: `specs/002-landing-page/plan.md`  
**Contracts**: `specs/002-landing-page/contracts/landing-ui-contracts.md`  
**Data Model**: `specs/002-landing-page/data-model.md`

---

## 1. Pré-requisitos

- Node.js `>= 20` e `npm` instalados.
- Dependências do repositório já instaladas (`npm install` não precisa adicionar nenhum pacote novo).

---

## 2. Portões Automatizados Obrigatórios (Constituição Princípio IV)

Executar na raiz do repositório (`d:\sistema-1\Fronted`):

```powershell
npx tsc --noEmit
npm run lint
npm run check:encoding
npm run build
```

**Resultado esperado**:
- `npx tsc --noEmit`: exit code `0`, zero erros de tipagem estrita.
- `npm run lint`: exit code `0`, zero erros ESLint.
- `npm run check:encoding`: imprime `Encoding OK.` (UTF-8 sem BOM, zero mojibake em `app/` e `src/`).
- `npm run build`: exit code `0`, rota `/` compilada como estática sem erros de `cacheComponents` ou `next/font`.

---

## 3. Validação de Isolamento (Regra Obrigatória)

Verificar via Git que **nenhum** arquivo de dashboard, rota autenticada ou layout/CSS global foi modificado:

```powershell
git status --short
```

**Resultado esperado**:
- Arquivos criados/modificados restritos exclusivamente a:
  - `app/page.tsx` (entrada da rota `/` no App Router raiz)
  - `src/components/landing/*`
  - `src/constants/landing-data.ts`
  - `public/images/landing/*` (quando screenshots `.webp` forem adicionados)
  - `specs/002-landing-page/*` (artefatos Spec-Kit)
- **Zero alterações** em `app/layout.tsx`, `app/globals.css`, `app/(auth)/*`, `app/(owner)/*`, `app/(collaborator)/*`, `components/*` ou `lib/*`.

---

## 4. Validação Visual e Funcional em Produção Local

Subir o servidor de produção após o build:

```powershell
npm run start
```

Abrir `http://localhost:3000/` e verificar:

1. **Console & Hidratação**: zero erros ou warnings de hidratação no console e zero erros HTTP 404 (inclusive nas abas de `SystemShowcase` enquanto os `.webp` não existirem).
2. **Responsividade (sem scroll horizontal)**: testar larguras `320px`, `375px`, `768px` e `1440px`. Verificar que a tipografia gigante `{BRAND_NAME}` no footer não cria overflow horizontal.
3. **Paleta & Tipografia**:
   - Fundo `#FAFAFB`, aura radial verde esmeralda sutil apenas no Hero, faixa de métricas e footer em `#121215`, botões pílula sólidos (`#121215` ou `#15803D`) sem gradientes e sem tons de roxo.
   - `Plus Jakarta Sans` carregada no texto e `Instrument Serif` em itálico nos destaques dos títulos principais.
   - `tabular-nums` ativo nos números de métricas, preços (`R$ 89,90`, `R$ 149,90`, `R$ 269,90`) e duração de áudio (`0:08`).
4. **Interatividade e Animações**:
   - **HeroShowcase**: alternância entre Cena 1 e Cena 2 via pílula (`layoutId`), auto-rotação com pausa ao clicar/interagir, equalizador animado na Cena 2 e entrada `spring` do card VIP na Cena 1.
   - **HeroMetricsStrip & ProofNumbers**: `CountUp` e preenchimento sequencial dos círculos pontilhados ao entrar na viewport.
   - **HowItWorks**: linha conectora vertical preenchendo conforme scroll pelos 4 passos.
   - **SystemShowcase**: troca suave das 3 abas com fallback visual limpo.
   - **PricingSection**: efeito `SpotlightCard` com borda/brilho `#15803D` ao passar o mouse no plano Pro.
   - **FaqSection**: abrir/fechar cada uma das 5 perguntas por clique e por teclado (`Tab` + `Enter`/`Space`).
5. **Acessibilidade & `prefers-reduced-motion`**:
   - Ativar *Emulate CSS media feature prefers-reduced-motion: reduce* no DevTools e confirmar que animações de movimento/auto-rotação são desativadas mantendo todo o conteúdo legível.
   - Confirmar navegação via `Entrar` (`/login`) e `Testar Grátis` (`/register`) funcionando sem alterar as telas de autenticação existentes.
6. **Personalização da Marca**:
   - Alterar temporariamente `BRAND_NAME` em `src/constants/landing-data.ts` e confirmar propagação em Navbar, Hero, Mockups e Footer.
