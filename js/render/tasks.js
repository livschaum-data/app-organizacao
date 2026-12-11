/*
 * Componentes de renderização de tarefas do Âncora.
 * Recebe estado, domínio de tarefas e utilitários de UI por injeção.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraTasksRender = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createTasksRender(deps) {
    const {
      getState, getSelectedDate, getTaskManageSort, dailyViewOfGroup, orderedActionAreas,
      escapeHTML, fmtDate, monthWeekLabel, WEEKDAYS, TASK_FREQUENCY_LABELS,
      TASK_FREQUENCY_PLURAL, MONTHLY_TASK_FREQUENCIES, taskIsVisibleOnDay,
      taskIsConsultation, taskFrequencyLabel, blockStatusOf, blockStatusLabel,
      taskPostponementHistory, postponedDestinationInfo, taskOccurrenceInfoClass,
      plannerHeadingInk, taskIsScheduled,
    } = deps;

  function taskSnapshots(day,frequency,date=getSelectedDate(),kind='regular',view='',group='',consultation=null){
    return Object.values(day.tasks||{}).filter(task=>(!frequency||task.frequency===frequency)&&(task.kind==='block'?'block':'regular')===kind&&taskIsVisibleOnDay(task,date)&&(consultation===null||taskIsConsultation(task)===consultation)&&(!view||dailyViewOfGroup(group)===view)).sort((a,b)=>(a.scheduledTime||'99:99').localeCompare(b.scheduledTime||'99:99')||a.name.localeCompare(b.name,'pt-BR'));
  }
  function taskArea(task){
    const areaId=task?.areaId||getState().tasks.find(entry=>entry.id===(task?.taskId||task?.id))?.areaId||'';
    return getState().actionAreas.find(area=>area.id===areaId&&!area.deleted)||null;
  }
  function taskAreaName(task){return taskArea(task)?.name||'';}
  function taskAreaOptions(selected=''){
    const areas=orderedActionAreas();
    const options=areas.map(area=>`<option value="${escapeHTML(area.id)}">${escapeHTML(area.name)}</option>`).join('');
    const fallback=selected&&!areas.some(area=>area.id===selected)?`<option value="${escapeHTML(selected)}">Área indisponível</option>`:'';
    return '<option value="">Sem área</option>'+options+fallback;
  }
  function taskRow(task,showRemove=true,showArea=true,showDescription=false){
    const items=task.items||[],consultation=taskIsConsultation(task),result=blockStatusOf(task),short=value=>fmtDate(value,{day:'2-digit',month:'2-digit'});
    const postponedTo=task.reviewStatus==='postponed'?task.postponedTo:'',postponedStatus=postponedTo?postponedDestinationInfo(task):null,history=taskPostponementHistory(task,getSelectedDate()),last=history[history.length-1],postponedFrom=last&&last.to===getSelectedDate()?last.from:'',area=taskArea(task);
    return `<div class="task-entry${showRemove?' has-remove':''}"><button type="button" class="task-row${(task.kind==='block'?Boolean(result):task.done)&&!consultation?' is-done':''}" data-open-task="${escapeHTML(task.taskId)}"><span class="task-row-main"><span class="task-row-icon" aria-hidden="true">${escapeHTML(task.icon||'✓')}</span><span class="task-row-name">${escapeHTML(task.name)}</span>${area&&showArea?`<small class="task-area-badge" style="--tag-color:${escapeHTML(area.color||'#dcebe7')};--tag-ink:${plannerHeadingInk(area.color)}">${escapeHTML(area.name)}</small>`:''}${postponedTo?`<small class="task-postponed-badge is-out" title="Adiada para ${escapeHTML(fmtDate(postponedTo))}">Adiada para ${short(postponedTo)}</small>${postponedStatus?`<small class="task-postponed-status ${taskOccurrenceInfoClass(postponedStatus)}" title="Status em ${escapeHTML(fmtDate(postponedTo))}: ${escapeHTML(postponedStatus.label)}">${escapeHTML(postponedStatus.label)}</small>`:''}`:''}${postponedFrom?`<small class="task-postponed-badge is-in">Adiada de ${short(postponedFrom)}</small>`:''}${consultation?'<small class="task-consultation-badge">Consulta</small>':task.kind==='block'?`<small class="task-block-frequency">${taskFrequencyLabel(task.frequency)}</small>${result?`<small class="block-result-badge is-${result}">${blockStatusLabel(result)}</small>`:''}`:''}${task.scheduledTime?`<time>${escapeHTML(task.scheduledTime)}</time>`:''}</span>${showDescription&&task.description?`<span class="task-row-description">${escapeHTML(task.description)}</span>`:''}${items.length?`<span class="task-row-steps">${items.map(item=>`<span class="task-row-step${item.done&&!consultation?' is-done':''}">${escapeHTML(item.label)}</span>`).join('')}</span>`:''}</button>${showRemove?`<button type="button" class="task-remove-day" data-remove-task-day="${escapeHTML(task.taskId)}">Remover deste dia</button>`:''}</div>`;
  }
  function plannerDoneMark(complete){return complete?'<span class="planner-title-done" role="img" aria-label="Dia concluído">✓</span>':'';}
  function taskGroup(day,frequency,planner=false,view='',group='',consultation=null){
    const tasks=taskSnapshots(day,frequency,getSelectedDate(),'regular',view,group,consultation),label=consultation?'Consultas':TASK_FREQUENCY_PLURAL[frequency]||'Semanais',icon=frequency==='biweekly'?'◫':MONTHLY_TASK_FREQUENCIES.includes(frequency)?'▦':'☑';
    const complete=planner&&!consultation&&tasks.length>0&&Boolean(day.finalized);
    if(planner)return `<section class="planner-block planner-task-block${frequency==='biweekly'?' planner-task-biweekly':''}"><h2><button type="button" class="planner-block-link" data-open-task-day><span class="planner-heading-icon" aria-hidden="true">${icon}</span><span>Tarefas ${label.toLowerCase()}</span></button>${plannerDoneMark(complete)}</h2><div class="planner-block-body">${tasks.length?tasks.map(task=>taskRow(task,false,false)).join(''):'<p class="planner-empty">Nenhuma tarefa neste dia.</p>'}</div></section>`;
    return `<section class="task-group"><h3>${label}</h3>${tasks.length?tasks.map(task=>taskRow(task,!day.finalized,true,true)).join(''):'<p class="planner-empty">Nenhuma tarefa neste dia.</p>'}</section>`;
  }
  function monthlyTaskGroups(day,planner=false,view=''){
    const consultation=planner?false:null;
    return MONTHLY_TASK_FREQUENCIES.filter(frequency=>taskSnapshots(day,frequency,getSelectedDate(),'regular',view,'tasks-monthly',consultation).length).map(frequency=>taskGroup(day,frequency,planner,view,'tasks-monthly',consultation)).join('');
  }
  function blockGroup(day,planner=false,view=''){
    const tasks=taskSnapshots(day,null,getSelectedDate(),'block',view,'blocks'),complete=planner&&tasks.length>0&&Boolean(day.finalized);
    if(planner)return `<section class="planner-block planner-task-block planner-block-tasks"><h2><button type="button" class="planner-block-link" data-open-task-day><span class="planner-heading-icon" aria-hidden="true">▣</span><span>Blocos</span></button>${plannerDoneMark(complete)}</h2><div class="planner-block-body">${tasks.length?tasks.map(task=>taskRow(task,false,false)).join(''):'<p class="planner-empty">Nenhum bloco neste dia.</p>'}</div></section>`;
    return `<section class="task-group task-block-group"><h3>Blocos</h3>${tasks.length?tasks.map(task=>taskRow(task,!day.finalized,true,true)).join(''):'<p class="planner-empty">Nenhum bloco neste dia.</p>'}</section>`;
  }
  function taskManageType(task){return task.consultation===true?'consultation':task.kind==='block'?'block':'regular';}
  function taskManageTypeLabel(task){return task.consultation===true?'Consulta':task.kind==='block'?'Bloco':'Tarefa';}
  function taskManageSortValue(task,key){
    if(key==='name')return task.name;
    if(key==='frequency')return Object.keys(TASK_FREQUENCY_LABELS).indexOf(task.frequency);
    if(key==='type')return ({regular:0,block:1,consultation:2}[taskManageType(task)]);
    if(key==='area')return taskAreaName(task);
    if(key==='days'){const days=[...(task.weekdays||[])].sort((a,b)=>a-b);return days.length?days[0]*10+days.length:99;}
    if(key==='steps')return (task.items||[]).filter(item=>item.active!==false).length;
    if(key==='start')return task.startDate||'9999-12-31';
    return '';
  }
  function sortTaskManageTasks(tasks,key,dir){
    const multiplier=dir==='desc'?-1:1;
    return [...tasks].sort((a,b)=>{
      if(key==='start'&&Boolean(a.startDate)!==Boolean(b.startDate))return a.startDate?-1:1;
      if(key==='area'&&Boolean(taskAreaName(a))!==Boolean(taskAreaName(b)))return taskAreaName(a)?-1:1;
      const left=taskManageSortValue(a,key),right=taskManageSortValue(b,key);
      const result=typeof left==='number'&&typeof right==='number'?left-right:String(left).localeCompare(String(right),'pt-BR');
      return result*multiplier||a.name.localeCompare(b.name,'pt-BR');
    });
  }
  function taskManageTableHtml(tasks){
    const columns=[['name','Tarefa'],['frequency','Frequência'],['type','Tipo'],['area','Área'],['days','Dias'],['steps','Passos'],['start','Início']];
    const sorted=sortTaskManageTasks(tasks,getTaskManageSort().key,getTaskManageSort().dir);
    const headers=columns.map(([key,label])=>{
      const active=getTaskManageSort().key===key,mark=active?(getTaskManageSort().dir==='asc'?'↑':'↓'):'↕';
      return `<th scope="col" aria-sort="${active?(getTaskManageSort().dir==='asc'?'ascending':'descending'):'none'}"><button type="button" class="record-sort-button${active?' is-sorted':''}" data-sort-task-manage="${key}">${label}<span class="record-sort-mark" aria-hidden="true">${mark}</span></button></th>`;
    }).join('');
    const rows=sorted.map(task=>{
      const items=(task.items||[]).filter(item=>item.active!==false);
      const days=(task.weekdays||[]).map(day=>WEEKDAYS[day]).join(', ')||'—';
      const frequency=`${taskFrequencyLabel(task.frequency)}${MONTHLY_TASK_FREQUENCIES.includes(task.frequency)?` · ${monthWeekLabel(task.monthWeek||1).toLowerCase()}`:''}`;
      const start=task.startDate?fmtDate(task.startDate,{day:'numeric',month:'short',year:'numeric'}):'—';
      return `<tr class="record-type-table-row"><td><span class="record-type-table-name"><span class="record-type-icon" style="--record-color:${escapeHTML(task.color||'#8fb2aa')}" aria-hidden="true">${escapeHTML(task.icon||'✓')}</span><strong>${escapeHTML(task.name)}</strong></span></td><td>${escapeHTML(frequency)}</td><td>${escapeHTML(taskManageTypeLabel(task))}</td><td>${escapeHTML(taskAreaName(task)||'—')}</td><td>${escapeHTML(days)}</td><td>${items.length}</td><td>${escapeHTML(start)}</td><td><button type="button" class="small-edit" data-edit-task="${escapeHTML(task.id)}">Editar</button></td></tr>`;
    }).join('');
    return `<div class="record-type-table-scroll"><table class="record-type-table task-manage-table"><thead><tr>${headers}<th scope="col" aria-label="Ações"></th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function taskDatesInMonth(task,monthKey){
    const [year,month]=monthKey.split('-').map(Number),length=new Date(year,month,0).getDate(),dates=[];
    for(let day=1;day<=length;day++){const date=`${monthKey}-${String(day).padStart(2,'0')}`;if(taskIsScheduled(task,date))dates.push(date);}
    return dates;
  }
  function taskPlanningCard(task){
    return `<button type="button" class="weekly-anchor weekly-task task-planning-card" data-edit-task="${escapeHTML(task.id)}"><span aria-hidden="true">${escapeHTML(task.icon||'✓')}</span><span>${escapeHTML(task.name)}<small>${monthWeekLabel(task.monthWeek||1)} · ${(task.weekdays||[]).map(day=>WEEKDAYS[day]).join(', ')}</small></span></button>`;
  }

    return {
      taskSnapshots,
      taskArea,
      taskAreaName,
      taskAreaOptions,
      taskRow,
      plannerDoneMark,
      taskGroup,
      monthlyTaskGroups,
      blockGroup,
      taskManageType,
      taskManageTypeLabel,
      taskManageSortValue,
      sortTaskManageTasks,
      taskManageTableHtml,
      taskDatesInMonth,
      taskPlanningCard,
    };
  }

  return { createTasksRender };
});
