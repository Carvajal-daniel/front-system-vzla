# Etapas â€” Ajustes de layout (ConfiguraÃ§Ãµes, HorÃ¡rios, WhatsApp, Inbox) e remoÃ§Ã£o da aparÃªncia de IA

> Este arquivo **substitui** as especificaÃ§Ãµes anteriores de: menu lateral interno de ConfiguraÃ§Ãµes (Etapa 1), HorÃ¡rios (Etapa 2) e WhatsApp (Etapa 5) do `etapas-refinamento-configuracoes.md`. Em caso de conflito, vale este. As demais etapas do roteiro anterior continuam valendo.
> Se o roteiro anterior ainda estiver em execuÃ§Ã£o, termine a etapa atual, faÃ§a o commit e sÃ³ entÃ£o comece por aqui.

## Regras gerais

- Leia `AGENTS.md`, `DESIGN.md` e `docs/design-audit.md` antes de comeÃ§ar. Eles vencem este arquivo em caso de conflito.
- **NÃ£o crie cor nova.** Use sempre os tokens existentes (`primary`, `bg-card`, `border-border`, `text-muted-foreground`...). O `primary` muda conforme o tema (nos prints aparece ciano no escuro e verde no claro), entÃ£o **nunca use cor fixa para destaque**.
- Teste **tema escuro e claro** em todas as telas alteradas.
- Larguras de teste: 390px, 768px, 1280px e 1920px.
- Cada etapa: `npx tsc --noEmit`, `git diff --check` e ESLint **somente nos arquivos alterados** (zero erros novos; nÃ£o corrigir o baseline antigo). Depois marque os checkboxes e faÃ§a **um commit por etapa** (`ajuste A: ...`).
- NÃ£o renomear rotas, variÃ¡veis, tipos, campos de API, colunas ou nomes de arquivo. SÃ³ mudar o que o usuÃ¡rio vÃª.
- Sem informaÃ§Ã£o repetida na mesma tela.
- Se precisar de uma decisÃ£o de produto, use a ferramenta de pergunta; se nÃ£o houver resposta, adote o padrÃ£o conservador indicado e registre no resumo final.

---

## Etapa A â€” ConfiguraÃ§Ãµes como submenu da sidebar principal

**Problema:** o menu interno de ConfiguraÃ§Ãµes ocupa espaÃ§o, deixa o conteÃºdo espremido e parece separado do sistema.

**Objetivo:** as seÃ§Ãµes passam a ser subitens do item **ConfiguraÃ§Ãµes** na sidebar, exatamente como **Equipe â†’ Profissionais** jÃ¡ funciona.

```
SISTEMA
âš™ ConfiguraÃ§Ãµes            âŒƒ
    â€¢ Empresa
    â€¢ HorÃ¡rios
    â€¢ Agendamento online
    â€¢ Clientes e avaliaÃ§Ãµes
    â€¢ ComunicaÃ§Ã£o
    â€¢ Pacotes
    â€¢ WhatsApp
    â€¢ SeguranÃ§a
    â€¢ AparÃªncia
    â€¢ Meu plano
```

- [x] Reaproveitar o componente/padrÃ£o de grupo expansÃ­vel jÃ¡ usado em "Equipe" (ponto + rÃ³tulo, item ativo destacado, mesma animaÃ§Ã£o).
- [x] **Remover** o menu lateral interno do `settings-panel.tsx`, os rÃ³tulos NEGÃ“CIO / RELACIONAMENTO / CONTA e o tÃ­tulo grande "ConfiguraÃ§Ãµes da empresa".
- [x] Cada subitem tem rota prÃ³pria ou parÃ¢metro de URL (usar o mecanismo que jÃ¡ existe). Recarregar a pÃ¡gina mantÃ©m a seÃ§Ã£o; o botÃ£o voltar do navegador funciona.
- [x] Clicar em "ConfiguraÃ§Ãµes" expande o grupo e abre a Ãºltima seÃ§Ã£o visitada (padrÃ£o: Empresa). O grupo abre sozinho quando a rota atual Ã© de ConfiguraÃ§Ãµes.
- [x] Sidebar recolhida: seguir o comportamento dos outros grupos. No mobile, o submenu aparece dentro do drawer.
- [x] "Meu plano" e "WhatsApp" ficam **sÃ³** aqui (sem duplicar em outro menu). RÃ³tulo "WhatsApp & IA" vira **"WhatsApp"**.
- [x] **Largura:** o conteÃºdo ocupa de 90% a 100% da Ã¡rea principal (`w-full`, padding `px-4 sm:px-6 lg:px-8`). Sem coluna central estreita. FormulÃ¡rios simples podem usar `max-w-3xl` dentro de um grid de 2 colunas em telas â‰¥1280px.
- [x] CabeÃ§alho de cada seÃ§Ã£o: Ã­cone + tÃ­tulo + descriÃ§Ã£o curta em uma linha sÃ³.

**CritÃ©rio de aceite:** nÃ£o existe mais menu lateral dentro da pÃ¡gina; ao clicar em ConfiguraÃ§Ãµes os subitens aparecem na sidebar e o conteÃºdo usa a tela toda.

---

## Etapa B â€” HorÃ¡rios (mais visÃ­vel)

**Problemas vistos no print:** os campos de hora aparecem cortados ("08:0(", "22:0("), o nome do dia fica apertado e a barra de linha do tempo Ã© fina demais para ler.

```
[ 7 dias abertos ] [ Semana 08:00â€“22:00 ] [ Grade: 5 | 10 | 15 | 30 | 60 min ]   Atalhos: [09â€“18h] [08â€“20h] [08â€“22h] [Copiar 1Âº dia p/ todos]

               06    08    10    12    14    16    18    20    22    24    â† eixo Ãºnico, fixo no topo da lista
[â—] Segunda   [ 08:00 ] â†’ [ 22:00 ]   + Intervalo   â–‘â–‘â–‘â–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–‘â–‘   08:00 â€“ 22:00
[â—] TerÃ§a     [ 08:00 ] â†’ [ 22:00 ]   + Intervalo   â–‘â–‘â–‘â–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–ˆâ–‘â–‘   08:00 â€“ 22:00
[ ] Domingo   Fechado                                â–’â–’â–’â–’â–’â–’ fechado â–’â–’â–’â–’â–’â–’
```

- [x] **Uma barra de ferramentas sÃ³** no topo: resumo (dias abertos, faixa da semana, grade em segmentado) + atalhos. Remover o card grande "Grade da agenda" com parÃ¡grafo e o rÃ³tulo duplicado "Intervalo da grade interna".
- [x] **Um eixo de horas compartilhado** (sticky) alinhado com as barras de todos os dias. Cada linha tem barra grossa (`h-3`/`h-4`, arredondada) com a faixa escrita ao lado.
- [x] Linha com altura mÃ­nima de 64px. Em â‰¥1280px, colunas fixas: `180px | 132px | 24px | 132px | auto | minmax(280px,1fr)`. Abaixo disso, a linha quebra em duas: dia + horÃ¡rios em cima e barra em largura total embaixo.
- [x] **Campos de hora com no mÃ­nimo 132px**, `tabular-nums`, sem truncar nada (conferir "08:00" e "22:00" completos, com o Ã­cone de relÃ³gio).
- [x] Intervalos (pausas) como chips com inÃ­cio/fim e botÃ£o remover; na barra aparecem como vÃ£os hachurados.
- [x] Dia fechado: linha esmaecida, sem campos, trilho listrado com "Fechado".
- [x] Mesmo formato de dados salvo hoje; validaÃ§Ã£o inline (fechar depois de abrir).

**CritÃ©rio de aceite:** em 1280px todos os horÃ¡rios aparecem inteiros e a semana inteira Ã© entendida de relance.

---

## Etapa C â€” WhatsApp (aba ConexÃ£o & Canais)

**Problemas vistos no print:** trÃªs cartÃµes de resumo repetidos em todas as abas, texto demais, dois cards gigantes lado a lado com formulÃ¡rio aberto, checkbox "Definir como canal receptivo Ãºnico" ainda presente e link "Voltar para ConfiguraÃ§Ãµes" que nÃ£o faz mais sentido.

```
WhatsApp                                                         [â†» Atualizar status]
[ConexÃ£o & Canais] [Recepcionista] [Lembretes & Regras] [Inbox]

â— Conectado  +55 85 9792-6400   â”‚   16 lembretes (30 dias)   â”‚   1 conversa aguardando atendente  [Abrir Inbox â†’]

Qual canal vai atender suas mensagens?   SÃ³ um por vez, para nÃ£o duplicar respostas.
â”Œ â—‰ WhatsApp por QR Code â”€â”€â”€â”€â”€â”€â”€â”€â”€â”   â”Œ â—‹ API Oficial da Meta   [Recomendado] â”
â”‚ â— Conectado                     â”‚   â”‚ â—‹ NÃ£o configurada                      â”‚
â”‚ ConexÃ£o rÃ¡pida por QR Code      â”‚   â”‚ EstÃ¡vel e sem risco de banimento       â”‚
â”‚ âœ“ Atendimento 24/7              â”‚   â”‚ âœ“ Templates aprovados pela Meta        â”‚
â”‚ âœ“ Lembretes e pesquisas         â”‚   â”‚ âœ“ Campanhas em lote                    â”‚
â”‚ âœ“ Inbox e envios manuais        â”‚   â”‚                                        â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜   â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜

â”Œ ConfiguraÃ§Ã£o: WhatsApp por QR Code â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚ [Configurar] [Desconectar]            â–¸ Aviso de risco (recolhido)                  â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

- [ ] **Uma faixa de status Ãºnica** (conexÃ£o, lembretes dos Ãºltimos 30 dias, fila humana + "Abrir Inbox") usada em **todas as abas**, no lugar dos trÃªs cartÃµes grandes repetidos.
- [ ] Os dois canais viram **cards selecionÃ¡veis** (radio) de mesma altura. O selecionado define quem recebe as mensagens. API Oficial sÃ³ pode ser selecionada depois de configurada (com dica "Configure primeiro").
- [ ] Nomes simples: "API NÃ£o Oficial (Evolution API)" â†’ **"WhatsApp por QR Code"** (manter "Evolution API" como legenda pequena); "API Oficial da Meta" mantÃ©m o nome, com selo "Recomendado".
- [ ] Abaixo, **um Ãºnico painel de configuraÃ§Ã£o do canal selecionado** (o outro fica sÃ³ resumido no card):
  - QR Code: Configurar, Desconectar e o **aviso de risco recolhido** (`details`, tom amber).
  - API Oficial: provedor em chips (Datafy/YCloud), Phone Number ID, API Token com mostrar/ocultar, Webhook URL somente leitura com **Copiar** e toast, botÃµes Testar conexÃ£o e Salvar (desabilitado atÃ© preencher). Campos em 2 colunas em telas largas.
- [ ] **Remover** o checkbox "Definir como canal receptivo Ãºnico" (o seletor jÃ¡ faz isso) e o link "Voltar para ConfiguraÃ§Ãµes".
- [ ] Mesma lÃ³gica/endpoints de conexÃ£o de hoje; mudar sÃ³ apresentaÃ§Ã£o e o seletor (que grava no mesmo campo da regra atual).

**CritÃ©rio de aceite:** em 5 segundos dÃ¡ para saber se estÃ¡ conectado, qual canal responde e onde configurar.

---

## Etapa D â€” Aba "Recepcionista" (antes "Recepcionista IA")

**Problemas vistos no print:** resumo repetido, toggle "Apenas Lembretes (Pausar IA)" confuso (lÃ³gica invertida), seis tÃ³picos em grade 2Ã—3 sem hierarquia.

```
â”Œ Atendimento automÃ¡tico â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”   â”Œ PersonalizaÃ§Ã£o               â–“â–“â–“â–“â–“â–“â–“â–“ 6 de 6 â”
â”‚ [â—â”] Responder mensagens             â”‚   â”‚ 1  Nome e apresentaÃ§Ã£o        Bia Â· Cordial   âœ“  â€º â”‚
â”‚      automaticamente                 â”‚   â”‚ 2  Clientes recorrentes       ...             âœ“  â€º â”‚
â”‚ Uso do mÃªs   22 / 50  â–“â–“â–“â–‘â–‘â–‘â–‘â–‘â–‘â–‘     â”‚   â”‚ 3  Pagamento e cancelamento   ...             âœ“  â€º â”‚
â”‚ [Testar no simulador]                â”‚   â”‚ 4  Planos de assinatura       ...             âœ“  â€º â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜   â”‚ 5  Quando transferir p/ humano 4 regras       âœ“  â€º â”‚
                                           â”‚ 6  InstruÃ§Ãµes extras          ...             âœ“  â€º â”‚
                                           â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

- [ ] Usar a mesma faixa de status da Etapa C no topo (sem os trÃªs cartÃµes).
- [ ] Coluna esquerda (360â€“400px, `sticky`): card **Atendimento automÃ¡tico** com **um toggle** "Responder mensagens automaticamente", medidor de uso do mÃªs e botÃ£o "Testar no simulador".
- [ ] **AtenÃ§Ã£o Ã  lÃ³gica:** o toggle antigo era "Apenas lembretes (pausar)". Na interface, **ligado = nÃ£o pausado**. Inverter sÃ³ na camada visual (`checked = !pausado`); **nÃ£o alterar o dado salvo**.
- [ ] Coluna direita: lista **vertical** dos 6 tÃ³picos (nÃºmero, tÃ­tulo, resumo do valor atual, âœ“ ou "Configurar" em amber, seta). Clicar abre o editor que jÃ¡ existe (drawer/modal). Barra de progresso "x de 6 configurados".
- [ ] Aba renomeada para **"Recepcionista"**; tÃ­tulos sem a palavra "IA" (ver Etapa F).
- [ ] Aba **Lembretes & Regras**: mesma faixa de status e a mesma linguagem visual.

**CritÃ©rio de aceite:** dÃ¡ para ligar/desligar o atendimento automÃ¡tico e ver o que falta configurar sem ler texto longo.

---

## Etapa E â€” Inbox em altura total

**Problema:** o Inbox nÃ£o ocupa a altura da tela e a pÃ¡gina inteira rola.

```
â”Œ Inbox   [Todas | AutomÃ¡tico | Manual]                    [Simular cliente] [ConexÃ£o] [â†»] â”
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ ðŸ”Ž Buscar              â”‚ Carvajal Daniel  +55...                        [AutomÃ¡tico|Manual] â”‚  â† fixo
â”‚ â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ â”‚ â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ â”‚
â”‚ conversas              â”‚ mensagens (rolagem prÃ³pria, abre no fim)                           â”‚
â”‚ (rolagem prÃ³pria,      â”‚                                                                    â”‚
â”‚  340px de largura)     â”‚ â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ â”‚
â”‚                        â”‚ [ Digite para responder manualmenteâ€¦              ] [Enviar]       â”‚  â† fixo na base
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

- [ ] A pÃ¡gina ocupa **exatamente a altura disponÃ­vel** abaixo do header do app (`h-full`/`flex-1` com `min-h-0` nos pais, ou `h-[calc(100dvh-<header>)]` usando a variÃ¡vel/constante de layout que jÃ¡ existir). **Sem barra de rolagem da pÃ¡gina** nesta rota.
- [ ] Rolam apenas: a lista de conversas e a Ã¡rea de mensagens. CabeÃ§alho da conversa e campo de resposta ficam **fixos**.
- [ ] Largura total (sem `max-w`). Lista com ~340px e conversa ocupando o resto.
- [ ] Remover a segunda barra de abas "Inbox & Atendimento | Recepcionista" duplicada e o parÃ¡grafo de descriÃ§Ã£o (no mÃ¡ximo uma linha). Filtros Todas / AutomÃ¡tico / Manual ficam na barra superior ou sobre a lista, **em um lugar sÃ³**.
- [ ] Mensagens: bolhas com largura mÃ¡xima ~70%, `whitespace-pre-wrap`, rolagem automÃ¡tica para a Ãºltima mensagem, contador de nÃ£o lidas na lista.
- [ ] Mobile: lista e conversa viram duas telas, com botÃ£o voltar; estado vazio quando nenhuma conversa estÃ¡ selecionada.
- [ ] Conferir em 1366Ã—768 e 1920Ã—1080: o campo de resposta nunca sai da tela.

**CritÃ©rio de aceite:** o campo de resposta fica sempre visÃ­vel na base e nenhuma rolagem da pÃ¡gina aparece.

---

## Etapa F â€” Remover a aparÃªncia de IA do sistema inteiro

**InterpretaÃ§Ã£o adotada:** tirar do que o usuÃ¡rio vÃª tudo o que faz o sistema "parecer IA" (Ã­cones de brilho/robÃ´, a sigla "IA", nomes de modelo, jargÃ£o). **As funcionalidades continuam funcionando.** Alterar somente textos visÃ­veis e Ã­cones.

- [ ] **InventÃ¡rio** (salvar em `docs/design-audit.md`, tabela arquivo | item | substituiÃ§Ã£o):
  - Ã­cones lucide: `Sparkles`, `Sparkle`, `Wand`/`Wand2`, `Bot`, `Brain`/`BrainCircuit`, `Stars`, `Cpu` e emojis âœ¨ðŸ¤–;
  - textos: `IA`, "InteligÃªncia Artificial", "Gemini", "GPT", "OpenAI", "Piloto AutomÃ¡tico", "Agente", "Assistente", "robÃ´", "mÃ¡gico";
  - efeitos de brilho/shimmer/gradiente "mÃ¡gico" usados sÃ³ como sinal de IA;
  - **tambÃ©m** as pÃ¡ginas pÃºblicas (`[slug]`, `book`, `review`), toasts, `aria-label`, `title`, metadados, textos de plano/faturas.
- [ ] **Ãcones:** trocar por Ã­cones neutros jÃ¡ usados no projeto (mensagem, fone de atendimento, lista, lÃ¢mpada para insights). Ex.: o card "PadrÃ£o com BotÃµes" (hoje com brilho) passa a usar Ã­cone de botÃµes/lista.
- [ ] **GlossÃ¡rio (sÃ³ texto visÃ­vel):**

| Hoje | Passa a ser |
|---|---|
| Recepcionista IA | Recepcionista virtual (aba: **Recepcionista**) |
| IA ativa (lista do Inbox) | AutomÃ¡tico |
| Toggle IA / Manual | AutomÃ¡tico / Manual |
| Agente IA Â· GEMINI | Atendimento automÃ¡tico (**nunca** exibir nome de modelo/provedor) |
| Piloto AutomÃ¡tico | Atendimento automÃ¡tico |
| Apenas Lembretes (Pausar IA) | Responder mensagens automaticamente (lÃ³gica invertida sÃ³ na UI, ver Etapa D) |
| SessÃµes de IA | Atendimentos automÃ¡ticos |
| ConexÃ£o & IA | ConexÃ£o |
| WhatsApp & IA | WhatsApp |

- [ ] Planos e faturas: trocar "sessÃµes de IA / mÃªs" por "atendimentos automÃ¡ticos / mÃªs" **somente no texto exibido**.
- [ ] **DecisÃµes a registrar (padrÃ£o conservador se ninguÃ©m responder):**
  - BotÃ£o **"Assistente"** da sidebar e **botÃ£o flutuante** roxo com brilho: manter a funÃ§Ã£o, **trocar sÃ³ o Ã­cone** por um neutro, e perguntar ao dono se quer removÃª-los.
  - Item de menu **"InteligÃªncia"** (AnÃ¡lise) e o selo "Insights": manter o nome (Ã© anÃ¡lise de dados), trocar apenas o Ã­cone se parecer IA.
- [ ] Conferir que nÃ£o restou nenhuma ocorrÃªncia visÃ­vel pelo grep; a lista de exceÃ§Ãµes permitidas (nomes internos de cÃ³digo, rotas, campos de API) vai no `design-audit.md`.

**CritÃ©rio de aceite:** em nenhuma tela do painel nem das pÃ¡ginas pÃºblicas aparecem Ã­cones de brilho/robÃ´, a sigla "IA" ou nome de modelo.

---

## Etapa G â€” VerificaÃ§Ã£o final

- [ ] `npx tsc --noEmit`, ESLint nos arquivos alterados e `npm run build` passando.
- [ ] Capturas (ou conferÃªncia visual) de HorÃ¡rios, WhatsApp (todas as abas) e Inbox em 390 / 768 / 1280 / 1920px, nos dois temas.
- [ ] Deep link e atualizaÃ§Ã£o de pÃ¡gina funcionando em todas as seÃ§Ãµes de ConfiguraÃ§Ãµes.
- [ ] PersistÃªncia: HorÃ¡rios, canal ativo do WhatsApp e o toggle de atendimento automÃ¡tico (inversÃ£o correta).
- [ ] Atualizar `docs/design-audit.md`: mudanÃ§as por etapa, componentes compartilhados criados, termos substituÃ­dos e decisÃµes pendentes.
- [ ] Resumo final com arquivos alterados por etapa, o que foi verificado e o que depende do dono.
