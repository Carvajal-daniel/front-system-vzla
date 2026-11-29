# Etapas Ã¢â‚¬â€ Ajustes de layout (ConfiguraÃƒÂ§ÃƒÂµes, HorÃƒÂ¡rios, WhatsApp, Inbox) e remoÃƒÂ§ÃƒÂ£o da aparÃƒÂªncia de IA

> Este arquivo **substitui** as especificaÃƒÂ§ÃƒÂµes anteriores de: menu lateral interno de ConfiguraÃƒÂ§ÃƒÂµes (Etapa 1), HorÃƒÂ¡rios (Etapa 2) e WhatsApp (Etapa 5) do `etapas-refinamento-configuracoes.md`. Em caso de conflito, vale este. As demais etapas do roteiro anterior continuam valendo.
> Se o roteiro anterior ainda estiver em execuÃƒÂ§ÃƒÂ£o, termine a etapa atual, faÃƒÂ§a o commit e sÃƒÂ³ entÃƒÂ£o comece por aqui.

## Regras gerais

- Leia `AGENTS.md`, `DESIGN.md` e `docs/design-audit.md` antes de comeÃƒÂ§ar. Eles vencem este arquivo em caso de conflito.
- **NÃƒÂ£o crie cor nova.** Use sempre os tokens existentes (`primary`, `bg-card`, `border-border`, `text-muted-foreground`...). O `primary` muda conforme o tema (nos prints aparece ciano no escuro e verde no claro), entÃƒÂ£o **nunca use cor fixa para destaque**.
- Teste **tema escuro e claro** em todas as telas alteradas.
- Larguras de teste: 390px, 768px, 1280px e 1920px.
- Cada etapa: `npx tsc --noEmit`, `git diff --check` e ESLint **somente nos arquivos alterados** (zero erros novos; nÃƒÂ£o corrigir o baseline antigo). Depois marque os checkboxes e faÃƒÂ§a **um commit por etapa** (`ajuste A: ...`).
- NÃƒÂ£o renomear rotas, variÃƒÂ¡veis, tipos, campos de API, colunas ou nomes de arquivo. SÃƒÂ³ mudar o que o usuÃƒÂ¡rio vÃƒÂª.
- Sem informaÃƒÂ§ÃƒÂ£o repetida na mesma tela.
- Se precisar de uma decisÃƒÂ£o de produto, use a ferramenta de pergunta; se nÃƒÂ£o houver resposta, adote o padrÃƒÂ£o conservador indicado e registre no resumo final.

---

## Etapa A Ã¢â‚¬â€ ConfiguraÃƒÂ§ÃƒÂµes como submenu da sidebar principal

**Problema:** o menu interno de ConfiguraÃƒÂ§ÃƒÂµes ocupa espaÃƒÂ§o, deixa o conteÃƒÂºdo espremido e parece separado do sistema.

**Objetivo:** as seÃƒÂ§ÃƒÂµes passam a ser subitens do item **ConfiguraÃƒÂ§ÃƒÂµes** na sidebar, exatamente como **Equipe Ã¢â€ â€™ Profissionais** jÃƒÂ¡ funciona.

```
SISTEMA
Ã¢Å¡â„¢ ConfiguraÃƒÂ§ÃƒÂµes            Ã¢Å’Æ’
    Ã¢â‚¬Â¢ Empresa
    Ã¢â‚¬Â¢ HorÃƒÂ¡rios
    Ã¢â‚¬Â¢ Agendamento online
    Ã¢â‚¬Â¢ Clientes e avaliaÃƒÂ§ÃƒÂµes
    Ã¢â‚¬Â¢ ComunicaÃƒÂ§ÃƒÂ£o
    Ã¢â‚¬Â¢ Pacotes
    Ã¢â‚¬Â¢ WhatsApp
    Ã¢â‚¬Â¢ SeguranÃƒÂ§a
    Ã¢â‚¬Â¢ AparÃƒÂªncia
    Ã¢â‚¬Â¢ Meu plano
```

- [x] Reaproveitar o componente/padrÃƒÂ£o de grupo expansÃƒÂ­vel jÃƒÂ¡ usado em "Equipe" (ponto + rÃƒÂ³tulo, item ativo destacado, mesma animaÃƒÂ§ÃƒÂ£o).
- [x] **Remover** o menu lateral interno do `settings-panel.tsx`, os rÃƒÂ³tulos NEGÃƒâ€œCIO / RELACIONAMENTO / CONTA e o tÃƒÂ­tulo grande "ConfiguraÃƒÂ§ÃƒÂµes da empresa".
- [x] Cada subitem tem rota prÃƒÂ³pria ou parÃƒÂ¢metro de URL (usar o mecanismo que jÃƒÂ¡ existe). Recarregar a pÃƒÂ¡gina mantÃƒÂ©m a seÃƒÂ§ÃƒÂ£o; o botÃƒÂ£o voltar do navegador funciona.
- [x] Clicar em "ConfiguraÃƒÂ§ÃƒÂµes" expande o grupo e abre a ÃƒÂºltima seÃƒÂ§ÃƒÂ£o visitada (padrÃƒÂ£o: Empresa). O grupo abre sozinho quando a rota atual ÃƒÂ© de ConfiguraÃƒÂ§ÃƒÂµes.
- [x] Sidebar recolhida: seguir o comportamento dos outros grupos. No mobile, o submenu aparece dentro do drawer.
- [x] "Meu plano" e "WhatsApp" ficam **sÃƒÂ³** aqui (sem duplicar em outro menu). RÃƒÂ³tulo "WhatsApp & IA" vira **"WhatsApp"**.
- [x] **Largura:** o conteÃƒÂºdo ocupa de 90% a 100% da ÃƒÂ¡rea principal (`w-full`, padding `px-4 sm:px-6 lg:px-8`). Sem coluna central estreita. FormulÃƒÂ¡rios simples podem usar `max-w-3xl` dentro de um grid de 2 colunas em telas Ã¢â€°Â¥1280px.
- [x] CabeÃƒÂ§alho de cada seÃƒÂ§ÃƒÂ£o: ÃƒÂ­cone + tÃƒÂ­tulo + descriÃƒÂ§ÃƒÂ£o curta em uma linha sÃƒÂ³.

**CritÃƒÂ©rio de aceite:** nÃƒÂ£o existe mais menu lateral dentro da pÃƒÂ¡gina; ao clicar em ConfiguraÃƒÂ§ÃƒÂµes os subitens aparecem na sidebar e o conteÃƒÂºdo usa a tela toda.

---

## Etapa B Ã¢â‚¬â€ HorÃƒÂ¡rios (mais visÃƒÂ­vel)

**Problemas vistos no print:** os campos de hora aparecem cortados ("08:0(", "22:0("), o nome do dia fica apertado e a barra de linha do tempo ÃƒÂ© fina demais para ler.

```
[ 7 dias abertos ] [ Semana 08:00Ã¢â‚¬â€œ22:00 ] [ Grade: 5 | 10 | 15 | 30 | 60 min ]   Atalhos: [09Ã¢â‚¬â€œ18h] [08Ã¢â‚¬â€œ20h] [08Ã¢â‚¬â€œ22h] [Copiar 1Ã‚Âº dia p/ todos]

               06    08    10    12    14    16    18    20    22    24    Ã¢â€ Â eixo ÃƒÂºnico, fixo no topo da lista
[Ã¢â€”Â] Segunda   [ 08:00 ] Ã¢â€ â€™ [ 22:00 ]   + Intervalo   Ã¢â€“â€˜Ã¢â€“â€˜Ã¢â€“â€˜Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“â€˜Ã¢â€“â€˜   08:00 Ã¢â‚¬â€œ 22:00
[Ã¢â€”Â] TerÃƒÂ§a     [ 08:00 ] Ã¢â€ â€™ [ 22:00 ]   + Intervalo   Ã¢â€“â€˜Ã¢â€“â€˜Ã¢â€“â€˜Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“Ë†Ã¢â€“â€˜Ã¢â€“â€˜   08:00 Ã¢â‚¬â€œ 22:00
[ ] Domingo   Fechado                                Ã¢â€“â€™Ã¢â€“â€™Ã¢â€“â€™Ã¢â€“â€™Ã¢â€“â€™Ã¢â€“â€™ fechado Ã¢â€“â€™Ã¢â€“â€™Ã¢â€“â€™Ã¢â€“â€™Ã¢â€“â€™Ã¢â€“â€™
```

- [x] **Uma barra de ferramentas sÃƒÂ³** no topo: resumo (dias abertos, faixa da semana, grade em segmentado) + atalhos. Remover o card grande "Grade da agenda" com parÃƒÂ¡grafo e o rÃƒÂ³tulo duplicado "Intervalo da grade interna".
- [x] **Um eixo de horas compartilhado** (sticky) alinhado com as barras de todos os dias. Cada linha tem barra grossa (`h-3`/`h-4`, arredondada) com a faixa escrita ao lado.
- [x] Linha com altura mÃƒÂ­nima de 64px. Em Ã¢â€°Â¥1280px, colunas fixas: `180px | 132px | 24px | 132px | auto | minmax(280px,1fr)`. Abaixo disso, a linha quebra em duas: dia + horÃƒÂ¡rios em cima e barra em largura total embaixo.
- [x] **Campos de hora com no mÃƒÂ­nimo 132px**, `tabular-nums`, sem truncar nada (conferir "08:00" e "22:00" completos, com o ÃƒÂ­cone de relÃƒÂ³gio).
- [x] Intervalos (pausas) como chips com inÃƒÂ­cio/fim e botÃƒÂ£o remover; na barra aparecem como vÃƒÂ£os hachurados.
- [x] Dia fechado: linha esmaecida, sem campos, trilho listrado com "Fechado".
- [x] Mesmo formato de dados salvo hoje; validaÃƒÂ§ÃƒÂ£o inline (fechar depois de abrir).

**CritÃƒÂ©rio de aceite:** em 1280px todos os horÃƒÂ¡rios aparecem inteiros e a semana inteira ÃƒÂ© entendida de relance.

---

## Etapa C Ã¢â‚¬â€ WhatsApp (aba ConexÃƒÂ£o & Canais)

**Problemas vistos no print:** trÃƒÂªs cartÃƒÂµes de resumo repetidos em todas as abas, texto demais, dois cards gigantes lado a lado com formulÃƒÂ¡rio aberto, checkbox "Definir como canal receptivo ÃƒÂºnico" ainda presente e link "Voltar para ConfiguraÃƒÂ§ÃƒÂµes" que nÃƒÂ£o faz mais sentido.

```
WhatsApp                                                         [Ã¢â€ Â» Atualizar status]
[ConexÃƒÂ£o & Canais] [Recepcionista] [Lembretes & Regras] [Inbox]

Ã¢â€”Â Conectado  +55 85 9792-6400   Ã¢â€â€š   16 lembretes (30 dias)   Ã¢â€â€š   1 conversa aguardando atendente  [Abrir Inbox Ã¢â€ â€™]

Qual canal vai atender suas mensagens?   SÃƒÂ³ um por vez, para nÃƒÂ£o duplicar respostas.
Ã¢â€Å’ Ã¢â€”â€° WhatsApp por QR Code Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€Â   Ã¢â€Å’ Ã¢â€”â€¹ API Oficial da Meta   [Recomendado] Ã¢â€Â
Ã¢â€â€š Ã¢â€”Â Conectado                     Ã¢â€â€š   Ã¢â€â€š Ã¢â€”â€¹ NÃƒÂ£o configurada                      Ã¢â€â€š
Ã¢â€â€š ConexÃƒÂ£o rÃƒÂ¡pida por QR Code      Ã¢â€â€š   Ã¢â€â€š EstÃƒÂ¡vel e sem risco de banimento       Ã¢â€â€š
Ã¢â€â€š Ã¢Å“â€œ Atendimento 24/7              Ã¢â€â€š   Ã¢â€â€š Ã¢Å“â€œ Templates aprovados pela Meta        Ã¢â€â€š
Ã¢â€â€š Ã¢Å“â€œ Lembretes e pesquisas         Ã¢â€â€š   Ã¢â€â€š Ã¢Å“â€œ Campanhas em lote                    Ã¢â€â€š
Ã¢â€â€š Ã¢Å“â€œ Inbox e envios manuais        Ã¢â€â€š   Ã¢â€â€š                                        Ã¢â€â€š
Ã¢â€â€Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€Ëœ   Ã¢â€â€Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€Ëœ

Ã¢â€Å’ ConfiguraÃƒÂ§ÃƒÂ£o: WhatsApp por QR Code Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€Â
Ã¢â€â€š [Configurar] [Desconectar]            Ã¢â€“Â¸ Aviso de risco (recolhido)                  Ã¢â€â€š
Ã¢â€â€Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€Ëœ
```

- [x] **Uma faixa de status ÃƒÂºnica** (conexÃƒÂ£o, lembretes dos ÃƒÂºltimos 30 dias, fila humana + "Abrir Inbox") usada em **todas as abas**, no lugar dos trÃƒÂªs cartÃƒÂµes grandes repetidos.
- [x] Os dois canais viram **cards selecionÃƒÂ¡veis** (radio) de mesma altura. O selecionado define quem recebe as mensagens. API Oficial sÃƒÂ³ pode ser selecionada depois de configurada (com dica "Configure primeiro").
- [x] Nomes simples: "API NÃƒÂ£o Oficial (Evolution API)" Ã¢â€ â€™ **"WhatsApp por QR Code"** (manter "Evolution API" como legenda pequena); "API Oficial da Meta" mantÃƒÂ©m o nome, com selo "Recomendado".
- [x] Abaixo, **um ÃƒÂºnico painel de configuraÃƒÂ§ÃƒÂ£o do canal selecionado** (o outro fica sÃƒÂ³ resumido no card):
  - QR Code: Configurar, Desconectar e o **aviso de risco recolhido** (`details`, tom amber).
  - API Oficial: provedor em chips (Datafy/YCloud), Phone Number ID, API Token com mostrar/ocultar, Webhook URL somente leitura com **Copiar** e toast, botÃƒÂµes Testar conexÃƒÂ£o e Salvar (desabilitado atÃƒÂ© preencher). Campos em 2 colunas em telas largas.
- [x] **Remover** o checkbox "Definir como canal receptivo ÃƒÂºnico" (o seletor jÃƒÂ¡ faz isso) e o link "Voltar para ConfiguraÃƒÂ§ÃƒÂµes".
- [x] Mesma lÃƒÂ³gica/endpoints de conexÃƒÂ£o de hoje; mudar sÃƒÂ³ apresentaÃƒÂ§ÃƒÂ£o e o seletor (que grava no mesmo campo da regra atual).

**CritÃƒÂ©rio de aceite:** em 5 segundos dÃƒÂ¡ para saber se estÃƒÂ¡ conectado, qual canal responde e onde configurar.

---

## Etapa D Ã¢â‚¬â€ Aba "Recepcionista" (antes "Recepcionista IA")

**Problemas vistos no print:** resumo repetido, toggle "Apenas Lembretes (Pausar IA)" confuso (lÃƒÂ³gica invertida), seis tÃƒÂ³picos em grade 2Ãƒâ€”3 sem hierarquia.

```
Ã¢â€Å’ Atendimento automÃƒÂ¡tico Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€Â   Ã¢â€Å’ PersonalizaÃƒÂ§ÃƒÂ£o               Ã¢â€“â€œÃ¢â€“â€œÃ¢â€“â€œÃ¢â€“â€œÃ¢â€“â€œÃ¢â€“â€œÃ¢â€“â€œÃ¢â€“â€œ 6 de 6 Ã¢â€Â
Ã¢â€â€š [Ã¢â€”ÂÃ¢â€Â] Responder mensagens             Ã¢â€â€š   Ã¢â€â€š 1  Nome e apresentaÃƒÂ§ÃƒÂ£o        Bia Ã‚Â· Cordial   Ã¢Å“â€œ  Ã¢â‚¬Âº Ã¢â€â€š
Ã¢â€â€š      automaticamente                 Ã¢â€â€š   Ã¢â€â€š 2  Clientes recorrentes       ...             Ã¢Å“â€œ  Ã¢â‚¬Âº Ã¢â€â€š
Ã¢â€â€š Uso do mÃƒÂªs   22 / 50  Ã¢â€“â€œÃ¢â€“â€œÃ¢â€“â€œÃ¢â€“â€˜Ã¢â€“â€˜Ã¢â€“â€˜Ã¢â€“â€˜Ã¢â€“â€˜Ã¢â€“â€˜Ã¢â€“â€˜     Ã¢â€â€š   Ã¢â€â€š 3  Pagamento e cancelamento   ...             Ã¢Å“â€œ  Ã¢â‚¬Âº Ã¢â€â€š
Ã¢â€â€š [Testar no simulador]                Ã¢â€â€š   Ã¢â€â€š 4  Planos de assinatura       ...             Ã¢Å“â€œ  Ã¢â‚¬Âº Ã¢â€â€š
Ã¢â€â€Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€Ëœ   Ã¢â€â€š 5  Quando transferir p/ humano 4 regras       Ã¢Å“â€œ  Ã¢â‚¬Âº Ã¢â€â€š
                                           Ã¢â€â€š 6  InstruÃƒÂ§ÃƒÂµes extras          ...             Ã¢Å“â€œ  Ã¢â‚¬Âº Ã¢â€â€š
                                           Ã¢â€â€Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€Ëœ
```

- [ ] Usar a mesma faixa de status da Etapa C no topo (sem os trÃƒÂªs cartÃƒÂµes).
- [ ] Coluna esquerda (360Ã¢â‚¬â€œ400px, `sticky`): card **Atendimento automÃƒÂ¡tico** com **um toggle** "Responder mensagens automaticamente", medidor de uso do mÃƒÂªs e botÃƒÂ£o "Testar no simulador".
- [ ] **AtenÃƒÂ§ÃƒÂ£o ÃƒÂ  lÃƒÂ³gica:** o toggle antigo era "Apenas lembretes (pausar)". Na interface, **ligado = nÃƒÂ£o pausado**. Inverter sÃƒÂ³ na camada visual (`checked = !pausado`); **nÃƒÂ£o alterar o dado salvo**.
- [ ] Coluna direita: lista **vertical** dos 6 tÃƒÂ³picos (nÃƒÂºmero, tÃƒÂ­tulo, resumo do valor atual, Ã¢Å“â€œ ou "Configurar" em amber, seta). Clicar abre o editor que jÃƒÂ¡ existe (drawer/modal). Barra de progresso "x de 6 configurados".
- [ ] Aba renomeada para **"Recepcionista"**; tÃƒÂ­tulos sem a palavra "IA" (ver Etapa F).
- [ ] Aba **Lembretes & Regras**: mesma faixa de status e a mesma linguagem visual.

**CritÃƒÂ©rio de aceite:** dÃƒÂ¡ para ligar/desligar o atendimento automÃƒÂ¡tico e ver o que falta configurar sem ler texto longo.

---

## Etapa E Ã¢â‚¬â€ Inbox em altura total

**Problema:** o Inbox nÃƒÂ£o ocupa a altura da tela e a pÃƒÂ¡gina inteira rola.

```
Ã¢â€Å’ Inbox   [Todas | AutomÃƒÂ¡tico | Manual]                    [Simular cliente] [ConexÃƒÂ£o] [Ã¢â€ Â»] Ã¢â€Â
Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€Â¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€Â¤
Ã¢â€â€š Ã°Å¸â€Å½ Buscar              Ã¢â€â€š Carvajal Daniel  +55...                        [AutomÃƒÂ¡tico|Manual] Ã¢â€â€š  Ã¢â€ Â fixo
Ã¢â€â€š Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Ã¢â€â€š Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Ã¢â€â€š
Ã¢â€â€š conversas              Ã¢â€â€š mensagens (rolagem prÃƒÂ³pria, abre no fim)                           Ã¢â€â€š
Ã¢â€â€š (rolagem prÃƒÂ³pria,      Ã¢â€â€š                                                                    Ã¢â€â€š
Ã¢â€â€š  340px de largura)     Ã¢â€â€š Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Ã¢â€â€š
Ã¢â€â€š                        Ã¢â€â€š [ Digite para responder manualmenteÃ¢â‚¬Â¦              ] [Enviar]       Ã¢â€â€š  Ã¢â€ Â fixo na base
Ã¢â€â€Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€Â´Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€Ëœ
```

- [ ] A pÃƒÂ¡gina ocupa **exatamente a altura disponÃƒÂ­vel** abaixo do header do app (`h-full`/`flex-1` com `min-h-0` nos pais, ou `h-[calc(100dvh-<header>)]` usando a variÃƒÂ¡vel/constante de layout que jÃƒÂ¡ existir). **Sem barra de rolagem da pÃƒÂ¡gina** nesta rota.
- [ ] Rolam apenas: a lista de conversas e a ÃƒÂ¡rea de mensagens. CabeÃƒÂ§alho da conversa e campo de resposta ficam **fixos**.
- [ ] Largura total (sem `max-w`). Lista com ~340px e conversa ocupando o resto.
- [ ] Remover a segunda barra de abas "Inbox & Atendimento | Recepcionista" duplicada e o parÃƒÂ¡grafo de descriÃƒÂ§ÃƒÂ£o (no mÃƒÂ¡ximo uma linha). Filtros Todas / AutomÃƒÂ¡tico / Manual ficam na barra superior ou sobre a lista, **em um lugar sÃƒÂ³**.
- [ ] Mensagens: bolhas com largura mÃƒÂ¡xima ~70%, `whitespace-pre-wrap`, rolagem automÃƒÂ¡tica para a ÃƒÂºltima mensagem, contador de nÃƒÂ£o lidas na lista.
- [ ] Mobile: lista e conversa viram duas telas, com botÃƒÂ£o voltar; estado vazio quando nenhuma conversa estÃƒÂ¡ selecionada.
- [ ] Conferir em 1366Ãƒâ€”768 e 1920Ãƒâ€”1080: o campo de resposta nunca sai da tela.

**CritÃƒÂ©rio de aceite:** o campo de resposta fica sempre visÃƒÂ­vel na base e nenhuma rolagem da pÃƒÂ¡gina aparece.

---

## Etapa F Ã¢â‚¬â€ Remover a aparÃƒÂªncia de IA do sistema inteiro

**InterpretaÃƒÂ§ÃƒÂ£o adotada:** tirar do que o usuÃƒÂ¡rio vÃƒÂª tudo o que faz o sistema "parecer IA" (ÃƒÂ­cones de brilho/robÃƒÂ´, a sigla "IA", nomes de modelo, jargÃƒÂ£o). **As funcionalidades continuam funcionando.** Alterar somente textos visÃƒÂ­veis e ÃƒÂ­cones.

- [ ] **InventÃƒÂ¡rio** (salvar em `docs/design-audit.md`, tabela arquivo | item | substituiÃƒÂ§ÃƒÂ£o):
  - ÃƒÂ­cones lucide: `Sparkles`, `Sparkle`, `Wand`/`Wand2`, `Bot`, `Brain`/`BrainCircuit`, `Stars`, `Cpu` e emojis Ã¢Å“Â¨Ã°Å¸Â¤â€“;
  - textos: `IA`, "InteligÃƒÂªncia Artificial", "Gemini", "GPT", "OpenAI", "Piloto AutomÃƒÂ¡tico", "Agente", "Assistente", "robÃƒÂ´", "mÃƒÂ¡gico";
  - efeitos de brilho/shimmer/gradiente "mÃƒÂ¡gico" usados sÃƒÂ³ como sinal de IA;
  - **tambÃƒÂ©m** as pÃƒÂ¡ginas pÃƒÂºblicas (`[slug]`, `book`, `review`), toasts, `aria-label`, `title`, metadados, textos de plano/faturas.
- [ ] **ÃƒÂcones:** trocar por ÃƒÂ­cones neutros jÃƒÂ¡ usados no projeto (mensagem, fone de atendimento, lista, lÃƒÂ¢mpada para insights). Ex.: o card "PadrÃƒÂ£o com BotÃƒÂµes" (hoje com brilho) passa a usar ÃƒÂ­cone de botÃƒÂµes/lista.
- [ ] **GlossÃƒÂ¡rio (sÃƒÂ³ texto visÃƒÂ­vel):**

| Hoje | Passa a ser |
|---|---|
| Recepcionista IA | Recepcionista virtual (aba: **Recepcionista**) |
| IA ativa (lista do Inbox) | AutomÃƒÂ¡tico |
| Toggle IA / Manual | AutomÃƒÂ¡tico / Manual |
| Agente IA Ã‚Â· GEMINI | Atendimento automÃƒÂ¡tico (**nunca** exibir nome de modelo/provedor) |
| Piloto AutomÃƒÂ¡tico | Atendimento automÃƒÂ¡tico |
| Apenas Lembretes (Pausar IA) | Responder mensagens automaticamente (lÃƒÂ³gica invertida sÃƒÂ³ na UI, ver Etapa D) |
| SessÃƒÂµes de IA | Atendimentos automÃƒÂ¡ticos |
| ConexÃƒÂ£o & IA | ConexÃƒÂ£o |
| WhatsApp & IA | WhatsApp |

- [ ] Planos e faturas: trocar "sessÃƒÂµes de IA / mÃƒÂªs" por "atendimentos automÃƒÂ¡ticos / mÃƒÂªs" **somente no texto exibido**.
- [ ] **DecisÃƒÂµes a registrar (padrÃƒÂ£o conservador se ninguÃƒÂ©m responder):**
  - BotÃƒÂ£o **"Assistente"** da sidebar e **botÃƒÂ£o flutuante** roxo com brilho: manter a funÃƒÂ§ÃƒÂ£o, **trocar sÃƒÂ³ o ÃƒÂ­cone** por um neutro, e perguntar ao dono se quer removÃƒÂª-los.
  - Item de menu **"InteligÃƒÂªncia"** (AnÃƒÂ¡lise) e o selo "Insights": manter o nome (ÃƒÂ© anÃƒÂ¡lise de dados), trocar apenas o ÃƒÂ­cone se parecer IA.
- [ ] Conferir que nÃƒÂ£o restou nenhuma ocorrÃƒÂªncia visÃƒÂ­vel pelo grep; a lista de exceÃƒÂ§ÃƒÂµes permitidas (nomes internos de cÃƒÂ³digo, rotas, campos de API) vai no `design-audit.md`.

**CritÃƒÂ©rio de aceite:** em nenhuma tela do painel nem das pÃƒÂ¡ginas pÃƒÂºblicas aparecem ÃƒÂ­cones de brilho/robÃƒÂ´, a sigla "IA" ou nome de modelo.

---

## Etapa G Ã¢â‚¬â€ VerificaÃƒÂ§ÃƒÂ£o final

- [ ] `npx tsc --noEmit`, ESLint nos arquivos alterados e `npm run build` passando.
- [ ] Capturas (ou conferÃƒÂªncia visual) de HorÃƒÂ¡rios, WhatsApp (todas as abas) e Inbox em 390 / 768 / 1280 / 1920px, nos dois temas.
- [ ] Deep link e atualizaÃƒÂ§ÃƒÂ£o de pÃƒÂ¡gina funcionando em todas as seÃƒÂ§ÃƒÂµes de ConfiguraÃƒÂ§ÃƒÂµes.
- [ ] PersistÃƒÂªncia: HorÃƒÂ¡rios, canal ativo do WhatsApp e o toggle de atendimento automÃƒÂ¡tico (inversÃƒÂ£o correta).
- [ ] Atualizar `docs/design-audit.md`: mudanÃƒÂ§as por etapa, componentes compartilhados criados, termos substituÃƒÂ­dos e decisÃƒÂµes pendentes.
- [ ] Resumo final com arquivos alterados por etapa, o que foi verificado e o que depende do dono.
