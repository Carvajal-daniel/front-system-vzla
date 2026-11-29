# Etapas ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Ajustes de layout (ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes, HorÃƒÆ’Ã‚Â¡rios, WhatsApp, Inbox) e remoÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o da aparÃƒÆ’Ã‚Âªncia de IA

> Este arquivo **substitui** as especificaÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes anteriores de: menu lateral interno de ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes (Etapa 1), HorÃƒÆ’Ã‚Â¡rios (Etapa 2) e WhatsApp (Etapa 5) do `etapas-refinamento-configuracoes.md`. Em caso de conflito, vale este. As demais etapas do roteiro anterior continuam valendo.
> Se o roteiro anterior ainda estiver em execuÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o, termine a etapa atual, faÃƒÆ’Ã‚Â§a o commit e sÃƒÆ’Ã‚Â³ entÃƒÆ’Ã‚Â£o comece por aqui.

## Regras gerais

- Leia `AGENTS.md`, `DESIGN.md` e `docs/design-audit.md` antes de comeÃƒÆ’Ã‚Â§ar. Eles vencem este arquivo em caso de conflito.
- **NÃƒÆ’Ã‚Â£o crie cor nova.** Use sempre os tokens existentes (`primary`, `bg-card`, `border-border`, `text-muted-foreground`...). O `primary` muda conforme o tema (nos prints aparece ciano no escuro e verde no claro), entÃƒÆ’Ã‚Â£o **nunca use cor fixa para destaque**.
- Teste **tema escuro e claro** em todas as telas alteradas.
- Larguras de teste: 390px, 768px, 1280px e 1920px.
- Cada etapa: `npx tsc --noEmit`, `git diff --check` e ESLint **somente nos arquivos alterados** (zero erros novos; nÃƒÆ’Ã‚Â£o corrigir o baseline antigo). Depois marque os checkboxes e faÃƒÆ’Ã‚Â§a **um commit por etapa** (`ajuste A: ...`).
- NÃƒÆ’Ã‚Â£o renomear rotas, variÃƒÆ’Ã‚Â¡veis, tipos, campos de API, colunas ou nomes de arquivo. SÃƒÆ’Ã‚Â³ mudar o que o usuÃƒÆ’Ã‚Â¡rio vÃƒÆ’Ã‚Âª.
- Sem informaÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o repetida na mesma tela.
- Se precisar de uma decisÃƒÆ’Ã‚Â£o de produto, use a ferramenta de pergunta; se nÃƒÆ’Ã‚Â£o houver resposta, adote o padrÃƒÆ’Ã‚Â£o conservador indicado e registre no resumo final.

---

## Etapa A ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes como submenu da sidebar principal

**Problema:** o menu interno de ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes ocupa espaÃƒÆ’Ã‚Â§o, deixa o conteÃƒÆ’Ã‚Âºdo espremido e parece separado do sistema.

**Objetivo:** as seÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes passam a ser subitens do item **ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes** na sidebar, exatamente como **Equipe ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ Profissionais** jÃƒÆ’Ã‚Â¡ funciona.

```
SISTEMA
ÃƒÂ¢Ã…Â¡Ã¢â€žÂ¢ ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes            ÃƒÂ¢Ã…â€™Ã†â€™
    ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢ Empresa
    ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢ HorÃƒÆ’Ã‚Â¡rios
    ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢ Agendamento online
    ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢ Clientes e avaliaÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes
    ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢ ComunicaÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o
    ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢ Pacotes
    ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢ WhatsApp
    ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢ SeguranÃƒÆ’Ã‚Â§a
    ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢ AparÃƒÆ’Ã‚Âªncia
    ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢ Meu plano
```

- [x] Reaproveitar o componente/padrÃƒÆ’Ã‚Â£o de grupo expansÃƒÆ’Ã‚Â­vel jÃƒÆ’Ã‚Â¡ usado em "Equipe" (ponto + rÃƒÆ’Ã‚Â³tulo, item ativo destacado, mesma animaÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o).
- [x] **Remover** o menu lateral interno do `settings-panel.tsx`, os rÃƒÆ’Ã‚Â³tulos NEGÃƒÆ’Ã¢â‚¬Å“CIO / RELACIONAMENTO / CONTA e o tÃƒÆ’Ã‚Â­tulo grande "ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes da empresa".
- [x] Cada subitem tem rota prÃƒÆ’Ã‚Â³pria ou parÃƒÆ’Ã‚Â¢metro de URL (usar o mecanismo que jÃƒÆ’Ã‚Â¡ existe). Recarregar a pÃƒÆ’Ã‚Â¡gina mantÃƒÆ’Ã‚Â©m a seÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o; o botÃƒÆ’Ã‚Â£o voltar do navegador funciona.
- [x] Clicar em "ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes" expande o grupo e abre a ÃƒÆ’Ã‚Âºltima seÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o visitada (padrÃƒÆ’Ã‚Â£o: Empresa). O grupo abre sozinho quando a rota atual ÃƒÆ’Ã‚Â© de ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes.
- [x] Sidebar recolhida: seguir o comportamento dos outros grupos. No mobile, o submenu aparece dentro do drawer.
- [x] "Meu plano" e "WhatsApp" ficam **sÃƒÆ’Ã‚Â³** aqui (sem duplicar em outro menu). RÃƒÆ’Ã‚Â³tulo "WhatsApp & IA" vira **"WhatsApp"**.
- [x] **Largura:** o conteÃƒÆ’Ã‚Âºdo ocupa de 90% a 100% da ÃƒÆ’Ã‚Â¡rea principal (`w-full`, padding `px-4 sm:px-6 lg:px-8`). Sem coluna central estreita. FormulÃƒÆ’Ã‚Â¡rios simples podem usar `max-w-3xl` dentro de um grid de 2 colunas em telas ÃƒÂ¢Ã¢â‚¬Â°Ã‚Â¥1280px.
- [x] CabeÃƒÆ’Ã‚Â§alho de cada seÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o: ÃƒÆ’Ã‚Â­cone + tÃƒÆ’Ã‚Â­tulo + descriÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o curta em uma linha sÃƒÆ’Ã‚Â³.

**CritÃƒÆ’Ã‚Â©rio de aceite:** nÃƒÆ’Ã‚Â£o existe mais menu lateral dentro da pÃƒÆ’Ã‚Â¡gina; ao clicar em ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes os subitens aparecem na sidebar e o conteÃƒÆ’Ã‚Âºdo usa a tela toda.

---

## Etapa B ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â HorÃƒÆ’Ã‚Â¡rios (mais visÃƒÆ’Ã‚Â­vel)

**Problemas vistos no print:** os campos de hora aparecem cortados ("08:0(", "22:0("), o nome do dia fica apertado e a barra de linha do tempo ÃƒÆ’Ã‚Â© fina demais para ler.

```
[ 7 dias abertos ] [ Semana 08:00ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“22:00 ] [ Grade: 5 | 10 | 15 | 30 | 60 min ]   Atalhos: [09ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“18h] [08ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“20h] [08ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“22h] [Copiar 1Ãƒâ€šÃ‚Âº dia p/ todos]

               06    08    10    12    14    16    18    20    22    24    ÃƒÂ¢Ã¢â‚¬Â Ã‚Â eixo ÃƒÆ’Ã‚Âºnico, fixo no topo da lista
[ÃƒÂ¢Ã¢â‚¬â€Ã‚Â] Segunda   [ 08:00 ] ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ [ 22:00 ]   + Intervalo   ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Ëœ   08:00 ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“ 22:00
[ÃƒÂ¢Ã¢â‚¬â€Ã‚Â] TerÃƒÆ’Ã‚Â§a     [ 08:00 ] ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ [ 22:00 ]   + Intervalo   ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ‹â€ ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Ëœ   08:00 ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“ 22:00
[ ] Domingo   Fechado                                ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬â„¢ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬â„¢ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬â„¢ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬â„¢ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬â„¢ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬â„¢ fechado ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬â„¢ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬â„¢ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬â„¢ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬â„¢ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬â„¢ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬â„¢
```

- [x] **Uma barra de ferramentas sÃƒÆ’Ã‚Â³** no topo: resumo (dias abertos, faixa da semana, grade em segmentado) + atalhos. Remover o card grande "Grade da agenda" com parÃƒÆ’Ã‚Â¡grafo e o rÃƒÆ’Ã‚Â³tulo duplicado "Intervalo da grade interna".
- [x] **Um eixo de horas compartilhado** (sticky) alinhado com as barras de todos os dias. Cada linha tem barra grossa (`h-3`/`h-4`, arredondada) com a faixa escrita ao lado.
- [x] Linha com altura mÃƒÆ’Ã‚Â­nima de 64px. Em ÃƒÂ¢Ã¢â‚¬Â°Ã‚Â¥1280px, colunas fixas: `180px | 132px | 24px | 132px | auto | minmax(280px,1fr)`. Abaixo disso, a linha quebra em duas: dia + horÃƒÆ’Ã‚Â¡rios em cima e barra em largura total embaixo.
- [x] **Campos de hora com no mÃƒÆ’Ã‚Â­nimo 132px**, `tabular-nums`, sem truncar nada (conferir "08:00" e "22:00" completos, com o ÃƒÆ’Ã‚Â­cone de relÃƒÆ’Ã‚Â³gio).
- [x] Intervalos (pausas) como chips com inÃƒÆ’Ã‚Â­cio/fim e botÃƒÆ’Ã‚Â£o remover; na barra aparecem como vÃƒÆ’Ã‚Â£os hachurados.
- [x] Dia fechado: linha esmaecida, sem campos, trilho listrado com "Fechado".
- [x] Mesmo formato de dados salvo hoje; validaÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o inline (fechar depois de abrir).

**CritÃƒÆ’Ã‚Â©rio de aceite:** em 1280px todos os horÃƒÆ’Ã‚Â¡rios aparecem inteiros e a semana inteira ÃƒÆ’Ã‚Â© entendida de relance.

---

## Etapa C ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â WhatsApp (aba ConexÃƒÆ’Ã‚Â£o & Canais)

**Problemas vistos no print:** trÃƒÆ’Ã‚Âªs cartÃƒÆ’Ã‚Âµes de resumo repetidos em todas as abas, texto demais, dois cards gigantes lado a lado com formulÃƒÆ’Ã‚Â¡rio aberto, checkbox "Definir como canal receptivo ÃƒÆ’Ã‚Âºnico" ainda presente e link "Voltar para ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes" que nÃƒÆ’Ã‚Â£o faz mais sentido.

```
WhatsApp                                                         [ÃƒÂ¢Ã¢â‚¬Â Ã‚Â» Atualizar status]
[ConexÃƒÆ’Ã‚Â£o & Canais] [Recepcionista] [Lembretes & Regras] [Inbox]

ÃƒÂ¢Ã¢â‚¬â€Ã‚Â Conectado  +55 85 9792-6400   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   16 lembretes (30 dias)   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   1 conversa aguardando atendente  [Abrir Inbox ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢]

Qual canal vai atender suas mensagens?   SÃƒÆ’Ã‚Â³ um por vez, para nÃƒÆ’Ã‚Â£o duplicar respostas.
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€™ ÃƒÂ¢Ã¢â‚¬â€Ã¢â‚¬Â° WhatsApp por QR Code ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ‚Â   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€™ ÃƒÂ¢Ã¢â‚¬â€Ã¢â‚¬Â¹ API Oficial da Meta   [Recomendado] ÃƒÂ¢Ã¢â‚¬ÂÃ‚Â
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ ÃƒÂ¢Ã¢â‚¬â€Ã‚Â Conectado                     ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ ÃƒÂ¢Ã¢â‚¬â€Ã¢â‚¬Â¹ NÃƒÆ’Ã‚Â£o configurada                      ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ ConexÃƒÆ’Ã‚Â£o rÃƒÆ’Ã‚Â¡pida por QR Code      ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ EstÃƒÆ’Ã‚Â¡vel e sem risco de banimento       ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ ÃƒÂ¢Ã…â€œÃ¢â‚¬Å“ Atendimento 24/7              ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ ÃƒÂ¢Ã…â€œÃ¢â‚¬Å“ Templates aprovados pela Meta        ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ ÃƒÂ¢Ã…â€œÃ¢â‚¬Å“ Lembretes e pesquisas         ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ ÃƒÂ¢Ã…â€œÃ¢â‚¬Å“ Campanhas em lote                    ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ ÃƒÂ¢Ã…â€œÃ¢â‚¬Å“ Inbox e envios manuais        ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡                                        ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ‹Å“   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ‹Å“

ÃƒÂ¢Ã¢â‚¬ÂÃ…â€™ ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o: WhatsApp por QR Code ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ‚Â
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ [Configurar] [Desconectar]            ÃƒÂ¢Ã¢â‚¬â€œÃ‚Â¸ Aviso de risco (recolhido)                  ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ‹Å“
```

- [x] **Uma faixa de status ÃƒÆ’Ã‚Âºnica** (conexÃƒÆ’Ã‚Â£o, lembretes dos ÃƒÆ’Ã‚Âºltimos 30 dias, fila humana + "Abrir Inbox") usada em **todas as abas**, no lugar dos trÃƒÆ’Ã‚Âªs cartÃƒÆ’Ã‚Âµes grandes repetidos.
- [x] Os dois canais viram **cards selecionÃƒÆ’Ã‚Â¡veis** (radio) de mesma altura. O selecionado define quem recebe as mensagens. API Oficial sÃƒÆ’Ã‚Â³ pode ser selecionada depois de configurada (com dica "Configure primeiro").
- [x] Nomes simples: "API NÃƒÆ’Ã‚Â£o Oficial (Evolution API)" ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ **"WhatsApp por QR Code"** (manter "Evolution API" como legenda pequena); "API Oficial da Meta" mantÃƒÆ’Ã‚Â©m o nome, com selo "Recomendado".
- [x] Abaixo, **um ÃƒÆ’Ã‚Âºnico painel de configuraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o do canal selecionado** (o outro fica sÃƒÆ’Ã‚Â³ resumido no card):
  - QR Code: Configurar, Desconectar e o **aviso de risco recolhido** (`details`, tom amber).
  - API Oficial: provedor em chips (Datafy/YCloud), Phone Number ID, API Token com mostrar/ocultar, Webhook URL somente leitura com **Copiar** e toast, botÃƒÆ’Ã‚Âµes Testar conexÃƒÆ’Ã‚Â£o e Salvar (desabilitado atÃƒÆ’Ã‚Â© preencher). Campos em 2 colunas em telas largas.
- [x] **Remover** o checkbox "Definir como canal receptivo ÃƒÆ’Ã‚Âºnico" (o seletor jÃƒÆ’Ã‚Â¡ faz isso) e o link "Voltar para ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes".
- [x] Mesma lÃƒÆ’Ã‚Â³gica/endpoints de conexÃƒÆ’Ã‚Â£o de hoje; mudar sÃƒÆ’Ã‚Â³ apresentaÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o e o seletor (que grava no mesmo campo da regra atual).

**CritÃƒÆ’Ã‚Â©rio de aceite:** em 5 segundos dÃƒÆ’Ã‚Â¡ para saber se estÃƒÆ’Ã‚Â¡ conectado, qual canal responde e onde configurar.

---

## Etapa D ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Aba "Recepcionista" (antes "Recepcionista IA")

**Problemas vistos no print:** resumo repetido, toggle "Apenas Lembretes (Pausar IA)" confuso (lÃƒÆ’Ã‚Â³gica invertida), seis tÃƒÆ’Ã‚Â³picos em grade 2ÃƒÆ’Ã¢â‚¬â€3 sem hierarquia.

```
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€™ Atendimento automÃƒÆ’Ã‚Â¡tico ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ‚Â   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€™ PersonalizaÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o               ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Å“ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Å“ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Å“ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Å“ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Å“ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Å“ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Å“ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Å“ 6 de 6 ÃƒÂ¢Ã¢â‚¬ÂÃ‚Â
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ [ÃƒÂ¢Ã¢â‚¬â€Ã‚ÂÃƒÂ¢Ã¢â‚¬ÂÃ‚Â] Responder mensagens             ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ 1  Nome e apresentaÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o        Bia Ãƒâ€šÃ‚Â· Cordial   ÃƒÂ¢Ã…â€œÃ¢â‚¬Å“  ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âº ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡      automaticamente                 ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ 2  Clientes recorrentes       ...             ÃƒÂ¢Ã…â€œÃ¢â‚¬Å“  ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âº ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ Uso do mÃƒÆ’Ã‚Âªs   22 / 50  ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Å“ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Å“ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Å“ÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬ËœÃƒÂ¢Ã¢â‚¬â€œÃ¢â‚¬Ëœ     ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ 3  Pagamento e cancelamento   ...             ÃƒÂ¢Ã…â€œÃ¢â‚¬Å“  ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âº ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ [Testar no simulador]                ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ 4  Planos de assinatura       ...             ÃƒÂ¢Ã…â€œÃ¢â‚¬Å“  ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âº ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ‹Å“   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ 5  Quando transferir p/ humano 4 regras       ÃƒÂ¢Ã…â€œÃ¢â‚¬Å“  ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âº ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
                                           ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ 6  InstruÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes extras          ...             ÃƒÂ¢Ã…â€œÃ¢â‚¬Å“  ÃƒÂ¢Ã¢â€šÂ¬Ã‚Âº ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
                                           ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ‹Å“
```

- [x] Usar a mesma faixa de status da Etapa C no topo (sem os trÃƒÆ’Ã‚Âªs cartÃƒÆ’Ã‚Âµes).
- [x] Coluna esquerda (360ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“400px, `sticky`): card **Atendimento automÃƒÆ’Ã‚Â¡tico** com **um toggle** "Responder mensagens automaticamente", medidor de uso do mÃƒÆ’Ã‚Âªs e botÃƒÆ’Ã‚Â£o "Testar no simulador".
- [x] **AtenÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o ÃƒÆ’Ã‚Â  lÃƒÆ’Ã‚Â³gica:** o toggle antigo era "Apenas lembretes (pausar)". Na interface, **ligado = nÃƒÆ’Ã‚Â£o pausado**. Inverter sÃƒÆ’Ã‚Â³ na camada visual (`checked = !pausado`); **nÃƒÆ’Ã‚Â£o alterar o dado salvo**.
- [x] Coluna direita: lista **vertical** dos 6 tÃƒÆ’Ã‚Â³picos (nÃƒÆ’Ã‚Âºmero, tÃƒÆ’Ã‚Â­tulo, resumo do valor atual, ÃƒÂ¢Ã…â€œÃ¢â‚¬Å“ ou "Configurar" em amber, seta). Clicar abre o editor que jÃƒÆ’Ã‚Â¡ existe (drawer/modal). Barra de progresso "x de 6 configurados".
- [x] Aba renomeada para **"Recepcionista"**; tÃƒÆ’Ã‚Â­tulos sem a palavra "IA" (ver Etapa F).
- [x] Aba **Lembretes & Regras**: mesma faixa de status e a mesma linguagem visual.

**CritÃƒÆ’Ã‚Â©rio de aceite:** dÃƒÆ’Ã‚Â¡ para ligar/desligar o atendimento automÃƒÆ’Ã‚Â¡tico e ver o que falta configurar sem ler texto longo.

---

## Etapa E ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Inbox em altura total

**Problema:** o Inbox nÃƒÆ’Ã‚Â£o ocupa a altura da tela e a pÃƒÆ’Ã‚Â¡gina inteira rola.

```
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€™ Inbox   [Todas | AutomÃƒÆ’Ã‚Â¡tico | Manual]                    [Simular cliente] [ConexÃƒÆ’Ã‚Â£o] [ÃƒÂ¢Ã¢â‚¬Â Ã‚Â»] ÃƒÂ¢Ã¢â‚¬ÂÃ‚Â
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ‚Â¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ‚Â¤
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ ÃƒÂ°Ã…Â¸Ã¢â‚¬ÂÃ…Â½ Buscar              ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ Carvajal Daniel  +55...                        [AutomÃƒÆ’Ã‚Â¡tico|Manual] ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡  ÃƒÂ¢Ã¢â‚¬Â Ã‚Â fixo
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ conversas              ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ mensagens (rolagem prÃƒÆ’Ã‚Â³pria, abre no fim)                           ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ (rolagem prÃƒÆ’Ã‚Â³pria,      ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡                                                                    ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡  340px de largura)     ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡                        ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡ [ Digite para responder manualmenteÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦              ] [Enviar]       ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡  ÃƒÂ¢Ã¢â‚¬Â Ã‚Â fixo na base
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ‚Â´ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ‹Å“
```

- [ ] A pÃƒÆ’Ã‚Â¡gina ocupa **exatamente a altura disponÃƒÆ’Ã‚Â­vel** abaixo do header do app (`h-full`/`flex-1` com `min-h-0` nos pais, ou `h-[calc(100dvh-<header>)]` usando a variÃƒÆ’Ã‚Â¡vel/constante de layout que jÃƒÆ’Ã‚Â¡ existir). **Sem barra de rolagem da pÃƒÆ’Ã‚Â¡gina** nesta rota.
- [ ] Rolam apenas: a lista de conversas e a ÃƒÆ’Ã‚Â¡rea de mensagens. CabeÃƒÆ’Ã‚Â§alho da conversa e campo de resposta ficam **fixos**.
- [ ] Largura total (sem `max-w`). Lista com ~340px e conversa ocupando o resto.
- [ ] Remover a segunda barra de abas "Inbox & Atendimento | Recepcionista" duplicada e o parÃƒÆ’Ã‚Â¡grafo de descriÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o (no mÃƒÆ’Ã‚Â¡ximo uma linha). Filtros Todas / AutomÃƒÆ’Ã‚Â¡tico / Manual ficam na barra superior ou sobre a lista, **em um lugar sÃƒÆ’Ã‚Â³**.
- [ ] Mensagens: bolhas com largura mÃƒÆ’Ã‚Â¡xima ~70%, `whitespace-pre-wrap`, rolagem automÃƒÆ’Ã‚Â¡tica para a ÃƒÆ’Ã‚Âºltima mensagem, contador de nÃƒÆ’Ã‚Â£o lidas na lista.
- [ ] Mobile: lista e conversa viram duas telas, com botÃƒÆ’Ã‚Â£o voltar; estado vazio quando nenhuma conversa estÃƒÆ’Ã‚Â¡ selecionada.
- [ ] Conferir em 1366ÃƒÆ’Ã¢â‚¬â€768 e 1920ÃƒÆ’Ã¢â‚¬â€1080: o campo de resposta nunca sai da tela.

**CritÃƒÆ’Ã‚Â©rio de aceite:** o campo de resposta fica sempre visÃƒÆ’Ã‚Â­vel na base e nenhuma rolagem da pÃƒÆ’Ã‚Â¡gina aparece.

---

## Etapa F ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Remover a aparÃƒÆ’Ã‚Âªncia de IA do sistema inteiro

**InterpretaÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o adotada:** tirar do que o usuÃƒÆ’Ã‚Â¡rio vÃƒÆ’Ã‚Âª tudo o que faz o sistema "parecer IA" (ÃƒÆ’Ã‚Â­cones de brilho/robÃƒÆ’Ã‚Â´, a sigla "IA", nomes de modelo, jargÃƒÆ’Ã‚Â£o). **As funcionalidades continuam funcionando.** Alterar somente textos visÃƒÆ’Ã‚Â­veis e ÃƒÆ’Ã‚Â­cones.

- [ ] **InventÃƒÆ’Ã‚Â¡rio** (salvar em `docs/design-audit.md`, tabela arquivo | item | substituiÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o):
  - ÃƒÆ’Ã‚Â­cones lucide: `Sparkles`, `Sparkle`, `Wand`/`Wand2`, `Bot`, `Brain`/`BrainCircuit`, `Stars`, `Cpu` e emojis ÃƒÂ¢Ã…â€œÃ‚Â¨ÃƒÂ°Ã…Â¸Ã‚Â¤Ã¢â‚¬â€œ;
  - textos: `IA`, "InteligÃƒÆ’Ã‚Âªncia Artificial", "Gemini", "GPT", "OpenAI", "Piloto AutomÃƒÆ’Ã‚Â¡tico", "Agente", "Assistente", "robÃƒÆ’Ã‚Â´", "mÃƒÆ’Ã‚Â¡gico";
  - efeitos de brilho/shimmer/gradiente "mÃƒÆ’Ã‚Â¡gico" usados sÃƒÆ’Ã‚Â³ como sinal de IA;
  - **tambÃƒÆ’Ã‚Â©m** as pÃƒÆ’Ã‚Â¡ginas pÃƒÆ’Ã‚Âºblicas (`[slug]`, `book`, `review`), toasts, `aria-label`, `title`, metadados, textos de plano/faturas.
- [ ] **ÃƒÆ’Ã‚Âcones:** trocar por ÃƒÆ’Ã‚Â­cones neutros jÃƒÆ’Ã‚Â¡ usados no projeto (mensagem, fone de atendimento, lista, lÃƒÆ’Ã‚Â¢mpada para insights). Ex.: o card "PadrÃƒÆ’Ã‚Â£o com BotÃƒÆ’Ã‚Âµes" (hoje com brilho) passa a usar ÃƒÆ’Ã‚Â­cone de botÃƒÆ’Ã‚Âµes/lista.
- [ ] **GlossÃƒÆ’Ã‚Â¡rio (sÃƒÆ’Ã‚Â³ texto visÃƒÆ’Ã‚Â­vel):**

| Hoje | Passa a ser |
|---|---|
| Recepcionista IA | Recepcionista virtual (aba: **Recepcionista**) |
| IA ativa (lista do Inbox) | AutomÃƒÆ’Ã‚Â¡tico |
| Toggle IA / Manual | AutomÃƒÆ’Ã‚Â¡tico / Manual |
| Agente IA Ãƒâ€šÃ‚Â· GEMINI | Atendimento automÃƒÆ’Ã‚Â¡tico (**nunca** exibir nome de modelo/provedor) |
| Piloto AutomÃƒÆ’Ã‚Â¡tico | Atendimento automÃƒÆ’Ã‚Â¡tico |
| Apenas Lembretes (Pausar IA) | Responder mensagens automaticamente (lÃƒÆ’Ã‚Â³gica invertida sÃƒÆ’Ã‚Â³ na UI, ver Etapa D) |
| SessÃƒÆ’Ã‚Âµes de IA | Atendimentos automÃƒÆ’Ã‚Â¡ticos |
| ConexÃƒÆ’Ã‚Â£o & IA | ConexÃƒÆ’Ã‚Â£o |
| WhatsApp & IA | WhatsApp |

- [ ] Planos e faturas: trocar "sessÃƒÆ’Ã‚Âµes de IA / mÃƒÆ’Ã‚Âªs" por "atendimentos automÃƒÆ’Ã‚Â¡ticos / mÃƒÆ’Ã‚Âªs" **somente no texto exibido**.
- [ ] **DecisÃƒÆ’Ã‚Âµes a registrar (padrÃƒÆ’Ã‚Â£o conservador se ninguÃƒÆ’Ã‚Â©m responder):**
  - BotÃƒÆ’Ã‚Â£o **"Assistente"** da sidebar e **botÃƒÆ’Ã‚Â£o flutuante** roxo com brilho: manter a funÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o, **trocar sÃƒÆ’Ã‚Â³ o ÃƒÆ’Ã‚Â­cone** por um neutro, e perguntar ao dono se quer removÃƒÆ’Ã‚Âª-los.
  - Item de menu **"InteligÃƒÆ’Ã‚Âªncia"** (AnÃƒÆ’Ã‚Â¡lise) e o selo "Insights": manter o nome (ÃƒÆ’Ã‚Â© anÃƒÆ’Ã‚Â¡lise de dados), trocar apenas o ÃƒÆ’Ã‚Â­cone se parecer IA.
- [ ] Conferir que nÃƒÆ’Ã‚Â£o restou nenhuma ocorrÃƒÆ’Ã‚Âªncia visÃƒÆ’Ã‚Â­vel pelo grep; a lista de exceÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes permitidas (nomes internos de cÃƒÆ’Ã‚Â³digo, rotas, campos de API) vai no `design-audit.md`.

**CritÃƒÆ’Ã‚Â©rio de aceite:** em nenhuma tela do painel nem das pÃƒÆ’Ã‚Â¡ginas pÃƒÆ’Ã‚Âºblicas aparecem ÃƒÆ’Ã‚Â­cones de brilho/robÃƒÆ’Ã‚Â´, a sigla "IA" ou nome de modelo.

---

## Etapa G ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â VerificaÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o final

- [ ] `npx tsc --noEmit`, ESLint nos arquivos alterados e `npm run build` passando.
- [ ] Capturas (ou conferÃƒÆ’Ã‚Âªncia visual) de HorÃƒÆ’Ã‚Â¡rios, WhatsApp (todas as abas) e Inbox em 390 / 768 / 1280 / 1920px, nos dois temas.
- [ ] Deep link e atualizaÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Â£o de pÃƒÆ’Ã‚Â¡gina funcionando em todas as seÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes de ConfiguraÃƒÆ’Ã‚Â§ÃƒÆ’Ã‚Âµes.
- [ ] PersistÃƒÆ’Ã‚Âªncia: HorÃƒÆ’Ã‚Â¡rios, canal ativo do WhatsApp e o toggle de atendimento automÃƒÆ’Ã‚Â¡tico (inversÃƒÆ’Ã‚Â£o correta).
- [ ] Atualizar `docs/design-audit.md`: mudanÃƒÆ’Ã‚Â§as por etapa, componentes compartilhados criados, termos substituÃƒÆ’Ã‚Â­dos e decisÃƒÆ’Ã‚Âµes pendentes.
- [ ] Resumo final com arquivos alterados por etapa, o que foi verificado e o que depende do dono.
