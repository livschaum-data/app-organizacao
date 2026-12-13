/*
 * Componentes e telas de ações: cartões, semana, mês, lista, backlog e foco.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraActionsRender = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createActionsRender(deps) {
    const {
      getState, getSelectedActionWeekDate, getSelectedActionMonth, getActionListSort,
      getActiveActionId, $, $$, fmtDate, escapeHTML, safeDate, isoToday, multiSelectValues,
      setMultiSelectValues, weekDates, monthlyWeeksFor, monthlyWeekHeader, weeklyHeaders,
      monthWeekLabel, monthWeekMatches, plannerHeadingInk,
      actionParent, actionChildren, actionDueDate, actionWeek, actionMonth, actionStatus,
      actionAreaName, actionIsBacklog, actionDisplayTitle, actionScheduleDetail,
      actionScheduleLabel, actionIsScheduled, orderedActionAreas, actionHistoryEntries,
    } = deps;

  function actionParentHint(action){const parent=actionParent(action);return parent?`<small class="action-parent-hint">↳ ${escapeHTML(parent.title)}</small>`:'';}
  function actionCard(action){
    const schedule=actionScheduleLabel(action),children=actionChildren(action),parent=actionParent(action);
    const childList=children.map(child=>`<div class="action-card-child${child.completed?' is-complete':''}"><button type="button" data-toggle-action="${escapeHTML(child.id)}" aria-label="${child.completed?'Reabrir':'Concluir'} ${escapeHTML(child.title)}">${child.completed?'✓':'○'}</button><button type="button" data-open-action="${escapeHTML(child.id)}"><strong>${child.icon?`${escapeHTML(child.icon)} `:''}${escapeHTML(child.title)}</strong><small>${escapeHTML(actionScheduleDetail(child)||'Sem período')}</small></button></div>`).join('');
    return `<div class="action-card${action.completed?' is-complete':''}${parent?' is-subaction':''}" style="--action-color:${escapeHTML(action.color||'#bbdcd8')}" draggable="true" data-drag-action="${escapeHTML(action.id)}"><button type="button" class="action-card-main" data-open-action="${escapeHTML(action.id)}" title="Abrir detalhes ou arrastar para outro mês"><span class="action-card-title">${action.icon?`<span class="action-card-mark">${escapeHTML(action.icon)}</span>`:''}<strong>${escapeHTML(action.title)}</strong></span>${parent?`<small class="action-parent-hint">↳ ${escapeHTML(parent.title)}</small>`:''}${schedule?`<small>${escapeHTML(schedule)}</small>`:''}</button>${children.length?`<details class="action-card-children"><summary>${children.length} ${children.length===1?'subação':'subações'}</summary><div>${childList}<button type="button" class="action-card-add-child" data-add-subaction="${escapeHTML(action.id)}">＋ Nova subação</button></div></details>`:''}</div>`;
  }
  function renderActionWeekly(actions){
    const dates=weekDates(getSelectedActionWeekDate());
    $('#action-week-date').value=getSelectedActionWeekDate();
    $('#action-week-today').classList.toggle('hidden',dates.includes(isoToday()));
    const months=new Set(dates.map(date=>date.slice(0,7))),datedActions=actions.filter(action=>action.schedule==='date'&&dates.includes(action.scheduledDate)),undatedActions=actions.filter(action=>action.schedule==='month'&&months.has(action.scheduledMonth)&&(!Number(action.week)||dates.some(date=>monthWeekMatches(action.week,date))));
    const cells=dates.map(date=>{
      const entries=datedActions.filter(action=>actionIsScheduled(action,date));
      return `<td data-action-week-date="${date}"><div class="weekly-action-dropzone">${entries.map(action=>`<div class="weekly-action${action.completed?' is-complete':''}${action.parentId?' is-subaction':''}" style="--action-color:${escapeHTML(action.color||'#bbdcd8')}" draggable="true" data-drag-action-week="${escapeHTML(action.id)}"><button type="button" data-toggle-action="${escapeHTML(action.id)}" aria-label="${action.completed?'Reabrir':'Concluir'} ${escapeHTML(action.title)}">${action.completed?'✓':'○'}</button><button type="button" data-open-action="${escapeHTML(action.id)}">${action.icon?`${escapeHTML(action.icon)} `:''}${escapeHTML(action.title)}${actionParentHint(action)}</button></div>`).join('')}</div></td>`;
    }).join('');
    const undatedCards=undatedActions.map(action=>`<div class="weekly-action${action.completed?' is-complete':''}${action.parentId?' is-subaction':''}" style="--action-color:${escapeHTML(action.color||'#bbdcd8')}" draggable="true" data-drag-action-week="${escapeHTML(action.id)}"><button type="button" data-toggle-action="${escapeHTML(action.id)}" aria-label="${action.completed?'Reabrir':'Concluir'} ${escapeHTML(action.title)}">${action.completed?'✓':'○'}</button><button type="button" data-open-action="${escapeHTML(action.id)}">${action.icon?`${escapeHTML(action.icon)} `:''}${escapeHTML(action.title)}${actionParentHint(action)}<small>${action.week?monthWeekLabel(action.week):'Mês inteiro'}</small></button></div>`).join('');
    $('#actions-content').innerHTML=`<h3 class="action-period-title">${escapeHTML(fmtDate(dates[0],{day:'numeric',month:'short'}))} a ${escapeHTML(fmtDate(dates[6],{day:'numeric',month:'short',year:'numeric'}))}</h3><div class="weekly-scroll"><table class="weekly-table action-week-table action-weekly-table"><thead><tr><th scope="col" class="weekly-corner">Ações</th>${weeklyHeaders(dates,'actions')}<th scope="col" class="monthly-week monthly-week-undated"><span class="monthly-week-pill">não agendadas</span><small>mês ou semana</small></th></tr></thead><tbody><tr style="--area-color:#f3e6d7"><th scope="row"><span class="weekly-area-icon" aria-hidden="true">✦</span><span>Com data</span></th>${cells}<td class="monthly-undated-cell">${undatedCards||'<span class="planner-empty">Nenhuma ação nesta categoria.</span>'}</td></tr></tbody></table></div>`;
  }
  function renderActionMonthly(actions){
    const [year,month]=getSelectedActionMonth().split('-').map(Number),weeks=monthlyWeeksFor(getSelectedActionMonth());
    const headers=weeks.map(week=>monthlyWeekHeader(getSelectedActionMonth(),week)).join('');
    const inMonth=action=>action.schedule==='date'?action.scheduledDate?.slice(0,7)===getSelectedActionMonth():action.scheduledMonth===getSelectedActionMonth();
    const datedActions=actions.filter(action=>inMonth(action)&&(action.schedule==='date'||(action.schedule==='month'&&Number(action.week)>0))),undatedActions=actions.filter(action=>inMonth(action)&&action.schedule==='month'&&!Number(action.week));
    const cells=weeks.map(week=>{const weekActions=datedActions.filter(action=>actionWeek(action)===week);return `<td data-action-month-week="${week}">${weekActions.map(action=>`<div class="weekly-action${action.completed?' is-complete':''}${action.parentId?' is-subaction':''}" style="--action-color:${escapeHTML(action.color||'#bbdcd8')}" draggable="true" data-drag-action-monthly="${escapeHTML(action.id)}"><button type="button" data-toggle-action="${escapeHTML(action.id)}" aria-label="${action.completed?'Reabrir':'Concluir'} ${escapeHTML(action.title)}">${action.completed?'✓':'○'}</button><button type="button" data-open-action="${escapeHTML(action.id)}">${action.icon?`${escapeHTML(action.icon)} `:''}${escapeHTML(action.title)}${actionParentHint(action)}</button></div>`).join('')}</td>`;}).join('');
    const undatedCards=undatedActions.map(action=>`<div class="weekly-action${action.completed?' is-complete':''}${action.parentId?' is-subaction':''}" style="--action-color:${escapeHTML(action.color||'#bbdcd8')}" draggable="true" data-drag-action-monthly="${escapeHTML(action.id)}"><button type="button" data-toggle-action="${escapeHTML(action.id)}" aria-label="${action.completed?'Reabrir':'Concluir'} ${escapeHTML(action.title)}">${action.completed?'✓':'○'}</button><button type="button" data-open-action="${escapeHTML(action.id)}">${action.icon?`${escapeHTML(action.icon)} `:''}${escapeHTML(action.title)}${actionParentHint(action)}<small>${action.week?monthWeekLabel(action.week):'Mês inteiro'}</small></button></div>`).join('');
    $('#actions-content').innerHTML=`<h3 class="action-period-title">${escapeHTML(fmtDate(`${getSelectedActionMonth()}-01`,{month:'long',year:'numeric'}))}</h3><div class="weekly-scroll"><table class="weekly-table monthly-table action-monthly-table"><thead><tr><th scope="col" class="weekly-corner">Ações</th>${headers}<th scope="col" class="monthly-week monthly-week-undated"><span class="monthly-week-pill">sem data</span><small>mês inteiro</small></th></tr></thead><tbody>${datedActions.length||undatedActions.length?`<tr style="--area-color:#f3e6d7"><th scope="row"><span class="weekly-area-icon" aria-hidden="true">✦</span><span>Com data</span></th>${cells}<td class="monthly-undated-cell">${undatedCards||'<span class="planner-empty">Nenhuma ação</span>'}</td></tr>`:'<tr><td colspan="${weeks.length+2}" class="monthly-empty">Nenhuma ação neste mês.</td></tr>'}</tbody></table></div>`;
  }
  function renderActionList(actions){
    const areaBox=$('#action-filter-area'),areaMenu=$('.multi-select-menu',areaBox),areas=orderedActionAreas(),areaSignature=areas.map(area=>`${area.id}:${area.name}`).join('|');
    if(areaMenu.dataset.signature!==areaSignature){
      const selected=new Set(multiSelectValues(areaBox));
      areaMenu.innerHTML=areas.map(area=>`<label class="multi-select-option"><input type="checkbox" value="${escapeHTML(area.id)}" ${selected.has(area.id)?'checked':''}><span>${escapeHTML(area.name)}</span></label>`).join('')+'<button type="button" class="multi-select-clear">Limpar seleção</button>';
      areaMenu.dataset.signature=areaSignature;
      setMultiSelectValues(areaBox,[...selected]);
    }
    const get=id=>$(id).value;
    const search=get('#action-filter-search').trim().toLocaleLowerCase('pt-BR'),statuses=multiSelectValues('#action-filter-status'),selectedAreas=multiSelectValues(areaBox),schedules=multiSelectValues('#action-filter-schedule'),month=get('#action-filter-month'),weeks=multiSelectValues('#action-filter-week');
    const dueFrom=get('#action-filter-due-from'),dueTo=get('#action-filter-due-to');
    const within=(date,from,to)=>(!from||date&&date>=from)&&(!to||date&&date<=to);
    const filtered=actions.filter(action=>{
      const due=actionDueDate(action),actionWeekValue=actionWeek(action);
      const statusMatches=!statuses.length||statuses.some(status=>(status==='open'&&!action.completed)||(status==='completed'&&action.completed)||(status==='overdue'&&actionStatus(action)==='Vencida'));
      return (!search||[action.title,action.description,action.notes,actionAreaName(action),actionParent(action)?.title].some(value=>String(value||'').toLocaleLowerCase('pt-BR').includes(search)))
        &&statusMatches
        &&(!selectedAreas.length||selectedAreas.includes(action.areaId))
        &&(!schedules.length||schedules.includes(action.backlog?'backlog':action.schedule))
        &&(!month||actionMonth(action)===month)
        &&(!weeks.length||(action.schedule==='date'&&action.scheduledDate?weeks.some(week=>monthWeekMatches(Number(week),action.scheduledDate)):actionWeekValue!==null&&weeks.includes(String(actionWeekValue))))
        &&within(due,dueFrom,dueTo);
    });
    const multiplier=getActionListSort().dir==='desc'?-1:1,missing=value=>value===''||value===null||value===undefined;
    const sortValue=action=>({title:action.title,parent:actionParent(action)?.title||'',area:actionAreaName(action),month:actionMonth(action),week:actionWeek(action)||'',due:actionDueDate(action),created:(action.createdAt||'').slice(0,10),completed:(action.completedAt||'').slice(0,10),status:{'Vencida':0,'Em aberto':1,'Algum dia':1,'Concluída':2}[actionStatus(action)]??3})[getActionListSort().key]??'';
    filtered.sort((a,b)=>{const left=sortValue(a),right=sortValue(b);if(missing(left)!==missing(right))return missing(left)?1:-1;const result=typeof left==='number'&&typeof right==='number'?left-right:String(left).localeCompare(String(right),'pt-BR',{numeric:true});return result*multiplier||a.title.localeCompare(b.title,'pt-BR');});
    const columns=[['title','Ação'],['parent','Ação mãe'],['area','Área'],['month','Mês'],['week','Semana'],['due','Vencimento'],['created','Criação'],['completed','Conclusão'],['status','Estado']],headers=columns.map(([key,label])=>{const active=getActionListSort().key===key,mark=active?(getActionListSort().dir==='asc'?'↑':'↓'):'↕';return `<th scope="col" aria-sort="${active?(getActionListSort().dir==='asc'?'ascending':'descending'):'none'}"><button type="button" class="record-sort-button${active?' is-sorted':''}" data-sort-action="${key}">${label}<span class="record-sort-mark" aria-hidden="true">${mark}</span></button></th>`;}).join('');
    const dateLabel=value=>value?escapeHTML(fmtDate(value.slice(0,10),{day:'2-digit',month:'2-digit',year:'numeric'})):'—';
    const rows=filtered.map(action=>{const due=actionDueDate(action),stateLabel=actionStatus(action),parent=actionParent(action),statusClass=stateLabel==='Concluída'?'done':stateLabel==='Vencida'?'late':stateLabel==='Algum dia'?'backlog':'open';return `<tr class="${action.completed?'is-complete':''}${parent?' is-subaction':''}"><td><div class="action-list-title"><button type="button" class="action-complete-toggle" data-toggle-action="${escapeHTML(action.id)}" aria-label="${action.completed?'Reabrir':'Concluir'} ${escapeHTML(action.title)}" aria-pressed="${action.completed?'true':'false'}">${action.completed?'✓':''}</button><span>${parent?'<span class="action-tree-mark">↳</span> ':''}${action.icon?`${escapeHTML(action.icon)} `:''}<button type="button" class="action-list-open" data-open-action="${escapeHTML(action.id)}"><strong>${escapeHTML(action.title)}</strong></button></span></div></td><td>${parent?`<button type="button" class="action-parent-link" data-open-action="${escapeHTML(parent.id)}">${escapeHTML(parent.title)}</button>`:'—'}</td><td>${escapeHTML(actionAreaName(action)||'—')}</td><td>${actionMonth(action)?escapeHTML(fmtDate(`${actionMonth(action)}-01`,{month:'short',year:'numeric'})):'—'}</td><td>${actionWeek(action)?monthWeekLabel(actionWeek(action)):'—'}</td><td>${dateLabel(due)}</td><td>${dateLabel(action.createdAt||'')}</td><td>${dateLabel(action.completedAt||'')}</td><td><span class="action-status is-${statusClass}">${stateLabel}</span></td><td><button type="button" class="small-edit" data-edit-action="${escapeHTML(action.id)}">Editar</button></td></tr>`;}).join('');
    $('#actions-content').innerHTML=`<p class="action-list-count">${filtered.length} ${filtered.length===1?'ação encontrada':'ações encontradas'}</p><div class="action-list-scroll action-list-list-scroll"><table class="action-list-table action-list-sortable-table"><thead><tr>${headers}<th scope="col" aria-label="Ações"></th></tr></thead><tbody>${rows||'<tr><td colspan="10" class="action-list-empty">Nenhuma ação corresponde aos filtros.</td></tr>'}</tbody></table></div>`;
  }
  function renderActionBacklog(actions){
    const items=actions.filter(action=>!action.deleted&&actionIsBacklog(action)).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    const areaOrder=new Map(orderedActionAreas().map((area,index)=>[area.id,index])),groups=new Map();
    for(const action of items){const key=action.areaId||'';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(action);}
    const sorted=[...groups.entries()].sort(([a],[b])=>{if(!a)return 1;if(!b)return -1;return (areaOrder.get(a)??999)-(areaOrder.get(b)??999)||a.localeCompare(b);});
    const groupHtml=sorted.map(([areaId,entries])=>{
      const area=getState().actionAreas.find(item=>item.id===areaId&&!item.deleted),name=area?.name||'Sem área',color=area?.color||'#dcebe7';
      return `<section class="action-backlog-group" style="--area-color:${escapeHTML(color)}"><header><span class="area-swatch" style="background:${escapeHTML(color)}"></span><h3>${escapeHTML(name)}</h3><b>${entries.length}</b></header><div class="action-backlog-list">${entries.map(action=>`<article class="action-backlog-card${action.completed?' is-complete':''}" style="--action-color:${escapeHTML(action.color||'#bbdcd8')}"><button type="button" class="action-backlog-check" data-toggle-action="${escapeHTML(action.id)}" aria-label="${action.completed?'Reabrir':'Concluir'} ${escapeHTML(action.title)}" aria-pressed="${action.completed?'true':'false'}">${action.completed?'✓':'○'}</button><button type="button" class="action-backlog-main" data-open-action="${escapeHTML(action.id)}"><span class="action-backlog-title">${action.icon?`${escapeHTML(action.icon)} `:''}<strong>${escapeHTML(actionDisplayTitle(action))}</strong></span><small>${escapeHTML(action.description||'Sem descrição')}</small></button><button type="button" class="action-backlog-schedule" data-schedule-action="${escapeHTML(action.id)}">Agendar</button></article>`).join('')}</div></section>`;
    }).join('');
    const monthLabel=fmtDate(`${getSelectedActionMonth()}-01`,{month:'long',year:'numeric'});
    return `<div class="action-backlog-intro"><div><div class="eyebrow">FORA DO CALENDÁRIO</div><h3>Algum dia</h3><p>Planos que ainda não têm data. Escolha “Agendar” para levar uma ação ao mês de ${escapeHTML(monthLabel)}.</p></div><div class="action-backlog-tools"><span class="action-backlog-count">${items.length} ${items.length===1?'ação':'ações'}</span><label class="action-backlog-month"><span>Mês para agendar</span><input type="month" id="action-backlog-month" value="${escapeHTML(getSelectedActionMonth())}" aria-label="Mês para agendar ações do Algum dia"></label></div></div>${groupHtml||'<div class="empty-state"><span>✦</span><h3>Nada guardado para algum dia</h3><p>Use “＋ Nova ação” e marque “Guardar em Algum dia” para tirar um plano do calendário sem perdê-lo.</p></div>'}`;
  }
  function actionFocusStamp(value){
    if(!value)return '—';
    const text=String(value),hasTime=/T\d{2}:\d{2}/.test(text),parsed=hasTime?new Date(text):safeDate(text);
    if(Number.isNaN(parsed.getTime()))return '—';
    return fmtDate(parsed,{day:'2-digit',month:'2-digit',year:'numeric',...(hasTime?{hour:'2-digit',minute:'2-digit'}:{})});
  }
  function actionFocusStatusClass(status){return status==='Concluída'?'done':status==='Vencida'?'late':status==='Algum dia'?'backlog':'open';}
  function renderActionFocus(){
    if(!getActiveActionId())return;
    const action=getState().actions.find(entry=>entry.id===getActiveActionId()&&!entry.deleted);
    if(!action){$('#action-focus-dialog').close();return;}
    const parent=actionParent(action),area=getState().actionAreas.find(item=>item.id===action.areaId&&!item.deleted),children=actionChildren(action),done=children.filter(child=>child.completed).length,status=actionStatus(action),due=actionDueDate(action),statusClass=actionFocusStatusClass(status);
    $('#action-focus-dialog').style.setProperty('--routine-color',action.color||'#bbdcd8');
    $('#action-focus-eyebrow').textContent=`${parent?'SUBAÇÃO':'AÇÃO'} · ${status.toLocaleUpperCase('pt-BR')}`;
    $('#action-focus-icon').textContent=action.icon||'✦';
    $('#action-focus-name').textContent=action.title;
    $('#action-focus-count').textContent=[actionScheduleDetail(action)||'Sem período',parent?`subação de ${parent.title}`:'',children.length?`${done} de ${children.length} subações` : ''].filter(Boolean).join(' · ');
    const progress=children.length?Math.round(done/children.length*100):0;
    $('#action-focus-progress-wrap').classList.toggle('hidden',!children.length);
    $('#action-focus-progress-bar').style.width=`${progress}%`;
    $('#action-focus-description-section').classList.toggle('hidden',!action.description);
    $('#action-focus-description').textContent=action.description||'';
    const rows=[
      ['Área',area?`<span class="planner-action-area-tag" style="--tag-color:${escapeHTML(area.color||'#dcebe7')};--tag-ink:${escapeHTML(plannerHeadingInk(area.color))}">${escapeHTML(area.name)}</span>`:'—'],
      ['Agendamento',escapeHTML(actionScheduleDetail(action)||'—')],
      ['Vencimento',due?escapeHTML(fmtDate(due,{day:'2-digit',month:'2-digit',year:'numeric'})):'—'],
      ['Horário',action.scheduledTime?`${escapeHTML(action.scheduledTime)}${action.durationMinutes?` · ${escapeHTML(String(action.durationMinutes))} min`:''}`:'—'],
      ['Ação mãe',parent?`<button type="button" class="action-parent-link" data-open-action="${escapeHTML(parent.id)}">${escapeHTML(parent.title)}</button>`:'—'],
      ['Situação',`<span class="action-status is-${statusClass}">${escapeHTML(status)}</span>`],
      ['Criada em',escapeHTML(actionFocusStamp(action.createdAt))],
      ['Concluída em',action.completedAt?escapeHTML(actionFocusStamp(action.completedAt)):'—']
    ];
    $('#action-focus-details').innerHTML=rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
    const showSubactions=!action.parentId;
    $('#action-focus-subactions-section').classList.toggle('hidden',!showSubactions);
    if(showSubactions){
      $('#action-focus-subactions-label').textContent=children.length?`SUBAÇÕES · ${done}/${children.length}`:'SUBAÇÕES';
      $('#action-focus-subactions').innerHTML=children.length?children.map(child=>`<div class="action-focus-subaction${child.completed?' is-complete':''}"><button type="button" class="action-focus-subaction-toggle" data-focus-toggle-action="${escapeHTML(child.id)}" aria-label="${child.completed?'Reabrir':'Concluir'} ${escapeHTML(child.title)}" aria-pressed="${child.completed?'true':'false'}">${child.completed?'✓':'○'}</button><button type="button" class="action-focus-subaction-open" data-focus-child-action="${escapeHTML(child.id)}"><strong>${child.icon?`${escapeHTML(child.icon)} `:''}${escapeHTML(child.title)}</strong><small>${escapeHTML(actionScheduleDetail(child)||'Sem período')}</small></button></div>`).join(''):'<p class="planner-empty">Nenhuma subação cadastrada.</p>';
      $('#action-focus-add-subaction').classList.remove('hidden');
    }
    $('#action-focus-notes-section').classList.toggle('hidden',!action.notes);
    $('#action-focus-notes').textContent=action.notes||'';
    const history=actionHistoryEntries(action);
    $('#action-focus-history-section').classList.toggle('hidden',!history.length);
    $('#action-focus-history').innerHTML=history.map(entry=>`<li><time datetime="${escapeHTML(entry.at)}">${escapeHTML(actionFocusStamp(entry.at))}</time><span>${escapeHTML(entry.label)}</span></li>`).join('');
    $('#action-focus-complete').checked=action.completed;
    const scheduleButton=$('#action-focus-schedule');
    scheduleButton.classList.toggle('hidden',!action.backlog);
    scheduleButton.textContent=`Agendar em ${fmtDate(`${getSelectedActionMonth()}-01`,{month:'long'})}`;
    $('#action-focus-edit').textContent=action.parentId?'Editar subação':'Editar ação';
  }

    return {
      actionParentHint,
      actionCard,
      renderActionWeekly,
      renderActionMonthly,
      renderActionList,
      renderActionBacklog,
      actionFocusStamp,
      actionFocusStatusClass,
      renderActionFocus,
    };
  }

  return { createActionsRender };
});
