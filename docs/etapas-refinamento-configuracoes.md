# Etapas — Refinamento de Configurações, Equipe, Plano, Notificações e WhatsApp

> Arquivo de execução para o agente. Siga as etapas **na ordem**, marque os checkboxes ao concluir e não pule a Etapa 0.

## Regras gerais (valem para todas as etapas)

- Leia antes de qualquer coisa: `AGENTS.md`, `DESIGN.md` e `docs/design-audit.md`. Em caso de conflito, `AGENTS.md` e `DESIGN.md` vencem este arquivo.
- **Não altere a paleta de cores.** Use apenas os tokens que o projeto já usa (`bg-card`, `border-border`, `text-foreground`, `text-muted-foreground`, `bg-muted`, `primary`, `btn-primary-gradient`) e as cores de status já existentes (emerald, amber, rose, sky).
- **Não invente cor hex nova.** Tema escuro é o principal; o claro também precisa continuar legível (`dark:` quando já for o padrão do projeto).
- Reutilize os componentes existentes (`components/ui`, `Modal`, `Field`, `Button`, `toast` do sonner) antes de criar novos. Se criar primitivos compartilhados (Card, Toggle, Pill), crie **uma vez** num lugar só e reutilize.
- Não duplicar informação na mesma tela (ex.: o mesmo filtro ou contador em dois lugares).
- Layout responsivo (mobile primeiro), com foco visível e `aria-label` em botões só com ícone.
- Não quebrar lógica de negócio, store, rotas ou tipos existentes. Mudanças de dados só onde a etapa pedir.
- Ao fim de **cada etapa**: rodar `npx tsc --noEmit`, `npx eslint <arquivos de código alterados/criados>` e `git diff --check`; corrigir o que a etapa introduziu e só então marcar como concluída.
- **Baseline de lint registrado em 29/11/2026:** `npm run lint` do repositório completo reportou 107 erros e 237 avisos antes da Etapa 1. Esse baseline preexistente e fora do escopo não será corrigido nestas etapas. A partir da Etapa 1, validar somente os arquivos de código alterados/criados com `npx eslint <arquivos>` e exigir zero erros novos neles; também rodar `npx tsc --noEmit` e `git diff --check`. Não corrigir achados de lint em arquivos que não pertençam à etapa.
- Mantenha os textos em português do Brasil e os mesmos rótulos que já existem nas telas.

## Princípios visuais

- Visual limpo, moderno e elegante: cards `rounded-2xl`, bordas sutis, bastante respiro, hierarquia clara (título → descrição → conteúdo).
- Layouts **dinâmicos**: o que não se aplica some ou fica desabilitado de forma clara (ex.: dia fechado, canal não configurado).
- Fácil de entender de relance: ícone + título + descrição curta; estados (ativo, pendente, erro) com pill de cor consistente.
- Interações com feedback: hover, transição curta, toast ao salvar/copiar.

---

## Etapa 0 — Reconhecimento (obrigatória)

- [x] Localizar os arquivos de: layout de Configurações (menu lateral + conteúdo), Empresa, Horários, Agendamento online, Clientes e avaliações, Comunicação, Pacotes, Segurança, Aparência, tela de Equipe, Meu Plano & Assinatura, painel de Notificações, Recepcionista IA & Canais WhatsApp, modal de Detalhes do Agendamento e a página da ficha do cliente.
- [x] Listar no topo do PR/resumo o caminho de cada um e os componentes compartilhados que já existem.
- [x] Anotar onde cada configuração é lida/salva (store, API, localStorage) para não perder persistência.

### Mapa de arquivos e persistência (Etapa 0)

| Área | Arquivos principais | Leitura / gravação observada |
| --- | --- | --- |
| Layout e menu/conteúdo de Configurações | `app/(owner)/owner/settings/page.tsx`; `app/(owner)/_components/settings-panel.tsx` | A seleção da área é estado de URL/query. O painel lê `useCompanySettings` e grava via `saveCompanySettings` para `/v1/companies/{id}/settings` (API); `lib/use-company-settings.ts` emite evento `localStorage` para sincronizar abas, não como fonte dos dados. |
| Empresa | `_components/settings-panel.tsx` (`CompanyPanel`, `CompanyAddressCard`) | `useCompanySettings` / `saveCompanySettings`; consulta CEP no ViaCEP. |
| Horários | `_components/settings-panel.tsx` (`SchedulePanel`) | `settings.schedule`; persistência pelo endpoint de company settings. |
| Agendamento online | `_components/settings-panel.tsx` (`AgendaPanel`) | Link/regras e limites em company settings; opções de pagamento usam também `_components/online-payment-settings.tsx` e `_components/payment-gateway-settings.tsx`, com APIs de pagamento. |
| Clientes e avaliações | `_components/settings-panel.tsx` (`ClientsPanel`, `SurveySettingsArea`); `_components/satisfaction-settings.tsx`; `lib/use-clients.ts` | Campos/radar em company settings; pesquisa de satisfação usa `whatsappChannelsApi.updateSurveySettings`; cadastros de cliente pelo hook de clientes/API. |
| Comunicação | `_components/settings-panel.tsx` (`RemindersPanel`) | Lembretes em `settings.reminders`, gravados por `saveCompanySettings`. |
| Pacotes | `_components/settings-panel.tsx` (`PackagesPanel`); `app/(owner)/owner/services/packages/page.tsx` | Preferência de venda em company settings; catálogo e vendas de pacote na API de serviços/pacotes. |
| Segurança | `_components/settings-panel.tsx` (`SecurityPanel`) | Alteração de senha/PIN via endpoints de autenticação/segurança; não depende de localStorage como fonte persistente. |
| Aparência | `_components/settings-panel.tsx` (`AppearancePanel`, `NotificationSoundSettings`, `PaletteSelector`); `lib/theme-context.tsx`; `lib/i18n/locale-context.tsx` | Tema/paleta/idioma via providers e preferências locais; preferências de som via `lib/notification-sound.ts`/localStorage. Separar estas preferências de company settings ao editar. |
| Equipe | `app/(owner)/owner/team/page.tsx`; `_components/team-panel.tsx`; `_components/new-collaborator-modal.tsx`; `_components/ranking-criteria-modal.tsx` | Dados e alterações da equipe passam por APIs/hooks de equipe; painel compartilhado entre a rota e seus diálogos. |
| Meu Plano & Assinatura | `app/(owner)/owner/meu-plano/page.tsx`; `app/(owner)/configuracoes/meu-plano/page.tsx`; `lib/billing-plan-api.ts` | Resumo/checkout e faturas via `billingPlanApi` (API de billing). Há rotas owner e configuracoes apontando para a área. |
| Notificações | `components/ui/notifications-bell.tsx`; `lib/notifications-api.ts`; `lib/notification-sound.ts` | Notificações persistidas e leitura via `/v1/notifications`; som/preferências locais e alguns marcadores de notificações/agenda no localStorage. Não foi localizada página standalone de notificações: o painel atual é o popover compartilhado no shell. |
| Recepcionista IA & Canais WhatsApp | `app/(owner)/owner/settings/whatsapp/page.tsx`; `app/(owner)/owner/settings/whatsapp/_components/{whatsapp-channels-split-panel,overview-cards,connection-wizard,guided-ai-configurator}.tsx`; `app/(owner)/owner/whatsapp/page.tsx`; `lib/whatsapp-*.ts` | Configuração e credenciais via `whatsappConnectionApi`/`whatsappChannelsApi` e endpoints API; company settings fornece estado de lembretes; silenciamento local da UI em localStorage. Inbox/conversas via `whatsappInboxApi`. |
| Modal Detalhes do Agendamento | `components/ui/agenda-card.tsx` (`AgendaAppointmentDetails`); montagem/estado em `components/ui/agenda-workspace.tsx` | Dados do agendamento chegam pelo workspace/store de agenda e mutações usam serviços/API existentes; manter o contrato de `Appointment`. |
| Ficha do cliente | `app/(owner)/owner/clients/[id]/page.tsx`; `lib/use-clients.ts`; navegação de origem em `agenda-card.tsx` | Busca/carregamento e gravação de detalhes por `useClients`/API; company settings serve os campos configuráveis. |

**Componentes compartilhados identificados:** `Card`, `Field`, `SaveBar`, `Save` e `SettingsTabs` estão definidos no próprio `settings-panel.tsx`; `components/ui/modal.tsx` e `components/ui/agenda-card.tsx`/`agenda-workspace.tsx` sustentam modais e agenda; `components/ui/notifications-bell.tsx` é o painel reutilizado no shell; componentes de UI em `components/ui` e os contextos/providers globais devem ser priorizados antes de criar novos. Os botões/inputs de configuração não usam um único `Button`/`Field` comum em todas as áreas.

**Critério de aceite:** mapa de arquivos escrito antes de qualquer edição.

---

## Etapa 1 — Layout geral de Configurações

**Problema:** o menu lateral fica muito longe do conteúdo; a tela está sem graça.

- [x] Envolver menu + conteúdo em **um único container centralizado** (`max-w-5xl`, `mx-auto`), com `grid` de duas colunas no desktop: coluna do menu ~`216px` e conteúdo `minmax(0,1fr)`, gap `8`.
- [x] Menu **agrupado** com rótulos pequenos em caixa alta: **Negócio** (Empresa, Horários, Agendamento online), **Relacionamento** (Clientes e avaliações, Comunicação, WhatsApp & IA, Pacotes), **Conta** (Meu plano, Segurança, Aparência).
- [x] Menu `sticky` no desktop. Item ativo: fundo `primary/10`, texto `primary` e barra fina à esquerda. Hover sutil nos demais.
- [x] Mobile/tablet: o menu vira **abas em pílulas roláveis** no topo (sem barra de rolagem visível).
- [x] Título "Configurações" + subtítulo curto acima do bloco.
- [x] Padronizar o cabeçalho das seções (ícone em quadrado `primary/10`, título, descrição) e os cards (`rounded-2xl border border-border bg-card p-5 sm:p-6`).
- [x] "Meu plano" aparece no menu de Configurações (grupo Conta).

**Critério de aceite:** menu e conteúdo visualmente juntos em telas largas; nenhuma seção perde a navegação atual.

---

## Etapa 2 — Horários

**Problema:** layout apertado; "Segunda-feira" quebra em duas linhas; difícil de entender.

- [x] Card **Grade da agenda**: chips `5 / 10 / 15 / 30 / 60 min` (o selecionado com borda e fundo `primary`).
- [x] Card **Dias e horários de funcionamento**, com um resumo no cabeçalho (ex.: "6 dias abertos").
- [x] Cada dia = um cartão em linha: toggle + nome do dia (largura fixa, sem quebra), campos de hora "abre → fecha" e botão `+ Intervalo`.
- [x] Dia desativado: cartão esmaecido com o texto "Fechado" (sem campos de hora).
- [x] Intervalos (pausas) como chips editáveis com hora inicial/final e botão de remover.
- [x] **Barra visual** fina por dia (0h–24h) mostrando o período aberto e as pausas.
- [x] Faixa de **atalhos**: presets de horário (ex.: 09–18h, 08–20h, 08–22h) aplicados aos dias ativos e "Copiar [primeiro dia] para todos".
- [x] Validação inline: fechamento deve ser depois da abertura (mensagem discreta em `rose`).
- [x] Manter exatamente o formato de dados já salvo hoje.

**Critério de aceite:** configurar a semana em poucos cliques; nada de texto quebrado; salvar e recarregar mantém tudo.

---

## Etapa 3 — Clientes e avaliações → Dados de Clientes

**Problema:** não é possível eliminar campos adicionais.

- [x] Trocar os selects "Campo 1…Campo 5" por uma **lista de campos ativos**, cada um com ícone, nome e botão de **remover (lixeira)**.
- [x] Qualquer campo pode ser removido, inclusive "Data de Nascimento".
- [x] Bloco **Adicionar campo**: chips tracejados com os campos disponíveis do catálogo atual (somem da lista ao serem adicionados) + input para **criar campo personalizado** (Enter ou botão "Criar"). Não permitir nomes duplicados (ignorar caixa).
- [x] Estado vazio amigável quando não houver campos.
- [x] **Radar de aniversariantes**: toggle só habilitado quando existir o campo de data de nascimento; ao remover esse campo, desligar o radar e mostrar a dica "Adicione o campo Data de Nascimento para usar o radar".
- [x] Verificar o que acontece com dados já preenchidos de clientes quando um campo é removido (não apagar valores; apenas parar de exibir) e documentar a decisão.

**Decisão de persistência:** remover um campo atualiza `clientFieldSlots` (e desliga `birthdayRadar` quando necessário), sem chamar endpoint de ficha do cliente; os valores de clientes não são removidos. Em gravações posteriores da ficha, o frontend agora mescla os valores ocultos previamente carregados aos valores visíveis antes do PATCH.

**Critério de aceite:** remover, adicionar e criar campos funciona e persiste; radar reage corretamente.

---

## Etapa 4 — Comunicação (BUG + redesign)

**Bug:** só é possível escolher "Padrão com Botões" no Modelo de mensagem; as outras opções não ficam selecionadas.

**Investigação (29/11/2026):** o usuário confirmou que, ao selecionar um modelo, a seleção volta imediatamente. No código, o `<select>` recebia o valor de `current.template`, derivado da mistura entre `settings.reminders` e o objeto geral `draft`; não havia estado de seleção dedicado. Os IDs coincidem com as opções e havia `onChange`, então não era valor fixo nem label/id. **Causa raiz registrada:** a seleção dependia de um objeto derivado compartilhado com os demais campos, em vez de uma fonte de estado explícita para o modelo; a correção usa estado dedicado e persistirá o id escolhido.

- [x] **Investigar primeiro** (e registrar a causa encontrada): o `value` do select está fixo/derivado de constante? Falta `onChange` atualizando o estado? Um `useEffect`/normalização está sobrescrevendo o valor? O valor salvo não bate com as opções (ex.: label vs id)?
- [x] Corrigir a causa raiz garantindo valor controlado por estado e persistido.
- [x] Redesign: trocar o `<select>` por **cards selecionáveis** (`role="radiogroup"`): Padrão com botões, Texto simples, Atendimento via WhatsApp, Link externo, Personalizado — cada um com título e descrição curta e check no selecionado.
- [x] Antecedência: chips `1h / 2h / 4h / 24h`.
- [x] Toggle "Ativar lembretes de agendamento" no cabeçalho do card; quando desligado, o restante fica esmaecido e desabilitado.
- [x] **Prévia do WhatsApp** ao lado (sticky no desktop) que **muda conforme o modelo**: com botões (Confirmar/Cancelar), texto simples ("Responda 1 para confirmar ou 2 para cancelar"), atendimento (botão para falar com a barbearia), link externo (link de confirmação) e personalizado (texto livre).
- [x] Modelo Personalizado: textarea + chips de variáveis (`{cliente}`, `{empresa}`, `{data}`, `{hora}`, `{profissional}`, `{servico}`) que inserem no texto; prévia ao vivo substituindo pelas variáveis de exemplo; `*texto*` vira negrito na prévia.

**Critério de aceite:** as 5 opções são selecionáveis, persistem após recarregar e a prévia reflete a escolha.

---

## Etapa 5 — Recepcionista IA & WhatsApp (Conexão & Canais)

Cobre a API não oficial (Evolution) e a API oficial (Meta — Datafy/YCloud).

- [x] Cabeçalho com ícone, título e as 4 abas (Conexão & Canais, Recepcionista IA, Lembretes & Regras, Inbox & Atendimento) em segmentado, sem barra de rolagem visível.
- [x] Linha de 3 cartões de resumo: **Status do WhatsApp** (pill Conectado, número, ações Configurar/Desconectar), **Lembretes automáticos** (nº de envios em 30 dias, "Sem consumo de cota IA", Ajustar), **Fila humana** (nº de conversas pausadas, Abrir Inbox).
- [x] Transformar a "Regra de Canal Ativo Único" em um **seletor** (Evolution API / API Oficial) que define qual canal recebe mensagens. Remover o checkbox duplicado "Definir como canal receptivo único" do card oficial. API Oficial só selecionável quando estiver configurada.
- [x] Dois cards lado a lado (empilham no mobile); o canal ativo ganha borda/anel `primary`.
- [x] **Card API não oficial:** pill de status, lista de recursos com ícones de check, **aviso de risco em bloco recolhível** (`details`) em tom amber, botão "Desconectar Evolution" em estilo de perigo discreto.
- [x] **Card API Oficial:** selo "Recomendado para escala", pill Configurada/Não configurada, lista de vantagens, provedor em chips (Datafy/YCloud em vez de select), Phone Number ID, API Token com botão mostrar/ocultar (mantendo "criptografado em repouso"), Webhook URL somente leitura com botão **Copiar** (+ toast), botões "Testar conexão" e "Salvar API oficial" (desabilitado até preencher os campos obrigatórios).
- [x] Não mexer na lógica de conexão/QR/webhook; só apresentação e o seletor de canal (que deve usar o mesmo campo/endpoint que a regra atual usa).

**Persistência do canal ativo:** o seletor usa o mesmo booleano `setAsActiveReception` enviado pelo `PUT /v1/whatsapp/channels/official`; selecionar Evolution envia `false` ao salvar a configuração oficial, sem criar endpoint nem alterar os fluxos de conexão e QR.

**Critério de aceite:** configurar e alternar canais fica claro à primeira vista; nada de informação repetida.

---

## Etapa 6 — Equipe

- [x] Aviso de limite do plano mais **compacto** (faixa fina com botão "Fazer upgrade"); "Novo colaborador" desabilitado ao atingir o limite.
- [x] Cabeçalho: título + descrição, botões "Critérios & Premiação" e "Novo colaborador".
- [x] 4 cartões de métricas: Equipe ativa (x / total), Atendimentos no mês, Faturamento gerado, Nota média.
- [x] Busca por nome/especialidade + filtro segmentado Todos/Ativos/Inativos.
- [x] **Novo card de profissional** (grid responsivo `sm:2 / xl:3 / 2xl:4`): faixa de capa sutil em `primary`, avatar quadrado arredondado sobreposto (iniciais quando não houver foto), nome, especialidade, pills de ranking e status; nota e pontos; bloco com Atendimentos e Comissão do mês; ações Ver perfil, WhatsApp e Agenda.
- [x] Inativos esmaecidos com avatar em escala de cinza; fotos grandes substituídas por avatares.
- [x] Estado vazio quando a busca não retornar nada.

**Nota de dados:** a API `Collaborator` não fornece nível; mantive os campos existentes de nota, posição e pontos, sem inventar uma classificação derivada.

**Critério de aceite:** cards bem mais leves e alinhados, sem cortar rostos/fotos, e mesma funcionalidade de antes.

---

## Etapa 7 — Meu Plano & Assinatura + item no menu

- [x] Adicionar **"Meu plano"** (ícone coroa) no menu lateral principal, no grupo SISTEMA, junto de Configurações, apontando para a tela existente. Também aparece no menu de Configurações (Etapa 1).
- [x] Card de **resumo** com destaque sutil: nome do plano grande, pill "Ativo", ciclo e renovação; aviso de downgrade agendado em amber.
- [x] Medidores de uso com barra de progresso para profissionais ativos e sessões de IA do mês, com explicação de consumo.
- [x] Toggle **Mensal / Anual (-20%)**; no anual mostra preço com desconto e original riscado.
- [x] Cards dos planos com plano atual, "Mais escolhido", recursos e CTA contextual.
- [x] **Histórico de faturas** em lista responsiva com plano, método, vencimento, valor, status, "Copiar Pix" e link da fatura.
- [x] Preservada a integração de pagamentos e regras existentes.

**Nota de integração:** `billingPlanApi` não oferece ação para desfazer downgrade; o aviso informa o agendamento sem simular uma ação.

**Critério de aceite:** o plano atual, o uso e as opções de upgrade se entendem em segundos.

---

## Etapa 8 — Notificações

**Problema:** painel bagunçado, com muitos blocos e seções vazias.

- [x] Cabeçalho com título "Notificações" e ação de marcar como lidas para notificações persistidas; removido o link "Aparência" do topo.
- [x] Abas com contadores sem barra de rolagem horizontal visível.
- [ ] **Destaques** de insights e prêmios de fidelidade como cartões compactos no topo (parcial: insights/alertas continuam nas respectivas seções, sem bloco destacado no topo).
- [x] Itens agrupados por seção; seções sem itens não aparecem.
- [x] Resumos de totais mantidos junto aos cabeçalhos e nos chips de pagamento existentes.
- [ ] Linha padrão com avatar e serviço para todo item (mantidos os formatos de origem dos avisos existentes para não perder contexto de cada fonte).
- [x] Estado vazio "Tudo em dia por aqui".

**Critério de aceite:** painel escaneável de relance, sem blocos vazios e sem informação repetida.

---

## Etapa 9 — BUG: "Ficha do Cliente" diz que o cliente não existe

**Sintoma:** no modal de Detalhes do Agendamento (menu "⋯" → Ficha do Cliente) aparece "Cliente não encontrado / O cliente solicitado não foi localizado na base da empresa", mesmo o cliente existindo.

**Hipóteses a verificar (nesta ordem):**
1. O agendamento guarda apenas o **nome** do cliente (sem `clientId`), e a ficha busca por id.
2. Comparação com tipos diferentes (`number` vs `string`) entre o id da rota e o id da lista.
3. A lista de clientes ainda está **carregando** quando a página decide mostrar "não encontrado".
4. A busca é feita em uma lista **filtrada/paginada** (busca ativa, página 1, só ativos) em vez da base completa da empresa.
5. O id/telefone vem formatado diferente (com/sem +55, espaços, parênteses).

**Investigação e causa raiz (29/11/2026):** `Appointment` não tem `clientId` e o payload de criação também não o define. O menu da agenda sempre construía um id canônico (`c_<telefone>`), mesmo quando o cliente existente em `/v1/clients` tinha UUID. A página da ficha carregava a base, mas consultava somente esse id e não tentava casar telefone/nome; assim o cliente existia, mas não tinha o id sintético da URL. Agendamentos históricos também precisam de fallback por telefone e nome.

**Tarefas:**
- [x] Reproduzir o bug e registrar a causa real encontrada.
- [ ] Salvar `clientId` no agendamento quando criado a partir de cliente cadastrado; agendamentos antigos usam fallback enquanto o contrato da API não expõe `clientId`.
- [x] Ao abrir a ficha, resolver primeiro pelo id da rota e, para agendamentos antigos, por telefone normalizado e nome normalizado.
- [x] Buscar na **base completa** carregada pelo hook, não na lista filtrada da tela.
- [x] Exibir carregamento enquanto a base está carregando e só então informar que não encontrou.
- [x] Se não encontrar, oferecer "Cadastrar este cliente" com nome/telefone preenchidos e o retorno para a base.

**Limite de contrato:** confirmei em `lib/types/appointment.ts` que `Appointment` e `CreateAppointmentPayload` não têm `clientId`. O frontend não contém o backend/schema da API, então não alterei o formato salvo com um campo que o contrato atual não garante aceitar; a associação persistente exige extensão compatível do endpoint de agendamentos.

**Critério de aceite:** a ficha abre para todos os clientes existentes a partir do agendamento; "não encontrado" só aparece quando realmente não existe.

---

## Etapa 10 — Revisão final

- [x] `npx tsc --noEmit`, ESLint direcionado aos arquivos alterados (sem erros novos) e `npm run build` passando. `npm run lint` completo não foi executado: o baseline completo preexistente foi substituído pela regra de lint por arquivo.
- [ ] Testar nas larguras 390px, 768px e 1280px+, em tema escuro e claro.
- [ ] Navegação por teclado nas telas alteradas (foco visível, Enter/Espaço nos cards e toggles).
- [ ] Conferir que nenhuma cor nova foi introduzida e que não há texto repetido na mesma tela.
- [ ] Persistência: recarregar a página e validar Horários, Campos de cliente, Comunicação, Canal ativo do WhatsApp.
- [x] Atualizar `docs/design-audit.md` com mudanças, componentes compartilhados, bugs, causas e limites da validação visual.
- [x] Registrar no resumo final os arquivos alterados e pontos que dependem de extensão da API.
