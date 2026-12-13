# Âncora — acompanhamento de rotina diária

Aplicativo estático, preparado para hospedagem no GitHub Pages. Rotinas, âncoras, áreas e histórico ficam no navegador e podem ser sincronizados entre dispositivos com Supabase Auth e uma tabela JSONB protegida por RLS. Os dados locais são compactados automaticamente para reduzir o uso do armazenamento do navegador.

O menu lateral reúne as visões diárias, semanais e mensais, além de Resumo, Processos, Âncoras, Rotinas, Tarefas e Ações. A visão diária mostra blocos editáveis de Tema do dia, Casa, Lazer, Estudos, Movimento e Extras, além das rotinas da data. As âncoras pré-cadastradas foram transcritas dos exemplos fornecidos e podem ter nome, ícone, área, descrição, dias da semana e período editados. Áreas também podem ser criadas, renomeadas, coloridas, reordenadas e excluídas quando vazias. Todos esses cadastros usam a mesma sincronização das rotinas.

Além das áreas das âncoras, a seção **Grupos nas visões diárias** permite definir uma única vez se rotinas, tarefas vencidas, ações vencidas, acontecimentos vencidos, tarefas semanais ou quinzenais, blocos, consultas, ações e cada tipo de acontecimento aparecem na **Visão principal** ou **Visão secundária**. A escolha vale para todos os cartões daquele grupo. O cartão **Tarefas vencidas** reúne as ocorrências ainda abertas do mesmo dia da semana em semanas anteriores; cada tarefa mostra quantas pendências acumulou e, ao expandir, as datas para abrir o registro correspondente. O cartão **Ações vencidas** lista as ações não concluídas cuja data de vencimento já passou, com a data e a área de cada uma. O cartão **Acontecimentos vencidos** lista as ocorrências pendentes com data anterior a hoje nas últimas doze semanas; cada data abre a tela de ação para concluir a pendência. Acontecimentos podem ser marcados como **pendentes** ou **concluídos** por data; os definidos como **Consultivos** não recebem marcação e apenas aparecem no dia, conforme a recorrência. Ao clicar em um acontecimento, abre-se a tela de ação com as informações do lembrete, a opção de concluir a ocorrência daquela data e o botão para editar o cadastro. A aba **Revisão de pendências** reúne as ocorrências passadas com filtros por tipo, frequência, situação e período, resumo de pendentes e concluídos, e ações para concluir, reabrir ou abrir cada ocorrência. A aba **Lista** mostra frequência, agendamento, próxima ocorrência, vencida desde, situação e criação, e pode ser ordenada clicando nos cabeçalhos das colunas. A tabela tem rolagem vertical própria, com cabeçalho fixo, e limita a altura à tela. Os cartões do calendário são compactos, com uma linha por acontecimento, para caber cerca de cinco itens por dia. Os filtros de opção — tipo, agendamento, frequência, grupo e situação — aceitam mais de uma escolha, e a situação também está disponível no calendário e na lista. Aniversários podem definir quantos dias antes devem começar a aparecer nas visões; nesse intervalo, aparecem até a data do aniversário. Acontecimentos **Consultivos** seguem a mesma ideia das consultas de tarefas: não entram na revisão nem em vencidos e só aparecem nas datas de hoje em diante.

No computador, o botão no cabeçalho recolhe ou expande o menu lateral e lembra a escolha neste navegador. Na Visão diária, as áreas ficam à esquerda e as rotinas ocupam uma coluna inteira à direita; no celular, os blocos ficam em sequência. Quando o dia é concluído pelos botões **Concluir rotinas** ou **Concluir tarefas e blocos**, um ✓ aparece ao lado do título dos cartões correspondentes.

## Mapa das seções

As seções se organizam por função, mesmo que o menu lateral continue sendo uma lista única:

- **Visualizar/acompanhar:** Cronograma, Visão diária, Visão secundária, Semanal, Mensal e Resumo.
- **Planejar:** Ações, Estudos, Lazer, Projetos, Âncoras e Acontecimentos.
- **Processos base:** Processos, Rotinas e Tarefas.
- **Configuração:** preferências de visão, categorias e menu.

A Configuração tem três abas: **Visões**, **Categorias** e **Menu**. Em Visões, uma única matriz define o que aparece no Cronograma, na Principal, na Secundária, na Semanal · Dias, na Semanal · Semana, na Mensal · Semanas e na Mensal · Mês. As colunas **Semanal · Dias** e **Semanal · Semana** controlam, respectivamente, a grade semanal e os cartões da aba Semana. As colunas **Mensal · Semanas** e **Mensal · Mês** controlam, respectivamente, a grade de âncoras/atividades de projetos e os cartões do mês. Categorias reúne áreas do app, tipos de âncora e tipos de lazer. Menu permite ajustar ícones, ordem e visibilidade das seções; a Configuração permanece sempre visível no fim do menu. As alterações são aplicadas ao clicar em **Salvar alterações**.

## Configurar sincronização

1. O app já aponta para o mesmo projeto Supabase usado por Cardápio, Despensa e Vestuário, com a chave pública do navegador. A tabela do aplicativo Âncora é separada das tabelas desses aplicativos.
2. Se a tabela ainda não existir, execute [`supabase.sql`](supabase.sql) no SQL Editor do projeto para criar a tabela e suas regras de acesso.
3. Use o mesmo login dos outros aplicativos ou crie uma conta pelo painel de sincronização. Para publicar no GitHub Pages, cadastre o endereço publicado nas URLs permitidas de autenticação do Supabase.
4. Publique estes arquivos como site estático no GitHub Pages.

Até a tabela estar criada ou quando a conexão falhar, o app continua guardando alterações neste navegador. O painel mostra as alterações pendentes e a última sincronização confirmada.

## Histórico e CSV

O app grava automaticamente um registro de cada rotina e de cada passo por data, inclusive itens que ficaram pendentes. “Concluir meu dia” finaliza o registro daquele dia, marcando itens ainda abertos como não realizados. A seção Histórico permite rever cada data e baixar o histórico completo em CSV, em UTF-8.

Cada rotina e passo pode ter uma descrição opcional. Ao abrir uma data do histórico, use “Remover deste dia” diretamente no cartão da rotina; a programação dos demais dias continua igual. A remoção também é sincronizada entre dispositivos e os registros removidos deixam de aparecer no CSV.

Cada rotina também pode ter um horário agendado opcional. Em “Meu dia”, as rotinas com horário aparecem em ordem cronológica, seguidas pelas rotinas sem horário. O horário é incluído no histórico exportado em CSV.

## Visão diária e resumo

Na Visão diária, o seletor Blocos/Cronograma alterna entre os cartões existentes e uma linha do tempo com as rotinas e tarefas que têm horário sugerido. A duração de cada bloco pode ser ajustada na edição da rotina ou tarefa; quando não informada, vale 45 minutos. Âncoras e itens sem horário ficam disponíveis acima da linha do tempo. A escolha do formato é lembrada neste navegador.

As anotações pertencem à data aberta na Visão diária, são salvas automaticamente e seguem a mesma sincronização em nuvem dos demais dados. Também entram na exportação CSV do histórico de rotinas, inclusive quando a data tem apenas anotação. A Visão semanal e a Visão mensal têm cadernos próprios: as anotações ficam vinculadas à semana (segunda-feira inicial) e ao mês selecionado, respectivamente, e também são sincronizadas. Ao lado delas, os campos **Registro da semana** e **Registro do mês** guardam o que aconteceu no período. A aba **Recordações**, dentro de **Resumo**, reúne esses registros por ano; cada mês mostra o registro do mês e pode ser expandido para revelar os registros de cada semana. Na seção **Processos**, é possível criar tipos de processos com nome, ícone, categoria (**Registro**, **Revisão**, **Planejamento**, **Alinhamento**, **Entrada | Captura** ou **Entrada | Processamento**), frequência e vínculo com uma tarefa ou com um passo específico de uma rotina; cada tipo aparece em um cartão com as últimas ocorrências do item vinculado, indicando o que foi realizado e se o registro está em dia, pendente hoje ou atrasado. A lista pode ser filtrada por categoria e alternada entre **cartões** e **tabela**; a tabela resume as informações de cada tipo sem listar as ocorrências e pode ser ordenada clicando no título da coluna. A aba **Tópicos** agrupa os cadastros de mesmo nome em um único cartão e lista, para cada um, o processo em que aparece, a frequência e a tarefa ou passo relacionado. A lista pode ser filtrada por uma busca textual por tópico, processo, frequência ou vínculo. A aba **Rotinas e Tarefas** reúne cada tarefa ou passo de rotina usado nos tópicos, mostrando os tópicos e processos correspondentes, além do status e das ocorrências do próprio item. A visualização pode ser alternada entre **cartões** e **tabela**, e a tabela pode ser ordenada pelas colunas. Clique no nome do item para abrir sua edição. Tarefas do tipo **Consulta** também podem ser vinculadas aos processos; suas ocorrências são sempre consideradas realizadas, mesmo sem histórico. O passo é acompanhado separadamente: ele pode estar concluído mesmo que a rotina inteira não esteja. Ocorrências de dias ainda não fechados aparecem como **Atrasado**; depois do fechamento do dia, as que não foram feitas passam a **Não realizado**.

A aba **Registro medidas**, dentro de **Resumo**, reúne o histórico de peso e de circunferências corporais em cards, gráficos e uma lista editável por ano. O conteúdo é dividido em três abas internas: **Gráficos**, **Peso e notas** e **Histórico**. É possível cadastrar, editar e excluir registros com data, peso, medidas, percentual de gordura e observação; o IMC é calculado com a altura de 1,76 m e o CSV próprio da aba exporta todos os campos. Os registros novos entram no mesmo estado sincronizado dos demais dados. O legado da planilha é carregado **uma única vez**: quando a aba está vazia, o botão **Importar histórico** tenta ler automaticamente o JSON privado `tools/legado-medidas.json` (disponível ao rodar o projeto localmente) e, se ele não estiver acessível, abre o seletor de arquivo. Também é possível usar `?importar-medidas=1` para exibir o painel de importação. Esse arquivo não é publicado com o site e a importação não fica disponível como funcionalidade recorrente. Peso gordo e magro não são gravados: são calculados quando há peso e percentual de gordura. Linhas da planilha que eram apenas médias ou cópias de linhas anteriores não entram no histórico.

O **Registro medidas** também inclui o painel **Notas das medidas**, com a hierarquia **ano → mês → semana → dia**, formada exclusivamente pelas observações salvas junto de cada medida. O peso da medida aparece ao lado da nota quando registrado.

Para proteger todas as medidas, antigas e recentes, o app mantém **duas cópias de segurança**: uma local em cada aparelho e outra separada na nuvem. Elas são mescladas e restauradas automaticamente, então um estado vazio ou uma versão antiga não apaga mais o histórico.

A aba **Registro esmaltes** mostra o calendário mensal com o histórico importado e permite cadastrar, editar e excluir novos esmaltes por período de uso (início e fim), parte (mãos ou pés), nome e cor. O fim pode ficar vazio enquanto o esmalte estiver em uso; o período aparece em todos os dias do calendário. Os registros novos são salvos no mesmo estado sincronizado dos demais dados; os registros antigos da planilha continuam somente leitura. O botão **Novo esmalte** usa a data de hoje e, ao salvar, abre o mês correspondente.

O Resumo mostra, por mês e por semana, quantos dias têm rotinas ou tarefas pendentes. As semanas podem ser expandidas para abrir diretamente a data correspondente. Datas passadas incompletas aparecem em vermelho nas visões diária, semanal e no histórico. O acompanhamento começa na primeira data com registros existentes; dias anteriores não são contados como pendentes.

Uma tarefa pode ter o tipo **Consulta** no cadastro. Ela aparece normalmente nos dias agendados e seus passos podem ser lidos ao abri-la, sem caixas de conclusão. Quando a data passa, deixa de aparecer nas visões do dia, da semana e no histórico visível, e não entra nas contagens de pendências. Os registros continuam preservados na sincronização e na exportação CSV caso o tipo seja alterado depois.

No cadastro de tarefas, o tipo **Bloco** mantém frequência, agendamento, passos e conclusão das tarefas comuns. Os blocos aparecem em cartões próprios na visão secundária e em Tarefas do dia, além de uma linha separada na visão semanal de tarefas. Sua conclusão entra no histórico, no resumo e na exportação CSV.

Na aba **Minhas tarefas**, a lista pode ser alternada entre **cartões** e **tabela**. A tabela mostra tarefa, frequência, tipo, área, dias, passos e início, e pode ser ordenada clicando no título da coluna. Tarefas e blocos podem receber uma **Área**, escolhida entre as mesmas áreas cadastradas em Ações; a lista também pode ser filtrada por área.

Ao abrir um bloco, o resultado pode ser **Realizado**, **Realizado parcialmente** ou **Não realizado**. Qualquer uma dessas respostas registra o bloco para o dia; sem resposta, ele continua pendente. Os passos podem ser marcados separadamente, mas não escolhem o resultado automaticamente. O resultado é sincronizado e exportado com o histórico.

Tarefas e blocos podem ser **adiados** pelo diálogo da tarefa ou pela Revisão de pendências. A ocorrência de origem recebe o selo “Adiada para” e a de destino o selo “Adiada de”, com o histórico de cada adiamento visível no diálogo e na Revisão. O mesmo diálogo permite desfazer o adiamento (“Cancelar adiamento” ou “Voltar à data original”). O histórico de adiamentos também entra na exportação CSV de tarefas. Depois de **Concluir tarefas e blocos**, o dia fica travado: adiar, cancelar adiamento, remover do dia e as ações da Revisão (Concluir, Não realizada, Cancelar e Reabrir) ficam indisponíveis, assim como adiar para uma data já concluída. As ocorrências adiadas continuam no dia de origem como “Adiada”, sem virar “Não realizada”. Na Revisão de pendências, os filtros de **Frequência** e **Situação** aceitam mais de uma escolha; o **Período** continua sendo uma seleção única. A tela de foco da tarefa também lista as últimas 12 ocorrências anteriores e as próximas 12 que já foram abertas/registradas, com a situação de cada data e o destino/origem dos adiamentos. Quando a tarefa tem passos, esse histórico aparece abaixo dos passos.

Âncoras, tarefas e rotinas têm um campo opcional de **Notas**, com até 20.000 caracteres. Ele aparece apenas ao editar um cadastro já existente. As notas ficam no registro do item e seguem a sincronização em nuvem; não aparecem nas listas nem na visualização do dia.

Âncoras também podem ter horário sugerido e duração opcional (45 minutos por padrão). Âncoras com horário aparecem na posição correspondente no cronograma diário; as sem horário permanecem na lista acima dele. Esses campos seguem a sincronização em nuvem.

Todas as semanas do app vão de **segunda a domingo**. A **Semana 1** é a primeira semana com pelo menos quatro dias no mês. Quando uma semana atravessa dois meses, ela pertence ao **mês da quinta-feira**: 30/11/2026 a 06/12/2026 é **Semana 1 de dezembro**, e 26/10/2026 a 01/11/2026 é **Semana 5 de outubro**. A mesma regra vale para o selo da visão semanal, âncoras, rotinas, tarefas, ações, estudos, lazer, acontecimentos e registros semanais.

A **Visão semanal** distribui as âncoras pelos dias. O cabeçalho indica a semana do mês (Semana 1, 2 etc.), usando a mesma regra de semanas do restante do app. A aba **Semana** mostra o mesmo período em cartões por grupo: ações, estudos, lazer, tarefas com frequência mensal ou maior e cada tipo de acontecimento, com a data de cada item. Âncoras, rotinas, consultas, tarefas semanais, quinzenais e blocos ficam de fora dessa aba. Nas grades de tarefas, uma ocorrência adiada mostra **→ data de destino** no dia de origem e **← data de origem** no dia que recebeu a tarefa.

A **Visão mensal** organiza as âncoras com semanas específicas nas colunas Semana 1 a Semana 5 e repete as âncoras por dia da semana ou por mês em cada semana em que ocorrem, com as áreas nas linhas. As semanas seguem a mesma regra do cadastro de âncoras: de segunda a domingo, com a Semana 1 sendo a primeira que tem pelo menos quatro dias no mês escolhido. Os cabeçalhos usam a paleta azul enviada como referência. A aba **Semanas** também pode mostrar, em linhas próprias, tarefas mensais, ações, estudos, lazer, acontecimentos e hábitos, conforme a configuração. A aba **Mês** mostra o mesmo período em cartões por grupo: ações, estudos, lazer, tarefas com frequência mensal ou maior e cada tipo de acontecimento, com a data de cada item. Âncoras, rotinas, consultas, tarefas semanais, quinzenais e blocos ficam de fora dos cartões do mês.

## Lazer

A seção **Lazer** organiza filmes, séries, livros, jogos e outros itens diretamente pelo tipo. Cada item tem um tipo — como Filme, Série ou Livro — e os itens sem tipo ficam no grupo **Sem tipo**. Os tipos são configuráveis na aba **Categorias** da Configuração: é possível criar, renomear, recolorir, reordenar e excluir tipos, marcar quais usam temporadas e definir o que se faz naquele tipo (assistir, ler, jogar, ouvir, criar, viver ou fazer).

Cada item tem um **status** com rótulos adequados ao tipo: **Quero assistir/ler/jogar**, **Assistindo/Lendo/Jogando**, **Pausado**, **Assistido/Lido/Zerado** e **Abandonado**. O status pode ser trocado direto no cartão ou na tela de detalhe. O status da série é calculado pelas temporadas. Ao marcar como concluído, o app registra a **data de realização**; a tela de detalhe e o formulário permitem editar as datas de **início** e **conclusão**, inclusive retroativamente.

Use o botão **＋ Novo item** no topo da seção para adicionar um item. Na aba **Backlog**, o botão passa a ser **＋ Item no backlog**. Itens no backlog também podem receber status e ser concluídos sem sair do backlog.

O **Backlog** é uma visão separada do calendário. Itens no backlog não aparecem nas visões anual, mensal, semanal, na lista nem no planejador diário; eles ficam reunidos por tipo na aba **Backlog**, com o botão **Agendar** para levá-los ao mês selecionado.

Tipos marcados como “usar temporadas” mostram automaticamente o campo de temporadas. Ao criar uma série, informe quantas temporadas existem: cada temporada é criada como um item independente no backlog e pode ser agendada, concluída e editada separadamente. O campo de temporadas também permite acrescentar temporadas depois, sem excluir as existentes. A série funciona como um agrupamento e mostra o progresso de temporadas concluídas.

Cada temporada pode ter um total de episódios. O botão **＋ Ep** registra um episódio assistido com o dia, o número e uma observação; a tela da temporada mostra o histórico agrupado por dia e o progresso (por exemplo, **4/10 episódios**). Ao registrar todos os episódios de uma temporada com total definido, ela é concluída automaticamente, com a opção de desfazer. A aba **Calendário** mostra os episódios assistidos em cada dia e os itens agendados para datas específicas; itens de mês ou semana aparecem em **Sem data específica**.

A aba **Lista** reúne os itens em uma tabela com tipo, status, agendamento, início, conclusão, episódios e ações, com busca, filtros por status/tipo e ordenação pelas colunas. Nas visões anual, mensal e semanal, os meses do quadro anual são clicáveis, os itens podem ser arrastados para outra data, semana ou mês — inclusive por toque — e o botão **Ocultar concluídas** filtra os itens concluídos em todas as visões, inclusive Lista e Backlog.

## Ações

A seção **Ações** oferece um quadro com os meses do ano lado a lado e um calendário mensal. Cada ação pode ser agendada para um mês inteiro, para uma semana específica do mês ou para uma data, com nome, ícone, cor, área, descrição e notas opcionais. As **Áreas** são compartilhadas por ações, tarefas e projetos e ficam na aba **Categorias** da Configuração, onde podem ser criadas, editadas, excluídas e reordenadas com as setas; a ordem vale para os filtros e cadastros de todo o app. Os tipos de âncora continuam sendo um cadastro estrutural separado, na seção **Tipos de âncora** da mesma aba. A data de criação é registrada automaticamente. As ações do mês aparecem nos dias correspondentes na Visão secundária; as ações com data aparecem apenas na data escolhida. No cronograma diário, assim como no cartão de Ações do dia, só entram ações com data específica; ações de mês ou semana continuam nas visões de planejamento. É possível concluir ou reabrir uma ação nas visões e na edição. Ações não entram na contagem de dias incompletos, mesmo quando não são concluídas. Os cadastros e a conclusão são salvos junto com os demais dados e sincronizados entre dispositivos conectados à mesma conta.

Uma ação comum também pode ficar em **Algum dia**. Nesse estado ela sai do calendário, do cronograma e das contagens de vencimento, e passa a ser listada por área na aba **Algum dia**, com um seletor de mês e o botão **Agendar** para levá-la ao calendário. Ao clicar em uma ação, abre-se uma tela de detalhe com descrição, notas, área, agendamento, vencimento, subações, histórico e as ações de concluir, agendar e editar.

Os seletores de cor oferecem como atalhos as 11 cores da paleta enviada, além do seletor nativo para escolher qualquer outra cor. A paleta aparece nos cadastros de rotinas, tarefas, ações, áreas, tipos de âncora e tipos de lazer.

A aba **Lista** de Ações reúne todos os meses e permite combinar busca, estado, área, tipo de agendamento, mês, semana e intervalos de criação, conclusão e vencimento. A ordenação pode usar nome, área, estado, mês, semana ou essas datas. O vencimento pode ser informado no cadastro; se ficar vazio, usa a data agendada ou o último dia do mês ou da semana agendada. A data de conclusão é registrada ao concluir a ação e removida quando ela é reaberta.

## Testes e publicação

Os testes têm duas camadas. Os unitários usam `node:test` e cobrem as regras de semana/mês, as primitivas e o motor de progresso, hábitos, recorrência, estado inicial/migrações, domínio, componentes e telas de tarefas, domínio e componentes de acontecimentos, a seção Estudos e a leitura/gravação segura do armazenamento. Os testes de fumaça usam Playwright e cobrem a matriz de visões, a tela de foco das tarefas, a renderização dos grupos mensais/semanais, a migração de dados, as regras de progresso, a recuperação de dados locais, o debounce das anotações, o registro de medidas (cadastro, mesclagem, edição, exclusão, notas das medidas e importação única do legado) e o cadastro de esmaltes.

```bash
npm install
npx playwright install chromium
npm test
```

Para rodar somente uma camada:

```bash
npm run test:unit
npm run test:e2e
```

O workflow `.github/workflows/deploy-pages.yml` executa esses testes antes de publicar. Se algum falhar, o GitHub Pages não é atualizado.

Os módulos base ficam em `js/ancora-core.js` (datas, semanas e utilidades), `js/ancora-storage.js` (compressão, cópia de segurança e leitura tolerante a falhas), `js/ancora-state.js` (estado inicial, normalização e migrações), `js/ancora-occurrences.js` (recorrência, conclusão por data, atrasos e revisão), `js/render/occurrences.js` (foco, revisão, cartões, lista e calendário), `js/render/occurrences-screen.js` (tela principal) e `js/ancora-occurrences-actions.js` (conclusão, movimentação e diálogo), `js/ancora-tasks.js` (agendamento, snapshots, ocorrências e adiamentos), `js/render/tasks.js` (componentes de tarefas), `js/render/tasks-views.js` (telas semanal, mensal, anual e calendário), `js/render/tasks-screens.js` (revisão e foco) e `js/render/tasks-manage.js` (dia, histórico e lista/tabela), `js/ancora-progress.js` (primitivas puras de progresso), `js/ancora-progress-engine.js` (motor stateful de progresso), `js/ancora-habits.js` (metas, quantidade e consistência 3m), `js/ancora-recurrence.js` (datas de recorrência) e `js/ancora-studies.js` (seção Estudos). O `app.js` continua concentrando estado, telas e eventos; novas extrações devem seguir esses mesmos limites e ser cobertas pelos testes antes de mover código.

O armazenamento local mantém uma cópia de segurança (`ritmo-routine-tracker-v1-backup`). Se o estado principal não puder ser lido, o app tenta a cópia, preserva o conteúdo original em `ritmo-routine-tracker-v1-corrupt` e mostra um aviso na tela. Quando o compactador não carrega, o app entra em modo somente leitura para não sobrescrever o histórico salvo.

A versão exibida e a versão do schema ficam centralizadas em `app.js`, nas constantes `APP_VERSION` e `CURRENT_VERSION`. Ao preparar uma publicação, atualize também os parâmetros `?v=` de `styles.css`, `app.js` e dos arquivos em `js/` no `index.html` para renovar o cache do navegador.
