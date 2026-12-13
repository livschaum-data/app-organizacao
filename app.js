(() => {
  'use strict';
  if (!window.AncoraCore || !window.AncoraStorage || !window.AncoraProgress || !window.AncoraProgressEngine || !window.AncoraHabits || !window.AncoraHabitsUI || !window.AncoraProjects || !window.AncoraRecurrence || !window.AncoraEsmaltes || !window.AncoraMedidas || !window.AncoraSummaryRender || !window.AncoraRecordsEvents || !window.AncoraRegistries || !window.AncoraRegistriesEvents || !window.AncoraSettings || !window.AncoraAnchors || !window.AncoraConfigEvents || !window.AncoraMerge || !window.AncoraSync || !window.AncoraSyncEvents || !window.AncoraLeisure || !window.AncoraLeisureRender || !window.AncoraLeisureScreen || !window.AncoraLeisureActions || !window.AncoraLeisureEvents || !window.AncoraActions || !window.AncoraActionsRender || !window.AncoraActionsScreen || !window.AncoraActionsActions || !window.AncoraActionsEditor || !window.AncoraState || !window.AncoraOccurrences || !window.AncoraOccurrencesRender || !window.AncoraOccurrencesScreen || !window.AncoraOccurrencesActions || !window.AncoraTasks || !window.AncoraTasksRender || !window.AncoraTasksViews || !window.AncoraTasksScreens || !window.AncoraTasksManage || !window.AncoraStudies) throw new Error('Os módulos base do Âncora não carregaram.');
  const {
    uid, isoToday, isoDateKey, stamp, safeDate, fmtDate, escapeHTML,
    monthWeekPeriod, monthWeekNumber, monthWeekMatches, monthWeekRange,
    monthWeekLabel, monthWeekHasFourDays, monthlyWeeksFor, weekDates, dateKeyOffset,
  } = window.AncoraCore;
  const {
    PROGRESS_ORIGIN_META, projectValue, progressAverage, progressLabel, progressResult,
    projectStatusClass, statusIsFinal, progressMonthKeyValue, shiftProgressMonth,
    recurringWeightedValues, recurringTaskProgress, recurringMonthValues,
  } = window.AncoraProgress;
  const storageApi = window.AncoraStorage;
  // Chave antiga mantida para preservar os dados já salvos neste navegador.
  const STORAGE_KEY = 'ritmo-routine-tracker-v1';
  const LAST_SYNC_KEY = `${STORAGE_KEY}-last-sync`;
  const PENDING_KEY = `${STORAGE_KEY}-pending-sync`;
  const BACKUP_KEY = `${STORAGE_KEY}-backup`;
  const CORRUPT_KEY = `${STORAGE_KEY}-corrupt`;
  const MEASUREMENTS_BACKUP_KEY = `${STORAGE_KEY}-measurements-backup`;
  const APP_VERSION = 'v404';
  const CURRENT_VERSION = 23;
  let storageReadOnly = false;
  let storageNotice = '';
  function readStoredState() {
    const primary = storageApi.readState(localStorage, STORAGE_KEY, window.pako);
    if (primary.status === 'ok' && storageApi.stateLooksValid(primary.data)) return primary;
    if (primary.status === 'empty') return primary;
    const backup = storageApi.readState(localStorage, BACKUP_KEY, window.pako);
    if (backup.status === 'ok' && storageApi.stateLooksValid(backup.data)) {
      return { ...backup, status: 'recovered', error: primary.error, code: primary.code, raw: primary.raw };
    }
    return primary;
  }
  function writeStoredState(data, options = {}) {
    if (storageReadOnly) throw storageApi.storageError('READ_ONLY', 'Armazenamento em modo somente leitura');
    return storageApi.writeState(localStorage, STORAGE_KEY, data, window.pako, { backupKey: options.skipBackup ? null : BACKUP_KEY, allowPlain: true });
  }
  let measurementsBackupCache = '';
  function writeMeasurementsBackup(){
    try{
      const payload={measurements:state.measurements||[],measurementsImportedAt:state.measurementsImportedAt||''};
      const json=JSON.stringify(payload);
      if(json===measurementsBackupCache)return;
      localStorage.setItem(MEASUREMENTS_BACKUP_KEY,json);
      measurementsBackupCache=json;
    }catch(error){console.warn('Não foi possível guardar a cópia local das medidas.',error);}
  }
  function restoreLocalMeasurementBackup(){
    try{
      const raw=localStorage.getItem(MEASUREMENTS_BACKUP_KEY);
      if(raw){
        const backup=JSON.parse(raw);
        if(Array.isArray(backup?.measurements)&&mergeMeasurementBackup(backup)){
          writeStoredState(state);
          try{localStorage.setItem(PENDING_KEY,'local');}catch{}
        }
      }
    }catch(error){console.warn('Não foi possível restaurar a cópia local das medidas.',error);}
    writeMeasurementsBackup();
  }
  const SIDEBAR_KEY = 'ancora-sidebar-collapsed-v1';
  const SEED_TIMESTAMP = '2025-01-01T00:00:00.000Z';
  const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const DAILY_VIEW_GROUPS=[['routines','Rotinas','primary',true,true],['overdue','Tarefas vencidas','primary',false,false],['actions-overdue','Ações vencidas','primary',false,false],['occurrences-overdue','Acontecimentos vencidos','primary',false,false],['tasks-weekly','Tarefas semanais','secondary',true,true],['tasks-biweekly','Tarefas quinzenais','secondary',true,true],['tasks-monthly','Tarefas mensais','secondary',true,true,true],['blocks','Blocos','secondary',true,true],['consultations','Consultas','secondary',true,true],['actions','Ações','secondary',true,true,true],['studies','Estudos','secondary',true,true,true],['leisure','Lazer','secondary',true,true,true],['habits','Hábitos','secondary',true,false,true],['occurrence-reminder','Lembretes','secondary',true,true,true],['occurrence-event','Eventos','secondary',true,true,true],['occurrence-holiday','Feriados','secondary',true,true,true],['occurrence-birthday','Aniversários','secondary',true,true,true],['occurrence-cycle','Ciclos','secondary',true,true,true],['project-occurrences','Atividades de projetos','primary',true,true,true]];
  const VIEW_GROUP_SECTIONS=[
    {label:'Rotinas',keys:['routines']},
    {label:'Tarefas',keys:['tasks-weekly','tasks-biweekly','tasks-monthly','blocks','consultations','overdue']},
    {label:'Âncoras',anchors:true},
    {label:'Acontecimentos',keys:['occurrence-reminder','occurrence-event','occurrence-holiday','occurrence-birthday','occurrence-cycle','occurrences-overdue']},
    {label:'Ações',keys:['actions','actions-overdue']},
    {label:'Estudos',keys:['studies']},
    {label:'Lazer',keys:['leisure']},
    {label:'Projetos',keys:['project-occurrences','habits']}
  ];
  const MONTHLY_TASK_FREQUENCIES=['monthly','bimonthly','quarterly','semiannual','annual'];
  const TASK_FREQUENCY_LABELS={daily:'Diário',weekly:'Semanal',biweekly:'Quinzenal',monthly:'Mensal',bimonthly:'Bimestral',quarterly:'Trimestral',semiannual:'Semestral',annual:'Anual'};
  const RECORD_FREQUENCY_LABELS={daily:'Diária',weekly:'Semanal',biweekly:'Quinzenal',monthly:'Mensal',bimonthly:'Bimestral',quarterly:'Trimestral',semiannual:'Semestral',annual:'Anual'};
  const RECORD_CATEGORY_LABELS={record:'Registro',review:'Revisão',planning:'Planejamento',alignment:'Alinhamento',capture:'Entrada | Captura',processing:'Entrada | Processamento'};
  const RECORD_CATEGORY_COLORS={record:'#8fb2aa',review:'#9fbcd9',planning:'#e3cf7f',alignment:'#7484a8',capture:'#d98ba8',processing:'#c77fa6'};
  const TASK_FREQUENCY_PLURAL={daily:'Diários',weekly:'Semanais',biweekly:'Quinzenais',monthly:'Mensais',bimonthly:'Bimestrais',quarterly:'Trimestrais',semiannual:'Semestrais',annual:'Anuais'};
  const TASK_FREQUENCY_MONTHS={monthly:1,bimonthly:2,quarterly:3,semiannual:6,annual:12};
  const MONTH_WEEK_OPTIONS=[1,2,3,4,5,6];
  const SEED = [
    ['💗✨','Preparo para o dia','#d98ba8',['Hidratar estrias','Vestir roupa dia','Tomar café da manhã','Comida pets','Tour pets manhã (recolher cacas, ver nível água)','Ajustar janelas','Lavar o rosto','Skincare manhã','Escovar os dentes','Make do dia','Captura e registros digitais (entradas, hábitos, vestuário, Elisa, sono)']],
    ['💼✨','Preparo para o trabalho focado','#7484a8',['Limpar mesa e notebooks','Limpar caixa de entrada de e-mails','Escrever tarefas do dia','Ligar música de fundo','Ligar contador','Bloquear notificações e distrações']],
    ['🌞🧹','Geral da manhã','#dba866',['Organizar cama','Atividades lavanderia','Colocar coisas salas e quarto no lugar']],
    ['🍝','Almoço','#d58663',['Snacks pets','Almoçar','Tomar vitaminas','Escovar dentes']],
    ['🍏🧹','Geral da tarde','#88a67a',['Comer lanche','Reabastecer itens Elisa','Alocar entradas','Suplementos pets']],
    ['📉','Fim do expediente','#7a8391',['Escrever minhas tarefas','Desligar note trabalho','Descansar sem telas']],
    ['🌇🧹','Geral do entardecer','#df9a72',['Molhar plantas de fora','Ajustar janelas','Comidas pets noite','Recolher roupas varal']],
    ['🫧🌷','Momento do auto-cuidado','#b189aa',['Beber água','Alongar','Tomar banho','Escovar os dentes','Passar fio dental','Escovar e prender cabelo','Hidratar corpo']],
    ['🌚🧹','Geral da noite','#647388',['Colocar coisas fundos no lugar','Organizar cozinha','Limpar bancadas cozinha','Trocar lixos','Tour pets noite (recolher cacas, ver nível água)']],
    ['💤🛏️','Sono tranquilo','#7589a1',['Escovar dentes','Colocar pijama','Revisar portas e coisas ligadas','Skincare noite','Colocar água e chá na cabeceira','Captura e registros digitais (entradas, hábitos, vestuário, Elisa, sono)','Hidratar pés','Beber chá','Prece','Leitura']]
  ];
  const AREA_SEED = [
    ['casa','Casa','#f3e4d6'],['lazer','Lazer','#f4e1e9'],['estudos','Estudos','#e8e7f3'],
    ['movimento','Movimento','#e3eddf'],['extras','Extras','#ede6df'],
    ['tema-do-dia','Tema do dia','#e9e1ec']
  ];
  const AREA_ICONS = {'area-tema-do-dia':'♡','area-casa':'⌂','area-lazer':'♡','area-estudos':'✎','area-movimento':'✳','area-extras':'✦'};
  const LEISURE_TYPE_SEED = [
    ['film','Filme','🎬','#f7dfe6',false,'watch'],
    ['series','Série','📺','#e9e2f6',true,'watch'],
    ['book','Livro','📚','#e5efe4',false,'read'],
    ['painting','Pintura','🎨','#f7e8d8',false,'craft'],
    ['craft','Artesanato','🧵','#f3e6ef',false,'craft'],
    ['game','Jogo','🎮','#e2ecf6',false,'play'],
    ['podcast','Podcast','🎧','#e8e7f3',false,'listen'],
    ['music','Música','🎵','#f0e6f6',false,'listen'],
    ['course','Curso','🎓','#e6f0ee',false,'other'],
    ['trip','Viagem','🧭','#f5efd9',false,'experience'],
    ['other','Outro','✦','#eceae4',false,'other']
  ];
  const LEISURE_KINDS = ['watch','read','play','listen','craft','experience','other'];
  const LEISURE_KIND_BY_ID = Object.fromEntries(LEISURE_TYPE_SEED.map(([id,,,,,kind])=>[id,kind]));
  const LEISURE_KIND_LABELS = {watch:'Assistir',read:'Ler',play:'Jogar',listen:'Ouvir',craft:'Criar',experience:'Viver',other:'Fazer'};
  const LEISURE_STATUSES = ['wishlist','in-progress','paused','done','dropped'];
  const LEISURE_STATUS_LABELS = {
    watch:{wishlist:'Quero assistir','in-progress':'Assistindo',paused:'Pausado',done:'Assistido',dropped:'Abandonado'},
    read:{wishlist:'Quero ler','in-progress':'Lendo',paused:'Pausado',done:'Lido',dropped:'Abandonado'},
    play:{wishlist:'Quero jogar','in-progress':'Jogando',paused:'Pausado',done:'Zerado',dropped:'Abandonado'},
    listen:{wishlist:'Quero ouvir','in-progress':'Ouvindo',paused:'Pausado',done:'Ouvido',dropped:'Abandonado'},
    craft:{wishlist:'Quero fazer','in-progress':'Fazendo',paused:'Pausado',done:'Concluído',dropped:'Abandonado'},
    experience:{wishlist:'Quero viver','in-progress':'Acontecendo',paused:'Pausado',done:'Concluído',dropped:'Abandonado'},
    other:{wishlist:'Quero fazer','in-progress':'Em andamento',paused:'Pausado',done:'Concluído',dropped:'Abandonado'}
  };
  const LEISURE_STATUS_FILTER_LABELS = {wishlist:'Quero ver/ler/jogar', 'in-progress':'Em andamento', paused:'Pausado', done:'Concluído', dropped:'Abandonado'};
  const COLOR_PALETTE = ['#808080','#FFC001','#5DFF5D','#31869B','#FF5399','#CC66FF','#366092','#60497A','#963634','#76933C','#E26B0A'];
  const OCCURRENCE_TYPES = {reminder:{label:'Lembrete',icon:'◉'},event:{label:'Evento',icon:'◆'},holiday:{label:'Feriado',icon:'⚑'},birthday:{label:'Aniversário',icon:'🎂'},cycle:{label:'Ciclo',icon:'↻'}};
  const MEDIDA_HEIGHT_CM = 176;
  const MEDIDA_FIELDS = [
    {key:'umbigo',label:'Umbigo',group:'main',min:20,max:250},
    {key:'quadril',label:'Quadril',group:'main',min:20,max:250},
    {key:'cintura',label:'Cintura',group:'main',min:20,max:250},
    {key:'busto',label:'Busto',group:'main',min:20,max:250},
    {key:'baixoBusto',label:'Baixo busto',group:'main',min:20,max:250},
    {key:'pescoco',label:'Pescoço',group:'main',min:10,max:100},
    {key:'bracoE',label:'Braço esquerdo',group:'extra',min:10,max:100},
    {key:'bracoD',label:'Braço direito',group:'extra',min:10,max:100},
    {key:'coxaE',label:'Coxa esquerda',group:'extra',min:20,max:150},
    {key:'coxaD',label:'Coxa direita',group:'extra',min:20,max:150},
    {key:'seioE',label:'Seio esquerdo',group:'extra',min:5,max:100},
    {key:'seioD',label:'Seio direito',group:'extra',min:5,max:100},
    {key:'costas',label:'Costas',group:'extra',min:20,max:200},
    {key:'bodyFatPct',label:'% de gordura',group:'extra',min:2,max:70,unit:'%'}
  ];
  const MEDIDA_FIELD_BY_KEY = new Map(MEDIDA_FIELDS.map(field=>[field.key,field]));
  const MEDIDA_CIRCUMFERENCE_FIELDS = MEDIDA_FIELDS.filter(field=>field.key!=='bodyFatPct');
  const MEDIDA_BMI_FMT = new Intl.NumberFormat('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});
  // Títulos legíveis nos exemplos enviados. Os campos e os dias podem ser editados.
  const ANCHOR_SEED = [
    ['casa','🍳','Janta, marmita e almoço',[1,2,4]],
    ['casa','🍳','Aquecer e preparos rápidos',[3]],
    ['casa','🍳','Janta e preparos especiais',[5]],
    ['casa','🍳','Preparos especiais',[6]],
    ['casa','🍳','Marmita',[0]],
    ['lazer','🌿','Mindfulness',[1]],
    ['lazer','☀️','Sol',[2,0]],
    ['lazer','🎵','Música | Chimas',[3]],
    ['lazer','🧉','Chimas',[4,5,6]],
    ['movimento','🏃','Cardio',[1]],
    ['movimento','🤸','Funcional',[4]],
    ['movimento','🏋️','Treino de força',[6]],
    ['movimento','🚶','Caminhada',[0]],
    ['lazer','📚','Leitura',[1]],
    ['lazer','🎨','Colorir ou jogar',[3]],
    ['lazer','🏊','Piscina',[4,0]],
    ['lazer','🎬','Filmes e/ou seriados',[5,6]],
    ['extras','👽','Atividades PC',[1,4]],
    ['extras','👽','Geral cozinha',[2]],
    ['extras','🌷','Cuidado pessoal',[3]],
    ['extras','🧵','Dobrar/costurar roupas',[5]],
    ['extras','🛍️','Compras',[6,0]],
    ['casa','💧','Roupas escuras',[1]],
    ['casa','💧','Roupas brancas',[2]],
    ['casa','💧','Roupas de bebê',[3,6]],
    ['casa','💧','Toalhas',[3]],
    ['casa','💧','Roupas de cama',[4]],
    ['casa','💧','Lingerie',[5]],
    ['casa','💧','Panos de cozinha e chão',[6]],
    ['tema-do-dia','🌅','Segunda: Start semana',[1]],
    ['tema-do-dia','➡️','Terça: Ordem no digital',[2]],
    ['tema-do-dia','🌿','Quarta: Meu espaço',[3]],
    ['tema-do-dia','🏠','Quinta: Ordem na casa',[4]],
    ['tema-do-dia','💼','Sexta: Profissional e fechamento em dia',[5]],
    ['tema-do-dia','🚗','Sábado: Casa e voltas extras',[6]],
    ['tema-do-dia','💛','Domingo: Descanso e relações em dia',[0]]
  ];
  const PROJECT_SEED = [
    {id:'project-2004',title:'Me aproximar dos amigos que quero manter',description:'Projeto de relacionamento inspirado na planilha de objetivos.',area:'Relacionamentos',status:'Em andamento',type:'Descrição',startDate:'2020-01-01',endDate:'',icon:'◈',color:'#6657e8',notes:'',tasks:[
      {id:'project-task-2004-1',title:'interagir confraria e demais amigos',frequency:'weekly',status:'Remodelada',progress:99,icon:'★',color:'#b8a092'},
      {id:'project-task-2004-2',title:'visitar Keler, bebê Isa',frequency:'monthly',status:'Concluída',progress:100,icon:'▰',color:'#35bc83'},
      {id:'project-task-2004-3',title:'mandar mensagem de aniversário',frequency:'annual',status:'Concluída',progress:100,icon:'▰',color:'#35bc83'},
      {id:'project-task-2004-4',title:'comentar ou interagir nos posts de outros',frequency:'weekly',status:'Em andamento',progress:50,icon:'▰',color:'#6657e8'},
      {id:'project-task-2004-5',title:'postar conteúdo na confraria cada 2 meses',frequency:'bimonthly',status:'Em andamento',progress:67,icon:'▰',color:'#e5a97d'},
      {id:'project-task-2004-6',title:'conversar com Keller a cada 3 meses',frequency:'quarterly',status:'Em andamento',progress:84,icon:'▰',color:'#6657e8'}]},
    {id:'project-2002',title:'Melhorar relação com o Dani, trazendo mais paixão',description:'',area:'Relacionamentos',status:'Em andamento',type:'Descrição',startDate:'2020-01-01',endDate:'',icon:'◆',color:'#d58ca6',notes:'',tasks:[]},
    {id:'project-2404',title:'Cuidar mais de mim',description:'',area:'Saúde e Alimentação',status:'Em andamento',type:'Descrição',startDate:'2024-01-01',endDate:'',icon:'◆',color:'#73a47e',notes:'',tasks:[]},
    {id:'project-2207',title:'Finalizar doutorado',description:'',area:'Carreiras e Trabalho',status:'Stand-by',type:'Descrição',startDate:'2022-01-01',endDate:'',icon:'◆',color:'#e0a06e',notes:'',tasks:[]},
    {id:'project-2104',title:'Remodelar meu estilo ao me vestir',description:'',area:'Beleza e Estilo',status:'Concluída',type:'Descrição',startDate:'2021-01-01',endDate:'2026-01-01',icon:'◆',color:'#8cba8a',notes:'',tasks:[]}
  ];

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const TOP_SCROLL_SELECTOR = '.weekly-scroll, .action-month-board';
  const topScrollRegistry = new WeakMap();
  function releaseTopScroll(scroller){
    if(!scroller)return;
    const state=topScrollRegistry.get(scroller);
    if(state){state.observer?.disconnect();state.mutation?.disconnect();state.bar.remove();topScrollRegistry.delete(scroller);}
    scroller.classList.remove('has-top-scroll');
  }
  function releaseTopScrolls(root){if(root)$$(TOP_SCROLL_SELECTOR,root).forEach(releaseTopScroll);}
  function setupTopScroll(scroller){
    if(!scroller)return;
    let state=topScrollRegistry.get(scroller);
    if(!state){
      const bar=document.createElement('div');
      bar.className='top-scroll';
      bar.setAttribute('aria-hidden','true');
      const inner=document.createElement('div');
      inner.className='top-scroll-inner';
      bar.appendChild(inner);
      scroller.parentNode.insertBefore(bar,scroller);
      scroller.classList.add('has-top-scroll');
      state={bar,inner,observer:null,mutation:null,barAt:0};
      topScrollRegistry.set(scroller,state);
      bar.addEventListener('scroll',()=>{state.barAt=Date.now();if(scroller.scrollLeft!==bar.scrollLeft)scroller.scrollLeft=bar.scrollLeft;},{passive:true});
      scroller.addEventListener('scroll',()=>{if(bar.scrollLeft!==scroller.scrollLeft)bar.scrollLeft=scroller.scrollLeft;},{passive:true});
      bar.addEventListener('wheel',event=>{if(Math.abs(event.deltaY)<=Math.abs(event.deltaX))return;scroller.scrollLeft+=event.deltaY;event.preventDefault();},{passive:false});
    }
    const update=()=>{
      if(!scroller.isConnected){releaseTopScroll(scroller);return;}
      state.inner.style.width=`${scroller.scrollWidth}px`;
      const overflowing=scroller.scrollWidth-scroller.clientWidth>1;
      state.bar.classList.toggle('is-empty',!overflowing);
      if(state.bar.scrollLeft!==scroller.scrollLeft){
        if(Date.now()-state.barAt<400)scroller.scrollLeft=state.bar.scrollLeft;
        else state.bar.scrollLeft=scroller.scrollLeft;
      }
    };
    state.observer?.disconnect();state.mutation?.disconnect();
    if(typeof ResizeObserver==='function'){
      state.observer=new ResizeObserver(update);
      state.observer.observe(scroller);
      if(scroller.firstElementChild)state.observer.observe(scroller.firstElementChild);
    }
    state.mutation=new MutationObserver(update);
    state.mutation.observe(scroller,{childList:true,subtree:true,characterData:true});
    update();
    requestAnimationFrame(update);
  }
  // Preserva a rolagem horizontal das tabelas quando o conteúdo é redesenhado.
  const HSCROLL_SELECTOR='.weekly-scroll,.action-month-board,.action-calendar-scroll,.action-list-scroll,.action-list-list-scroll,.occurrence-list-scroll,.habit-screen-scroll,.recurring-board,.recurring-history-wrap,.project-history-matrix-wrap,.record-type-table-wrap';
  const hScrollMemory=new Map();
  function hScrollKey(el){
    if(el.id)return `#${el.id}`;
    const parent=el.parentElement,base=el.classList[0]||el.tagName.toLowerCase();
    const matches=parent?[...parent.children].filter(child=>(child.classList[0]||child.tagName.toLowerCase())===base):[el];
    return `${parent?.id||'root'}|${base}|${matches.indexOf(el)}`;
  }
  function hScrollOverflow(el){return el.scrollWidth-el.clientWidth>1;}
  document.addEventListener('scroll',event=>{
    const el=event.target;
    if(!(el instanceof Element)||!el.matches(HSCROLL_SELECTOR)||!hScrollOverflow(el))return;
    hScrollMemory.set(hScrollKey(el),el.scrollLeft);
  },{passive:true,capture:true});
  function restoreHorizontalScroll(){
    for(const el of $$(HSCROLL_SELECTOR)){
      const left=hScrollMemory.get(hScrollKey(el));
      if(left>0&&el.scrollLeft===0&&hScrollOverflow(el))el.scrollLeft=left;
    }
  }
  let scrollRestoreFrame=0;
  const scrollRestoreObserver=new MutationObserver(()=>{
    if(scrollRestoreFrame)return;
    scrollRestoreFrame=requestAnimationFrame(()=>{scrollRestoreFrame=0;restoreHorizontalScroll();});
  });
  scrollRestoreObserver.observe(document.querySelector('main')||document.body,{childList:true,subtree:true});
  const plannerHeadingInk = color => {
    const match=/^#([0-9a-f]{6})$/i.exec(color||'');
    if(!match)return '#25474c';
    const channels=[0,2,4].map(index=>.84*parseInt(match[1].slice(index,index+2),16)+.16*[201,208,205][index/2]);
    const luminance=channels.map(value=>{const channel=value/255;return channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4;});
    return luminance[0]*.2126+luminance[1]*.7152+luminance[2]*.0722<.35?'#fffdfa':'#25474c';
  };
  function refreshColorPalettes(){
    $$('.color-input').forEach(input=>{
      const selected=input.value.toUpperCase();
      $$('.color-swatch',input.nextElementSibling).forEach(button=>{
        const active=button.dataset.color===selected;
        button.classList.toggle('is-selected',active);
        button.setAttribute('aria-pressed',String(active));
      });
    });
  }
  function setupColorPalettes(){
    $$('.color-input').forEach(input=>{
      const palette=document.createElement('div');palette.className='color-palette';
      palette.setAttribute('role','group');palette.setAttribute('aria-label',`Cores sugeridas para ${input.labels?.[0]?.textContent.trim()||'este item'}`);
      for(const color of COLOR_PALETTE){
        const button=document.createElement('button');button.type='button';button.className='color-swatch';
        button.dataset.color=color;button.style.backgroundColor=color;
        button.setAttribute('aria-label',`Usar cor ${color}`);button.title=color;
        button.addEventListener('click',()=>{input.value=color;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));});
        palette.append(button);
      }
      input.insertAdjacentElement('afterend',palette);
      input.addEventListener('input',refreshColorPalettes);
      input.addEventListener('change',refreshColorPalettes);
    });
    refreshColorPalettes();
  }
  const MENU_ICON_DEFAULTS = new Map($$('.sidebar-link[data-section]').map(link=>[link.dataset.section,link.querySelector('span')?.textContent.trim()||'•']));
  const projectMonthKey=date=>String(date||isoToday()).slice(0,7).replace('-','');
  const habits=window.AncoraHabits.createHabits({
    isoToday,progressMonthLabel,progressMonthKeyValue,shiftProgressMonth,projectMonthKey,
    projectMonthClosed:(...args)=>progressEngine.projectMonthClosed(...args),
    resolveProgress:(...args)=>progressEngine.resolveProgress(...args),
    projectList:(...args)=>projectList(...args),
  });
  const {
    defaultHabitTarget,habitTargetOf,taskIsQuantityHabit,habitUnitOf,habitQuantityTargetOf,
    habitQuantityPeriodOf,habitQuantityPeriodShort,habitQuantityTargetLabel,habitAmountValue,
    habitAmountLabel,habitQuantityAmount,habitQuantityMonthAmount,habitQuantityDaysInMonth,
    habitQuantityDailyTarget,habitQuantityExpected,habitQuantityWeekStats,taskTypeIsHabit,
    taskIsHabit,activeHabits,habitDoneOn,habitMonthStats,habitProgress,habitHistoryPercent,
    habitMonthDetail,habitConsistencyStats,
  }=habits;
  const recurrence=window.AncoraRecurrence.createRecurrence({
    safeDate,isoToday,monthWeekRange,TASK_FREQUENCY_MONTHS,MONTHLY_TASK_FREQUENCIES,taskIsHabit,
  });
  const {projectTaskScheduleDates,projectTaskNextDate}=recurrence;
  const actions=window.AncoraActions.createActions({
    getState:()=>state,isoToday,stamp,uid,SEED_TIMESTAMP,fmtDate,monthWeekPeriod,
    monthWeekMatches,monthWeekNumber,monthWeekLabel,
  });
  const {
    actionIsScheduled,actionAppearsOnDay,actionAreaName,actionIsBacklog,pushActionHistory,
    actionHistoryEntries,orderedActionAreas,areaNameKey,areaSlug,ensureProjectArea,
    actionAreaUsage,actionAreasNeedDedupe,dedupeActionAreas,actionScheduleLabel,
    actionScheduleDetail,actionParent,actionDisplayTitle,actionChildren,actionMonth,
    actionWeek,actionDueDate,actionStatus,
  }=actions;
  const esmaltes=window.AncoraEsmaltes.createEsmaltes({
    getState:()=>state,getSelectedEsmaltesMonth:()=>selectedEsmaltesMonth,
    setSelectedEsmaltesMonth:value=>{selectedEsmaltesMonth=value;},
    getLegacyData:()=>window.ANCORA_ESMALTES_DATA,$,isoToday,stamp,uid,fmtDate,escapeHTML,
    confirm,toast,saveLocal,
  });
  const {
    esmaltesRecords,esmalteEnd,esmalteActiveOn,esmaltesLatestMonth,esmalteTextColor,
    esmalteChip,renderEsmaltes,openEsmalteDialog,saveEsmalte,deleteEsmalte,
  }=esmaltes;
  const leisure=window.AncoraLeisure.createLeisure({
    getState:()=>state,isoToday,stamp,uid,fmtDate,actionIsScheduled,actionScheduleLabel,
    monthWeekLabel,LEISURE_KINDS,LEISURE_KIND_BY_ID,LEISURE_STATUSES,
    LEISURE_STATUS_LABELS,LEISURE_STATUS_FILTER_LABELS,
  });
  const {
    leisureActions,orderedLeisureTypes,leisureTypeRecord,leisureTypeName,leisureTypeLabel,
    leisureTypeUsesSeasons,leisureKindFromName,leisureTypeKind,leisureStatusFallback,
    leisureDateOnly,leisureKindStatusLabels,leisureStatusLabel,leisureStatusOptions,
    leisureStatusClass,leisureFinishedDate,leisureStartedDate,leisureDateLabel,
    leisureEpisodesFor,leisureEpisodeProgress,leisureNextEpisode,leisureEpisodeLabel,
    leisureEpisodeDateLabel,leisureSeriesStatus,leisureItemStatus,leisureSeasonsOf,
    leisureSeriesOf,leisureIsSeason,leisureHasSeasons,leisureIsContainer,leisureInCalendar,
    leisureIsScheduled,leisureSeasonLabel,leisureScheduleSummary,leisureDisplayTitle,
    createLeisureSeason,ensureLeisureSeasons,syncLeisureSeriesCompletion,leisureReopenStatus,
    leisureTypeUsageCount,leisureBacklogItems,leisureTypeGroups,leisureListMatches,
    leisureListSortValue,
  }=leisure;
  const leisureRender=window.AncoraLeisureRender.createLeisureRender({
    getState:()=>state,getSelectedLeisureMonth:()=>selectedLeisureMonth,
    getHideCompletedLeisure:()=>hideCompletedLeisure,getLeisureListFilter:()=>leisureListFilter,
    getLeisureListSort:()=>leisureListSort,getLastLeisureAutoComplete:()=>lastLeisureAutoComplete,
    $,escapeHTML,fmtDate,isoToday,monthWeekLabel,plannerHeadingInk,LEISURE_KIND_LABELS,
    LEISURE_STATUSES,leisureActions,orderedLeisureTypes,leisureTypeRecord,leisureStatusLabel,
    leisureStatusClass,leisureItemStatus,leisureSeasonsOf,leisureSeriesOf,leisureIsContainer,
    leisureHasSeasons,leisureFinishedDate,leisureStartedDate,leisureEpisodeProgress,
    leisureEpisodeLabel,leisureScheduleSummary,leisureDisplayTitle,leisureSeasonLabel,
    leisureDateLabel,leisureEpisodesFor,leisureTypeUsageCount,leisureTypeGroups,
    leisureBacklogItems,leisureListMatches,leisureListSortValue,
  });
  const {
    leisureStatusChip,leisureStatusMenu,leisureTypeChip,leisureItemMeta,leisureItemCard,
    leisureCard,leisureSeriesGroup,leisureTypeGroup,renderLeisureFilters,renderLeisureUndo,
    leisureListRow,renderLeisureList,renderLeisureCalendar,renderLeisureBacklog,
    leisureFocusDateInput,leisureEpisodeHistory,renderLeisureTypeSettings,
  }=leisureRender;
  const actionsRender=window.AncoraActionsRender.createActionsRender({
    getState:()=>state,getSelectedActionWeekDate:()=>selectedActionWeekDate,
    getSelectedActionMonth:()=>selectedActionMonth,getActionListSort:()=>actionListSort,
    getActiveActionId:()=>activeActionId,$,$$,fmtDate,escapeHTML,safeDate,isoToday,
    multiSelectValues,setMultiSelectValues,weekDates,monthlyWeeksFor,monthlyWeekHeader,
    weeklyHeaders,monthWeekLabel,monthWeekMatches,plannerHeadingInk,
    actionParent,actionChildren,actionDueDate,actionWeek,actionMonth,actionStatus,
    actionAreaName,actionIsBacklog,actionDisplayTitle,actionScheduleDetail,
    actionScheduleLabel,actionIsScheduled,orderedActionAreas,actionHistoryEntries,
  });
  const {
    actionParentHint,actionCard,renderActionWeekly,renderActionMonthly,renderActionList,
    renderActionBacklog,actionFocusStamp,actionFocusStatusClass,renderActionFocus,
  }=actionsRender;
  const leisureScreen=window.AncoraLeisureScreen.createLeisureScreen({
    getState:()=>state,getSelectedLeisureMonth:()=>selectedLeisureMonth,
    getSelectedLeisureWeekDate:()=>selectedLeisureWeekDate,getLeisureView:()=>leisureView,
    getHideCompletedLeisure:()=>hideCompletedLeisure,getActiveLeisureId:()=>activeLeisureId,
    getLastLeisureAutoComplete:()=>lastLeisureAutoComplete,$,$$,isoToday,weekDates,fmtDate,
    escapeHTML,actionFocusStamp,actionHistoryEntries,renderCatalogSchedule,LEISURE_STATUSES,
    leisureActions,leisureTypeRecord,leisureStatusLabel,leisureStatusClass,leisureItemStatus,
    leisureSeasonsOf,leisureSeriesOf,leisureIsContainer,leisureFinishedDate,leisureStartedDate,
    leisureEpisodeProgress,leisureScheduleSummary,leisureDisplayTitle,leisureInCalendar,
    leisureFocusDateInput,leisureEpisodeHistory,leisureStatusChip,renderLeisureFilters,
    renderLeisureUndo,renderLeisureList,renderLeisureCalendar,renderLeisureBacklog,
  });
  const {renderLeisure,renderLeisureFocus}=leisureScreen;
  const settings=window.AncoraSettings.createSettings({
    getState:()=>state,getSelectedSettingsView:()=>selectedSettingsView,$,$$,isoToday,stamp,uid,
    escapeHTML,orderedAreas,renderActionAreas,renderLeisureTypeSettings,
    renderAnchors:(...args)=>renderAnchors(...args),renderPlanner,renderWeekly,renderTimeline,
    renderMonthly,renderTaskWeekly:(...args)=>renderTaskWeekly(...args),
    renderActions:(...args)=>renderActions(...args),render,
    dailyViewOfGroup,groupInWeeklyDays,groupInWeeklyGroups,groupInMonthlyWeeks,groupInMonthly,
    groupInTimeline,DAILY_VIEW_GROUPS,VIEW_GROUP_SECTIONS,MENU_ICON_DEFAULTS,saveLocal,toast,
    confirm,refreshColorPalettes,
  });
  const {
    sidebarMenuLinks,sidebarLinkFor,sidebarSectionLabel,sidebarDefaultIcon,menuIconFor,
    applyMenuIcons,applyMenuLayout,menuRowFor,menuRowInput,updateMenuIconPreview,
    refreshMenuResetState,refreshMenuOrderButtons,moveMenuRow,renderMenuIconSettings,
    resetMenuIcon,resetMenuIcons,saveMenuSettings,renderAnchorTypeSettings,viewMatrixToggle,
    viewMatrixEmpty,renderViewSettings,renderSettings,persistDailyViewGroups,
    saveDailyViewGroups,openAreaDialog,saveArea,deleteArea,moveArea,
  }=settings;
  const anchors=window.AncoraAnchors.createAnchors({
    getState:()=>state,setAnchorView:value=>{anchorView=value;},
    getSelectedAnchorArea:()=>selectedAnchorArea,setSelectedAnchorArea:value=>{selectedAnchorArea=value;},
    getSelectedAnchorSchedule:()=>selectedAnchorSchedule,
    setSelectedAnchorSchedule:value=>{selectedAnchorSchedule=value;},
    getSelectedAnchorDate:()=>selectedAnchorDate,getSelectedAnchorWeekDate:()=>selectedAnchorWeekDate,
    getSelectedAnchorMonth:()=>selectedAnchorMonth,getSelectedAnchorYear:()=>selectedAnchorYear,
    $,$$,isoToday,stamp,uid,fmtDate,escapeHTML,weekDates,monthlyWeeksFor,monthWeekRange,
    monthWeekLabel,weeklyHeaders,setupTopScroll,dayIsScheduled,orderedAreas,AREA_ICONS,
    WEEKDAYS,MONTH_WEEK_OPTIONS,buildWeekdayOptions,setSection,renderAnchorTypeSettings,
    renderPlanner,renderWeekly,toast,confirm,saveLocal,render,
  });
  const {
    anchorDatesInMonth,anchorHasSchedule,anchorAppearsInMonth,anchorPlanningCard,
    anchorAreaLink,anchorTypeLink,setAnchorTab,openAnchorListForArea,renderAnchorViews,
    renderAnchors,moveAnchorMonthWeek,buildMonthWeekOptions,updateAnchorScheduleFields,
    buildAnchorMonthOptions,openAnchorDialog,saveAnchor,deleteAnchor,
  }=anchors;
  const leisureActionsApi=window.AncoraLeisureActions.createLeisureActions({
    getState:()=>state,getSelectedLeisureMonth:()=>selectedLeisureMonth,
    setSelectedLeisureMonth:value=>{selectedLeisureMonth=value;},
    getSelectedLeisureWeekDate:()=>selectedLeisureWeekDate,
    setSelectedLeisureWeekDate:value=>{selectedLeisureWeekDate=value;},
    setActiveLeisureId:value=>{activeLeisureId=value;},
    getLastLeisureAutoComplete:()=>lastLeisureAutoComplete,
    setLastLeisureAutoComplete:value=>{lastLeisureAutoComplete=value;},
    $,isoToday,stamp,uid,fmtDate,escapeHTML,monthWeekNumber,monthWeekMatches,monthWeekLabel,
    actionMonth,saveLocal,renderPlanner,renderSettings,toast,confirm,refreshColorPalettes,
    openActionDialog:(...args)=>openActionDialog(...args),renderLeisure,renderLeisureFocus,
    pushActionHistory,LEISURE_KINDS,LEISURE_STATUSES,leisureIsContainer,leisureItemStatus,
    leisureDateOnly,leisureFinishedDate,leisureStartedDate,leisureEpisodeProgress,
    leisureNextEpisode,leisureEpisodeDateLabel,leisureEpisodesFor,leisureDisplayTitle,
    leisureReopenStatus,leisureSeriesOf,leisureStatusLabel,leisureInCalendar,
    syncLeisureSeriesCompletion,createLeisureSeason,leisureSeasonsOf,orderedLeisureTypes,
    leisureKindFromName,leisureTypeUsageCount,
  });
  const {
    setLeisureStatus,changeLeisureStatus,toggleLeisureDone,syncLeisureSeasonFromEpisodes,
    addNextLeisureSeason,scheduleLeisureItem,openNewLeisureItem,openLeisureFocus,
    openLeisureEpisodeDialog,saveLeisureEpisode,deleteLeisureEpisode,undoLeisureAutoComplete,
    moveLeisureToMonth,moveLeisureToWeekDate,moveLeisureToMonthlyWeek,openLeisureTypeDialog,
    saveLeisureType,deleteLeisureType,moveLeisureType,
  }=leisureActionsApi;
  const actionsScreen=window.AncoraActionsScreen.createActionsScreen({
    getState:()=>state,getSelectedActionMonth:()=>selectedActionMonth,
    getActionView:()=>actionView,getHideCompletedActions:()=>hideCompletedActions,
    $,$$,fmtDate,escapeHTML,isoToday,releaseTopScrolls,setupTopScroll,
    actionCard,renderActionMonthly,renderActionWeekly,renderActionBacklog,renderActionList,
    actionParentHint,actionAreaName,monthWeekNumber,renderActionAreas,
  });
  const {renderActions}=actionsScreen;
  const actionsActions=window.AncoraActionsActions.createActionsActions({
    getState:()=>state,getSelectedActionMonth:()=>selectedActionMonth,
    setSelectedActionMonth:value=>{selectedActionMonth=value;},
    getSelectedActionWeekDate:()=>selectedActionWeekDate,
    setSelectedActionWeekDate:value=>{selectedActionWeekDate=value;},
    setActiveActionId:value=>{activeActionId=value;},
    $,isoToday,stamp,fmtDate,monthWeekNumber,monthWeekMatches,monthWeekLabel,actionMonth,
    openLeisureFocus,openActionDialog:(...args)=>openActionDialog(...args),renderActionFocus,toggleLeisureDone,
    syncLeisureSeriesCompletion,pushActionHistory,saveLocal,renderActions,
    renderStudies:(...args)=>renderStudies(...args),renderLeisure,renderPlanner,toast,
  });
  const {
    openActionFocus,toggleAction,moveActionToMonth,moveActionToWeekDate,
    moveActionToMonthlyWeek,scheduleActionItem,
  }=actionsActions;
  const actionsEditor=window.AncoraActionsEditor.createActionsEditor({
    getState:()=>state,getSelectedDate:()=>selectedDate,
    getSelectedActionMonth:()=>selectedActionMonth,
    setSelectedActionMonth:value=>{selectedActionMonth=value;},
    getSelectedLeisureMonth:()=>selectedLeisureMonth,
    setSelectedLeisureMonth:value=>{selectedLeisureMonth=value;},
    getLastLeisureAutoComplete:()=>lastLeisureAutoComplete,
    setLastLeisureAutoComplete:value=>{lastLeisureAutoComplete=value;},
    $,escapeHTML,fmtDate,isoToday,stamp,uid,monthWeekNumber,orderedActionAreas,
    actionChildren,actionScheduleDetail,pushActionHistory,saveLocal,renderActions,
    renderStudies:(...args)=>renderStudies(...args),renderLeisure,renderPlanner,toast,
    refreshColorPalettes,orderedLeisureTypes,leisureTypeRecord,leisureTypeName,
    leisureSeriesOf,leisureSeasonsOf,leisureHasSeasons,leisureTypeUsesSeasons,
    leisureItemStatus,leisureStartedDate,leisureFinishedDate,leisureStatusOptions,
    leisureTypeKind,leisureEpisodeProgress,leisureStatusLabel,leisureScheduleSummary,
    leisureIsContainer,leisureDateOnly,ensureLeisureSeasons,syncLeisureSeriesCompletion,
    syncLeisureSeasonFromEpisodes,LEISURE_STATUSES,
  });
  const {
    updateLeisureFields,updateActionSchedule,openActionDialog,saveAction,deleteAction,
  }=actionsEditor;
  const stateTools=window.AncoraState.createState({
    CURRENT_VERSION,SEED_TIMESTAMP,SEED,AREA_SEED,LEISURE_TYPE_SEED,ANCHOR_SEED,
    DAILY_VIEW_GROUPS,MONTHLY_TASK_FREQUENCIES,OCCURRENCE_TYPES,
    RECORD_FREQUENCY_LABELS,RECORD_CATEGORY_LABELS,LEISURE_KINDS,MEDIDA_FIELDS,
    uid,isoToday,stamp,getProjectSeed:()=>PROJECT_SEED,getProjectImportSeed:()=>window.ANCORA_PROJECT_IMPORT_SEED,
    ensureProjectArea,actionAreasNeedDedupe,dedupeActionAreas,
    taskIsHabit,defaultHabitTarget,leisureKindFromName,leisureStatusFallback,leisureDateOnly,
  });
  const {
    makeProjectSeedData,makeSeed,makeAreaSeed,makeLeisureTypeSeed,makeAnchorSeed,
    plannerNeedsUpgrade,normalizeMeasurement,normalizeEsmalte,ensurePlannerData,
    upgradePostponementLinks,normalizeSeedItemIds,
  }=stateTools;
  let state = loadState();
  restoreLocalMeasurementBackup();
  const medidas=window.AncoraMedidas.createMedidas({
    getState:()=>state,getSelectedMedidasPeriod:()=>selectedMedidasPeriod,
    setSelectedMedidasPeriod:value=>{selectedMedidasPeriod=value;},
    getSelectedMedidasMode:()=>selectedMedidasMode,
    setSelectedMedidasMode:value=>{selectedMedidasMode=value;},
    getSelectedMedidaKey:()=>selectedMedidaKey,setSelectedMedidaKey:value=>{selectedMedidaKey=value;},
    getSelectedMedidasView:()=>selectedMedidasView,
    setSelectedMedidasView:value=>{selectedMedidasView=value;},
    getMedidasSearch:()=>medidasSearch,setMedidasSearch:value=>{medidasSearch=value;},
    getMedidasAutoPullAt:()=>medidasAutoPullAt,
    setMedidasAutoPullAt:value=>{medidasAutoPullAt=value;},
    getSession:()=>session,getSaving:()=>saving,getSyncKind:()=>syncKind,
    getLocationSearch:()=>location.search,getActiveElement:()=>document.activeElement,
    $,$$,isoToday,isoDateKey,safeDate,stamp,uid,fmtDate,escapeHTML,weekDates,
    MEDIDA_FIELDS,MEDIDA_FIELD_BY_KEY,MEDIDA_CIRCUMFERENCE_FIELDS,MEDIDA_BMI_FMT,
    MEDIDA_HEIGHT_CM,normalizeMeasurement,csvCell,toast,confirm,saveLocal,
    writeMeasurementsBackup,pullSync:(...args)=>pullSync(...args),weekRegistryLabel,
  });
  const {
    medidasAtivas,medidaPeso,medidaTemCorpo,medidasComPeso,medidasComCorpo,medidaBmi,
    fmtMedida,medidaDataLabel,medidasPeriodoInicio,medidasPesoPontos,medidasCorpoPontos,
    medidasChartMarkup,medidasVariacao12,medidasHistoricoMarkup,medidasCapitalize,
    medidasPesoBadge,medidasNotasPainel,medidasImportMarkup,renderMedidas,
    filtrarMedidasHistorico,parseMedidaNumber,openMeasurementDialog,saveMeasurement,
    deleteMeasurement,exportMeasurementsCSV,importarLegadoMedidas,importarLegadoAutomatico,
    showMedidasTip,hideMedidasTip,
  }=medidas;
  const summaryRender=window.AncoraSummaryRender.createSummaryRender({
    getSelectedSummaryMonth:()=>selectedSummaryMonth,
    getSelectedSummaryView:()=>selectedSummaryView,$,$$,isoToday,fmtDate,escapeHTML,weekDates,
    dayStatus,renderRecordacoes:(...args)=>renderRecordacoes(...args),renderEsmaltes,renderMedidas,
  });
  const {renderSummary,renderSummaryWorkspace}=summaryRender;
  let selectedDate = isoToday();
  const tasks=window.AncoraTasks.createTasks({
    getState:()=>state,
    getSelectedDate:()=>selectedDate,
    getReviewPeriod:()=>$('#task-review-period')?.value||'90',
    isoToday,safeDate,isoDateKey,weekDates,stamp,dayIsScheduled,monthWeekMatches,postponedDestinationInfo,
    TASK_FREQUENCY_LABELS,MONTHLY_TASK_FREQUENCIES,TASK_FREQUENCY_MONTHS,
  });
  const {
    taskIsScheduled,taskFrequencyLabel,taskFrequencyGroup,taskIsConsultation,blockStatusOf,
    taskIsRegistered,markOpenTasksNotDone,blockStatusLabel,taskIsVisibleOnDay,ensureTaskDay,
    reconcileTaskDay,taskOccurrenceStatus,taskOverdueCutoffKey,taskOverdueOccurrencesForDates,
    overdueTaskOccurrences,overdueTaskOccurrencesInWeek,overdueTaskOccurrencesInMonth,
    taskReviewOccurrences,postponedOriginsFor,taskPostponementHistory,taskPreviousOccurrences,
    taskFollowingOccurrences,taskOccurrenceSummary,resetPostponedOriginsCache,
  }=tasks;
  const merge=window.AncoraMerge.createMerge({
    CURRENT_VERSION,isoToday,ensurePlannerData,normalizeSeedItemIds,dedupeActionAreas,
    reconcileDay,markOpenTasksNotDone,reconcileTaskDay,normalizeEsmalte,
  });
  const {mergeState}=merge;
  const sync=window.AncoraSync.createSync({
    getState:()=>state,setState:value=>{state=value;},getSession:()=>session,
    setSession:value=>{session=value;},getSupabaseClient:()=>supabaseClient,
    setSupabaseClient:value=>{supabaseClient=value;},getSyncTimer:()=>syncTimer,
    setSyncTimer:value=>{syncTimer=value;},getSyncKind:()=>syncKind,
    setSyncKind:value=>{syncKind=value;},getSyncMessage:()=>syncMessage,
    setSyncMessage:value=>{syncMessage=value;},getSaving:()=>saving,setSaving:value=>{saving=value;},
    getSaveAgain:()=>saveAgain,setSaveAgain:value=>{saveAgain=value;},
    getRecoveryMode:()=>recoveryMode,setRecoveryMode:value=>{recoveryMode=value;},
    getPendingRecovery:()=>pendingRecovery,setPendingRecovery:value=>{pendingRecovery=value;},
    getLastAutoSyncAt:()=>lastAutoSyncAt,setLastAutoSyncAt:value=>{lastAutoSyncAt=value;},
    getLocalRevision:()=>localRevision,$,stamp,toast,render,mergeState,writeStoredState,
    writeMeasurementsBackup,LAST_SYNC_KEY,PENDING_KEY,
  });
  const {
    configured,configureSupabase,setSyncStatus,updateSyncSummary,readRemote,actionRecordId,
    readActionBackup,actionBackupData,syncActionBackup,measurementBackupRecordId,
    readMeasurementBackup,measurementBackupData,mergeMeasurementBackup,syncMeasurementBackup,
    pushSync,pullSync,scheduleSync,refreshFromCloud,connectAccount,recoveryRequested,
    enterRecoveryMode,setNewPassword,cancelRecovery,requestPasswordReset,updateAccountDialog,
    initializeSync,
  }=sync;
  const registries=window.AncoraRegistries.createRegistries({
    getState:()=>state,getSelectedRegistriesView:()=>selectedRegistriesView,
    getSelectedRecordTypeCategory:()=>selectedRecordTypeCategory,
    setSelectedRecordTypeCategory:value=>{selectedRecordTypeCategory=value;},
    getSelectedRecordTypeView:()=>selectedRecordTypeView,getRecordTypeSort:()=>recordTypeSort,
    getSelectedRecordLinkedView:()=>selectedRecordLinkedView,
    getRecordLinkedSort:()=>recordLinkedSort,
    getRecordDirectorySearch:()=>recordDirectorySearch,
    getRecordTypeSearch:()=>recordTypeSearch,getRecordLinkedSearch:()=>recordLinkedSearch,
    $,$$,isoToday,safeDate,stamp,uid,fmtDate,escapeHTML,weekDates,monthWeekNumber,
    weekRegistryLabel,taskIsConsultation,taskOccurrenceStatus,taskIsScheduled,dayIsScheduled,
    RECORD_FREQUENCY_LABELS,RECORD_CATEGORY_LABELS,RECORD_CATEGORY_COLORS,toast,confirm,
    saveLocal,
  });
  const {
    recordTypeTargetOptions,updateRecordTypeTargets,updateRecordTypeKindUI,
    openRecordTypeDialog,saveRecordType,deleteRecordType,recordTypeOccurrences,
    recordTypeCardStatus,recordOccurrenceLabel,recordTypeInfo,recordTypeCardsHtml,
    recordTypeSortValue,sortRecordTypeInfos,recordTypeTableHtml,renderRecordTypes,
    recordTypeTargetLabel,recordCategoryTagHtml,recordDirectoryCardHtml,recordDirectoryGroups,
    normalizeRecordSearch,recordTypeMatchesSearch,renderRecordDirectory,recordLinkedEntries,
    recordLinkedCardHtml,recordLinkedSortValue,sortRecordLinkedItems,recordLinkedTableHtml,
    recordLinkedMatchesSearch,renderRecordLinked,renderRecordacoes,renderRegistries,
  }=registries;
  const tasksRender=window.AncoraTasksRender.createTasksRender({
    getState:()=>state,getSelectedDate:()=>selectedDate,getTaskManageSort:()=>taskManageSort,
    dailyViewOfGroup,orderedActionAreas,escapeHTML,fmtDate,monthWeekLabel,WEEKDAYS,
    TASK_FREQUENCY_LABELS,TASK_FREQUENCY_PLURAL,MONTHLY_TASK_FREQUENCIES,
    taskIsVisibleOnDay,taskIsConsultation,taskFrequencyLabel,blockStatusOf,blockStatusLabel,
    taskPostponementHistory,postponedDestinationInfo,taskOccurrenceInfoClass,
    plannerHeadingInk,taskIsScheduled,
  });
  const {
    taskSnapshots,taskArea,taskAreaName,taskAreaOptions,taskRow,plannerDoneMark,taskGroup,
    monthlyTaskGroups,blockGroup,taskManageType,taskManageTypeLabel,taskManageSortValue,
    sortTaskManageTasks,taskManageTableHtml,taskDatesInMonth,taskPlanningCard,
  }=tasksRender;
  const tasksViews=window.AncoraTasksViews.createTasksViews({
    getState:()=>state,getSelectedTaskWeekDate:()=>selectedTaskWeekDate,
    getSelectedTaskMonth:()=>selectedTaskMonth,getSelectedTaskYear:()=>selectedTaskYear,
    getTaskAnnualMonthlyHidden:()=>taskAnnualMonthlyHidden,$,weekDates,fmtDate,isoToday,escapeHTML,
    taskSnapshots,taskIsVisibleOnDay,taskIsConsultation,blockStatusOf,blockStatusLabel,
    taskPostponementBadge,taskPlanningCard,taskDatesInMonth,taskFrequencyLabel,
    reconcileTaskDay,weeklyHeaders,monthlyWeekHeader,monthlyWeeksFor,setupTopScroll,
    TASK_FREQUENCY_PLURAL,MONTHLY_TASK_FREQUENCIES,
  });
  const {taskWeekSnapshot,renderTaskWeekly,renderTaskMonthly,renderTaskAnnual,renderTaskCalendar}=tasksViews;
  const tasksScreens=window.AncoraTasksScreens.createTasksScreens({
    getState:()=>state,getSelectedDate:()=>selectedDate,getActiveTaskId:()=>activeTaskId,
    getActiveTaskDate:()=>activeTaskDate,getTaskFocusOriginSection:()=>taskFocusOriginSection,
    $,$$,fmtDate,escapeHTML,plannerHeadingInk,ensureTaskDay,taskIsVisibleOnDay,
    taskIsConsultation,taskFrequencyLabel,blockStatusOf,blockStatusLabel,taskArea,
    taskPostponementHistory,postponedDestinationInfo,taskOccurrenceInfoClass,
    taskPreviousOccurrences,taskFollowingOccurrences,multiSelectValues,taskReviewOccurrences,
    TASK_FREQUENCY_LABELS,
  });
  const {renderTaskReview,renderTaskFocus}=tasksScreens;
  const tasksManage=window.AncoraTasksManage.createTasksManage({
    getState:()=>state,getSelectedDate:()=>selectedDate,
    getSelectedTaskManageView:()=>selectedTaskManageView,
    getOpenManageTasks:()=>openManageTasks,getOpenTaskHistoryDates:()=>openTaskHistoryDates,
    $,$$,fmtDate,isoToday,escapeHTML,ensureTaskDay,resetPostponedOriginsCache,renderDayStatus,
    taskGroup,monthlyTaskGroups,blockGroup,taskManageType,orderedActionAreas,taskArea,
    taskFrequencyLabel,taskManageTableHtml,taskIsVisibleOnDay,taskIsRegistered,taskOccurrenceStatus,
    blockStatusOf,taskIsConsultation,postponedDestinationInfo,blockStatusLabel,dayStatus,
    monthWeekLabel,WEEKDAYS,MONTHLY_TASK_FREQUENCIES,
  });
  const {renderTasks}=tasksManage;
  const occurrences=window.AncoraOccurrences.createOccurrences({
    getState:()=>state,getSelectedDate:()=>selectedDate,
    getSelectedOccurrenceMonth:()=>selectedOccurrenceMonth,
    getReviewPeriod:()=>$('#occurrence-review-period')?.value||'90',
    safeDate,isoDateKey,isoToday,dateKeyOffset,monthWeekRange,monthWeekMatches,
    monthWeekPeriod,monthWeekLabel,fmtDate,WEEKDAYS,
  });
  const {
    occurrenceCompletedKeys,occurrenceInstanceCompleted,occurrenceCompletedOn,
    occurrenceAfterCompletionDue,occurrenceAnnualDateAllowed,occurrenceLeadDays,
    occurrenceBirthdayForDate,occurrenceAppearsOn,occurrenceViewDatesInMonth,
    occurrenceVisibleOnDate,occurrenceVisibleInMonth,occurrenceCycleStart,
    occurrenceInstanceKey,occurrenceCardKey,occurrenceLatestScheduledKey,
    occurrenceListKey,occurrenceKeyIsFuture,occurrenceStatusKind,occurrenceFrequencyLabel,
    occurrenceNextDate,occurrenceOldestPendingDate,occurrenceOverdueInstances,
    occurrenceReviewRange,occurrenceReviewInstances,occurrenceRecurrenceStartsOn,
    occurrenceIsScheduled,occurrenceDatesInMonth,occurrenceMonth,occurrenceScheduleLabel,
    occurrenceFrequencyKind,
  }=occurrences;
  const occurrencesRender=window.AncoraOccurrencesRender.createOccurrencesRender({
    getState:()=>state,getActiveOccurrenceId:()=>activeOccurrenceId,
    getActiveOccurrenceDate:()=>activeOccurrenceDate,getActiveOccurrenceKey:()=>activeOccurrenceKey,
    getOccurrenceListSort:()=>occurrenceListSort,$,$$,fmtDate,escapeHTML,multiSelectValues,
    isoToday,dateKeyOffset,WEEKDAYS,OCCURRENCE_TYPES,monthWeekLabel,
    occurrenceLatestScheduledKey,occurrenceInstanceKey,occurrenceInstanceCompleted,
    occurrenceBirthdayForDate,occurrenceKeyIsFuture,occurrenceReviewInstances,
    occurrenceFrequencyKind,occurrenceFrequencyLabel,occurrenceCardKey,occurrenceScheduleLabel,occurrenceMonth,
    occurrenceViewDatesInMonth,occurrenceVisibleOnDate,occurrenceAppearsOn,
    occurrenceAnnualDateAllowed,occurrenceLeadDays,occurrenceStatusKind,
    occurrenceListKey,occurrenceNextDate,occurrenceOldestPendingDate,
  });
  const {
    occurrenceFocusKey,occurrenceFocusMonthLabel,occurrenceFocusScheduleLabel,
    renderOccurrenceFocus,renderOccurrenceReview,occurrenceCard,renderOccurrenceList,
    renderOccurrenceCalendarCells,
  }=occurrencesRender;
  const occurrencesScreen=window.AncoraOccurrencesScreen.createOccurrencesScreen({
    getState:()=>state,getSelectedOccurrenceMonth:()=>selectedOccurrenceMonth,
    getSelectedOccurrenceWeekDate:()=>selectedOccurrenceWeekDate,getOccurrenceView:()=>occurrenceView,
    $,$$,fmtDate,escapeHTML,isoToday,multiSelectValues,releaseTopScrolls,setupTopScroll,
    weeklyHeaders,monthlyWeeksFor,monthWeekRange,monthWeekLabel,monthWeekNumber,weekDates,
    OCCURRENCE_TYPES,occurrenceFrequencyKind,occurrenceStatusKind,occurrenceMonth,
    occurrenceVisibleInMonth,occurrenceViewDatesInMonth,occurrenceVisibleOnDate,
    occurrenceAppearsOn,occurrenceInstanceKey,occurrenceInstanceCompleted,
    occurrenceCard,renderOccurrenceCalendarCells,renderOccurrenceReview,renderOccurrenceList,
  });
  const {renderOccurrences}=occurrencesScreen;
  const occurrencesActions=window.AncoraOccurrencesActions.createOccurrencesActions({
    getState:()=>state,getSelectedDate:()=>selectedDate,
    getSelectedOccurrenceMonth:()=>selectedOccurrenceMonth,
    setSelectedOccurrenceMonth:value=>{selectedOccurrenceMonth=value;},
    getOccurrenceDragDate:()=>window.__occurrenceDragDate||'',
    $,$$,isoToday,stamp,uid,WEEKDAYS,MONTH_WEEK_OPTIONS,monthWeekLabel,
    occurrenceAfterCompletionDue,occurrenceCompletedKeys,saveLocal,renderOccurrences,
    renderPlanner,renderWeekly,toast,refreshColorPalettes,
  });
  const {
    occurrenceInstanceToggle,moveOccurrenceToDate,buildOccurrenceOptions,updateOccurrenceForm,
    openOccurrenceDialog,saveOccurrence,deleteOccurrence,
  }=occurrencesActions;
  let selectedWeekDate = isoToday();
  let selectedWeeklyView = 'days';
  let selectedMonthlyMonth = isoToday().slice(0,7);
  let selectedMonthlyView = 'weeks';
  let selectedRegistriesView = 'trackers';
  let selectedSettingsView = 'views';
  let selectedRecordTypeCategory = '';
  let selectedRecordTypeView = 'cards';
  let recordTypeSort = { key: 'name', dir: 'asc' };
  let selectedRecordLinkedView = 'cards';
  let recordLinkedSort = { key: 'name', dir: 'asc' };
  let recordDirectorySearch = '';
  let recordTypeSearch = '';
  let recordLinkedSearch = '';
  let selectedTaskWeekDate = isoToday();
  let selectedTaskMonth = isoToday().slice(0,7);
  let selectedTaskYear = Number(isoToday().slice(0,4));
  let selectedTaskManageView = 'cards';
  let taskManageSort = { key: 'name', dir: 'asc' };
  let taskAnnualMonthlyHidden = false;
  const annualHiddenMonths={tasks:new Set(),actions:new Set(),occurrences:new Set(),anchors:new Set()};
  let selectedSummaryMonth = isoToday().slice(0,7);
  let selectedSummaryView = 'summary';
  let selectedEsmaltesMonth = '';
  let selectedMedidasPeriod = 'all';
  let selectedMedidasMode = 'daily';
  let selectedMedidaKey = 'cintura';
  let selectedMedidasView = 'graficos';
  let medidasSearch = '';
  let medidasAutoPullAt = 0;
  let selectedActionMonth = isoToday().slice(0,7);
  let selectedActionWeekDate = isoToday();
  let actionView = 'annual';
  let hideCompletedActions = false;
  let studyView = 'annual';
  let hideCompletedStudies = false;
  let hideCompletedLeisure = false;
  let ignoreStudyClickUntil = 0;
  let ignoreLeisureClickUntil = 0;
  let selectedStudyMonth = isoToday().slice(0,7), selectedStudyWeekDate = isoToday();
  const { studyActions, studyCard, renderStudies } = window.AncoraStudies.createStudies({
    getState: () => state,
    getView: () => ({ view: studyView, hideCompleted: hideCompletedStudies, month: selectedStudyMonth, week: selectedStudyWeekDate }),
    isoToday, weekDates, fmtDate, escapeHTML, monthWeekLabel, MONTH_WEEK_OPTIONS,
    actionIsScheduled, actionMonth, actionWeek, actionParent,
    renderCatalogSchedule, $, $$,
  });
  let leisureView = 'annual';
  let selectedLeisureMonth = isoToday().slice(0,7), selectedLeisureWeekDate = isoToday();
  let selectedOccurrenceMonth = isoToday().slice(0,7);
  let selectedOccurrenceWeekDate = isoToday();
  let occurrenceView = 'annual';
  let occurrenceListSort = { key: 'schedule', dir: 'asc' };
  let actionListSort = { key: 'due', dir: 'asc' };
  let renderedCalendarDate = isoToday();
  let renderedNotesDate = '';
  let anchorView = 'day';
  let selectedAnchorArea='',selectedAnchorSchedule='';
  let selectedAnchorDate=isoToday(),selectedAnchorWeekDate=isoToday(),selectedAnchorMonth=isoToday().slice(0,7),selectedAnchorYear=Number(isoToday().slice(0,4));
  const openManageRoutines = new Set();
  const openManageTasks = new Set();
  const openTaskHistoryDates = new Set();
  let activeRoutineId = null;
  let activeRoutineDate = null;
  let activeTaskId = null;
  let activeTaskDate = null;
  let activeOccurrenceId = null;
  let activeOccurrenceDate = '';
  let activeOccurrenceKey = '';
  let activeActionId = null;
  let activeLeisureId = null;
  let lastLeisureAutoComplete = null;
  let leisureListFilter = { search: '', status: '', type: '' };
  let leisureListSort = { key: 'title', dir: 'asc' };
  let currentSection = 'timeline';
  let taskFocusOriginSection = 'planner';
  let supabaseClient = null, session = null, syncTimer = null, saving = false, saveAgain = false, recoveryMode = false, pendingRecovery = false;
  let syncKind = 'offline', syncMessage = 'Somente neste aparelho', localRevision = 0, lastAutoSyncAt = 0;

  function setStorageNotice(message){
    storageNotice=message||'';
    const box=document.getElementById('storage-alert'),text=document.getElementById('storage-alert-text');
    if(!box||!text)return;
    text.textContent=storageNotice;
    box.classList.toggle('hidden',!storageNotice);
  }
  function preserveUnreadableState(stored){
    if(!stored?.raw)return false;
    return storageApi.copyRaw(localStorage,STORAGE_KEY,CORRUPT_KEY);
  }
  function loadState() {
    const stored=readStoredState();
    if(stored.status==='recovered'){
      const normalized=ensurePlannerData(normalizeSeedItemIds(stored.data));
      try{
        preserveUnreadableState(stored);
        writeStoredState(normalized,{skipBackup:true});
        localStorage.setItem(PENDING_KEY,'local');
        setStorageNotice('Os dados principais não puderam ser lidos. O Âncora abriu a última cópia de segurança e vai sincronizá-la novamente.');
      }catch(error){
        storageReadOnly=true;
        setStorageNotice('Os dados principais não puderam ser lidos e a cópia de segurança não pôde ser regravada. Evite editar até recarregar a página.');
      }
      return normalized;
    }
    if(stored.status==='ok'&&storageApi.stateLooksValid(stored.data)){
      const needsUpgrade=plannerNeedsUpgrade(stored.data);
      const normalized=ensurePlannerData(normalizeSeedItemIds(stored.data));
      try{writeStoredState(normalized);if(needsUpgrade)localStorage.setItem(PENDING_KEY,'local');}
      catch(error){console.warn('Não foi possível regravar o estado normalizado.',error);}
      return normalized;
    }
    if(stored.status==='error'||stored.status==='ok'){
      if(stored.code==='COMPRESSOR_UNAVAILABLE'){
        storageReadOnly=true;
        setStorageNotice('Seus dados continuam salvos, mas o compactador não carregou. Recarregue a página antes de editar para não sobrescrever o histórico.');
        return ensurePlannerData(makeSeed());
      }
      const preserved=preserveUnreadableState(stored);
      if(!preserved){
        storageReadOnly=true;
        setStorageNotice('Os dados salvos não puderam ser lidos nem preservados. O app está em modo somente leitura para evitar perda maior. Recarregue a página ou libere espaço no navegador.');
        return ensurePlannerData(makeSeed());
      }
      const fresh=ensurePlannerData(makeSeed());
      try{
        writeStoredState(fresh,{skipBackup:true});
        localStorage.setItem(PENDING_KEY,'local');
        setStorageNotice('Os dados anteriores não puderam ser lidos. Uma cópia foi preservada neste navegador e o app abriu com dados novos. Se você usa sincronização, os dados da nuvem serão mesclados.');
      }catch(error){
        storageReadOnly=true;
        setStorageNotice('Os dados anteriores não puderam ser lidos e não foi possível gravar um estado novo. O app está em modo somente leitura.');
      }
      return fresh;
    }
    const fresh = ensurePlannerData(makeSeed());
    try { writeStoredState(fresh); localStorage.setItem(PENDING_KEY,'local'); }
    catch(error){
      storageReadOnly=true;
      setStorageNotice('Não foi possível gravar os dados iniciais. Verifique o espaço disponível no navegador.');
    }
    return fresh;
  }
  function monthlyWeekHeader(monthKey,week){const [start,end]=monthWeekRange(monthKey,week),key=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;return `<th scope="col" class="monthly-week monthly-week-${week}"><button type="button" class="monthly-week-link" data-open-month-week="${key(start)}"><span class="monthly-week-pill">${monthWeekLabel(week).toLowerCase()}</span><small>${escapeHTML(fmtDate(key(start),{day:'numeric',month:'short'}))} a ${escapeHTML(fmtDate(key(end),{day:'numeric',month:'short'}))}</small></button></th>`;}
  function dayIsScheduled(routine, date) {
    if (routine.deleted) return false;
    if (routine.startDate && date < routine.startDate) return false;
    if (routine.endDate && date > routine.endDate) return false;
    if(routine.scheduleType==='week')return Array.isArray(routine.monthWeeks)&&routine.monthWeeks.length>0&&routine.monthWeeks.some(week=>monthWeekMatches(week,date));
    if(routine.scheduleType==='month')return Array.isArray(routine.scheduledMonths)&&routine.scheduledMonths.includes(Number(date.slice(5,7)));
    if(routine.scheduleType&&routine.scheduleType!=='day')return false;
    return (routine.weekdays || []).includes(safeDate(date).getDay());
  }
  function dailyViewOfGroup(group){return state.dailyViews?.[group]?.view==='primary'?'primary':'secondary';}
  function groupInWeeklyDays(group){const view=state.dailyViews?.[group];return typeof view?.weeklyDays==='boolean'?view.weeklyDays:view?.weekly!==false;}
  function groupInWeeklyGroups(group){const view=state.dailyViews?.[group];return typeof view?.weeklyGroups==='boolean'?view.weeklyGroups:view?.weekly!==false;}
  function groupInTimeline(group){return state.dailyViews?.[group]?.timeline!==false;}
  function groupInMonthly(group){return state.dailyViews?.[group]?.monthly!==false;}
  function groupInMonthlyWeeks(group){const view=state.dailyViews?.[group];return typeof view?.monthlyWeeks==='boolean'?view.monthlyWeeks:view?.monthly!==false;}
  const ACTION_HISTORY_LIMIT=30;
  function ensureDay(date) {
    const isNew=!state.history[date];
    if (isNew) state.history[date] = {routines:{}, finalized:false, updatedAt:stamp()};
    const day = state.history[date];
    if (!day.routines) day.routines = {};
    if (!day.excludedRoutines) day.excludedRoutines = {};
    if(isNew||date>=isoToday())reconcileDay(date,day,state.routines,isNew);
    return day;
  }
  function reconcileDay(date,day,routines,includePast=false){
    if(day.finalized||(!includePast&&date<isoToday()))return false;
    const scheduled=new Map(routines.filter(routine=>dayIsScheduled(routine,date)).map(routine=>[routine.id,routine]));
    const now=stamp();let changed=false;
    for(const id of Object.keys(day.routines||{}))if(!scheduled.has(id)||day.excludedRoutines?.[id]){delete day.routines[id];changed=true;}
    for(const [id,routine] of scheduled){
      if(day.excludedRoutines?.[id])continue;
      let snapshot=day.routines[id];
      if(!snapshot){snapshot={routineId:id,items:[]};day.routines[id]=snapshot;changed=true;}
      for(const [key,value] of Object.entries({name:routine.name,description:routine.description||'',icon:routine.icon,color:routine.color,scheduledTime:routine.scheduledTime||'',durationMinutes:routine.durationMinutes||45})){
        if(snapshot[key]!==value){snapshot[key]=value;changed=true;}
      }
      const previous=new Map((snapshot.items||[]).map(item=>[item.id,item]));
      const items=routine.items.filter(item=>item.active!==false).map(item=>{
        const old=previous.get(item.id);
        return old?{...old,label:item.label,description:item.description||''}:{id:item.id,label:item.label,description:item.description||'',done:false,touched:false,changedAt:now};
      });
      if(JSON.stringify(snapshot.items)!==JSON.stringify(items)){snapshot.items=items;changed=true;}
    }
    if(changed)day.updatedAt=now;
    return changed;
  }
  let scheduledLocalSaveTimer = null;
  function flushScheduledLocalSave(){
    if(!scheduledLocalSaveTimer)return;
    clearTimeout(scheduledLocalSaveTimer);
    scheduledLocalSaveTimer=null;
    saveLocal();
  }
  function scheduleLocalSave(delay=450){
    clearTimeout(scheduledLocalSaveTimer);
    scheduledLocalSaveTimer=setTimeout(()=>{scheduledLocalSaveTimer=null;saveLocal();},delay);
  }
  function saveLocal() {
    if(scheduledLocalSaveTimer){clearTimeout(scheduledLocalSaveTimer);scheduledLocalSaveTimer=null;}
    resetPostponedOriginsCache();
    localRevision++;
    if(storageReadOnly){
      toast(storageNotice||'O armazenamento está em modo somente leitura. Recarregue a página antes de editar.');
      return;
    }
    try { writeStoredState(state); localStorage.setItem(PENDING_KEY,session?.user?.id||'local'); }
    catch(error){
      if(error?.code==='COMPRESSOR_UNAVAILABLE'){
        storageReadOnly=true;
        setStorageNotice('O compactador não está disponível. O app entrou em modo somente leitura para não sobrescrever o histórico. Recarregue a página.');
        toast('Não foi possível salvar: o compactador não carregou. Recarregue a página.');
        return;
      }
      toast('O armazenamento deste navegador está cheio. Exporte seu histórico para guardar uma cópia.');
    }
    setSyncStatus(session?.user?'syncing':'offline',session?.user?'Alterações aguardando sincronização...':'Dados neste aparelho');
    scheduleSync();
  }
  function mutateDay(fn) {
    const date=activeRoutineDate||selectedDate,day = ensureDay(date); fn(day); day.updatedAt = stamp(); saveLocal(); renderDay(); renderPlanner(); renderWeekly(); renderSummary(); renderFocusRoutine();
  }
  function renderDateHeader() {
    $('#selected-date').value = selectedDate;
    $('#routine-weekday').textContent=fmtDate(selectedDate,{weekday:'long'});
    const d = safeDate(selectedDate), today = isoToday();
    $('#today-label').textContent = selectedDate === today ? 'UM PONTO DE APOIO PARA O SEU DIA' : fmtDate(selectedDate).toLocaleUpperCase('pt-BR');
    $('#greeting').textContent = selectedDate === today ? 'Um passo de cada vez.' : fmtDate(selectedDate, {day:'numeric',month:'long'});
    $('#today-button').classList.toggle('hidden', selectedDate === today);
    renderDayStatus('#routine-day-status',selectedDate,'routines');
  }
  function renderProgress() {
    const day = ensureDay(selectedDate), items = Object.values(day.routines).flatMap(r=>r.items);
    const done = items.filter(i=>i.done).length, pct = items.length ? Math.round(done/items.length*100) : 0;
    $('#progress-value').textContent = `${pct}%`;
    $('#progress-label').textContent = items.length ? `${done} de ${items.length} passos concluídos` : 'Seu progresso';
    $('#progress-bar').style.width = `${pct}%`;
    $('#finish-day').textContent = day.finalized ? 'Rotinas concluídas ✓' : 'Concluir rotinas';
    $('#finish-day').disabled = day.finalized;
  }
  function renderDay() {
    renderDateHeader();
    const day = ensureDay(selectedDate), list = $('#routine-list');
    const routines = Object.values(day.routines).sort((a,b)=>{
      const aTime=a.scheduledTime||'99:99',bTime=b.scheduledTime||'99:99';
      return aTime.localeCompare(bTime);
    });
    $('#empty-day').classList.toggle('hidden', routines.length>0);
    list.innerHTML = routines.map(r => {
      const done=r.items.filter(i=>i.done).length, total=r.items.length;
      return `<article class="routine-card" style="--routine-color:${escapeHTML(r.color)}">
        <button class="routine-card-head" data-open-routine="${escapeHTML(r.routineId)}"><span class="routine-icon">${escapeHTML(r.icon)}</span><span class="routine-title"><strong>${escapeHTML(r.name)}</strong><small>${r.scheduledTime?`${escapeHTML(r.scheduledTime)} · `:''}${done} de ${total} passos</small></span></button>
        <div class="routine-card-actions"><button type="button" class="routine-remove-day" data-remove-routine-day="${escapeHTML(r.routineId)}">Remover deste dia</button></div>
      </article>`;
    }).join('');
    renderProgress();
  }
  function renderFocusRoutine() {
    if(!activeRoutineId)return;
    const date=activeRoutineDate||selectedDate,day=ensureDay(date),routine=day.routines[activeRoutineId];
    if(!routine){$('#routine-focus-dialog').close();return;}
    const done=routine.items.filter(item=>item.done).length,total=routine.items.length;
    const focus=$('#routine-focus-dialog');focus.style.setProperty('--routine-color',routine.color);
    $('#focus-date').textContent=fmtDate(date).toLocaleUpperCase('pt-BR');
    $('#focus-routine-icon').textContent=routine.icon;
    $('#focus-routine-name').textContent=routine.name;
    $('#focus-routine-count').textContent=`${routine.scheduledTime?`${routine.scheduledTime} · `:''}${done} de ${total} passos concluídos`;
    $('#focus-routine-description').textContent=routine.description||'';
    $('#focus-routine-description').classList.toggle('hidden',!routine.description);
    $('#focus-progress-bar').style.width=`${total?done/total*100:0}%`;
    $('#focus-steps').innerHTML=routine.items.map(item=>`<label class="focus-step ${item.done?'is-done':''}"><input type="checkbox" data-focus-item="${escapeHTML(item.id)}" ${item.done?'checked':''} ${day.finalized?'disabled':''}><span class="focus-check"></span><span class="focus-step-copy"><span>${escapeHTML(item.label)}</span>${item.description?`<small>${escapeHTML(item.description)}</small>`:''}</span></label>`).join('');
  }
  function openFocusRoutine(id,date=selectedDate) {
    if(!ensureDay(date).routines[id])return;
    activeRoutineId=id;activeRoutineDate=date;renderFocusRoutine();$('#routine-focus-dialog').showModal();
  }
  function renderManage() {
    const routines=state.routines.filter(r=>!r.deleted).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
    $('#manage-list').innerHTML = routines.length ? routines.map(r=>{
      const items=r.items.filter(item=>item.active!==false),expanded=openManageRoutines.has(r.id);
      return `<article class="manage-card${expanded?' is-open':''}" style="--routine-color:${escapeHTML(r.color)}"><div class="manage-card-main"><span class="routine-icon">${escapeHTML(r.icon)}</span><div class="manage-info"><strong>${escapeHTML(r.name)}</strong><small>${r.scheduledTime?`${escapeHTML(r.scheduledTime)} · `:''}${items.length} passos · ${r.weekdays.length===7?'todos os dias':r.weekdays.length===5&&r.weekdays.includes(1)&&r.weekdays.includes(5)?'dias úteis':r.weekdays.length===2&&r.weekdays.includes(0)&&r.weekdays.includes(6)?'fim de semana':r.weekdays.map(d=>WEEKDAYS[d]).join(', ')}</small></div><button type="button" class="manage-toggle" data-manage-toggle="${escapeHTML(r.id)}" aria-expanded="${expanded}" aria-controls="manage-steps-${escapeHTML(r.id)}" aria-label="${expanded?'Ocultar':'Mostrar'} passos de ${escapeHTML(r.name)}">▾</button><button type="button" class="small-edit" data-edit="${escapeHTML(r.id)}">Editar</button></div><div id="manage-steps-${escapeHTML(r.id)}" class="manage-step-list${expanded?'':' hidden'}"><ol>${items.map(item=>`<li>${escapeHTML(item.label)}</li>`).join('')}</ol></div></article>`;
    }).join('') : '<div class="empty-state"><span>✦</span><h3>Suas rotinas começam aqui</h3><p>Crie uma rotina que combine com seu dia.</p></div>';
  }
  function renderHistory() {
    const days=Object.keys({...state.history,...(state.dayNotes||{})}).filter(date=>Object.values(state.history[date]?.routines||{}).length||state.dayNotes?.[date]?.text?.trim()).sort((a,b)=>b.localeCompare(a));
    $('#history-list').innerHTML = days.length ? days.map(date=>{
      const day=state.history[date], items=Object.values(day?.routines||{}).flatMap(r=>r.items||[]), done=items.filter(i=>i.done).length, pct=items.length?Math.round(done/items.length*100):0;
      const stats=items.length?`<span class="history-stat"><strong>${done}/${items.length}</strong><small>passos concluídos</small></span><span class="history-meter"><i style="width:${pct}%"></i></span><span class="history-percent">${pct}%</span>`:`<span class="history-stat"><strong>Anotação</strong><small>sem passos registrados</small></span><span class="history-meter"><i style="width:0%"></i></span><span class="history-percent">—</span>`;
      return `<button class="history-card${date<isoToday()&&dayStatus(date).routinePending?' is-incomplete':''}" data-history-date="${date}"><span class="history-date"><strong>${escapeHTML(fmtDate(date,{day:'numeric'}))}</strong><small>${escapeHTML(fmtDate(date,{weekday:'long',month:'long'}))}</small></span>${stats}<span class="history-arrow">→</span></button>`;
    }).join('') : '<div class="empty-state"><span>♡</span><h3>Seu histórico vai aparecer aqui</h3><p>Comece uma rotina e seus passos ficam registrados por dia.</p></div>';
  }
  function overdueActions(date=selectedDate){
    const cutoff=date<isoToday()?date:isoToday();
    return state.actions.filter(action=>!action.deleted&&!action.completed&&!action.study&&!action.leisure&&!action.backlog&&actionDueDate(action)&&actionDueDate(action)<cutoff).sort((a,b)=>actionDueDate(a).localeCompare(actionDueDate(b))||a.title.localeCompare(b.title,'pt-BR'));
  }
  function renderTaskReviewLegacy(){
    const filters=$('#task-review-filters');if(filters&&!$('#task-review-search'))filters.insertAdjacentHTML('afterbegin','<label>Buscar tarefa<input id="task-review-search" class="text-input" type="search" placeholder="Nome da tarefa"></label>');
    const all=taskReviewOccurrences(),search=($('#task-review-search')?.value||'').trim().toLocaleLowerCase('pt-BR'),frequency=$('#task-review-frequency').value,statusFilter=$('#task-review-status').value,closed=status=>status!=='open',visible=all.filter(item=>{const matchesStatus=!statusFilter||statusFilter==='closed'?(!statusFilter||closed(item.status)):item.status===statusFilter;const matchesSearch=!search||String(item.task.name||'').toLocaleLowerCase('pt-BR').includes(search);return(!frequency||item.task.frequency===frequency)&&matchesStatus&&matchesSearch;});
    const openCount=all.filter(item=>item.status==='open').length,closedCount=all.length-openCount;$('#task-review-summary').innerHTML=`<article><span>ABERTAS</span><strong>${openCount}</strong></article><article><span>FECHADAS</span><strong>${closedCount}</strong></article><article><span>OCORRÊNCIAS</span><strong>${all.length}</strong></article>`;
    const labels={open:'Aberta',completed:'Concluída','not-realized':'Não realizada',postponed:'Adiada',canceled:'Cancelada'},groups=new Map();for(const item of visible){const key=item.task.frequency||'weekly';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}
    $('#task-review-list').innerHTML=visible.length?[...groups].map(([frequency,items])=>`<section class="task-review-group"><h3>${TASK_FREQUENCY_PLURAL[frequency]||taskFrequencyLabel(frequency)}</h3>${items.map(({date,id,task,status})=>`<article class="task-review-card is-${status}" data-review-date="${date}" data-review-task="${escapeHTML(id)}"><span class="task-review-icon">${escapeHTML(task.icon||'✓')}</span><div class="task-review-copy"><strong>${escapeHTML(task.name)}</strong><small>Prevista para ${escapeHTML(fmtDate(date,{weekday:'short',day:'numeric',month:'short',year:'numeric'}))}${task.reviewStatus==='postponed'&&task.postponedTo?` · adiada para ${escapeHTML(fmtDate(task.postponedTo,{day:'numeric',month:'short',year:'numeric'}))}`:''}</small></div><span class="task-review-status">${labels[status]}</span><div class="task-review-actions">${status==='open'?'<button type="button" data-review-action="complete">Concluir</button><button type="button" data-review-action="not-realized">Não realizada</button><button type="button" data-review-action="postpone">Adiar</button><button type="button" data-review-action="cancel">Cancelar</button>':'<button type="button" data-review-action="reopen">Reabrir</button>'}</div></article>`).join('')}</section>`).join(''):'<div class="empty-state"><span>✓</span><h3>Nenhuma ocorrência encontrada</h3><p>Altere os filtros ou o período da revisão.</p></div>';
  }
  function taskOccurrenceInfo(task){
    if(!task)return null;
    const status=taskOccurrenceStatus(task);
    const blockStatus=status!=='postponed'&&status!=='canceled'&&task.kind==='block'&&!taskIsConsultation(task)?blockStatusOf(task):'';
    const labels={completed:'Concluída','not-realized':'Não realizada',postponed:'Adiada',canceled:'Cancelada'};
    return {status,blockStatus,label:blockStatus?blockStatusLabel(blockStatus):labels[status]||'Pendente'};
  }
  function taskOccurrenceInfoClass(info){return info?info.blockStatus?`is-block-${info.blockStatus}`:`is-${info.status}`:'';}
  function postponedDestinationInfo(task){
    if(!task||task.reviewStatus!=='postponed'||!task.postponedTo)return null;
    const targetTask=state.taskHistory[task.postponedTo]?.tasks?.[task.taskId||task.id];
    return targetTask?taskOccurrenceInfo(targetTask):{status:'open',blockStatus:'',label:'Pendente'};
  }
  function taskPostponementBadge(task,date){
    if(!task)return'';
    if(task.reviewStatus==='postponed'&&task.postponedTo){
      const destination=postponedDestinationInfo(task),statusBadge=destination?`<span class="task-postponed-status ${taskOccurrenceInfoClass(destination)}">${escapeHTML(destination.label)}</span>`:'';
      const label=`Adiada para ${fmtDate(task.postponedTo)}${destination?` · ${destination.label}`:''}`;
      return `<span class="task-postponed-badge is-out" title="${escapeHTML(label)}" aria-label="${escapeHTML(label)}">→ ${escapeHTML(fmtDate(task.postponedTo,{day:'2-digit',month:'2-digit'}))}</span>${statusBadge}`;
    }
    const history=taskPostponementHistory(task,date),last=history[history.length-1];
    if(last&&last.to===date){
      const label=`Adiada de ${fmtDate(last.from)}`;
      return `<span class="task-postponed-badge is-in" title="${escapeHTML(label)}" aria-label="${escapeHTML(label)}">← ${escapeHTML(fmtDate(last.from,{day:'2-digit',month:'2-digit'}))}</span>`;
    }
    return '';
  }
  function postponeTaskOccurrence(date,id){
    const day=ensureTaskDay(date),task=day.tasks[id];if(!task)return false;
    if(day.finalized){toast('Este dia já foi concluído e não pode mais ser alterado.');return false;}
    const suggested=new Date(safeDate(date));suggested.setDate(suggested.getDate()+7);
    const keyOf=value=>`${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`;
    while(keyOf(suggested)<isoToday())suggested.setDate(suggested.getDate()+7);
    const target=prompt('Para qual data deseja adiar?',keyOf(suggested));
    if(!target||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(target))return false;
    const targetDay=ensureTaskDay(target);
    if(targetDay.finalized){toast('A data escolhida já foi concluída e não pode receber tarefas.');return false;}
    const now=stamp(),history=[...(task.postponements||[]),{from:date,to:target,at:now}];
    task.done=false;task.doneTouched=true;task.reviewStatus='postponed';task.postponedTo=target;task.postponements=history;task.doneChangedAt=now;task.reviewChangedAt=now;day.updatedAt=now;
    const existing=targetDay.tasks[id];
    if(!existing)targetDay.tasks[id]={...structuredClone(task),done:false,doneTouched:false,reviewStatus:'',postponedTo:'',postponements:history,manualOccurrence:true,originalDate:date,items:(task.items||[]).map(item=>({...item,done:false,touched:false}))};
    else existing.postponements=history;
    targetDay.updatedAt=now;saveLocal();return true;
  }
  function undoPostponement(date,id){
    const day=ensureTaskDay(date),task=day.tasks[id];if(!task)return false;
    if(day.finalized){toast('Este dia já foi concluído e não pode mais ser alterado.');return false;}
    if(task.postponedTo){
      const target=task.postponedTo,targetDay=state.taskHistory[target],targetTask=targetDay?.tasks?.[id];
      if(targetDay?.finalized){toast('A data de destino já foi concluída e não pode mais ser alterada.');return false;}
      if(targetTask?.postponedTo){toast('Desfaça primeiro o adiamento mais recente desta ocorrência.');return false;}
      const registered=targetTask&&taskIsRegistered(targetTask);
      const message=registered?`A ocorrência de ${fmtDate(target)} já tem registro. Cancelar o adiamento vai removê-la e reabrir ${fmtDate(date)}. Continuar?`:`Cancelar o adiamento? ${fmtDate(date)} voltará a ficar pendente e a ocorrência de ${fmtDate(target)} será removida.`;
      if(!confirm(message))return false;
      if(targetDay&&targetTask){delete targetDay.tasks[id];targetDay.updatedAt=stamp();}
      task.reviewStatus='';task.postponedTo='';task.doneTouched=false;task.done=false;task.doneChangedAt=stamp();
      const history=(task.postponements||[]).slice();if(history.length&&history[history.length-1].to===target)history.pop();
      if(history.length)task.postponements=history;else delete task.postponements;
      day.updatedAt=stamp();saveLocal();return true;
    }
    const history=taskPostponementHistory(task,date).slice(),last=history[history.length-1];
    if(!last||last.to!==date){toast('Esta ocorrência não foi adiada.');return false;}
    const originDay=ensureTaskDay(last.from),originTask=originDay.tasks[id];
    if(!originTask){toast('A ocorrência original não foi encontrada.');return false;}
    if(originDay.finalized){toast('A data de origem já foi concluída e não pode mais ser alterada.');return false;}
    if(originTask.postponedTo!==date){toast('A ocorrência original já foi alterada. Abra a data de origem para desfazer.');return false;}
    if(!confirm(`Voltar esta ocorrência para ${fmtDate(last.from)}? A ocorrência em ${fmtDate(date)} será removida.`))return false;
    delete day.tasks[id];day.updatedAt=stamp();
    originTask.reviewStatus='';originTask.postponedTo='';originTask.doneTouched=false;originTask.done=false;originTask.doneChangedAt=stamp();
    const originHistory=(originTask.postponements||[]).slice();if(originHistory.length&&originHistory[originHistory.length-1].to===date)originHistory.pop();
    if(originHistory.length)originTask.postponements=originHistory;else delete originTask.postponements;
    originDay.updatedAt=stamp();saveLocal();return true;
  }
  function reviewTaskOccurrence(date,id,action){
    const day=ensureTaskDay(date),task=day.tasks[id];if(!task)return;
    if(day.finalized){toast('Este dia já foi concluído e não pode mais ser alterado.');return;}
    const now=stamp();
    if(action==='complete'){task.done=true;task.doneTouched=true;task.reviewStatus='completed';if(task.kind==='block')task.blockStatus='realized';for(const item of task.items||[]){item.done=true;item.touched=true;item.changedAt=now;}}
    if(action==='not-realized'){task.done=false;task.doneTouched=true;task.reviewStatus='not-realized';if(task.kind==='block')task.blockStatus='not-realized';}
    if(action==='cancel'){task.done=false;task.doneTouched=true;task.reviewStatus='canceled';}
    if(action==='reopen'){task.done=false;task.doneTouched=false;task.reviewStatus='';task.blockStatus='';task.postponedTo='';}
    if(action==='postpone'){if(!postponeTaskOccurrence(date,id))return;}
    task.doneChangedAt=now;task.reviewChangedAt=now;day.updatedAt=now;saveLocal();renderTasks();renderTaskReview();renderPlanner();renderWeekly();renderTaskWeekly();renderTaskCalendar();renderSummary();toast('Ocorrência atualizada.');
  }
  function openTaskFocus(id,date=selectedDate,fromWeek=false){
    const task=ensureTaskDay(date).tasks[id];
    if(!task||!taskIsVisibleOnDay(task,date))return;
    activeTaskId=id;activeTaskDate=date;taskFocusOriginSection=currentSection;
    renderTaskFocus();$('#task-focus-dialog').showModal();
  }
  function mutateTaskDay(fn){
    const day=ensureTaskDay(activeTaskDate||selectedDate);if(day.finalized){toast('Este dia já foi concluído e não pode mais ser alterado.');renderTaskFocus();return;}fn(day);day.updatedAt=stamp();saveLocal();renderTasks();renderPlanner();renderWeekly();renderTaskWeekly();renderTaskCalendar();renderSummary();renderTaskFocus();
  }
  function orderedAreas(){return state.areas.filter(area=>!area.deleted).sort((a,b)=>(a.order??0)-(b.order??0)||a.name.localeCompare(b.name,'pt-BR'));}
  function scheduledRoutines(day){return Object.values(day.routines||{}).sort((a,b)=>(a.scheduledTime||'99:99').localeCompare(b.scheduledTime||'99:99'));}
  function dayStatus(date){
    const trackedDates=[...Object.entries(state.history).filter(([,day])=>Object.keys(day.routines||{}).length||day.finalized).map(([key])=>key),...Object.entries(state.taskHistory).filter(([date,day])=>Object.values(day.tasks||{}).some(task=>taskIsVisibleOnDay(task,date))).map(([key])=>key)];
    const firstTracked=trackedDates.sort()[0]||isoToday();
    if(date<firstTracked)return {routinePending:false,taskPending:false,hasRoutines:false,hasTasks:false,past:date<isoToday()};
    const routineDay=state.history[date],taskDay=state.taskHistory[date];
    const routines=routineDay?Object.values(routineDay.routines||{}):state.routines.filter(routine=>dayIsScheduled(routine,date));
    const tasks=(taskDay?Object.values(taskDay.tasks||{}):state.tasks.filter(task=>taskIsScheduled(task,date))).filter(task=>taskIsVisibleOnDay(task,date));
    const routinePending=routines.length>0&&!routineDay?.finalized;
    const taskPending=tasks.some(task=>!taskIsRegistered(task));
    return {routinePending,taskPending,hasRoutines:routines.length>0,hasTasks:tasks.length>0,past:date<isoToday()};
  }
  function renderDayStatus(selector,date,kind='both'){
    const status=dayStatus(date);
    const hasItems=kind==='routines'?status.hasRoutines:kind==='tasks'?status.hasTasks:status.hasRoutines||status.hasTasks;
    const hasPending=kind==='routines'?status.routinePending:kind==='tasks'?status.taskPending:status.routinePending||status.taskPending;
    const pending=status.past&&hasPending,complete=date<=isoToday()&&hasItems&&!hasPending;
    const element=$(selector);
    element.classList.toggle('hidden',!pending&&!complete);
    element.classList.toggle('is-complete',complete);
    element.textContent=pending?'Dia incompleto':complete?'Dia completo':'';
  }
  function renderNotes(){
    $('#planner-notes-date').textContent=fmtDate(selectedDate);
    const input=$('#planner-notes-input');
    if(renderedNotesDate!==selectedDate||document.activeElement!==input)input.value=state.dayNotes?.[selectedDate]?.text||'';
    renderedNotesDate=selectedDate;
  }
  function renderEntries(){
    const input=$('#planner-entries-input');
    if(document.activeElement!==input)input.value=state.globalEntries?.text||'';
  }
  function renderWeeklyNotes(dates){
    const label=`${fmtDate(dates[0],{day:'numeric',month:'short'})} a ${fmtDate(dates[6],{day:'numeric',month:'short',year:'numeric'})}`;
    $('#weekly-notes-range').textContent=label;$('#weekly-registry-range').textContent=label;
    const notes=$('#weekly-notes-input');if(document.activeElement!==notes)notes.value=state.weekNotes?.[dates[0]]?.text||'';
    const registry=$('#weekly-registry-input');if(document.activeElement!==registry)registry.value=state.weekRegistries?.[dates[0]]?.text||'';
  }
  function renderMonthlyNotes(monthKey){
    const label=fmtDate(`${monthKey}-01`,{month:'long',year:'numeric'});
    $('#monthly-notes-range').textContent=label;$('#monthly-registry-range').textContent=label;
    const notes=$('#monthly-notes-input');if(document.activeElement!==notes)notes.value=state.monthNotes?.[monthKey]?.text||'';
    const registry=$('#monthly-registry-input');if(document.activeElement!==registry)registry.value=state.monthRegistries?.[monthKey]?.text||'';
  }
  function renderTimeline(){
    const unscheduledOpen=$('#planner-timeline .timeline-unscheduled')?.open??true;
    const date=selectedDate,day=ensureDay(date),taskDay=ensureTaskDay(date),areas=orderedAreas();
    const areaById=new Map(areas.map(area=>[area.id,area]));
    const scheduledAnchors=state.anchors.filter(anchor=>areaById.has(anchor.areaId)&&areaById.get(anchor.areaId)?.timelineView!==false&&dayIsScheduled(anchor,date));
    const hasTime=entry=>/^\d{2}:\d{2}$/.test(entry.scheduledTime||'');
    const todayTheme=scheduledAnchors.filter(anchor=>anchor.areaId==='area-tema-do-dia'&&!hasTime(anchor));
    const scheduledRoutines=groupInTimeline('routines')?Object.values(day.routines||{}):[];
    const taskGroup=task=>task.kind==='block'?'blocks':taskIsConsultation(task)?'consultations':taskFrequencyGroup(task.frequency);
    const visibleTasks=Object.values(taskDay.tasks||{}).filter(task=>taskIsVisibleOnDay(task,date)&&groupInTimeline(taskGroup(task)));
    const scheduledActions=groupInTimeline('actions')?state.actions.filter(action=>actionAppearsOnDay(action,date)):[];
    const scheduledStudies=groupInTimeline('studies')?state.actions.filter(action=>action.study&&actionIsScheduled(action,date)):[];
    const scheduledLeisure=groupInTimeline('leisure')?state.actions.filter(action=>action.leisure&&leisureIsScheduled(action,date)):[];
    const timed=[...scheduledRoutines.map(routine=>({...routine,type:'routine',id:routine.routineId})),...visibleTasks.map(task=>({...task,type:'task',id:task.taskId})),...scheduledAnchors.map(anchor=>({...anchor,type:'anchor',name:anchor.title,color:areaById.get(anchor.areaId)?.color||'#8eada8'})),...scheduledActions.map(action=>({...action,type:'action',name:actionDisplayTitle(action)})),...scheduledStudies.map(action=>({...action,type:'study',name:actionDisplayTitle(action)})),...scheduledLeisure.map(action=>({...action,type:'leisure',name:leisureDisplayTitle(action)}))].filter(hasTime).sort((a,b)=>a.scheduledTime.localeCompare(b.scheduledTime));
    const untimedRoutines=scheduledRoutines.filter(routine=>!hasTime(routine));
    const untimedTasks=visibleTasks.filter(task=>!hasTime(task));
    const untimedActions=scheduledActions.filter(action=>!hasTime(action)),untimedStudies=scheduledStudies.filter(action=>!hasTime(action)),untimedLeisure=scheduledLeisure.filter(action=>!hasTime(action));
    const anchors=areas.filter(area=>area.id!=='area-tema-do-dia').map(area=>({area,entries:scheduledAnchors.filter(anchor=>anchor.areaId===area.id&&!hasTime(anchor))})).filter(group=>group.entries.length);
    const minutes=value=>Number(value.slice(0,2))*60+Number(value.slice(3,5));
    const isToday=date===isoToday(),now=new Date();
    const nowMinutes=now.getHours()*60+now.getMinutes();
    const startHour=Math.min(5,...timed.map(entry=>Math.floor(minutes(entry.scheduledTime)/60)),...(isToday?[Math.floor(nowMinutes/60)]:[]));
    const duration=entry=>Math.max(5,Math.min(480,Number(entry.durationMinutes)||45));
    const endHour=Math.max(isToday?24:23,...timed.map(entry=>Math.ceil((minutes(entry.scheduledTime)+duration(entry))/60)));
    const hourHeight=70,range=(endHour-startHour)*hourHeight;
    const lanes=[];
    const events=timed.map(entry=>{
      const start=minutes(entry.scheduledTime),lane=lanes.findIndex(end=>end<=start);
      const index=lane<0?lanes.length:lane;lanes[index]=start+duration(entry);
      return {...entry,lane:index,top:(start-startHour*60)/60*hourHeight,height:duration(entry)/60*hourHeight};
    });
    const markers=Array.from({length:endHour-startHour+1},(_,index)=>`<div class="timeline-hour" style="top:${index*hourHeight}px"><time>${String(startHour+index).padStart(2,'0')}:00</time></div>`).join('');
    const eventMarkup=events.map(entry=>{
      const style=`top:${entry.top}px;height:${Math.max(30,entry.height-4)}px;left:calc(75px + (100% - 85px) * ${entry.lane/Math.max(lanes.length,1)});width:calc((100% - 85px) * ${1/Math.max(lanes.length,1)} - 5px);--event-color:${escapeHTML(entry.color||'#7daaa1')}`;
      const content=`<time>${escapeHTML(entry.scheduledTime)}</time><span>${entry.icon?`${escapeHTML(entry.icon)} `:''}${escapeHTML(entry.name)}</span>`;
      return entry.type==='anchor'?`<div class="timeline-event timeline-anchor" style="${style}" title="${escapeHTML(entry.description||entry.name)}">${content}</div>`:`<button type="button" class="timeline-event timeline-${entry.type}${entry.kind==='block'?' timeline-block':''}" style="${style}" data-timeline-${entry.type}="${escapeHTML(entry.id)}">${content}</button>`;
    }).join('');
    const themeMarkup=todayTheme.length?`<div class="timeline-theme"><strong>Tema do dia</strong>${todayTheme.map(anchor=>`<span>${escapeHTML(anchor.icon)} ${escapeHTML(anchor.title)}</span>`).join('')}</div>`:'';
    const untimedGroups=[
      {label:'Rotinas',entries:untimedRoutines.map(entry=>`<button type="button" data-timeline-routine="${escapeHTML(entry.routineId)}">${entry.icon?`${escapeHTML(entry.icon)} `:''}${escapeHTML(entry.name)}</button>`)},
      {label:'Tarefas',entries:untimedTasks.filter(task=>task.kind!=='block').map(entry=>`<button type="button" data-timeline-task="${escapeHTML(entry.taskId)}">${entry.icon?`${escapeHTML(entry.icon)} `:''}${escapeHTML(entry.name)}</button>`)},
      {label:'Blocos',entries:untimedTasks.filter(task=>task.kind==='block').map(entry=>`<button type="button" data-timeline-task="${escapeHTML(entry.taskId)}">${entry.icon?`${escapeHTML(entry.icon)} `:''}${escapeHTML(entry.name)}</button>`)},
      ...anchors.map(({area,entries})=>({label:area.name,entries:entries.map(anchor=>`<span>${anchor.icon?`${escapeHTML(anchor.icon)} `:''}${escapeHTML(anchor.title)}</span>`)})),
      {label:'Ações',entries:untimedActions.map(action=>`<button type="button" data-timeline-action="${escapeHTML(action.id)}">${action.icon?`${escapeHTML(action.icon)} `:''}${escapeHTML(actionDisplayTitle(action))}</button>`)},
      {label:'Estudos',entries:untimedStudies.map(action=>`<button type="button" data-timeline-study="${escapeHTML(action.id)}">${action.icon?`${escapeHTML(action.icon)} `:''}${escapeHTML(actionDisplayTitle(action))}</button>`)},
      {label:'Lazer',entries:untimedLeisure.map(action=>`<button type="button" data-timeline-leisure="${escapeHTML(action.id)}">${action.icon?`${escapeHTML(action.icon)} `:''}${escapeHTML(leisureDisplayTitle(action))}</button>`)},
      {label:'Atividades de projetos',entries:groupInTimeline('project-occurrences')?projectOccurrenceEntriesForDate(selectedDate).map(entry=>projectOccurrenceCard(entry)):[]}
    ].filter(group=>group.entries.length);
    const unscheduled=untimedGroups.map(group=>`<div class="timeline-anchor-group"><strong>${escapeHTML(group.label)}</strong>${group.entries.join('')}</div>`);
    const untimedCount=untimedGroups.reduce((total,group)=>total+group.entries.length,0);
    const nowMarker=isToday?`<div class="timeline-now" style="top:${(nowMinutes-startHour*60)/60*hourHeight}px" aria-label="Horário atual ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}"><time>${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}</time></div>`:'';
    $('#planner-timeline').innerHTML=`${themeMarkup}${unscheduled.length?`<details class="timeline-unscheduled"${unscheduledOpen?' open':''}><summary>Sem horário · ${untimedCount} ${untimedCount===1?'item':'itens'}</summary><div>${unscheduled.join('')}</div></details>`:''}<div class="timeline-axis" style="height:${range}px" data-start-hour="${startHour}" data-hour-height="${hourHeight}">${markers}${eventMarkup}${nowMarker}</div>`;
  }
  function updateTimelineNow(){
    if(selectedDate!==isoToday()||!$('#timeline-workspace').classList.contains('active-workspace'))return;
    const axis=$('#planner-timeline .timeline-axis'),marker=axis?.querySelector('.timeline-now');
    if(!marker)return;
    const now=new Date(),time=`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    marker.style.top=`${(now.getHours()*60+now.getMinutes()-Number(axis.dataset.startHour)*60)/60*Number(axis.dataset.hourHeight)}px`;
    marker.setAttribute('aria-label',`Horário atual ${time}`);
    marker.querySelector('time').textContent=time;
  }
  function renderPlanner(){
    resetPostponedOriginsCache();
    $('#planner-date').value=selectedDate;
    $('#planner-date-label').textContent=fmtDate(selectedDate);
    $('#planner-weekday').textContent=fmtDate(selectedDate,{weekday:'long'});
    $('#planner-today').classList.toggle('hidden',selectedDate===isoToday());
    $('#timeline-date').value=selectedDate;
    $('#timeline-date-label').textContent=fmtDate(selectedDate);
    $('#timeline-weekday').textContent=fmtDate(selectedDate,{weekday:'long'});
    $('#timeline-today').classList.toggle('hidden',selectedDate===isoToday());
    $('#planner-secondary-date').value=selectedDate;
    $('#planner-secondary-date-label').textContent=fmtDate(selectedDate);
    $('#planner-secondary-weekday').textContent=fmtDate(selectedDate,{weekday:'long'});
    $('#planner-secondary-today').classList.toggle('hidden',selectedDate===isoToday());
    renderDayStatus('#planner-day-status',selectedDate);
    renderDayStatus('#planner-secondary-day-status',selectedDate);
    renderDayStatus('#timeline-day-status',selectedDate);
    const areas=orderedAreas(),day=ensureDay(selectedDate);
    const areaBlocks=new Map(areas.map(area=>{
      const anchors=state.anchors.filter(anchor=>anchor.areaId===area.id&&dayIsScheduled(anchor,selectedDate)).sort((a,b)=>(a.scheduledTime||'99:99').localeCompare(b.scheduledTime||'99:99')||a.title.localeCompare(b.title,'pt-BR'));
      return [area.id,`<section class="planner-block${area.id==='area-tema-do-dia'?' planner-theme':''}" style="--area-color:${escapeHTML(area.color)};--heading-ink:${plannerHeadingInk(area.color)}"><h2><button type="button" class="planner-block-link" data-anchor-area-link="${escapeHTML(area.id)}" aria-label="Ver a lista de âncoras do tipo ${escapeHTML(area.name)}"><span class="planner-heading-icon" aria-hidden="true">${AREA_ICONS[area.id]||'✦'}</span><span>${escapeHTML(area.name)}</span></button></h2><div class="planner-block-body">${anchors.length?anchors.map(anchor=>`<div class="planner-item"><span class="planner-item-icon">${escapeHTML(anchor.icon||'✦')}</span><div><strong>${escapeHTML(anchor.title)}</strong>${anchor.description?`<p>${escapeHTML(anchor.description)}</p>`:''}</div>${anchor.scheduledTime?`<time class="planner-anchor-time">${escapeHTML(anchor.scheduledTime)}</time>`:''}</div>`).join(''):'<p class="planner-empty">Nenhuma âncora neste dia.</p>'}</div></section>`];
    }));
    const primaryAreas=areas.filter(area=>area.dailyView!=='secondary');
    const secondaryAreas=areas.filter(area=>area.dailyView==='secondary');
    const blocksFor=selected=>({theme:selected.some(area=>area.id==='area-tema-do-dia')?areaBlocks.get('area-tema-do-dia'):'',other:selected.filter(area=>area.id!=='area-tema-do-dia').map(area=>areaBlocks.get(area.id)).join('')});
    const primaryBlocks=blocksFor(primaryAreas),secondaryBlocks=blocksFor(secondaryAreas);
    const routines=scheduledRoutines(day);
    const taskDay=ensureTaskDay(selectedDate);
    const overdue=overdueTaskOccurrences(selectedDate);
    const overdueWeek=overdueTaskOccurrencesInWeek(selectedDate);
    const overdueMonth=overdueTaskOccurrencesInMonth(selectedDate);
    const overdueActionEntries=overdueActions(selectedDate);
    const overdueOccurrenceEntries=occurrenceOverdueInstances(selectedDate);
    const routineBlock=view=>{const entries=dailyViewOfGroup('routines')===view?routines:[],complete=entries.length>0&&Boolean(day.finalized);return `<section class="planner-block planner-routines"><h2><button type="button" class="planner-block-link" data-open-routine-day><span class="planner-heading-icon" aria-hidden="true">☑</span><span>Rotinas do dia</span></button>${plannerDoneMark(complete)}</h2><div class="planner-block-body">${entries.length?entries.map(r=>{const total=(r.items||[]).length,done=(r.items||[]).filter(item=>item.done).length;return `<button type="button" class="planner-routine" data-planner-routine="${escapeHTML(r.routineId)}"><span>${escapeHTML(r.icon)}</span><strong>${escapeHTML(r.name)}</strong><small class="planner-routine-progress" aria-label="${done} de ${total} passos concluídos">${done}/${total}</small>${r.scheduledTime?`<time class="planner-routine-time">${escapeHTML(r.scheduledTime)}</time>`:''}</button>`;}).join(''):'<p class="planner-empty">Nenhuma rotina nesta visão.</p>'}</div></section>`;};
    const overdueTaskCard=(title,icon,entries)=>{
      if(!entries.length)return'';
      const groups=new Map();for(const item of entries){if(!groups.has(item.id))groups.set(item.id,{task:item.task,items:[]});groups.get(item.id).items.push(item);}
      const frequencyOrder=Object.keys(TASK_FREQUENCY_LABELS),groupRank=task=>task.kind==='block'?1:0,frequencyRank=task=>{const index=frequencyOrder.indexOf(task.frequency);return index<0?frequencyOrder.length:index;};
      const list=[...groups.values()].sort((a,b)=>groupRank(a.task)-groupRank(b.task)||frequencyRank(a.task)-frequencyRank(b.task)||a.task.name.localeCompare(b.task.name,'pt-BR'));
      return `<section class="planner-block planner-overdue"><h2><span class="planner-heading-icon" aria-hidden="true">${icon}</span><span>${escapeHTML(title)}</span><span class="planner-overdue-count" title="${list.length} ${list.length===1?'tarefa':'tarefas'} · ${entries.length} ${entries.length===1?'pendência':'pendências'}">${list.length}</span></h2><div class="planner-block-body">${list.map(({task,items})=>{const count=items.length,first=items[0],short=value=>fmtDate(value,{day:'2-digit',month:'2-digit'});const subtitle=count===1?`1 pendência em ${short(first.date)}`:`${count} pendências · desde ${short(first.date)}`;return `<details class="planner-overdue-item"><summary aria-label="${escapeHTML(task.name)} — ${count} ${count===1?'pendência':'pendências'}. Mostrar datas."><span class="planner-item-icon" aria-hidden="true">${escapeHTML(task.icon||'✓')}</span><span class="planner-overdue-copy"><strong>${escapeHTML(task.name)}</strong><small>${escapeHTML(subtitle)}</small></span><span class="planner-overdue-arrow" aria-hidden="true">⌄</span></summary><div class="planner-overdue-dates">${items.map(({date,id})=>`<button type="button" class="planner-overdue-date" data-open-task="${escapeHTML(id)}" data-task-overdue-date="${date}" title="${escapeHTML(fmtDate(date))}" aria-label="${escapeHTML(task.name)} — pendente em ${escapeHTML(fmtDate(date))}. Abrir tarefa.">${short(date)}</button>`).join('')}</div></details>`;}).join('')}</div></section>`;
    };
    const overdueBlock=view=>{
      if(dailyViewOfGroup('overdue')!==view)return'';
      return `${overdueTaskCard('Tarefas vencidas dia','⏰',overdue)}${overdueTaskCard('Tarefas vencidas semana','▤',overdueWeek)}${overdueTaskCard('Tarefas vencidas mês','▦',overdueMonth)}`;
    };
    const overdueActionBlock=view=>{
      const entries=dailyViewOfGroup('actions-overdue')===view?overdueActionEntries:[];if(!entries.length)return'';
      return `<section class="planner-block planner-block-actions planner-overdue-actions"><h2><button type="button" class="planner-block-link" data-open-action-week aria-label="Abrir Ações na visão semanal"><span class="planner-heading-icon" aria-hidden="true">⚑</span><span>Ações vencidas</span></button><span class="planner-overdue-count" title="${entries.length} ${entries.length===1?'ação vencida':'ações vencidas'}">${entries.length}</span></h2><div class="planner-block-body">${entries.map(action=>{const area=state.actionAreas.find(entry=>entry.id===action.areaId&&!entry.deleted),due=actionDueDate(action);return `<div class="planner-item planner-overdue-action${action.parentId?' is-subaction':''}"><span class="planner-item-icon" aria-hidden="true">${escapeHTML(action.icon||'✦')}</span><span class="planner-overdue-action-copy"><button type="button" class="planner-action-link" data-open-action="${escapeHTML(action.id)}">${escapeHTML(actionDisplayTitle(action))}</button><span class="planner-overdue-action-meta"><small class="planner-action-due">${escapeHTML(fmtDate(due,{day:'2-digit',month:'2-digit'}))}</small>${area?`<span class="planner-action-area-tag" style="--tag-color:${escapeHTML(area.color||'#dcebe7')};--tag-ink:${plannerHeadingInk(area.color)}">${escapeHTML(area.name)}</span>`:''}</span></span></div>`;}).join('')}</div></section>`;
    };
    const overdueOccurrenceBlock=view=>{
      const entries=dailyViewOfGroup('occurrences-overdue')===view?overdueOccurrenceEntries:[];if(!entries.length)return'';
      const groups=new Map();for(const entry of entries){if(!groups.has(entry.item.id))groups.set(entry.item.id,{item:entry.item,instances:[]});groups.get(entry.item.id).instances.push(entry);}
      const list=[...groups.values()].sort((a,b)=>a.instances[0].date.localeCompare(b.instances[0].date)||a.item.title.localeCompare(b.item.title,'pt-BR')),short=value=>fmtDate(value,{day:'2-digit',month:'2-digit'});
      return `<section class="planner-block planner-block-occurrences planner-overdue planner-overdue-occurrences"><h2><span class="planner-heading-icon" aria-hidden="true">◉</span><span>Acontecimentos vencidos</span><span class="planner-overdue-count" title="${list.length} ${list.length===1?'acontecimento':'acontecimentos'} · ${entries.length} ${entries.length===1?'pendência':'pendências'}">${list.length}</span></h2><div class="planner-block-body">${list.map(({item,instances})=>{const kind=OCCURRENCE_TYPES[item.type]||OCCURRENCE_TYPES.reminder,count=instances.length,first=instances[0],subtitle=count===1?`1 pendência em ${short(first.date)}`:`${count} pendências · desde ${short(first.date)}`;return `<details class="planner-overdue-item"><summary aria-label="${escapeHTML(item.title)} — ${count} ${count===1?'pendência':'pendências'}. Mostrar datas."><span class="planner-item-icon" aria-hidden="true">${escapeHTML(item.icon||kind.icon)}</span><span class="planner-overdue-copy"><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(subtitle)} · ${escapeHTML(kind.label)}</small></span><span class="planner-overdue-arrow" aria-hidden="true">⌄</span></summary><div class="planner-overdue-dates">${instances.map(instance=>`<button type="button" class="planner-overdue-date" data-open-occurrence="${escapeHTML(item.id)}" data-occurrence-date="${escapeHTML(instance.date)}" data-occurrence-key="${escapeHTML(instance.key)}" title="${escapeHTML(fmtDate(instance.date))}" aria-label="${escapeHTML(item.title)} — pendente em ${escapeHTML(fmtDate(instance.date))}. Abrir acontecimento.">${short(instance.date)}</button>`).join('')}</div></details>`;}).join('')}</div></section>`;
    };
    const actions=state.actions.filter(action=>actionAppearsOnDay(action,selectedDate)).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    const studies=state.actions.filter(action=>!action.deleted&&action.study&&action.schedule==='date'&&action.scheduledDate===selectedDate).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    const leisure=state.actions.filter(action=>!action.deleted&&action.leisure&&leisureIsScheduled(action,selectedDate)).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    const actionBlock=view=>{const entries=dailyViewOfGroup('actions')===view?actions:[];return entries.length?`<section class="planner-block planner-block-actions"><h2><span class="planner-heading-icon" aria-hidden="true">✦</span><span>Ações</span></h2><div class="planner-block-body">${entries.map(action=>{const area=state.actionAreas.find(entry=>entry.id===action.areaId&&!entry.deleted);return `<div class="planner-item planner-action-item${action.parentId?' is-subaction':''}${action.completed?' is-done':''}"><button type="button" class="planner-action-link" data-open-action="${escapeHTML(action.id)}">${escapeHTML(actionDisplayTitle(action))}</button>${area?`<span class="planner-action-area-tag" style="--tag-color:${escapeHTML(area.color||'#dcebe7')};--tag-ink:${plannerHeadingInk(area.color)}">${escapeHTML(area.name)}</span>`:''}</div>`;}).join('')}</div></section>`:'';};
    const studyBlock=view=>{const entries=dailyViewOfGroup('studies')===view?studies:[];return entries.length?`<section class="planner-block planner-block-studies"><h2><span class="planner-heading-icon">✎</span><span>Estudos</span></h2><div class="planner-block-body">${entries.map(action=>`<div class="planner-item planner-action-item${action.parentId?' is-subaction':''}${action.completed?' is-done':''}"><button type="button" class="planner-action-link" data-open-study="${escapeHTML(action.id)}">${escapeHTML(actionDisplayTitle(action))}</button></div>`).join('')}</div></section>`:'';};
    const leisureBlock=view=>{const entries=dailyViewOfGroup('leisure')===view?leisure:[];return entries.length?`<section class="planner-block planner-block-studies"><h2><span class="planner-heading-icon">♡</span><span>Lazer</span></h2><div class="planner-block-body">${entries.map(action=>{const status=leisureItemStatus(action);return `<div class="planner-item planner-action-item${action.parentId?' is-subaction':''}${status==='done'?' is-done':''}"><button type="button" class="planner-action-link" data-open-leisure="${escapeHTML(action.id)}">${escapeHTML(leisureDisplayTitle(action))}</button><span class="leisure-status-chip is-derived ${leisureStatusClass(status)}">${escapeHTML(leisureStatusLabel(action,status))}</span></div>`;}).join('')}</div></section>`:'';};
    const projectOccurrenceBlock=view=>{
      if(dailyViewOfGroup('project-occurrences')!==view)return'';
      const entries=projectOccurrenceEntriesForDate(selectedDate);if(!entries.length)return'';
      return `<section class="planner-block planner-project-occurrences"><h2><span class="planner-heading-icon" aria-hidden="true">◈</span><span>Atividades de projetos</span><span class="planner-overdue-count" title="${entries.length} ${entries.length===1?'atividade':'atividades'}">${entries.length}</span></h2><div class="planner-block-body">${entries.map(entry=>projectOccurrencePlannerRow(entry)).join('')}</div></section>`;
    };
    const habitBlock=view=>{const entries=dailyViewOfGroup('habits')===view?activeHabits():[];if(!entries.length)return'';return `<section class="planner-block planner-habits"><h2><span class="planner-heading-icon" aria-hidden="true">↻</span><span>Hábitos</span></h2><div class="planner-block-body">${entries.map(({project,task})=>{const done=habitDoneOn(task,selectedDate),future=selectedDate>isoToday(),progress=habitProgress(task,selectedDate.slice(0,7)),quantity=taskIsQuantityHabit(task),amount=quantity?habitQuantityAmount(task,selectedDate):0;return `<div class="planner-habit${done?' is-done':''}${quantity?' is-quantity':''}" style="--habit-color:${escapeHTML(projectAreaColor(project))}"><button type="button" class="planner-habit-toggle" data-toggle-habit="${escapeHTML(task.id)}" data-habit-project="${escapeHTML(project.id)}" data-habit-date="${selectedDate}" ${future?'disabled':''} aria-label="${quantity?(amount>0?'Editar':'Registrar'):(done?'Desmarcar':'Marcar')} ${escapeHTML(task.title)} em ${escapeHTML(fmtDate(selectedDate))}"><span class="planner-habit-check${quantity?' is-quantity':''}" aria-hidden="true">${quantity?(amount>0?escapeHTML(habitAmountLabel(amount)):'0'):done?'✓':''}</span></button><button type="button" class="planner-habit-open" data-open-habit="${escapeHTML(task.id)}" data-open-habit-month="${selectedDate.slice(0,7)}" data-project-id="${escapeHTML(project.id)}" aria-label="Abrir a tela do hábito ${escapeHTML(task.title)}" title="Abrir a tela do hábito"><span class="planner-habit-name">${escapeHTML(task.icon||'↻')} ${escapeHTML(task.title)}</span></button><button type="button" class="planner-habit-percent" data-toggle-habit="${escapeHTML(task.id)}" data-habit-project="${escapeHTML(project.id)}" data-habit-date="${selectedDate}" ${future?'disabled':''} aria-label="${quantity?(amount>0?'Editar':'Registrar'):(done?'Desmarcar':'Marcar')} ${escapeHTML(task.title)} em ${escapeHTML(fmtDate(selectedDate))}"><small>${progress.percent===null?'—':`${Math.round(progress.percent)}%`}</small></button></div>`;}).join('')}</div></section>`;};
    const occurrences=state.occurrences.filter(item=>occurrenceAppearsOn(item,selectedDate)&&occurrenceVisibleOnDate(item,selectedDate)).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    const occurrenceBlock=view=>{const entries=occurrences.filter(item=>dailyViewOfGroup(`occurrence-${item.type}`)===view);return entries.length?`<section class="planner-block planner-block-occurrences"><h2><span class="planner-heading-icon" aria-hidden="true">◉</span><span>Acontecimentos</span></h2><div class="planner-block-body">${entries.map(item=>{const kind=OCCURRENCE_TYPES[item.type]||OCCURRENCE_TYPES.reminder,completed=occurrenceCompletedOn(item,selectedDate);return `<div class="planner-item planner-action-item occurrence-planner-row${completed?' is-done':''}"><span class="planner-item-icon" aria-hidden="true">${escapeHTML(item.icon||kind.icon)}</span><button type="button" class="planner-action-link" data-open-occurrence="${escapeHTML(item.id)}" data-occurrence-date="${escapeHTML(selectedDate)}">${escapeHTML(item.title)}</button><span class="occurrence-type occurrence-type-${escapeHTML(item.type)}">${escapeHTML(kind.label)}</span>${item.consultative?'<span class="occurrence-status is-consultative">Consultivo</span>':''}</div>`;}).join('')}</div></section>`:'';};
    const plannerExtras=view=>`${dailyViewOfGroup('routines')===view?routineBlock(view):''}${dailyViewOfGroup('overdue')===view?overdueBlock(view):''}${dailyViewOfGroup('actions-overdue')===view?overdueActionBlock(view):''}${dailyViewOfGroup('occurrences-overdue')===view?overdueOccurrenceBlock(view):''}${dailyViewOfGroup('tasks-weekly')===view?taskGroup(taskDay,'weekly',true,view,'tasks-weekly',false):''}${dailyViewOfGroup('tasks-biweekly')===view?taskGroup(taskDay,'biweekly',true,view,'tasks-biweekly',false):''}${dailyViewOfGroup('tasks-monthly')===view?monthlyTaskGroups(taskDay,true,view):''}${dailyViewOfGroup('consultations')===view?taskGroup(taskDay,null,true,view,'consultations',true):''}${dailyViewOfGroup('blocks')===view?blockGroup(taskDay,true,view):''}${actionBlock(view)}${studyBlock(view)}${leisureBlock(view)}${habitBlock(view)}${occurrenceBlock(view)}${projectOccurrenceBlock(view)}`;
    $('#planner-grid').innerHTML=`${primaryBlocks.theme}<div class="planner-areas">${primaryBlocks.other||'<p class="planner-empty">Nenhum tipo de âncora na visão principal.</p>'}</div><div class="planner-extras">${plannerExtras('primary')}</div>`;
    $('#planner-secondary-grid').innerHTML=`${secondaryBlocks.theme}${secondaryBlocks.other}${plannerExtras('secondary')}`;
    if($('#timeline-workspace').classList.contains('active-workspace'))renderTimeline();
    renderNotes();
    renderEntries();
  }
  function weeklyHeaders(dates,kind='both'){
    return dates.map((date,index)=>{const status=dayStatus(date),incomplete=kind==='actions'?false:status.past&&(kind==='tasks'?status.taskPending:status.routinePending||status.taskPending),content=`<strong>${escapeHTML(fmtDate(date,{weekday:'long'}))}</strong><small>${escapeHTML(fmtDate(date,{day:'numeric',month:'short'}))}</small>${incomplete?'<em>Incompleto</em>':''}`,body=kind==='both'?`<button type="button" class="weekly-day-link" data-weekly-open-date="${date}" aria-label="Abrir visão diária de ${escapeHTML(fmtDate(date))}">${content}</button>`:kind==='tasks'?`<button type="button" class="weekly-day-link" data-task-week-open-date="${date}" aria-label="Abrir tarefas do dia de ${escapeHTML(fmtDate(date))}">${content}</button>`:content;return `<th scope="col" class="weekly-day weekly-day-${(index+1)%7}${date===isoToday()?' weekly-today':''}${incomplete?' weekly-incomplete':''}" ${date===isoToday()?'aria-current="date"':''}>${body}</th>`;}).join('');
  }
  function weekRoutinesFor(date){
    const history=state.history[date];
    if(date<isoToday()&&history&&(Object.keys(history.routines||{}).length||history.finalized))return Object.values(history.routines||{}).filter(routine=>!history.excludedRoutines?.[routine.routineId]).map(routine=>({id:routine.routineId,icon:routine.icon,name:routine.name}));
    return state.routines.filter(routine=>!routine.deleted&&dayIsScheduled(routine,date)&&!history?.excludedRoutines?.[routine.id]);
  }
  function renderWeekly(){
    const dates=weekDates(selectedWeekDate);
    $('#weekly-date').value=selectedWeekDate;
    $('#weekly-range-label').textContent=`${fmtDate(dates[0],{day:'numeric',month:'short'})} a ${fmtDate(dates[6],{day:'numeric',month:'short',year:'numeric'})}`;
    $('#weekly-today').classList.toggle('hidden',dates.includes(isoToday()));
    const monthWeek=monthWeekNumber(dates[3]);
    const monthWeekBadge=$('#weekly-month-week');monthWeekBadge.textContent=`Semana ${monthWeek}`;monthWeekBadge.title=`Semana ${monthWeek} do mês`;
    renderWeeklyNotes(dates);
    $$('.weekly-tab').forEach(button=>{const active=button.dataset.weeklyView===selectedWeeklyView;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});
    const groupsView=selectedWeeklyView==='groups';
    $('#weekly-grid').classList.toggle('hidden',groupsView);
    $('#weekly-groups').classList.toggle('hidden',!groupsView);
    $('#weekly-heading').textContent=groupsView?'Sua semana por grupos.':'Sua semana, de relance.';
    $('#weekly-subtitle').textContent=groupsView?'Itens da semana organizados por grupo.':'Itens da semana organizados por dia.';
    if(groupsView){renderWeeklyGroups(dates);return;}
    const areas=orderedAreas().filter(area=>area.weeklyView!==false);
    const headers=weeklyHeaders(dates);
    const areaRows=areas.map(area=>{
      const cells=dates.map(date=>{
        const anchors=state.anchors.filter(anchor=>anchor.areaId===area.id&&dayIsScheduled(anchor,date)).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
        return `<td>${anchors.map(anchor=>`<div class="weekly-anchor" title="${escapeHTML(anchor.description||anchor.title)}"><span aria-hidden="true">${escapeHTML(anchor.icon||'✦')}</span><span>${escapeHTML(anchor.title)}</span></div>`).join('')}</td>`;
      }).join('');
      return `<tr style="--area-color:${escapeHTML(area.color)}"><th scope="row">${anchorAreaLink(area)}</th>${cells}</tr>`;
    }).join('');
    const snapshots=dates.map(taskWeekSnapshot);
    const taskEntries=(index,frequency,kind='regular',consultation=false)=>taskSnapshots(snapshots[index],frequency,dates[index],kind,'','',consultation);
    const card=(icon,title,attrs='',extraClass='',suffix='')=>`<button type="button" class="weekly-anchor weekly-global-item${extraClass?` ${extraClass}`:''}" ${attrs}><span aria-hidden="true">${escapeHTML(icon||'✦')}</span><span>${escapeHTML(title)}</span>${suffix}</button>`;
    const groupDefinitions=[
      ['routines','Rotinas','#e2eee6','☑',(date)=>weekRoutinesFor(date).map(item=>card(item.icon,item.name,`data-weekly-routine="${escapeHTML(item.id)}" data-weekly-routine-date="${date}"`))],
      ['tasks-weekly','Tarefas semanais','#e9e3f0','✓',(_,index)=>taskEntries(index,'weekly').map(item=>card(item.done?'✓':item.icon,item.name,`data-open-task="${escapeHTML(item.taskId)}" data-task-week-date="${dates[index]}" aria-label="${escapeHTML(item.name)}${item.done?' — concluída':' — não concluída'}"`,`weekly-task${item.done?' is-done':''}`,taskPostponementBadge(item,dates[index])))],
      ['tasks-biweekly','Tarefas quinzenais','#eee5dc','◫',(_,index)=>taskEntries(index,'biweekly').map(item=>card(item.done?'✓':item.icon,item.name,`data-open-task="${escapeHTML(item.taskId)}" data-task-week-date="${dates[index]}" aria-label="${escapeHTML(item.name)}${item.done?' — concluída':' — não concluída'}"`,`weekly-task${item.done?' is-done':''}`,taskPostponementBadge(item,dates[index])))],
      ['tasks-monthly','Tarefas mensais','#e6e9f3','▦',(_,index)=>MONTHLY_TASK_FREQUENCIES.flatMap(frequency=>taskEntries(index,frequency).map(item=>card(item.done?'✓':item.icon,item.name,`data-open-task="${escapeHTML(item.taskId)}" data-task-week-date="${dates[index]}" aria-label="${escapeHTML(item.name)}${item.done?' — concluída':' — não concluída'}"`,`weekly-task${item.done?' is-done':''}`,taskPostponementBadge(item,dates[index]))))],
      ['blocks','Blocos','#e6edf2','▣',(_,index)=>taskEntries(index,null,'block',false).map(item=>{const result=blockStatusOf(item);return card(result?'✓':item.icon,item.name,`data-open-task="${escapeHTML(item.taskId)}" data-task-week-date="${dates[index]}"`,`weekly-task${result?' is-done':''}`,taskPostponementBadge(item,dates[index]));} )],
      ['consultations','Consultas','#edf0e5','◌',(_,index)=>taskEntries(index,null,'regular',true).map(item=>card(item.icon,item.name,`data-open-task="${escapeHTML(item.taskId)}" data-task-week-date="${dates[index]}"`,'',taskPostponementBadge(item,dates[index])))],
      ['actions','Ações','#f3e6d7','✦',(date)=>state.actions.filter(item=>!item.deleted&&!item.backlog&&!item.study&&!item.leisure&&item.schedule==='date'&&actionIsScheduled(item,date)).map(item=>card(item.icon,actionDisplayTitle(item),`data-open-action="${escapeHTML(item.id)}"`,item.completed?'weekly-action-done':''))],
      ['studies','Estudos','#e8e7f3','✎',(date)=>state.actions.filter(item=>!item.deleted&&item.study&&item.schedule==='date'&&actionIsScheduled(item,date)).map(item=>card(item.icon||'✎',actionDisplayTitle(item),`data-open-study="${escapeHTML(item.id)}"`,item.completed?'weekly-action-done':''))],
      ['leisure','Lazer','#f4e1e9','♡',(date)=>state.actions.filter(item=>!item.deleted&&item.leisure&&leisureIsScheduled(item,date)).map(item=>card(item.icon||'♡',leisureDisplayTitle(item),`data-open-leisure="${escapeHTML(item.id)}"`,item.completed?'weekly-action-done':''))],
      ['project-occurrences','Atividades de projetos','#e6eef7','◈',(date)=>projectOccurrenceEntriesForDate(date).map(entry=>projectOccurrenceCompactChip(entry,date,'weekly-global-item'))],
      ...Object.entries(OCCURRENCE_TYPES).map(([type,kind])=>[`occurrence-${type}`,`${kind.label}${type==='holiday'?'s':'s'}`,'#e8eeee',kind.icon,(date)=>state.occurrences.filter(item=>!item.deleted&&item.type===type&&occurrenceAppearsOn(item,date)&&occurrenceVisibleOnDate(item,date)).map(item=>card(item.icon||kind.icon,item.title,`data-open-occurrence="${escapeHTML(item.id)}" data-occurrence-date="${date}"`,occurrenceCompletedOn(item,date)?'weekly-action-done':''))])
    ];
    const groupRows=groupDefinitions.filter(([key])=>groupInWeeklyDays(key)).map(([,label,color,icon,entriesFor])=>{
      const cells=dates.map((date,index)=>`<td>${entriesFor(date,index).join('')}</td>`).join('');
      return `<tr class="weekly-global-row" style="--area-color:${color}"><th scope="row"><span class="weekly-area-icon" aria-hidden="true">${icon}</span><span>${escapeHTML(label)}</span></th>${cells}</tr>`;
    }).join('');
    const habitRows=groupInWeeklyDays('habits')?(habits=>{const cells=dates.map(date=>{const entries=habits.filter(({task})=>!task.startDate||date>=task.startDate);return `<td>${entries.map(({project,task})=>{const future=date>isoToday(),quantity=taskIsQuantityHabit(task),amount=quantity?habitQuantityAmount(task,date):0,unit=habitUnitOf(task),done=habitDoneOn(task,date),label=quantity?`${amount>0?'Editar':'Registrar'} ${task.title} em ${fmtDate(date)}`:`${done?'Desmarcar':'Marcar'} ${task.title} em ${fmtDate(date)}`;return `<button type="button" class="weekly-anchor weekly-global-item weekly-habit${done?' is-done':future?' is-off':' is-missed'}${quantity?' is-quantity':''}" style="--habit-color:${escapeHTML(projectAreaColor(project))}" data-toggle-habit="${escapeHTML(task.id)}" data-habit-project="${escapeHTML(project.id)}" data-habit-date="${date}" ${future?'disabled':''} aria-label="${escapeHTML(label)}" title="${escapeHTML(`${task.title} · ${project.title}`)}"><span class="weekly-habit-mark${quantity?' is-quantity':''}" aria-hidden="true">${quantity?(future?'·':amount>0?escapeHTML(habitAmountLabel(amount)):'0'):done?'✓':future?'·':'×'}</span><span>${escapeHTML(task.title)}</span></button>`;}).join('')}</td>`;}).join('');return `<tr class="weekly-global-row weekly-habit-row" style="--area-color:#e8f1ec"><th scope="row"><span class="weekly-area-icon" aria-hidden="true">↻</span><span>Hábitos</span></th>${cells}</tr>`;})(activeHabits()):'';
    $('#weekly-grid').innerHTML=`<table class="weekly-table"><thead><tr><th scope="col" class="weekly-corner">Tipo / grupo</th>${headers}</tr></thead><tbody>${areaRows}${groupRows}${habitRows}</tbody></table>`;
  }
  function groupViewCard(title,icon,color,items){
    return items.length?`<section class="planner-block monthly-group" style="--area-color:${color}"><h2><span class="planner-heading-icon" aria-hidden="true">${icon}</span><span>${escapeHTML(title)}</span><span class="monthly-group-count">${items.length}</span></h2><div class="planner-block-body">${items.join('')}</div></section>`:'';
  }
  function groupViewActionItem(action,kind,dateText){
    const area=kind==='action'?state.actionAreas.find(entry=>entry.id===action.areaId&&!entry.deleted):null,leisure=kind==='leisure',done=leisure?leisureItemStatus(action)==='done':action.completed;
    const attribute=kind==='study'?`data-open-study="${escapeHTML(action.id)}"`:kind==='leisure'?`data-open-leisure="${escapeHTML(action.id)}"`:`data-open-action="${escapeHTML(action.id)}"`;
    const status=leisure?`<small>${escapeHTML([leisureStatusLabel(action,leisureItemStatus(action)),leisureFinishedDate(action)?fmtDate(leisureFinishedDate(action),{day:'2-digit',month:'2-digit'}):''].filter(Boolean).join(' · '))}</small>`:'';
    return `<button type="button" class="monthly-group-item${done?' is-done':''}" ${attribute}><span class="monthly-group-date">${escapeHTML(dateText)}</span><span class="monthly-group-copy"><strong>${escapeHTML(kind==='leisure'?leisureDisplayTitle(action):actionDisplayTitle(action))}</strong>${status}${area?`<small>${escapeHTML(area.name)}</small>`:''}</span>${done?'<span class="monthly-group-done" aria-hidden="true">✓</span>':''}</button>`;
  }
  function groupViewCollectTasks(dates,filter){
    const found=new Map();
    for(const date of dates){
      const day=state.taskHistory[date],snapshots=day?.tasks||{},excluded=day?.excludedTasks||{};
      for(const [id,snapshot] of Object.entries(snapshots)){
        if(excluded[id])continue;
        const catalog=state.tasks.find(task=>task.id===id);if(catalog?.deleted)continue;
        const source={...snapshot,taskId:id};
        if(!filter(source))continue;
        found.set(id+'|'+date,{id,date,source});
      }
      for(const task of state.tasks){
        if(task.deleted||excluded[task.id]||found.has(task.id+'|'+date)||!filter(task))continue;
        if(taskIsScheduled(task,date))found.set(task.id+'|'+date,{id:task.id,date,source:{...task,taskId:task.id}});
      }
    }
    return [...found.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.source.name.localeCompare(b.source.name,'pt-BR'));
  }
  function groupViewTaskItem({id,date,source},dateLabel){
    const completed=taskOccurrenceStatus(source)==='completed',postponed=taskPostponementBadge(source,date);
    return `<button type="button" class="monthly-group-item${completed?' is-done':''}" data-open-task="${escapeHTML(id)}" data-task-date="${date}"><span class="monthly-group-date">${dateLabel(date)}</span><span class="monthly-group-copy"><strong>${escapeHTML(source.name)}</strong>${postponed}</span>${completed?'<span class="monthly-group-done" aria-hidden="true">✓</span>':''}</button>`;
  }
  function groupViewOccurrenceCard(type,kind,items,dateLabel){
    return groupViewCard(`${kind.label}s`,kind.icon,'#e8e6f2',items.map(({item,dates})=>{const completed=occurrenceCompletedOn(item,dates[0]);return `<button type="button" class="monthly-group-item${completed?' is-done':''}" data-open-occurrence="${escapeHTML(item.id)}" data-occurrence-date="${dates[0]}"><span class="monthly-group-date">${dateLabel(dates[0])}</span><span class="monthly-group-copy"><strong>${escapeHTML(item.title)}</strong>${dates.length>1?`<small>até ${dateLabel(dates[dates.length-1])}</small>`:''}</span></button>`;}));
  }
  function groupViewHabitCard(entries,monthKey,mode){
    return groupViewCard('Hábitos','↻','#e8f1ec',entries.map(({project,task})=>{
      const progress=habitProgress(task,monthKey);
      const dateText=mode==='week'?(progress.expected?`${progress.done}/${progress.expected}`:'—'):(progress.percent===null?'—':`${Math.round(progress.percent)}%`);
      const detail=mode==='week'?`${project.title} · ${progress.prorated?'esperado até hoje':'esperado mensal'}`:`${progress.expected?`${progress.done}/${progress.expected}${progress.prorated?' até hoje':' no mês'}`:'sem esperado'} · ${project.title}`;
      return `<button type="button" class="monthly-group-item habit-item" style="--habit-color:${escapeHTML(projectAreaColor(project))}" data-open-habit="${escapeHTML(task.id)}" data-open-habit-month="${monthKey}" data-project-id="${escapeHTML(project.id)}"><span class="monthly-group-date">${escapeHTML(dateText)}</span><span class="monthly-group-copy"><strong>${escapeHTML(task.title)}</strong><small>${escapeHTML(detail)}</small></span>${progress.percent===100?'<span class="monthly-group-done" aria-hidden="true">✓</span>':''}</button>`;
    }));
  }
  function renderWeeklyGroups(dates){
    const dateLabel=value=>fmtDate(value,{day:'2-digit',month:'2-digit'});
    const actionCard=(kind,title,icon,color)=>{
      const list=state.actions.filter(action=>!action.deleted&&(kind==='action'?!action.study&&!action.leisure:kind==='study'?action.study:action.leisure)&&(kind!=='leisure'||leisureInCalendar(action))).map(action=>{const date=dates.find(day=>kind==='leisure'?leisureIsScheduled(action,day):actionIsScheduled(action,day));return date?{action,date}:null;}).filter(Boolean).sort((a,b)=>a.date.localeCompare(b.date)||a.action.title.localeCompare(b.action.title,'pt-BR'));
      return groupViewCard(title,icon,color,list.map(({action,date})=>groupViewActionItem(action,kind,dateLabel(date))));
    };
    const taskCards=groupInWeeklyGroups('tasks-monthly')?MONTHLY_TASK_FREQUENCIES.map(frequency=>groupViewCard(`Tarefas ${TASK_FREQUENCY_PLURAL[frequency].toLowerCase()}`,'▦','#e6e9f3',groupViewCollectTasks(dates,task=>!task.consultation&&task.kind!=='block'&&task.frequency===frequency).map(entry=>groupViewTaskItem(entry,dateLabel)))):[];
    const occurrenceCards=Object.entries(OCCURRENCE_TYPES).map(([type,kind])=>{
      if(!groupInWeeklyGroups(`occurrence-${type}`))return'';
      const items=state.occurrences.filter(item=>!item.deleted&&item.type===type).map(item=>({item,dates:dates.filter(date=>occurrenceAppearsOn(item,date)&&occurrenceVisibleOnDate(item,date))})).filter(entry=>entry.dates.length).sort((a,b)=>a.dates[0].localeCompare(b.dates[0])||a.item.title.localeCompare(b.item.title,'pt-BR'));
      return groupViewOccurrenceCard(type,kind,items,dateLabel);
    });
    const habitCard=groupInWeeklyGroups('habits')?groupViewHabitCard(activeHabits(),dates[3].slice(0,7),'week'):'';
    const weekProjectOccurrences=groupInWeeklyGroups('project-occurrences')?dates.flatMap(date=>projectOccurrenceEntriesForDate(date).map(entry=>projectOccurrenceGroupItem(entry,date))):[];
    const weekProjectOccurrenceCard=groupViewCard('Atividades de projetos','◈','#e6eef7',weekProjectOccurrences);
    const cards=[groupInWeeklyGroups('actions')?actionCard('action','Ações','✦','#f3e6d7'):'',groupInWeeklyGroups('studies')?actionCard('study','Estudos','✎','#e8e7f3'):'',groupInWeeklyGroups('leisure')?actionCard('leisure','Lazer','♡','#f4e1e9'):'',...taskCards,...occurrenceCards,habitCard,weekProjectOccurrenceCard].filter(Boolean);
    $('#weekly-groups').innerHTML=cards.length?cards.join(''):'<div class="empty-state"><span>▦</span><h3>Nenhum item nesta semana</h3><p>Ações, tarefas e acontecimentos da semana aparecem aqui.</p></div>';
  }
  function renderMonthly(){
    const [year,month]=selectedMonthlyMonth.split('-').map(Number),weeks=monthlyWeeksFor(selectedMonthlyMonth);
    const lastDay=new Date(year,month,0).getDate();
    const monthDates=Array.from({length:lastDay},(_,index)=>`${selectedMonthlyMonth}-${String(index+1).padStart(2,'0')}`);
    $('#monthly-date').value=selectedMonthlyMonth;
    $('#monthly-range-label').textContent=fmtDate(`${selectedMonthlyMonth}-01`,{month:'long',year:'numeric'});
    $('#monthly-today').classList.toggle('hidden',selectedMonthlyMonth===isoToday().slice(0,7));
    renderMonthlyNotes(selectedMonthlyMonth);
    $$('.monthly-tab').forEach(button=>{const active=button.dataset.monthlyView===selectedMonthlyView;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});
    const groupsView=selectedMonthlyView==='groups';
    $('#monthly-grid').classList.toggle('hidden',groupsView);
    $('#monthly-groups').classList.toggle('hidden',!groupsView);
    $('#monthly-heading').textContent=groupsView?'Seu mês por grupos.':'Suas semanas do mês.';
    $('#monthly-subtitle').textContent=groupsView?'Itens do mês organizados por grupo.':'Itens do mês organizados por semana.';
    if(groupsView){renderMonthlyGroups(monthDates);return;}
    const datesByWeek=new Map(weeks.map(week=>[week,monthDates.filter(date=>monthWeekMatches(week,date))]));
    const specificAnchors=state.anchors.filter(anchor=>!anchor.deleted&&anchor.scheduleType==='week'&&Array.isArray(anchor.monthWeeks)&&anchor.monthWeeks.length>0&&anchorAppearsInMonth(anchor,selectedMonthlyMonth));
    const recurringAnchors=state.anchors.filter(anchor=>!anchor.deleted&&anchor.scheduleType!=='week'&&anchorAppearsInMonth(anchor,selectedMonthlyMonth)).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    const areas=orderedAreas().filter(area=>area.monthlyView!==false&&(specificAnchors.some(anchor=>anchor.areaId===area.id)||recurringAnchors.some(anchor=>anchor.areaId===area.id)));
    const headers=weeks.map(week=>{
      const days=datesByWeek.get(week),[start,end]=monthWeekRange(selectedMonthlyMonth,week),key=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`,range=days.length?`${fmtDate(key(start),{day:'numeric',month:'short'})} a ${fmtDate(key(end),{day:'numeric',month:'short'})}`:'Sem dias neste mês',content=`<span class="monthly-week-pill">${monthWeekLabel(week).toLowerCase()}</span><small>${escapeHTML(range)}</small>`;
      return `<th scope="col" class="monthly-week monthly-week-${week}${days.length?'':' is-empty'}">${days.length?`<button type="button" class="monthly-week-link" data-open-month-week="${key(start)}" aria-label="Abrir semana de ${escapeHTML(fmtDate(key(start),{day:'numeric',month:'long'}))}">${content}</button>`:content}</th>`;
    }).join('');
    const daysOfWeek=week=>datesByWeek.get(week)||[];
    const chip=(icon,title,attrs='',extraClass='')=>`<button type="button" class="weekly-anchor weekly-global-item${extraClass?` ${extraClass}`:''}" ${attrs}><span aria-hidden="true">${escapeHTML(icon||'✦')}</span><span>${escapeHTML(title)}</span></button>`;
    const groupRow=(label,icon,color,cells)=>`<tr class="weekly-global-row" style="--area-color:${color}"><th scope="row"><span class="weekly-area-icon" aria-hidden="true">${icon}</span><span>${escapeHTML(label)}</span></th>${cells.map(content=>`<td>${content}</td>`).join('')}</tr>`;
    const monthlyTaskEntries=days=>{const seen=new Set();return groupViewCollectTasks(days,task=>!task.consultation&&task.kind!=='block'&&MONTHLY_TASK_FREQUENCIES.includes(task.frequency)).filter(entry=>{if(seen.has(entry.id))return false;seen.add(entry.id);return true;});};
    const taskChip=({id,date,source})=>{const completed=taskOccurrenceStatus(source)==='completed';return chip(completed?'✓':source.icon,source.name,`data-open-task="${escapeHTML(id)}" data-task-date="${date}"`,`weekly-task${completed?' is-done':''}`);};
    const actionEntries=(days,kind)=>{
      const found=new Map();
      for(const date of days)for(const item of state.actions){
        if(item.deleted||item.backlog||found.has(item.id))continue;
        if(kind==='action'&&(item.study||item.leisure))continue;
        if(kind==='study'&&!item.study)continue;
        if(kind==='leisure'&&(!item.leisure||!leisureInCalendar(item)))continue;
        if(kind==='leisure'?leisureIsScheduled(item,date):actionIsScheduled(item,date))found.set(item.id,{item,date});
      }
      return [...found.values()].sort((a,b)=>a.date.localeCompare(b.date)||String(a.item.title||'').localeCompare(String(b.item.title||''),'pt-BR'));
    };
    const actionChip=({item,date},kind)=>{
      const label=kind==='leisure'?leisureDisplayTitle(item):actionDisplayTitle(item),attrs=kind==='study'?`data-open-study="${escapeHTML(item.id)}"`:kind==='leisure'?`data-open-leisure="${escapeHTML(item.id)}"`:`data-open-action="${escapeHTML(item.id)}"`;
      return chip(item.icon||(kind==='study'?'✎':kind==='leisure'?'♡':'✦'),label,attrs,item.completed?'weekly-action-done':'');
    };
    const occurrenceEntries=(days,type)=>{
      const found=new Map();
      for(const date of days)for(const item of state.occurrences){
        if(item.deleted||item.type!==type||found.has(item.id))continue;
        if(occurrenceAppearsOn(item,date)&&occurrenceVisibleOnDate(item,date))found.set(item.id,{item,date});
      }
      return [...found.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.item.title.localeCompare(b.item.title,'pt-BR'));
    };
    const habitEntries=days=>activeHabits().map(({project,task})=>{const quantity=taskIsQuantityHabit(task),amount=quantity?days.reduce((sum,date)=>sum+habitQuantityAmount(task,date),0):0;return{project,task,done:days.filter(date=>habitDoneOn(task,date)).length,amount,unit:habitUnitOf(task),quantity,started:Boolean(days.length)&&(!task.startDate||days[days.length-1]>=task.startDate)};}).filter(entry=>entry.started);
    const habitChip=({project,task,done,amount,unit,quantity})=>`<button type="button" class="weekly-anchor weekly-global-item weekly-habit${done?' has-marks':''}" style="--habit-color:${escapeHTML(projectAreaColor(project))}" data-open-habit="${escapeHTML(task.id)}" data-open-habit-month="${selectedMonthlyMonth}" data-project-id="${escapeHTML(project.id)}" title="${escapeHTML(quantity?`${task.title} · ${habitAmountLabel(amount,unit)} na semana`:`${task.title} · ${done} ${done===1?'marcação':'marcações'} na semana`)}"><span class="weekly-habit-mark${quantity?' is-quantity':''}" aria-hidden="true">${quantity?(amount>0?escapeHTML(habitAmountLabel(amount)):'·'):done?'✓':'↻'}</span><span>${escapeHTML(task.title)}</span></button>`;
    const projectRow=groupInMonthlyWeeks('project-occurrences')?(()=>{const seen=new Set(),cells=weeks.map(week=>{const items=daysOfWeek(week).flatMap(date=>projectOccurrenceEntriesForDate(date).map(entry=>{const key=`${date}|${entry.project.id}|${entry.task.id}`;if(seen.has(key))return'';seen.add(key);return projectOccurrenceCompactChip(entry,date,'monthly-anchor');}));return items.join('');});return groupRow('Atividades de projetos','◈','#e6eef7',cells);})():'';
    const groupRows=[];
    if(groupInMonthlyWeeks('tasks-monthly'))groupRows.push(groupRow('Tarefas mensais','▦','#e6e9f3',weeks.map(week=>monthlyTaskEntries(daysOfWeek(week)).map(taskChip).join(''))));
    if(groupInMonthlyWeeks('actions'))groupRows.push(groupRow('Ações','✦','#f3e6d7',weeks.map(week=>actionEntries(daysOfWeek(week),'action').map(entry=>actionChip(entry,'action')).join(''))));
    if(groupInMonthlyWeeks('studies'))groupRows.push(groupRow('Estudos','✎','#e8e7f3',weeks.map(week=>actionEntries(daysOfWeek(week),'study').map(entry=>actionChip(entry,'study')).join(''))));
    if(groupInMonthlyWeeks('leisure'))groupRows.push(groupRow('Lazer','♡','#f4e1e9',weeks.map(week=>actionEntries(daysOfWeek(week),'leisure').map(entry=>actionChip(entry,'leisure')).join(''))));
    for(const [type,kind] of Object.entries(OCCURRENCE_TYPES))if(groupInMonthlyWeeks(`occurrence-${type}`))groupRows.push(groupRow(`${kind.label}s`,kind.icon,'#e8eeee',weeks.map(week=>occurrenceEntries(daysOfWeek(week),type).map(({item,date})=>chip(item.icon||kind.icon,item.title,`data-open-occurrence="${escapeHTML(item.id)}" data-occurrence-date="${date}"`,occurrenceCompletedOn(item,date)?'weekly-action-done':'')).join(''))));
    if(groupInMonthlyWeeks('habits'))groupRows.push(groupRow('Hábitos','↻','#e8f1ec',weeks.map(week=>habitEntries(daysOfWeek(week)).map(habitChip).join(''))));
    if(!areas.length&&!projectRow&&!groupRows.length){$('#monthly-grid').innerHTML=`<table class="weekly-table monthly-table"><thead><tr><th scope="col" class="weekly-corner">Tipo</th>${headers}</tr></thead><tbody><tr><td colspan="${weeks.length+1}" class="monthly-empty">Nenhum item configurado para esta visão neste mês.</td></tr></tbody></table>`;return;}
    const rows=areas.map(area=>{
      const cells=weeks.map(week=>{
        const weekDates=datesByWeek.get(week)||[];
        const entries=[...specificAnchors.filter(anchor=>anchor.areaId===area.id&&anchor.monthWeeks.includes(week)),...recurringAnchors.filter(anchor=>anchor.areaId===area.id&&weekDates.some(date=>dayIsScheduled(anchor,date)))].sort((left,right)=>left.title.localeCompare(right.title,'pt-BR'));
        return `<td>${entries.map(anchor=>`<div class="weekly-anchor monthly-anchor" title="${escapeHTML(anchor.description||anchor.title)}"><span aria-hidden="true">${escapeHTML(anchor.icon||'✦')}</span><span>${escapeHTML(anchor.title)}</span></div>`).join('')}</td>`;
      }).join('');
      return `<tr style="--area-color:${escapeHTML(area.color)}"><th scope="row">${anchorAreaLink(area)}</th>${cells}</tr>`;
    }).join('')+projectRow+groupRows.join('');
    $('#monthly-grid').innerHTML=`<table class="weekly-table monthly-table"><thead><tr><th scope="col" class="weekly-corner">Tipo</th>${headers}</tr></thead><tbody>${rows}</tbody></table>`;
  }
  function renderMonthlyGroups(monthDates){
    const monthKey=selectedMonthlyMonth,dateLabel=value=>fmtDate(value,{day:'2-digit',month:'2-digit'});
    const actionSortKey=action=>action.schedule==='date'?action.scheduledDate||'':`${action.scheduledMonth||''}-${String(action.week||0).padStart(2,'0')}`;
    const actionCard=(kind,title,icon,color)=>{
      const list=state.actions.filter(action=>!action.deleted&&!action.backlog&&(kind==='action'?!action.study&&!action.leisure:kind==='study'?action.study:action.leisure)&&(kind!=='leisure'||leisureInCalendar(action))&&((action.schedule==='date'&&(action.scheduledDate||'').startsWith(monthKey))||(action.schedule==='month'&&action.scheduledMonth===monthKey))).sort((a,b)=>actionSortKey(a).localeCompare(actionSortKey(b))||a.title.localeCompare(b.title,'pt-BR'));
      return groupViewCard(title,icon,color,list.map(action=>{
        const dateText=action.schedule==='date'?(action.scheduledDate?dateLabel(action.scheduledDate):'—'):(action.week?`Sem ${action.week}`:'Mês');
        return groupViewActionItem(action,kind,dateText);
      }));
    };
    const monthlyCards=groupInMonthly('tasks-monthly')?MONTHLY_TASK_FREQUENCIES.map(frequency=>groupViewCard(`Tarefas ${TASK_FREQUENCY_PLURAL[frequency].toLowerCase()}`,'▦','#e6e9f3',groupViewCollectTasks(monthDates,task=>!task.consultation&&task.kind!=='block'&&task.frequency===frequency).map(entry=>groupViewTaskItem(entry,dateLabel)))):[];
    const occurrenceCards=Object.entries(OCCURRENCE_TYPES).map(([type,kind])=>{
      if(!groupInMonthly(`occurrence-${type}`))return'';
      const items=state.occurrences.filter(item=>!item.deleted&&item.type===type).map(item=>({item,dates:occurrenceViewDatesInMonth(item,monthKey).filter(date=>occurrenceVisibleOnDate(item,date))})).filter(entry=>entry.dates.length).sort((a,b)=>a.dates[0].localeCompare(b.dates[0])||a.item.title.localeCompare(b.item.title,'pt-BR'));
      return groupViewOccurrenceCard(type,kind,items,dateLabel);
    });
    const habitCard=groupInMonthly('habits')?groupViewHabitCard(activeHabits(),monthKey,'month'):'';
    const monthProjectOccurrences=groupInMonthly('project-occurrences')?monthDates.flatMap(date=>projectOccurrenceEntriesForDate(date).map(entry=>projectOccurrenceGroupItem(entry,date))):[];
    const monthProjectOccurrenceCard=groupViewCard('Atividades de projetos','◈','#e6eef7',monthProjectOccurrences);
    const cards=[groupInMonthly('actions')?actionCard('action','Ações','✦','#f3e6d7'):'',groupInMonthly('studies')?actionCard('study','Estudos','✎','#e8e7f3'):'',groupInMonthly('leisure')?actionCard('leisure','Lazer','♡','#f4e1e9'):'',...monthlyCards,...occurrenceCards,habitCard,monthProjectOccurrenceCard].filter(Boolean);
    $('#monthly-groups').innerHTML=cards.length?cards.join(''):'<div class="empty-state"><span>▦</span><h3>Nenhum item neste mês</h3><p>Ações, tarefas e acontecimentos do mês aparecem aqui.</p></div>';
  }
  function weekRegistryLabel(dateKey){
    const dates=weekDates(dateKey),start=safeDate(dates[0]),end=safeDate(dates[6]),pad=value=>String(value).padStart(2,'0');
    return start.getMonth()===end.getMonth()?`${pad(start.getDate())} a ${pad(end.getDate())}-${pad(end.getMonth()+1)}-${end.getFullYear()}`:`${pad(start.getDate())}-${pad(start.getMonth()+1)} a ${pad(end.getDate())}-${pad(end.getMonth()+1)}-${end.getFullYear()}`;
  }
  function renderCatalogSchedule(items,target,label,editAttr,options={}){
    releaseTopScrolls($(target));
    const dates=weekDates(label==='Lazer'?selectedLeisureWeekDate:selectedStudyWeekDate),month=label==='Lazer'?selectedLeisureMonth:selectedStudyMonth;
    const studyMode=label==='Estudos',card=item=>studyMode?studyCard(item,{drag:true}):leisureCard(item,{drag:true});
    const annualNavigation=options.annualNavigation===true,unscheduledColumn=options.unscheduledColumn===true;
    if((label==='Lazer'?leisureView:studyView)==='week'){
      const months=new Set(dates.map(date=>date.slice(0,7)));
      const datedItems=unscheduledColumn?items.filter(item=>item.schedule==='date'&&dates.includes(item.scheduledDate)):items;
      const unscheduledItems=unscheduledColumn?items.filter(item=>item.schedule==='month'&&months.has(item.scheduledMonth)&&(!Number(item.week)||dates.some(date=>monthWeekMatches(item.week,date)))):[];
      const cells=dates.map(date=>`<td data-catalog-date="${date}"${studyMode?` data-study-week-date="${date}"`:` data-catalog-week-date="${date}"`}><div class="weekly-action-dropzone">${datedItems.filter(item=>actionIsScheduled(item,date)).map(card).join('')}</div></td>`).join('');
      if(unscheduledColumn){
        const unscheduledCards=unscheduledItems.map(card).join('');
        $(target).innerHTML=`<h3 class="action-period-title">${escapeHTML(fmtDate(dates[0],{day:'numeric',month:'short'}))} a ${escapeHTML(fmtDate(dates[6],{day:'numeric',month:'short',year:'numeric'}))}</h3><div class="weekly-scroll"><table class="weekly-table action-week-table action-weekly-table"><thead><tr><th scope="col" class="weekly-corner">${label}</th>${weeklyHeaders(dates,'actions')}<th scope="col" class="monthly-week monthly-week-undated"><span class="monthly-week-pill">não agendadas</span><small>mês ou semana</small></th></tr></thead><tbody><tr style="--area-color:${label==='Lazer'?'#f4e1e9':'#e8e7f3'}"><th scope="row"><span class="weekly-area-icon">${label==='Lazer'?'♡':'✎'}</span><span>Com data</span></th>${cells}<td class="monthly-undated-cell">${unscheduledCards||'<span class="planner-empty">Nenhum item.</span>'}</td></tr></tbody></table></div>`;
        return;
      }
      const undatedCards=items.filter(item=>item.schedule==='month'&&!item.week).map(card).join('');
      $(target).innerHTML=`<h3 class="action-period-title">${escapeHTML(fmtDate(dates[0],{day:'numeric',month:'short'}))} a ${escapeHTML(fmtDate(dates[6],{day:'numeric',month:'short',year:'numeric'}))}</h3><div class="action-monthly-layout"><div class="weekly-scroll"><table class="weekly-table action-week-table"><thead><tr><th scope="col" class="weekly-corner">${label}</th>${weeklyHeaders(dates,'actions')}</tr></thead><tbody><tr style="--area-color:${label==='Lazer'?'#f4e1e9':'#e8e7f3'}"><th scope="row"><span class="weekly-area-icon">${label==='Lazer'?'♡':'✎'}</span><span>Planejado</span></th>${cells}</tr></tbody></table></div><aside class="action-monthly-undated"><h4>Sem data específica</h4><p>Itens agendados por mês ou semana.</p><div>${undatedCards||'<span class="planner-empty">Nenhum item.</span>'}</div></aside></div>`;
      return;
    }
    if((label==='Lazer'?leisureView:studyView)==='monthly'){
      const weeks=monthlyWeeksFor(month),headers=weeks.map(week=>monthlyWeekHeader(month,week)).join('');
      const monthItems=items.filter(item=>actionMonth(item)===month),datedItems=monthItems.filter(item=>item.schedule==='date'||Number(item.week)>0),undatedItems=monthItems.filter(item=>item.schedule==='month'&&!item.week);
      const cells=weeks.map(week=>`<td${studyMode?` data-study-month-week="${week}"`:` data-catalog-month-week="${week}"`}>${datedItems.filter(item=>actionWeek(item)===week).map(card).join('')}</td>`).join('');
      const undatedCards=undatedItems.map(card).join('');
      const body=monthItems.length?`<tr style="--area-color:${label==='Lazer'?'#f4e1e9':'#e8e7f3'}"><th scope="row"><span class="weekly-area-icon">${label==='Lazer'?'♡':'✎'}</span><span>Planejado</span></th>${cells}<td class="monthly-undated-cell">${undatedCards||'<span class="planner-empty">Nenhum item</span>'}</td></tr>`:`<tr><td colspan="${weeks.length+2}" class="monthly-empty">${label==='Estudos'?'Nenhuma matéria neste mês.':'Nenhum item neste mês.'}</td></tr>`;
      $(target).innerHTML=`<h3 class="action-period-title">${escapeHTML(fmtDate(`${month}-01`,{month:'long',year:'numeric'}))}</h3><div class="weekly-scroll"><table class="weekly-table monthly-table action-monthly-table"><thead><tr><th scope="col" class="weekly-corner">${label}</th>${headers}<th scope="col" class="monthly-week monthly-week-undated"><span class="monthly-week-pill">sem data</span><small>mês inteiro</small></th></tr></thead><tbody>${body}</tbody></table></div>`;
      return;
    }
    const year=month.slice(0,4),months=Array.from({length:12},(_,index)=>`${year}-${String(index+1).padStart(2,'0')}`),columns=months.map((key,index)=>{
      const entries=items.filter(item=>actionMonth(item)===key),selected=annualNavigation&&key===month;
      const monthLabel=`<span class="annual-month-label${annualNavigation?` annual-month-${index+1}`:''}">${escapeHTML(fmtDate(`${key}-01`,{month:'short'}))}</span>`,monthTarget=studyMode?` data-study-month="${key}"`:'',monthAction=studyMode?`data-open-study-month="${key}"`:`data-open-leisure-month="${key}"`;
      return `<section class="action-month-column${selected?' is-selected':''}" data-catalog-month="${key}"${annualNavigation?monthTarget:''}><header>${annualNavigation?`<button type="button" class="annual-month-link" ${monthAction}>${monthLabel}</button>`:monthLabel}<b>${entries.length}</b></header><div class="action-card-list">${entries.map(card).join('')||'<p class="planner-empty">—</p>'}</div></section>`;
    }).join('');
    $(target).innerHTML=`<h3 class="action-period-title">${year}</h3><div class="action-month-board" role="region" aria-label="${label} por mês" tabindex="0">${columns}</div>`;
    if(annualNavigation){const container=$(target),board=container?.querySelector('.action-month-board'),selected=board?.querySelector('.action-month-column.is-selected');if(board&&selected)board.scrollLeft=Math.max(0,selected.offsetLeft-board.offsetLeft-12);}
    setupTopScroll($(target)?.querySelector('.action-month-board'));
  }
  function renderActionAreas(){
    const actionAreas=orderedActionAreas();
    $('#action-area-list').innerHTML=actionAreas.length?actionAreas.map((area,index)=>{
      const actionCount=state.actions.filter(action=>!action.deleted&&action.areaId===area.id).length,taskCount=state.tasks.filter(task=>!task.deleted&&task.areaId===area.id).length,projectCount=state.projects.filter(project=>!project.deleted&&project.areaId===area.id).length;
      return `<article class="area-card"><span class="area-swatch" style="background:${escapeHTML(area.color||'#dcebe7')}"></span><strong>${escapeHTML(area.name)}</strong><small class="area-view-tag">${actionCount} ${actionCount===1?'ação':'ações'} · ${taskCount} ${taskCount===1?'tarefa':'tarefas'} · ${projectCount} ${projectCount===1?'projeto':'projetos'}</small><div class="area-card-actions"><button type="button" data-move-action-area="up" data-area-id="${escapeHTML(area.id)}" aria-label="Mover ${escapeHTML(area.name)} para cima" ${index===0?'disabled':''}>↑</button><button type="button" data-move-action-area="down" data-area-id="${escapeHTML(area.id)}" aria-label="Mover ${escapeHTML(area.name)} para baixo" ${index===actionAreas.length-1?'disabled':''}>↓</button><button type="button" class="small-edit" data-edit-action-area="${escapeHTML(area.id)}">Editar</button></div></article>`;
    }).join(''):'<p class="planner-empty">Crie áreas para organizar ações, tarefas e projetos.</p>';
  }
  function moveActionArea(id,direction){
    const areas=orderedActionAreas(),index=areas.findIndex(area=>area.id===id),target=direction==='up'?index-1:index+1;
    if(index<0||target<0||target>=areas.length)return;
    [areas[index],areas[target]]=[areas[target],areas[index]];
    const now=stamp();
    areas.forEach((area,order)=>{if(area.order!==order){area.order=order;area.updatedAt=now;}});
    saveLocal();render();toast('Ordem das áreas atualizada.');
  }
  function moveStudyToMonth(id,monthKey){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey))return;
    const study=state.actions.find(entry=>entry.id===id&&!entry.deleted&&entry.study===true);if(!study||actionMonth(study)===monthKey)return;
    const [year,month]=monthKey.split('-').map(Number),lastDay=new Date(year,month,0).getDate();
    if(study.schedule==='date'){
      const day=Math.min(Number(study.scheduledDate?.slice(8,10))||1,lastDay);
      study.scheduledDate=`${monthKey}-${String(day).padStart(2,'0')}`;
    }else{
      study.scheduledMonth=monthKey;
      if(study.week&&Number(study.week)!==6){const weeks=Array.from({length:lastDay},(_,index)=>monthWeekNumber(`${monthKey}-${String(index+1).padStart(2,'0')}`));study.week=Math.min(Number(study.week),Math.max(...weeks));}
    }
    study.updatedAt=stamp();selectedStudyMonth=monthKey;saveLocal();renderStudies();renderPlanner();toast(`Estudo movido para ${fmtDate(`${monthKey}-01`,{month:'long',year:'numeric'})}.`);
  }
  function moveStudyToWeekDate(id,date){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    const study=state.actions.find(entry=>entry.id===id&&!entry.deleted&&entry.study===true);if(!study)return;
    if(study.schedule==='date'&&study.scheduledDate===date&&!study.scheduledMonth&&!study.week)return;
    study.schedule='date';study.scheduledDate=date;study.scheduledMonth='';study.week=null;study.updatedAt=stamp();selectedStudyWeekDate=date;selectedStudyMonth=date.slice(0,7);
    saveLocal();renderStudies();renderPlanner();toast('Estudo movido para o dia escolhido.');
  }
  function moveStudyToMonthlyWeek(id,week){
    const study=state.actions.find(entry=>entry.id===id&&!entry.deleted&&entry.study===true),targetWeek=Number(week);if(!study||!targetWeek)return;
    const [year,month]=selectedStudyMonth.split('-').map(Number),lastDay=new Date(year,month,0).getDate();
    const targetDay=Array.from({length:lastDay},(_,index)=>index+1).find(day=>monthWeekMatches(targetWeek,`${selectedStudyMonth}-${String(day).padStart(2,'0')}`));
    if(!targetDay)return;
    const date=`${selectedStudyMonth}-${String(targetDay).padStart(2,'0')}`;
    if(study.schedule==='date'&&study.scheduledDate===date)return;
    study.schedule='date';study.scheduledDate=date;study.scheduledMonth='';study.week=null;study.updatedAt=stamp();
    saveLocal();renderStudies();renderPlanner();toast(`Estudo movido para ${monthWeekLabel(targetWeek).toLowerCase()}.`);
  }
  function openActionAreaDialog(id=null){
    const area=state.actionAreas.find(entry=>entry.id===id&&!entry.deleted);
    $('#action-area-form').reset();$('#action-area-id').value=area?.id||'';
    $('#action-area-dialog-title').textContent=area?'Editar área':'Nova área';
    $('#action-area-name').value=area?.name||'';$('#action-area-color').value=area?.color||'#dcebe7';
    $('#delete-action-area').classList.toggle('hidden',!area);refreshColorPalettes();$('#action-area-dialog').showModal();
  }
  function saveActionArea(event){
    event.preventDefault();const name=$('#action-area-name').value.trim();if(!name){toast('Dê um nome à área.');return;}
    const id=$('#action-area-id').value||uid();
    if(state.actionAreas.some(area=>!area.deleted&&area.id!==id&&areaNameKey(area.name)===areaNameKey(name))){toast('Já existe uma área com esse nome.');return;}
    const existing=state.actionAreas.find(area=>area.id===id),order=existing&&Number.isFinite(Number(existing.order))?existing.order:state.actionAreas.reduce((max,area)=>Math.max(max,Number(area.order)||0),-1)+1,next={id,name,color:$('#action-area-color').value,order,updatedAt:stamp(),deleted:false};
    const index=state.actionAreas.findIndex(area=>area.id===id);
    if(index<0)state.actionAreas.push(next);else state.actionAreas[index]=next;
    saveLocal();$('#action-area-dialog').close();renderActions();renderPlanner();renderTasks();toast('Área salva.');
  }
  function deleteActionArea(){
    const area=state.actionAreas.find(entry=>entry.id===$('#action-area-id').value&&!entry.deleted);if(!area)return;
    if(state.actions.some(action=>!action.deleted&&action.areaId===area.id)||state.tasks.some(task=>!task.deleted&&task.areaId===area.id)||state.projects.some(project=>!project.deleted&&project.areaId===area.id)){toast('Mova ou exclua as ações, tarefas e projetos desta área antes de excluí-la.');return;}
    if(!confirm(`Excluir a área “${area.name}”?`))return;
    area.deleted=true;area.updatedAt=stamp();saveLocal();$('#action-area-dialog').close();renderActions();renderTasks();toast('Área excluída.');
  }
  function openOccurrenceFocus(id,date='',key=''){
    const item=state.occurrences.find(entry=>entry.id===id&&!entry.deleted);
    if(!item)return;
    activeOccurrenceId=id;activeOccurrenceDate=date||'';activeOccurrenceKey=key||'';
    renderOccurrenceFocus();$('#occurrence-focus-dialog').showModal();
  }
  function openOccurrenceFocusFromElement(element,fallbackDate=''){
    openOccurrenceFocus(element.dataset.openOccurrence,element.dataset.occurrenceDate||fallbackDate,element.dataset.occurrenceKey||'');
  }
  let projectView='progress',selectedProjectHistoryId='',projectMonthEditMode=false,selectedProjectCalendarMonth=isoToday().slice(0,7),selectedProjectMonth=isoToday().slice(0,7),activeProjectId='',expandedProjectTasks=new Set(),selectedHabitWeekDate=isoToday(),selectedHabitMonth=isoToday().slice(0,7),activeHabitId='',activeHabitProjectId='',projectMonthNoteTimer=null,showGanttTasks=true,ganttGroup='month',projectGanttScrollLeft=0,activeProjectTaskId='',activeProjectTaskProjectId='',selectedProjectActivityMonth=isoToday().slice(0,7);
  const projectHistoryEditTargets=new Set(),projectHistorySnapshots=new Map();
  const collapsedRecurringTasks=new Set();
  const collapsedProjectHistory=new Set();
  const projectNoteDirty=new Set();
  const projectOpenNoteMonths=new Set(),projectExtraNoteMonths=new Set();
  const openProjects=new Set();
  function progressMonthLabel(value){const key=progressMonthKeyValue(value);return /^\d{4}-\d{2}$/.test(key)?fmtDate(`${key}-01`,{month:'long',year:'numeric'}):String(value||'');}
  const progressEngine=window.AncoraProgressEngine.createProgressEngine({
    getState:()=>state,
    getSelectedProjectMonth:()=>selectedProjectMonth,
    isoToday,projectMonthKey,progressMonthLabel,progressMonthKeyValue,shiftProgressMonth,
    projectStatusClass,statusIsFinal,projectValue,progressAverage,progressLabel,progressResult,
    recurringWeightedValues,recurringTaskProgress,recurringMonthValues,
    taskIsHabit,habitMonthStats,habitConsistencyStats,habitHistoryPercent,habitMonthDetail,
  });
  const {
    PROJECT_EXCLUDED_STATUSES,isStoredRecurringAutoValue,finalProgressResult,
    resolveCurrentProgress,resolveMonthProgress,resolveHistoryProgress,resolveProgress,
    taskProgress,projectProgress,projectTaskCalcResult,projectStatus,
    ownerEndDate,ownerStartDate,ownerStartPeriod,projectStartPeriod,ownerStartPeriodForExistence,
    ownerExistsInMonth,monthAfterCompletion,currentConcluidaMonth,completionPeriod,
    projectStatusForMonth,lastRecordedStatusAtOrBefore,statusForMonthOnClose,
    finalStatusForMonth,finalStatusProgress,ownerStatusForMonth,isStandByProgressMonth,
    standBySourceMonth,canRecalculateTaskHistory,completionEndDate,projectIsFinalized,
    taskStatusForMonth,taskProgressForMonth,taskHistoryValue,projectHistoryValue,
    recurringHistoryPercent,projectProgressForMonth,projectMonthPeriod,projectMonthClosed,
    lastClosedProjectMonth,projectMonthEverClosed,projectMonthFrozen,projectMonthFrozenDetail,
    projectCloseValue,taskCloseValue,
  }=progressEngine;
  const projects=window.AncoraProjects.createProjects({
    getState:()=>state,getProjectViewState:()=>projectView,
    setProjectViewState:value=>{projectView=value;},
    getSelectedProjectHistoryId:()=>selectedProjectHistoryId,
    setSelectedProjectHistoryId:value=>{selectedProjectHistoryId=value;},
    getProjectMonthEditMode:()=>projectMonthEditMode,
    setProjectMonthEditMode:value=>{projectMonthEditMode=value;},
    getSelectedProjectCalendarMonth:()=>selectedProjectCalendarMonth,
    setSelectedProjectCalendarMonth:value=>{selectedProjectCalendarMonth=value;},
    getSelectedProjectMonth:()=>selectedProjectMonth,
    setSelectedProjectMonth:value=>{selectedProjectMonth=value;},
    getActiveProjectId:()=>activeProjectId,setActiveProjectId:value=>{activeProjectId=value;},
    getProjectMonthNoteTimer:()=>projectMonthNoteTimer,
    setProjectMonthNoteTimer:value=>{projectMonthNoteTimer=value;},
    getShowGanttTasks:()=>showGanttTasks,setShowGanttTasks:value=>{showGanttTasks=value;},
    getGanttGroup:()=>ganttGroup,setGanttGroup:value=>{ganttGroup=value;},
    getProjectGanttScrollLeft:()=>projectGanttScrollLeft,
    setProjectGanttScrollLeft:value=>{projectGanttScrollLeft=value;},
    getActiveProjectTaskId:()=>activeProjectTaskId,
    setActiveProjectTaskId:value=>{activeProjectTaskId=value;},
    getActiveProjectTaskProjectId:()=>activeProjectTaskProjectId,
    setActiveProjectTaskProjectId:value=>{activeProjectTaskProjectId=value;},
    getSelectedProjectActivityMonth:()=>selectedProjectActivityMonth,
    setSelectedProjectActivityMonth:value=>{selectedProjectActivityMonth=value;},
    expandedProjectTasks,projectHistoryEditTargets,projectHistorySnapshots,
    collapsedRecurringTasks,collapsedProjectHistory,projectNoteDirty,projectOpenNoteMonths,
    projectExtraNoteMonths,openProjects,$,$$,isoToday,stamp,uid,fmtDate,escapeHTML,safeDate,
    weekDates,monthWeekLabel,monthWeekRange,monthWeekMatches,setupTopScroll,releaseTopScrolls,
    toast,confirm,saveLocal,scheduleLocalSave,renderPlanner,renderWeekly,renderMonthly,
    renderTaskWeekly,renderHabitsView:(...args)=>renderHabitsView(...args),
    renderHabitDetail:(...args)=>renderHabitDetail(...args),
    habitConsistencyBadge:(...args)=>habitConsistencyBadge(...args),
    taskIsHabit,taskIsQuantityHabit,defaultHabitTarget,habitQuantityDailyTarget,habitMonthStats,
    habitConsistencyStats,habitHistoryPercent,habitMonthDetail,actionAreaName,orderedActionAreas,
    areaNameKey,projectValue,progressLabel,projectStatusClass,statusIsFinal,shiftProgressMonth,
    progressMonthKeyValue,progressMonthLabel,recurringTaskProgress,recurringWeightedValues,
    PROJECT_EXCLUDED_STATUSES,isStoredRecurringAutoValue,finalProgressResult,resolveCurrentProgress,
    resolveMonthProgress,resolveHistoryProgress,resolveProgress,taskProgress,projectProgress,
    projectTaskCalcResult,projectStatus,ownerEndDate,ownerStartDate,ownerStartPeriod,
    projectStartPeriod,ownerStartPeriodForExistence,ownerExistsInMonth,monthAfterCompletion,
    currentConcluidaMonth,completionPeriod,projectStatusForMonth,lastRecordedStatusAtOrBefore,
    statusForMonthOnClose,finalStatusForMonth,finalStatusProgress,ownerStatusForMonth,
    isStandByProgressMonth,standBySourceMonth,canRecalculateTaskHistory,completionEndDate,
    projectIsFinalized,taskStatusForMonth,taskProgressForMonth,taskHistoryValue,projectHistoryValue,
    recurringHistoryPercent,projectProgressForMonth,projectMonthPeriod,projectMonthClosed,
    lastClosedProjectMonth,projectMonthEverClosed,projectMonthFrozen,projectMonthFrozenDetail,
    projectCloseValue,taskCloseValue,TASK_FREQUENCY_LABELS,MONTHLY_TASK_FREQUENCIES,
    PROGRESS_ORIGIN_META,recurrenceNextDate,taskStartLabel,taskEndLabel,projectMonthKey,
    getProjectRecurrenceFilterSaved:()=>projectRecurrenceFilterSaved,
    setProjectRecurrenceFilterSaved:value=>{projectRecurrenceFilterSaved=value;},
  });
  const {
    projectList,projectAreaName,projectArea,projectAreaColor,progressOriginBadge,projectMonthStatusTag,projectStartLabel,projectEndLabel,taskMonthStatusTag,historyStatusOptions,recurringChartBarColor,captureProjectScroll,restoreProjectScroll,projectProgressForView,markProjectMonthClosed,projectMonthState,projectMonthManualProgress,closeProjectMonth,reopenProjectMonthHistory,progressInputValue,progressTrend,progressTrendMarkup,recurringGlobalBadge,progressToneClass,historyValueLabel,projectFrequencyLabel,projectPeriodLabel,projectColorForArea,renderProjectFilters,projectMatchesProgress,projectTaskTypeMatches,filteredProjects,projectTasksForView,projectTaskRow,projectCard,projectFocusOccurrences,projectFocusTaskRow,projectProgressExplanation,renderProjectFocus,projectNoteLabel,projectNotePreview,projectNoteSavedLabel,projectNotesSavedSummary,projectNoteMonths,renderProjectMonthNotes,saveProjectNotes,openProjectFocus,openProjectActivity,renderProjectActivity,projectListView,applyProjectHistoryDraft,projectHistoryRowTarget,startProjectHistoryRowEdit,saveProjectHistoryRow,cancelProjectHistoryRow,historyStatusColor,projectMonthNoteForChart,historyChartTooltip,projectChartPointDetails,bindHistoryChartTooltips,projectHistoryChart,openProjectMonthEditor,applyProjectMonthEdits,saveProjectMonthEdits,closeProjectMonthFromEditor,projectClosePreviewGroups,projectClosePreviewValue,projectClosePreviewResult,taskClosePreviewResult,closePreviewOriginBadge,showProjectClosePreview,confirmProjectClosePreview,historyEditorPeriods,renderHistoryEditor,readHistoryEditor,readStatusHistoryEditor,applyStatusHistoryEditor,projectHistoryRecordedPeriods,projectHistoryPeriodRange,projectHistoryAllView,updateProjectMonthControls,refreshProjectCardStatus,refreshTaskStatusRow,renderProjects,openProjectDialog,saveProject,deleteProject,updateProjectTaskProgressMode,updateProjectTaskRecurrence,updateProjectProgressMode,openProjectTaskDialog,saveProjectTask,deleteProjectTask,deleteProjectOccurrence,findProjectTask,openProjectOccurrence,saveProjectOccurrence,toggleProjectTask,moveProjectTask,projectRecurringEntries,projectOccurrenceEntriesForDate,projectOccurrenceCard,projectOccurrencePlannerRow,projectOccurrenceCompactChip,projectOccurrenceGroupItem,projectOccurrenceItems,projectOccurrenceFlags,recurringNextOccurrence,setProjectView,recurringView,ganttDateValue,ganttMonthStart,ganttMonthEnd,ganttDaysBetween,ganttProgress,scrollGanttToToday,projectGanttView,projectCalendarView,setProgressOriginBadge,decorateProjectProgressModes,decorateRecurringStatuses
  }=projects;
  const habitsUI=window.AncoraHabitsUI.createHabitsUI({
    getActiveHabitId:()=>activeHabitId,setActiveHabitId:value=>{activeHabitId=value;},
    getActiveHabitProjectId:()=>activeHabitProjectId,
    setActiveHabitProjectId:value=>{activeHabitProjectId=value;},
    getSelectedHabitMonth:()=>selectedHabitMonth,
    setSelectedHabitMonth:value=>{selectedHabitMonth=value;},
    getSelectedHabitWeekDate:()=>selectedHabitWeekDate,
    setSelectedHabitWeekDate:value=>{selectedHabitWeekDate=value;},
    $,isoToday,stamp,uid,fmtDate,escapeHTML,weekDates,safeDate,toast,saveLocal,projectList,
    projectAreaColor,projectMonthKey,projectMonthState,projectMonthClosed,projectMonthEverClosed,
    projectFrequencyLabel,findProjectTask,taskIsHabit,taskIsQuantityHabit,taskStatusForMonth,
    taskProgressForMonth,canRecalculateTaskHistory,PROJECT_EXCLUDED_STATUSES,
    isStandByProgressMonth,projectMonthFrozen,activeHabits,habitMonthStats,
    habitConsistencyStats,habitProgress,habitDoneOn,habitTargetOf,habitUnitOf,
    habitQuantityTargetOf,habitQuantityTargetLabel,habitQuantityPeriodShort,habitAmountLabel,
    habitQuantityAmount,habitQuantityDailyTarget,habitQuantityWeekStats,defaultHabitTarget,
    openProjectTaskDialog,updateProjectTaskRecurrence,renderProjects,renderPlanner,renderWeekly,
    renderMonthly,
  });
  const {
    habitConsistencyBadge,openHabitQuantityDialog,commitHabitQuantity,saveHabitQuantity,
    toggleHabitDate,renderHabitsView,openHabitDetail,renderHabitDetail,openNewHabitDialog,
  }=habitsUI;
  function taskStartLabel(task){const value=String(task?.startDate||'').slice(0,10);return value?fmtDate(value,{day:'2-digit',month:'2-digit',year:'numeric'}):'';}
  function taskEndLabel(task){const value=String(task?.endDate||'').slice(0,10);return value?fmtDate(value,{day:'2-digit',month:'2-digit',year:'numeric'}):'';}
  function isImportedRecurrenceNote(note){return /^historico carregado dos prints/i.test(String(note||'').normalize('NFD').replace(/[\u0300-\u036f]/g,''));}
  function recurrenceNextDate(task){return projectTaskNextDate(task,isoToday());}
  let projectChartSubject=null,projectChartTitle='',projectChartYear='';
  let projectClosePreviewMonth='';
  function renderOpenDialogs(){
    if($('#routine-focus-dialog').open)renderFocusRoutine();
    if($('#task-focus-dialog').open)renderTaskFocus();
    if($('#action-focus-dialog')?.open)renderActionFocus();
    if($('#leisure-focus-dialog')?.open)renderLeisureFocus();
  }
  function renderAll(){
    applyMenuLayout();applyMenuIcons();
    renderDay();renderManage();renderHistory();renderTasks();renderTaskReview();renderPlanner();renderWeekly();renderMonthly();renderRegistries();renderTaskWeekly();renderTaskMonthly();renderTaskAnnual();renderTaskCalendar();renderSummaryWorkspace();renderAnchors();renderActions();renderStudies();renderLeisure();renderProjects();renderOccurrences();
    renderOpenDialogs();
  }
  function renderCurrentSection(){
    applyMenuLayout();applyMenuIcons();
    if(currentSection==='timeline')renderTimeline();
    else if(currentSection==='planner'||currentSection==='planner-secondary')renderPlanner();
    else if(currentSection==='weekly')renderWeekly();
    else if(currentSection==='monthly')renderMonthly();
    else if(currentSection==='summary')renderSummaryWorkspace();
    else if(currentSection==='registries')renderRegistries();
    else if(currentSection==='routines'){renderDay();renderManage();renderHistory();}
    else if(currentSection==='anchors')renderAnchors();
    else if(currentSection==='tasks'){renderTasks();renderTaskReview();renderTaskWeekly();renderTaskMonthly();renderTaskAnnual();renderTaskCalendar();}
    else if(currentSection==='occurrences')renderOccurrences();
    else if(currentSection==='actions')renderActions();
    else if(currentSection==='projects')renderProjects();
    else if(currentSection==='studies')renderStudies();
    else if(currentSection==='leisure')renderLeisure();
    else if(currentSection==='settings')renderSettings();
    else renderAll();
    renderOpenDialogs();
  }
  function render(options={}) { if(options.all)renderAll();else renderCurrentSection(); }
  function setSection(section){
    currentSection=section;
    $$('.workspace-view').forEach(view=>view.classList.toggle('active-workspace',view.id===`${section}-workspace`));
    $$('.sidebar-link').forEach(link=>{const active=link.dataset.section===section;link.classList.toggle('active',active);if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});
    renderCurrentSection();
    restoreHorizontalScroll();
    document.body.classList.remove('sidebar-open');updateSidebarToggle();
  }
  function openActionsWeek(date=selectedDate){
    selectedActionWeekDate=date;actionView='week';setSection('actions');
    window.scrollTo({top:0,behavior:'smooth'});
  }
  function updateSidebarToggle(){
    const mobile=window.matchMedia('(max-width:700px)').matches;
    const expanded=mobile?document.body.classList.contains('sidebar-open'):!document.body.classList.contains('sidebar-collapsed');
    const button=$('#sidebar-toggle');
    button.setAttribute('aria-expanded',String(expanded));
    button.setAttribute('aria-label',mobile?(expanded?'Fechar menu':'Abrir menu'):(expanded?'Recolher menu':'Expandir menu'));
  }
  function setView(view) {
    $$('#routines-workspace .tab').forEach(t=>t.classList.toggle('active',t.dataset.view===view));
    $$('#routines-workspace .view').forEach(v=>v.classList.toggle('active-view',v.id===`${view}-view`));
    $('#routines-open-tasks').classList.toggle('hidden',view!=='day');
    if(view==='history')renderHistory(); if(view==='manage')renderManage();
  }
  function setTaskView(view){
    $$('.task-tab').forEach(tab=>tab.classList.toggle('active',tab.dataset.taskView===view));
    $$('.task-view').forEach(section=>section.classList.toggle('active-view',section.id===`task-${view}-view`));
    $('#task-day-navigator').classList.toggle('hidden',view!=='day');
    $('#task-date-label').classList.toggle('hidden',view!=='day');
    $('#task-open-planner').classList.toggle('hidden',view!=='day');
    if(view==='history'||view==='manage')renderTasks();
    if(view==='week')renderTaskWeekly();
    if(view==='month')renderTaskMonthly();
    if(view==='annual')renderTaskAnnual();
    if(view==='calendar')renderTaskCalendar();
    if(view==='review')renderTaskReview();
  }
  function buildWeekdayOptions(selected=[0,1,2,3,4,5,6],target='#weekday-options') {
    $(target).innerHTML = WEEKDAYS.map((day,i)=>`<label class="weekday-option"><input type="checkbox" value="${i}" ${selected.includes(i)?'checked':''}><span>${day}</span></label>`).join('');
  }
  function updateItemOrderButtons() {
    const rows=$$('.item-editor-row',$('#routine-items-editor'));
    rows.forEach((row,index)=>{row.querySelector('[data-move="up"]').disabled=index===0;row.querySelector('[data-move="down"]').disabled=index===rows.length-1;});
  }
  function addItemEditor(item='') {
    const row=document.createElement('div'); row.className='item-editor-row';
    row.dataset.itemId=typeof item==='string'?uid():item.id;
    const value=typeof item==='string'?item:item.label;
    const description=typeof item==='string'?'':item.description||'';
    row.innerHTML=`<div class="item-editor-main"><div class="item-order-actions"><button type="button" data-move="up" aria-label="Mover passo para cima" title="Mover para cima">↑</button><button type="button" data-move="down" aria-label="Mover passo para baixo" title="Mover para baixo">↓</button></div><input class="text-input item-name-input" maxlength="120" value="${escapeHTML(value)}" aria-label="Nome do passo" placeholder="Nome do passo"><button type="button" class="remove-item" aria-label="Remover passo">×</button></div><textarea class="text-input description-input item-description-input" maxlength="300" rows="2" aria-label="Descrição do passo ${escapeHTML(value||'novo')}" placeholder="Descrição do passo (opcional)">${escapeHTML(description)}</textarea>`;
    $('#routine-items-editor').append(row);updateItemOrderButtons();
  }
  function openRoutineDialog(id=null) {
    const r=state.routines.find(x=>x.id===id && !x.deleted);
    $('#routine-form').reset(); $('#routine-id').value=r?.id||''; $('#routine-dialog-title').textContent=r?'Editar rotina':'Nova rotina';
    $('#routine-name').value=r?.name||''; $('#routine-description').value=r?.description||''; $('#routine-notes').value=r?.notes||''; $('#routine-notes-field').classList.toggle('hidden',!r); $('#routine-icon').value=r?.icon||'✨'; $('#routine-color').value=r?.color||'#e8a59c';$('#routine-time').value=r?.scheduledTime||'';$('#routine-duration').value=r?.durationMinutes||'';
    $('#routine-start').value=r?.startDate||''; $('#routine-end').value=r?.endDate||'';
    buildWeekdayOptions(r?.weekdays||[0,1,2,3,4,5,6]);
    $('#routine-items-editor').innerHTML=''; (r?.items.filter(i=>i.active!==false)||['']).forEach(addItemEditor);
    $('#delete-routine').classList.toggle('hidden',!r);refreshColorPalettes(); $('#routine-dialog').showModal();
  }
  function saveRoutine(event) {
    event.preventDefault();
    const id=$('#routine-id').value||uid(), existing=state.routines.find(x=>x.id===id), name=$('#routine-name').value.trim();
    const items=$$('.item-editor-row',$('#routine-items-editor')).map(row=>({id:row.dataset.itemId,label:$('.item-name-input',row).value.trim(),description:$('.item-description-input',row).value.trim(),active:true})).filter(item=>item.label);
    if(!name){toast('Dê um nome para a rotina.');return;}
    if(!items.length){toast('Adicione pelo menos um passo.');return;}
    const weekdays=$$('#weekday-options input:checked').map(input=>Number(input.value));
    if(!weekdays.length){toast('Escolha ao menos um dia da semana.');return;}
    if($('#routine-end').value && $('#routine-start').value && $('#routine-end').value < $('#routine-start').value){toast('A data final precisa ser igual ou posterior à data inicial.');return;}
    const previousItems=new Map((existing?.items||[]).map(item=>[item.id,item]));
    const next={id,name,description:$('#routine-description').value.trim(),notes:existing?$('#routine-notes').value.trim():'',icon:$('#routine-icon').value.trim()||'✨',color:$('#routine-color').value,scheduledTime:$('#routine-time').value,durationMinutes:Number($('#routine-duration').value)||45,weekdays,startDate:$('#routine-start').value,endDate:$('#routine-end').value,items:items.map(item=>({...previousItems.get(item.id),...item})),updatedAt:stamp(),deleted:false};
    if(existing)state.routines=state.routines.map(x=>x.id===id?next:x);else state.routines.push(next);
    for(const [date,day] of Object.entries(state.history))if(date>=isoToday()&&!day.finalized)reconcileDay(date,day,state.routines);
    saveLocal(); $('#routine-dialog').close(); render(); toast('Rotina salva.');
  }
  function updateTaskItemOrderButtons(){
    const rows=$$('.item-editor-row',$('#task-items-editor'));
    rows.forEach((row,index)=>{row.querySelector('[data-task-move="up"]').disabled=index===0;row.querySelector('[data-task-move="down"]').disabled=index===rows.length-1;});
  }
  function addTaskItemEditor(item=''){
    const row=document.createElement('div');row.className='item-editor-row';
    row.dataset.itemId=typeof item==='string'?uid():item.id;
    const label=typeof item==='string'?item:item.label,description=typeof item==='string'?'':item.description||'';
    row.innerHTML=`<div class="item-editor-main"><div class="item-order-actions"><button type="button" data-task-move="up" aria-label="Mover passo para cima">↑</button><button type="button" data-task-move="down" aria-label="Mover passo para baixo">↓</button></div><input class="text-input item-name-input" maxlength="120" value="${escapeHTML(label)}" aria-label="Nome do passo" placeholder="Nome do passo"><button type="button" class="remove-item task-remove-item" aria-label="Remover passo">×</button></div><textarea class="text-input description-input item-description-input" maxlength="300" rows="2" aria-label="Descrição do passo" placeholder="Descrição do passo (opcional)">${escapeHTML(description)}</textarea>`;
    $('#task-items-editor').append(row);updateTaskItemOrderButtons();
  }
  function updateTaskFrequency(){
    const frequency=$('#task-frequency').value,monthly=MONTHLY_TASK_FREQUENCIES.includes(frequency),anchored=frequency==='biweekly'||monthly;
    $('#task-start').required=anchored;
    $('#task-month-week-field').classList.toggle('hidden',!monthly);
    $('#task-biweekly-hint').classList.toggle('hidden',!anchored);
    $('#task-biweekly-hint').textContent=monthly?'A repetição conta a partir do mês da data inicial e ocorre sempre na semana escolhida.':'A repetição quinzenal conta a partir da semana da data inicial, de segunda a domingo.';
    if(anchored&&!$('#task-start').value)$('#task-start').value=selectedDate;
  }
  function updateTaskKind(){
    const hints={regular:'Pode ser concluída com ou sem passos.',block:'Aparece em um cartão separado e pode ser concluído com ou sem passos.',consultation:'Aparece nos dias agendados e desaparece quando o dia passa, sem exigir conclusão.'};
    $('#task-kind-hint').textContent=hints[$('#task-kind').value]||hints.regular;
  }
  function openTaskDialog(id=null){
    const task=state.tasks.find(item=>item.id===id&&!item.deleted);
    $('#task-form').reset();$('#task-id').value=task?.id||'';
    $('#task-dialog-title').textContent=task?'Editar tarefa':'Nova tarefa';
    $('#task-name').value=task?.name||'';$('#task-description').value=task?.description||'';$('#task-notes').value=task?.notes||'';$('#task-notes-field').classList.toggle('hidden',!task);
    $('#task-icon').value=task?.icon||'✓';$('#task-color').value=task?.color||'#87aaa2';
    $('#task-time').value=task?.scheduledTime||'';$('#task-duration').value=task?.durationMinutes||'';$('#task-frequency').value=task?.frequency||'weekly';$('#task-kind').value=task?.consultation===true?'consultation':task?.kind==='block'?'block':'regular';
    $('#task-area').innerHTML=taskAreaOptions(task?.areaId||'');$('#task-area').value=task?.areaId||'';
    $('#task-month-week').value=String(task?.monthWeek||1);
    $('#task-start').value=task?.startDate||'';$('#task-end').value=task?.endDate||'';
    buildWeekdayOptions(task?.weekdays||[safeDate(selectedDate).getDay()],'#task-weekday-options');
    $('#task-items-editor').innerHTML='';(task?.items||[]).filter(item=>item.active!==false).forEach(addTaskItemEditor);
    updateTaskFrequency();updateTaskKind();$('#task-delete').classList.toggle('hidden',!task);refreshColorPalettes();$('#task-dialog').showModal();
  }
  function saveTask(event){
    event.preventDefault();
    const id=$('#task-id').value||uid(),existing=state.tasks.find(task=>task.id===id),name=$('#task-name').value.trim();
    const frequency=$('#task-frequency').value,weekdays=$$('#task-weekday-options input:checked').map(input=>Number(input.value));
    const items=$$('.item-editor-row',$('#task-items-editor')).map(row=>({id:row.dataset.itemId,label:$('.item-name-input',row).value.trim(),description:$('.item-description-input',row).value.trim(),active:true})).filter(item=>item.label);
    if(!name){toast('Dê um nome para a tarefa.');return;}
    if(!weekdays.length){toast('Escolha ao menos um dia da semana.');return;}
    if((frequency==='biweekly'||MONTHLY_TASK_FREQUENCIES.includes(frequency))&&!$('#task-start').value){toast('Escolha a data inicial desta recorrência.');return;}
    if($('#task-end').value&&$('#task-start').value&&$('#task-end').value<$('#task-start').value){toast('A data final precisa ser igual ou posterior à inicial.');return;}
    const oldItems=new Map((existing?.items||[]).map(item=>[item.id,item]));
    const kind=$('#task-kind').value;
    const next={id,name,description:$('#task-description').value.trim(),notes:existing?$('#task-notes').value.trim():'',icon:$('#task-icon').value.trim()||'✓',color:$('#task-color').value,areaId:$('#task-area').value,scheduledTime:$('#task-time').value,durationMinutes:Number($('#task-duration').value)||45,kind:kind==='block'?'block':'regular',consultation:kind==='consultation',frequency,monthWeek:MONTHLY_TASK_FREQUENCIES.includes(frequency)?Number($('#task-month-week').value)||1:null,weekdays,startDate:$('#task-start').value,endDate:$('#task-end').value,items:items.map(item=>({...oldItems.get(item.id),...item})),createdAt:existing?.createdAt||existing?.updatedAt||stamp(),updatedAt:stamp(),deleted:false};
    if(existing)state.tasks=state.tasks.map(task=>task.id===id?next:task);else state.tasks.push(next);
    for(const [date,day] of Object.entries(state.taskHistory))if(date>=isoToday())reconcileTaskDay(date,day,state.tasks);
    saveLocal();$('#task-dialog').close();render();toast('Tarefa salva.');
  }
  function deleteTask(){
    const task=state.tasks.find(item=>item.id===$('#task-id').value);if(!task)return;
    if(!confirm(`Excluir “${task.name}”? Os registros anteriores permanecem no histórico.`))return;
    task.deleted=true;task.updatedAt=stamp();
    for(const [date,day] of Object.entries(state.taskHistory))if(date>=isoToday())reconcileTaskDay(date,day,state.tasks);
    saveLocal();$('#task-dialog').close();render();toast('Tarefa excluída.');
  }
  function deleteRoutine() {
    const id=$('#routine-id').value;if(!id)return;
    const r=state.routines.find(x=>x.id===id); if(!r)return;
    if(!confirm(`Excluir “${r.name}”? Os registros antigos continuam no histórico.`))return;
    r.deleted=true;r.updatedAt=stamp();
    for(const [date,day] of Object.entries(state.history))if(date>=isoToday()&&!day.finalized)reconcileDay(date,day,state.routines);
    saveLocal();$('#routine-dialog').close();render();toast('Rotina excluída.');
  }
  function removeRoutineFromDay(routineId) {
    const day=ensureDay(selectedDate),routine=day.routines[routineId];if(!routine)return;
    if(!confirm(`Remover “${routine.name}” de ${fmtDate(selectedDate)}? O registro e seus passos serão excluídos somente deste dia. A programação da rotina continua igual.`))return;
    day.excludedRoutines={...day.excludedRoutines,[routineId]:stamp()};
    delete day.routines[routineId];day.updatedAt=stamp();
    if(activeRoutineId===routineId){activeRoutineId=null;$('#routine-focus-dialog').close();}
    saveLocal();render();toast('Rotina removida apenas deste dia.');
  }
  function removeTaskFromDay(taskId,date=selectedDate){
    const day=ensureTaskDay(date),task=day.tasks[taskId];if(!task)return;
    if(day.finalized){toast('Este dia já foi concluído e não pode mais ser alterado.');return;}
    if(!confirm(`Remover “${task.name}” de ${fmtDate(date)}? O registro e seus passos serão excluídos somente deste dia. A programação da tarefa continua igual.`))return;
    day.excludedTasks={...day.excludedTasks,[taskId]:stamp()};
    delete day.tasks[taskId];day.updatedAt=stamp();
    if(activeTaskId===taskId&&(activeTaskDate||selectedDate)===date)$('#task-focus-dialog').close();
    saveLocal();render();toast('Tarefa removida apenas deste dia.');
  }
  function finishRoutineDay() {
    const day=ensureDay(selectedDate);if(day.finalized)return;
    if(!confirm('Concluir as rotinas deste dia? Os passos ainda abertos serão registrados como não realizados.'))return;
    const now=stamp();
    for(const r of Object.values(day.routines))for(const i of r.items)if(!i.done){i.done=false;i.changedAt=now;}
    day.finalized=true;day.updatedAt=now;
    saveLocal();render();toast('Rotinas registradas no histórico.');
  }
  function finishTaskDay(){
    const day=ensureTaskDay(selectedDate);if(day.finalized)return;
    if(!confirm('Concluir as tarefas e blocos deste dia? Os itens ainda abertos serão registrados como não realizados.'))return;
    const now=stamp();markOpenTasksNotDone(day,now);
    day.finalized=true;day.updatedAt=now;
    saveLocal();render();toast('Tarefas e blocos registrados no histórico.');
  }
  function setSelectedDate(date) {
    if(!date)return; selectedDate=date;ensureDay(date);ensureTaskDay(date);saveLocal();renderDay();renderTasks();renderPlanner();renderWeekly();renderTaskWeekly();renderSummary();
  }
  function shiftSelectedDate(amount){
    const date=safeDate(selectedDate);date.setDate(date.getDate()+amount);
    setSelectedDate(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`);
  }
  function shiftWeek(amount){
    const date=safeDate(selectedWeekDate);date.setDate(date.getDate()+amount*7);
    selectedWeekDate=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    renderWeekly();
  }
  function shiftTaskWeek(amount){
    const date=safeDate(selectedTaskWeekDate);date.setDate(date.getDate()+amount*7);
    selectedTaskWeekDate=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    renderTaskWeekly();
  }
  function csvCell(value) { return `"${String(value??'').replace(/"/g,'""')}"`; }
  function exportCSV() {
    const rows=[['Data','Rotina','Ícone','Passo','Status','Dia concluído','Descrição da rotina','Descrição do passo','Horário agendado','Duração (minutos)','Anotações do dia']];
    for(const date of new Set([...Object.keys(state.history),...Object.keys(state.dayNotes||{})].sort())) {
      const day=state.history[date]||{},note=state.dayNotes?.[date]?.text||'';
      const previous=rows.length;
      for(const routine of Object.values(day.routines||{}))for(const item of routine.items||[]) rows.push([date,routine.name,routine.icon,item.label,item.done?'Realizado':'Não realizado',day.finalized?'Sim':'Não',routine.description||'',item.description||'',routine.scheduledTime||'',routine.durationMinutes||45,note]);
      if(previous===rows.length&&note)rows.push([date,'','','','','','','','','',note]);
    }
    if(rows.length===1){toast('Ainda não há registros para exportar.');return;}
    const csv='\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=`ancora-historico-${isoToday()}.csv`;a.click();URL.revokeObjectURL(url);toast('Histórico exportado em CSV.');
  }
  function exportTaskCSV(){
    const rows=[['Data','Frequência','Tipo','Tarefa','Ícone','Tarefa concluída','Resultado do bloco','Adiada para','Histórico de adiamentos','Passo','Passo realizado','Descrição da tarefa','Descrição do passo','Horário sugerido','Duração (minutos)']];
    for(const date of Object.keys(state.taskHistory).sort())for(const task of Object.values(state.taskHistory[date].tasks||{})){
      const consultation=taskIsConsultation(task),postponedTo=task.reviewStatus==='postponed'?(task.postponedTo||''):'',postponeHistory=taskPostponementHistory(task,date).map(entry=>`${entry.from} → ${entry.to}`).join(' | ');
      const base=[date,taskFrequencyLabel(task.frequency),consultation?'Consulta':task.kind==='block'?'Bloco':'Regular',task.name,task.icon,consultation&&!task.done?'Não se aplica':task.done?'Sim':'Não',task.kind==='block'?blockStatusLabel(blockStatusOf(task)):'',postponedTo,postponeHistory];
      if(!task.items?.length)rows.push([...base,'','',task.description||'','',task.scheduledTime||'',task.durationMinutes||45]);
      else for(const item of task.items)rows.push([...base,item.label,consultation&&!item.done?'Não se aplica':item.done?'Sim':'Não',task.description||'',item.description||'',task.scheduledTime||'',task.durationMinutes||45]);
    }
    if(rows.length===1){toast('Ainda não há tarefas no histórico.');return;}
    const csv='\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');
    link.href=url;link.download=`ancora-tarefas-${isoToday()}.csv`;link.click();URL.revokeObjectURL(url);toast('Histórico de tarefas exportado em CSV.');
  }
  function toast(message) {
    const node=$('#toast'); node.textContent=message;node.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),3200);
  }

  $$('.sidebar-link').forEach(link=>link.addEventListener('click',()=>setSection(link.dataset.section)));
  try{if(localStorage.getItem(SIDEBAR_KEY)==='true')document.body.classList.add('sidebar-collapsed');}catch{}
  updateSidebarToggle();
  $('#sidebar-toggle').onclick=()=>{
    if(window.matchMedia('(max-width:700px)').matches)document.body.classList.toggle('sidebar-open');
    else{const collapsed=document.body.classList.toggle('sidebar-collapsed');try{localStorage.setItem(SIDEBAR_KEY,String(collapsed));}catch{}}
    updateSidebarToggle();
  };
  $('#sidebar-scrim').onclick=()=>{document.body.classList.remove('sidebar-open');updateSidebarToggle();};
  window.matchMedia('(max-width:700px)').addEventListener('change',()=>{document.body.classList.remove('sidebar-open');updateSidebarToggle();});
  $('.brand').onclick=event=>{event.preventDefault();setSection('timeline');};
  $$('#routines-workspace .tab').forEach(tab=>tab.addEventListener('click',()=>setView(tab.dataset.view)));
  $$('.planner-daily-tab').forEach(tab=>tab.addEventListener('click',()=>{
    const view=tab.dataset.plannerView;
    $$('.planner-daily-tab').forEach(button=>button.classList.toggle('active',button===tab));
    $$('.planner-daily-panel').forEach(panel=>panel.classList.toggle('active-panel',panel.id===`planner-${view}-panel`));
    if(view==='entries')renderEntries();
  }));
  $$('.task-tab').forEach(tab=>tab.addEventListener('click',()=>setTaskView(tab.dataset.taskView)));
  $('#prev-day').onclick=$('#planner-prev-day').onclick=$('#timeline-prev-day').onclick=$('#planner-secondary-prev-day').onclick=$('#task-prev-day').onclick=()=>shiftSelectedDate(-1);
  $('#next-day').onclick=$('#planner-next-day').onclick=$('#timeline-next-day').onclick=$('#planner-secondary-next-day').onclick=$('#task-next-day').onclick=()=>shiftSelectedDate(1);
  $('#today-button').onclick=()=>setSelectedDate(isoToday());$('#selected-date').onchange=e=>setSelectedDate(e.target.value);
  $('#planner-today').onclick=()=>setSelectedDate(isoToday());$('#planner-date').onchange=e=>setSelectedDate(e.target.value);
  $('#timeline-today').onclick=()=>setSelectedDate(isoToday());$('#timeline-date').onchange=e=>setSelectedDate(e.target.value);
  $('#planner-secondary-today').onclick=()=>setSelectedDate(isoToday());$('#planner-secondary-date').onchange=e=>setSelectedDate(e.target.value);
  $('#routines-open-tasks').onclick=()=>{setSection('tasks');setTaskView('day');window.scrollTo({top:0,behavior:'smooth'});};
  $('#task-open-planner').onclick=()=>{setSection('routines');setView('day');window.scrollTo({top:0,behavior:'smooth'});};
  $('#planner-notes-input').addEventListener('input',event=>{
    state.dayNotes[selectedDate]={text:event.target.value,updatedAt:stamp()};
    scheduleLocalSave();
  });
  $('#planner-entries-input').addEventListener('input',event=>{
    state.globalEntries={text:event.target.value,updatedAt:stamp()};
    scheduleLocalSave();
  });
  $('#weekly-notes-input').addEventListener('input',event=>{
    state.weekNotes=state.weekNotes||{};
    state.weekNotes[weekDates(selectedWeekDate)[0]]={text:event.target.value,updatedAt:stamp()};
    scheduleLocalSave();
  });
  $('#monthly-notes-input').addEventListener('input',event=>{
    state.monthNotes=state.monthNotes||{};
    state.monthNotes[selectedMonthlyMonth]={text:event.target.value,updatedAt:stamp()};
    scheduleLocalSave();
  });
  $('#weekly-registry-input').addEventListener('input',event=>{
    state.weekRegistries=state.weekRegistries||{};
    state.weekRegistries[weekDates(selectedWeekDate)[0]]={text:event.target.value,updatedAt:stamp()};
    scheduleLocalSave();
  });
  $('#monthly-registry-input').addEventListener('input',event=>{
    state.monthRegistries=state.monthRegistries||{};
    state.monthRegistries[selectedMonthlyMonth]={text:event.target.value,updatedAt:stamp()};
    scheduleLocalSave();
  });
  ['planner-notes-input','planner-entries-input','weekly-notes-input','monthly-notes-input','weekly-registry-input','monthly-registry-input'].forEach(id=>{
    const input=document.getElementById(id);
    if(input)input.addEventListener('change',flushScheduledLocalSave);
  });
  $('#task-today').onclick=()=>setSelectedDate(isoToday());$('#task-date').onchange=e=>setSelectedDate(e.target.value);
  window.AncoraRecordsEvents.bindRecordsEvents({
    getSelectedSummaryMonth:()=>selectedSummaryMonth,
    setSelectedSummaryMonth:value=>{selectedSummaryMonth=value;},
    setSelectedSummaryView:value=>{selectedSummaryView=value;},
    getSelectedEsmaltesMonth:()=>selectedEsmaltesMonth,
    setSelectedEsmaltesMonth:value=>{selectedEsmaltesMonth=value;},
    setSelectedMedidasView:value=>{selectedMedidasView=value;},
    setSelectedMedidasPeriod:value=>{selectedMedidasPeriod=value;},
    setSelectedMedidasMode:value=>{selectedMedidasMode=value;},
    setSelectedMedidaKey:value=>{selectedMedidaKey=value;},
    getMedidasSearch:()=>medidasSearch,setMedidasSearch:value=>{medidasSearch=value;},
    $,$$,isoToday,renderSummary,renderSummaryWorkspace,renderEsmaltes,esmaltesLatestMonth,
    openEsmalteDialog,renderMedidas,openMeasurementDialog,exportMeasurementsCSV,
    importarLegadoAutomatico,importarLegadoMedidas,deleteMeasurement,filtrarMedidasHistorico,
    showMedidasTip,hideMedidasTip,saveMeasurement,deleteEsmalte,saveEsmalte,setSelectedDate,
    setSection,setTaskView,setView,
  });
  $('#weekly-prev').onclick=()=>shiftWeek(-1);$('#weekly-next').onclick=()=>shiftWeek(1);
  $('#weekly-today').onclick=()=>{selectedWeekDate=isoToday();renderWeekly();};
  $('#weekly-date').onchange=e=>{if(e.target.value){selectedWeekDate=e.target.value;renderWeekly();}};
  $$('.weekly-tab').forEach(button=>button.onclick=()=>{selectedWeeklyView=button.dataset.weeklyView==='groups'?'groups':'days';renderWeekly();});
  $('#weekly-groups').addEventListener('click',event=>{
    const task=event.target.closest('[data-open-task]');if(task){openTaskFocus(task.dataset.openTask,task.dataset.taskDate);return;}
    const action=event.target.closest('[data-open-action]');if(action){openActionFocus(action.dataset.openAction);return;}
    const study=event.target.closest('[data-open-study]');if(study){openActionDialog(study.dataset.openStudy,'',true);return;}
    const leisure=event.target.closest('[data-open-leisure]');if(leisure){openLeisureFocus(leisure.dataset.openLeisure);return;}
    const occurrence=event.target.closest('[data-open-occurrence]');if(occurrence)openOccurrenceFocusFromElement(occurrence);
  });
  const shiftMonthlyMonth=amount=>{const [year,month]=selectedMonthlyMonth.split('-').map(Number),date=new Date(year,month-1+amount,1);selectedMonthlyMonth=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;renderMonthly();};
  $('#monthly-prev').onclick=()=>shiftMonthlyMonth(-1);$('#monthly-next').onclick=()=>shiftMonthlyMonth(1);
  $('#monthly-today').onclick=()=>{selectedMonthlyMonth=isoToday().slice(0,7);renderMonthly();};
  $('#monthly-date').onchange=event=>{if(event.target.value){selectedMonthlyMonth=event.target.value;renderMonthly();}};
  $$('.monthly-tab').forEach(button=>button.onclick=()=>{selectedMonthlyView=button.dataset.monthlyView==='groups'?'groups':'weeks';renderMonthly();});
  $('#monthly-groups').addEventListener('click',event=>{
    const task=event.target.closest('[data-open-task]');if(task){openTaskFocus(task.dataset.openTask,task.dataset.taskDate);return;}
    const action=event.target.closest('[data-open-action]');if(action){openActionFocus(action.dataset.openAction);return;}
    const study=event.target.closest('[data-open-study]');if(study){openActionDialog(study.dataset.openStudy,'',true);return;}
    const leisure=event.target.closest('[data-open-leisure]');if(leisure){openLeisureFocus(leisure.dataset.openLeisure);return;}
    const occurrence=event.target.closest('[data-open-occurrence]');if(occurrence)openOccurrenceFocusFromElement(occurrence);
  });
  window.AncoraRegistriesEvents.bindRegistriesEvents({
    setSelectedRegistriesView:value=>{selectedRegistriesView=value;},
    setSelectedRecordTypeCategory:value=>{selectedRecordTypeCategory=value;},
    setRecordDirectorySearch:value=>{recordDirectorySearch=value;},
    setRecordTypeSearch:value=>{recordTypeSearch=value;},
    setRecordLinkedSearch:value=>{recordLinkedSearch=value;},
    setSelectedRecordTypeView:value=>{selectedRecordTypeView=value;},
    getRecordTypeSort:()=>recordTypeSort,setRecordTypeSort:value=>{recordTypeSort=value;},
    setSelectedRecordLinkedView:value=>{selectedRecordLinkedView=value;},
    getRecordLinkedSort:()=>recordLinkedSort,setRecordLinkedSort:value=>{recordLinkedSort=value;},
    $,$$,openRecordTypeDialog,renderRegistries,renderRecordTypes,renderRecordDirectory,
    renderRecordLinked,updateRecordTypeKindUI,saveRecordType,deleteRecordType,openTaskFocus,
    openFocusRoutine,toast,openTaskDialog,openRoutineDialog,
  });
  $('#task-week-prev').onclick=()=>shiftTaskWeek(-1);$('#task-week-next').onclick=()=>shiftTaskWeek(1);
  $('#task-week-today').onclick=()=>{selectedTaskWeekDate=isoToday();renderTaskWeekly();};
  $('#task-week-date').onchange=e=>{if(e.target.value){selectedTaskWeekDate=e.target.value;renderTaskWeekly();}};
  const syncTaskFilters=(source,renderSource=true)=>{const calendar=source==='calendar',frequency=$(calendar?'#task-calendar-filter-frequency':'#task-filter-frequency').value,kind=$(calendar?'#task-calendar-filter-kind':'#task-filter-kind').value;$(calendar?'#task-filter-frequency':'#task-calendar-filter-frequency').value=frequency;$(calendar?'#task-filter-kind':'#task-calendar-filter-kind').value=kind;if(renderSource)renderTasks();renderTaskCalendar();};
  $('#task-manage-filters').addEventListener('change',()=>syncTaskFilters('manage'));
  $('#task-calendar-filters').addEventListener('change',()=>syncTaskFilters('calendar'));
  $('#task-review-filters').addEventListener('change',renderTaskReview);$('#task-review-filters').addEventListener('input',event=>{if(event.target.id==='task-review-search')renderTaskReview();});
  $('#task-review-clear').onclick=()=>{const search=$('#task-review-search');if(search)search.value='';clearMultiSelect($('#task-review-frequency'));setMultiSelectValues('#task-review-status',['open']);$('#task-review-period').value='90';renderTaskReview();};
  $('#task-review-list').addEventListener('click',event=>{const action=event.target.closest('[data-review-action]'),card=event.target.closest('[data-review-date][data-review-task]');if(action&&card)reviewTaskOccurrence(card.dataset.reviewDate,card.dataset.reviewTask,action.dataset.reviewAction);});
  const clearTaskFilters=()=>{$('#task-filter-frequency').value='';$('#task-filter-kind').value='';$('#task-filter-area').value='';$('#task-calendar-filter-frequency').value='';$('#task-calendar-filter-kind').value='';renderTasks();renderTaskCalendar();};
  $('#task-clear-filters').onclick=$('#task-calendar-clear-filters').onclick=clearTaskFilters;
  $('#task-manage-areas').onclick=()=>{$('#task-dialog').close();selectedSettingsView='categories';setSection('settings');$('#settings-workspace .area-settings-panel')?.scrollIntoView({behavior:'smooth',block:'start'});};
  const renderTaskMonthViews=()=>{renderTaskMonthly();renderTaskCalendar();};
  const shiftTaskMonth=amount=>{const [year,month]=selectedTaskMonth.split('-').map(Number),date=new Date(year,month-1+amount,1);selectedTaskMonth=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;renderTaskMonthViews();};
  $('#task-month-prev').onclick=$('#task-calendar-prev').onclick=()=>shiftTaskMonth(-1);$('#task-month-next').onclick=$('#task-calendar-next').onclick=()=>shiftTaskMonth(1);
  $('#task-month-today').onclick=$('#task-calendar-today').onclick=()=>{selectedTaskMonth=isoToday().slice(0,7);renderTaskMonthViews();};
  $('#task-month-date').onchange=$('#task-calendar-date').onchange=event=>{if(event.target.value){selectedTaskMonth=event.target.value;renderTaskMonthViews();}};
  $('#task-annual-prev').onclick=()=>{selectedTaskYear--;renderTaskAnnual();};$('#task-annual-next').onclick=()=>{selectedTaskYear++;renderTaskAnnual();};$('#task-annual-today').onclick=()=>{selectedTaskYear=Number(isoToday().slice(0,4));renderTaskAnnual();};$('#task-annual-year').onchange=event=>{const year=Number(event.target.value);if(year>=2000&&year<=2100){selectedTaskYear=year;renderTaskAnnual();}};
  const shiftActionWeek=amount=>{const date=safeDate(selectedActionWeekDate);date.setDate(date.getDate()+amount*7);selectedActionWeekDate=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;renderActions();};
  $('#action-week-prev').onclick=()=>shiftActionWeek(-1);$('#action-week-next').onclick=()=>shiftActionWeek(1);
  $('#action-week-today').onclick=()=>{selectedActionWeekDate=isoToday();renderActions();};
  $('#action-week-date').onchange=e=>{if(e.target.value){selectedActionWeekDate=e.target.value;renderActions();}};
  $$('.action-tab').forEach(button=>button.onclick=()=>{actionView=button.dataset.actionView;renderActions();});
  $('#action-toggle-completed').onclick=()=>{hideCompletedActions=!hideCompletedActions;renderActions();};
  $('#action-list-filters').addEventListener('input',renderActions);
  $('#action-list-filters').addEventListener('change',renderActions);
  $('#action-clear-filters').onclick=()=>{
    $('#action-filter-search').value='';
    $('#action-filter-month').value='';
    $('#action-filter-due-from').value='';
    $('#action-filter-due-to').value='';
    $$('#action-list-filters [data-multi-select]').forEach(clearMultiSelect);
    renderActions();
  };
  const shiftActionPeriod=amount=>{const [year,month]=selectedActionMonth.split('-').map(Number),next=new Date(year,month-1+(actionView==='annual'?amount*12:amount),1);selectedActionMonth=`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}`;renderActions();};
  $('#action-prev-month').onclick=()=>shiftActionPeriod(-1);$('#action-next-month').onclick=()=>shiftActionPeriod(1);
  $('#action-current-month').onclick=()=>{selectedActionMonth=isoToday().slice(0,7);renderActions();};
  $('#action-month').onchange=event=>{if(event.target.value){selectedActionMonth=event.target.value;renderActions();}};
  let projectRecurrenceFilterSaved='';
  document.addEventListener('click',event=>{const button=event.target.closest('.project-tab');if(!button)return;event.preventDefault();setProjectView(button.dataset.projectView);});
  document.addEventListener('click',event=>{const shift=event.target.closest('[data-project-calendar-shift]');if(shift){const date=safeDate(`${selectedProjectCalendarMonth}-01`);date.setMonth(date.getMonth()+Number(shift.dataset.projectCalendarShift));selectedProjectCalendarMonth=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;if(projectView==='calendar')$('#projects-content').innerHTML=projectCalendarView();return;}if(event.target.closest('[data-project-calendar-today]')){selectedProjectCalendarMonth=isoToday().slice(0,7);if(projectView==='calendar')$('#projects-content').innerHTML=projectCalendarView();}});
  $('#project-filter-search').addEventListener('input',renderProjects);
  $('#project-clear-filters').onclick=()=>{$$('#projects-workspace .project-toolbar input').forEach(input=>input.value='');$$('#projects-workspace .project-toolbar select').forEach(select=>select.selectedIndex=0);if(projectView==='recurring'||projectView==='calendar')$('#project-filter-recurring').value='yes';if(projectView==='calendar')$('#projects-content').innerHTML=projectCalendarView();else renderProjects();};
  $('#project-snapshot').onclick=()=>showProjectClosePreview(selectedProjectMonth);$('#project-reopen-history').onclick=reopenProjectMonthHistory;
  $('#add-project').onclick=()=>openProjectDialog();$('#project-form').addEventListener('submit',saveProject);$('#delete-project').onclick=deleteProject;
  for(const selector of ['#project-filter-area','#project-filter-status','#project-filter-type','#project-filter-recurring','#project-filter-year','#project-filter-progress','#project-sort'])$(selector).addEventListener('change',renderProjects);
  $('#project-form').addEventListener('submit',()=>setTimeout(()=>{const id=$('#project-id').value,project=projectList().find(item=>item.id===id);if(project){project.progress=projectValue($('#project-progress').value);project.updatedAt=stamp();saveLocal();renderProjects();}},0));
  $('#project-form').addEventListener('submit',()=>setTimeout(()=>{const project=projectList().find(item=>item.id===$('#project-id').value);if(project){project.history=readHistoryEditor('#project-history-editor');applyStatusHistoryEditor('#project-history-editor',project);project.updatedAt=stamp();saveLocal();renderProjects();}},0));
  $('#projects-content').addEventListener('click',event=>{const edit=event.target.closest('[data-edit-project]');if(edit)setTimeout(()=>{const project=projectList().find(item=>item.id===edit.dataset.editProject);$('#project-progress').value=progressInputValue(project?.progress);updateProjectProgressMode();},0);});
  $('#project-task-form').addEventListener('submit',()=>setTimeout(()=>{const taskId=$('#project-task-id').value,owner=projectList().flatMap(project=>project.tasks).find(task=>task.id===taskId);if(owner){owner.history=readHistoryEditor('#project-task-history-editor');applyStatusHistoryEditor('#project-task-history-editor',owner);owner.updatedAt=stamp();saveLocal();renderProjects();}},0));
  $('#project-task-form').addEventListener('submit',saveProjectTask);$('#delete-project-task').onclick=deleteProjectTask;$('#project-task-recurring').onchange=updateProjectTaskRecurrence;$('#project-task-frequency').onchange=updateProjectTaskRecurrence;$('#project-task-status').onchange=updateProjectTaskProgressMode;$('#project-task-habit-tracking').onchange=updateProjectTaskRecurrence;$('#project-task-type').onchange=()=>{const habit=taskTypeIsHabit($('#project-task-type').value);if(habit){$('#project-task-recurring').value='yes';if($('#project-task-frequency').value==='monthly')$('#project-task-frequency').value='daily';}$('#project-task-dialog-title').textContent=$('#project-task-id').value?(habit?'Editar hábito':'Editar atividade'):(habit?'Novo hábito':'Nova atividade');updateProjectTaskRecurrence();};
  $('#project-progress').addEventListener('input',updateProjectProgressMode);
  $('#project-form').addEventListener('reset',()=>setTimeout(updateProjectProgressMode,0));
  $('#project-task-progress').addEventListener('input',updateProjectTaskProgressMode);
  $('#project-occurrence-form').addEventListener('submit',saveProjectOccurrence);$('#project-occurrence-result').onchange=event=>{const values={realized:100,partial:50,'not-realized':0};if(event.target.value in values)$('#project-occurrence-progress').value=values[event.target.value];$('#project-occurrence-progress').disabled=event.target.value==='skipped'||event.target.value==='scheduled';if(event.target.value==='scheduled')$('#project-occurrence-progress').value='';};
  $('#projects-content').addEventListener('click',event=>{const ganttScale=event.target.closest('[data-gantt-group]');if(ganttScale){ganttGroup=ganttScale.dataset.ganttGroup;renderProjects();return;}const ganttToggle=event.target.closest('[data-gantt-toggle-tasks]');if(ganttToggle){showGanttTasks=!showGanttTasks;renderProjects();return;}const ganttToday=event.target.closest('[data-gantt-today]');if(ganttToday){scrollGanttToToday();return;}const open=event.target.closest('[data-open-project]');if(open){openProjectFocus(open.dataset.openProject);return;}const occurrenceEdit=event.target.closest('[data-project-occurrence-edit]');if(occurrenceEdit){openProjectOccurrence(occurrenceEdit.dataset.projectId,occurrenceEdit.dataset.projectTaskId,occurrenceEdit.dataset.projectOccurrenceEdit);return;}const recurringToggle=event.target.closest('[data-toggle-recurring-task]');if(recurringToggle){const id=recurringToggle.dataset.toggleRecurringTask;if(collapsedRecurringTasks.has(id))collapsedRecurringTasks.delete(id);else collapsedRecurringTasks.add(id);renderProjects();return;}const historyToggle=event.target.closest('[data-toggle-history-project]');if(historyToggle){const id=historyToggle.dataset.toggleHistoryProject;if(collapsedProjectHistory.has(id))collapsedProjectHistory.delete(id);else collapsedProjectHistory.add(id);renderProjects();return;}const expand=event.target.closest('[data-toggle-project]');if(expand){const id=expand.dataset.toggleProject;if(openProjects.has(id))openProjects.delete(id);else openProjects.add(id);renderProjects();return;}const occurrence=event.target.closest('[data-project-occurrence]');if(occurrence){const expected=occurrence.dataset.projectOccurrenceExpected||'';openProjectOccurrence(occurrence.dataset.projectId,occurrence.dataset.projectOccurrence,'',expected?{date:occurrence.dataset.projectOccurrenceDate||expected,expectedDate:expected}:{});return;}const toggle=event.target.closest('[data-toggle-project-task]');if(toggle){toggleProjectTask(toggle.dataset.toggleProjectTask,toggle.dataset.projectId);return;}const move=event.target.closest('[data-move-project-task]');if(move){moveProjectTask(move.dataset.projectId,move.dataset.projectTaskId,move.dataset.moveProjectTask);return;}const openTask=event.target.closest('[data-open-project-task]');if(openTask){openProjectActivity(openTask.dataset.openProjectTask,openTask.dataset.projectId);return;}const editTask=event.target.closest('[data-edit-project-task]');if(editTask){openProjectTaskDialog(editTask.dataset.editProjectTask,editTask.dataset.projectId);return;}const addTask=event.target.closest('[data-add-project-task]');if(addTask){openProjectTaskDialog('',addTask.dataset.addProjectTask);return;}const edit=event.target.closest('[data-edit-project]');if(edit)openProjectDialog(edit.dataset.editProject);});
  $('#projects-content').addEventListener('change',event=>{const projectStatusInput=event.target.closest('[data-project-status-history]');if(projectStatusInput){const project=projectList().find(item=>item.id===projectStatusInput.dataset.projectStatusHistory);if(project){if(!project.statusHistory||typeof project.statusHistory!=='object'||Array.isArray(project.statusHistory))project.statusHistory={};project.statusHistory[projectStatusInput.dataset.historyPeriod]=projectStatusInput.value;project.updatedAt=stamp();saveLocal();refreshProjectCardStatus(project);}return;}const taskStatusInput=event.target.closest('[data-task-status-history]');if(taskStatusInput){const{project,task}=findProjectTask(taskStatusInput.dataset.projectId,taskStatusInput.dataset.taskStatusHistory);if(task){if(!task.statusHistory||typeof task.statusHistory!=='object'||Array.isArray(task.statusHistory))task.statusHistory={};task.statusHistory[taskStatusInput.dataset.historyPeriod]=taskStatusInput.value;task.updatedAt=stamp();project.updatedAt=stamp();saveLocal();refreshTaskStatusRow(project,task);}return;}const taskHistory=event.target.closest('[data-project-history-progress]');if(taskHistory){const{project,task}=findProjectTask(taskHistory.dataset.projectId,taskHistory.dataset.projectHistoryProgress);if(task){const period=taskHistory.dataset.historyPeriod,value=projectValue(taskHistory.value);if(value===null)delete task.history[period];else task.history[period]=value;task.updatedAt=stamp();project.updatedAt=stamp();saveLocal();renderProjects();}return;}const projectHistory=event.target.closest('[data-project-history]');if(projectHistory){const project=projectList().find(item=>item.id===projectHistory.dataset.projectHistory);if(project){const period=projectHistory.dataset.historyPeriod,value=projectValue(projectHistory.value);if(value===null)delete project.history[period];else project.history[period]=value;project.updatedAt=stamp();saveLocal();renderProjects();}return;}const progress=event.target.closest('[data-project-progress]');if(progress){const{project,task}=findProjectTask(progress.dataset.projectId,progress.dataset.projectProgress);if(task&&!task.recurring&&!taskIsHabit(task)){task.progress=projectValue(progress.value);task.updatedAt=stamp();project.updatedAt=stamp();saveLocal();renderProjects();}return;}if(event.target.matches('#project-history-project')){selectedProjectHistoryId=event.target.value;projectHistoryEditTargets.clear();projectHistorySnapshots.clear();renderProjects();}});
  $('#projects-content').addEventListener('input',event=>{const input=event.target.closest('.project-history-input');if(input)applyProjectHistoryDraft(input);});
  $('#projects-content').addEventListener('change',event=>{const input=event.target.closest('.project-history-input');if(input){applyProjectHistoryDraft(input);saveLocal();}});  $('#projects-content').addEventListener('click',event=>{const projectChart=event.target.closest('[data-project-chart]');if(projectChart){const project=projectList().find(item=>item.id===projectChart.dataset.projectChart);if(project)projectHistoryChart(project,`P${project.code||''} · ${project.title}`);return;}const taskChart=event.target.closest('[data-task-chart]');if(taskChart){const project=projectList().find(item=>item.id===taskChart.dataset.projectId),task=project?.tasks.find(item=>item.id===taskChart.dataset.taskChart);if(task)projectHistoryChart(task,`${task.code||''} · ${task.title}`);return;}const editRow=event.target.closest('[data-history-edit-row]');if(editRow){startProjectHistoryRowEdit(editRow.dataset.historyEditRow);return;}const saveRow=event.target.closest('[data-history-save-row]');if(saveRow){saveProjectHistoryRow(saveRow.dataset.historySaveRow);return;}const cancelRow=event.target.closest('[data-history-cancel-row]');if(cancelRow){cancelProjectHistoryRow(cancelRow.dataset.historyCancelRow);return;}});
  $('#projects-content').addEventListener('click',event=>{const monthStatus=event.target.closest('[data-history-month-status]');if(monthStatus){openProjectMonthEditor(monthStatus.dataset.historyMonthStatus);return;}if(event.target.closest('#project-history-status'))openProjectMonthEditor();});
  $('#project-chart-content').addEventListener('change',event=>{if(event.target.matches('#project-month-status-period'))openProjectMonthEditor(event.target.value);else if(event.target.matches('#project-chart-year'))projectHistoryChart(projectChartSubject,projectChartTitle,event.target.value);});
  $('#project-chart-content').addEventListener('click',event=>{const save=event.target.closest('#project-month-status-save');if(save){saveProjectMonthEdits(save.dataset.statusPeriod);return;}const close=event.target.closest('#project-month-status-close');if(close)closeProjectMonthFromEditor(close.dataset.statusPeriod);});
  $('#project-close-preview-confirm').onclick=confirmProjectClosePreview;
  $('#projects-content').addEventListener('click',event=>{if(event.target.closest('[data-add-project-task]')){setTimeout(()=>{$('#project-task-start').value='';$('#project-task-end').value='';},0);}});
  $('#projects-content').addEventListener('click',event=>{const button=event.target.closest('[data-delete-project-occurrence]');if(button)deleteProjectOccurrence(button.dataset.projectId,button.dataset.taskId,button.dataset.deleteProjectOccurrence);});
  $('#projects-content').addEventListener('click',event=>{const button=event.target.closest('[data-project-occurrence-date]');if(button)setTimeout(()=>{$('#project-occurrence-date').value=button.dataset.projectOccurrenceDate;},0);});
  $('#projects-content').addEventListener('click',event=>{if(event.target.closest('button,input,select,textarea,a,label'))return;const card=event.target.closest('.project-card[data-project-id]');if(card)openProjectFocus(card.dataset.projectId);});
  $('#project-focus-tasks').addEventListener('click',event=>{const chart=event.target.closest('[data-task-chart]');if(chart){const project=projectList().find(item=>item.id===chart.dataset.projectId),task=project?.tasks.find(item=>item.id===chart.dataset.taskChart);if(task)projectHistoryChart(task,`${task.code||''} · ${task.title}`);return;}const occurrenceRegister=event.target.closest('[data-focus-project-occurrence]');if(occurrenceRegister){openProjectOccurrence(occurrenceRegister.dataset.projectId,occurrenceRegister.dataset.focusProjectOccurrence);return;}const occurrenceEdit=event.target.closest('[data-focus-project-occurrence-edit]');if(occurrenceEdit){openProjectOccurrence(occurrenceEdit.dataset.projectId,occurrenceEdit.dataset.taskId,occurrenceEdit.dataset.focusProjectOccurrenceEdit);return;}const expand=event.target.closest('[data-focus-project-task-expand]');if(expand){const id=expand.dataset.focusProjectTaskExpand;if(expandedProjectTasks.has(id))expandedProjectTasks.delete(id);else expandedProjectTasks.add(id);renderProjectFocus();return;}const toggle=event.target.closest('[data-focus-project-task-toggle]');if(toggle){toggleProjectTask(toggle.dataset.focusProjectTaskToggle,toggle.dataset.projectId);return;}const edit=event.target.closest('[data-focus-project-task-edit]');if(edit)openProjectTaskDialog(edit.dataset.focusProjectTaskEdit,edit.dataset.projectId);});
  $('#close-project-focus').onclick=()=>$('#project-focus-dialog').close();
  $('#project-focus-edit').onclick=()=>{const id=activeProjectId;$('#project-focus-dialog').close();openProjectDialog(id);};
  $('#project-focus-snapshot').onclick=()=>showProjectClosePreview(selectedProjectMonth);
  $('#project-focus-add-task').onclick=()=>{if(activeProjectId)openProjectTaskDialog('',activeProjectId);};
  $('#project-focus-dialog').addEventListener('click',event=>{const shift=event.target.closest('[data-focus-month-shift]');if(shift){const date=safeDate(`${selectedProjectMonth}-01`);date.setMonth(date.getMonth()+Number(shift.dataset.focusMonthShift));selectedProjectMonth=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;projectMonthEditMode=false;renderProjects();return;}if(event.target.closest('[data-focus-month-today]')){selectedProjectMonth=isoToday().slice(0,7);projectMonthEditMode=false;renderProjects();}});
  $('#project-focus-dialog').addEventListener('change',event=>{if(event.target.matches('#project-focus-month')){selectedProjectMonth=event.target.value||isoToday().slice(0,7);projectMonthEditMode=false;renderProjects();}});
  $('#project-focus-chart').onclick=()=>{const project=projectList().find(item=>item.id===activeProjectId);if(project)projectHistoryChart(project,`P${project.code||''} · ${project.title}`);};
  $('#project-activity-edit').onclick=()=>{const id=activeProjectTaskId,projectId=activeProjectTaskProjectId;$('#project-activity-dialog').close();openProjectTaskDialog(id,projectId);};
  $('#project-activity-chart').onclick=()=>{const{task}=findProjectTask(activeProjectTaskProjectId,activeProjectTaskId);if(task)projectHistoryChart(task,`${task.code||''} · ${task.title}`);};
  $('#project-activity-add-occurrence').onclick=()=>{if(activeProjectTaskId)openProjectOccurrence(activeProjectTaskProjectId,activeProjectTaskId);};
  $('#project-activity-dialog').addEventListener('click',event=>{const shift=event.target.closest('[data-activity-month-shift]');if(shift){selectedProjectActivityMonth=shiftProgressMonth(selectedProjectActivityMonth,Number(shift.dataset.activityMonthShift));renderProjectActivity();return;}if(event.target.closest('[data-activity-month-today]')){selectedProjectActivityMonth=isoToday().slice(0,7);renderProjectActivity();return;}const edit=event.target.closest('[data-focus-project-occurrence-edit]');if(edit){openProjectOccurrence(edit.dataset.projectId,edit.dataset.taskId,edit.dataset.focusProjectOccurrenceEdit);}});
  $('#project-activity-dialog').addEventListener('change',event=>{if(event.target.matches('#project-activity-month')){selectedProjectActivityMonth=event.target.value||isoToday().slice(0,7);renderProjectActivity();}});
  $('#project-focus-dialog').addEventListener('close',()=>{saveProjectNotes(false);activeProjectId='';expandedProjectTasks.clear();projectOpenNoteMonths.clear();projectExtraNoteMonths.clear();});
  $('#project-focus-month-notes').addEventListener('toggle',event=>{const details=event.target.closest('details[data-project-note-month]');if(!details)return;if(details.open)projectOpenNoteMonths.add(details.dataset.projectNoteMonth);else projectOpenNoteMonths.delete(details.dataset.projectNoteMonth);},true);
  $('#project-focus-month-notes').addEventListener('input',event=>{const textarea=event.target.closest('[data-project-note-input]');if(!textarea)return;const project=projectList().find(item=>item.id===activeProjectId);if(!project)return;if(!project.monthNotes||typeof project.monthNotes!=='object'||Array.isArray(project.monthNotes))project.monthNotes={};const key=textarea.dataset.projectNoteInput,text=textarea.value.trim();if(text)project.monthNotes[key]=text;else delete project.monthNotes[key];projectNoteDirty.add(key);project.updatedAt=stamp();const preview=$(`[data-project-note-preview="${key}"]`);if(preview)preview.textContent=projectNotePreview(text);clearTimeout(projectMonthNoteTimer);projectMonthNoteTimer=setTimeout(()=>saveProjectNotes(false),600);});
  $('#project-focus-add-month-btn').addEventListener('click',()=>{const input=$('#project-focus-add-month'),value=input.value;if(!/^\d{4}-\d{2}$/.test(value)){toast('Escolha um mês válido.');return;}projectExtraNoteMonths.add(value);projectOpenNoteMonths.add(value);const project=projectList().find(item=>item.id===activeProjectId);if(project)renderProjectMonthNotes(project);const textarea=$(`[data-project-note-input="${value}"]`);textarea?.focus();});
  $('#projects-content').addEventListener('click',event=>{const shift=event.target.closest('[data-project-month-shift]');if(shift){const date=safeDate(`${selectedProjectMonth}-01`);date.setMonth(date.getMonth()+Number(shift.dataset.projectMonthShift));selectedProjectMonth=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;projectMonthEditMode=false;renderProjects();return;}if(event.target.closest('[data-project-month-today]')){selectedProjectMonth=isoToday().slice(0,7);projectMonthEditMode=false;renderProjects();}});
  $('#projects-content').addEventListener('change',event=>{if(event.target.matches('#project-month')){selectedProjectMonth=event.target.value||isoToday().slice(0,7);projectMonthEditMode=false;renderProjects();}});
  $('#projects-content').addEventListener('click',event=>{const shift=event.target.closest('[data-habit-week-shift]');if(shift){const date=safeDate(selectedHabitWeekDate);date.setDate(date.getDate()+Number(shift.dataset.habitWeekShift)*7);selectedHabitWeekDate=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;renderProjects();return;}if(event.target.closest('[data-habit-week-today]')){selectedHabitWeekDate=isoToday();renderProjects();return;}if(event.target.closest('[data-add-habit]')){openNewHabitDialog();return;}});
  $('#habit-detail-dialog').addEventListener('click',event=>{const shift=event.target.closest('[data-habit-detail-month-shift]');if(shift){selectedHabitMonth=shiftProgressMonth(selectedHabitMonth,Number(shift.dataset.habitDetailMonthShift));renderHabitDetail();return;}if(event.target.closest('[data-habit-detail-month-today]')){selectedHabitMonth=isoToday().slice(0,7);renderHabitDetail();return;}if(event.target.closest('#habit-detail-edit')){openProjectTaskDialog(activeHabitId,activeHabitProjectId);}});
  $('#habit-quantity-form').addEventListener('submit',saveHabitQuantity);
  $('#habit-quantity-dialog').addEventListener('click',event=>{
    const add=event.target.closest('[data-habit-quantity-add]');
    if(add){const input=$('#habit-quantity-amount'),current=Number(String(input.value||'').replace(',','.'))||0,next=current+Number(add.dataset.habitQuantityAdd);input.value=String(next);input.focus();return;}
    if(event.target.closest('#habit-quantity-clear')){const{project,task}=findProjectTask($('#habit-quantity-project').value,$('#habit-quantity-task').value);if(task&&project&&commitHabitQuantity(task,project,$('#habit-quantity-date').value,0)){$('#habit-quantity-dialog').close();toast('Registro removido.');}}
  });
  $('#habit-detail-month').addEventListener('change',event=>{const value=String(event.target.value||'');if(/^\d{4}-\d{2}$/.test(value)){selectedHabitMonth=value;renderHabitDetail();}});
  document.addEventListener('click',event=>{const openHabit=event.target.closest('[data-open-habit]');if(openHabit){openHabitDetail(openHabit.dataset.openHabit,openHabit.dataset.projectId,openHabit.dataset.openHabitMonth);return;}const editHabit=event.target.closest('[data-edit-habit]');if(editHabit){openProjectTaskDialog(editHabit.dataset.editHabit,editHabit.dataset.projectId);return;}const habit=event.target.closest('[data-toggle-habit]');if(habit)toggleHabitDate(habit.dataset.habitProject,habit.dataset.toggleHabit,habit.dataset.habitDate);});
  $('#add-action').onclick=()=>openActionDialog(null,'',false,false,actionView==='backlog');
  $('#add-study').onclick=()=>openActionDialog(null,'',true);
  window.AncoraLeisureEvents.bindLeisureEvents({
    getState:()=>state,getLeisureView:()=>leisureView,setLeisureView:value=>{leisureView=value;},
    getHideCompletedLeisure:()=>hideCompletedLeisure,
    setHideCompletedLeisure:value=>{hideCompletedLeisure=value;},
    getSelectedLeisureMonth:()=>selectedLeisureMonth,
    setSelectedLeisureMonth:value=>{selectedLeisureMonth=value;},
    getSelectedLeisureWeekDate:()=>selectedLeisureWeekDate,
    setSelectedLeisureWeekDate:value=>{selectedLeisureWeekDate=value;},
    getActiveLeisureId:()=>activeLeisureId,setActiveLeisureId:value=>{activeLeisureId=value;},
    getLeisureListFilter:()=>leisureListFilter,
    setLeisureListFilter:value=>{leisureListFilter=value;},
    getLeisureListSort:()=>leisureListSort,setLeisureListSort:value=>{leisureListSort=value;},
    getIgnoreLeisureClickUntil:()=>ignoreLeisureClickUntil,
    setIgnoreLeisureClickUntil:value=>{ignoreLeisureClickUntil=value;},
    $,$$,safeDate,isoToday,stamp,openNewLeisureItem,openActionDialog,renderLeisure,
    renderLeisureFocus,changeLeisureStatus,openLeisureFocus,openLeisureEpisodeDialog,
    addNextLeisureSeason,scheduleLeisureItem,undoLeisureAutoComplete,saveLeisureEpisode,
    deleteLeisureEpisode,setLeisureStatus,leisureReopenStatus,leisureDateOnly,
    leisureStartedDate,leisureFinishedDate,syncLeisureSeriesCompletion,pushActionHistory,
    saveLocal,renderPlanner,toast,updateActionSchedule,updateLeisureFields,
    moveLeisureToMonth,moveLeisureToWeekDate,moveLeisureToMonthlyWeek,saveLeisureType,
    deleteLeisureType,openLeisureTypeDialog,moveLeisureType,toggleAction,
  });
  $$('.study-tab').forEach(button=>button.onclick=()=>{studyView=button.dataset.studyView;renderStudies();});
  $('#study-toggle-completed').onclick=()=>{hideCompletedStudies=!hideCompletedStudies;renderStudies();};
  $('#study-prev-month').onclick=()=>{const d=safeDate(`${selectedStudyMonth}-01`);d.setMonth(d.getMonth()-1);selectedStudyMonth=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;renderStudies();};
  $('#study-next-month').onclick=()=>{const d=safeDate(`${selectedStudyMonth}-01`);d.setMonth(d.getMonth()+1);selectedStudyMonth=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;renderStudies();};
  $('#study-current-month').onclick=()=>{selectedStudyMonth=isoToday().slice(0,7);renderStudies();};$('#study-month').onchange=e=>{if(e.target.value){selectedStudyMonth=e.target.value;renderStudies();}};
  $('#study-week-prev').onclick=()=>{const d=safeDate(selectedStudyWeekDate);d.setDate(d.getDate()-7);selectedStudyWeekDate=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;renderStudies();};
  $('#study-week-next').onclick=()=>{const d=safeDate(selectedStudyWeekDate);d.setDate(d.getDate()+7);selectedStudyWeekDate=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;renderStudies();};$('#study-week-today').onclick=()=>{selectedStudyWeekDate=isoToday();renderStudies();};$('#study-week-date').onchange=e=>{if(e.target.value){selectedStudyWeekDate=e.target.value;renderStudies();}};
  $('#studies-content').addEventListener('click',event=>{if(Date.now()<ignoreStudyClickUntil){event.preventDefault();return;}const annualMonth=event.target.closest('[data-open-study-month]');if(annualMonth){selectedStudyMonth=annualMonth.dataset.openStudyMonth;studyView='monthly';renderStudies();return;}const edit=event.target.closest('[data-edit-study]');if(edit){openActionDialog(edit.dataset.editStudy,'',true);return;}const topic=event.target.closest('[data-add-study-topic]');if(topic){openActionDialog(null,topic.dataset.addStudyTopic,true);return;}const toggle=event.target.closest('[data-toggle-action]');if(toggle)toggleAction(toggle.dataset.toggleAction);});
  const studiesContent=$('#studies-content');
  let draggedStudyId='',studyDropTarget=null,touchStudyDrag=null;
  const setStudyDropTarget=column=>{
    if(studyDropTarget===column)return;
    studyDropTarget?.classList.remove('is-drop-target');
    studyDropTarget=column;
    studyDropTarget?.classList.add('is-drop-target');
  };
  const clearStudyDropTargets=()=>{
    $$('[data-study-week-date]',studiesContent).forEach(cell=>cell.classList.remove('is-drop-target'));
    $$('[data-study-month-week]',studiesContent).forEach(cell=>cell.classList.remove('is-drop-target'));
    setStudyDropTarget(null);
  };
  studiesContent.addEventListener('dragstart',event=>{
    if(!['annual','monthly','week'].includes(studyView))return;
    const card=event.target.closest('[data-drag-study]');if(!card)return;
    draggedStudyId=card.dataset.dragStudy;card.classList.add('is-dragging');
    event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedStudyId);
  });
  studiesContent.addEventListener('dragover',event=>{
    if(!draggedStudyId)return;
    if(studyView==='week'){
      const target=event.target.closest('td[data-study-week-date]');
      if(target){event.preventDefault();event.dataTransfer.dropEffect='move';$$('[data-study-week-date]',studiesContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
      return;
    }
    if(studyView==='monthly'){
      const target=event.target.closest('td[data-study-month-week]');
      if(target){event.preventDefault();event.dataTransfer.dropEffect='move';$$('[data-study-month-week]',studiesContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
      return;
    }
    if(studyView==='annual'){
      const board=$('.action-month-board',studiesContent),rect=board?.getBoundingClientRect();
      if(rect&&event.clientX>rect.right-34)board.scrollLeft+=18;
      else if(rect&&event.clientX<rect.left+34)board.scrollLeft-=18;
      const column=event.target.closest('[data-study-month]');setStudyDropTarget(column);
      if(column){event.preventDefault();event.dataTransfer.dropEffect='move';}
    }
  });
  studiesContent.addEventListener('drop',event=>{
    const id=draggedStudyId;if(!id)return;
    if(studyView==='week'){
      const target=event.target.closest('td[data-study-week-date]');
      clearStudyDropTargets();draggedStudyId='';
      if(target){event.preventDefault();moveStudyToWeekDate(id,target.dataset.studyWeekDate);}
      return;
    }
    if(studyView==='monthly'){
      const target=event.target.closest('td[data-study-month-week]');
      clearStudyDropTargets();draggedStudyId='';
      if(target){event.preventDefault();moveStudyToMonthlyWeek(id,target.dataset.studyMonthWeek);}
      return;
    }
    if(studyView==='annual'){
      const column=event.target.closest('[data-study-month]');
      clearStudyDropTargets();draggedStudyId='';
      if(column){event.preventDefault();moveStudyToMonth(id,column.dataset.studyMonth);}
    }
  });
  studiesContent.addEventListener('dragend',()=>{
    studiesContent.querySelector('.weekly-action.is-dragging')?.classList.remove('is-dragging');
    clearStudyDropTargets();draggedStudyId='';
  });
  const finishTouchStudyDrag=()=>{
    if(!touchStudyDrag)return;
    clearTimeout(touchStudyDrag.timer);
    touchStudyDrag.preview?.remove();
    touchStudyDrag.source.classList.remove('is-dragging');
    clearStudyDropTargets();touchStudyDrag=null;
  };
  studiesContent.addEventListener('touchstart',event=>{
    if(!['annual','monthly','week'].includes(studyView)||event.touches.length!==1)return;
    const card=event.target.closest('[data-drag-study]');if(!card)return;
    const touch=event.touches[0];
    touchStudyDrag={id:card.dataset.dragStudy,view:studyView,touchId:touch.identifier,startX:touch.clientX,startY:touch.clientY,x:touch.clientX,y:touch.clientY,source:card,preview:null,active:false,timer:null};
    touchStudyDrag.timer=setTimeout(()=>{
      const drag=touchStudyDrag;if(!drag)return;
      drag.active=true;drag.source.classList.add('is-dragging');
      drag.preview=drag.source.cloneNode(true);drag.preview.removeAttribute('draggable');drag.preview.classList.add('action-drag-preview');
      drag.preview.style.width=`${drag.source.getBoundingClientRect().width}px`;
      document.body.append(drag.preview);
      drag.preview.style.left=`${drag.x}px`;drag.preview.style.top=`${drag.y}px`;
    },300);
  },{passive:true});
  studiesContent.addEventListener('touchmove',event=>{
    const drag=touchStudyDrag;if(!drag)return;
    const touch=[...event.touches].find(item=>item.identifier===drag.touchId);if(!touch)return;
    drag.x=touch.clientX;drag.y=touch.clientY;
    if(!drag.active){if(Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>10)finishTouchStudyDrag();return;}
    event.preventDefault();
    drag.preview.style.left=`${drag.x}px`;drag.preview.style.top=`${drag.y}px`;
    if(drag.view==='week'){const target=document.elementFromPoint(drag.x,drag.y)?.closest('[data-study-week-date]');$$('[data-study-week-date]',studiesContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
    else if(drag.view==='monthly'){const target=document.elementFromPoint(drag.x,drag.y)?.closest('[data-study-month-week]');$$('[data-study-month-week]',studiesContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
    else{const board=$('.action-month-board',studiesContent),rect=board?.getBoundingClientRect();if(rect&&drag.x>rect.right-34)board.scrollLeft+=18;else if(rect&&drag.x<rect.left+34)board.scrollLeft-=18;setStudyDropTarget(document.elementFromPoint(drag.x,drag.y)?.closest('[data-study-month]')||null);}
  },{passive:false});
  studiesContent.addEventListener('touchend',event=>{
    const drag=touchStudyDrag;if(!drag)return;
    const touch=[...event.changedTouches].find(item=>item.identifier===drag.touchId);if(!touch)return;
    const id=drag.id,active=drag.active,view=drag.view,moved=Math.hypot(touch.clientX-drag.startX,touch.clientY-drag.startY)>10,target=document.elementFromPoint(touch.clientX,touch.clientY),date=target?.closest('[data-study-week-date]')?.dataset.studyWeekDate,week=target?.closest('[data-study-month-week]')?.dataset.studyMonthWeek,month=target?.closest('[data-study-month]')?.dataset.studyMonth;
    finishTouchStudyDrag();
    if(!active||!moved)return;
    ignoreStudyClickUntil=Date.now()+500;
    if(view==='week'&&date)moveStudyToWeekDate(id,date);
    else if(view==='monthly'&&week)moveStudyToMonthlyWeek(id,week);
    else if(view==='annual'&&month)moveStudyToMonth(id,month);
  },{passive:true});
  studiesContent.addEventListener('touchcancel',finishTouchStudyDrag);
  $('#add-action-area').onclick=()=>openActionAreaDialog();
  $('#action-area-form').addEventListener('submit',saveActionArea);$('#delete-action-area').onclick=deleteActionArea;
  $('#action-area-list').addEventListener('click',event=>{const move=event.target.closest('[data-move-action-area]');if(move){moveActionArea(move.dataset.areaId,move.dataset.moveActionArea);return;}const edit=event.target.closest('[data-edit-action-area]');if(edit)openActionAreaDialog(edit.dataset.editActionArea);});
  $('#action-schedule').onchange=updateActionSchedule;
  $('#action-regular-backlog').onchange=updateActionSchedule;
  $('#action-scheduled-date').onchange=updateActionSchedule;
  $('#action-form').addEventListener('submit',saveAction);$('#delete-action').onclick=deleteAction;
  $('#action-subactions-list').addEventListener('click',event=>{const child=event.target.closest('[data-edit-subaction]');if(child)openActionDialog(child.dataset.editSubaction);});
  $$('.occurrence-tab').forEach(button=>button.onclick=()=>{occurrenceView=button.dataset.occurrenceView;if(occurrenceView==='week'&&selectedOccurrenceWeekDate.slice(0,7)!==selectedOccurrenceMonth)selectedOccurrenceWeekDate=`${selectedOccurrenceMonth}-01`;renderOccurrences();});
  function multiSelectValues(target){const root=typeof target==='string'?$(target):target;return root?[...root.querySelectorAll('input[type="checkbox"]:checked')].map(input=>input.value):[];}
  function updateMultiSelect(box){if(!box||!box.matches('[data-multi-select]'))return;const checked=[...box.querySelectorAll('input[type="checkbox"]:checked')],toggle=box.querySelector('.multi-select-toggle'),menu=box.querySelector('.multi-select-menu');toggle.textContent=checked.length===0?(box.dataset.placeholder||'Todos'):checked.length===1?checked[0].closest('.multi-select-option').querySelector('span').textContent:`${checked.length} selecionados`;box.classList.toggle('has-value',checked.length>0);toggle.setAttribute('aria-expanded',String(!menu.classList.contains('hidden')));}
  function clearMultiSelect(box){box.querySelectorAll('input[type="checkbox"]').forEach(input=>input.checked=false);updateMultiSelect(box);}
  function setMultiSelectValues(target,values){const box=typeof target==='string'?$(target):target;if(!box)return;const set=new Set(values);box.querySelectorAll('input[type="checkbox"]').forEach(input=>input.checked=set.has(input.value));updateMultiSelect(box);}
  function closeMultiSelects(except){$$('[data-multi-select]').forEach(box=>{if(box===except)return;const menu=box.querySelector('.multi-select-menu');if(menu)menu.classList.add('hidden');box.querySelector('.multi-select-toggle')?.setAttribute('aria-expanded','false');});}
  $$('[data-multi-select]').forEach(updateMultiSelect);
  document.addEventListener('click',event=>{const toggle=event.target.closest('.multi-select-toggle');if(toggle){const box=toggle.closest('[data-multi-select]'),menu=box.querySelector('.multi-select-menu'),open=!menu.classList.contains('hidden');closeMultiSelects(box);menu.classList.toggle('hidden',open);toggle.setAttribute('aria-expanded',String(!open));return;}const clear=event.target.closest('.multi-select-clear');if(clear){const box=clear.closest('[data-multi-select]');clearMultiSelect(box);if(box.closest('#action-list-filters'))renderActions();else if(box.closest('#occurrence-list-filters')||box.closest('#occurrence-calendar-filters')||box.closest('#occurrence-review-filters'))renderOccurrences();else if(box.closest('#task-review-filters'))renderTaskReview();return;}if(!event.target.closest('[data-multi-select]'))closeMultiSelects();});
  document.addEventListener('change',event=>{const box=event.target.closest('[data-multi-select]');if(!box)return;updateMultiSelect(box);if(box.closest('#occurrence-list-filters')||box.closest('#occurrence-calendar-filters')||box.closest('#occurrence-review-filters'))renderOccurrences();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMultiSelects();});
  $('#occurrence-list-filters').addEventListener('input',event=>{if(event.target.matches('input[type="search"],input[type="month"]'))renderOccurrences();});
  $('#occurrence-clear-filters').onclick=()=>{$('#occurrence-filter-search').value='';$('#occurrence-filter-month').value='';$$('#occurrence-list-filters [data-multi-select]').forEach(clearMultiSelect);occurrenceListSort={key:'schedule',dir:'asc'};renderOccurrences();};
  const shiftOccurrencePeriod=amount=>{const [year,month]=selectedOccurrenceMonth.split('-').map(Number),next=new Date(year,month-1+(occurrenceView==='annual'?amount*12:amount),1);selectedOccurrenceMonth=`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}`;renderOccurrences();};
  $('#occurrence-prev-month').onclick=()=>shiftOccurrencePeriod(-1);$('#occurrence-next-month').onclick=()=>shiftOccurrencePeriod(1);$('#occurrence-current-month').onclick=()=>{selectedOccurrenceMonth=isoToday().slice(0,7);renderOccurrences();};
  $('#occurrence-month').onchange=event=>{if(event.target.value){selectedOccurrenceMonth=event.target.value;renderOccurrences();}};
  $('#occurrences-content').addEventListener('change',event=>{const input=event.target.closest('[data-occurrence-calendar-month]');if(input?.value){selectedOccurrenceMonth=input.value;renderOccurrences();}});
  const shiftOccurrenceWeek=amount=>{const date=safeDate(selectedOccurrenceWeekDate);date.setDate(date.getDate()+amount*7);selectedOccurrenceWeekDate=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;selectedOccurrenceMonth=selectedOccurrenceWeekDate.slice(0,7);renderOccurrences();};
  $('#occurrence-week-prev').onclick=()=>shiftOccurrenceWeek(-1);$('#occurrence-week-next').onclick=()=>shiftOccurrenceWeek(1);$('#occurrence-week-today').onclick=()=>{selectedOccurrenceWeekDate=isoToday();selectedOccurrenceMonth=isoToday().slice(0,7);renderOccurrences();};
  $('#occurrence-week-date').onchange=event=>{if(event.target.value){selectedOccurrenceWeekDate=event.target.value;selectedOccurrenceMonth=event.target.value.slice(0,7);renderOccurrences();}};
  $('#add-occurrence').onclick=()=>openOccurrenceDialog();$('#occurrence-form').addEventListener('submit',saveOccurrence);$('#delete-occurrence').onclick=deleteOccurrence;
  $('#occurrence-type').onchange=updateOccurrenceForm;$('#occurrence-schedule').onchange=updateOccurrenceForm;$('#occurrence-repeat-mode').onchange=updateOccurrenceForm;
  $('#occurrence-review-filters').addEventListener('input',event=>{if(event.target.id==='occurrence-review-search'&&occurrenceView==='review')renderOccurrences();});
  $('#occurrence-review-filters').addEventListener('change',event=>{if(event.target.id==='occurrence-review-period'&&occurrenceView==='review')renderOccurrences();});
  $('#occurrence-review-clear').onclick=()=>{$('#occurrence-review-search').value='';$$('#occurrence-review-filters [data-multi-select]').forEach(clearMultiSelect);setMultiSelectValues('#occurrence-review-status',['pending']);$('#occurrence-review-period').value='90';renderOccurrences();};
  if(!$('#occurrence-repeat-mode option[value="annual"]'))$('#occurrence-repeat-mode').insertAdjacentHTML('beforeend','<option value="annual">Anual</option><option value="after-date">Dias após a data agendada</option>');
  $('#occurrence-repeat-mode').addEventListener('change',event=>{if(['annual','after-date'].includes(event.target.value)){$('#occurrence-weekday-options').querySelectorAll('input').forEach(input=>input.checked=false);$('#occurrence-weekdays-field').classList.add('hidden');}if(event.target.value==='after-date'){$('#occurrence-after-completion-field').classList.remove('hidden');$('#occurrence-after-completion-field .field-label').textContent='Repetir quantos dias após a data agendada?';}});
  $('#occurrences-content').addEventListener('click',event=>{const periodShift=event.target.closest('[data-occurrence-calendar-shift]');if(periodShift){shiftOccurrencePeriod(Number(periodShift.dataset.occurrenceCalendarShift));return;}const calendarToday=event.target.closest('[data-occurrence-calendar-today]');if(calendarToday){selectedOccurrenceMonth=isoToday().slice(0,7);renderOccurrences();return;}const sort=event.target.closest('[data-sort-occurrence]');if(sort){const key=sort.dataset.sortOccurrence;occurrenceListSort=occurrenceListSort.key===key?{key,dir:occurrenceListSort.dir==='asc'?'desc':'asc'}:{key,dir:'asc'};renderOccurrences();return;}const reviewAction=event.target.closest('[data-review-occurrence-action]');if(reviewAction){const id=reviewAction.dataset.occurrenceId,key=reviewAction.dataset.occurrenceKey||'',date=reviewAction.dataset.occurrenceDate||'';if(reviewAction.dataset.reviewOccurrenceAction==='open')openOccurrenceFocus(id,date,key);else occurrenceInstanceToggle(id,key);return;}const annualMonth=event.target.closest('[data-open-occurrence-month]');if(annualMonth){selectedOccurrenceMonth=annualMonth.dataset.openOccurrenceMonth;occurrenceView='monthly';renderOccurrences();return;}const open=event.target.closest('[data-open-occurrence]');if(open){openOccurrenceFocusFromElement(open);return;}const edit=event.target.closest('[data-edit-occurrence]');if(edit){openOccurrenceDialog(edit.dataset.editOccurrence);return;}const month=event.target.closest('[data-add-occurrence-month]');if(month){openOccurrenceDialog();$('#occurrence-schedule').value='month';$('#occurrence-scheduled-month').value=month.dataset.addOccurrenceMonth;updateOccurrenceForm();return;}const date=event.target.closest('[data-add-occurrence-date]');if(date){openOccurrenceDialog();$('#occurrence-schedule').value='date';$('#occurrence-scheduled-date').value=date.dataset.addOccurrenceDate;updateOccurrenceForm();}});
  $('#occurrences-content').addEventListener('click',event=>{const occurrenceWeek=event.target.closest('[data-open-occurrence-week]');if(!occurrenceWeek)return;selectedOccurrenceWeekDate=occurrenceWeek.dataset.openOccurrenceWeek;occurrenceView='week';renderOccurrences();});
  let draggedOccurrenceId='',draggedOccurrenceDate='';
  $('#occurrences-content').addEventListener('dragstart',event=>{if(occurrenceView!=='date')return;const card=event.target.closest('[data-drag-occurrence]');if(!card)return;draggedOccurrenceId=card.dataset.dragOccurrence;card.classList.add('is-dragging');event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedOccurrenceId);});
  $('#occurrences-content').addEventListener('dragover',event=>{if(!draggedOccurrenceId)return;const target=event.target.closest('[data-occurrence-calendar-date]');if(!target)return;event.preventDefault();$$('[data-occurrence-calendar-date]',$('#occurrences-content')).forEach(day=>day.classList.toggle('is-drop-target',day===target));});
  $('#occurrences-content').addEventListener('drop',event=>{if(!draggedOccurrenceId)return;const target=event.target.closest('[data-occurrence-calendar-date]'),id=draggedOccurrenceId;draggedOccurrenceId='';$$('[data-occurrence-calendar-date]',$('#occurrences-content')).forEach(day=>day.classList.remove('is-drop-target'));if(target){event.preventDefault();moveOccurrenceToDate(id,target.dataset.occurrenceCalendarDate);}});
  $('#occurrences-content').addEventListener('dragend',event=>{event.target.closest('[data-drag-occurrence]')?.classList.remove('is-dragging');draggedOccurrenceId='';$$('[data-occurrence-calendar-date]',$('#occurrences-content')).forEach(day=>day.classList.remove('is-drop-target'));});
  const actionsContent=$('#actions-content');
  document.addEventListener('click',event=>{const button=event.target.closest('[data-open-month-week]');if(!button)return;const date=button.dataset.openMonthWeek,root=button.closest('#monthly-grid,#task-month-grid,#actions-content,#studies-content,#leisure-content');if(!root)return;if(root.id==='monthly-grid'){selectedWeekDate=date;setSection('weekly');renderWeekly();window.scrollTo({top:0,behavior:'smooth'});}else if(root.id==='task-month-grid'){selectedTaskWeekDate=date;setTaskView('week');}else if(root.id==='actions-content'){selectedActionWeekDate=date;actionView='week';renderActions();}else if(root.id==='studies-content'){selectedStudyWeekDate=date;studyView='week';renderStudies();}else{selectedLeisureWeekDate=date;leisureView='week';renderLeisure();}});
  let draggedActionId='',draggedWeeklyActionId='',draggedMonthlyActionId='',draggedCalendarActionId='',actionDropTarget=null,touchActionDrag=null,ignoreActionClickUntil=0;
  const setActionDropTarget=column=>{
    if(actionDropTarget===column)return;
    actionDropTarget?.classList.remove('is-drop-target');
    actionDropTarget=column;
    actionDropTarget?.classList.add('is-drop-target');
  };
  actionsContent.addEventListener('dragstart',event=>{
    if(touchActionDrag){event.preventDefault();return;}
    if(actionView==='date'){
      const calendarCard=event.target.closest('[data-drag-action-calendar]');if(!calendarCard)return;
      draggedCalendarActionId=calendarCard.dataset.dragActionCalendar;calendarCard.classList.add('is-dragging');event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedCalendarActionId);return;
    }
    const card=event.target.closest('[data-drag-action]');
    if(event.target.closest('.action-card-children')){event.preventDefault();return;}
    if(actionView==='monthly'){
      const monthlyCard=event.target.closest('[data-drag-action-monthly]');if(!monthlyCard)return;
      draggedMonthlyActionId=monthlyCard.dataset.dragActionMonthly;monthlyCard.classList.add('is-dragging');event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedMonthlyActionId);return;
    }
    if(actionView==='week'){
      const weeklyCard=event.target.closest('[data-drag-action-week]');if(!weeklyCard)return;
      draggedWeeklyActionId=weeklyCard.dataset.dragActionWeek;weeklyCard.classList.add('is-dragging');
      event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedWeeklyActionId);return;
    }
    if(actionView!=='annual'||!card)return;
    draggedActionId=card.dataset.dragAction;
    card.classList.add('is-dragging');
    event.dataTransfer.effectAllowed='move';
    event.dataTransfer.setData('text/plain',draggedActionId);
  });
  actionsContent.addEventListener('dragover',event=>{
    if(actionView==='date'&&draggedCalendarActionId){const target=event.target.closest('[data-action-calendar-date]');if(target){event.preventDefault();$$('[data-action-calendar-date]',actionsContent).forEach(day=>day.classList.toggle('is-drop-target',day===target));}return;}
    if(actionView==='monthly'&&draggedMonthlyActionId){const target=event.target.closest('[data-action-month-week]');if(target){event.preventDefault();target.classList.add('is-drop-target');}return;}
    if(actionView==='week'&&(draggedWeeklyActionId||event.dataTransfer?.types?.includes('text/plain'))){const target=event.target.closest('td[data-action-week-date]');if(target){event.preventDefault();target.classList.add('is-drop-target');event.dataTransfer.dropEffect='move';}return;}
    if(!draggedActionId)return;
    const board=$('.action-month-board'),rect=board?.getBoundingClientRect();
    if(rect&&event.clientX>rect.right-34)board.scrollLeft+=18;
    else if(rect&&event.clientX<rect.left+34)board.scrollLeft-=18;
    const column=event.target.closest('[data-action-month]');
    setActionDropTarget(column);
    if(column){event.preventDefault();event.dataTransfer.dropEffect='move';}
  });
  actionsContent.addEventListener('drop',event=>{
    if(actionView==='date'&&draggedCalendarActionId){const target=event.target.closest('[data-action-calendar-date]'),id=draggedCalendarActionId;$$('[data-action-calendar-date]',actionsContent).forEach(day=>day.classList.remove('is-drop-target'));draggedCalendarActionId='';if(target){event.preventDefault();moveActionToWeekDate(id,target.dataset.actionCalendarDate);}return;}
    if(actionView==='monthly'&&draggedMonthlyActionId){const target=event.target.closest('[data-action-month-week]'),id=draggedMonthlyActionId;$$('[data-action-month-week]',actionsContent).forEach(cell=>cell.classList.remove('is-drop-target'));draggedMonthlyActionId='';if(target){event.preventDefault();moveActionToMonthlyWeek(id,target.dataset.actionMonthWeek);}return;}
    if(actionView==='week'&&(draggedWeeklyActionId||event.dataTransfer?.types?.includes('text/plain'))){const target=event.target.closest('td[data-action-week-date]'),id=draggedWeeklyActionId||event.dataTransfer?.getData('text/plain');$$('[data-action-week-date]',actionsContent).forEach(cell=>cell.classList.remove('is-drop-target'));draggedWeeklyActionId='';if(target&&id){event.preventDefault();moveActionToWeekDate(id,target.dataset.actionWeekDate);}return;}
    const column=event.target.closest('[data-action-month]'),id=draggedActionId;
    if(column&&id){event.preventDefault();setActionDropTarget(null);draggedActionId='';moveActionToMonth(id,column.dataset.actionMonth);}
  });
  actionsContent.addEventListener('dragend',()=>{
    actionsContent.querySelector('.action-calendar-item.is-dragging')?.classList.remove('is-dragging');$$('[data-action-calendar-date]',actionsContent).forEach(day=>day.classList.remove('is-drop-target'));draggedCalendarActionId='';
    actionsContent.querySelector('.action-monthly-table .weekly-action.is-dragging')?.classList.remove('is-dragging');$$('[data-action-month-week]',actionsContent).forEach(cell=>cell.classList.remove('is-drop-target'));draggedMonthlyActionId='';
    actionsContent.querySelector('.weekly-action.is-dragging')?.classList.remove('is-dragging');$$('[data-action-week-date]',actionsContent).forEach(cell=>cell.classList.remove('is-drop-target'));draggedWeeklyActionId='';
    actionsContent.querySelector('.action-card.is-dragging')?.classList.remove('is-dragging');
    setActionDropTarget(null);draggedActionId='';
  });
  const finishTouchActionDrag=()=>{
    const drag=touchActionDrag;
    if(!drag)return;
    clearTimeout(drag.timer);
    document.querySelectorAll('.action-drag-preview').forEach(previewNode=>previewNode.remove());
    drag.source.classList.remove('is-dragging');
    if(drag.sourceWasDraggable===null)drag.source.removeAttribute('draggable');
    else drag.source.setAttribute('draggable',drag.sourceWasDraggable);
    $$('[data-action-calendar-date]',actionsContent).forEach(day=>day.classList.remove('is-drop-target'));
    $$('[data-action-week-date]',actionsContent).forEach(cell=>cell.classList.remove('is-drop-target'));
    $$('[data-action-month-week]',actionsContent).forEach(cell=>cell.classList.remove('is-drop-target'));
    touchActionDrag=null;setActionDropTarget(null);
  };
  const actionDragScrollContainer=()=>{
    if(actionView==='annual')return $('.action-month-board',actionsContent);
    if(actionView==='date')return $('.action-calendar-scroll',actionsContent);
    if(actionView==='week'||actionView==='monthly')return $('.weekly-scroll',actionsContent);
    return null;
  };
  const autoScrollActionDrag=(x,y)=>{
    const board=actionDragScrollContainer();
    if(board){
      const rect=board.getBoundingClientRect(),edge=44;
      if(x<rect.left+edge)board.scrollLeft-=18;
      else if(x>rect.right-edge)board.scrollLeft+=18;
    }
    const viewportHeight=window.innerHeight,edgeY=88;
    if(y<edgeY)window.scrollBy(0,-14);
    else if(y>viewportHeight-edgeY)window.scrollBy(0,14);
  };
  actionsContent.addEventListener('touchstart',event=>{
    if(!['date','annual','week','monthly'].includes(actionView)||event.touches.length!==1)return;
    finishTouchActionDrag();
    const calendar=actionView==='date',weekly=actionView==='week',monthly=actionView==='monthly',card=event.target.closest(calendar?'[data-drag-action-calendar]':monthly?'[data-drag-action-monthly]':weekly?'[data-drag-action-week]':'[data-drag-action]');if(!card)return;
    const touch=event.touches[0],sourceWasDraggable=card.getAttribute('draggable');
    card.setAttribute('draggable','false');
    touchActionDrag={id:calendar?card.dataset.dragActionCalendar:monthly?card.dataset.dragActionMonthly:weekly?card.dataset.dragActionWeek:card.dataset.dragAction,calendar,weekly,monthly,touchId:touch.identifier,startX:touch.clientX,startY:touch.clientY,x:touch.clientX,y:touch.clientY,source:card,sourceWasDraggable,active:false,timer:null};
    touchActionDrag.timer=setTimeout(()=>{
      const drag=touchActionDrag;if(!drag)return;
      drag.active=true;drag.source.classList.add('is-dragging');
      document.querySelectorAll('.action-drag-preview').forEach(previewNode=>previewNode.remove());
      navigator.vibrate?.(10);
    },300);
  },{passive:true});
  actionsContent.addEventListener('touchmove',event=>{
    const drag=touchActionDrag;if(!drag)return;
    const touch=[...event.touches].find(item=>item.identifier===drag.touchId);if(!touch)return;
    drag.x=touch.clientX;drag.y=touch.clientY;
    if(!drag.active){if(Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>10)finishTouchActionDrag();return;}
    event.preventDefault();
    autoScrollActionDrag(drag.x,drag.y);
    if(drag.calendar){const target=document.elementFromPoint(drag.x,drag.y)?.closest('[data-action-calendar-date]');$$('[data-action-calendar-date]',actionsContent).forEach(day=>day.classList.toggle('is-drop-target',day===target));}
    else if(drag.monthly){const target=document.elementFromPoint(drag.x,drag.y)?.closest('[data-action-month-week]');$$('[data-action-month-week]',actionsContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
    else if(drag.weekly){const target=document.elementFromPoint(drag.x,drag.y)?.closest('[data-action-week-date]');$$('[data-action-week-date]',actionsContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
    else setActionDropTarget(document.elementFromPoint(drag.x,drag.y)?.closest('[data-action-month]')||null);
  },{passive:false});
  actionsContent.addEventListener('touchend',event=>{
    const drag=touchActionDrag;if(!drag)return;
    const touch=[...event.changedTouches].find(item=>item.identifier===drag.touchId),x=touch?.clientX??drag.x,y=touch?.clientY??drag.y;
    const id=drag.id,active=drag.active,target=document.elementFromPoint(x,y),month=target?.closest('[data-action-month]')?.dataset.actionMonth,date=target?.closest('[data-action-calendar-date]')?.dataset.actionCalendarDate||target?.closest('[data-action-week-date]')?.dataset.actionWeekDate,week=target?.closest('[data-action-month-week]')?.dataset.actionMonthWeek;
    finishTouchActionDrag();
    if(active){ignoreActionClickUntil=Date.now()+500;if(drag.calendar&&date)moveActionToWeekDate(id,date);else if(drag.monthly&&week)moveActionToMonthlyWeek(id,week);else if(drag.weekly&&date)moveActionToWeekDate(id,date);else if(month)moveActionToMonth(id,month);}
  });
  actionsContent.addEventListener('touchcancel',finishTouchActionDrag);
  window.addEventListener('blur',finishTouchActionDrag);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finishTouchActionDrag();});
  actionsContent.addEventListener('contextmenu',event=>{
    if(touchActionDrag||event.target.closest('[data-drag-action],[data-drag-action-week],[data-drag-action-monthly],[data-drag-action-calendar]'))event.preventDefault();
  });
  $('#actions-content').addEventListener('change',event=>{if(event.target.id==='action-backlog-month'&&event.target.value){selectedActionMonth=event.target.value;renderActions();}});
  $('#actions-content').addEventListener('click',event=>{
    if(Date.now()<ignoreActionClickUntil){event.preventDefault();return;}
    const sort=event.target.closest('[data-sort-action]');if(sort){const key=sort.dataset.sortAction;actionListSort=actionListSort.key===key?{key,dir:actionListSort.dir==='asc'?'desc':'asc'}:{key,dir:'asc'};renderActions();return;}
    const annualMonth=event.target.closest('[data-open-action-month]');if(annualMonth){selectedActionMonth=annualMonth.dataset.openActionMonth;actionView='monthly';renderActions();return;}
    const addChild=event.target.closest('[data-add-subaction]');if(addChild){openActionDialog(null,addChild.dataset.addSubaction);return;}
    const toggle=event.target.closest('[data-toggle-action]');if(toggle){toggleAction(toggle.dataset.toggleAction);return;}
    const open=event.target.closest('[data-open-action]');if(open){openActionFocus(open.dataset.openAction);return;}
    const schedule=event.target.closest('[data-schedule-action]');if(schedule){scheduleActionItem(schedule.dataset.scheduleAction);return;}
    const edit=event.target.closest('[data-edit-action]');if(edit){openActionDialog(edit.dataset.editAction);return;}
    const month=event.target.closest('[data-add-action-month]');if(month){openActionDialog();$('#action-schedule').value='month';$('#action-scheduled-month').value=month.dataset.addActionMonth;updateActionSchedule();return;}
    const date=event.target.closest('[data-add-action-date]');if(date){openActionDialog();$('#action-schedule').value='date';$('#action-scheduled-date').value=date.dataset.addActionDate;updateActionSchedule();}
  });
  $('#planner-grid').addEventListener('click',event=>{
    if(event.target.closest('[data-open-action-week]')){openActionsWeek();return;}
    if(event.target.closest('[data-open-routine-day]')){setSection('routines');setView('day');window.scrollTo({top:0,behavior:'smooth'});return;}
    if(event.target.closest('[data-open-task-day]')){setSection('tasks');setTaskView('day');window.scrollTo({top:0,behavior:'smooth'});return;}
    const routine=event.target.closest('[data-planner-routine]'),task=event.target.closest('[data-open-task]'),action=event.target.closest('[data-open-action]'),study=event.target.closest('[data-open-study]'),leisure=event.target.closest('[data-open-leisure]'),occurrence=event.target.closest('[data-open-occurrence]');if(routine)openFocusRoutine(routine.dataset.plannerRoutine);else if(task)openTaskFocus(task.dataset.openTask,task.dataset.taskOverdueDate||selectedDate);else if(action)openActionFocus(action.dataset.openAction);else if(study)openActionDialog(study.dataset.openStudy,'',true);else if(leisure)openLeisureFocus(leisure.dataset.openLeisure);else if(occurrence)openOccurrenceFocusFromElement(occurrence,selectedDate);
  });
  $('#planner-timeline').addEventListener('click',event=>{const routine=event.target.closest('[data-timeline-routine]'),task=event.target.closest('[data-timeline-task]'),action=event.target.closest('[data-timeline-action]'),study=event.target.closest('[data-timeline-study]'),leisure=event.target.closest('[data-timeline-leisure]');if(routine)openFocusRoutine(routine.dataset.timelineRoutine);else if(task)openTaskFocus(task.dataset.timelineTask);else if(action)openActionFocus(action.dataset.timelineAction);else if(study)openActionDialog(study.dataset.timelineStudy,'',true);else if(leisure)openLeisureFocus(leisure.dataset.timelineLeisure);});
  for(const selector of ['#planner-secondary-grid','#task-day-list'])$(selector).addEventListener('click',event=>{
    if(event.target.closest('[data-open-action-week]')){openActionsWeek();return;}
    if(event.target.closest('[data-open-task-day]')){setSection('tasks');setTaskView('day');window.scrollTo({top:0,behavior:'smooth'});return;}
    const openAction=event.target.closest('[data-open-action]');if(openAction){openActionFocus(openAction.dataset.openAction);return;}
    const openOccurrence=event.target.closest('[data-open-occurrence]');if(openOccurrence){openOccurrenceFocusFromElement(openOccurrence,selectedDate);return;}
    const action=event.target.closest('[data-toggle-action]');if(action){toggleAction(action.dataset.toggleAction);return;}
    const remove=event.target.closest('[data-remove-task-day]');if(remove){removeTaskFromDay(remove.dataset.removeTaskDay);return;}
    const button=event.target.closest('[data-open-task]');if(button)openTaskFocus(button.dataset.openTask,button.dataset.taskOverdueDate||selectedDate);
  });
  $('#task-week-grid').addEventListener('click',event=>{const day=event.target.closest('[data-task-week-open-date]'),button=event.target.closest('[data-task-week-date][data-open-task]');if(day){setSelectedDate(day.dataset.taskWeekOpenDate);setTaskView('day');window.scrollTo({top:0,behavior:'smooth'});}else if(button)openTaskFocus(button.dataset.openTask,button.dataset.taskWeekDate,true);});
  for(const selector of ['#task-month-grid','#task-annual-grid'])$(selector).addEventListener('click',event=>{const month=event.target.closest('[data-open-task-month]');if(month){selectedTaskMonth=month.dataset.openTaskMonth;setTaskView('month');return;}const button=event.target.closest('[data-edit-task]');if(button)openTaskDialog(button.dataset.editTask);});
  $('#task-annual-grid').addEventListener('click',event=>{if(!event.target.closest('[data-toggle-task-annual-monthly]'))return;taskAnnualMonthlyHidden=!taskAnnualMonthlyHidden;renderTaskAnnual();});
  $('#task-calendar-grid').addEventListener('click',event=>{const task=event.target.closest('[data-task-calendar-task-date][data-open-task]');if(task){openTaskFocus(task.dataset.openTask,task.dataset.taskCalendarTaskDate,true);return;}const day=event.target.closest('[data-task-calendar-date]');if(day){setSelectedDate(day.dataset.taskCalendarDate);setTaskView('day');window.scrollTo({top:0,behavior:'smooth'});}});
  $('#weekly-grid').addEventListener('click',event=>{const day=event.target.closest('[data-weekly-open-date]'),routine=event.target.closest('[data-weekly-routine]'),task=event.target.closest('[data-task-week-date][data-open-task]'),action=event.target.closest('[data-open-action]'),study=event.target.closest('[data-open-study]'),leisure=event.target.closest('[data-open-leisure]'),occurrence=event.target.closest('[data-open-occurrence]');if(day){setSelectedDate(day.dataset.weeklyOpenDate);setSection('planner');window.scrollTo({top:0,behavior:'smooth'});}else if(routine)openFocusRoutine(routine.dataset.weeklyRoutine,routine.dataset.weeklyRoutineDate);else if(task)openTaskFocus(task.dataset.openTask,task.dataset.taskWeekDate,true);else if(action)openActionFocus(action.dataset.openAction);else if(study)openActionDialog(study.dataset.openStudy,'',true);else if(leisure)openLeisureFocus(leisure.dataset.openLeisure);else if(occurrence)openOccurrenceFocusFromElement(occurrence);});
  $('#task-focus-complete').onchange=event=>mutateTaskDay(day=>{const task=day.tasks[activeTaskId];if(task&&task.kind!=='block'&&!taskIsConsultation(task)){task.done=event.target.checked;task.doneTouched=true;task.doneChangedAt=stamp();}});
  $('#task-focus-remove-day').onclick=()=>{if(activeTaskId)removeTaskFromDay(activeTaskId,activeTaskDate||selectedDate);};
  $('#task-focus-postpone').onclick=()=>{
    const date=activeTaskDate||selectedDate,id=activeTaskId;if(!id)return;
    if(!postponeTaskOccurrence(date,id))return;
    $('#task-focus-dialog').close();
    renderTasks();renderTaskReview();renderPlanner();renderWeekly();renderTaskWeekly();renderTaskCalendar();renderSummary();toast('Ocorrência adiada.');
  };
  $('#task-focus-undo-postpone').onclick=()=>{
    const date=activeTaskDate||selectedDate,id=activeTaskId;if(!id)return;
    if(!undoPostponement(date,id))return;
    $('#task-focus-dialog').close();
    renderTasks();renderTaskReview();renderPlanner();renderWeekly();renderTaskWeekly();renderTaskCalendar();renderSummary();toast('Adiamento desfeito.');
  };
  $('#task-focus-block-result').addEventListener('change',event=>{
    const input=event.target.closest('input[name="block-result"]');if(!input)return;
    mutateTaskDay(day=>{const task=day.tasks[activeTaskId];if(task?.kind!=='block'||taskIsConsultation(task))return;task.blockStatus=input.value;task.done=true;task.doneTouched=true;task.doneChangedAt=stamp();});
  });
  $('#task-focus-block-clear').onclick=()=>mutateTaskDay(day=>{const task=day.tasks[activeTaskId];if(task?.kind!=='block'||taskIsConsultation(task))return;task.blockStatus='';task.done=false;task.doneTouched=true;task.doneChangedAt=stamp();});
  $('#task-focus-steps').addEventListener('change',event=>{
    const input=event.target.closest('[data-task-item]');if(!input)return;
    mutateTaskDay(day=>{
      const task=day.tasks[activeTaskId],item=task?.items.find(entry=>entry.id===input.dataset.taskItem);if(!item||taskIsConsultation(task))return;
      item.done=input.checked;item.touched=true;item.changedAt=stamp();
      if(task.kind!=='block'&&(task.items.every(entry=>entry.done)||!input.checked)){task.done=task.items.every(entry=>entry.done);task.doneTouched=true;task.doneChangedAt=stamp();}
    });
  });
  $('#close-task-focus').onclick=()=>$('#task-focus-dialog').close();
  $('#task-focus-day').onclick=()=>{const origin=taskFocusOriginSection||'planner';$('#task-focus-dialog').close();setSection(origin);window.scrollTo({top:0,behavior:'smooth'});};
  $('#task-focus-done').onclick=()=>{const taskId=activeTaskId;$('#task-focus-dialog').close();openTaskDialog(taskId);};
  $('#task-focus-dialog').addEventListener('close',()=>{activeTaskId=null;activeTaskDate=null;taskFocusOriginSection=currentSection;if(currentSection==='registries')renderRegistries();});
  $('#close-occurrence-focus').onclick=()=>$('#occurrence-focus-dialog').close();
  $('#occurrence-focus-edit').onclick=()=>{const id=activeOccurrenceId;$('#occurrence-focus-dialog').close();openOccurrenceDialog(id);};
  $('#close-action-focus').onclick=()=>$('#action-focus-dialog').close();
  $('#action-focus-edit').onclick=()=>{const id=activeActionId;$('#action-focus-dialog').close();openActionDialog(id);};
  $('#action-focus-schedule').onclick=()=>{
    const id=activeActionId;if(!id)return;
    $('#action-focus-dialog').close();openActionDialog(id);
    $('#action-regular-backlog').checked=false;
    if(!$('#action-scheduled-month').value)$('#action-scheduled-month').value=selectedActionMonth;
    updateActionSchedule();
  };
  $('#action-focus-complete').addEventListener('change',()=>{if(activeActionId)toggleAction(activeActionId);});
  $('#action-focus-add-subaction').onclick=()=>{const id=activeActionId;if(!id)return;$('#action-focus-dialog').close();openActionDialog(null,id);};
  $('#action-focus-subactions').addEventListener('click',event=>{
    const toggle=event.target.closest('[data-focus-toggle-action]');if(toggle){toggleAction(toggle.dataset.focusToggleAction);return;}
    const open=event.target.closest('[data-focus-child-action]');if(open)openActionFocus(open.dataset.focusChildAction);
  });
  $('#action-focus-dialog').addEventListener('click',event=>{const open=event.target.closest('[data-open-action]');if(open)openActionFocus(open.dataset.openAction);});
  $('#action-focus-dialog').addEventListener('close',()=>{activeActionId=null;});
  $('#occurrence-focus-complete').addEventListener('change',()=>{
    const item=state.occurrences.find(entry=>entry.id===activeOccurrenceId&&!entry.deleted);if(!item||item.consultative)return;
    const key=activeOccurrenceKey||occurrenceFocusKey(item,activeOccurrenceDate||'');if(!key)return;
    const recalculates=item.schedule==='recurrence'&&item.recurrenceMode==='after-completion';
    occurrenceInstanceToggle(item.id,key);
    if(recalculates)$('#occurrence-focus-dialog').close();else renderOccurrenceFocus();
  });
  $('#occurrence-focus-dialog').addEventListener('close',()=>{activeOccurrenceId=null;activeOccurrenceDate='';activeOccurrenceKey='';});
  $('#action-dialog').addEventListener('close',()=>{if(currentSection==='monthly')renderMonthly();if(currentSection==='weekly')renderWeekly();});
  $('#occurrence-dialog').addEventListener('close',()=>{if(currentSection==='monthly')renderMonthly();if(currentSection==='weekly')renderWeekly();});
  $('#add-task').onclick=()=>openTaskDialog();
  $('#task-form').addEventListener('submit',saveTask);$('#task-delete').onclick=deleteTask;
  $('#task-frequency').onchange=updateTaskFrequency;$('#task-kind').onchange=updateTaskKind;$('#task-add-step').onclick=()=>addTaskItemEditor();
  $('#task-items-editor').addEventListener('click',event=>{
    const row=event.target.closest('.item-editor-row');if(!row)return;
    if(event.target.closest('.task-remove-item'))row.remove();
    else{
      const move=event.target.closest('[data-task-move]');if(!move)return;
      if(move.dataset.taskMove==='up'&&row.previousElementSibling)row.parentNode.insertBefore(row,row.previousElementSibling);
      if(move.dataset.taskMove==='down'&&row.nextElementSibling)row.parentNode.insertBefore(row,row.nextElementSibling);
    }
    updateTaskItemOrderButtons();
  });
  $('#task-manage-list').addEventListener('click',event=>{
    const toggle=event.target.closest('[data-task-manage-toggle]');
    if(toggle){
      const id=toggle.dataset.taskManageToggle,card=toggle.closest('.manage-card'),expanded=!openManageTasks.has(id);
      if(expanded)openManageTasks.add(id);else openManageTasks.delete(id);
      card.classList.toggle('is-open',expanded);
      card.querySelector('.manage-step-list').classList.toggle('hidden',!expanded);
      toggle.setAttribute('aria-expanded',String(expanded));
      toggle.setAttribute('aria-label',`${expanded?'Ocultar':'Mostrar'} passos de ${card.querySelector('.manage-info strong').textContent}`);
      return;
    }
    const button=event.target.closest('[data-edit-task]');if(button)openTaskDialog(button.dataset.editTask);
  });
  $$('.task-manage-view-button').forEach(button=>button.onclick=()=>{selectedTaskManageView=button.dataset.taskManageView==='table'?'table':'cards';renderTasks();});
  $('#task-manage-table').addEventListener('click',event=>{
    const sort=event.target.closest('[data-sort-task-manage]');
    if(sort){const key=sort.dataset.sortTaskManage;taskManageSort=taskManageSort.key===key?{key,dir:taskManageSort.dir==='asc'?'desc':'asc'}:{key,dir:'asc'};renderTasks();return;}
    const button=event.target.closest('[data-edit-task]');if(button)openTaskDialog(button.dataset.editTask);
  });
  $('#task-history-list').addEventListener('click',event=>{const toggle=event.target.closest('[data-task-history-toggle]');if(toggle){const date=toggle.dataset.taskHistoryToggle,expanded=!openTaskHistoryDates.has(date);if(expanded)openTaskHistoryDates.add(date);else openTaskHistoryDates.delete(date);const card=toggle.closest('.task-history-card');card.classList.toggle('is-open',expanded);card.querySelector('.task-history-items').classList.toggle('hidden',!expanded);toggle.setAttribute('aria-expanded',String(expanded));toggle.setAttribute('aria-label',`${expanded?'Ocultar':'Mostrar'} tarefas de ${fmtDate(date)}`);return;}const button=event.target.closest('[data-task-history-date]');if(button){setSelectedDate(button.dataset.taskHistoryDate);setSection('tasks');setTaskView('day');}});
  $('#task-history-export').onclick=exportTaskCSV;
  window.AncoraConfigEvents.bindConfigEvents({
    setSelectedSettingsView:value=>{selectedSettingsView=value;},
    getSelectedAnchorArea:()=>selectedAnchorArea,
    setSelectedAnchorArea:value=>{selectedAnchorArea=value;},
    getSelectedAnchorSchedule:()=>selectedAnchorSchedule,
    setSelectedAnchorSchedule:value=>{selectedAnchorSchedule=value;},
    getSelectedAnchorDate:()=>selectedAnchorDate,setSelectedAnchorDate:value=>{selectedAnchorDate=value;},
    getSelectedAnchorWeekDate:()=>selectedAnchorWeekDate,
    setSelectedAnchorWeekDate:value=>{selectedAnchorWeekDate=value;},
    getSelectedAnchorMonth:()=>selectedAnchorMonth,
    setSelectedAnchorMonth:value=>{selectedAnchorMonth=value;},
    getSelectedAnchorYear:()=>selectedAnchorYear,
    setSelectedAnchorYear:value=>{selectedAnchorYear=value;},
    $,$$,isoToday,safeDate,openAnchorDialog,saveAnchor,deleteAnchor,saveDailyViewGroups,
    renderSettings,updateMenuIconPreview,sidebarLinkFor,sidebarDefaultIcon,moveMenuRow,
    resetMenuIcon,resetMenuIcons,saveMenuSettings,setAnchorTab,renderAnchors,
    openAnchorListForArea,updateAnchorScheduleFields,moveAnchorMonthWeek,openAreaDialog,
    saveArea,deleteArea,moveArea,
  });
  $('#routine-list').addEventListener('click',e=>{
    const remove=e.target.closest('[data-remove-routine-day]');if(remove){removeRoutineFromDay(remove.dataset.removeRoutineDay);return;}
    const button=e.target.closest('[data-open-routine]');if(button)openFocusRoutine(button.dataset.openRoutine);
  });
  $('#focus-steps').addEventListener('change',e=>{
    if(!e.target.matches('[data-focus-item]'))return;
    const itemId=e.target.dataset.focusItem,checked=e.target.checked,routineId=activeRoutineId;
    mutateDay(day=>{const item=day.routines[routineId]?.items.find(x=>x.id===itemId);if(item){item.done=checked;item.touched=true;item.changedAt=stamp();}});
  });
  $('#close-routine-focus').onclick=()=>$('#routine-focus-dialog').close();
  $('#focus-done').onclick=()=>{const routineId=activeRoutineId;$('#routine-focus-dialog').close();openRoutineDialog(routineId);};
  $('#routine-focus-dialog').addEventListener('close',()=>{activeRoutineId=null;activeRoutineDate=null;if(currentSection==='registries')renderRegistries();});
  $('#add-routine').onclick=$('#add-routine-from-day').onclick=$('#empty-add').onclick=()=>openRoutineDialog();
  $('#routine-form').addEventListener('submit',saveRoutine);$('#add-item').onclick=()=>addItemEditor();$('#delete-routine').onclick=deleteRoutine;
  $('#routine-items-editor').addEventListener('click',event=>{
    const row=event.target.closest('.item-editor-row');if(!row)return;
    if(event.target.closest('.remove-item'))row.remove();
    else {
      const move=event.target.closest('[data-move]');
      if(!move)return;
      if(move.dataset.move==='up'&&row.previousElementSibling)row.parentNode.insertBefore(row,row.previousElementSibling);
      if(move.dataset.move==='down'&&row.nextElementSibling)row.parentNode.insertBefore(row.nextElementSibling,row);
    }
    updateItemOrderButtons();
  });
  $$('[data-close]').forEach(button=>button.onclick=()=>$('#'+button.dataset.close).close());
  $('#finish-day').onclick=finishRoutineDay;$('#finish-tasks-day').onclick=finishTaskDay;$('#export-button').onclick=$('#history-export').onclick=exportCSV;
  $('#manage-list').addEventListener('click',e=>{
    const toggle=e.target.closest('[data-manage-toggle]');
    if(toggle){
      const id=toggle.dataset.manageToggle,card=toggle.closest('.manage-card'),expanded=!openManageRoutines.has(id);
      if(expanded)openManageRoutines.add(id);else openManageRoutines.delete(id);
      card.classList.toggle('is-open',expanded);
      card.querySelector('.manage-step-list').classList.toggle('hidden',!expanded);
      toggle.setAttribute('aria-expanded',String(expanded));
      toggle.setAttribute('aria-label',`${expanded?'Ocultar':'Mostrar'} passos de ${card.querySelector('.manage-info strong').textContent}`);
      return;
    }
    const button=e.target.closest('[data-edit]');if(button)openRoutineDialog(button.dataset.edit);
  });
  $('#history-list').addEventListener('click',e=>{const button=e.target.closest('[data-history-date]');if(button){setSelectedDate(button.dataset.historyDate);setSection('routines');setView('day');}});
  window.AncoraSyncEvents.bindSyncEvents({
    getSupabaseClient:()=>supabaseClient,getSession:()=>session,setSession:value=>{session=value;},
    $,updateAccountDialog,connectAccount,requestPasswordReset,setNewPassword,cancelRecovery,
    pushSync,pullSync,setSyncStatus,toast,
  });
  function refreshCalendarDay(){if(renderedCalendarDate!==isoToday()){renderedCalendarDate=isoToday();render();}}
  window.addEventListener('focus',()=>{refreshCalendarDay();updateTimelineNow();refreshFromCloud();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flushScheduledLocalSave();else{refreshCalendarDay();updateTimelineNow();refreshFromCloud();}});
  window.addEventListener('pagehide',flushScheduledLocalSave);
  window.addEventListener('online',refreshFromCloud);
  setInterval(()=>{refreshCalendarDay();updateTimelineNow();refreshFromCloud();},60000);
  const collapsedCategoryRows=new Set();
  function annualViewForRoot(root){if(root.closest('#task-annual-grid'))return'tasks';if(root.closest('#actions-content'))return'actions';if(root.closest('#occurrences-content'))return'occurrences';if(root.closest('#anchor-annual-grid'))return'anchors';return'';}
  function applyAnnualMonthVisibility(root,view){
    const hidden=annualHiddenMonths[view];
    if(!hidden)return;
    root.querySelectorAll('[data-annual-month-key]').forEach(element=>element.classList.toggle('annual-month-is-hidden',hidden.has(element.dataset.annualMonthKey)));
  }
  function enhanceAnnualMonthControls(root=document){
    const tables=root.querySelectorAll('.task-annual-table');
    tables.forEach(table=>{const view=annualViewForRoot(table),headers=[...table.querySelectorAll('thead th')].slice(1);headers.forEach(header=>{const key=header.dataset.openTaskMonth||header.dataset.openOccurrenceMonth||header.dataset.openAnchorMonth;if(!key)return;header.dataset.annualMonthKey=key;header.querySelectorAll(':scope > .annual-month-toggle').length||header.insertAdjacentHTML('beforeend',`<button type="button" class="annual-month-toggle" data-toggle-annual-month="${key}" data-annual-month-view="${view}" aria-label="Ocultar mês">⌄</button>`);[...table.querySelectorAll('tbody tr')].forEach(row=>{const cell=row.children[headers.indexOf(header)+1];if(cell)cell.dataset.annualMonthKey=key;});});applyAnnualMonthVisibility(table,view);});
    root.querySelectorAll('.action-month-column[data-action-month]').forEach(column=>{const view='actions',key=column.dataset.actionMonth;column.dataset.annualMonthKey=key;column.classList.toggle('annual-month-is-hidden',annualHiddenMonths[view].has(key));const header=column.querySelector('header');if(header&&!header.querySelector('.annual-month-toggle'))header.insertAdjacentHTML('beforeend',`<button type="button" class="annual-month-toggle" data-toggle-annual-month="${key}" data-annual-month-view="${view}" aria-label="Ocultar mês">⌄</button>`);});
  }
  function enhanceCollapsibleCategoryRows(root=document){
    $$('.weekly-table tbody tr',root).forEach(row=>{
      const heading=row.querySelector(':scope > th');if(!heading||heading.querySelector('.category-row-toggle')||heading.querySelector('.annual-row-toggle'))return;
      const container=row.closest('[id]'),tables=container?[...container.querySelectorAll('.weekly-table')]:[row.closest('.weekly-table')],table=row.closest('.weekly-table'),tableIndex=Math.max(0,tables.indexOf(table)),label=heading.textContent.trim(),rowIndex=[...row.parentElement.children].indexOf(row),key=`${container?.id||'page'}|${tableIndex}|${label}|${rowIndex}`;
      row.dataset.categoryRowKey=key;const collapsed=collapsedCategoryRows.has(key);row.classList.toggle('is-category-collapsed',collapsed);
      heading.insertAdjacentHTML('beforeend',`<button type="button" class="category-row-toggle" aria-expanded="${!collapsed}" aria-label="${collapsed?'Mostrar':'Ocultar'} categoria ${escapeHTML(label)}"><span aria-hidden="true">${collapsed?'▸':'▾'}</span></button>`);
    });
  }
  document.addEventListener('click',event=>{const button=event.target.closest('.category-row-toggle');if(!button)return;const row=button.closest('tr'),key=row?.dataset.categoryRowKey;if(!row||!key)return;const collapsed=!row.classList.contains('is-category-collapsed');row.classList.toggle('is-category-collapsed',collapsed);if(collapsed)collapsedCategoryRows.add(key);else collapsedCategoryRows.delete(key);button.setAttribute('aria-expanded',String(!collapsed));button.setAttribute('aria-label',`${collapsed?'Mostrar':'Ocultar'} categoria ${row.querySelector(':scope > th')?.textContent.replace(/[\u25b8▾]/g,'').trim()||''}`);button.querySelector('span').textContent=collapsed?'▸':'▾';});
  let domEnhanceFrame=0;
  const domEnhanceObserver=new MutationObserver(()=>{
    if(domEnhanceFrame)return;
    domEnhanceFrame=requestAnimationFrame(()=>{
      domEnhanceFrame=0;
      domEnhanceObserver.disconnect();
      try{enhanceCollapsibleCategoryRows();enhanceAnnualMonthControls();}
      finally{domEnhanceObserver.observe(document.querySelector('main')||document.body,{childList:true,subtree:true});}
    });
  });
  domEnhanceObserver.observe(document.querySelector('main')||document.body,{childList:true,subtree:true});
  const projectProgressObserver=new MutationObserver(()=>{projectProgressObserver.disconnect();decorateProjectProgressModes();decorateRecurringStatuses();projectProgressObserver.observe($('#projects-content'),{childList:true,subtree:true});});projectProgressObserver.observe($('#projects-content'),{childList:true,subtree:true});
  document.addEventListener('click',event=>{const button=event.target.closest('.annual-month-toggle');if(!button)return;event.preventDefault();event.stopPropagation();const view=button.dataset.annualMonthView,key=button.dataset.toggleAnnualMonth;annualHiddenMonths[view]?.has(key)?annualHiddenMonths[view].delete(key):annualHiddenMonths[view]?.add(key);enhanceAnnualMonthControls();});
  $('#anchor-month-grid').addEventListener('click',event=>{const header=event.target.closest('.monthly-week');if(!header)return;const match=header.className.match(/monthly-week-(\d+)/);if(!match)return;const [start]=monthWeekRange(selectedAnchorMonth,Number(match[1]));selectedAnchorWeekDate=anchorDateKey(start);document.querySelector('.anchor-tab[data-anchor-view="week"]')?.click();});
  document.addEventListener('dragstart',event=>{const card=event.target.closest('[data-drag-occurrence]');if(card)window.__occurrenceDragDate=card.dataset.occurrenceDate||'';});
  document.addEventListener('dragend',()=>{window.__occurrenceDragDate='';});
  document.addEventListener('click',event=>{
    const card=event.target.closest('[data-app-project-occurrence]');if(!card)return;
    const occurrenceId=card.dataset.appOccurrenceId||'';
    openProjectOccurrence(card.dataset.appProjectId,card.dataset.appProjectOccurrence,occurrenceId,occurrenceId?{}:{date:card.dataset.appOccurrenceDate,expectedDate:card.dataset.appOccurrenceDate});
  });
  function cleanupDuplicateScreenshotOccurrences(){
    const key='project-recurrence-screenshot-dedupe-v1';
    if(localStorage.getItem(key))return;
    let changed=false;
    for(const project of state.projects||[]){
      let projectChanged=false;
      for(const task of project.tasks||[]){
        const groups=new Map();
        for(const occurrence of task.occurrences||[]){
          const id=String(occurrence.id||'');
          if(!id.startsWith('screenshot-'))continue;
          if(!groups.has(id))groups.set(id,[]);
          groups.get(id).push(occurrence);
        }
        const remove=new Set();
        for(const [id,items] of groups){
          if(items.length<2)continue;
          const originalDate=id.slice(-10);
          const edited=items.filter(item=>item.date!==originalDate).sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
          const keep=edited[0]||items[0];
          for(const item of items)if(item!==keep)remove.add(item);
        }
        if(!remove.size)continue;
        const periods=new Set();
        for(const item of remove)periods.add(String(item.period||String(item.date||'').slice(0,7).replace('-','')||''));
        task.occurrences=task.occurrences.filter(item=>!remove.has(item));
        for(const period of periods){
          if(!/^\d{6}$/.test(period))continue;
          if(canRecalculateTaskHistory(period)){delete task.history[period];continue;}
          const values=task.occurrences.filter(item=>String(item.period||String(item.date||'').slice(0,7).replace('-',''))===period&&item.result!=='skipped'&&item.result!=='scheduled').map(item=>projectValue(item.progress)).filter(value=>value!==null);
          if(values.length)task.history[period]=values.reduce((sum,value)=>sum+value,0)/values.length;else delete task.history[period];
        }
        task.progress=recurringTaskProgress(task);
        task.updatedAt=stamp();
        projectChanged=true;
      }
      if(projectChanged){project.updatedAt=stamp();changed=true;}
    }
    localStorage.setItem(key,'1');
    if(changed)saveLocal();
  }
  document.getElementById('storage-alert-close')?.addEventListener('click',()=>setStorageNotice(''));
  if(location.hostname==='127.0.0.1'||location.hostname==='localhost'){
    window.__ancoraTest={
      getState:()=>state,
      setState:next=>{state=next;progressEngine.resetCache();},
      resolveProgress,
      taskProgress,
      projectProgress,
      taskProgressForMonth,
      projectProgressForMonth,
      taskHistoryValue,
      projectHistoryValue,
      habitMonthStats,
      habitConsistencyStats,
      recurringTaskProgress,
      isoToday,
      projectMonthClosed,
      setMonthClosed:(period,closed)=>{
        state.closedProjectMonths=state.closedProjectMonths||{};
        state.everClosedProjectMonths=state.everClosedProjectMonths||{};
        if(closed){state.closedProjectMonths[period]=true;state.everClosedProjectMonths[period]=true;}
        else delete state.closedProjectMonths[period];
        state.closedProjectMonthsUpdatedAt=stamp();
        progressEngine.resetCache();
      },
    };
  }
  cleanupDuplicateScreenshotOccurrences();
  if(new URLSearchParams(location.search).get('importar-medidas')==='1'){selectedSummaryView='medidas';setSection('summary');}
  $('#app-version').textContent=APP_VERSION;
  setupColorPalettes();render({all:true});initializeSync();
})();
