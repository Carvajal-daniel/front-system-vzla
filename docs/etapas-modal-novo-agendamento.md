# Etapa H: Redesign do modal "Novo Agendamento"

## Objetivo
Deixar o modal de agendamento compacto, limpo e rápido de preencher: caber em uma tela de notebook (altura 720px) **sem rolagem**, com o botão Salvar sempre visível. Nenhuma mudança de paleta: usar apenas os tokens existentes (`bg-card`, `border-border`, `text-muted-foreground`, `primary`, `btn-primary-gradient`). Funciona em tema escuro e claro.

## Leitura obrigatória antes de começar
`AGENTS.md`, `DESIGN.md`, `docs/design-audit.md`. Localizar o componente do modal (buscar por "Novo Agendamento" e "Bloquear Agenda") e registrar o caminho.

## Problemas atuais
- Calendário grande + painel "Horários livres" vazio ocupam metade do modal.
- Tudo em coluna única; Salvar fica fora da tela.
- Campos opcionais (observações, recorrente, lembrete, confirmado) sempre visíveis.
- Faixa grande de aviso do sinal anti-no-show.

## Wireframe (desktop, largura máx. ~ 860px)
┌──────────────────────────────────────────────────────────┐
│ Novo Agendamento                                      ✕  │  ← header fixo
│ [ Agendamento | Bloquear | Fila de espera ]              │  ← segmentado, compacto
├──────────────────────────────┬───────────────────────────┤
│ Serviço                      │  ‹  Novembro 2026  ›      │
│ [ Selecione um serviço  ▾ ]  │  D S T Q Q S S            │
│                              │  (calendário compacto,    │
│ Profissional                 │   células 32px)           │
│ [ Diego Nascimento      ▾ ]  │                           │
│                              │  Horários livres · 29/11  │
│ Cliente                      │  [09:00][09:30][10:00]    │
│ [ +55 ▾ ][ (11) 99999-9999 ] │  [10:30][11:00][11:30]    │
│ [ Nome do cliente         ]  │  (chips, 4 por linha)     │
│                              │                           │
│ ▸ Mais opções                │                           │
├──────────────────────────────┴───────────────────────────┤
│ (i) Sinal de 20% · VIP isento   [Cancelar] [  Salvar  ]  │  ← rodapé fixo
└──────────────────────────────────────────────────────────┘

"Mais opções" (recolhido por padrão, abre inline):
- Observações / preferências (textarea de 2 linhas)
- Agendamento recorrente (switch)
- Enviar lembrete via WhatsApp (switch; desabilitado com texto auxiliar curto "Requer 6h de antecedência")

## Tarefas
- [ ] Container do modal: `max-w-[860px]`, `max-h-[90vh]`, header e footer fixos, corpo com `overflow-y-auto` apenas como fallback.
- [ ] Abas (Novo Agendamento / Bloquear Agenda / Fila de Espera) como controle segmentado compacto (altura ~36px) logo abaixo do título. Mesma estrutura nas três abas.
- [ ] Grid de 2 colunas (`md:grid-cols-2`, gap 24px); em telas pequenas vira coluna única.
- [ ] Coluna esquerda: Serviço, Profissional, WhatsApp (DDI + número na mesma linha), Nome do cliente. Labels pequenas (`text-xs text-muted-foreground`), inputs com altura 40px.
- [ ] Coluna direita: calendário compacto (células 32px, sem borda externa dupla) e, logo abaixo, horários livres como chips.
- [ ] Horários livres: antes de escolher serviço/data, mostrar uma linha curta ("Escolha serviço e data") em vez de um painel vazio. Depois, chips selecionáveis (`primary` no selecionado).
- [ ] "Mais opções" recolhível com chevron: observações, recorrente, lembrete. Abre sozinho se algum desses já tiver valor.
- [ ] "Criar já como confirmado": virar switch pequeno no rodapé, à esquerda do botão Salvar, ou dentro de "Mais opções" (escolher o que ficar mais limpo e registrar).
- [ ] Aviso do sinal anti-no-show: trocar a faixa por uma linha de texto discreta no rodapé, com ícone `Info`, exibida só quando a regra estiver ativa.
- [ ] Rodapé fixo com **Cancelar** (ghost) e **Salvar** (`btn-primary-gradient`). Salvar desabilitado até serviço, data, horário e WhatsApp estarem preenchidos.
- [ ] Validação inline discreta: borda de erro + mensagem de uma linha, sem bloco grande.
- [ ] Não alterar regras de negócio, payload, chamadas de API nem nomes de campos. Se o payload já enviar só o nome do cliente, **não mexer agora** (isso é tratado na correção do `clientId` da Ficha do Cliente).
- [ ] Testar nos dois temas (escuro e claro) e em 1366x768, 1920x1080 e largura de celular.

## Critério de aceite
- [ ] Em 1366x768 o modal inteiro aparece sem rolagem, com Salvar visível.
- [ ] Altura total do modal fechado em "Mais opções" fica ≤ ~620px.
- [ ] Nenhuma informação repetida; nenhum painel vazio ocupando espaço.
- [ ] Só tokens existentes; sem cor fixa de destaque.
- [ ] As três abas continuam funcionando e com o mesmo visual.
- [ ] Criar agendamento, recorrência, lembrete e confirmado funcionam como antes.
- [ ] Nenhum ícone de brilho/robô e nenhuma sigla "IA" introduzidos.

## Validação e commit
- [ ] ESLint apenas nos arquivos alterados, sem erros novos (baseline: 107 erros / 237 avisos).
- [ ] `npx tsc --noEmit` sem erros.
- [ ] `git diff --check` limpo.
- [ ] Um commit: `refactor(agenda): redesign compacto do modal Novo Agendamento`.
- [ ] Responder com: arquivos alterados, decisões tomadas (onde ficou o "confirmado") e prints dos dois temas.