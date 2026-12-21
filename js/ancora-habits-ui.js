/*
 * Interface de hábitos: visão semanal, detalhe mensal, quantidade e marcações.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraHabitsUI = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createHabitsUI(deps) {
    const {
      getActiveHabitId, setActiveHabitId, getActiveHabitProjectId, setActiveHabitProjectId,
      getSelectedHabitMonth, setSelectedHabitMonth, getSelectedHabitWeekDate,
      setSelectedHabitWeekDate, $, isoToday, stamp, uid, fmtDate, escapeHTML, weekDates, safeDate,
      toast, saveLocal, projectList, projectAreaColor, projectMonthKey, projectMonthState,
      projectMonthClosed, projectMonthEverClosed, projectFrequencyLabel, findProjectTask,
      taskIsHabit, taskIsQuantityHabit, taskStatusForMonth, taskProgressForMonth,
      canRecalculateTaskHistory, PROJECT_EXCLUDED_STATUSES, isStandByProgressMonth,
      projectMonthFrozen, activeHabits, habitMonthStats, habitConsistencyStats, habitProgress,
      habitDoneOn, habitTargetOf, habitUnitOf, habitQuantityTargetOf, habitQuantityTargetLabel,
      habitQuantityPeriodShort, habitAmountLabel, habitQuantityAmount, habitQuantityDailyTarget,
      habitQuantityWeekStats, defaultHabitTarget, openProjectTaskDialog,
      updateProjectTaskRecurrence, renderProjects, renderPlanner, renderWeekly, renderMonthly,
    } = deps;

  function habitConsistencyBadge(task,endMonthKey=isoToday().slice(0,7),options={}){
    if(!taskIsHabit(task))return '';
    const stats=habitConsistencyStats(task,endMonthKey);
    if(stats.percent===null)return '';
    const projectUse=PROJECT_EXCLUDED_STATUSES.has(taskStatusForMonth(task,endMonthKey))?'No projeto, a atividade fica fora do cálculo por status final.':isStandByProgressMonth(task,endMonthKey)?'No projeto, prevalece o valor herdado do Stand-by neste mês.':projectMonthFrozen(endMonthKey)?'No projeto, o mês fechado usa o snapshot salvo (ou “—” se não houver).':'Usado no cálculo do projeto.',value=Number.isFinite(options.precision)?stats.percent.toFixed(options.precision).replace('.',','):String(Math.round(stats.percent));
    return `<span class="habit-consistency" title="${escapeHTML(`${stats.detail} ${projectUse}`)}">3m ${value}%</span>`;
  }
  function openHabitQuantityDialog(taskId,projectId,date){
    const{project,task}=findProjectTask(projectId,taskId);
    if(!project||!task||!taskIsQuantityHabit(task)||date>isoToday())return;
    if(projectMonthClosed(date.slice(0,7))){toast('Mês fechado. Reabra o mês na aba Progresso para alterar as marcações.');return;}
    if(task.startDate&&date<task.startDate){toast('Este hábito ainda não havia começado nesta data.');return;}
    const amount=habitQuantityAmount(task,date),unit=habitUnitOf(task),dailyTarget=habitQuantityDailyTarget(task,date.slice(0,7));
    $('#habit-quantity-task').value=task.id;$('#habit-quantity-project').value=project.id;$('#habit-quantity-date').value=date;
    $('#habit-quantity-title').textContent=`Quantidade em ${fmtDate(date,{day:'2-digit',month:'long',year:'numeric'})}`;
    $('#habit-quantity-hint').textContent=`${task.title} · ${habitQuantityTargetLabel(task)} · meta diária ${habitAmountLabel(dailyTarget,unit)}`;
    $('#habit-quantity-unit-label').textContent=unit;
    $('#habit-quantity-amount').value=amount>0?String(amount):'';
    $('#habit-quantity-clear').classList.toggle('hidden',amount<=0);
    const dialog=$('#habit-quantity-dialog');if(!dialog.open)dialog.showModal();
    setTimeout(()=>$('#habit-quantity-amount')?.focus(),0);
  }
  function commitHabitQuantity(task,project,date,amount){
    if(!task||!project)return false;
    if(projectMonthClosed(date.slice(0,7))){toast('Mês fechado. Reabra o mês na aba Progresso para alterar as marcações.');return false;}
    const existing=(task.occurrences||[]).find(item=>item.date===date),dailyTarget=habitQuantityDailyTarget(task,date.slice(0,7));
    task.occurrences=(task.occurrences||[]).filter(item=>item.date!==date);
    if(amount>0)task.occurrences.push({...existing,id:existing?.id||uid(),date,expectedDate:existing?.expectedDate||date,period:projectMonthKey(date),amount,unit:habitUnitOf(task),result:'realized',progress:dailyTarget>0?Math.min(100,amount/dailyTarget*100):100,notes:existing?.notes||'',updatedAt:stamp()});
    const historyPeriod=projectMonthKey(date);if(canRecalculateTaskHistory(historyPeriod))delete task.history[historyPeriod];
    task.updatedAt=stamp();project.updatedAt=stamp();saveLocal();renderProjects();renderPlanner();renderWeekly();renderMonthly();if($('#habit-detail-dialog')?.open)renderHabitDetail();
    return true;
  }
  function saveHabitQuantity(event){
    event.preventDefault();
    const taskId=$('#habit-quantity-task').value,projectId=$('#habit-quantity-project').value,date=$('#habit-quantity-date').value,raw=String($('#habit-quantity-amount').value||'').trim().replace(',','.'),amount=Number(raw);
    const{project,task}=findProjectTask(projectId,taskId);
    if(!task||!project)return;
    const value=Number.isFinite(amount)&&amount>0?amount:0;
    if(commitHabitQuantity(task,project,date,value)){$('#habit-quantity-dialog').close();toast(value>0?'Quantidade registrada.':'Registro removido.');}
  }
  function toggleHabitDate(projectId,taskId,date){
    const{project,task}=findProjectTask(projectId,taskId);if(!task||!taskIsHabit(task)||date>isoToday())return;if(projectMonthClosed(date.slice(0,7))){toast('Mês fechado. Reabra o mês na aba Progresso para alterar as marcações.');return;}if(task.startDate&&date<task.startDate){toast('Este hábito ainda não havia começado nesta data.');return;}
    if(taskIsQuantityHabit(task)){openHabitQuantityDialog(task.id,project.id,date);return;}
    const matches=(task.occurrences||[]).filter(item=>item.date===date),wasDone=matches.some(item=>item.result==='realized');
    if(wasDone){task.occurrences=(task.occurrences||[]).filter(item=>item.date!==date);}
    else if(matches.length){for(const item of matches){item.result='realized';item.progress=100;item.expectedDate=item.expectedDate||date;item.updatedAt=stamp();}}
    else task.occurrences.push({id:uid(),date,expectedDate:date,period:projectMonthKey(date),result:'realized',progress:100,notes:'',updatedAt:stamp()});
    const historyPeriod=projectMonthKey(date);if(canRecalculateTaskHistory(historyPeriod))delete task.history[historyPeriod];
    task.updatedAt=stamp();project.updatedAt=stamp();saveLocal();renderProjects();renderPlanner();renderWeekly();renderMonthly();if($('#habit-detail-dialog')?.open)renderHabitDetail();toast(wasDone?'Hábito desmarcado.':'Hábito marcado.');
  }
  function renderHabitsView(){
    const dates=weekDates(getSelectedHabitWeekDate()),habits=activeHabits(),monthKey=getSelectedHabitWeekDate().slice(0,7),monthLabel=fmtDate(`${monthKey}-01`,{month:'long',year:'numeric'});
    const nav=`<div class="habit-screen-head"><div class="habit-week-nav"><button type="button" class="secondary-button compact-button" data-habit-week-shift="-1" aria-label="Semana anterior">‹</button><h3>${escapeHTML(fmtDate(dates[0],{day:'numeric',month:'short'}))} a ${escapeHTML(fmtDate(dates[6],{day:'numeric',month:'short',year:'numeric'}))}</h3><button type="button" class="secondary-button compact-button" data-habit-week-shift="1" aria-label="Próxima semana">›</button><button type="button" class="text-button" data-habit-week-today>Hoje</button></div><button type="button" class="primary-button" data-add-habit>＋ Novo hábito</button></div>`;
    if(!habits.length)return `${nav}<div class="empty-state"><span>↻</span><h3>Nenhum hábito em andamento</h3><p>Crie uma atividade do tipo Hábito para acompanhar as marcações do mês.</p><button type="button" class="primary-button" data-add-habit>＋ Novo hábito</button></div>`;
    const dayHeaders=dates.map(date=>`<th><span>${escapeHTML(fmtDate(date,{weekday:'short'}))}</span><b>${escapeHTML(fmtDate(date,{day:'numeric'}))}</b></th>`).join('');
    const hasQuantity=habits.some(({task})=>taskIsQuantityHabit(task));
    const rows=habits.map(({project,task})=>{
      const quantity=taskIsQuantityHabit(task),unit=habitUnitOf(task),progress=habitProgress(task,monthKey),storedPercent=taskProgressForMonth(task,monthKey),consistency=habitConsistencyStats(task),futureMonth=monthKey>isoToday().slice(0,7),weekStats=quantity?habitQuantityWeekStats(task,dates):null,dailyTarget=quantity?habitQuantityDailyTarget(task,monthKey):0,cells=dates.map(date=>{
        const future=date>isoToday(),beforeStart=Boolean(task.startDate&&date<task.startDate),locked=projectMonthClosed(date.slice(0,7));
        if(future||beforeStart)return '<td><span class="habit-cell is-off">·</span></td>';
        if(quantity){
          const amount=habitQuantityAmount(task,date),met=amount>=dailyTarget&&amount>0,label=`${amount>0?'Editar':'Registrar'} ${task.title} em ${fmtDate(date)}`,title=`${habitAmountLabel(amount,unit)} · meta diária ${habitAmountLabel(dailyTarget,unit)}`;
          return `<td><button type="button" class="habit-cell is-quantity${amount>0?(met?' is-met':' is-below'):' is-zero'}${locked?' is-locked':''}" data-toggle-habit="${escapeHTML(task.id)}" data-habit-project="${escapeHTML(project.id)}" data-habit-date="${date}" ${locked?'disabled':''} title="${escapeHTML(locked?'Mês fechado: reabra o mês na aba Progresso para editar.':title)}" aria-label="${escapeHTML(label)}">${amount>0?escapeHTML(habitAmountLabel(amount)):'0'}</button></td>`;
        }
        const done=habitDoneOn(task,date),label=`${done?'Desmarcar':'Marcar'} ${task.title} em ${fmtDate(date)}`;
        return `<td><button type="button" class="habit-cell ${done?'is-done':'is-missed'}${locked?' is-locked':''}" data-toggle-habit="${escapeHTML(task.id)}" data-habit-project="${escapeHTML(project.id)}" data-habit-date="${date}" ${locked?'disabled':''} title="${locked?'Mês fechado: reabra o mês na aba Progresso para editar.':''}" aria-label="${escapeHTML(label)}">${done?'✓':'×'}</button></td>`;
      }).join('');
      const weekCell=hasQuantity?`<td class="habit-progress habit-week-cell"><b>${quantity&&weekStats.percent!==null?`${Math.round(weekStats.percent)}%`:'—'}</b><small>${quantity?`${escapeHTML(habitAmountLabel(weekStats.amount))} / ${escapeHTML(habitAmountLabel(weekStats.expected))} ${escapeHTML(unit)}`:'—'}</small></td>`:'';
      const monthCell=quantity?`<td class="habit-progress" title="${escapeHTML(futureMonth?'Mês futuro: previsão do progresso global':'Aderência do mês')}"><b>${storedPercent===null?'—':`${Math.round(storedPercent)}%`}</b><small>${futureMonth?'previsão':progress.expectedAmount>0?`${escapeHTML(habitAmountLabel(progress.amount))} / ${escapeHTML(habitAmountLabel(progress.expectedAmount))} ${escapeHTML(unit)}`:'sem esperado'}</small></td>`:`<td class="habit-progress" title="${futureMonth?'Mês futuro: previsão do progresso global':''}"><b>${storedPercent===null?'—':`${Math.round(storedPercent)}%`}</b><small>${futureMonth?'previsão':progress.expected?`${progress.done}/${progress.expected}${progress.prorated?' até hoje':''}`:'sem esperado'}</small></td>`;
      return `<tr class="habit-row" style="--habit-color:${escapeHTML(projectAreaColor(project))}"><th scope="row"><button type="button" class="habit-name" data-open-habit="${escapeHTML(task.id)}" data-open-habit-month="${monthKey}" data-project-id="${escapeHTML(project.id)}" title="Abrir a tela do hábito"><span aria-hidden="true">${escapeHTML(task.icon||'↻')}</span><strong>${escapeHTML(task.title)}</strong><small>${escapeHTML(project.title)}</small></button></th>${cells}${weekCell}${monthCell}<td class="habit-consistency-cell" title="${escapeHTML(consistency.detail)}"><b>${consistency.percent===null?'—':`${Math.round(consistency.percent)}%`}</b><small>${consistency.monthsUsed?`${consistency.monthsUsed} ${consistency.monthsUsed===1?'mês':'meses'}`:'sem medição'}</small></td></tr>`;
    }).join('');
    return `${nav}<p class="habit-screen-month">${escapeHTML(monthLabel)} · ${habits.length} ${habits.length===1?'hábito em andamento':'hábitos em andamento'} · Clique no nome do hábito para abrir o mês completo e preencher dias passados. Clique nos dias para marcar ou registrar a quantidade; dias futuros e meses fechados ficam bloqueados. Mês = aderência até hoje; em meses futuros, a coluna Mês mostra a previsão do progresso global. Consistência 3m = pesos 3/2/1 (mês atual, anterior e retrasado), sempre a partir do mês atual.</p><div class="habit-screen-scroll"><table class="habit-table"><thead><tr><th scope="col">Hábito</th>${dayHeaders}${hasQuantity?'<th scope="col">Semana</th>':''}<th scope="col">Mês</th><th scope="col">Consistência 3m</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function openHabitDetail(taskId,projectId,month){
    const{project,task}=findProjectTask(projectId,taskId);
    if(!project||!task||!taskIsHabit(task))return;
    setActiveHabitId(task.id);setActiveHabitProjectId(project.id);
    const wanted=String(month||'').slice(0,7);
    setSelectedHabitMonth(/^\d{4}-\d{2}$/.test(wanted)?wanted:isoToday().slice(0,7));
    renderHabitDetail();
    const dialog=$('#habit-detail-dialog');if(!dialog.open)dialog.showModal();
  }
  function renderHabitDetail(){
    const dialog=$('#habit-detail-dialog');if(!dialog)return;
    const{project,task}=findProjectTask(getActiveHabitProjectId(),getActiveHabitId());
    if(!project||!task||!taskIsHabit(task)){if(dialog.open)dialog.close();return;}
    const current=isoToday().slice(0,7),monthKey=/^\d{4}-\d{2}$/.test(getSelectedHabitMonth())?getSelectedHabitMonth():current;setSelectedHabitMonth(monthKey);
    const isCurrentMonth=monthKey===current,future=monthKey>current,stats=habitMonthStats(task,monthKey),consistency=habitConsistencyStats(task,monthKey),target=habitTargetOf(task),monthState=projectMonthState(monthKey),quantity=taskIsQuantityHabit(task),unit=habitUnitOf(task),quantityTarget=habitQuantityTargetOf(task),quantityTargetLabel=habitQuantityTargetLabel(task),monthClosed=projectMonthClosed(monthKey);
    const monthLabel=fmtDate(`${monthKey}-01`,{month:'long',year:'numeric'}),percent=stats.percent===null?'—':`${Math.round(stats.percent)}%`,consistencyPercent=consistency.percent===null?'—':`${Math.round(consistency.percent)}%`,expectedValue=future||stats.expected<=0?'—':String(stats.expected),expectedNote=future?'mês futuro':stats.expected<=0?'sem esperado':stats.prorated?(isCurrentMonth?'até hoje':'mês parcial'):'no mês';
    dialog.style.setProperty('--habit-color',projectAreaColor(project));
    $('#habit-detail-eyebrow').textContent=`HÁBITO · ${project.title}`;
    $('#habit-detail-title').textContent=`${task.icon||'↻'} ${task.title}`;
    $('#habit-detail-meta').textContent=[project.title,task.status||'Em andamento',quantity?quantityTargetLabel:projectFrequencyLabel(task.frequency),task.startDate?`Início ${fmtDate(task.startDate,{day:'2-digit',month:'short',year:'numeric'})}`:''].filter(Boolean).join(' · ');
    $('#habit-detail-month').value=monthKey;
    $('#habit-detail-month-state').textContent=[isCurrentMonth?'Mês atual':future?'Mês futuro':'Mês passado',monthState.key==='closed'?'projeto fechado':monthState.key==='ever-closed'?'projeto já fechado':monthState.key==='reopened'?'reaberto':''].filter(Boolean).join(' · ');
    const consistencyNote=consistency.monthsUsed?`${consistency.monthsUsed} ${consistency.monthsUsed===1?'mês':'meses'}`:'sem medição';
    if(quantity){
      const targetValue=habitAmountLabel(quantityTarget),expectedAmount=stats.expectedAmount>0?habitAmountLabel(stats.expectedAmount):'—',recorded=habitAmountLabel(stats.amount),periodShort=habitQuantityPeriodShort(task);
      $('#habit-detail-summary').innerHTML=`<div class="habit-detail-stat is-primary"><span>Meta</span><strong>${escapeHTML(targetValue)}</strong><small>${escapeHTML(`${unit}/${periodShort}`)}</small></div><div class="habit-detail-stat"><span>Esperado até momento</span><strong>${escapeHTML(expectedAmount)}</strong><small>${escapeHTML(`${unit} · ${expectedNote}`)}</small></div><div class="habit-detail-stat"><span>Registrado</span><strong>${escapeHTML(recorded)}</strong><small>${escapeHTML(future?'mês futuro':stats.expectedAmount>0?`${unit} · de ${expectedAmount}`:`${unit} · sem esperado`)}</small></div><div class="habit-detail-stat"><span>Aderência</span><strong>${percent}</strong><small>${escapeHTML(`${recorded} ÷ ${stats.expectedAmount>0?expectedAmount:'—'} ${unit}`)}</small></div><div class="habit-detail-stat"><span>Consistência 3m</span><strong>${consistencyPercent}</strong><small>${consistencyNote}</small></div>`;
    }else{
      $('#habit-detail-summary').innerHTML=`<div class="habit-detail-stat is-primary"><span>Esperado mensal</span><strong>${target}</strong><small>marcações no mês</small></div><div class="habit-detail-stat"><span>Esperado mensal até momento</span><strong>${expectedValue}</strong><small>${expectedNote}</small></div><div class="habit-detail-stat"><span>Marcadas</span><strong>${stats.done}</strong><small>${future?'mês futuro':stats.expected?`de ${stats.expected}`:'sem esperado'}</small></div><div class="habit-detail-stat"><span>Aderência</span><strong>${percent}</strong><small>${stats.done} ÷ ${stats.expected||'—'}</small></div><div class="habit-detail-stat"><span>Consistência 3m</span><strong>${consistencyPercent}</strong><small>${consistencyNote}</small></div>`;
    }
    $('#habit-detail-hint').textContent=(quantity?[`Clique nos dias para registrar a quantidade.`,`Meta: ${quantityTargetLabel}.`,future?'Mês futuro: os dias ficam bloqueados.':`Mês de ${monthLabel}.`]:[`Clique nos dias para marcar ou desmarcar.`,`Esperado mensal: ${target} marcações.`,future?'Mês futuro: os dias ficam bloqueados.':`Mês de ${monthLabel}.`]).concat(projectMonthClosed(monthKey)||projectMonthEverClosed(monthKey)?['O mês do projeto já foi fechado: as marcações atualizam o hábito, mas não recalculam o snapshot do projeto.']:[]).join(' ');
    if(monthClosed)$('#habit-detail-hint').textContent='Mês fechado: para alterar as marcações, reabra o mês na aba Progresso.';
    const first=safeDate(`${monthKey}-01`),daysInMonth=new Date(Number(monthKey.slice(0,4)),Number(monthKey.slice(5,7)),0).getDate(),leading=(first.getDay()+6)%7,cells=[];
    for(let index=0;index<leading;index++)cells.push('<div class="habit-month-day is-empty" aria-hidden="true"></div>');
    for(let day=1;day<=daysInMonth;day++){
      const date=`${monthKey}-${String(day).padStart(2,'0')}`,today=date===isoToday(),dayFuture=date>isoToday(),beforeStart=Boolean(task.startDate&&date<task.startDate),off=dayFuture||beforeStart,locked=monthClosed,amount=quantity?habitQuantityAmount(task,date):0,dailyTarget=quantity?habitQuantityDailyTarget(task,monthKey):0,met=quantity&&amount>=dailyTarget&&amount>0,mark=quantity?(off?'·':amount>0?habitAmountLabel(amount):today?'·':'0'):(habitDoneOn(task,date)?'✓':off||today?'·':'×'),classes=quantity?`habit-month-day is-quantity${off?' is-off':''}${amount>0?(met?' is-met':' is-below'):' is-zero'}${today?' is-today':''}`:`habit-month-day${habitDoneOn(task,date)?' is-done':''}${off?' is-off':''}${!habitDoneOn(task,date)&&!off&&!today?' is-missed':''}${today?' is-today':''}`,label=quantity?`${amount>0?'Editar':'Registrar'} ${task.title} em ${fmtDate(date,{day:'2-digit',month:'long',year:'numeric'})}`:`${habitDoneOn(task,date)?'Desmarcar':'Marcar'} ${task.title} em ${fmtDate(date,{day:'2-digit',month:'long',year:'numeric'})}`;
      cells.push(off||locked?`<div class="${classes}${locked?' is-locked':''}"${locked?' title="Mês fechado: reabra o mês na aba Progresso para editar."':''}><span>${day}</span><small>${mark}</small></div>`:`<button type="button" class="${classes}" data-toggle-habit="${escapeHTML(task.id)}" data-habit-project="${escapeHTML(project.id)}" data-habit-date="${date}" aria-pressed="${!quantity&&habitDoneOn(task,date)?'true':'false'}" aria-label="${escapeHTML(label)}"><span>${day}</span><small>${mark}</small></button>`);
    }
    while(cells.length%7)cells.push('<div class="habit-month-day is-empty" aria-hidden="true"></div>');
    $('#habit-detail-calendar').innerHTML=`<div class="habit-month-grid"><div class="habit-month-weekday">Seg</div><div class="habit-month-weekday">Ter</div><div class="habit-month-weekday">Qua</div><div class="habit-month-weekday">Qui</div><div class="habit-month-weekday">Sex</div><div class="habit-month-weekday">Sáb</div><div class="habit-month-weekday">Dom</div>${cells.join('')}</div>`;
  }
  function openNewHabitDialog(){const project=projectList()[0];if(!project){toast('Crie um projeto primeiro.');return;}openProjectTaskDialog('',project.id);$('#project-task-type').value='Hábito';$('#project-task-habit-tracking').value='check';$('#project-task-habit-unit').value='vezes';$('#project-task-habit-quantity-target').value=1;$('#project-task-habit-quantity-period').value='day';$('#project-task-recurring').value='yes';$('#project-task-frequency').value='daily';$('#project-task-habit-target').value=defaultHabitTarget('daily');$('#project-task-start').value=isoToday();$('#project-task-dialog-title').textContent='Novo hábito';updateProjectTaskRecurrence();$('#project-task-title').focus();}

    return {
      habitConsistencyBadge,
      openHabitQuantityDialog,
      commitHabitQuantity,
      saveHabitQuantity,
      toggleHabitDate,
      renderHabitsView,
      openHabitDetail,
      renderHabitDetail,
      openNewHabitDialog,
    };
  }

  return { createHabitsUI };
});
