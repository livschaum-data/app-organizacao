/*
 * Telas de revisão e foco de tarefas.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraTasksScreens = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createTasksScreens(deps) {
    const {
      getState, getSelectedDate, getActiveTaskId, getActiveTaskDate, getTaskFocusOriginSection,
      $, $$, fmtDate, escapeHTML, plannerHeadingInk, ensureTaskDay, taskIsVisibleOnDay,
      taskIsConsultation, taskFrequencyLabel, blockStatusOf, blockStatusLabel, taskArea,
      taskPostponementHistory, postponedDestinationInfo, taskOccurrenceInfoClass,
      taskPreviousOccurrences, taskFollowingOccurrences, multiSelectValues,
      taskReviewOccurrences, TASK_FREQUENCY_LABELS,
    } = deps;

  function renderTaskReview(){
    const filters=$('#task-review-filters');if(filters&&!$('#task-review-search'))filters.insertAdjacentHTML('afterbegin','<label>Buscar tarefa<input id="task-review-search" class="text-input" type="search" placeholder="Nome da tarefa"></label>');
    const all=taskReviewOccurrences(),search=($('#task-review-search')?.value||'').trim().toLocaleLowerCase('pt-BR'),frequencies=multiSelectValues('#task-review-frequency'),statuses=multiSelectValues('#task-review-status');
    const visible=all.filter(item=>{const matchesFrequency=!frequencies.length||frequencies.includes(item.task.frequency),matchesStatus=!statuses.length||statuses.some(status=>status==='open'?item.status==='open':status==='closed'?item.status!=='open':item.status===status);return matchesFrequency&&matchesStatus&&(!search||String(item.task.name||'').toLocaleLowerCase('pt-BR').includes(search));});
    const openCount=all.filter(item=>item.status==='open').length,closedCount=all.length-openCount;$('#task-review-summary').innerHTML=`<article><span>ABERTAS</span><strong>${openCount}</strong></article><article><span>FECHADAS</span><strong>${closedCount}</strong></article><article><span>OCORRÊNCIAS</span><strong>${all.length}</strong></article>`;
    const labels={open:'Aberta',completed:'Concluída','not-realized':'Não realizada',postponed:'Adiada',canceled:'Cancelada'},groups=new Map();
    for(const item of visible){const key=item.id;if(!groups.has(key))groups.set(key,{task:item.task,items:[]});groups.get(key).items.push(item);}
    const occurrenceCard=({date,id,task,status})=>{const locked=Boolean(getState().taskHistory[date]?.finalized),destination=postponedDestinationInfo(task);return `<article class="task-review-occurrence is-${status}" data-review-date="${date}" data-review-task="${escapeHTML(id)}"><div class="task-review-occurrence-date"><strong>${escapeHTML(fmtDate(date,{weekday:'short',day:'numeric',month:'short',year:'numeric'}))}</strong>${task.reviewStatus==='postponed'&&task.postponedTo?`<small>Adiada para ${escapeHTML(fmtDate(task.postponedTo,{day:'numeric',month:'short',year:'numeric'}))}${destination?` · ${escapeHTML(destination.label)}`:''}</small>`:''}${taskPostponementHistory(task,date).length?`<small class="task-review-postponements">${taskPostponementHistory(task,date).map(entry=>`${escapeHTML(fmtDate(entry.from,{day:'2-digit',month:'2-digit'}))} → ${escapeHTML(fmtDate(entry.to,{day:'2-digit',month:'2-digit'}))}`).join(' · ')}</small>`:''}</div><span class="task-review-status">${labels[status]}</span><div class="task-review-actions">${locked?'<span class="task-review-locked">Dia concluído</span>':status==='open'?'<button type="button" data-review-action="complete">Concluir</button><button type="button" data-review-action="not-realized">Não realizada</button><button type="button" data-review-action="postpone">Adiar</button><button type="button" data-review-action="cancel">Cancelar</button>':'<button type="button" data-review-action="reopen">Reabrir</button>'}</div></article>`;};
    $('#task-review-list').innerHTML=groups.size?[...groups.values()].sort((a,b)=>a.task.name.localeCompare(b.task.name,'pt-BR')).map(({task,items})=>{const open=items.filter(item=>item.status==='open').length,done=items.length-open;return `<details class="task-review-task-group" open><summary><span class="task-review-icon">${escapeHTML(task.icon||'✓')}</span><span class="task-review-task-title"><strong>${escapeHTML(task.name)}</strong><small>${TASK_FREQUENCY_LABELS[task.frequency]||taskFrequencyLabel(task.frequency)} · ${items.length} ${items.length===1?'ocorrência':'ocorrências'}</small></span><span class="task-review-task-counts"><b class="is-open">${open} abertas</b><b class="is-closed">${done} fechadas</b></span></summary><div class="task-review-occurrences">${items.sort((a,b)=>b.date.localeCompare(a.date)).map(occurrenceCard).join('')}</div></details>`}).join(''):'<div class="empty-state"><span>✓</span><h3>Nenhuma ocorrência encontrada</h3><p>Altere os filtros ou o período da revisão.</p></div>';
  }
  function renderTaskFocus(){
    if(!getActiveTaskId())return;
    const date=getActiveTaskDate()||getSelectedDate(),day=ensureTaskDay(date),task=day.tasks[getActiveTaskId()],locked=Boolean(day.finalized);
    if(!task||!taskIsVisibleOnDay(task,date)){$('#task-focus-dialog').close();return;}
    const consultation=taskIsConsultation(task);
    $('#task-focus-dialog').style.setProperty('--routine-color',task.color);
    $('#task-focus-date').textContent=fmtDate(date).toLocaleUpperCase('pt-BR');
    $('#task-focus-icon').textContent=task.icon||'✓';
    $('#task-focus-name').textContent=task.name;
    $('#task-focus-day').textContent=({planner:'Voltar à visão diária','planner-secondary':'Voltar à visão secundária',weekly:'Voltar à visão semanal',monthly:'Voltar à visão mensal',registries:'Voltar aos processos'}[getTaskFocusOriginSection()]||'Voltar ao dia');
    const done=(task.items||[]).filter(item=>item.done).length,total=task.items?.length||0;
    const catalog=getState().tasks.find(entry=>entry.id===(task.taskId||task.id)),description=(catalog?catalog.description:task.description)||'';
    $('#task-focus-count').textContent=(consultation?`Consulta ${taskFrequencyLabel(task.frequency).toLowerCase()} · sem conclusão necessária`:`${task.kind==='block'?'Bloco':'Tarefa'} ${taskFrequencyLabel(task.frequency).toLowerCase()}${total?` · ${done} de ${total} passos`:''}`)+(locked?' · dia concluído':'');
    $('#task-focus-description').textContent=description;
    $('#task-focus-description').classList.toggle('hidden',!description);
    const focusArea=taskArea(task),areaTag=$('#task-focus-area');
    areaTag.classList.toggle('hidden',!focusArea);areaTag.textContent=focusArea?.name||'';
    if(focusArea){areaTag.style.setProperty('--tag-color',focusArea.color||'#dcebe7');areaTag.style.setProperty('--tag-ink',plannerHeadingInk(focusArea.color));}
    const postponeHistory=taskPostponementHistory(task,date),postponedTo=task.reviewStatus==='postponed'&&task.postponedTo?task.postponedTo:'',postponedStatus=postponedTo?postponedDestinationInfo(task):null,lastPostpone=postponeHistory[postponeHistory.length-1],postponedFrom=lastPostpone&&lastPostpone.to===date?lastPostpone.from:'';
    const undoPostpone=$('#task-focus-undo-postpone');undoPostpone.classList.toggle('hidden',locked||!(postponedTo||postponedFrom));undoPostpone.textContent=postponedTo?'Cancelar adiamento':'Voltar à data original';
    $('#task-focus-postpone').classList.toggle('hidden',locked);
    $('#task-focus-remove-day').classList.toggle('hidden',locked);
    const postponeInfo=$('#task-focus-postpone-info');postponeInfo.classList.toggle('hidden',!postponedTo&&!postponedFrom);
    postponeInfo.innerHTML=`${postponedTo?`<strong>Adiada para ${escapeHTML(fmtDate(postponedTo))}</strong>${postponedStatus?`<span class="task-postponed-status ${taskOccurrenceInfoClass(postponedStatus)}">${escapeHTML(postponedStatus.label)}</span>`:''}`:postponedFrom?`<strong>Adiada de ${escapeHTML(fmtDate(postponedFrom))}</strong>`:''}${postponeHistory.length?`<ol class="focus-postpone-history">${postponeHistory.map(entry=>`<li><span>${escapeHTML(fmtDate(entry.from,{day:'2-digit',month:'2-digit'}))}</span><i aria-hidden="true">→</i><span>${escapeHTML(fmtDate(entry.to,{day:'2-digit',month:'2-digit'}))}</span></li>`).join('')}</ol>`:''}`;
    const historyLabels={open:'Aberta',completed:'Concluída','not-realized':'Não realizada',postponed:'Adiada',canceled:'Cancelada'};
    const historyItem=entry=>{const detail=entry.postponedTo?`→ ${fmtDate(entry.postponedTo,{day:'2-digit',month:'2-digit'})}${entry.postponedStatus?` · ${entry.postponedStatus.label}`:''}`:entry.postponedFrom?`← ${fmtDate(entry.postponedFrom,{day:'2-digit',month:'2-digit'})}`:'';const label=entry.blockStatus?blockStatusLabel(entry.blockStatus):historyLabels[entry.status]||entry.status;const statusClass=entry.blockStatus?`is-block-${entry.blockStatus}`:`is-${entry.status}`;return `<div class="focus-history-item ${statusClass}"><span class="focus-history-date">${escapeHTML(fmtDate(entry.date,{day:'2-digit',month:'2-digit',year:'numeric'}))}</span>${detail?`<small>${escapeHTML(detail)}</small>`:''}<span class="focus-history-status">${escapeHTML(label)}</span></div>`;};
    const renderTaskHistory=(boxSelector,listSelector,labelSelector,label,entries)=>{const box=$(boxSelector);box.classList.toggle('hidden',!entries.length);if(entries.length){$(labelSelector).textContent=`${label} · ${entries.length}`;$(listSelector).innerHTML=entries.map(historyItem).join('');}};
    renderTaskHistory('#task-focus-history','#task-focus-history-list','#task-focus-history-label','OCORRÊNCIAS ANTERIORES',taskPreviousOccurrences(task,date));
    renderTaskHistory('#task-focus-future-history','#task-focus-future-history-list','#task-focus-future-history-label','PRÓXIMAS OCORRÊNCIAS',taskFollowingOccurrences(task,date));
    $('#task-focus-complete').checked=Boolean(task.done);
    $('#task-focus-complete').disabled=locked;
    $('#task-focus-complete').closest('.task-completion').classList.toggle('hidden',consultation||task.kind==='block');
    const result=blockStatusOf(task);
    $('#task-focus-block-result').classList.toggle('hidden',consultation||task.kind!=='block');
    $$('#task-focus-block-result input').forEach(input=>{input.checked=input.value===result;input.disabled=locked;});
    $('#task-focus-block-clear').classList.toggle('hidden',!result||locked);
    $('#task-focus-step-section').classList.toggle('hidden',!total);
    $('#task-focus-step-section .focus-section-label').textContent=consultation?'ITENS PARA CONSULTA':task.kind==='block'?'PASSOS DESTE BLOCO':'PASSOS DESTA TAREFA';
    $('#task-focus-steps').innerHTML=(task.items||[]).map(item=>consultation?`<div class="consultation-step"><span>${escapeHTML(item.label)}</span>${item.description?`<small>${escapeHTML(item.description)}</small>`:''}</div>`:`<label class="focus-step ${item.done?'is-done':''}"><input type="checkbox" data-task-item="${escapeHTML(item.id)}" ${item.done?'checked':''} ${locked?'disabled':''}><span class="focus-check"></span><span class="focus-step-copy"><span>${escapeHTML(item.label)}</span>${item.description?`<small>${escapeHTML(item.description)}</small>`:''}</span></label>`).join('');
    const occurrenceHistory=$('#task-focus-occurrence-history');
    if(total)$('#task-focus-step-section').insertAdjacentElement('afterend',occurrenceHistory);
    else $('#task-focus-postpone-info').insertAdjacentElement('afterend',occurrenceHistory);
  }

    return {
      renderTaskReview,
      renderTaskFocus,
    };
  }

  return { createTasksScreens };
});
