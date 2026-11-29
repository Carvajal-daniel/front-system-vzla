# Etapas — Correção de codificação (acentos), Inbox com rolagem e fechamento da Etapa F

> Continuação de `etapas-ajustes-layout-whatsapp-inbox.md`. Este arquivo vem **depois** das Etapas A–E já commitadas e **substitui** as Etapas F e G daquele arquivo (que ficam abertas e passam a ser concluídas aqui, nas Etapas K e L).

## Estado atual conhecido

- Commitadas: A `2122961` (sidebar), B `d2b3145` (Horários), C `2587a2e` (canais WhatsApp), D `bfc7562` (Recepcionista), E `b713cc4` (Inbox).
- **Etapa F** ficou parcial, **sem commit**, na árvore de trabalho.
- **Problemas vistos em tela:**
  1. **Acentos corrompidos** (letras acentuadas aparecem como sequências de símbolos estranhos) no submenu de Configurações (Horários, Clientes e avaliações, Comunicação, Segurança, Aparência) e em vários textos da aba Lembretes & Regras. Na aba Lembretes & Regras a corrupção está em várias camadas, ou seja, uma substituição foi aplicada mais de uma vez.
  2. **Inbox sem rolagem no chat:** as mensagens passam do fim da tela, a conversa não tem rolagem própria e o campo de resposta não aparece.
  3. Ainda visíveis: "IA ativa", "Agente IA · GEMINI", "Recepcionista IA", "Sessões de IA", "Pausa a IA", "Assistente".
  4. `git diff --check` apontou espaço em branco no Inbox; o ESLint dos arquivos alterados reportou erros sem comparação com o estado anterior; a validação visual falhou.

## Regras gerais

- Leia `AGENTS.md`, `DESIGN.md` e `docs/design-audit.md`.
- **Nunca reescrever arquivos por script de shell** (PowerShell `Get-Content`/`Set-Content`/`Out-File`/`-replace`, `sed`, redirecionamentos). Edite **somente** com a ferramenta nativa de edição/patch. Se um script for inevitável, use Node (`readFileSync(f, "utf8")` / `writeFileSync(f, s, "utf8")`) ou Python (`encoding="utf-8"`), e **nunca rode a mesma substituição em massa duas vezes**.
- Todo arquivo é **UTF-8 sem BOM**.
- Não crie cor nova; use os tokens existentes. Teste tema escuro e claro.
- Não renomear rotas, variáveis, tipos, campos de API nem nomes de arquivo; mudar só o que o usuário vê.
- **Nenhum commit** com `npm run check:encoding` falhando (criado na Etapa I).
- Um commit por etapa: `ajuste H: ...`, `ajuste I: ...` etc.

---

## Etapa H — Congelar, isolar e medir o estrago

- [ ] **Não commitar nada agora.** Rodar `git status` e anotar os arquivos modificados e os não rastreados.
- [ ] Criar o script de verificação (conteúdo na Etapa I) **antes** do stash; ele é um arquivo novo e não rastreado, então fica na pasta.
- [ ] Guardar a Etapa F parcial **sem apagar**: `git stash push -m "F parcial - acentos corrompidos"` (somente arquivos rastreados). Listar os arquivos não rastreados que sobraram e inspecionar um a um.
- [ ] Rodar `node scripts/check-encoding.mjs` no **HEAD limpo** e registrar o resultado:
  - **Limpo:** a corrupção estava só na F parcial. Seguir para a Etapa I.
  - **Com ocorrências:** os commits A–E também contêm texto corrompido (provável no submenu da sidebar, Etapa A). Corrigir esses arquivos **reescrevendo os textos corretos com a ferramenta de edição** (para cada trecho, conferir o texto original no commit anterior com `git show <commit>^:<arquivo>`). Validar com o script e fazer commit dedicado `ajuste H: corrige acentos`.
- [ ] Registrar em `docs/design-audit.md`: quais arquivos estavam corrompidos, em que commit e a causa provável.

**Critério de aceite:** HEAD com `check-encoding` limpo e a F parcial guardada no stash, sem ser descartada.

---

## Etapa I — Proteção contra novo estrago

- [ ] Criar `scripts/check-encoding.mjs`:

```js
import { readdirSync, readFileSync } from "node:fs";
import { join, extname } from "node:path";

const ROOTS = ["app", "components", "lib", "src"];
const EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".css", ".json"]);
const SKIP = new Set(["node_modules", ".next", ".git"]);
// Sequências típicas de UTF-8 lido como Windows-1252 (e suas repetições) + caractere de substituição.
const BAD =
  /\u00C3[\u00A0-\u00BF\u0192\u0152\u02C6\u2018-\u201E\u2020-\u2022\u2030\u2039\u203A]|\u00C2[\u0080-\u00BF\u2018-\u201E\u2020-\u2022]|\u00E2\u20AC|\uFFFD/;

let found = 0;
function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    if (!EXT.has(extname(p))) continue;
    readFileSync(p, "utf8").split(/\r?\n/).forEach((line, i) => {
      if (BAD.test(line)) { found++; console.log(`${p}:${i + 1}: ${line.trim().slice(0, 120)}`); }
    });
  }
}
for (const r of ROOTS) { try { walk(r); } catch {} }
if (found) { console.error(`\n${found} linha(s) com acentos corrompidos.`); process.exit(1); }
console.log("Codificação OK.");
```

- [ ] Adicionar em `package.json`: `"check:encoding": "node scripts/check-encoding.mjs"`.
- [ ] Criar/atualizar `.editorconfig` com `charset = utf-8` para todos os arquivos.
- [ ] Acrescentar ao `AGENTS.md` uma seção **"Codificação e edição de arquivos"** com as regras gerais deste documento (editar só com a ferramenta nativa; proibido reescrever via shell; UTF-8 sem BOM; rodar `npm run check:encoding` antes de todo commit).
- [ ] Confirmar que o script **acusa** uma linha corrompida de propósito (teste temporário, desfeito em seguida) e que **não acusa** palavras normais em maiúsculas como "SÃO" ou "AÇÃO".

**Critério de aceite:** `npm run check:encoding` funciona, e a regra de edição está no `AGENTS.md`.

---

## Etapa J — Inbox: rolagem do chat (campo de resposta sempre visível)

**Diagnóstico provável:** contêiner flex ou grid sem `min-h-0`; a área de mensagens cresce até o tamanho do conteúdo, empurra o campo de resposta para fora da tela e a página não tem altura travada.

```
┌ barra superior (shrink-0) ─────────────────────────────────────────────┐
├ lista (overflow-y-auto) ┬ conversa (flex flex-col, h-full, min-h-0)     │
│                         │  cabeçalho do cliente        (shrink-0)       │
│                         │  mensagens                   (flex-1 min-h-0 overflow-y-auto)  ← rola aqui
│                         │  campo de resposta           (shrink-0)       │
└─────────────────────────┴───────────────────────────────────────────────┘
```

- [ ] Raiz da rota do Inbox: `h-full min-h-0 overflow-hidden`; todos os pais até o layout do app com `flex-1 min-h-0` (ou grid com `grid-rows-[minmax(0,1fr)]`). **A página não rola** nesta rota.
- [ ] Coluna da conversa: `flex flex-col h-full min-h-0`; cabeçalho `shrink-0`; **mensagens `flex-1 min-h-0 overflow-y-auto overscroll-contain`**; campo de resposta `shrink-0`, fixo na base.
- [ ] Lista de conversas com rolagem própria (`overflow-y-auto min-h-0`), independente da conversa.
- [ ] Ao abrir uma conversa, rolar até a última mensagem. Ao chegar mensagem nova, rolar para o fim **só se o usuário já estava no fim**; se ele rolou para cima, mostrar um botão "Ir para a última mensagem".
- [ ] Corrigir os espaços em branco no final de linha apontados por `git diff --check`.
- [ ] Testar com a conversa longa (mensagens de agendamento com código Pix): a barra de rolagem aparece **só** na área de mensagens e o campo de resposta fica visível em 1366×768, 1920×1080 e 390px.

**Critério de aceite:** conversa longa rola por dentro, campo de resposta sempre à vista, sem rolagem da página.

---

## Etapa K — Concluir a Etapa F (aparência de IA) com segurança

- [ ] Usar `git stash show -p` apenas como **referência**. Não rodar `git stash pop`. Reaplicar cada alteração **manualmente** com a ferramenta de edição, conferindo os acentos.
- [ ] Pendências já vistas:
  - Inbox: "IA ativa" → **Automático**; toggle IA / Manual → **Automático / Manual**; "Agente IA · GEMINI" → **Atendimento automático**. Se o nome do provedor/modelo vier da API, **não exibir**: mapear no front.
  - WhatsApp → Lembretes & Regras: "Recepcionista IA pausada" → "atendimento automático pausado"; "cota de Sessões de IA" → "cota de atendimentos automáticos"; "Pausa a IA por 2h" → "Pausa o atendimento automático por 2h"; revisar também "Assistente" e "Anti-Ban (Evolution)" (manter o termo técnico só se for necessário).
  - Arquivos de tradução/i18n, textos de notificação, planos ("sessões de IA / mês" → "atendimentos automáticos / mês"), badges e `aria-label`/`title`.
  - Páginas públicas (`[slug]`, `book`, `review`) e metadados.
- [ ] Glossário completo no `etapas-ajustes-layout-whatsapp-inbox.md` (Etapa F). Trocar ícones de brilho/robô por ícones neutros.
- [ ] **Decisões** (perguntar; sem resposta, padrão conservador): botão "Assistente" da sidebar e botão flutuante com brilho → manter a função e trocar só o ícone; menu "Inteligência" e selo "Insights" → manter o nome e trocar só o ícone se parecer IA.
- [ ] Busca final por `\bIA\b`, `Gemini`/`GEMINI`, `Sparkles`, `Bot`, `Wand`, `Brain`, `Assistente` e registrar no `design-audit.md` a lista de ocorrências **permitidas** (nomes internos de código, rotas, campos de API).
- [ ] `npm run check:encoding` e `npx tsc --noEmit` passando. Commit `ajuste K`.

**Critério de aceite:** nenhuma tela mostra ícone de brilho/robô, a sigla "IA" ou nome de modelo, e nenhum acento aparece corrompido.

---

## Etapa L — Fechamento (antiga Etapa G) e pendências

- [ ] `npx tsc --noEmit`, `npm run build` e `npm run check:encoding` passando.
- [ ] **ESLint com comparação** para cada arquivo alterado nas Etapas A–E e K: contar erros **antes** com `git show <commit>^:<arquivo> | npx eslint --stdin --stdin-filename <arquivo> -f unix` e **depois** com `npx eslint <arquivo> -f unix`. Registrar a tabela no `design-audit.md`. Sem erros novos.
- [ ] **Persistência do canal ativo (Evolution / API Oficial):** investigar se existe endpoint ou campo que grave a escolha. Se **não existir**, não simular persistência: derivar o canal do estado real (qual está conectado/configurado) ou deixar o seletor apenas informativo, e **perguntar** antes de criar endpoint ou mudar o backend.
- [ ] **Validação visual:** Horários, WhatsApp (todas as abas), Recepcionista e Inbox em 390 / 768 / 1280 / 1920px, nos dois temas. Se a captura automática falhar, não marcar como validado: listar quais telas ficaram sem conferência para eu validar manualmente.
- [ ] Atualizar `docs/design-audit.md` (mudanças por etapa, termos substituídos, decisões pendentes, causa raiz da corrupção de acentos).
- [ ] Resumo final: arquivos alterados por etapa, o que foi verificado, o que não pôde ser verificado e o que depende do dono.
