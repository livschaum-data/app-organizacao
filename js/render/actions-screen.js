/*
 * Tela principal de ações.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraActionsScreen = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createActionsScreen(deps) {
    const {
      getState, getSelectedActionMonth, getActionView, getHideCompletedActions,
      $, $$, fmtDate, escapeHTML, isoToday, releaseTopScrolls, setupTopScroll,
      actionCard, renderActionMonthly, renderActionWeekly, renderActionBacklog,
      renderActionList, actionParentHint, actionAreaName, monthWeekNumber, renderActionAreas,
    } = deps;

  function renderActions(){
    releaseTopScrolls($('#actions-content'));
    const originalActions=getState().actions;
    getState().actions=originalActions.filter(action=>!action.study&&!action.leisure);
    $('#action-month').value=getSelectedActionMonth();
    $('#action-current-month').classList.toggle('hidden',getSelectedActionMonth()===isoToday().slice(0,7));
    const isBacklogView=getActionView()==='backlog';
    $('.action-month-navigator').classList.toggle('hidden',getActionView()==='list'||getActionView()==='week'||isBacklogView);
    $('.action-week-navigator').classList.toggle('hidden',getActionView()!=='week');
    $('#action-list-filters').classList.toggle('hidden',getActionView()!=='list');
    const completedToggle=$('#action-toggle-completed'),supportsCompletedToggle=getActionView()!=='list';
    completedToggle.classList.toggle('hidden',!supportsCompletedToggle);
    completedToggle.setAttribute('aria-pressed',String(getHideCompletedActions()));
    $('#action-toggle-completed-label').textContent=getHideCompletedActions()?'Mostrar concluídas':'Ocultar concluídas';
    $$('.action-tab').forEach(button=>{const active=button.dataset.actionView===getActionView();button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});
    const actions=getState().actions.filter(action=>!action.deleted).sort((a,b)=>(a.scheduledDate||`${a.scheduledMonth||'9999-12'}-01`).localeCompare(b.scheduledDate||`${b.scheduledMonth||'9999-12'}-01`)||a.title.localeCompare(b.title,'pt-BR'));
    const viewActions=supportsCompletedToggle&&getHideCompletedActions()?actions.filter(action=>!action.completed):actions;
    const calendarViewActions=viewActions.filter(action=>!action.backlog);
    const monthOf=action=>action.schedule==='date'?action.scheduledDate?.slice(0,7):action.scheduledMonth;
    const [year,month]=getSelectedActionMonth().split('-').map(Number);
    if(getActionView()==='annual'){
      const columns=Array.from({length:12},(_,i)=>{
        const key=`${year}-${String(i+1).padStart(2,'0')}`,entries=calendarViewActions.filter(action=>monthOf(action)===key);
        const name=fmtDate(`${key}-01`,{month:'short'});
        return `<section class="action-month-column${key===getSelectedActionMonth()?' is-selected':''}" data-action-month="${key}"><header><button type="button" class="annual-month-link" data-open-action-month="${key}"><span class="annual-month-label annual-month-${i+1}">${escapeHTML(name)}</span></button><b>${entries.length}</b></header><div class="action-card-list">${entries.map(actionCard).join('')}<button type="button" class="action-add-inline" data-add-action-month="${key}">＋ Adicionar ação</button></div></section>`;
      });
      $('#actions-content').innerHTML=`<h3 class="action-period-title">${year}</h3><div class="action-month-board" role="region" aria-label="Ações por mês" tabindex="0">${columns.join('')}</div>`;
      const board=$('.action-month-board'),selected=$('.action-month-column.is-selected',board);
      if(selected)board.scrollLeft=Math.max(0,selected.offsetLeft-board.offsetLeft-12);
      setupTopScroll(board);
    }else if(getActionView()==='monthly'){
      renderActionMonthly(calendarViewActions);
    }else if(getActionView()==='week'){
      renderActionWeekly(calendarViewActions);
    }else if(getActionView()==='date'){
      const first=new Date(year,month-1,1),start=new Date(year,month-1,1-(first.getDay()+6)%7),last=new Date(year,month,0),weeks=Math.ceil(((first.getDay()+6)%7+last.getDate())/7);
      const dateKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
      const heads=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'].map(label=>`<div class="action-calendar-heading">${label}</div>`).join('');
      const cells=Array.from({length:weeks*7},(_,index)=>{
        const day=new Date(start);day.setDate(start.getDate()+index);const key=dateKey(day),entries=calendarViewActions.filter(action=>action.schedule==='date'&&action.scheduledDate===key);
        return `<div class="action-calendar-day${day.getMonth()!==month-1?' is-outside':''}${key===isoToday()?' is-today':''}" data-action-calendar-date="${key}"><div class="action-calendar-day-head"><span>${day.getDate()}</span><button type="button" data-add-action-date="${key}" aria-label="Adicionar ação em ${escapeHTML(fmtDate(key))}">＋</button></div><div class="action-calendar-items">${entries.map(action=>`<div class="action-calendar-item${action.completed?' is-complete':''}${action.parentId?' is-subaction':''}" style="--action-color:${escapeHTML(action.color||'#bbdcd8')}" draggable="true" data-drag-action-calendar="${escapeHTML(action.id)}"><button type="button" data-toggle-action="${escapeHTML(action.id)}" aria-label="${action.completed?'Reabrir':'Concluir'} ${escapeHTML(action.title)}" aria-pressed="${action.completed?'true':'false'}">${action.completed?'✓':'○'}</button><button type="button" data-open-action="${escapeHTML(action.id)}">${action.icon?`<span>${escapeHTML(action.icon)}</span>`:''}${escapeHTML(action.title)}${actionParentHint(action)}<small>${escapeHTML([actionAreaName(action),`Semana ${monthWeekNumber(key)}`].filter(Boolean).join(' · '))}</small></button></div>`).join('')}</div></div>`;
      }).join('');
      $('#actions-content').innerHTML=`<h3 class="action-period-title">${escapeHTML(fmtDate(`${getSelectedActionMonth()}-01`,{month:'long',year:'numeric'}))}</h3><div class="action-calendar-scroll"><div class="action-calendar">${heads}${cells}</div></div>`;
    }else if(getActionView()==='backlog'){
      $('#actions-content').innerHTML=renderActionBacklog(viewActions);
    }else{
      renderActionList(actions);
    }
    getState().actions=originalActions;
    renderActionAreas();
  }

    return {
      renderActions,
    };
  }

  return { createActionsScreen };
});
