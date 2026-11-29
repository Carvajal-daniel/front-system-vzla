# Etapas — Ajustes de layout (Configurações, Horários, WhatsApp, Inbox) e remoção da aparência de IA

> Este arquivo **substitui** as especificações anteriores de: menu lateral interno de Configurações (Etapa 1), Horários (Etapa 2) e WhatsApp (Etapa 5) do `etapas-refinamento-configuracoes.md`. Em caso de conflito, vale este. As demais etapas do roteiro anterior continuam valendo.
> Se o roteiro anterior ainda estiver em execução, termine a etapa atual, faça o commit e só então comece por aqui.

## Regras gerais

- Leia `AGENTS.md`, `DESIGN.md` e `docs/design-audit.md` antes de começar. Eles vencem este arquivo em caso de conflito.
- **Não crie cor nova.** Use sempre os tokens existentes (`primary`, `bg-card`, `border-border`, `text-muted-foreground`...). O `primary` muda conforme o tema (nos prints aparece ciano no escuro e verde no claro), então **nunca use cor fixa para destaque**.
- Teste **tema escuro e claro** em todas as telas alteradas.
- Larguras de teste: 390px, 768px, 1280px e 1920px.
- Cada etapa: `npx tsc --noEmit`, `git diff --check` e ESLint **somente nos arquivos alterados** (zero erros novos; não corrigir o baseline antigo). Depois marque os checkboxes e faça **um commit por etapa** (`ajuste A: ...`).
- Não renomear rotas, variáveis, tipos, campos de API, colunas ou nomes de arquivo. Só mudar o que o usuário vê.
- Sem informação repetida na mesma tela.
- Se precisar de uma decisão de produto, use a ferramenta de pergunta; se não houver resposta, adote o padrão conservador indicado e registre no resumo final.

---

## Etapa A — Configurações como submenu da sidebar principal

**Problema:** o menu interno de Configurações ocupa espaço, deixa o conteúdo espremido e parece separado do sistema.

**Objetivo:** as seções passam a ser subitens do item **Configurações** na sidebar, exatamente como **Equipe → Profissionais** já funciona.

```
SISTEMA
⚙ Configurações            ⌃
    • Empresa
    • Horários
    • Agendamento online
    • Clientes e avaliações
    • Comunicação
    • Pacotes
    • WhatsApp
    • Segurança
    • Aparência
    • Meu plano
```

- [x] Reaproveitar o componente/padrão de grupo expansível já usado em "Equipe" (ponto + rótulo, item ativo destacado, mesma animação).
- [x] **Remover** o menu lateral interno do `settings-panel.tsx`, os rótulos NEGÓCIO / RELACIONAMENTO / CONTA e o título grande "Configurações da empresa".
- [x] Cada subitem tem rota própria ou parâmetro de URL (usar o mecanismo que já existe). Recarregar a página mantém a seção; o botão voltar do navegador funciona.
- [x] Clicar em "Configurações" expande o grupo e abre a última seção visitada (padrão: Empresa). O grupo abre sozinho quando a rota atual é de Configurações.
- [x] Sidebar recolhida: seguir o comportamento dos outros grupos. No mobile, o submenu aparece dentro do drawer.
- [x] "Meu plano" e "WhatsApp" ficam **só** aqui (sem duplicar em outro menu). Rótulo "WhatsApp & IA" vira **"WhatsApp"**.
- [x] **Largura:** o conteúdo ocupa de 90% a 100% da área principal (`w-full`, padding `px-4 sm:px-6 lg:px-8`). Sem coluna central estreita. Formulários simples podem usar `max-w-3xl` dentro de um grid de 2 colunas em telas ≥1280px.
- [x] Cabeçalho de cada seção: ícone + título + descrição curta em uma linha só.

**Critério de aceite:** não existe mais menu lateral dentro da página; ao clicar em Configurações os subitens aparecem na sidebar e o conteúdo usa a tela toda.

---

## Etapa B — Horários (mais visível)

**Problemas vistos no print:** os campos de hora aparecem cortados ("08:0(", "22:0("), o nome do dia fica apertado e a barra de linha do tempo é fina demais para ler.

```
[ 7 dias abertos ] [ Semana 08:00–22:00 ] [ Grade: 5 | 10 | 15 | 30 | 60 min ]   Atalhos: [09–18h] [08–20h] [08–22h] [Copiar 1º dia p/ todos]

               06    08    10    12    14    16    18    20    22    24    ← eixo único, fixo no topo da lista
[●] Segunda   [ 08:00 ] → [ 22:00 ]   + Intervalo   ░░░██████████████████░░   08:00 – 22:00
[●] Terça     [ 08:00 ] → [ 22:00 ]   + Intervalo   ░░░██████████████████░░   08:00 – 22:00
[ ] Domingo   Fechado                                ▒▒▒▒▒▒ fechado ▒▒▒▒▒▒
```

- [ ] **Uma barra de ferramentas só** no topo: resumo (dias abertos, faixa da semana, grade em segmentado) + atalhos. Remover o card grande "Grade da agenda" com parágrafo e o rótulo duplicado "Intervalo da grade interna".
- [ ] **Um eixo de horas compartilhado** (sticky) alinhado com as barras de todos os dias. Cada linha tem barra grossa (`h-3`/`h-4`, arredondada) com a faixa escrita ao lado.
- [ ] Linha com altura mínima de 64px. Em ≥1280px, colunas fixas: `180px | 132px | 24px | 132px | auto | minmax(280px,1fr)`. Abaixo disso, a linha quebra em duas: dia + horários em cima e barra em largura total embaixo.
- [ ] **Campos de hora com no mínimo 132px**, `tabular-nums`, sem truncar nada (conferir "08:00" e "22:00" completos, com o ícone de relógio).
- [ ] Intervalos (pausas) como chips com início/fim e botão remover; na barra aparecem como vãos hachurados.
- [ ] Dia fechado: linha esmaecida, sem campos, trilho listrado com "Fechado".
- [ ] Mesmo formato de dados salvo hoje; validação inline (fechar depois de abrir).

**Critério de aceite:** em 1280px todos os horários aparecem inteiros e a semana inteira é entendida de relance.

---

## Etapa C — WhatsApp (aba Conexão & Canais)

**Problemas vistos no print:** três cartões de resumo repetidos em todas as abas, texto demais, dois cards gigantes lado a lado com formulário aberto, checkbox "Definir como canal receptivo único" ainda presente e link "Voltar para Configurações" que não faz mais sentido.

```
WhatsApp                                                         [↻ Atualizar status]
[Conexão & Canais] [Recepcionista] [Lembretes & Regras] [Inbox]

● Conectado  +55 85 9792-6400   │   16 lembretes (30 dias)   │   1 conversa aguardando atendente  [Abrir Inbox →]

Qual canal vai atender suas mensagens?   Só um por vez, para não duplicar respostas.
┌ ◉ WhatsApp por QR Code ─────────┐   ┌ ○ API Oficial da Meta   [Recomendado] ┐
│ ● Conectado                     │   │ ○ Não configurada                      │
│ Conexão rápida por QR Code      │   │ Estável e sem risco de banimento       │
│ ✓ Atendimento 24/7              │   │ ✓ Templates aprovados pela Meta        │
│ ✓ Lembretes e pesquisas         │   │ ✓ Campanhas em lote                    │
│ ✓ Inbox e envios manuais        │   │                                        │
└─────────────────────────────────┘   └────────────────────────────────────────┘

┌ Configuração: WhatsApp por QR Code ───────────────────────────────────────────────┐
│ [Configurar] [Desconectar]            ▸ Aviso de risco (recolhido)                  │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

- [ ] **Uma faixa de status única** (conexão, lembretes dos últimos 30 dias, fila humana + "Abrir Inbox") usada em **todas as abas**, no lugar dos três cartões grandes repetidos.
- [ ] Os dois canais viram **cards selecionáveis** (radio) de mesma altura. O selecionado define quem recebe as mensagens. API Oficial só pode ser selecionada depois de configurada (com dica "Configure primeiro").
- [ ] Nomes simples: "API Não Oficial (Evolution API)" → **"WhatsApp por QR Code"** (manter "Evolution API" como legenda pequena); "API Oficial da Meta" mantém o nome, com selo "Recomendado".
- [ ] Abaixo, **um único painel de configuração do canal selecionado** (o outro fica só resumido no card):
  - QR Code: Configurar, Desconectar e o **aviso de risco recolhido** (`details`, tom amber).
  - API Oficial: provedor em chips (Datafy/YCloud), Phone Number ID, API Token com mostrar/ocultar, Webhook URL somente leitura com **Copiar** e toast, botões Testar conexão e Salvar (desabilitado até preencher). Campos em 2 colunas em telas largas.
- [ ] **Remover** o checkbox "Definir como canal receptivo único" (o seletor já faz isso) e o link "Voltar para Configurações".
- [ ] Mesma lógica/endpoints de conexão de hoje; mudar só apresentação e o seletor (que grava no mesmo campo da regra atual).

**Critério de aceite:** em 5 segundos dá para saber se está conectado, qual canal responde e onde configurar.

---

## Etapa D — Aba "Recepcionista" (antes "Recepcionista IA")

**Problemas vistos no print:** resumo repetido, toggle "Apenas Lembretes (Pausar IA)" confuso (lógica invertida), seis tópicos em grade 2×3 sem hierarquia.

```
┌ Atendimento automático ──────────────┐   ┌ Personalização               ▓▓▓▓▓▓▓▓ 6 de 6 ┐
│ [●━] Responder mensagens             │   │ 1  Nome e apresentação        Bia · Cordial   ✓  › │
│      automaticamente                 │   │ 2  Clientes recorrentes       ...             ✓  › │
│ Uso do mês   22 / 50  ▓▓▓░░░░░░░     │   │ 3  Pagamento e cancelamento   ...             ✓  › │
│ [Testar no simulador]                │   │ 4  Planos de assinatura       ...             ✓  › │
└──────────────────────────────────────┘   │ 5  Quando transferir p/ humano 4 regras       ✓  › │
                                           │ 6  Instruções extras          ...             ✓  › │
                                           └──────────────────────────────────────────────────┘
```

- [ ] Usar a mesma faixa de status da Etapa C no topo (sem os três cartões).
- [ ] Coluna esquerda (360–400px, `sticky`): card **Atendimento automático** com **um toggle** "Responder mensagens automaticamente", medidor de uso do mês e botão "Testar no simulador".
- [ ] **Atenção à lógica:** o toggle antigo era "Apenas lembretes (pausar)". Na interface, **ligado = não pausado**. Inverter só na camada visual (`checked = !pausado`); **não alterar o dado salvo**.
- [ ] Coluna direita: lista **vertical** dos 6 tópicos (número, título, resumo do valor atual, ✓ ou "Configurar" em amber, seta). Clicar abre o editor que já existe (drawer/modal). Barra de progresso "x de 6 configurados".
- [ ] Aba renomeada para **"Recepcionista"**; títulos sem a palavra "IA" (ver Etapa F).
- [ ] Aba **Lembretes & Regras**: mesma faixa de status e a mesma linguagem visual.

**Critério de aceite:** dá para ligar/desligar o atendimento automático e ver o que falta configurar sem ler texto longo.

---

## Etapa E — Inbox em altura total

**Problema:** o Inbox não ocupa a altura da tela e a página inteira rola.

```
┌ Inbox   [Todas | Automático | Manual]                    [Simular cliente] [Conexão] [↻] ┐
├────────────────────────┬────────────────────────────────────────────────────────────────┤
│ 🔎 Buscar              │ Carvajal Daniel  +55...                        [Automático|Manual] │  ← fixo
│ ────────────────────── │ ───────────────────────────────────────────────────────────────── │
│ conversas              │ mensagens (rolagem própria, abre no fim)                           │
│ (rolagem própria,      │                                                                    │
│  340px de largura)     │ ───────────────────────────────────────────────────────────────── │
│                        │ [ Digite para responder manualmente…              ] [Enviar]       │  ← fixo na base
└────────────────────────┴────────────────────────────────────────────────────────────────────┘
```

- [ ] A página ocupa **exatamente a altura disponível** abaixo do header do app (`h-full`/`flex-1` com `min-h-0` nos pais, ou `h-[calc(100dvh-<header>)]` usando a variável/constante de layout que já existir). **Sem barra de rolagem da página** nesta rota.
- [ ] Rolam apenas: a lista de conversas e a área de mensagens. Cabeçalho da conversa e campo de resposta ficam **fixos**.
- [ ] Largura total (sem `max-w`). Lista com ~340px e conversa ocupando o resto.
- [ ] Remover a segunda barra de abas "Inbox & Atendimento | Recepcionista" duplicada e o parágrafo de descrição (no máximo uma linha). Filtros Todas / Automático / Manual ficam na barra superior ou sobre a lista, **em um lugar só**.
- [ ] Mensagens: bolhas com largura máxima ~70%, `whitespace-pre-wrap`, rolagem automática para a última mensagem, contador de não lidas na lista.
- [ ] Mobile: lista e conversa viram duas telas, com botão voltar; estado vazio quando nenhuma conversa está selecionada.
- [ ] Conferir em 1366×768 e 1920×1080: o campo de resposta nunca sai da tela.

**Critério de aceite:** o campo de resposta fica sempre visível na base e nenhuma rolagem da página aparece.

---

## Etapa F — Remover a aparência de IA do sistema inteiro

**Interpretação adotada:** tirar do que o usuário vê tudo o que faz o sistema "parecer IA" (ícones de brilho/robô, a sigla "IA", nomes de modelo, jargão). **As funcionalidades continuam funcionando.** Alterar somente textos visíveis e ícones.

- [ ] **Inventário** (salvar em `docs/design-audit.md`, tabela arquivo | item | substituição):
  - ícones lucide: `Sparkles`, `Sparkle`, `Wand`/`Wand2`, `Bot`, `Brain`/`BrainCircuit`, `Stars`, `Cpu` e emojis ✨🤖;
  - textos: `IA`, "Inteligência Artificial", "Gemini", "GPT", "OpenAI", "Piloto Automático", "Agente", "Assistente", "robô", "mágico";
  - efeitos de brilho/shimmer/gradiente "mágico" usados só como sinal de IA;
  - **também** as páginas públicas (`[slug]`, `book`, `review`), toasts, `aria-label`, `title`, metadados, textos de plano/faturas.
- [ ] **Ícones:** trocar por ícones neutros já usados no projeto (mensagem, fone de atendimento, lista, lâmpada para insights). Ex.: o card "Padrão com Botões" (hoje com brilho) passa a usar ícone de botões/lista.
- [ ] **Glossário (só texto visível):**

| Hoje | Passa a ser |
|---|---|
| Recepcionista IA | Recepcionista virtual (aba: **Recepcionista**) |
| IA ativa (lista do Inbox) | Automático |
| Toggle IA / Manual | Automático / Manual |
| Agente IA · GEMINI | Atendimento automático (**nunca** exibir nome de modelo/provedor) |
| Piloto Automático | Atendimento automático |
| Apenas Lembretes (Pausar IA) | Responder mensagens automaticamente (lógica invertida só na UI, ver Etapa D) |
| Sessões de IA | Atendimentos automáticos |
| Conexão & IA | Conexão |
| WhatsApp & IA | WhatsApp |

- [ ] Planos e faturas: trocar "sessões de IA / mês" por "atendimentos automáticos / mês" **somente no texto exibido**.
- [ ] **Decisões a registrar (padrão conservador se ninguém responder):**
  - Botão **"Assistente"** da sidebar e **botão flutuante** roxo com brilho: manter a função, **trocar só o ícone** por um neutro, e perguntar ao dono se quer removê-los.
  - Item de menu **"Inteligência"** (Análise) e o selo "Insights": manter o nome (é análise de dados), trocar apenas o ícone se parecer IA.
- [ ] Conferir que não restou nenhuma ocorrência visível pelo grep; a lista de exceções permitidas (nomes internos de código, rotas, campos de API) vai no `design-audit.md`.

**Critério de aceite:** em nenhuma tela do painel nem das páginas públicas aparecem ícones de brilho/robô, a sigla "IA" ou nome de modelo.

---

## Etapa G — Verificação final

- [ ] `npx tsc --noEmit`, ESLint nos arquivos alterados e `npm run build` passando.
- [ ] Capturas (ou conferência visual) de Horários, WhatsApp (todas as abas) e Inbox em 390 / 768 / 1280 / 1920px, nos dois temas.
- [ ] Deep link e atualização de página funcionando em todas as seções de Configurações.
- [ ] Persistência: Horários, canal ativo do WhatsApp e o toggle de atendimento automático (inversão correta).
- [ ] Atualizar `docs/design-audit.md`: mudanças por etapa, componentes compartilhados criados, termos substituídos e decisões pendentes.
- [ ] Resumo final com arquivos alterados por etapa, o que foi verificado e o que depende do dono.
