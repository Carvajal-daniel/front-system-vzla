# SPEC: Landing Page Oficial — [NomeGo] by iLevenGo

> **Instrução de Execução:** Implemente esta Landing Page seguindo rigorosamente a arquitetura, a paleta de cores, as regras de animação (Kovalsk / React Bits / Transitions) e a **Regra de Isolamento** abaixo.

---

## 0. REGRA CRÍTICA DE ISOLAMENTO (NÃO TOCAR NO DASHBOARD)
- **PROIBIDO** modificar, refatorar, mover ou sobrescrever qualquer arquivo, layout, rota autenticada, estilo global ou componente existente do sistema/dashboard atual.
- Todo o código desta Landing Page deve ser **100% isolado**:
  - **Rota Principal:** `src/app/page.tsx` (caso o projeto use route groups, criar em `src/app/(marketing)/page.tsx` sem interferir nas rotas `/dashboard`, `/login` ou painel interno).
  - **Componentes Exclusivos:** `src/components/landing/*`
  - **Dados e Constantes:** `src/constants/landing-data.ts`
  - **Assets Estáticos:** `public/images/landing/*`
- Os mockups de Dashboard exibidos no Hero (`HeroShowcase.tsx`) devem ser **componentes visuais ilustrativos próprios**, sem importar código ou estado do dashboard real.

---

## 1. Identidade, Marca e Paleta de Cores

### Constantes Editáveis (`src/constants/landing-data.ts`)
- `export const BRAND_NAME = "[NomeGo]";` *(trocar facilmente quando o nome oficial for definido)*
- `export const AGENCY_NAME = "iLevenGo";`

### Paleta Oficial (Clean, Off-White, Grafite e Verde Esmeralda — SEM Roxo e SEM Botões Degradê)
- **Fundo Principal:** `#FAFAFB` (Off-white suave) com aura radial esmeralda muito sutil (`rgba(21, 128, 61, 0.05)`) apenas atrás do Hero.
- **Cards e Superfícies:** `#FFFFFF` com borda `#E4E4E7`.
- **Blocos de Alto Contraste (Faixa de Métricas e Footer):** `#121215` (Grafite profundo).
- **Cor Primária / Acento:** `#15803D` (Verde Esmeralda — hover `#166534`).
- **WhatsApp Oficial:** `#25D366` (nos ícones, badges e indicadores de mensagem).
- **Botões:** Pílulas sólidas (`rounded-full`) em `#121215` (texto `#FFFFFF`, hover `#27272A`) ou `#15803D` (texto `#FFFFFF`, hover `#166534`). **Não usar gradientes nos botões.**
- **Cores Semânticas nos Mockups:**
  - *Assinante VIP / Fidelidade:* `#D97706` (Âmbar) sobre `#FFFBEB`.
  - *Estoque Revenda:* `#2563EB` (Azul Royal) sobre `#EFF6FF`.
  - *Estoque Insumos:* `#0D9488` (Teal) sobre `#F0FDFA`.

### Tipografia & Interatividade
- **Fontes:** `Plus Jakarta Sans` (títulos e textos) + `Instrument Serif` em *itálico* para palavras-chave de destaque nos títulos principais.
- **Cursor:** Todos os elementos interativos (botões, abas, links, acordeão FAQ) devem possuir `cursor-pointer`.

---

## 2. Arquitetura de Animações (Kovalsk + React Bits + Transitions)
1. **Hero Interativo (Troca de Cenas com Física Fluida):**
   - Utilizar `AnimatePresence` e `layoutId` (Framer Motion / Transitions) para alternar suavemente entre **Cena 1 (Cliente Agendando 24h)** e **Cena 2 (Dono Controlando por Áudio)** sem saltos de layout.
   - Equalizador de áudio animado no balão de voz do dono e entrada suave (`spring`) do card de agendamento na grade do mini-dashboard.
2. **Entrada de Texto (`BlurText` / `SplitText`):**
   - Animar de forma sutil e elegante a entrada da headline principal no Hero.
3. **Contadores Numéricos (`CountUp` on `useInView`):**
   - Animar os números da faixa escura (`24/7`, `-70%`) e dos 3 círculos pontilhados (`< 5 seg`, `+38%`, `3x mais`) quando entrarem na viewport, preenchendo os pontos dos círculos em sequência.
4. **Linha do Tempo do "Como Funciona":**
   - Linha conectora vertical preenchida progressivamente conforme o scroll nos 4 passos.
5. **Destaque do Card Pro (`SpotlightCard`):**
   - Borda e brilho sutil em verde esmeralda (`#15803D`) ao passar o mouse no plano **Pro**.

---

## 3. Estrutura Detalhada das Seções

### Seção 1: Navbar Flutuante (`LandingNavbar.tsx`)
- Barra pílula centralizada no topo (`bg-white/85 backdrop-blur-md border border-zinc-200 rounded-full`).
- **Esquerda:** Logo `{BRAND_NAME}` + tag discreta `by {AGENCY_NAME}`.
- **Centro:** `Recursos` • `Como Funciona` • `Planos` • `FAQ`.
- **Direita:** Link `Entrar` (apontando para a rota de login existente) + Botão pílula `#121215` `Testar Grátis`.

### Seção 2: Hero Interativo — WhatsApp + Dashboard ao Vivo (`HeroSection.tsx`)
- **Badge Superior:** `Gestão & IA para Negócios de Beleza • Um produto {AGENCY_NAME}`
- **Headline (H1):** Gerencie seu negócio de beleza pelo WhatsApp *no piloto automático.*
- **Subheadline:** Enquanto nossa IA atende e agenda seus clientes 24h, você controla a operação por áudio no WhatsApp: lança despesas, reabastece estoque, pede relatórios e recebe sugestões inteligentes em segundos.
- **CTAs:**
  - Primário (`#15803D`): `Começar teste grátis de 7 dias`
  - Secundário (borda `#E4E4E7`, fundo `#FFFFFF`): `Ver como funciona`
  - Microcopy: `Sem cartão de crédito • Setup em 3 minutos`
- **Showcase Interativo Central (`HeroShowcase.tsx`):**
  - Seletor em pílula acima do mockup permitindo alternar (ou rodar automaticamente com pausa ao interagir) entre 2 cenas:
    - **Cena 1 — Atendimento ao Cliente (24h):** Celular WhatsApp à esquerda mostra cliente pedindo horário -> IA confirma -> Na grade da Agenda do Mini-Dashboard à direita surge o novo card com selo `Assinante VIP • Sem cobrança avulsa`.
    - **Cena 2 — Dono no Comando (Por Áudio):** Celular WhatsApp à esquerda mostra áudio do dono (`0:08`): *"Comprei 10 pomadas para revenda e 3 galões de shampoo de lavatório, deu 420 reais"* -> IA confirma -> No Mini-Dashboard à direita, o estoque atualiza separando **Revenda** (`+10`) e **Insumos** (`+3`) e o financeiro registra a despesa de `R$ 420,00`.
- **Faixa Escura de Métricas (Base do Hero — `#121215` `rounded-2xl`):**
  - **24/7** — *Atendimento e agenda automática no WhatsApp*
  - **Por Áudio** — *Estoque, despesas e relatórios falando*
  - **-70%** — *Redução de faltas com agenda blindada*

### Seção 3: Faixa de Segmentos (`SegmentsBar.tsx`)
- Sem fotos que limitem nichos. Pílulas minimalistas com ícones e hover suave:
  - `Salões de Beleza` • `Barbearias` • `Clínicas de Estética` • `Esmalterias` • `Studios de Sobrancelhas & Cílios` • `Spas & Bem-Estar` • `Negócios com Hora Marcada`.

### Seção 4: O Dono no Comando pelo WhatsApp (`OwnerVoiceFeature.tsx`)
- **Layout 2 Colunas:**
  - **Esquerda:** Título *"Controle sua operação inteira por áudio ou texto"* + texto explicando que o proprietário não precisa abrir planilhas no meio da correria para repor estoque (separando automaticamente revenda e insumos), lançar despesas, pedir relatórios comparativos ou solicitar sugestões de gestão + Botão pílula `#121215` `Testar comandos por voz`.
  - **Direita:** Card visual simulando a conversa do dono no WhatsApp com player de áudio, transcrição automática e resumo estruturado gerado pela IA.

### Seção 5: Recursos Principais (`FeaturesGrid.tsx`)
- **Grid de 3 Cards Clean (`bg-white border-zinc-200 rounded-2xl`):**
  1. **Recepcionista Virtual 24h:** Responde clientes no WhatsApp em linguagem natural, consulta disponibilidade real por profissional, envia lembretes e faz pós-atendimento automático.
  2. **Agenda Blindada & Clube VIP:** Impede agendamentos paralelos duplicados do mesmo cliente, reconhece assinantes VIP (isentando cobranças cobertas) e gerencia cartão fidelidade com reset manual seguro no balcão.
  3. **Comandas, Comissões & Copiloto:** Fechamento rápido de comandas, estoque separado (revenda/insumos), cálculo automático de comissões, financeiro protegido por **PIN** e Copiloto IA com radar de clientes sumidos.

### Seção 6: Como Funciona (`HowItWorks.tsx`)
- **Layout 2 Colunas:**
  - **Esquerda:** Título *"Como Funciona"* + resumo de como o WhatsApp conecta cliente, equipe e gestão + Botão pílula `#121215` `Criar minha conta`.
  - **Direita (4 passos numerados com linha conectora vertical animada):**
    1. **Cliente chama no WhatsApp:** Atendimento imediato 24h com a identidade do seu espaço.
    2. **Agendamento sem conflito:** A IA verifica horários livres, bloqueia duplicidade e envia lembrete automático.
    3. **Atendimento e comanda no balcão:** Profissional fecha a comanda em segundos, pontua na fidelidade (ou valida VIP) e calcula comissões.
    4. **Você gerencia por áudio:** Manda áudio no WhatsApp para repor estoque, lançar despesas, comparar resultados ou pedir sugestões.

### Seção 7: Por Dentro do Sistema (`SystemShowcase.tsx`)
- Abas interativas com transição fluida (`AnimatePresence`) exibindo os screenshots reais em `public/images/landing/` (incluir um placeholder visual elegante caso o arquivo `.webp` ainda não esteja na pasta):
  - **Aba 1 (`WhatsApp & Copiloto IA`):** `/images/landing/screen-copiloto.webp`
  - **Aba 2 (`Agenda Inteligente & VIP`):** `/images/landing/screen-agenda.webp`
  - **Aba 3 (`Estoque Revenda/Insumos & Comandas`):** `/images/landing/screen-estoque.webp`

### Seção 8: A Prova em Números (`ProofNumbers.tsx`)
- **3 Círculos Pontilhados Animados (estilo referência):**
  - `< 5 seg` — *Tempo médio de resposta da IA no WhatsApp*
  - `+38%` — *Agendamentos feitos fora do horário comercial*
  - `3x mais` — *Velocidade no controle de estoque e caixa por áudio*

### Seção 9: Planos e Preços (`PricingSection.tsx`)
- **3 Cards (Essencial, Pro [Destaque com borda `#15803D` e badge `Mais Escolhido`], Scale):**
  - **Essencial — R$ 89,90/mês:** Agenda blindada (sem duplicidade), comandas digitais, estoque (revenda/insumos), comissões, financeiro com PIN, Clube VIP, cartão fidelidade (reset manual) e lembretes automáticos.
  - **Pro — R$ 149,90/mês:** Tudo do Essencial + **Recepcionista IA 24h no WhatsApp**, **Comandos do Dono por Áudio/Texto (estoque, despesas e relatórios)**, fluxo expresso e pós-atendimento automático.
  - **Scale — R$ 269,90/mês:** Tudo do Pro + **Copiloto do Dono avançado**, comparações e sugestões estratégicas, **Radar de Churn**, resumo matinal automático e suporte à **API Oficial da Meta**.

### Seção 10: FAQ (`FaqSection.tsx`)
- Acordeão animado com 5 perguntas frequentes:
  1. Preciso trocar meu número atual de WhatsApp?
  2. Como funciona o controle de estoque e despesas por áudio do dono?
  3. Como o sistema identifica e trata clientes do Clube de Assinaturas VIP?
  4. Posso cadastrar vários profissionais e calcular comissões diferentes?
  5. Existe fidelidade ou multa para cancelar?

### Seção 11: Footer Escuro de Alto Impacto (`LandingFooter.tsx`)
- Fundo `#121215`, frase *"Gestão inteligente começa no WhatsApp."* à esquerda, links organizados à direita (`Produto`, `{AGENCY_NAME}`, `Suporte`), copyright e a tipografia gigante branca `{BRAND_NAME}` cortada sutilmente na borda inferior.