/*
 * Componentes de lazer: cartões, séries, listas, calendário, backlog e tipos.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraLeisureRender = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createLeisureRender(deps) {
    const {
      getState, getSelectedLeisureMonth, getHideCompletedLeisure, getLeisureListFilter,
      getLeisureListSort, getLastLeisureAutoComplete, $, escapeHTML, fmtDate, isoToday,
      monthWeekLabel, plannerHeadingInk, LEISURE_KIND_LABELS, LEISURE_STATUSES,
      leisureActions, orderedLeisureTypes, leisureTypeRecord, leisureStatusLabel,
      leisureStatusClass, leisureItemStatus, leisureSeasonsOf, leisureSeriesOf,
      leisureIsContainer, leisureHasSeasons, leisureFinishedDate, leisureStartedDate,
      leisureEpisodeProgress, leisureEpisodeLabel, leisureScheduleSummary,
      leisureDisplayTitle, leisureSeasonLabel, leisureDateLabel, leisureEpisodesFor,
      leisureTypeUsageCount, leisureTypeGroups, leisureBacklogItems, leisureListMatches,
      leisureListSortValue,
    } = deps;

  function leisureStatusChip(action,options={}){
    const container=leisureIsContainer(action),status=leisureItemStatus(action),label=leisureStatusLabel(action,status);
    const className=`leisure-status-chip ${leisureStatusClass(status)}${container||options.static?' is-derived':''}${options.compact?' is-compact':''}`;
    if(container||options.static===true)return `<span class="${className}"${container?' title="Status calculado pelas temporadas"':''}>${escapeHTML(label)}</span>`;
    return `<button type="button" class="${className}" data-leisure-status-toggle="${escapeHTML(action.id)}" aria-expanded="false" aria-controls="leisure-status-menu-${escapeHTML(action.id)}" aria-label="Mudar status de ${escapeHTML(leisureDisplayTitle(action))}: ${escapeHTML(label)}">${escapeHTML(label)}<span class="leisure-status-caret" aria-hidden="true">▾</span></button>`;
  }
  function leisureStatusMenu(action){
    if(leisureIsContainer(action))return '';
    const current=leisureItemStatus(action);
    return `<div class="leisure-status-menu hidden" id="leisure-status-menu-${escapeHTML(action.id)}" data-leisure-status-menu="${escapeHTML(action.id)}" role="menu">${LEISURE_STATUSES.map(status=>`<button type="button" role="menuitem" class="leisure-status-option ${leisureStatusClass(status)}${status===current?' is-active':''}" data-leisure-status-set="${escapeHTML(action.id)}" data-leisure-status="${status}">${escapeHTML(leisureStatusLabel(action,status))}</button>`).join('')}<button type="button" role="menuitem" class="leisure-status-date-action" data-leisure-open-complete="${escapeHTML(action.id)}">${escapeHTML(leisureStatusLabel(action,'done'))} em outra data…</button></div>`;
  }
  function leisureTypeChip(action){
    const type=leisureTypeRecord(action?.leisureType);if(!type)return '';
    const color=type.color||'#f4e1e9';
    return `<span class="leisure-type-chip" style="--type-color:${escapeHTML(color)};--type-ink:${escapeHTML(plannerHeadingInk(color))}">${type.icon?`${escapeHTML(type.icon)} `:''}${escapeHTML(type.name)}</span>`;
  }
  function leisureItemMeta(action){
    const parts=[leisureTypeChip(action)],season=leisureSeasonLabel(action);
    if(season)parts.push(`<small>${escapeHTML(season)}</small>`);
    const progress=leisureEpisodeProgress(action);
    if(action.seasonOf&&(progress.total||progress.watched))parts.push(`<small>${progress.watched}${progress.total?`/${progress.total}`:''} ${progress.total===1?'episódio':'episódios'}</small>`);
    const date=leisureDateLabel(action);if(date)parts.push(`<small>${escapeHTML(date)}</small>`);
    return parts.filter(Boolean).join('');
  }
  function leisureItemCard(action,options={}){
    const backlog=options.backlog===true,drag=options.drag===true?` draggable="true" data-drag-leisure="${escapeHTML(action.id)}"`:'',status=leisureItemStatus(action),meta=leisureItemMeta(action);
    const episodeButton=action.seasonOf?`<button type="button" class="leisure-episode-add" data-add-leisure-episode="${escapeHTML(action.id)}" aria-label="Registrar episódio assistido de ${escapeHTML(leisureDisplayTitle(action))}">＋ Ep</button>`:'';
    const scheduleButton=backlog&&status!=='done'?`<button type="button" class="leisure-backlog-schedule" data-schedule-leisure="${escapeHTML(action.id)}">Agendar</button>`:'';
    return `<div class="weekly-action leisure-item ${leisureStatusClass(status)}${status==='done'?' is-complete':''}${backlog?' is-backlog':''}"${drag} style="--action-color:${escapeHTML(action.color||'#d58ca6')}">${leisureStatusChip(action)}${leisureStatusMenu(action)}<button type="button" class="leisure-item-main" data-open-leisure="${escapeHTML(action.id)}"><span class="leisure-item-title">${action.icon?`${escapeHTML(action.icon)} `:''}${escapeHTML(action.title)}</span>${meta?`<span class="leisure-item-meta">${meta}</span>`:''}</button>${episodeButton}${scheduleButton}</div>`;
  }
  function leisureCard(action,options={}){return leisureItemCard(action,options);}
  function leisureSeriesGroup(series){
    const allSeasons=leisureSeasonsOf(series),seasons=getHideCompletedLeisure()?allSeasons.filter(season=>leisureItemStatus(season)!=='done'):allSeasons,done=allSeasons.filter(season=>leisureItemStatus(season)==='done').length,typeIcon=leisureTypeRecord(series.leisureType)?.icon||'📺';
    const totals=allSeasons.reduce((acc,season)=>{const progress=leisureEpisodeProgress(season);acc.watched+=progress.watched;if(progress.total)acc.total+=progress.total;return acc;},{watched:0,total:0});
    const progressLabel=[`${done} de ${allSeasons.length} temporadas`,totals.watched?`${totals.watched}${totals.total?`/${totals.total}`:''} episódios`:''].filter(Boolean).join(' · ');
    return `<div class="leisure-series-group ${leisureStatusClass(leisureItemStatus(series))}"><div class="leisure-series-head"><span class="project-icon">${escapeHTML(series.icon||typeIcon)}</span><div><button type="button" class="leisure-series-title" data-open-leisure="${escapeHTML(series.id)}"><strong>${escapeHTML(series.title)}</strong></button><span class="leisure-series-meta">${leisureTypeChip(series)}${leisureStatusChip(series)}<small>${escapeHTML(progressLabel)}</small></span></div><button type="button" class="small-edit" data-edit-leisure="${escapeHTML(series.id)}">Editar</button></div><div class="leisure-season-list">${seasons.map(season=>leisureCard(season)).join('')||'<p class="planner-empty">Nenhuma temporada visível.</p>'}</div><button type="button" class="secondary-button study-add-topic" data-add-leisure-season="${escapeHTML(series.id)}">＋ Temporada</button></div>`;
  }
  function leisureTypeGroup(typeId,items,options={}){
    if(!items.length)return '';
    const backlog=options.backlog===true,type=leisureTypeRecord(typeId),name=type?.name||(typeId?'Tipo removido':'Sem tipo'),icon=type?.icon||'♡',color=type?.color||'#f4e1e9';
    const count=backlog?items.length:items.reduce((total,item)=>total+1+leisureSeasonsOf(item).length,0);
    const body=items.map(item=>backlog?leisureItemCard(item,{backlog:true}):leisureHasSeasons(item)?leisureSeriesGroup(item):leisureCard(item)).join('');
    return `<article class="study-subject-card leisure-type-group"><div class="study-subject-head"><span class="leisure-type-mark" style="background:${escapeHTML(color)};color:${escapeHTML(plannerHeadingInk(color))}">${escapeHTML(icon)}</span><div><strong>${escapeHTML(name)}</strong><small>${count} ${count===1?'item':'itens'}${backlog?' no backlog':''}</small></div></div><div class="study-topic-list">${body}</div></article>`;
  }
  function renderLeisureFilters(){
    const search=$('#leisure-filter-search'),status=$('#leisure-filter-status'),type=$('#leisure-filter-type');
    if(search)search.value=getLeisureListFilter().search;
    if(status)status.value=getLeisureListFilter().status;
    if(type){
      const current=getLeisureListFilter().type;
      type.innerHTML='<option value="">Todos os tipos</option>'+orderedLeisureTypes().map(item=>`<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)}</option>`).join('');
      type.value=orderedLeisureTypes().some(item=>item.id===current)?current:'';
      getLeisureListFilter().type=type.value;
    }
  }
  function renderLeisureUndo(){
    const banner=$('#leisure-undo-banner');if(!banner)return;
    const info=getLastLeisureAutoComplete(),item=info?getState().actions.find(entry=>entry.id===info.itemId&&!entry.deleted):null;
    if(!info||!item||item.status!=='done'){banner.classList.add('hidden');banner.innerHTML='';return;}
    banner.classList.remove('hidden');
    banner.innerHTML=`<span>“${escapeHTML(leisureDisplayTitle(item))}” foi concluída automaticamente.</span><button type="button" class="text-button" data-undo-leisure-complete>Desfazer</button>`;
  }
  function leisureListRow(item,options={}){
    const season=options.season===true,container=leisureIsContainer(item),seasons=container?leisureSeasonsOf(item):[],progress=leisureEpisodeProgress(item);
    const episodesLabel=container?`${seasons.filter(entry=>leisureItemStatus(entry)==='done').length}/${seasons.length} temporadas`:progress.total?`${progress.watched}/${progress.total}`:progress.watched?String(progress.watched):'—';
    const schedule=container?'Série':leisureScheduleSummary(item),started=container?(seasons.map(leisureStartedDate).filter(Boolean).sort()[0]||leisureStartedDate(item)):leisureStartedDate(item),finished=container?(seasons.map(leisureFinishedDate).filter(Boolean).sort().pop()||leisureFinishedDate(item)):leisureFinishedDate(item);
    const title=season?`↳ Temporada ${escapeHTML(String(item.season||''))}`:`${item.icon?`${escapeHTML(item.icon)} `:''}${escapeHTML(item.title)}`;
    return `<tr class="leisure-list-row${season?' leisure-list-season':''}${leisureItemStatus(item)==='done'?' is-complete':''}"><td><div class="action-list-title"><button type="button" class="leisure-list-open" data-open-leisure="${escapeHTML(item.id)}"><strong>${title}</strong></button>${container?`<small>${leisureSeasonsOf(item).length} ${leisureSeasonsOf(item).length===1?'temporada':'temporadas'}</small>`:''}</div></td><td>${leisureTypeChip(item)||'—'}</td><td>${leisureStatusChip(item,{compact:true,static:true})}</td><td>${escapeHTML(schedule)}</td><td>${started?escapeHTML(fmtDate(started,{day:'2-digit',month:'2-digit',year:'numeric'})):'—'}</td><td>${finished?escapeHTML(fmtDate(finished,{day:'2-digit',month:'2-digit',year:'numeric'})):'—'}</td><td>${escapeHTML(episodesLabel)}</td><td><div class="leisure-list-actions"><button type="button" class="small-edit" data-open-leisure="${escapeHTML(item.id)}">Abrir</button><button type="button" class="small-edit" data-edit-leisure="${escapeHTML(item.id)}">Editar</button></div></td></tr>`;
  }
  function renderLeisureList(items){
    const filters=getLeisureListFilter(),active=Boolean(filters.search||filters.status||filters.type),matches=item=>leisureListMatches(item,filters);
    const mains=items.filter(item=>!item.seasonOf),sortHeader=(key,label)=>`<th scope="col"><button type="button" class="leisure-list-sort${getLeisureListSort().key===key?' is-active':''}" data-leisure-sort="${key}">${label}${getLeisureListSort().key===key?(getLeisureListSort().dir==='asc'?' ↑':' ↓'):''}</button></th>`;
    const direction=getLeisureListSort().dir==='desc'?-1:1;
    mains.sort((left,right)=>{
      const a=leisureListSortValue(left,getLeisureListSort().key),b=leisureListSortValue(right,getLeisureListSort().key);
      return (typeof a==='number'&&typeof b==='number'?a-b:String(a).localeCompare(String(b),'pt-BR',{numeric:true}))*direction;
    });
    const rows=[];
    for(const main of mains){
      const seasons=leisureSeasonsOf(main).filter(season=>items.some(entry=>entry.id===season.id)),visibleSeasons=active?seasons.filter(matches):seasons;
      if(active&&!matches(main)&&!visibleSeasons.length)continue;
      rows.push(leisureListRow(main,{container:leisureIsContainer(main)}));
      for(const season of visibleSeasons.sort((a,b)=>(Number(a.season)||0)-(Number(b.season)||0)))rows.push(leisureListRow(season,{season:true}));
    }
    const table=`<div class="action-list-scroll leisure-list-scroll"><table class="action-list-table leisure-list-table"><thead><tr>${sortHeader('title','Item')}${sortHeader('type','Tipo')}${sortHeader('status','Status')}${sortHeader('schedule','Agendamento')}${sortHeader('started','Início')}${sortHeader('finished','Conclusão')}${sortHeader('episodes','Episódios')}<th scope="col">Ações</th></tr></thead><tbody>${rows.join('')||`<tr><td colspan="8" class="action-list-empty">${active?'Nenhum item corresponde aos filtros.':'Seu lazer começa aqui. Use ＋ Novo item para adicionar filmes, séries, livros ou jogos.'}</td></tr>`}</tbody></table></div>`;
    return table;
  }
  function renderLeisureCalendar(items){
    const month=getSelectedLeisureMonth(),[year,monthNumber]=month.split('-').map(Number),first=new Date(year,monthNumber-1,1),start=new Date(year,monthNumber-1,1-(first.getDay()+6)%7),last=new Date(year,monthNumber,0),weeks=Math.ceil(((first.getDay()+6)%7+last.getDate())/7);
    const dateKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    const allItems=leisureActions(),itemById=new Map(allItems.map(item=>[item.id,item])),episodes=(getState().leisureEpisodes||[]).filter(entry=>!entry.deleted&&String(entry.date||'').startsWith(month)&&itemById.has(entry.itemId));
    const completedItems=items.filter(item=>!leisureIsContainer(item)&&leisureItemStatus(item)==='done'&&String(leisureFinishedDate(item)||'').startsWith(month));
    const heads=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'].map(label=>`<div class="action-calendar-heading">${label}</div>`).join('');
    const dayCount=new Set(episodes.map(entry=>entry.date)).size;
    const cells=Array.from({length:weeks*7},(_,index)=>{
      const day=new Date(start);day.setDate(start.getDate()+index);const key=dateKey(day);
      const dayEpisodes=episodes.filter(entry=>entry.date===key).map(entry=>{
        const item=itemById.get(entry.itemId),series=leisureSeriesOf(item),title=series?series.title:item.title,color=item.color||series?.color||'#d58ca6';
        return `<div class="action-calendar-item leisure-calendar-episode" style="--action-color:${escapeHTML(color)}"><button type="button" data-open-leisure="${escapeHTML(item.id)}"><span>${escapeHTML(item.icon||'📺')}</span><span class="occurrence-calendar-copy"><span class="occurrence-calendar-title">${escapeHTML(title)}${item.season?` · T${escapeHTML(String(item.season))}`:''}</span><small>${escapeHTML(leisureEpisodeLabel(entry))}${entry.note?` · ${escapeHTML(entry.note)}`:''}</small></span></button></div>`;
      });
      const episodeIds=new Set(episodes.filter(entry=>entry.date===key).map(entry=>entry.itemId)),dayCompleted=completedItems.filter(item=>leisureFinishedDate(item)===key&&!episodeIds.has(item.id)),completedIds=new Set(dayCompleted.map(item=>item.id));
      const completedMarkup=dayCompleted.map(item=>`<div class="action-calendar-item leisure-calendar-completed" style="--action-color:${escapeHTML(item.color||'#d58ca6')}"><button type="button" data-open-leisure="${escapeHTML(item.id)}"><span>${escapeHTML(item.icon||'♡')}</span><span class="occurrence-calendar-copy"><span class="occurrence-calendar-title">${escapeHTML(leisureDisplayTitle(item))}</span><small>${escapeHTML(leisureStatusLabel(item,leisureItemStatus(item)))}</small></span></button></div>`);
      const dayScheduled=items.filter(item=>item.schedule==='date'&&item.scheduledDate===key&&!leisureIsContainer(item)&&!episodeIds.has(item.id)&&!completedIds.has(item.id)).map(item=>`<div class="action-calendar-item leisure-calendar-scheduled${leisureItemStatus(item)==='done'?' is-complete':''}" style="--action-color:${escapeHTML(item.color||'#d58ca6')}"><button type="button" data-open-leisure="${escapeHTML(item.id)}"><span>${escapeHTML(item.icon||'♡')}</span><span class="occurrence-calendar-copy"><span class="occurrence-calendar-title">${escapeHTML(leisureDisplayTitle(item))}</span><small>${escapeHTML(leisureStatusLabel(item,leisureItemStatus(item)))}</small></span></button></div>`);
      return `<div class="action-calendar-day${day.getMonth()!==monthNumber-1?' is-outside':''}${key===isoToday()?' is-today':''}" data-leisure-calendar-date="${key}"><div class="action-calendar-day-head"><span>${day.getDate()}</span><button type="button" data-add-leisure-date="${key}" aria-label="Adicionar lazer em ${escapeHTML(fmtDate(key))}">＋</button></div><div class="action-calendar-items">${dayEpisodes.join('')}${completedMarkup.join('')}${dayScheduled.join('')}</div></div>`;
    }).join('');
    const monthScheduled=items.filter(item=>!leisureIsContainer(item)&&!item.backlog&&item.schedule==='month'&&item.scheduledMonth===month);
    const undated=monthScheduled.length?`<section class="leisure-calendar-undated"><div><h3>Sem data específica</h3><p>Itens agendados por mês ou semana.</p></div><div>${monthScheduled.map(item=>`<div class="action-calendar-item leisure-calendar-scheduled${leisureItemStatus(item)==='done'?' is-complete':''}" style="--action-color:${escapeHTML(item.color||'#d58ca6')}"><button type="button" data-open-leisure="${escapeHTML(item.id)}"><span>${escapeHTML(item.icon||'♡')}</span><span class="occurrence-calendar-copy"><span class="occurrence-calendar-title">${escapeHTML(leisureDisplayTitle(item))}</span><small>${escapeHTML([item.week?monthWeekLabel(item.week):'Mês inteiro',leisureStatusLabel(item,leisureItemStatus(item))].filter(Boolean).join(' · '))}</small></span></button></div>`).join('')}</div></section>`:'';
    const summary=[episodes.length?`${episodes.length} ${episodes.length===1?'episódio':'episódios'} em ${dayCount} ${dayCount===1?'dia':'dias'}`:'Nenhum episódio registrado neste mês.',completedItems.length?`${completedItems.length} ${completedItems.length===1?'item concluído':'itens concluídos'}`:''].filter(Boolean).join(' · ');
    return `<div class="leisure-calendar-heading"><div><h3 class="action-period-title">${escapeHTML(fmtDate(`${month}-01`,{month:'long',year:'numeric'}))}</h3><p>${escapeHTML(summary)}</p></div><div class="leisure-calendar-legend"><span class="leisure-calendar-episode">Episódio assistido</span><span class="leisure-calendar-completed">Item concluído</span><span class="leisure-calendar-scheduled">Item agendado</span></div></div><div class="action-calendar-scroll"><div class="action-calendar leisure-calendar">${heads}${cells}</div></div>${undated}`;
  }
  function renderLeisureBacklog(items=leisureActions()){
    const backlogItems=leisureBacklogItems(items),groups=leisureTypeGroups(backlogItems).map(([typeId,groupItems])=>leisureTypeGroup(typeId,groupItems,{backlog:true})).join('');
    return `<div class="leisure-backlog-intro"><div><div class="eyebrow">FORA DO CALENDÁRIO</div><h3>Seu backlog</h3><p>Filmes, livros, jogos e temporadas que você quer ver, ler ou jogar um dia. Mude o status direto no item ou use “Agendar” para levá-lo ao mês de ${escapeHTML(fmtDate(`${getSelectedLeisureMonth()}-01`,{month:'long',year:'numeric'}))}.</p></div><div class="leisure-backlog-tools"><span class="leisure-backlog-count">${backlogItems.length} ${backlogItems.length===1?'item':'itens'}</span><label class="leisure-backlog-month"><span>Mês para agendar</span><input type="month" id="leisure-backlog-month" value="${escapeHTML(getSelectedLeisureMonth())}" aria-label="Mês para agendar itens do backlog"></label></div></div>${groups||`<div class="empty-state"><h3>Seu backlog está vazio</h3><p>Use o botão “＋ Item no backlog” acima para adicionar algo.</p></div>`}`;
  }
  function leisureFocusDateInput(id,field,value){
    return `<input type="date" class="text-input leisure-focus-date" aria-label="${field==='started'?'Início':'Conclusão'}" data-leisure-focus-${field}="${escapeHTML(id)}" value="${escapeHTML(value||'')}">`;
  }
  function leisureEpisodeHistory(action){
    const episodes=leisureEpisodesFor(action.id);
    if(!episodes.length)return '<p class="planner-empty">Nenhum episódio registrado ainda.</p>';
    const days=new Map();
    for(const entry of episodes){if(!days.has(entry.date))days.set(entry.date,[]);days.get(entry.date).push(entry);}
    return `<div class="leisure-episode-days">${[...days.entries()].map(([date,entries])=>`<section class="leisure-episode-day"><h4>${escapeHTML(fmtDate(date,{weekday:'short',day:'2-digit',month:'short',year:'numeric'}))}</h4><div>${entries.map(entry=>`<div class="leisure-episode-row"><strong>${escapeHTML(leisureEpisodeLabel(entry))}</strong><span>${entry.note?escapeHTML(entry.note):'Episódio assistido'}</span><div class="leisure-episode-actions"><button type="button" class="small-edit" data-edit-leisure-episode="${escapeHTML(entry.id)}">Editar</button><button type="button" class="text-button" data-delete-leisure-episode="${escapeHTML(entry.id)}">Excluir</button></div></div>`).join('')}</div></section>`).join('')}</div>`;
  }
  function renderLeisureTypeSettings(){
    const list=$('#leisure-type-list');if(!list)return;
    const types=orderedLeisureTypes();
    list.innerHTML=types.length?types.map((type,index)=>{
      const count=leisureTypeUsageCount(type.id),color=type.color||'#f4e1e9';
      return `<article class="area-card leisure-type-row"><span class="leisure-type-mark" style="background:${escapeHTML(color)};color:${escapeHTML(plannerHeadingInk(color))}">${escapeHTML(type.icon||'✦')}</span><strong>${escapeHTML(type.name)}</strong><small class="area-view-tag">${escapeHTML(LEISURE_KIND_LABELS[type.kind]||'Fazer')} · ${count} ${count===1?'item':'itens'}${type.usesSeasons?' · temporadas':''}</small><div class="area-card-actions"><button type="button" data-move-leisure-type="up" data-leisure-type-id="${escapeHTML(type.id)}" aria-label="Mover ${escapeHTML(type.name)} para cima" ${index===0?'disabled':''}>↑</button><button type="button" data-move-leisure-type="down" data-leisure-type-id="${escapeHTML(type.id)}" aria-label="Mover ${escapeHTML(type.name)} para baixo" ${index===types.length-1?'disabled':''}>↓</button><button type="button" class="small-edit" data-edit-leisure-type="${escapeHTML(type.id)}">Editar</button></div></article>`;
    }).join(''):'<p class="planner-empty">Nenhum tipo cadastrado. Crie o primeiro para classificar seus itens.</p>';
  }

    return {
      leisureStatusChip,
      leisureStatusMenu,
      leisureTypeChip,
      leisureItemMeta,
      leisureItemCard,
      leisureCard,
      leisureSeriesGroup,
      leisureTypeGroup,
      renderLeisureFilters,
      renderLeisureUndo,
      leisureListRow,
      renderLeisureList,
      renderLeisureCalendar,
      renderLeisureBacklog,
      leisureFocusDateInput,
      leisureEpisodeHistory,
      renderLeisureTypeSettings,
    };
  }

  return { createLeisureRender };
});
