/*
 * Telas de lazer: visão principal e foco do item.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraLeisureScreen = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createLeisureScreen(deps) {
    const {
      getState, getSelectedLeisureMonth, getSelectedLeisureWeekDate, getLeisureView,
      getHideCompletedLeisure, getActiveLeisureId, getLastLeisureAutoComplete,
      $, $$, isoToday, weekDates, fmtDate, escapeHTML, actionFocusStamp, actionHistoryEntries,
      renderCatalogSchedule, LEISURE_STATUSES, leisureActions, leisureTypeRecord,
      leisureStatusLabel, leisureStatusClass, leisureItemStatus, leisureSeasonsOf,
      leisureSeriesOf, leisureIsContainer, leisureFinishedDate, leisureStartedDate,
      leisureEpisodeProgress, leisureScheduleSummary, leisureDisplayTitle, leisureInCalendar,
      leisureFocusDateInput, leisureEpisodeHistory, leisureStatusChip, renderLeisureFilters,
      renderLeisureUndo, renderLeisureList, renderLeisureCalendar, renderLeisureBacklog,
    } = deps;

  function renderLeisure(){
    const items=leisureActions();
    $$('.leisure-tab').forEach(button=>{const active=button.dataset.leisureView===getLeisureView();button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});
    const isList=getLeisureView()==='list',isBacklog=getLeisureView()==='backlog',isCalendar=getLeisureView()==='calendar';
    const addItemButton=$('#add-leisure-item');if(addItemButton)addItemButton.textContent=isBacklog?'＋ Item no backlog':'＋ Novo item';
    const completedToggle=$('#leisure-toggle-completed');
    completedToggle.classList.remove('hidden');completedToggle.setAttribute('aria-pressed',String(getHideCompletedLeisure()));
    $('#leisure-toggle-completed-label').textContent=getHideCompletedLeisure()?'Mostrar concluídas':'Ocultar concluídas';
    const viewItems=getHideCompletedLeisure()?items.filter(item=>leisureItemStatus(item)!=='done'):items;
    $('.leisure-month-navigator').classList.toggle('hidden',isList||isBacklog||getLeisureView()==='week');$('.leisure-week-navigator').classList.toggle('hidden',getLeisureView()!=='week');$('#leisure-month').value=getSelectedLeisureMonth();$('#leisure-week-date').value=getSelectedLeisureWeekDate();$('#leisure-current-month').classList.toggle('hidden',getSelectedLeisureMonth()===isoToday().slice(0,7));$('#leisure-week-today').classList.toggle('hidden',weekDates(getSelectedLeisureWeekDate()).includes(isoToday()));
    $('#leisure-list-filters').classList.toggle('hidden',!isList);if(isList)renderLeisureFilters();
    renderLeisureUndo();
    if(isBacklog){$('#leisure-content').innerHTML=renderLeisureBacklog(viewItems);return;}
    if(isCalendar){$('#leisure-content').innerHTML=renderLeisureCalendar(viewItems);return;}
    if(!isList){renderCatalogSchedule(viewItems.filter(leisureInCalendar),'#leisure-content','Lazer','data-edit-leisure',{annualNavigation:true,unscheduledColumn:true});return;}
    $('#leisure-content').innerHTML=renderLeisureList(viewItems);
  }
  function renderLeisureFocus(){
    if(!getActiveLeisureId())return;
    const action=getState().actions.find(entry=>entry.id===getActiveLeisureId()&&!entry.deleted&&entry.leisure);
    if(!action){$('#leisure-focus-dialog').close();return;}
    const parent=leisureSeriesOf(action),type=leisureTypeRecord(action.leisureType),container=leisureIsContainer(action),seasons=container?leisureSeasonsOf(action):[],status=leisureItemStatus(action),progress=leisureEpisodeProgress(action);
    $('#leisure-focus-dialog').style.setProperty('--routine-color',action.color||'#d58ca6');
    const contextLabel=container?'SÉRIE':parent?'TEMPORADA':'LAZER',typeLabel=(type?.name||'SEM TIPO').toUpperCase();
    $('#leisure-focus-eyebrow').textContent=`${contextLabel}${typeLabel!==contextLabel?` · ${typeLabel}`:''} · ${leisureStatusLabel(action,status).toUpperCase()}`;
    $('#leisure-focus-icon').textContent=action.icon||type?.icon||'♡';
    $('#leisure-focus-name').textContent=container?action.title:leisureDisplayTitle(action);
    const count=[leisureScheduleSummary(action),parent?`série ${parent.title}`:'',container?`${seasons.length} temporadas`:progress.total?`${progress.watched} de ${progress.total} episódios`:progress.watched?`${progress.watched} episódios`:''].filter(Boolean).join(' · ');
    $('#leisure-focus-count').textContent=count;
    const percent=container?(seasons.length?Math.round(seasons.filter(season=>leisureItemStatus(season)==='done').length/seasons.length*100):0):progress.percent;
    $('#leisure-focus-progress-wrap').classList.toggle('hidden',container?!seasons.length:!progress.total);
    $('#leisure-focus-progress-bar').style.width=`${percent}%`;
    $('#leisure-focus-description-section').classList.toggle('hidden',!action.description);
    $('#leisure-focus-description').textContent=action.description||'';
    $('#leisure-focus-status-section').classList.toggle('hidden',container);
    $('#leisure-focus-status-options').innerHTML=container?'':LEISURE_STATUSES.map(value=>`<button type="button" class="leisure-status-option ${leisureStatusClass(value)}${value===status?' is-active':''}" data-leisure-focus-status="${value}">${escapeHTML(leisureStatusLabel(action,value))}</button>`).join('');
    const containerStarted=container?(seasons.map(leisureStartedDate).filter(Boolean).sort()[0]||''):'',containerFinished=container?(seasons.map(leisureFinishedDate).filter(Boolean).sort().pop()||''):'';
    const rows=[
      ['Tipo',type?`${type.icon?`${escapeHTML(type.icon)} `:''}${escapeHTML(type.name)}`:'—'],
      ['Status',leisureStatusChip(action,{compact:true,static:true})],
      ['Agendamento',escapeHTML(leisureScheduleSummary(action))],
      ['Início',container?escapeHTML(containerStarted?fmtDate(containerStarted,{day:'2-digit',month:'2-digit',year:'numeric'}):'—'):leisureFocusDateInput(action.id,'started',leisureStartedDate(action))],
      ['Conclusão',container?escapeHTML(containerFinished?fmtDate(containerFinished,{day:'2-digit',month:'2-digit',year:'numeric'}):'—'):leisureFocusDateInput(action.id,'finished',leisureFinishedDate(action))],
      ['Série',parent?`<button type="button" class="action-parent-link" data-leisure-focus-open="${escapeHTML(parent.id)}">${escapeHTML(parent.title)}</button>`:'—'],
      ['Temporada',parent?`Temporada ${escapeHTML(String(action.season||''))}`:'—'],
      ['Episódios',container?`${seasons.filter(season=>leisureItemStatus(season)==='done').length}/${seasons.length} temporadas`:progress.total?`${progress.watched}/${progress.total}`:progress.watched?String(progress.watched):'—'],
      ['Criado em',escapeHTML(actionFocusStamp(action.createdAt))]
    ];
    $('#leisure-focus-details').innerHTML=rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
    const showEpisodes=Boolean(action.seasonOf);
    $('#leisure-focus-episodes-section').classList.toggle('hidden',!showEpisodes);
    if(showEpisodes){$('#leisure-focus-add-episode').textContent=`＋ Episódio${progress.total?` (${progress.watched}/${progress.total})`:''}`;$('#leisure-focus-episodes').innerHTML=leisureEpisodeHistory(action);}
    $('#leisure-focus-seasons-section').classList.toggle('hidden',!container);
    if(container){
      $('#leisure-focus-seasons').innerHTML=seasons.length?seasons.map(season=>{const p=leisureEpisodeProgress(season);return `<button type="button" class="leisure-focus-season" data-leisure-focus-open="${escapeHTML(season.id)}"><span class="leisure-focus-season-title">Temporada ${escapeHTML(String(season.season||''))}</span>${leisureStatusChip(season,{compact:true,static:true})}<small>${p.total?`${p.watched}/${p.total} episódios`:`${p.watched} episódios`}${leisureFinishedDate(season)?` · ${escapeHTML(fmtDate(leisureFinishedDate(season),{day:'2-digit',month:'2-digit'}))}`:''}</small></button>`;}).join(''):'<p class="planner-empty">Nenhuma temporada cadastrada.</p>';
    }
    $('#leisure-focus-notes-section').classList.toggle('hidden',!action.notes);
    $('#leisure-focus-notes').textContent=action.notes||'';
    const history=actionHistoryEntries(action);
    $('#leisure-focus-history-section').classList.toggle('hidden',!history.length);
    $('#leisure-focus-history').innerHTML=history.map(entry=>`<li><time datetime="${escapeHTML(entry.at)}">${escapeHTML(actionFocusStamp(entry.at))}</time><span>${escapeHTML(entry.label)}</span></li>`).join('');
    const scheduleButton=$('#leisure-focus-schedule');scheduleButton.classList.toggle('hidden',!action.backlog||container||status==='done');scheduleButton.textContent=`Agendar em ${fmtDate(`${getSelectedLeisureMonth()}-01`,{month:'long'})}`;
    $('#leisure-focus-undo-complete').classList.toggle('hidden',!(getLastLeisureAutoComplete()?.itemId===action.id&&action.status==='done'));
    $('#leisure-focus-edit').textContent=container?'Editar série':parent?'Editar temporada':'Editar item';
  }

    return {
      renderLeisure,
      renderLeisureFocus,
    };
  }

  return { createLeisureScreen };
});
