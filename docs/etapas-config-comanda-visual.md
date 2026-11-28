# Etapas F1 a F4: fonte e paletas, configurações, comanda e som

Contexto: já foram aplicadas A1, A2, B, B3, C, B4, B5, B2, B6, D, D2 e E1 a E3 (branch `fix/owner-ux-and-copilot`). Antes de F1, rode `git log --oneline -6` e confirme os commits das etapas E. Se faltarem, pare e me avise.

Escopo: apenas `/owner/**` e seus componentes. A Landing, o painel do colaborador e o Super-Admin não mudam. Preserve as classes `motion-*` e os `data-motion`. Não altere cálculos, validações nem contratos de API.

Regras comuns: tokens existentes de globals.css, sem dependência nova (next/font não conta), texto >= 12px, alvos >= 44px no toque, cursor-pointer, focus-visible, StatusDot/StatusBadge para status, nunca tinta + texto da mesma família, um único acento por tela.

Antes de cada etapa: `git status`; se houver alteração não commitada que você não fez, pare e me mostre. Leia o código atual e mostre um plano de até 10 linhas. Ao final: `npx tsc --noEmit` e `npm run build` (saída completa), grep (bg-white, text-[9..11px], transition-all), commit com a mensagem indicada e resumo de 5 linhas. Diga o que NÃO conseguiu verificar no navegador.

Botão flutuante do Assistente: crie uma constante com as rotas onde ele fica oculto (começando por /owner/settings, /owner/finance/orders, /owner/booking-link e /owner/copiloto), porque hoje ele cobre botões principais ("Ativado", "Salvar Comanda / Finalizar Venda").

---

## ETAPA F1: fonte e paletas

1) Fonte (só o painel do dono)
- Troque o Poppins pelo Inter via next/font/local (variável CSS --font-ui, subset Latin local, display swap). Mantenha a escolha em UMA constante, para trocar depois.
- Aplique no layout de (owner), não no root layout. Confirme que a Landing continua com a fonte atual.
- Portais (popover, menu, dialog, drawer, tooltip) são montados fora do shell: garanta que herdem a fonte nova. Explique como resolveu e confirme pelo estilo computado de um dialog.
- Números: tabular-nums em todos os valores (R$, contagens, horas, datas), via classe utilitária. Sem font-mono em dados.
- Escala: corpo 14px, secundário 13px, rótulos 12px, títulos de página 24px, de seção 16-18px. Pesos 400/500/600 (sem 700 em texto corrente); títulos com tracking -0.01em; line-height 1.5 no corpo.
- Reduza o peso e o tamanho dos títulos que hoje parecem pesados (ex.: "Configurações da empresa", "Nova Comanda Completa").

2) Paletas
- Reduza de 12 para 8: Índigo, Azul Royal, Oceano, Esmeralda, Âmbar, Rubi, Violeta, Grafite. Ponto de partida (claro / escuro), a ser verificado por cálculo:
  Índigo #4F46E5 / #818CF8; Azul Royal #2563EB / #60A5FA; Oceano #0E7490 / #22D3EE; Esmeralda #047857 / #34D399; Âmbar #B45309 / #FBBF24; Rubi #BE123C / #FB7185; Violeta #7C3AED / #A78BFA; Grafite #374151 / #D1D5DB.
- Por paleta e por modo defina: --accent (fundo de botão), --accent-ink (texto sobre o acento: branco ou quase preto, escolhido pelo contraste), --accent-text (acento usado como texto/ícone sobre a superfície) e --accent-ring.
- Rode um script de contraste (não precisa ser commitado) e mostre a tabela: accent-ink sobre accent >= 4.5:1; accent-text sobre a superfície elevada >= 4.5:1 para texto e >= 3:1 para ícones; em claro e escuro. Ajuste os hex que reprovarem e liste o que mudou.
- Compatibilidade: as 12 paletas antigas mapeiam para a mais próxima (Preto Matte e Grafite -> Grafite; Ciano CloudGo e Azul Petróleo -> Oceano; Dourado Barber e Terracota -> Âmbar; Índigo Profundo -> Índigo; Azul Royal, Rubi, Esmeralda e Violeta ficam). Quem tem uma antiga salva não pode ver erro nem paleta vazia.
- Status (sucesso, aviso, erro, info) são cores semânticas FIXAS, independentes da paleta, usadas só como ponto, ícone ou borda fina com rótulo textual.
- Neutros (canvas, superfícies, bordas, texto) permanecem como estão.

3) Seletor de paleta (Tema e Aparência)
- Grade de 8 amostras redondas de 32px com nome embaixo, selecionada com anel e check, mais um mini-preview (botão primário, chip, linha de lista, gráfico de barras) que muda ao passar o mouse ou selecionar. Sem tinta + texto da mesma família.

Aceite: o painel inteiro com a fonte nova (inclusive dialogs e popovers), Landing intacta, 8 paletas com contraste aprovado em claro e escuro.
Commit: "feat(owner): fonte inter e paletas acessiveis".

---

## ETAPA F2: Configurações simples

Estrutura (sem mudar API; os caminhos antigos seguem funcionando)
- 8 áreas, em vez de 13 itens: Empresa (inclui Fuso Horário e Moeda), Horários, Agendamento online (Link, Regras e Pagamento online/sinal, em abas), Clientes e avaliações (Dados de Clientes e Pesquisa de Satisfação), Comunicação (Lembretes), Pacotes, Segurança, Aparência. Leia o que "Venda de Pacotes" faz e coloque-o onde fizer mais sentido; relate a decisão.
- Mantenha as seções antigas acessíveis pelas URLs/âncoras atuais (redirecione para a nova área e aba).
- Desktop: menu das configurações de 232px, lista plana de 8 itens com ícone e sem rótulos de grupo; selecionado = superfície elevada neutra com borda sutil e ícone no acento (não bloco colorido pesado). Conteúdo com largura máxima de 760px, centralizado.
- Mobile: tela de lista (8 linhas de 56px com chevron) e, ao tocar, a tela da área com botão voltar. Sem segundo menu lateral.
- Cabeçalho único por área: título, 1 linha de descrição. Sem título duplicado ("Configurações da empresa" + título da seção).

Padrão visual (crie componentes reutilizáveis, ex.: SettingsSection, SettingRow, SaveBar)
- SettingRow: rótulo e descrição curta à esquerda, controle à direita; empilha em mobile. Linhas separadas por divisor fino, sem uma caixa por campo.
- Valores liga/desliga viram switch (não caixa de seleção), com rótulo "Ativado/Desligado" em texto. Caixa de seleção só para escolher vários itens.
- Salvamento: um único SaveBar fixo na base da área, que só aparece quando há alteração ("Alterações não salvas" + Descartar + Salvar), com Salvar em acento sólido e accent-ink. Sem botões "Salvar" apagados dentro de cada cartão. Mensagem de sucesso/erro como toast. Aviso ao sair com alteração pendente.
- Campos de senha com mostrar/ocultar. PIN com inputMode numeric, maxLength 6, autocomplete desligado; "PIN configurado" como StatusDot + texto (nunca verde sobre verde).
- Estados vazios e de carregamento com skeleton.

Áreas específicas
- Horários: uma lista única de 7 linhas de 56px (switch + dia + início – fim + botão "Intervalos"); dia fechado mostra "Fechado" e esmaece os campos. "Aplicar para todos os dias ativos" como botão secundário no topo. Intervalo da grade (5/10/15/30/60) como segmented.
- Pagamento online: um resumo no topo (StatusDot + "Modo de testes (sandbox)" ou "Ao vivo"). Cartões de Mercado Pago e Asaas neutros, com um botão outline cada. O aviso "Aguardando configuração da plataforma" aparece UMA vez, no topo. Remova botões azuis/rosa sólidos e caixas verdes. Regras do sinal como linhas (porcentagem em segmented, prazo, texto exibido ao cliente), com pré-visualização do texto.
- Aparência: Modo (Claro/Escuro) e Idioma como segmented, seletor de paleta da F1. A seção de Notificações da F4 entra aqui.
- Link de agendamento: o endereço com "Copiar" e "QR Code" fica no topo do cartão, não solto no fim da página.

Aceite: 1366, 768 e 390px; nenhum botão "Salvar" apagado; todo liga/desliga é switch; o botão flutuante não cobre nada nas configurações; claro e escuro.
Commit: "feat(owner): configuracoes reorganizadas".

---

## ETAPA F3: Comanda clara (/owner/finance/orders/new)

Só interface: mantenha cálculos, validações, status e chamadas de API exatamente como estão.

Estrutura
- Cabeçalho: voltar para Comandas, título "Nova comanda" (sem "Completa"), código discreto (texto secundário, tabular-nums, sem rosa nem monoespaçada) e o status derivado como StatusDot + texto.
- Coluna principal em 3 passos numerados, cada um em um cartão neutro:
  1. Cliente: campo de busca com lista suspensa em popover (z-index correto, nunca sobreposta aos campos de trás). Cada resultado: nome, telefone, e "Débito R$ 65,00" como StatusDot + texto. Cliente escolhido vira um chip com "Trocar". "Venda avulsa" como segmented (Cliente | Venda avulsa) no topo do passo.
  2. Itens: lista de linhas (não tabela de 7 colunas). Cada linha de 64px: ícone do tipo, item, profissional, quantidade (stepper), valor unitário e subtotal; apagar no fim. A comissão (%) fica escondida atrás de "Comissão" (disclosure por linha ou um toggle "Mostrar comissões" no resumo). Adicionar: "+ Serviço", "+ Produto", "+ Gorjeta" como botões outline em uma linha.
  3. Observações: recolhido por padrão ("Adicionar observação"). Endereço/entrega também recolhido.
- Coluna lateral de resumo (sticky no desktop): Subtotal, Desconto (valor ou % inline), Total grande (tabular-nums, cor de texto principal, NÃO rosa), Pago, Falta pagar (StatusDot + texto quando houver saldo). "Comissões dos profissionais" fica numa linha secundária recolhida.
- Pagamento (no resumo): meios como chips (Pix, Dinheiro, Crédito, Débito etc., vindos dos meios existentes), campo de valor e UM botão "Registrar pagamento". "Pix Online / QR Code" aparece apenas quando o meio Pix está selecionado, como ação secundária. Elimine a sequência de 3 controles soltos.
- Fidelidade: uma linha ("Pontos: 120") e "Ver cartela" como link; sem cartão grande quando não há cliente.
- Barra de ações fixa na base (desktop e mobile): à esquerda o total, à direita "Cancelar" (texto) e "Finalizar comanda" (acento sólido). Quando o status escolhido for aberta/fiado, o rótulo vira "Salvar comanda aberta". O seletor de status vira segmented "Aberta (fiado) | Fechada (paga)" com uma frase de ajuda clara.
- Mobile (390px): uma coluna; o resumo vira uma barra inferior com total e "Ver resumo" (drawer); a barra de ações respeita safe-area.
- Cores: um acento; verde/vermelho só como ponto com texto; nada de vermelho sobre vermelho nem verde sobre verde. Textos >= 12px.
- O botão flutuante fica oculto nesta rota (constante criada acima).

Aceite: em 1366 e 390px é possível lançar uma venda em poucos toques; nada sobreposto; botão principal sempre visível; totais idênticos aos de antes para os mesmos dados.
Commit: "feat(owner): comanda simplificada".

---

## ETAPA F4: Som de notificação

Antes de editar: encontre onde hoje o som é tocado (busque por Audio, new Audio, .mp3, .wav, play( em notifications-bell.tsx, owner-shell.tsx, lib/ e public/). Relate como e quando toca, e qual arquivo usa.

1) Som novo, sintetizado (sem arquivo e sem licença), em lib/notification-sound.ts
- Web Audio: dois tons curtos e suaves, A5 (880 Hz) e logo depois E6 (1318,5 Hz), com 110ms de intervalo, ataque de 10ms e decaimento exponencial de ~350ms, ondas senoidais, pico de ganho 0,08–0,12 e filtro passa-baixa em ~4 kHz. Duração total <= 550ms. Sem bipe agudo nem som de alerta.
- Dois timbres: "novo agendamento / mensagem" (o acima) e "alerta" (um único tom mais grave, D5, 587 Hz, mais curto). Mapeie cada categoria do sino para um deles.
- Um único AudioContext reutilizado, criado e retomado (resume) na primeira interação do usuário (clique/tecla), por causa da política de autoplay dos navegadores. Antes disso, não tocar e não dar erro.

2) Quando tocar
- Só quando chegar uma notificação NOVA depois da carga inicial (compare com os ids já vistos); nunca ao abrir a página nem ao reler a mesma lista, nunca em polling sem novidade.
- Limite de 1 som a cada 5 segundos (agrupe várias novidades). Não toque se a notificação foi lida ou dispensada, nem se o usuário desligou o som. Se a aba estiver em segundo plano, toque no máximo uma vez.

3) Controles do usuário (Aparência, seção "Notificações")
- Switch "Som de notificações" (padrão ligado), controle de volume (slider de 0 a 100, padrão 60) e botão "Testar som". Guarde a preferência em localStorage (try/catch, valor padrão ligado), apenas para essas duas chaves.
- Texto de ajuda: "O som só toca depois que você interage com a página (regra do navegador)."

4) Aceite: sem arquivo de áudio novo; nenhum som ao carregar; som tocado uma vez por novidade; desligar e volume funcionam; "Testar som" toca mesmo logo após abrir a página (o clique é uma interação). Sem erros no console por autoplay.
Commit: "feat(owner): som de notificacao suave".

---

## Passo a passo para você (fora do agente)

1. Salve este arquivo em `D:\sistema-1\Fronted\docs\etapas-config-comanda-visual.md`.
2. No terminal, em `Fronted`: `git add docs/etapas-config-comanda-visual.md`, `git commit -m "docs: etapas config, comanda e som"`, `git status` (deve estar limpo).
3. Abra o chat do agente no Antigravity e cole o comando que o Claude passou.
4. Depois de cada etapa: `git log --oneline -3`, pare o servidor e rode `npm run dev` (não yarn), Ctrl+Shift+R.
5. Confira no navegador (F12 e o ícone de celular):
   - F1: fonte em dialogs e menus; trocar de paleta em Aparência nos modos claro e escuro; Landing igual.
   - F2: as 8 áreas, o botão Salvar só com alteração, Horários e Pagamento online mais simples, 390px.
   - F3: lançar uma venda de teste do início ao fim, em 1366 e 390px; conferir o total.
   - F4: ligar e desligar o som, volume, "Testar som".
6. Mande prints ao Claude (Configurações, Aparência com as paletas, Comanda em 1366 e 390px).
7. Se algo quebrar, `git revert <hash>` do commit da etapa.
