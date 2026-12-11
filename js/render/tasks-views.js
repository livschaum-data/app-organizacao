/*
 * Telas semanais, mensais, anuais e de calendário de tarefas.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraTasksViews = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createTasksViews(deps) {
    const {
      getState, getSelectedTaskWeekDate, getSelectedTaskMonth, getSelectedTaskYear,
      getTaskAnnualMonthlyHidden, $, weekDates, fmtDate, isoToday, escapeHTML,
      taskSnapshots, taskIsVisibleOnDay, taskIsConsultation, blockStatusOf,
      blockStatusLabel, taskPostponementBadge, taskPlanningCard, taskDatesInMonth,
      taskFrequencyLabel, reconcileTaskDay, weeklyHeaders, monthlyWeekHeader,
      monthlyWeeksFor, setupTopScroll, TASK_FREQUENCY_PLURAL, MONTHLY_TASK_FREQUENCIES,
    } = deps;

  function taskWeekSnapshot(date){
    const existing=getState().taskHistory[date];
    if(existing&&date<isoToday())return existing;
    const preview=structuredClone(existing||{tasks:{}});
    reconcileTaskDay(date,preview,getState().tasks,true);
    return preview;
  }
  function renderTaskWeekly(){
    const dates=weekDates(getSelectedTaskWeekDate());
    $('#task-week-date').value=getSelectedTaskWeekDate();
    $('#task-week-range-label').textContent=`${fmtDate(dates[0],{day:'numeric',month:'short'})} a ${fmtDate(dates[6],{day:'numeric',month:'short',year:'numeric'})}`;
    $('#task-week-today').classList.toggle('hidden',dates.includes(isoToday()));
    const snapshots=dates.map(taskWeekSnapshot);
    const rows=[['weekly','Semanais','#e2eee6','☑','regular','tasks-weekly',false],['biweekly','Quinzenais','#e9e3f0','◫','regular','tasks-biweekly',false],...MONTHLY_TASK_FREQUENCIES.map(frequency=>[frequency,TASK_FREQUENCY_PLURAL[frequency],'#e6e9f3','▦','regular','tasks-monthly',false]),[null,'Consultas','#edf0e5','◌','regular','consultations',true],[null,'Blocos','#e6edf2','▣','block','blocks',null]].map(([frequency,label,color,icon,kind,,consultation])=>{
      const cells=snapshots.map((day,index)=>{
        const tasks=taskSnapshots(day,frequency,dates[index],kind,'','',consultation);
        return `<td>${tasks.map(task=>{const result=blockStatusOf(task),completed=task.kind==='block'?Boolean(result):task.done;return `<button type="button" class="weekly-anchor weekly-task${completed&&!taskIsConsultation(task)?' is-done':''}" data-open-task="${escapeHTML(task.taskId)}" data-task-week-date="${dates[index]}" aria-label="${escapeHTML(task.name)}${taskIsConsultation(task)?' — consulta':task.kind==='block'?` — ${blockStatusLabel(result).toLowerCase()}`:task.done?' — concluída':' — não concluída'}"><span aria-hidden="true">${escapeHTML(task.icon||'✓')}</span><span>${escapeHTML(task.name)}</span>${taskPostponementBadge(task,dates[index])}${result&&task.kind==='block'?`<small class="weekly-block-result is-${result}">${blockStatusLabel(result)}</small>`:''}</button>`;}).join('')}</td>`;
      }).join('');
      return `<tr style="--area-color:${color}"><th scope="row"><span class="weekly-area-icon" aria-hidden="true">${icon}</span><span>${label}</span></th>${cells}</tr>`;
    }).join('');
    $('#task-week-grid').innerHTML=`<table class="weekly-table task-week-table"><thead><tr><th scope="col" class="weekly-corner">Tarefas</th>${weeklyHeaders(dates,'tasks')}</tr></thead><tbody>${rows}</tbody></table>`;
  }
  function renderTaskMonthly(){
    $('#task-month-date').value=getSelectedTaskMonth();$('#task-month-range-label').textContent=fmtDate(`${getSelectedTaskMonth()}-01`,{month:'long',year:'numeric'});$('#task-month-today').classList.toggle('hidden',getSelectedTaskMonth()===isoToday().slice(0,7));
    const weeks=monthlyWeeksFor(getSelectedTaskMonth()),headers=weeks.map(week=>monthlyWeekHeader(getSelectedTaskMonth(),week)).join(''),tasks=getState().tasks.filter(task=>!task.deleted&&MONTHLY_TASK_FREQUENCIES.includes(task.frequency));
    const rows=MONTHLY_TASK_FREQUENCIES.map(frequency=>{const cells=weeks.map(week=>`<td>${tasks.filter(task=>task.frequency===frequency&&Number(task.monthWeek||1)===week&&taskDatesInMonth(task,getSelectedTaskMonth()).length).map(taskPlanningCard).join('')}</td>`).join('');return `<tr style="--area-color:#e6e9f3"><th scope="row"><span class="weekly-area-icon" aria-hidden="true">▦</span><span>${TASK_FREQUENCY_PLURAL[frequency]}</span></th>${cells}</tr>`;}).join('');
    $('#task-month-grid').innerHTML=`<table class="weekly-table monthly-table task-month-table"><thead><tr><th scope="col" class="weekly-corner">Frequência</th>${headers}</tr></thead><tbody>${rows}</tbody></table>`;
  }
  function renderTaskAnnual(){
    $('#task-annual-year').value=String(getSelectedTaskYear());$('#task-annual-range-label').textContent=String(getSelectedTaskYear());$('#task-annual-today').classList.toggle('hidden',getSelectedTaskYear()===Number(isoToday().slice(0,4)));
    const months=Array.from({length:12},(_,index)=>`${getSelectedTaskYear()}-${String(index+1).padStart(2,'0')}`),headers=months.map((month,index)=>`<th scope="col" data-open-task-month="${month}"><button type="button" class="annual-month-link" data-open-task-month="${month}"><span class="annual-month-label annual-month-${index+1}">${escapeHTML(fmtDate(`${month}-01`,{month:'short'}))}</span></button></th>`).join(''),tasks=getState().tasks.filter(task=>!task.deleted&&MONTHLY_TASK_FREQUENCIES.includes(task.frequency));
    const rows=MONTHLY_TASK_FREQUENCIES.map(frequency=>{const monthly=frequency==='monthly',toggle=monthly?`<button type="button" class="annual-row-toggle" data-toggle-task-annual-monthly aria-expanded="${!getTaskAnnualMonthlyHidden()}" aria-label="${getTaskAnnualMonthlyHidden()?'Mostrar':'Ocultar'} tarefas mensais"><span aria-hidden="true">${getTaskAnnualMonthlyHidden()?'▸':'▾'}</span><span>Mensais</span></button>`:`<span>${TASK_FREQUENCY_PLURAL[frequency]}</span>`;if(monthly&&getTaskAnnualMonthlyHidden())return `<tr class="task-annual-monthly-row is-collapsed" style="--area-color:#e6e9f3"><th scope="row" colspan="13"><span class="weekly-area-icon" aria-hidden="true">▦</span>${toggle}</th></tr>`;const cells=months.map(month=>`<td>${tasks.filter(task=>task.frequency===frequency&&taskDatesInMonth(task,month).length).map(taskPlanningCard).join('')}</td>`).join('');return `<tr${monthly?' class="task-annual-monthly-row"':''} style="--area-color:#e6e9f3"><th scope="row"><span class="weekly-area-icon" aria-hidden="true">▦</span>${toggle}</th>${cells}</tr>`;}).join('');
    $('#task-annual-grid').innerHTML=`<table class="weekly-table task-annual-table"><thead><tr><th scope="col" class="weekly-corner">Frequência</th>${headers}</tr></thead><tbody>${rows}</tbody></table>`;
    setupTopScroll($('#task-annual-grid'));
  }
  function renderTaskCalendar(){
    $('#task-calendar-date').value=getSelectedTaskMonth();$('#task-calendar-range-label').textContent=fmtDate(`${getSelectedTaskMonth()}-01`,{month:'long',year:'numeric'});$('#task-calendar-today').classList.toggle('hidden',getSelectedTaskMonth()===isoToday().slice(0,7));
    const frequencyFilter=$('#task-calendar-filter-frequency').value,kindFilter=$('#task-calendar-filter-kind').value,taskKind=task=>task.consultation===true?'consultation':task.kind==='block'?'block':'regular';let visibleCount=0,totalCount=0;
    const [year,month]=getSelectedTaskMonth().split('-').map(Number),first=new Date(year,month-1,1),start=new Date(year,month-1,1-(first.getDay()+6)%7),last=new Date(year,month,0),weeks=Math.ceil(((first.getDay()+6)%7+last.getDate())/7);
    const dateKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    const heads=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'].map(label=>`<div class="action-calendar-heading">${label}</div>`).join('');
    const cells=Array.from({length:weeks*7},(_,index)=>{
      const date=new Date(start);date.setDate(start.getDate()+index);const key=dateKey(date),day=taskWeekSnapshot(key);
      const allTasks=Object.values(day.tasks||{}).filter(task=>taskIsVisibleOnDay(task,key));totalCount+=allTasks.length;const tasks=allTasks.filter(task=>(!frequencyFilter||task.frequency===frequencyFilter)&&(!kindFilter||taskKind(task)===kindFilter)).sort((a,b)=>(a.scheduledTime||'99:99').localeCompare(b.scheduledTime||'99:99')||a.name.localeCompare(b.name,'pt-BR'));visibleCount+=tasks.length;
      const cards=tasks.map(task=>{const consultation=taskIsConsultation(task),result=blockStatusOf(task),completed=!consultation&&(task.kind==='block'?Boolean(result):task.done),kind=consultation?'Consulta':task.kind==='block'?`Bloco · ${blockStatusLabel(result)}`:taskFrequencyLabel(task.frequency);return `<button type="button" class="action-calendar-item task-calendar-item${completed?' is-complete':''}" style="--action-color:${escapeHTML(task.color||'#87aaa2')}" data-open-task="${escapeHTML(task.taskId)}" data-task-calendar-task-date="${key}"><span aria-hidden="true">${escapeHTML(task.icon||'✓')}</span><span>${escapeHTML(task.name)}<small>${escapeHTML(kind)}</small></span></button>`;}).join('');
      return `<div class="action-calendar-day task-calendar-day${date.getMonth()!==month-1?' is-outside':''}${key===isoToday()?' is-today':''}"><div class="action-calendar-day-head"><button type="button" class="task-calendar-day-link" data-task-calendar-date="${key}" aria-label="Abrir tarefas de ${escapeHTML(fmtDate(key))}">${date.getDate()}</button></div><div class="action-calendar-items">${cards}</div></div>`;
    }).join('');
    $('#task-calendar-grid').innerHTML=`<div class="action-calendar-scroll"><div class="action-calendar">${heads}${cells}</div></div>`;
    $('#task-calendar-filter-count').textContent=(frequencyFilter||kindFilter)?`${visibleCount} de ${totalCount} ${totalCount===1?'item no calendário':'itens no calendário'}`:'';
  }

    return {
      taskWeekSnapshot,
      renderTaskWeekly,
      renderTaskMonthly,
      renderTaskAnnual,
      renderTaskCalendar,
    };
  }

  return { createTasksViews };
});
