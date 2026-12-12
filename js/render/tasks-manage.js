/*
 * Tela principal de tarefas: dia, histórico e lista/tabela de gerenciamento.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraTasksManage = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createTasksManage(deps) {
    const {
      getState, getSelectedDate, getSelectedTaskManageView, getOpenManageTasks,
      getOpenTaskHistoryDates, $, $$, fmtDate, isoToday, escapeHTML, ensureTaskDay,
      resetPostponedOriginsCache, renderDayStatus, taskGroup, monthlyTaskGroups,
      blockGroup, taskManageType, orderedActionAreas, taskArea, taskFrequencyLabel,
      taskManageTableHtml, taskIsVisibleOnDay, taskIsRegistered, taskOccurrenceStatus,
      blockStatusOf, taskIsConsultation, postponedDestinationInfo, blockStatusLabel,
      dayStatus, monthWeekLabel, WEEKDAYS, MONTHLY_TASK_FREQUENCIES,
    } = deps;

  function renderTasks(){
    resetPostponedOriginsCache();
    $('#task-date').value=getSelectedDate();
    $('#task-weekday').textContent=fmtDate(getSelectedDate(),{weekday:'long'});
    $('#task-date-label').textContent=fmtDate(getSelectedDate());
    $('#task-today').classList.toggle('hidden',getSelectedDate()===isoToday());
    renderDayStatus('#task-day-status',getSelectedDate(),'tasks');
    const day=ensureTaskDay(getSelectedDate());
    $('#finish-tasks-day').textContent=day.finalized?'Tarefas e blocos concluídos ✓':'Concluir tarefas e blocos';
    $('#finish-tasks-day').disabled=Boolean(day.finalized);
    $('#task-day-list').innerHTML=taskGroup(day,'weekly')+taskGroup(day,'biweekly')+monthlyTaskGroups(day)+blockGroup(day);
    const allTasks=getState().tasks.filter(task=>!task.deleted),frequencyFilter=$('#task-filter-frequency').value,kindFilter=$('#task-filter-kind').value;
    const areaSelect=$('#task-filter-area'),previousArea=areaSelect.value,areaOptions=orderedActionAreas();
    areaSelect.innerHTML='<option value="">Todas</option>'+areaOptions.map(area=>`<option value="${escapeHTML(area.id)}">${escapeHTML(area.name)}</option>`).join('');
    if([...areaSelect.options].some(option=>option.value===previousArea))areaSelect.value=previousArea;
    const areaFilter=areaSelect.value;
    const taskKind=taskManageType;
    const tasks=allTasks.filter(task=>(!frequencyFilter||task.frequency===frequencyFilter)&&(!kindFilter||taskKind(task)===kindFilter)&&(!areaFilter||(task.areaId||'')===areaFilter)).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
    $('#task-filter-count').textContent=(frequencyFilter||kindFilter||areaFilter)?`${tasks.length} de ${allTasks.length} ${allTasks.length===1?'item':'itens'}`:'';
    $$('.task-manage-view-button').forEach(button=>{const active=button.dataset.taskManageView===getSelectedTaskManageView();button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));});
    const tableView=getSelectedTaskManageView()==='table';
    $('#task-manage-list').classList.toggle('hidden',tableView);
    $('#task-manage-table').classList.toggle('hidden',!tableView);
    const emptyHtml=allTasks.length?'<div class="empty-state"><span>⌕</span><h3>Nenhuma tarefa encontrada</h3><p>Altere ou limpe os filtros para ver outras tarefas.</p></div>':'<div class="empty-state"><span>✓</span><h3>Suas tarefas começam aqui</h3><p>Crie uma tarefa semanal, quinzenal ou periódica por mês, com passos se desejar.</p></div>';
    $('#task-manage-list').innerHTML=tasks.length?tasks.map(task=>{
      const items=(task.items||[]).filter(item=>item.active!==false),expanded=getOpenManageTasks().has(task.id),area=taskArea(task);
      return `<article class="manage-card task-manage-card${expanded?' is-open':''}" style="--routine-color:${escapeHTML(task.color)}"><div class="manage-card-main"><span class="routine-icon">${escapeHTML(task.icon||'✓')}</span><div class="manage-info"><strong>${escapeHTML(task.name)}</strong><small>${area?`${escapeHTML(area.name)} · `:''}${task.consultation?'Consulta · ':task.kind==='block'?'Bloco · ':''}${taskFrequencyLabel(task.frequency)}${MONTHLY_TASK_FREQUENCIES.includes(task.frequency)?` · ${monthWeekLabel(task.monthWeek||1).toLowerCase()}`:''} · ${items.length} passos · ${(task.weekdays||[]).map(day=>WEEKDAYS[day]).join(', ')}${task.startDate?` · desde ${escapeHTML(fmtDate(task.startDate,{day:'numeric',month:'short',year:'numeric'}))}`:''}</small></div>${items.length?`<button type="button" class="manage-toggle" data-task-manage-toggle="${escapeHTML(task.id)}" aria-expanded="${expanded}" aria-controls="task-manage-steps-${escapeHTML(task.id)}" aria-label="${expanded?'Ocultar':'Mostrar'} passos de ${escapeHTML(task.name)}">▾</button>`:''}<button type="button" class="small-edit" data-edit-task="${escapeHTML(task.id)}">Editar</button></div>${items.length?`<div id="task-manage-steps-${escapeHTML(task.id)}" class="manage-step-list${expanded?'':' hidden'}"><ol>${items.map(item=>`<li>${escapeHTML(item.label)}</li>`).join('')}</ol></div>`:''}</article>`;
    }).join(''):emptyHtml;
    $('#task-manage-table').innerHTML=tasks.length?taskManageTableHtml(tasks):emptyHtml;
    const today=isoToday(),dates=Object.keys(getState().taskHistory).filter(date=>date<=today&&Object.values(getState().taskHistory[date]?.tasks||{}).some(task=>taskIsVisibleOnDay(task,date))).sort((a,b)=>b.localeCompare(a));
    $('#task-history-list').innerHTML=dates.length?dates.map(date=>{
      const entries=Object.values(getState().taskHistory[date].tasks).filter(task=>taskIsVisibleOnDay(task,date)),registered=entries.filter(task=>taskIsRegistered(task)).length,expanded=getOpenTaskHistoryDates().has(date),statusLabel={completed:'Concluída',open:'Pendente','not-realized':'Não realizada',postponed:'Adiada',canceled:'Cancelada'};
      return `<article class="history-card task-history-card${date<isoToday()&&dayStatus(date).taskPending?' is-incomplete':''}${expanded?' is-open':''}"><button type="button" class="task-history-day" data-task-history-date="${date}" aria-label="Abrir tarefas de ${escapeHTML(fmtDate(date))}"><span class="history-date"><strong>${escapeHTML(fmtDate(date,{day:'numeric'}))}</strong><small>${escapeHTML(fmtDate(date,{weekday:'long',month:'long'}))}</small></span><span class="history-stat"><strong>${registered}/${entries.length}</strong><small>tarefas registradas</small></span><span class="history-arrow" aria-hidden="true">→</span></button><button type="button" class="task-history-toggle" data-task-history-toggle="${date}" aria-expanded="${expanded}" aria-controls="task-history-items-${date}" aria-label="${expanded?'Ocultar':'Mostrar'} tarefas de ${escapeHTML(fmtDate(date))}">▾</button><div id="task-history-items-${date}" class="task-history-items${expanded?'':' hidden'}">${entries.map(task=>{const status=taskOccurrenceStatus(task),blockStatus=status!=='postponed'&&status!=='canceled'&&task.kind==='block'&&!taskIsConsultation(task)?blockStatusOf(task):'',postponedDestination=status==='postponed'?postponedDestinationInfo(task):null;const label=(blockStatus?blockStatusLabel(blockStatus):statusLabel[status]||'Pendente')+(postponedDestination?` → ${postponedDestination.label}`:'');const statusClass=blockStatus?`is-block-${blockStatus}`:`is-${status}`;return `<div class="task-history-item ${statusClass}"><span class="task-history-icon">${escapeHTML(task.icon||'✓')}</span><span>${escapeHTML(task.name||'Tarefa')}</span><small>${escapeHTML(label)}</small></div>`;}).join('')}</div></article>`;
    }).join(''):'<div class="empty-state"><span>✓</span><h3>Seu histórico vai aparecer aqui</h3><p>As tarefas programadas ficam registradas por dia.</p></div>';
  }

    return {
      renderTasks,
    };
  }

  return { createTasksManage };
});
