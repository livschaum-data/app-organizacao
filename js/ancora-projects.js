/*
 * Projetos e hábitos: progresso, histórico, Gantt, calendário, diálogos e fechamento de mês.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraProjects = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createProjects(deps) {
    const {
      getState, getProjectViewState, setProjectViewState, getSelectedProjectHistoryId,
      setSelectedProjectHistoryId, getProjectMonthEditMode, setProjectMonthEditMode,
      getSelectedProjectCalendarMonth, setSelectedProjectCalendarMonth,
      getSelectedProjectMonth, setSelectedProjectMonth, getActiveProjectId, setActiveProjectId,
      getProjectMonthNoteTimer, setProjectMonthNoteTimer, getShowGanttTasks, setShowGanttTasks,
      getGanttGroup, setGanttGroup, getProjectGanttScrollLeft, setProjectGanttScrollLeft,
      getActiveProjectTaskId, setActiveProjectTaskId, getActiveProjectTaskProjectId,
      setActiveProjectTaskProjectId, getSelectedProjectActivityMonth,
      setSelectedProjectActivityMonth, expandedProjectTasks, projectHistoryEditTargets,
      projectHistorySnapshots, collapsedRecurringTasks, collapsedProjectHistory, projectNoteDirty,
      projectOpenNoteMonths, projectExtraNoteMonths, openProjects,
      $, $$, isoToday, stamp, uid, fmtDate, escapeHTML, safeDate, weekDates, monthWeekLabel,
      monthWeekRange, monthWeekMatches, setupTopScroll, releaseTopScrolls, toast, confirm,
      saveLocal, scheduleLocalSave, renderPlanner, renderWeekly, renderMonthly, renderTaskWeekly,
      renderHabitsView, renderHabitDetail, habitConsistencyBadge, taskIsHabit,
      taskIsQuantityHabit, defaultHabitTarget, habitQuantityDailyTarget, habitMonthStats,
      habitProgress, habitQuantityTargetLabel, habitConsistencyStats, habitHistoryPercent,
      habitMonthDetail, openHabitDetail, taskTypeIsHabit, buildWeekdayOptions,
      recurringMonthValues, progressAverage,
      actionAreaName, orderedActionAreas, areaNameKey, projectValue, progressLabel,
      projectStatusClass, statusIsFinal, shiftProgressMonth, progressMonthKeyValue, progressResult,
      progressMonthLabel, recurringTaskProgress, recurringWeightedValues,
      PROJECT_EXCLUDED_STATUSES, isStoredRecurringAutoValue, finalProgressResult,
      resolveCurrentProgress, resolveMonthProgress, resolveHistoryProgress, resolveProgress,
      taskProgress, projectProgress, projectTaskCalcResult, projectStatus, ownerEndDate,
      ownerStartDate, ownerStartPeriod, projectStartPeriod, ownerStartPeriodForExistence,
      ownerExistsInMonth, monthAfterCompletion, currentConcluidaMonth, completionPeriod,
      projectStatusForMonth, lastRecordedStatusAtOrBefore, statusForMonthOnClose,
      finalStatusForMonth, finalStatusProgress, ownerStatusForMonth, isStandByProgressMonth,
      standBySourceMonth, canRecalculateTaskHistory, completionEndDate, projectIsFinalized,
      taskStatusForMonth, taskProgressForMonth, taskHistoryValue, projectHistoryValue,
      recurringHistoryPercent, projectProgressForMonth, projectMonthPeriod, projectMonthClosed,
      lastClosedProjectMonth, projectMonthEverClosed, projectMonthFrozen, projectMonthFrozenDetail,
      projectCloseValue, taskCloseValue, TASK_FREQUENCY_LABELS, MONTHLY_TASK_FREQUENCIES,
      PROGRESS_ORIGIN_META, recurrenceNextDate, taskStartLabel, taskEndLabel, projectMonthKey,
      getProjectRecurrenceFilterSaved, setProjectRecurrenceFilterSaved,
    } = deps;

    const PROJECT_STATUS_OPTIONS = ['Em andamento','Stand-by','Concluída','Remodelada','Descartada'];
    const PROJECT_AREA_COLORS = ['#6657e8','#d58ca6','#73a47e','#e0a06e','#408a9a','#8e6fa3','#cc7b5b','#4f76b5','#7da44c','#b48c5a'];
    const projectScrollMemory = new Map();
    const HISTORY_STATUS_COLORS = {'concluida':'#2b812f','em-andamento':'#5b4bb7','stand-by':'#d98263','remodelada':'#96612c','descartada':'#8a4a40'};
    const PROJECT_OCCURRENCE_RESULT_LABELS = {realized:'Realizada',partial:'Parcial','not-realized':'Não realizada',skipped:'Ignorada',scheduled:'Pendente'};
    let projectChartSubject=null,projectChartTitle='',projectChartYear='',projectClosePreviewMonth='';
    function isImportedRecurrenceNote(note){return /^historico carregado dos prints/i.test(String(note||'').normalize('NFD').replace(/[\u0300-\u036f]/g,''));}

  function projectList(){return getState().projects.filter(project=>!project.deleted);}
  function projectAreaName(project){return project?actionAreaName(project):'';}
  function projectArea(project){return getState().actionAreas.find(area=>area.id===project?.areaId&&!area.deleted)||null;}
  function projectAreaColor(project){
    const area=projectArea(project),color=String(area?.color||'').toLowerCase();
    if(color&&color!=='#dcebe7'&&color!=='#e8e5dd')return color;
    const index=orderedActionAreas().findIndex(item=>item.id===project?.areaId);
    if(index>=0)return PROJECT_AREA_COLORS[index%PROJECT_AREA_COLORS.length];
    const name=area?.name||projectAreaName(project);
    return name?projectColorForArea(name):(project.color||'#6657e8');
  }
  function progressOriginBadge(result,options={}){
    if(!result||(result.value===null&&!options.showEmpty))return '';
    const meta=PROGRESS_ORIGIN_META[result.origin]||PROGRESS_ORIGIN_META.empty,label=options.compact&&result.origin==='empty'?'—':(options.short?meta.short:meta.label);
    return `<span class="progress-origin is-${escapeHTML(meta.tone)}${options.className?` ${options.className}`:''}" title="${escapeHTML(result.detail||meta.detail)}">${escapeHTML(label)}</span>`;
  }
  function projectMonthStatusTag(project,period){const status=projectStatusForMonth(project,period);if(!status)return'';return `<span class="project-status project-status-${projectStatusClass(status)} project-history-status" title="${escapeHTML(projectPeriodLabel(period))}: ${escapeHTML(status)}">${escapeHTML(status)}</span>`;}
  function projectStartLabel(project){const value=String(project?.startDate||'').slice(0,10);return value?fmtDate(value,{day:'2-digit',month:'2-digit',year:'numeric'}):'';}
  function projectEndLabel(project){const value=String(project?.endDate||'').slice(0,10);return value?fmtDate(value,{day:'2-digit',month:'2-digit',year:'numeric'}):'';}
  function taskMonthStatusTag(task,period){const status=taskStatusForMonth(task,period);if(!status)return'';return `<span class="project-status project-status-${projectStatusClass(status)} project-history-status" title="${escapeHTML(projectPeriodLabel(period))}: ${escapeHTML(status)}">${escapeHTML(status)}</span>`;}
  function historyStatusOptions(saved){return `<option value="">—</option>${PROJECT_STATUS_OPTIONS.map(item=>`<option value="${escapeHTML(item)}"${saved===item?' selected':''}>${escapeHTML(item)}</option>`).join('')}`;}
  function recurringChartBarColor(value){return value>=80?'#2b812f':value>=50?'#d9a441':'#c85b54';}
  function captureProjectScroll(){
    const content=$('#projects-content');if(!content)return;
    [...content.querySelectorAll('.action-list-scroll,.habit-screen-scroll,.project-gantt-scroll')].forEach((element,index)=>projectScrollMemory.set(`${element.className}:${index}`,element.scrollTop));
    const gantt=content.querySelector('.project-gantt-scroll');if(gantt)setProjectGanttScrollLeft(gantt.scrollLeft);
  }
  function restoreProjectScroll(){
    const content=$('#projects-content');if(!content)return;
    [...content.querySelectorAll('.action-list-scroll,.habit-screen-scroll,.project-gantt-scroll')].forEach((element,index)=>{const top=projectScrollMemory.get(`${element.className}:${index}`);if(top)element.scrollTop=top;});
    const gantt=content.querySelector('.project-gantt-scroll');if(gantt&&getProjectGanttScrollLeft())gantt.scrollLeft=getProjectGanttScrollLeft();
  }
  function projectProgressForView(project){return getProjectViewState()==='progress'?projectProgressForMonth(project,getSelectedProjectMonth()):projectProgress(project);}
  function markProjectMonthClosed(period,closed){
    if(!getState().closedProjectMonths||typeof getState().closedProjectMonths!=='object'||Array.isArray(getState().closedProjectMonths))getState().closedProjectMonths={};
    if(!getState().everClosedProjectMonths||typeof getState().everClosedProjectMonths!=='object'||Array.isArray(getState().everClosedProjectMonths))getState().everClosedProjectMonths={};
    if(closed){getState().closedProjectMonths[period]=true;getState().everClosedProjectMonths[period]=true;}
    else delete getState().closedProjectMonths[period];
    getState().closedProjectMonthsUpdatedAt=stamp();
  }
  function projectMonthState(monthKey=getSelectedProjectMonth()){const current=isoToday().slice(0,7),key=progressMonthKeyValue(monthKey);if(key>current)return{key:'forecast',label:'Previsão',title:'Mês futuro: previsão do progresso global; não é salvo no histórico e não pode ser fechado.'};if(projectMonthClosed(key))return{key:'closed',label:'Fechado',title:'Mês fechado; use Reabrir histórico para editar.'};if(projectMonthEverClosed(key))return key===current?{key:'reopened',label:'Reaberto',title:'Mês atual reaberto; volta a calcular pelas recorrências/hábitos.'}:{key:'ever-closed',label:'Já fechado',title:'Mês passado já fechado; usa valores manuais e não recalcula recorrências/hábitos.'};return{key:'open',label:'Aberto',title:'Mês aberto.'};}
  function projectMonthManualProgress(){return getProjectMonthEditMode()&&getSelectedProjectMonth()<isoToday().slice(0,7);}
  function closeProjectMonth(){
    if(getSelectedProjectMonth()>isoToday().slice(0,7)){toast('Meses futuros são apenas previsão e não podem ser fechados.');return;}
    const monthKey=getSelectedProjectMonth(),period=projectMonthPeriod(monthKey),past=monthKey<isoToday().slice(0,7);
    if(getProjectMonthEditMode()&&past){
      for(const project of projectList()){
        if(!ownerExistsInMonth(project,monthKey))continue;
        if(!project.statusHistory||typeof project.statusHistory!=='object'||Array.isArray(project.statusHistory))project.statusHistory={};
        project.statusHistory[period]=statusForMonthOnClose(project,monthKey);
        for(const task of project.tasks){if(task.deleted||!ownerExistsInMonth(task,monthKey))continue;if(!task.statusHistory||typeof task.statusHistory!=='object'||Array.isArray(task.statusHistory))task.statusHistory={};task.statusHistory[period]=statusForMonthOnClose(task,monthKey);task.updatedAt=stamp();}
        project.updatedAt=stamp();
      }
      setProjectMonthEditMode(false);markProjectMonthClosed(period,true);saveLocal();renderProjects();toast(`Fechamento de ${projectPeriodLabel(period)} salvo.`);return;
    }
    if(!getProjectMonthEditMode()&&projectMonthClosed(monthKey)){toast('Este mês já foi fechado. Use “Reabrir histórico” para editar.');return;}
    setProjectMonthEditMode(false);
    for(const project of projectList()){
      if(!ownerExistsInMonth(project,monthKey))continue;
      project.history[period]=projectCloseValue(project,monthKey);
      if(!project.statusHistory||typeof project.statusHistory!=='object'||Array.isArray(project.statusHistory))project.statusHistory={};
      project.statusHistory[period]=statusForMonthOnClose(project,monthKey);
      for(const task of project.tasks.filter(item=>!item.deleted&&ownerExistsInMonth(item,monthKey))){
        if(!task.statusHistory||typeof task.statusHistory!=='object'||Array.isArray(task.statusHistory))task.statusHistory={};
        task.statusHistory[period]=statusForMonthOnClose(task,monthKey);
        const final=finalStatusForMonth(task,monthKey);if(isStandByProgressMonth(task,monthKey)){const value=taskCloseValue(task,monthKey);if(value!==null)task.history[period]=value;}else if(final){const value=finalStatusProgress(task,final);if(value!==null)task.history[period]=value;}else if(monthKey===isoToday().slice(0,7)&&projectStatusClass(task.status)==='concluida'){task.history[period]=100;}else if(taskIsHabit(task)){const value=taskCloseValue(task,monthKey);if(value===null)delete task.history[period];else task.history[period]=value;}else if(monthKey===isoToday().slice(0,7)&&!projectMonthClosed(monthKey)&&task.recurring&&!taskIsHabit(task)){const value=taskCloseValue(task,monthKey);if(value===null)delete task.history[period];else task.history[period]=value;}else if(projectValue(task.history?.[period])===null){const value=taskCloseValue(task,monthKey);if(value!==null)task.history[period]=value;}
      }
      project.updatedAt=stamp();
    }
    markProjectMonthClosed(period,true);saveLocal();renderProjects();toast(`Mês de ${projectPeriodLabel(period)} fechado.`);
  }
  function reopenProjectMonthHistory(){
    if(!projectMonthClosed(getSelectedProjectMonth()))return;
    const monthKey=getSelectedProjectMonth(),period=projectMonthPeriod(monthKey);
    markProjectMonthClosed(period,false);
    if(monthKey>=isoToday().slice(0,7)){
      for(const project of projectList()){
        delete project.history[period];
        for(const task of project.tasks)delete task.history[period];
        project.updatedAt=stamp();
      }
      setProjectMonthEditMode(true);saveLocal();renderProjects();toast(`Mês de ${projectPeriodLabel(period)} reaberto: progresso automático e status editáveis.`);
      return;
    }
    setProjectMonthEditMode(true);saveLocal();renderProjects();toast(`Histórico de ${projectPeriodLabel(period)} reaberto para edição.`);
  }
  function progressInputValue(value){const number=Number(value);return value===null||value===undefined||value===''||!Number.isFinite(number)?'':Math.round(number);}
  function progressTrend(current,previous){
    if(current===null||current===undefined||previous===null||previous===undefined)return null;
    const delta=Math.round(Number(current))-Math.round(Number(previous));
    return {delta,direction:delta>0?'up':delta<0?'down':'flat'};
  }
  function progressTrendMarkup(current,previous,label=''){
    const trend=progressTrend(current,previous);
    if(!trend)return '';
    const detail=trend.direction==='flat'?`Manteve ${progressLabel(current)} em relação ao mês anterior (${progressLabel(previous)}).`:`${trend.direction==='up'?'Subiu':'Desceu'} ${Math.abs(trend.delta)} p.p. em relação ao mês anterior (${progressLabel(previous)} → ${progressLabel(current)}).`;
    return `<span class="progress-trend is-${trend.direction}" title="${escapeHTML(label?`${label}: ${detail}`:detail)}" aria-label="${escapeHTML(detail)}">${trend.direction==='up'?'↑':trend.direction==='down'?'↓':'→'}</span>`;
  }
  function recurringGlobalBadge(task,result){
    if(!task?.recurring||taskIsHabit(task))return '';
    const monthKey=progressMonthKeyValue(result?.monthKey||'');
    if(!/^\d{4}-\d{2}$/.test(monthKey)||projectMonthClosed(monthKey)||monthKey>=isoToday().slice(0,7))return '';
    const global=result.globalValue??recurringTaskProgress(task);
    if(global===null)return '';
    return `<span class="project-recurring-global" title="Mês: ${escapeHTML(progressLabel(result.value))} · Global ponderado: ${escapeHTML(progressLabel(global))}">global ${escapeHTML(progressLabel(global))}</span>`;
  }
  function progressToneClass(value){const numeric=value===null||value===undefined?null:Number(value);return numeric===null||!Number.isFinite(numeric)?'progress-tone-empty':numeric<50?'progress-tone-low':numeric<80?'progress-tone-mid':'progress-tone-high';}
  function historyValueLabel(value){return value===null?'<span class="project-history-empty" title="Sem medição">—</span>':progressLabel(value);}
  function projectFrequencyLabel(frequency){return TASK_FREQUENCY_LABELS[frequency]||'Recorrente';}
  function projectPeriodLabel(period){return /^\d{6}$/.test(period)?new Intl.DateTimeFormat('pt-BR',{month:'short',year:'numeric'}).format(new Date(Number(period.slice(0,4)),Number(period.slice(4,6))-1,1)):period;}
  function projectColorForArea(area){let hash=0;for(const char of String(area||''))hash=(hash*31+char.charCodeAt(0))>>>0;return PROJECT_AREA_COLORS[hash%PROJECT_AREA_COLORS.length];}
  function renderProjectFilters(){
    const area=$('#project-filter-area'),selected=area.value,areas=orderedActionAreas(),seen=new Set(),unique=areas.filter(item=>{const key=areaNameKey(item.name);if(seen.has(key))return false;seen.add(key);return true;});
    const selectedArea=areas.find(item=>item.id===selected),selectedKey=selectedArea?areaNameKey(selectedArea.name):'';
    area.innerHTML='<option value="">Todas</option>'+unique.map(item=>`<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)}</option>`).join('');
    const matched=selectedArea?unique.find(item=>item.id===selected||areaNameKey(item.name)===selectedKey):null;
    area.value=matched?.id||'';
  }
  function projectMatchesProgress(value,filter){if(!filter)return true;if(filter==='missing')return value===null;if(value===null)return false;if(filter==='100')return Math.round(value)===100;const [min,max]=filter.split('-').map(Number);return value>=min&&value<=max;}
  function projectTaskTypeMatches(taskType,filter){if(!filter)return true;const value=String(taskType||'').trim();if(value===filter)return true;return !filter.includes('/')&&value.split('/').map(part=>part.trim()).includes(filter);}
  function filteredProjects(){
    const area=$('#project-filter-area').value,status=$('#project-filter-status').value,type=$('#project-filter-type').value,recurring=$('#project-filter-recurring').value,year=Number($('#project-filter-year').value)||0,progressFilter=$('#project-filter-progress').value,search=$('#project-filter-search').value.trim().toLocaleLowerCase('pt-BR'),sort=$('#project-sort').value;
    const filtered=projectList().filter(project=>{const tasks=project.tasks.filter(task=>!task.deleted),matchingTask=tasks.some(task=>(!type||projectTaskTypeMatches(task.type,type))&&(!recurring||(recurring==='yes')===task.recurring)),viewStatus=getProjectViewState()==='progress'?projectStatusForMonth(project,getSelectedProjectMonth()):projectStatus(project);return(!area||project.areaId===area)&&(!status||viewStatus===status)&&(!type&&!recurring||matchingTask)&&(!year||[project.startDate,project.endDate].some(date=>String(date||'').startsWith(String(year))))&&projectMatchesProgress(projectProgressForView(project),progressFilter)&&(!search||[project.code,project.title,project.description,projectAreaName(project),...tasks.flatMap(task=>[task.code,task.title,task.description,task.notes])].some(value=>String(value||'').toLocaleLowerCase('pt-BR').includes(search)));});
    return filtered.sort((a,b)=>sort==='title'?a.title.localeCompare(b.title,'pt-BR'):sort==='progress-desc'?(projectProgressForView(b)??-1)-(projectProgressForView(a)??-1):sort==='progress-asc'?(projectProgressForView(a)??101)-(projectProgressForView(b)??101):sort==='updated'?(b.updatedAt||'').localeCompare(a.updatedAt||''):(String(a.code||'').localeCompare(String(b.code||''),'pt-BR',{numeric:true})||(a.order??0)-(b.order??0)));
  }
  function projectTasksForView(project){
    const type=$('#project-filter-type')?.value||'',recurring=$('#project-filter-recurring')?.value||'';
    return (project.tasks||[]).filter(task=>!task.deleted&&(!type||projectTaskTypeMatches(task.type,type))&&(!recurring||(recurring==='yes')===task.recurring));
  }
  function projectTaskRow(project,task,index,total){
    const progressResult=resolveProgress(task,{mode:'month',monthKey:getSelectedProjectMonth()}),progress=progressResult.value,currentMonth=getSelectedProjectMonth()===isoToday().slice(0,7),futureMonth=getSelectedProjectMonth()>isoToday().slice(0,7),status=taskStatusForMonth(task,getSelectedProjectMonth()),done=status==='Concluída',quantity=taskIsQuantityHabit(task),excluded=PROJECT_EXCLUDED_STATUSES.has(status),habit=taskIsHabit(task),accentColor=habit?projectAreaColor(project):(task.color||project.color||'#6657e8'),period=projectMonthPeriod(),monthClosed=projectMonthClosed(getSelectedProjectMonth()), startLabel=taskStartLabel(task),endLabel=taskEndLabel(task),autoProgress=habit||task.recurring,autoCompleted=monthAfterCompletion(task,getSelectedProjectMonth())||currentConcluidaMonth(task,getSelectedProjectMonth()),standBy=isStandByProgressMonth(task,getSelectedProjectMonth()),progressDisabled=autoProgress||autoCompleted||standBy||!currentMonth||monthClosed,progressTitle=futureMonth?'Mês futuro: previsão do progresso global, não editável.':autoCompleted?'Atividade encerrada: meses após o fim são automáticos.':standBy?'Stand-by: usa o valor herdado do mês anterior; não editável.':autoProgress?(habit?'Calculado pelas marcações do hábito no mês':'Calculado pelas ocorrências da recorrência'):monthClosed?'Mês fechado. Use Reabrir histórico para editar o progresso salvo.':!currentMonth?'Progresso registrado no mês selecionado':'';return `<div class="project-task-wrap"><div class="project-task-row${done?' is-done':''}${excluded?' is-excluded':''}${habit?' is-habit':''}"${habit?` style="--habit-color:${escapeHTML(projectAreaColor(project))}"`:''}>${quantity?`<span class="project-task-check is-quantity" title="Hábito quantitativo: registre na tela do hábito" aria-hidden="true">Σ</span>`:`<button type="button" class="project-task-check${habit&&done?' is-habit-done':''}" ${currentMonth&&!monthClosed?'':'disabled'} data-toggle-project-task="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" aria-label="${done?'Reabrir':'Concluir'} ${escapeHTML(task.title)}">${done?'✓':''}</button>`}<span class="project-task-icon" style="color:${escapeHTML(accentColor)}">${escapeHTML(task.icon||'▰')}</span><button type="button" class="project-task-name" data-task-chart="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" title="Abrir evolução de ${escapeHTML(task.title)}"><span class="project-task-name-head"><small class="project-task-code">${escapeHTML(task.code||'')}</small><span class="project-task-tags"><span class="project-task-type">${escapeHTML(task.type||'Tarefa')}</span>${task.recurring?`<span class="project-task-frequency">${escapeHTML(projectFrequencyLabel(task.frequency))}</span>`:''}</span></span><span class="project-task-title-row"><span class="project-task-title">${escapeHTML(task.title)}</span>${status?`<span class="project-task-status is-${projectStatusClass(status)}">${escapeHTML(status)}</span>${progressTrendMarkup(progress,resolveProgress(task,{mode:'month',monthKey:shiftProgressMonth(getSelectedProjectMonth(),-1)}).value,task.title)}`:''}</span>${startLabel||endLabel?`<small class="project-task-dates">${startLabel?`Início ${escapeHTML(startLabel)}`:''}${startLabel&&endLabel?' · ':''}${endLabel?`Fim ${escapeHTML(endLabel)}`:''}</small>`:''}${task.description?`<small class="project-task-description">${escapeHTML(task.description)}</small>`:''}</button><div class="project-task-progress-cell"><div class="project-list-progress"><span class="${progressToneClass(progress)}" style="width:${progress??0}%"></span></div>${getProjectMonthEditMode()?`<select class="project-task-status-input" data-task-status-history="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" data-history-period="${period}" aria-label="Status salvo de ${escapeHTML(task.title)}" ${autoCompleted?'disabled title="Atividade encerrada: meses após o fim são automáticos."':''}>${['Em andamento','Stand-by','Concluída','Remodelada','Descartada'].map(item=>`<option${status===item?' selected':''}>${escapeHTML(item)}</option>`).join('')}</select>`:''}${projectMonthManualProgress()?`<input type="number" min="0" max="100" step="1" value="${taskHistoryValue(task,period)??''}" data-project-history-progress="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" data-history-period="${period}" aria-label="Progresso salvo de ${escapeHTML(task.title)}" ${autoCompleted?'disabled title="Atividade encerrada: meses após o fim são automáticos."':''}>`:`<input type="number" min="0" max="100" step="1" value="${progress===null?'':Math.round(progress)}" data-project-progress="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" aria-label="Progresso de ${escapeHTML(task.title)}" ${progressDisabled?`disabled title="${escapeHTML(progressTitle)}"`:''}>`}<em>${progress===null?'—':'%'}</em>${progressOriginBadge(progressResult,{showEmpty:true})}${recurringGlobalBadge(task,progressResult)}${habit&&!futureMonth?habitConsistencyBadge(task,getSelectedProjectMonth()):''}</div><div class="project-row-actions">${task.recurring&&!habit?`<button type="button" class="project-task-occurrence" data-project-occurrence="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" aria-label="Registrar ocorrência de ${escapeHTML(task.title)}" title="Registrar ocorrência">↻</button>`:''}<button type="button" data-move-project-task="up" data-project-id="${escapeHTML(project.id)}" data-project-task-id="${escapeHTML(task.id)}" ${index===0?'disabled':''} aria-label="Mover para cima">↑</button><button type="button" data-move-project-task="down" data-project-id="${escapeHTML(project.id)}" data-project-task-id="${escapeHTML(task.id)}" ${index===total-1?'disabled':''} aria-label="Mover para baixo">↓</button><button type="button" class="small-edit" data-edit-project-task="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}">Editar</button></div></div></div>`;
  }
  function projectCard(project){
    const progressResult=resolveProgress(project,{mode:'month',monthKey:getSelectedProjectMonth()}),progress=progressResult.value,status=projectStatusForMonth(project,getSelectedProjectMonth()),tasks=projectTasksForView(project).sort((a,b)=>(a.order??0)-(b.order??0)),open=openProjects.has(project.id),areaColor=projectAreaColor(project),period=projectMonthPeriod(),historyValue=projectHistoryValue(project,period),autoCompleted=monthAfterCompletion(project,getSelectedProjectMonth())||currentConcluidaMonth(project,getSelectedProjectMonth()),standBy=isStandByProgressMonth(project,getSelectedProjectMonth()),finalized=statusIsFinal(status),startLabel=projectStartLabel(project),endLabel=projectEndLabel(project);return `<article class="project-card${open?' is-open':''}" style="--project-color:${escapeHTML(areaColor)}" data-project-id="${escapeHTML(project.id)}"><div class="project-card-head"><button type="button" class="project-expand" data-toggle-project="${escapeHTML(project.id)}" aria-expanded="${open}" aria-label="${open?'Recolher':'Expandir'} ${escapeHTML(project.title)}">${open?'▾':'▸'}</button><span class="project-icon">${escapeHTML(project.icon||'◈')}</span><button type="button" class="project-card-title" data-open-project="${escapeHTML(project.id)}" title="Abrir projeto"><strong><span>P${escapeHTML(project.code||'')}</span> ${escapeHTML(project.title)} ${status?`<span class="project-card-status is-${projectStatusClass(status)}">${escapeHTML(status)}</span>${progressTrendMarkup(progress,resolveProgress(project,{mode:'month',monthKey:shiftProgressMonth(getSelectedProjectMonth(),-1)}).value,project.title)}`:''}</strong><small>${tasks.length} ${tasks.length===1?'atividade':'atividades'}${startLabel?` · Início ${escapeHTML(startLabel)}`:''}${finalized&&endLabel?` · Fim ${escapeHTML(endLabel)}`:''}</small></button><button type="button" class="small-edit" data-edit-project="${escapeHTML(project.id)}">Editar</button></div><div class="project-progress-row"><div class="project-progress"><span class="${progressToneClass(progress)}" style="width:${progress??0}%"></span></div>${getProjectMonthEditMode()?`<select class="text-input project-month-status-input" data-project-status-history="${escapeHTML(project.id)}" data-history-period="${period}" aria-label="Status salvo de ${escapeHTML(project.title)}" ${autoCompleted?'disabled title="Projeto encerrado: meses após o fim são automáticos."':''}>${['Em andamento','Stand-by','Concluída','Remodelada','Descartada'].map(item=>`<option${status===item?' selected':''}>${escapeHTML(item)}</option>`).join('')}</select>`:''}${projectMonthManualProgress()?`<input class="project-month-history-input" type="number" min="0" max="100" step="1" value="${historyValue??''}" data-project-history="${escapeHTML(project.id)}" data-history-period="${period}" aria-label="Progresso salvo de ${escapeHTML(project.title)}" ${(autoCompleted||standBy)?`disabled title="${standBy?'Stand-by: progresso herdado do mês anterior.':'Projeto encerrado: meses após o fim são automáticos.'}"`:''}>`:''}<b>${progressLabel(progress)}</b>${progressOriginBadge(progressResult)}</div>${project.description?`<p class="project-description">${escapeHTML(project.description)}</p>`:''}<div class="project-card-body${open?'':' hidden'}"><div class="project-task-list">${tasks.length?tasks.map((task,index)=>projectTaskRow(project,task,index,tasks.length)).join(''):'<p class="planner-empty">Nenhuma atividade cadastrada.</p>'}</div><button type="button" class="text-button project-add-task" data-add-project-task="${escapeHTML(project.id)}">＋ Adicionar atividade</button></div></article>`;
  }
  function projectFocusOccurrences(task){
    const habit=taskIsHabit(task),occurrences=(habit?[...(task.occurrences||[])].filter(item=>item.date):projectOccurrenceItems(task)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    if(!occurrences.length)return '<div class="project-focus-occurrences"><span class="project-focus-occurrence-empty">Nenhuma recorrência registrada.</span></div>';
    const labels={realized:'Realizada',partial:'Parcial','not-realized':'Não realizada',skipped:'Ignorada',scheduled:'Pendente'};
    const ranked=occurrences.filter(item=>item.result!=='skipped'&&item.result!=='scheduled'&&item.date).sort((a,b)=>String(b.date).localeCompare(String(a.date))),groups=new Map();
    for(const item of occurrences){const key=String(item.date).slice(0,4);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}
    const rows=[...groups.entries()].map(([year,items])=>`<div class="project-focus-occurrence-month">${escapeHTML(`Ano ${year}`)}</div>${items.map(item=>{const result=item.result||'scheduled',value=projectValue(item.progress),progress=value===null?(result==='scheduled'?'—':'Sem medição'):`${Math.round(value)}%`,label=labels[result]||result,index=ranked.indexOf(item),weight=index<0?null:index<3?3:index<6?2:index<12?1:0,counted=weight!==null&&weight>0&&value!==null,weightLabel=weight===0?'peso 0':counted?`peso ${weight}`:result==='scheduled'?'—':'fora',weightClass=counted?`is-weight-${weight}`:'is-off',weightTitle=counted?`Peso ${weight} no cálculo do progresso`:'Não entra no cálculo do progresso',noteText=item.notes?String(item.notes).trim():'',showNote=Boolean(noteText)&&!isImportedRecurrenceNote(noteText),rescheduled=!habit&&item.expectedDate&&item.expectedDate!==item.date;return `<div class="project-focus-occurrence${habit?' is-habit':''}${item.virtual?' is-next':''}${rescheduled?' is-rescheduled':''}">${!habit&&!item.virtual?`<button type="button" class="project-focus-occurrence-date" data-focus-project-occurrence-edit="${escapeHTML(item.id)}" data-project-id="${escapeHTML(task.projectId||'')}" data-task-id="${escapeHTML(task.id)}" title="Reagendar ocorrência">${escapeHTML(fmtDate(item.date,{day:'2-digit',month:'short',year:'numeric'}))}</button>`:`<time datetime="${escapeHTML(item.date)}">${escapeHTML(fmtDate(item.date,{day:'2-digit',month:'short',year:'numeric'}))}</time>`}<span class="project-occurrence-result is-${escapeHTML(result)}">${escapeHTML(label)}</span>${item.virtual?'<span class="occurrence-flag is-next">Próxima</span>':''}<span class="project-focus-occurrence-value">${rescheduled?`<span class="project-focus-occurrence-rescheduled">Remarcada de ${escapeHTML(fmtDate(item.expectedDate,{day:'2-digit',month:'short'}))}</span>`:''}<b>${escapeHTML(progress)}</b>${habit?'':`<span class="project-occurrence-weight ${weightClass}" title="${escapeHTML(weightTitle)}">${escapeHTML(weightLabel)}</span>`}</span>${showNote?`<small>${escapeHTML(noteText)}</small>`:''}</div>`;}).join('')}`).join('');
    return `<div class="project-focus-occurrences">${rows}<p class="project-focus-occurrence-hint">${habit?'Hábito: as marcações do mês definem a aderência mensal; o progresso global usa a consistência 3m.':'Pesos do cálculo geral: 3 ocorrências mais recentes = 3; as 3 seguintes = 2; as 6 seguintes = 1; as demais = 0.'}</p></div>`;
  }
  function projectFocusTaskRow(project,task){
    const progressResult=resolveProgress(task,{mode:'month',monthKey:getSelectedProjectMonth()}),progress=progressResult.value,currentMonth=getSelectedProjectMonth()===isoToday().slice(0,7),futureMonth=getSelectedProjectMonth()>isoToday().slice(0,7),habit=taskIsHabit(task),quantity=taskIsQuantityHabit(task),habitProgressValue=habit?habitProgress(task,getSelectedProjectMonth()):null,status=taskStatusForMonth(task,getSelectedProjectMonth()),done=status==='Concluída',excluded=PROJECT_EXCLUDED_STATUSES.has(status),expanded=expandedProjectTasks.has(task.id);
    const typeLabel=task.type||(habit?'Hábito':'Tarefa'),taskStart=taskStartLabel(task),taskEnd=taskEndLabel(task),extraMeta=habit?(quantity?habitQuantityTargetLabel(task):(status==='Concluída'?'Hábito concluído':(futureMonth?'previsão do mês futuro':(habitProgressValue&&habitProgressValue.expected?`esperado ${habitProgressValue.expected}${habitProgressValue.prorated?' até hoje':'/mês'} · ${habitProgressValue.done} marcada${habitProgressValue.done===1?'':'s'}`:'')))):(task.recurring?`próxima ${fmtDate(recurrenceNextDate(task),{day:'2-digit',month:'short'})}`:''),extraText=[extraMeta,taskStart?`Início ${taskStart}`:'',taskEnd?`Fim ${taskEnd}`:''].filter(Boolean).join(' · ');
    return `<div class="project-focus-task-wrap"><div class="project-focus-task${done?' is-done':''}${excluded?' is-excluded':''}${habit?' is-habit':''}"${habit?` style="--habit-color:${escapeHTML(projectAreaColor(project))}"`:''}>${quantity?`<span class="project-task-check is-quantity" title="Hábito quantitativo: registre na tela do hábito" aria-hidden="true">Σ</span>`:`<button type="button" class="project-task-check${habit&&done?' is-habit-done':''}" ${currentMonth?'':'disabled'} data-focus-project-task-toggle="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" aria-label="${done?'Reabrir':'Concluir'} ${escapeHTML(task.title)}">${done?'✓':''}</button>`}<div class="project-focus-task-copy"><div class="project-focus-task-head"><small class="project-focus-task-code">${escapeHTML(task.code||'')}</small><div class="project-focus-task-tags"><span class="project-task-type">${escapeHTML(typeLabel)}</span>${task.recurring?`<span class="project-task-frequency">${escapeHTML(projectFrequencyLabel(task.frequency))}</span>`:''}${task.recurring&&!habit?`<button type="button" class="project-focus-task-occurrence" data-focus-project-occurrence="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" aria-label="Registrar ocorrência de ${escapeHTML(task.title)}" title="Registrar ocorrência">↻</button>`:''}${task.recurring&&!habit?`<button type="button" class="project-focus-task-expand" data-focus-project-task-expand="${escapeHTML(task.id)}" aria-expanded="${expanded}" aria-label="${expanded?'Recolher':'Expandir'} recorrências de ${escapeHTML(task.title)}">${expanded?'▾':'▸'}</button>`:''}</div></div><div class="project-focus-task-title-row"><button type="button" class="project-task-name" data-task-chart="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" title="Abrir evolução de ${escapeHTML(task.title)}"><strong>${task.icon?`${escapeHTML(task.icon)} `:''}${escapeHTML(task.title)}</strong></button>${status?`<span class="project-task-status is-${projectStatusClass(status)}">${escapeHTML(status)}</span>${progressTrendMarkup(progress,resolveProgress(task,{mode:'month',monthKey:shiftProgressMonth(getSelectedProjectMonth(),-1)}).value,task.title)}`:''}<button type="button" class="small-edit project-focus-task-edit" data-focus-project-task-edit="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" title="Editar ${escapeHTML(task.title)}">Editar</button></div>${extraText?`<small class="project-focus-task-extra">${escapeHTML(extraText)}</small>`:''}${task.description?`<p class="project-focus-task-description">${escapeHTML(task.description)}</p>`:''}</div><div class="project-focus-task-progress"><div class="project-list-progress"><span class="${progressToneClass(progress)}" style="width:${progress??0}%"></span></div><b>${progressLabel(progress)}</b>${progressOriginBadge(progressResult)}${recurringGlobalBadge(task,progressResult)}${habit&&!futureMonth?habitConsistencyBadge(task,getSelectedProjectMonth()):''}</div></div>${expanded&&!habit?projectFocusOccurrences(task):''}</div>`;
  }
  function projectProgressExplanation(project){
    const monthKey=getSelectedProjectMonth(),status=projectStatusForMonth(project,monthKey),projectResult=resolveProgress(project,{mode:'month',monthKey});
    if(status==='Concluída')return `<p class="project-focus-calc-note">${progressOriginBadge(projectResult)} O projeto está marcado como <strong>Concluída</strong>; por isso o progresso é <strong>100%</strong>, independentemente das atividades.</p>`;
    if(projectResult.origin==='standby')return `<p class="project-focus-calc-note">${progressOriginBadge(projectResult)} O projeto está em <strong>Stand-by</strong>; ${escapeHTML(projectResult.detail.replace(/^Stand-by:\s*/,''))} A média das atividades não é usada enquanto durar o Stand-by.</p>`;
    if(projectStatusClass(status)==='stand-by'&&projectResult.value===null)return `<p class="project-focus-calc-note">${progressOriginBadge(projectResult,{showEmpty:true})} O projeto está em <strong>Stand-by</strong> e não há valor herdado do mês anterior; por isso fica sem medição.</p>`;
    if(statusIsFinal(status)&&projectResult.origin==='final')return `<p class="project-focus-calc-note">${progressOriginBadge(projectResult)} O projeto está com status <strong>${escapeHTML(status)}</strong>; o progresso do mês é replicado do encerramento.</p>`;
    if(statusIsFinal(status)&&projectResult.value===null)return `<p class="project-focus-calc-note">${progressOriginBadge(projectResult,{showEmpty:true})} O projeto está com status <strong>${escapeHTML(status)}</strong>, mas não há progresso registrado no encerramento para replicar; por isso o mês fica sem medição.</p>`;
    if(projectResult.origin==='manual')return `<p class="project-focus-calc-note">${progressOriginBadge(projectResult)} O projeto tem um progresso <strong>manual</strong> de <strong>${Math.round(projectResult.value)}%</strong>, que prevalece sobre a média das atividades.</p>`;
    if(projectResult.origin==='snapshot')return `<p class="project-focus-calc-note">${progressOriginBadge(projectResult)} O mês está fechado; o valor exibido é o <strong>snapshot salvo</strong> e não recalcula atividades/hábitos.</p>`;
    if(projectResult.origin==='recorded')return `<p class="project-focus-calc-note">${progressOriginBadge(projectResult)} O progresso deste mês foi <strong>registrado manualmente</strong> e prevalece sobre o cálculo automático.</p>`;
    const tasks=project.tasks.filter(task=>!task.deleted).sort((a,b)=>(a.order??0)-(b.order??0)),included=[],missing=[],excluded=[];
    for(const task of tasks){
      if(!ownerExistsInMonth(task,monthKey))continue;
      if(PROJECT_EXCLUDED_STATUSES.has(taskStatusForMonth(task,monthKey))){excluded.push(task);continue;}
      const result=projectTaskCalcResult(task,monthKey);
      if(result.value===null)missing.push({task,result});else included.push({task,result});
    }
    const taskDetail=(task,result)=>{
      if(!taskIsHabit(task))return result.detail;
      const monthResult=resolveMonthProgress(task,false,{monthKey}),projectUse=result.origin==='habit-consistency'?'No projeto, usa a consistência 3m.':result.origin==='standby'?'No projeto, prevalece o valor herdado do Stand-by.':result.origin==='final'?'No projeto, prevalece o status final.':'No projeto, usa o valor salvo do mês.';
      return `${result.detail} ${projectUse} Mês do hábito: ${monthResult.value===null?'—':`${Math.round(monthResult.value)}%`}.`;
    };
    const values=included.map(item=>item.result.value),average=values.length?values.reduce((sum,value)=>sum+value,0)/values.length:null,exact=values.every(value=>Number.isInteger(value));
    const formula=values.length?`(${values.map(value=>Math.round(value)).join(' + ')}) ÷ ${values.length} ${exact?'=':'≈'} ${Math.round(average)}%`:'Nenhuma atividade com medição';
    const rows=[
      ...included.map(({task,result})=>`<div class="project-focus-calc-row"><span><strong>${escapeHTML(task.title)}</strong><small>${progressOriginBadge(result,{short:true})} ${escapeHTML(taskDetail(task,result))}</small></span><b>${Math.round(result.value)}%</b></div>`),
      ...missing.map(({task,result})=>`<div class="project-focus-calc-row"><span><strong>${escapeHTML(task.title)}</strong><small>${progressOriginBadge(result,{short:true})} ${escapeHTML(taskDetail(task,result))}</small></span><b>—</b></div>`),
      ...excluded.map(task=>`<div class="project-focus-calc-row"><span><strong>${escapeHTML(task.title)}</strong><small>Fora do cálculo — status ${escapeHTML(taskStatusForMonth(task,monthKey)||'Remodelada')}</small></span><b>fora</b></div>`)
    ];
    return `<div class="project-focus-calc-formula">${escapeHTML(formula)}</div>${rows.length?`<div class="project-focus-calc-list">${rows.join('')}</div>`:''}<p class="project-focus-calc-note">O projeto usa a <strong>média simples</strong> das atividades com medição no mês selecionado. Atividades remodeladas, descartadas e sem medição não entram. Hábito: o valor do mês (marcações ÷ esperado até hoje) vale apenas para o próprio hábito; no cálculo do projeto, em qualquer mês permitido, usa a consistência dos 3 meses até o mês selecionado (pesos 3/2/1), exceto quando o hábito está em status final ou Stand-by, que prevalecem. Recorrente: média ponderada das ocorrências (3 mais recentes com peso 3, as 3 anteriores com peso 2, as demais com peso 1), ignorando ocorrências ignoradas ou programadas. Concluída = 100%. No mês atual, o progresso manual do projeto prevalece sobre a média; em meses passados abertos, vale a média do mês. Atividades não recorrentes e sem cálculo usam o progresso manual.</p>`;
  }
  function renderProjectFocus(){
    if(!getActiveProjectId())return;
    const project=projectList().find(item=>item.id===getActiveProjectId());
    if(!project){$('#project-focus-dialog').close();return;}
    const monthLabel=fmtDate(`${getSelectedProjectMonth()}-01`,{month:'long',year:'numeric'}),monthCurrent=getSelectedProjectMonth()===isoToday().slice(0,7),monthState=projectMonthState(getSelectedProjectMonth()),futureMonth=monthState.key==='forecast',progressResult=resolveProgress(project,{mode:'month',monthKey:getSelectedProjectMonth()}),progress=progressResult.value,tasks=projectTasksForView(project).sort((a,b)=>(a.order??0)-(b.order??0)),status=projectStatusForMonth(project,getSelectedProjectMonth()),area=projectAreaName(project),done=tasks.filter(task=>task.status==='Concluída').length;
    $('#project-focus-dialog').style.setProperty('--routine-color',projectAreaColor(project));
    $('#project-focus-eyebrow').textContent=`PROJETO P${project.code||''} · ${monthLabel.toLocaleUpperCase('pt-BR')}`;
    $('#project-focus-icon').textContent=project.icon||'◈';
    $('#project-focus-name').textContent=project.title;
    $('#project-focus-meta').textContent=[area||'Sem área',status,projectStartLabel(project)?`Início ${projectStartLabel(project)}`:'',statusIsFinal(status)&&projectEndLabel(project)?`Fim ${projectEndLabel(project)}`:''].filter(Boolean).join(' · ');
    $('#project-focus-progress-bar').className=progressToneClass(progress);$('#project-focus-progress-bar').style.width=`${progress??0}%`;
    $('#project-focus-progress-label').textContent=progressLabel(progress);$('#project-focus-progress-origin').innerHTML=progressOriginBadge(progressResult);
    const focusMonthClosed=monthState.key==='closed',focusSnapshot=$('#project-focus-snapshot');
    focusSnapshot.disabled=futureMonth||(focusMonthClosed&&!getProjectMonthEditMode());
    focusSnapshot.textContent=futureMonth?'Mês futuro':focusMonthClosed&&!getProjectMonthEditMode()?'Mês fechado':'Fechar mês';
    focusSnapshot.title=futureMonth?'Mês futuro: previsão do progresso global; não pode ser fechado.':focusMonthClosed&&!getProjectMonthEditMode()?'Mês fechado. Reabra o histórico na aba Progresso para editar.':getProjectMonthEditMode()?'Salva as edições manuais do histórico e fecha o mês.':'Calcula e fecha o mês selecionado.';
    $('#project-focus-month').value=getSelectedProjectMonth();
    $('#project-focus-month-status').textContent=[monthCurrent?'Mês atual':'',futureMonth?'Mês futuro · previsão':'',focusMonthClosed&&!getProjectMonthEditMode()?'Mês fechado':'',monthState.key==='ever-closed'?'Já fechado · manual':'',monthState.key==='reopened'?'Reaberto':'',getProjectMonthEditMode()?'Editando':''].filter(Boolean).join(' · ');
    $('#project-focus-description').textContent=project.description||'';
    $('#project-focus-description').classList.toggle('hidden',!project.description);
    const dateLabel=value=>value?fmtDate(String(value).slice(0,10),{day:'2-digit',month:'2-digit',year:'numeric'}):'—';
    const details=[['Área',area||'—'],['Status',status||'—'],['Cálculo',futureMonth?'Previsão (global atual)':statusIsFinal(status)?(status==='Concluída'?'Projeto concluído':'Status final'):monthCurrent?(projectStatusClass(status)==='stand-by'?'Stand-by':progressResult.origin==='manual'?'Manual':progressResult.origin==='snapshot'?'Snapshot do mês':progressResult.origin==='recorded'?'Valor do mês':project.tasks.some(task=>!task.deleted&&taskIsHabit(task))?'Média (hábitos pela consistência 3m)':'Média das atividades'):focusMonthClosed?'Snapshot do mês':monthState.key==='ever-closed'?'Já fechado · manual':'Mês aberto'],['Início',dateLabel(project.startDate)],['Fim',dateLabel(project.endDate)],['Atividades',`${tasks.length}${done?` · ${done} concluída${done===1?'':'s'}`:''}`],['Recorrentes',String(tasks.filter(task=>task.recurring).length)],['Atualizado',dateLabel(project.updatedAt)]];
    $('#project-focus-details').innerHTML=details.map(([label,value])=>`<div><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`).join('');
    $('#project-focus-calc-content').innerHTML=futureMonth?`<p class="project-focus-calc-note">Mês futuro: o valor exibido é uma <strong>previsão</strong> baseada no progresso global atual. Ele não é gravado no histórico e o mês não pode ser fechado.</p>`:monthCurrent?projectProgressExplanation(project):monthState.key==='ever-closed'?`<p class="project-focus-calc-note">Mês passado já fechado. O valor vem do histórico/manual e não recalcula recorrências/hábitos.</p>`:focusMonthClosed?`<p class="project-focus-calc-note">Mês fechado: o valor exibido é o snapshot salvo. Use Reabrir histórico para editar.</p>`:`<p class="project-focus-calc-note">Progresso registrado para <strong>${escapeHTML(monthLabel)}</strong>.</p>`;
    renderProjectMonthNotes(project);
    const notes=project.notes||'';
    $('#project-focus-notes-section').classList.toggle('hidden',!notes);
    $('#project-focus-notes').textContent=notes;
    $('#project-focus-task-count').textContent=tasks.length?`${tasks.length} ${tasks.length===1?'atividade':'atividades'}${done?` · ${done} concluída${done===1?'':'s'}`:''}`:'Nenhuma atividade';
    $('#project-focus-tasks').innerHTML=tasks.length?tasks.map(task=>projectFocusTaskRow(project,task)).join(''):'<p class="project-focus-empty">Nenhuma atividade cadastrada.</p>';
  }
  function projectNoteLabel(monthKey){return fmtDate(`${monthKey}-01`,{month:'long',year:'numeric'});}
  function projectNotePreview(text){const clean=String(text||'').trim();return clean||'Sem nota';}
  function projectNoteSavedLabel(project,monthKey){
    const value=String(project.monthNotesUpdatedAt?.[monthKey]||'');
    if(value)return `Salvo por último em ${fmtDate(value,{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}`;
    return String(project.monthNotes?.[monthKey]||'').trim()?'Nota registrada':'Ainda não salvo';
  }
  function projectNotesSavedSummary(project){
    const stamps=Object.values(project.monthNotesUpdatedAt||{}).filter(value=>typeof value==='string'&&value).sort();
    if(stamps.length)return `Salvo por último em ${fmtDate(stamps[stamps.length-1],{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}`;
    const count=Object.values(project.monthNotes||{}).filter(value=>String(value||'').trim()).length;
    return count?`${count} ${count===1?'mês com nota':'meses com nota'}`:'';
  }
  function projectNoteMonths(project){
    const months=new Set([isoToday().slice(0,7)]);
    if(/^\d{4}-\d{2}$/.test(getSelectedProjectMonth()))months.add(getSelectedProjectMonth());
    for(const key of Object.keys(project.monthNotes||{}))if(/^\d{4}-\d{2}$/.test(key))months.add(key);
    for(const key of projectExtraNoteMonths)months.add(key);
    return [...months].sort((a,b)=>b.localeCompare(a));
  }
  function renderProjectMonthNotes(project){
    const container=$('#project-focus-month-notes');if(!container)return;
    // Ao redesenhar o mesmo projeto, preserva anos e meses que estavam abertos.
    // Ao trocar de projeto, usa os meses padrão definidos em openProjectFocus.
    const sameProject=container.dataset.projectId===project.id;
    const openMonths=sameProject?new Set($$('details[data-project-note-month][open]',container).map(node=>node.dataset.projectNoteMonth)):new Set(projectOpenNoteMonths);
    const openYears=sameProject?new Set($$('details[data-project-note-year][open]',container).map(node=>node.dataset.projectNoteYear)):new Set();
    container.dataset.projectId=project.id;
    const monthsByYear=new Map();
    for(const key of projectNoteMonths(project)){
      const year=key.slice(0,4);
      if(!monthsByYear.has(year))monthsByYear.set(year,[]);
      monthsByYear.get(year).push(key);
    }
    container.innerHTML=[...monthsByYear.keys()].sort((a,b)=>b.localeCompare(a)).map(year=>{
      const months=monthsByYear.get(year).sort((a,b)=>b.localeCompare(a));
      const yearOpen=sameProject?openYears.has(year):months.some(key=>openMonths.has(key)),count=months.length;
      const body=months.map(key=>{
        const text=project.monthNotes?.[key]||'',open=openMonths.has(key),bodyId=`project-note-${key}`;
        const monthLabel=fmtDate(`${key}-01`,{month:'long'}),monthTitle=monthLabel.charAt(0).toLocaleUpperCase('pt-BR')+monthLabel.slice(1);
        return `<details class="project-month-note" data-project-note-month="${key}" ${open?'open':''}><summary aria-controls="${bodyId}"><span class="project-month-note-title">${escapeHTML(monthTitle)}</span><small class="project-month-note-preview" data-project-note-preview="${key}">${escapeHTML(projectNotePreview(text))}</small><span class="project-month-note-arrow" aria-hidden="true">⌄</span></summary><div id="${bodyId}" class="project-month-note-body"><textarea class="text-input" rows="3" maxlength="4000" data-project-note-input="${key}" placeholder="Registro deste mês...">${escapeHTML(text)}</textarea><div class="project-month-note-actions"><small class="project-month-note-saved" data-project-note-saved="${key}">${escapeHTML(projectNoteSavedLabel(project,key))}</small></div></div></details>`;
      }).join('');
      return `<details class="project-notes-year" data-project-note-year="${year}" ${yearOpen?'open':''}><summary><span class="project-notes-year-title">${escapeHTML(year)}</span><small class="project-notes-year-count">${count} ${count===1?'mês':'meses'}</small><span class="project-notes-year-arrow" aria-hidden="true">⌄</span></summary><div class="project-notes-year-body">${body}</div></details>`;
    }).join('');
    const lastSaved=$('#project-notes-last-saved');if(lastSaved)lastSaved.textContent=projectNotesSavedSummary(project);
    const addInput=$('#project-focus-add-month');if(addInput&&!addInput.value)addInput.value=isoToday().slice(0,7);
  }
  function saveProjectNotes(announce=false){
    const project=projectList().find(item=>item.id===getActiveProjectId());if(!project)return false;
    if(!project.monthNotes||typeof project.monthNotes!=='object'||Array.isArray(project.monthNotes))project.monthNotes={};
    if(!project.monthNotesUpdatedAt||typeof project.monthNotesUpdatedAt!=='object'||Array.isArray(project.monthNotesUpdatedAt))project.monthNotesUpdatedAt={};
    let changed=false;const stamped=new Set();
    for(const textarea of $$('#project-focus-month-notes [data-project-note-input]')){
      const key=textarea.dataset.projectNoteInput,text=textarea.value.trim(),previous=project.monthNotes[key]||'';
      if(text&&text!==previous){project.monthNotes[key]=text;changed=true;projectNoteDirty.add(key);}
      else if(!text&&previous){delete project.monthNotes[key];changed=true;projectNoteDirty.add(key);}
      if(projectNoteDirty.has(key)){project.monthNotesUpdatedAt[key]=stamp();projectNoteDirty.delete(key);stamped.add(key);changed=true;}
    }
    if(changed){project.updatedAt=stamp();clearTimeout(getProjectMonthNoteTimer());setProjectMonthNoteTimer(null);saveLocal();}
    if(stamped.size){
      for(const key of stamped){const saved=$(`[data-project-note-saved="${key}"]`);if(saved)saved.textContent=projectNoteSavedLabel(project,key);}
      const lastSaved=$('#project-notes-last-saved');if(lastSaved)lastSaved.textContent=projectNotesSavedSummary(project);
    }
    if(announce){renderProjectFocus();toast('Notas salvas.');}
    return changed;
  }
  function openProjectFocus(id){
    const project=projectList().find(item=>item.id===id);if(!project)return;
    if(getActiveProjectId()&&getActiveProjectId()!==id){saveProjectNotes(false);projectNoteDirty.clear();}
    if(getActiveProjectId()!==id){expandedProjectTasks.clear();projectOpenNoteMonths.clear();projectExtraNoteMonths.clear();projectOpenNoteMonths.add(isoToday().slice(0,7));if(/^\d{4}-\d{2}$/.test(getSelectedProjectMonth()))projectOpenNoteMonths.add(getSelectedProjectMonth());}
    setActiveProjectId(id);renderProjectFocus();if(!$('#project-focus-dialog').open)$('#project-focus-dialog').showModal();
  }
  function openProjectActivity(taskId,projectId){
    const{project,task}=findProjectTask(projectId,taskId);
    if(!project||!task)return;
    if(taskIsHabit(task)){openHabitDetail(task.id,project.id,getSelectedProjectMonth());return;}
    setActiveProjectTaskId(task.id);setActiveProjectTaskProjectId(project.id);setSelectedProjectActivityMonth(/^\d{4}-\d{2}$/.test(getSelectedProjectMonth())?getSelectedProjectMonth():isoToday().slice(0,7));
    renderProjectActivity();if(!$('#project-activity-dialog').open)$('#project-activity-dialog').showModal();
  }
  function renderProjectActivity(){
    const dialog=$('#project-activity-dialog');if(!dialog)return;
    const{project,task}=findProjectTask(getActiveProjectTaskProjectId(),getActiveProjectTaskId());
    if(!project||!task||task.deleted){if(dialog.open)dialog.close();return;}
    const monthKey=/^\d{4}-\d{2}$/.test(getSelectedProjectActivityMonth())?getSelectedProjectActivityMonth():(setSelectedProjectActivityMonth(isoToday().slice(0,7)),isoToday().slice(0,7)),monthLabel=fmtDate(`${monthKey}-01`,{month:'long',year:'numeric'}),monthState=projectMonthState(monthKey),monthCurrent=monthKey===isoToday().slice(0,7),futureMonth=monthKey>isoToday().slice(0,7),progressResult=resolveProgress(task,{mode:'month',monthKey}),progress=progressResult.value,status=taskStatusForMonth(task,monthKey),globalResult=resolveProgress(task,{mode:'current'}),recurring=Boolean(task.recurring),habit=taskIsHabit(task);
    $('#project-activity-eyebrow').textContent=`ATIVIDADE · ${project.title}`;
    $('#project-activity-icon').textContent=task.icon||'▰';
    $('#project-activity-name').textContent=task.title||'Atividade';
    $('#project-activity-meta').textContent=[project.title,task.type||'Tarefa',task.recurring?projectFrequencyLabel(task.frequency):'Não recorrente',status||'',task.startDate?`Início ${taskStartLabel(task)}`:'',task.endDate?`Fim ${taskEndLabel(task)}`:''].filter(Boolean).join(' · ');
    $('#project-activity-progress-bar').className=progressToneClass(progress);$('#project-activity-progress-bar').style.width=`${progress??0}%`;
    $('#project-activity-progress-label').textContent=progressLabel(progress);$('#project-activity-progress-origin').innerHTML=progressOriginBadge(progressResult);
    $('#project-activity-month').value=monthKey;
    $('#project-activity-month-status').textContent=[monthCurrent?'Mês atual':'',futureMonth?'Mês futuro · previsão':'',monthState.key==='closed'?'Mês fechado':'',monthState.key==='ever-closed'?'Já fechado · manual':'',monthState.key==='reopened'?'Reaberto':''].filter(Boolean).join(' · ');
    $('#project-activity-description').textContent=task.description||'';
    $('#project-activity-description').classList.toggle('hidden',!task.description);
    const dateLabel=value=>value?fmtDate(String(value).slice(0,10),{day:'2-digit',month:'2-digit',year:'numeric'}):'—';
    const details=[['Projeto',project.title],['Tipo',task.type||'Tarefa'],['Status',status||'—'],['Início',dateLabel(task.startDate||project.startDate)],['Fim',dateLabel(task.endDate||project.endDate)],['Recorrência',task.recurring?projectFrequencyLabel(task.frequency):'Não recorrente'],['Próxima',task.recurring&&!habit?dateLabel(recurrenceNextDate(task)):'—'],['Progresso global',progressLabel(globalResult.value)]];
    $('#project-activity-details').innerHTML=details.map(([label,value])=>`<div><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`).join('');
    const notes=task.notes||'';
    $('#project-activity-notes-section').classList.toggle('hidden',!notes);$('#project-activity-notes').textContent=notes;
    const showOccurrences=recurring&&!habit;
    $('#project-activity-occurrences-head').classList.toggle('hidden',!showOccurrences);
    $('#project-activity-occurrences').classList.toggle('hidden',!showOccurrences);
    if(showOccurrences){
      const items=projectOccurrenceItems(task);
      $('#project-activity-occurrence-count').textContent=`${items.length} ${items.length===1?'ocorrência':'ocorrências'}`;
      $('#project-activity-occurrences').innerHTML=projectFocusOccurrences(task);
    }else{
      $('#project-activity-occurrence-count').textContent='';
      $('#project-activity-occurrences').innerHTML='';
    }
  }
  function projectListView(projects){const rows=projects.map(project=>{const progressResult=resolveProgress(project,{mode:'current'}),progress=progressResult.value,tasks=projectTasksForView(project),finalized=projectIsFinalized(project),endLabel=projectEndLabel(project);return `<tr><td><span class="project-list-name"><i style="background:${escapeHTML(project.color||'#6657e8')}"></i><b>P${escapeHTML(project.code||'')}</b> ${escapeHTML(project.title)}</span></td><td>${escapeHTML(projectAreaName(project)||'—')}</td><td>${escapeHTML([...new Set(tasks.map(task=>task.type).filter(Boolean))].join(', ')||project.type||'—')}</td><td><span class="project-status project-status-${projectStatusClass(projectStatus(project))}">${escapeHTML(projectStatus(project))}</span></td><td>${finalized?(endLabel?escapeHTML(endLabel):'—'):''}</td><td><div class="project-list-progress"><span class="${progressToneClass(progress)}" style="width:${progress??0}%"></span></div>${progressLabel(progress)}${progressOriginBadge(progressResult)}</td><td>${tasks.filter(task=>task.recurring).length}</td><td><button type="button" class="small-edit" data-edit-project="${escapeHTML(project.id)}">Editar</button></td></tr>`;}).join('');return `<p class="action-list-count">${projects.length} ${projects.length===1?'projeto encontrado':'projetos encontrados'}</p><div class="action-list-scroll"><table class="action-list-table project-list-table"><thead><tr><th>Projeto</th><th>Área</th><th>Tipos</th><th>Status</th><th>Fim</th><th>Progresso</th><th>Recorrentes</th><th></th></tr></thead><tbody>${rows||'<tr><td colspan="8" class="action-list-empty">Nenhum projeto corresponde aos filtros.</td></tr>'}</tbody></table></div>`;}
  function applyProjectHistoryDraft(input){
    if(!input)return;
    const period=input.dataset.historyPeriod,value=input.value.trim()===''?null:projectValue(input.value);
    if(input.dataset.historyOwner==='project'){
      const project=projectList().find(item=>item.id===input.dataset.historyId);
      if(!project)return;
      if(value===null)delete project.history[period];else project.history[period]=value;
      project.updatedAt=stamp();
    }else{
      const owner=projectList().find(item=>item.tasks.some(task=>task.id===input.dataset.historyId)),task=owner?.tasks.find(item=>item.id===input.dataset.historyId);
      if(!task||!owner)return;
      if(value===null)delete task.history[period];else task.history[period]=value;
      task.updatedAt=stamp();owner.updatedAt=stamp();
    }
  }
  function projectHistoryRowTarget(key){
    const raw=String(key||''),separator=raw.indexOf(':');
    if(separator<0)return null;
    const owner=raw.slice(0,separator),id=raw.slice(separator+1);
    if(!id)return null;
    if(owner==='project'){const project=projectList().find(item=>item.id===id);return project?{owner,project,target:project}:null;}
    for(const project of projectList()){const task=(project.tasks||[]).find(item=>item.id===id);if(task)return {owner,project,target:task};}
    return null;
  }
  function startProjectHistoryRowEdit(key){
    const row=projectHistoryRowTarget(key);if(!row||projectHistoryEditTargets.has(key))return;
    projectHistorySnapshots.set(key,{...(row.target.history||{})});
    projectHistoryEditTargets.add(key);
    renderProjects();
  }
  function saveProjectHistoryRow(key){
    const row=projectHistoryRowTarget(key);if(!row)return;
    for(const input of $$(`.project-history-input[data-history-row="${key}"]`)){if(input.value.trim()===String(input.dataset.initialValue??'').trim())continue;applyProjectHistoryDraft(input);}
    projectHistorySnapshots.delete(key);projectHistoryEditTargets.delete(key);
    saveLocal();renderProjects();toast('Histórico atualizado.');
  }
  function cancelProjectHistoryRow(key){
    const row=projectHistoryRowTarget(key),snapshot=projectHistorySnapshots.get(key);
    if(row&&snapshot){row.target.history={...snapshot};row.target.updatedAt=stamp();if(row.owner==='task')row.project.updatedAt=stamp();}
    projectHistorySnapshots.delete(key);projectHistoryEditTargets.delete(key);
    saveLocal();renderProjects();
  }
  function historyStatusColor(status){if(!status)return '#9aa8a3';return HISTORY_STATUS_COLORS[projectStatusClass(status)]||'#6657e8';}
  function projectMonthNoteForChart(subject,period){
    if(!Array.isArray(subject?.tasks))return '';
    const key=/^\d{6}$/.test(period)?`${period.slice(0,4)}-${period.slice(4,6)}`:String(period||'').slice(0,7);
    return String(subject.monthNotes?.[key]||'').trim();
  }
  function historyChartTooltip(point){
    const note=point.note?` — Nota: ${point.note.length>160?`${point.note.slice(0,160)}…`:point.note}`:'';
    return `${projectPeriodLabel(point.period)}: ${Math.round(point.value)}% · ${point.status||'Sem status'}${note}`;
  }
  function projectChartPointDetails(point){
    return `<strong>${escapeHTML(projectPeriodLabel(point.period))}</strong><span><i style="background:${historyStatusColor(point.status)}"></i>${escapeHTML(point.status||'Sem status')} · <b>${Math.round(point.value)}%</b></span>`;
  }
  function bindHistoryChartTooltips(points,showNotes=true){
    const canvas=$('#project-chart-content .project-chart-canvas'),tooltip=canvas?.querySelector('.project-chart-tooltip'),selection=$('#project-chart-content .project-chart-selection');
    if(!canvas||!tooltip)return;
    const place=(clientX,clientY)=>{
      const rect=canvas.getBoundingClientRect(),left=Math.min(Math.max(clientX-rect.left+14,8),Math.max(rect.width-230,8)),top=Math.max(clientY-rect.top+14,8);
      tooltip.style.left=`${left}px`;tooltip.style.top=`${top}px`;
    };
    const show=(point,clientX,clientY)=>{
      tooltip.innerHTML=`${projectChartPointDetails(point)}${point.note?`<p>${escapeHTML(point.note.length>240?`${point.note.slice(0,240)}…`:point.note)}</p>`:''}`;
      tooltip.hidden=false;
      place(clientX,clientY);
    };
    const select=point=>{
      if(!selection)return;
      selection.style.borderLeftColor=historyStatusColor(point.status);
      const noteBlock=showNotes?(point.note?`<p>${escapeHTML(point.note.length>600?`${point.note.slice(0,600)}…`:point.note)}</p>`:'<p class="project-chart-selection-empty">Sem nota neste mês.</p>'):'';
      selection.innerHTML=`${projectChartPointDetails(point)}${noteBlock}`;
      selection.hidden=false;
    };
    for(const circle of canvas.querySelectorAll('.project-chart-point')){
      const point=points[Number(circle.dataset.chartPoint)];if(!point)continue;
      circle.addEventListener('mouseenter',event=>show(point,event.clientX,event.clientY));
      circle.addEventListener('mousemove',event=>{if(!tooltip.hidden)place(event.clientX,event.clientY);});
      circle.addEventListener('mouseleave',()=>{tooltip.hidden=true;});
      circle.addEventListener('focus',()=>{const rect=circle.getBoundingClientRect();show(point,rect.left+rect.width/2,rect.top);});
      circle.addEventListener('blur',()=>{tooltip.hidden=true;});
      circle.addEventListener('click',event=>{
        canvas.querySelectorAll('.project-chart-point.is-selected').forEach(item=>item.classList.remove('is-selected'));
        circle.classList.add('is-selected');
        select(point);
        tooltip.hidden=true;
      });
    }
  }
  function projectHistoryChart(subject,title,year=''){
    if(!subject)return;
    if(projectChartSubject!==subject){projectChartSubject=subject;projectChartYear='';}
    projectChartTitle=title;
    const isProject=Array.isArray(subject.tasks),recorded=Object.keys(subject.history||{}).sort(),chartValue=period=>isProject?projectHistoryValue(subject,period):taskHistoryValue(subject,period);
    const monthIndex=period=>Number(period.slice(0,4))*12+Number(period.slice(4,6))-1;
    const currentPeriod=projectMonthKey(isoToday());
    const rangeStartSource=recorded[0]||ownerStartPeriod(subject)||currentPeriod,rangeStart=rangeStartSource<=currentPeriod?rangeStartSource:currentPeriod,range=[];
    let rangeCursor=safeDate(`${rangeStart.slice(0,4)}-${rangeStart.slice(4)}-01`),rangeEnd=safeDate(`${currentPeriod.slice(0,4)}-${currentPeriod.slice(4)}-01`);
    while(rangeCursor<=rangeEnd){range.push(`${rangeCursor.getFullYear()}${String(rangeCursor.getMonth()+1).padStart(2,'0')}`);rangeCursor.setMonth(rangeCursor.getMonth()+1);}
    const allYears=[...new Set(range.map(period=>period.slice(0,4)))];
    const selectedYear=allYears.includes(String(year||''))?String(year):'';
    projectChartYear=selectedYear;
    const periods=selectedYear?Array.from({length:12},(_,index)=>`${selectedYear}${String(index+1).padStart(2,'0')}`):range;
    const step=periods.length<2?1:536/(periods.length-1);
    const points=periods.map((period,index)=>({period,value:chartValue(period),x:periods.length<2?44:44+index*step,status:isProject?projectStatusForMonth(subject,period):taskStatusForMonth(subject,period),note:projectMonthNoteForChart(subject,period)})).filter(point=>point.value!==null).map(point=>({...point,y:180-point.value*1.5}));
    const isRecurringTask=!isProject&&Boolean(subject.recurring)&&!taskIsHabit(subject),barWidth=Math.max(4,step*0.42),bars=isRecurringTask?periods.map((period,index)=>{
      const values=recurringMonthValues(subject,period);
      if(!values.length)return '';
      const average=progressAverage(values),x=periods.length<2?44:44+index*step,height=Math.max(2,average*1.5),fill=recurringChartBarColor(average);
      return `<rect class="project-chart-bar" x="${(x-barWidth/2).toFixed(1)}" y="${(180-height).toFixed(1)}" width="${barWidth.toFixed(1)}" height="${height.toFixed(1)}" rx="2" fill="${fill}" pointer-events="none"><title>Média das ocorrências em ${escapeHTML(projectPeriodLabel(period))}: ${Math.round(average)}%</title></rect>`;
    }).join(''):'';
    const recordedSet=new Set(recorded),inheritedCount=points.filter(point=>!recordedSet.has(point.period)).length;
    $('#project-chart-title').textContent=`Evolução · ${title}`;
    if(!points.length){
      $('#project-chart-content').innerHTML='<p class="planner-empty">Ainda não há meses medidos para desenhar o gráfico.</p>';
      if(!$('#project-chart-dialog').open)$('#project-chart-dialog').showModal();
      return;
    }
    const segments=points.slice(1).map((point,index)=>{
      const previous=points[index],gap=monthIndex(point.period)-monthIndex(previous.period)>1;
      return `<path class="project-chart-segment${gap?' is-gap':''}" d="M ${previous.x.toFixed(1)} ${previous.y.toFixed(1)} L ${point.x.toFixed(1)} ${point.y.toFixed(1)}" stroke="${historyStatusColor(point.status)}"${gap?' stroke-dasharray="4 4" opacity=".55"':''}></path>`;
    }).join('');
    const ticks=selectedYear
      ?Array.from({length:12},(_,index)=>({x:44+index*(536/11),label:fmtDate(`${selectedYear}-${String(index+1).padStart(2,'0')}-01`,{month:'short'})}))
      :(()=>{let lastX=-Infinity;return allYears.map(yearKey=>{const point=points.find(item=>item.period.startsWith(yearKey));return point?{x:point.x,label:yearKey}:null;}).filter(Boolean).filter(tick=>{if(tick.x-lastX<30)return false;lastX=tick.x;return true;});})();
    const legend=[...new Map(points.map(point=>[point.status?projectStatusClass(point.status):'sem-status',point.status||'Sem status'])).entries()];
    const hasNotes=points.some(point=>point.note);
    const first=points[0],last=points[points.length-1],delta=Math.round(last.value-first.value);
    const lastAnchor='middle',lastLabelX=Math.min(Math.max(last.x,20),580),lastLabelY=Math.max(last.y-15,11);
    const groups=new Map();
    for(const point of points){const yearKey=point.period.slice(0,4);if(!groups.has(yearKey))groups.set(yearKey,[]);groups.get(yearKey).push(point);}
    const chip=point=>`<span class="project-chart-chip${point.note?' has-note':''}" title="${point.note?escapeHTML(point.note.slice(0,160)):''}"><i style="background:${historyStatusColor(point.status)}"></i>${escapeHTML(projectPeriodLabel(point.period))}: <b>${Math.round(point.value)}%</b>${point.note?'<small class="project-chart-chip-note">nota</small>':''}</span>`;
    const monthsMarkup=[...groups].map(([yearKey,items])=>`<div class="project-chart-month-group"><div class="project-chart-month-year">${yearKey}</div><div class="project-chart-periods">${items.map(chip).join('')}</div></div>`).join('');
    const yearFilter=`<label class="project-chart-year-filter">Ano<select id="project-chart-year" class="text-input" aria-label="Filtrar gráfico por ano"><option value="">Todos</option>${allYears.map(yearKey=>`<option value="${yearKey}"${yearKey===selectedYear?' selected':''}>${yearKey}</option>`).join('')}</select></label>`;
    $('#project-chart-content').innerHTML=`<section class="project-history-chart project-chart-panel"><div class="project-chart-head"><div class="project-chart-summary"><span><b>${points.length}</b> ${selectedYear?`${points.length===1?'mês no gráfico':'meses no gráfico'} em ${selectedYear}${inheritedCount?` · ${inheritedCount} herdado${inheritedCount===1?'':'s'}/calculado${inheritedCount===1?'':'s'}`:''}`:`${points.length===1?'mês no gráfico':'meses no gráfico'}${inheritedCount?` · ${inheritedCount} herdado${inheritedCount===1?'':'s'}/calculado${inheritedCount===1?'':'s'}`:''}`}</span><span>${escapeHTML(projectPeriodLabel(first.period))} → ${escapeHTML(projectPeriodLabel(last.period))}</span><span>Último: <b>${Math.round(last.value)}%</b></span>${points.length>1?`<span>Variação: <b class="${delta>0?'is-up':delta<0?'is-down':''}">${delta>0?'+':''}${delta} p.p.</b></span>`:''}</div>${yearFilter}</div><div class="project-chart-canvas"><svg viewBox="0 0 600 212" role="img" aria-label="Evolução mensal de ${escapeHTML(title)}${selectedYear?` em ${selectedYear}`:''}"><g class="project-chart-grid"><line x1="44" y1="30" x2="580" y2="30"></line><line x1="44" y1="105" x2="580" y2="105"></line><line x1="44" y1="180" x2="580" y2="180"></line></g><text x="36" y="33" text-anchor="end" class="project-chart-axis">100%</text><text x="36" y="108" text-anchor="end" class="project-chart-axis">50%</text><text x="36" y="183" text-anchor="end" class="project-chart-axis">0%</text>${ticks.map(tick=>`<line class="project-chart-tick" x1="${tick.x.toFixed(1)}" y1="180" x2="${tick.x.toFixed(1)}" y2="185"></line><text x="${tick.x.toFixed(1)}" y="199" text-anchor="${tick.x>548?'end':'middle'}" class="project-chart-axis">${escapeHTML(tick.label)}</text>`).join('')}${bars}${segments}${points.map((point,index)=>`${point.note?`<circle class="project-chart-note-ring" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="6.4" fill="none" stroke="#2c5354" stroke-width="1" opacity=".45" pointer-events="none"></circle>`:''}<circle class="project-chart-point" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="${point.period===last.period?4.2:3.3}" fill="${historyStatusColor(point.status)}" data-chart-point="${index}" tabindex="0" aria-label="${escapeHTML(historyChartTooltip(point))}"></circle>`).join('')}<circle class="project-chart-last-ring" cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="7" fill="none" stroke="${historyStatusColor(last.status)}" stroke-width="1.3" opacity=".5"></circle><text x="${lastLabelX.toFixed(1)}" y="${lastLabelY.toFixed(1)}" text-anchor="${lastAnchor}" class="project-chart-last-label" fill="${historyStatusColor(last.status)}">${Math.round(last.value)}%</text></svg><div class="project-chart-tooltip" hidden></div></div><div class="project-chart-selection" hidden></div><div class="project-chart-legend">${legend.map(([,status])=>`<span><i style="background:${historyStatusColor(status)}"></i>${escapeHTML(status)}</span>`).join('')}${hasNotes?`<span class="project-chart-legend-note"><i></i>Mês com nota</span>`:''}${isRecurringTask?`<span class="project-chart-legend-bars" title="Barras: média das ocorrências do mês"><i style="background:#c85b54"></i>0–49%<i style="background:#d9a441"></i>50–79%<i style="background:#2b812f"></i>80–100%</span>`:''}<span class="project-chart-legend-gap"><i></i>Trecho sem medição</span></div><p class="project-chart-help">${isProject?'Toque ou clique em um ponto para ver a nota do mês.':'Toque ou clique em um ponto para ver os detalhes do mês.'} ${isRecurringTask?'Barras: média das ocorrências do mês. ':''}Linhas tracejadas indicam meses sem medição.</p><details class="project-chart-months"><summary>${selectedYear?`Ver meses de ${selectedYear}`:`Ver todos os meses`} (${points.length})</summary><div class="project-chart-month-groups">${monthsMarkup}</div></details></section>`;
    if(!$('#project-chart-dialog').open)$('#project-chart-dialog').showModal();
    bindHistoryChartTooltips(points,isProject);
  }
  function openProjectMonthEditor(periodArg){
    const allProjects=filteredProjects(),periods=projectHistoryPeriodRange(allProjects);
    if(!periods.length){toast('Ainda não há meses registrados.');return;}
    const wanted=String(periodArg||getSelectedProjectMonth()||'').replace('-','');
    const period=periods.includes(wanted)?wanted:periods[periods.length-1];
    const projects=allProjects.filter(project=>ownerExistsInMonth(project,period)),hasProjects=projects.length>0,monthClosed=projectMonthClosed(period),closedTitle='Mês fechado: reabra o mês na aba Progresso para editar.';
    const options=periods.map(item=>{const state=projectMonthState(item),suffix=getState().key==='closed'?' · fechado':getState().key==='ever-closed'?' · já fechado':getState().key==='reopened'?' · reaberto':'';return `<option value="${item}"${item===period?' selected':''}>${escapeHTML(projectPeriodLabel(item)+suffix)}</option>`;}).join('');
    const progressInput=(kind,id,value,name,auto,result,extra='',disabledTitle='')=>{const initial=value===null||value===undefined?'':Math.round(Number(value));return `<span class="project-month-progress-wrap"><input class="text-input project-month-progress-input" type="number" min="0" max="100" step="1" placeholder="—" value="${initial}" data-initial-value="${initial}" data-progress-kind="${kind}" data-progress-id="${escapeHTML(id)}" aria-label="Progresso de ${escapeHTML(name)} em ${escapeHTML(projectPeriodLabel(period))}" ${auto?`disabled title="${escapeHTML(disabledTitle||'Status final: meses após o fim são automáticos.')}"`:''}>${progressOriginBadge(result,{short:true,className:'project-month-origin'})}${extra}</span>`;};
    const statusSelect=(kind,id,status,name,auto,disabledTitle='')=>`<select class="text-input project-month-status-select" data-status-kind="${kind}" data-status-id="${escapeHTML(id)}" data-initial-value="${escapeHTML(status||'')}" aria-label="Status de ${escapeHTML(name)} em ${escapeHTML(projectPeriodLabel(period))}" ${auto?`disabled title="${escapeHTML(disabledTitle||'Status final: meses após o fim são automáticos.')}"`:''}>${historyStatusOptions(status||'')}</select>`;
    const rows=projects.map(project=>{
      const projectFinal=finalStatusForMonth(project,period),projectCurrentConcluida=currentConcluidaMonth(project,period),projectStandBy=isStandByProgressMonth(project,period),projectAuto=Boolean(projectFinal)||projectCurrentConcluida,projectProgressAuto=projectAuto||projectStandBy||monthClosed,projectCompletion=completionPeriod(project),projectCompleted=projectStatusClass(project.status)==='concluida',projectCompletedFrom=projectCompleted&&projectCompletion&&period>=projectCompletion,projectStatusValue=projectFinal||projectStatusForMonth(project,period)||(projectCompletedFrom?'Concluída':''),projectProgressValue=projectAuto?(projectCurrentConcluida?100:finalStatusProgress(project,projectFinal)):projectHistoryValue(project,period),projectResult=resolveProgress(project,{mode:'history',period});
      const projectControls=`${statusSelect('project',project.id,projectStatusValue,project.title,projectAuto||monthClosed,monthClosed?closedTitle:'')}${progressInput('project',project.id,projectProgressValue,project.title,projectProgressAuto,projectResult,'',monthClosed?closedTitle:'')}`,projectHabitNote=projectResult.detail.includes('consistência 3m');
      const taskRows=project.tasks.filter(task=>!task.deleted&&ownerExistsInMonth(task,period)).sort((a,b)=>(a.order??0)-(b.order??0)).map(task=>{const final=finalStatusForMonth(task,period),currentConcluida=currentConcluidaMonth(task,period),standBy=isStandByProgressMonth(task,period),auto=Boolean(final)||currentConcluida,habitCurrent=taskIsHabit(task)&&projectMonthKey(period)===projectMonthKey(isoToday())&&!projectMonthClosed(period),progressAuto=auto||standBy||habitCurrent||monthClosed,completion=completionPeriod(task),completed=projectStatusClass(task.status)==='concluida',completedFrom=completed&&completion&&period>=completion,statusValue=final||taskStatusForMonth(task,period)||(completedFrom?'Concluída':''),progressValue=auto?(currentConcluida?100:finalStatusProgress(task,final)):taskHistoryValue(task,period),taskResult=resolveProgress(task,{mode:'history',period}),habitBadge=taskIsHabit(task)?habitConsistencyBadge(task,period):'',habitLiveTitle='Mês atual do hábito: usa a aderência ao vivo; edite apenas meses passados.';return `<label class="project-month-status-row is-task"><span><small>${escapeHTML(task.code||'')}</small>${escapeHTML(task.title||'')}</span>${statusSelect('task',task.id,statusValue,task.title,auto||monthClosed,monthClosed?closedTitle:'')}${progressInput('task',task.id,progressValue,task.title,progressAuto,taskResult,habitBadge+recurringGlobalBadge(task,taskResult),monthClosed?closedTitle:habitCurrent?habitLiveTitle:'')}</label>`;}).join('');
      return `<section class="project-month-status-group"><label class="project-month-status-row is-project"><span><small>P${escapeHTML(project.code||'')}</small>${escapeHTML(project.title||'')}${projectHabitNote?'<em class="project-month-habit-note">Hábitos pela consistência 3m</em>':''}</span>${projectControls}</label>${taskRows}</section>`;
    }).join('');
    $('#project-chart-title').textContent=`Editar ${projectPeriodLabel(period)}`;
    $('#project-chart-content').innerHTML=`<div class="project-month-status-editor"><div class="project-month-status-period"><label>Mês<select id="project-month-status-period" class="text-input">${options}</select></label><span>Progresso e status do mês. Os selos indicam a origem do valor: manual, valor do mês, snapshot, status final, Stand-by ou hábito. Projetos/atividades que ainda não existiam no mês não aparecem. Meses após o fim de itens com status final são automáticos: o status é repetido e o progresso replicado. Meses em Stand-by usam o progresso herdado: o progresso fica bloqueado, mas o status continua editável. Em hábitos, o valor do mês aparece na atividade; o projeto usa a consistência 3m, mostrada no selo 3m.</span></div><div class="project-month-status-list">${rows||`<p class="planner-empty">Nenhum projeto existia em ${escapeHTML(projectPeriodLabel(period))}.</p>`}</div><div class="project-month-status-actions"><button type="button" class="secondary-button compact-button" id="project-month-status-close" data-status-period="${period}" ${(!hasProjects||projectMonthClosed(period))?'disabled title="'+(projectMonthClosed(period)?'Mês já fechado.':'Nenhum projeto existia neste mês.')+'"':''}>${projectMonthClosed(period)?'Mês fechado':'Fechar mês'}</button><button type="button" class="primary-button compact-button" id="project-month-status-save" data-status-period="${period}" ${hasProjects&&!monthClosed?'':'disabled title="'+(monthClosed?closedTitle:'Nenhum projeto existia neste mês.')+'"'}>Salvar mês</button></div></div>`;
    const dialog=$('#project-chart-dialog');if(!dialog.open)dialog.showModal();
  }
  function applyProjectMonthEdits(period){
    if(!period)return;
    const targetFor=(kind,id)=>{const project=projectList().find(item=>kind==='project'?item.id===id:item.tasks.some(task=>task.id===id));return{project,target:kind==='project'?project:project?.tasks.find(task=>task.id===id)};};
    for(const select of $$('.project-month-status-select')){
      const{project,target}=targetFor(select.dataset.statusKind,select.dataset.statusId);
      if(!target||!project||select.disabled)continue;
      if(select.value===String(select.dataset.initialValue??''))continue;
      if(!target.statusHistory||typeof target.statusHistory!=='object'||Array.isArray(target.statusHistory))target.statusHistory={};
      if(select.value)target.statusHistory[period]=select.value;else delete target.statusHistory[period];
      target.updatedAt=stamp();project.updatedAt=stamp();
    }
    for(const input of $$('.project-month-progress-input')){
      if(input.disabled)continue;
      if(input.value.trim()===String(input.dataset.initialValue??'').trim())continue;
      const{project,target}=targetFor(input.dataset.progressKind,input.dataset.progressId);
      if(!target||!project)continue;
      if(!target.history||typeof target.history!=='object')target.history={};
      const value=input.value.trim()===''?null:projectValue(input.value);
      if(value===null)delete target.history[period];else target.history[period]=value;
      target.updatedAt=stamp();project.updatedAt=stamp();
    }
  }
  function saveProjectMonthEdits(period){
    if(!period)return;
    applyProjectMonthEdits(period);
    saveLocal();$('#project-chart-dialog').close();renderProjects();toast(`Progresso e status de ${projectPeriodLabel(period)} salvos.`);
  }
  function closeProjectMonthFromEditor(period){
    if(!period)return;
    const monthKey=`${period.slice(0,4)}-${period.slice(4)}`;
    if(projectMonthClosed(monthKey)){toast('Este mês já foi fechado. Use “Reabrir histórico” para editar.');return;}
    applyProjectMonthEdits(period);
    saveLocal();
    setSelectedProjectMonth(monthKey);
    setProjectMonthEditMode(false);
    showProjectClosePreview(monthKey);
  }
  function projectClosePreviewGroups(monthKey){
    const groups=[];
    for(const project of projectList()){
      if(!ownerExistsInMonth(project,monthKey))continue;
      groups.push({project,tasks:project.tasks.filter(task=>!task.deleted&&ownerExistsInMonth(task,monthKey)).sort((a,b)=>(a.order??0)-(b.order??0))});
    }
    return groups;
  }
  function projectClosePreviewValue(value){return value===null||value===undefined?'—':`${Math.round(value)}%`;}
  function projectClosePreviewResult(project,monthKey){return resolveProgress(project,{mode:'month',monthKey});}
  function taskClosePreviewResult(task,monthKey){
    if(isStandByProgressMonth(task,monthKey))return resolveProgress(task,monthKey===isoToday().slice(0,7)?{mode:'current'}:{mode:'month',monthKey});
    if(monthKey===isoToday().slice(0,7)&&projectStatusClass(task.status)==='concluida')return progressResult(100,'final','month',{monthKey,detail:'Concluída: 100% automático.'});
    const final=finalStatusForMonth(task,monthKey);
    if(final){
      const value=finalStatusProgress(task,final);
      if(value!==null)return progressResult(value,'final','month',{monthKey});
      const recorded=projectValue(task.history?.[projectMonthPeriod(monthKey)]);
      return recorded!==null?progressResult(recorded,projectMonthClosed(monthKey)?'snapshot':'recorded','month',{monthKey}):progressResult(null,'empty','month',{monthKey,detail:'Status final sem progresso registrado.'});
    }
    if(monthKey===isoToday().slice(0,7)&&!projectMonthClosed(monthKey)&&task.recurring&&!taskIsHabit(task))return resolveProgress(task,{mode:'current'});
    if(taskIsHabit(task)){
      const stats=habitMonthStats(task,monthKey);
      return stats.percent===null?progressResult(null,'empty','month',{monthKey,detail:habitMonthDetail(stats,monthKey)}):progressResult(stats.percent,'habit','month',{monthKey,detail:habitMonthDetail(stats,monthKey)});
    }
    const recorded=projectValue(task.history?.[projectMonthPeriod(monthKey)]);
    if(recorded!==null)return progressResult(recorded,projectMonthClosed(monthKey)?'snapshot':'recorded','month',{monthKey});
    return resolveProgress(task,monthKey===isoToday().slice(0,7)?{mode:'current'}:{mode:'month',monthKey});
  }
  function closePreviewOriginBadge(result){return result.value===null?'<span class="progress-origin is-empty">Sem medição</span>':progressOriginBadge(result,{short:true,className:'project-close-preview-origin'});}
  function showProjectClosePreview(monthKey){
    const key=progressMonthKeyValue(monthKey);
    if(!/^\d{4}-\d{2}$/.test(key))return;
    if(key>isoToday().slice(0,7)){toast('Meses futuros são apenas previsão e não podem ser fechados.');return;}
    if(projectMonthClosed(key)){toast('Este mês já foi fechado. Use “Reabrir histórico” para editar.');return;}
    projectClosePreviewMonth=key;
    const groups=projectClosePreviewGroups(key),count=groups.reduce((sum,group)=>sum+1+group.tasks.length,0),current=key===isoToday().slice(0,7);
    $('#project-close-preview-title').textContent=`Fechar ${projectPeriodLabel(projectMonthKey(key))}`;
    $('#project-close-preview-note').textContent=current?'Prévia do que será gravado. O projeto usa o progresso global com a consistência 3m dos hábitos até este mês; o hábito guarda a aderência do mês. Os selos mostram a origem do valor. O fechamento não é gravado até confirmar.':'Prévia do que será gravado. Itens sem medição ficam “—”; o status usa a marcação do mês ou o último status registrado. O projeto usa a consistência 3m dos hábitos até este mês. Os selos mostram a origem do valor. O fechamento não é gravado até confirmar.';
    $('#project-close-preview-content').innerHTML=groups.length?'<div class="project-close-preview-row is-head"><span>Item</span><span>Status</span><span class="project-close-preview-value">Progresso</span></div>'+groups.map(({project,tasks})=>{
      const projectResult=projectClosePreviewResult(project,key),projectStatus=statusForMonthOnClose(project,key);
      const taskMarkup=tasks.map(task=>{const result=taskClosePreviewResult(task,key),status=statusForMonthOnClose(task,key);return `<div class="project-close-preview-row is-task"><span><small>${escapeHTML(task.code||'')}</small>${escapeHTML(task.title)}</span><span>${escapeHTML(status||'—')}</span><span class="project-close-preview-value"><b>${projectClosePreviewValue(result.value)}</b>${closePreviewOriginBadge(result)}</span></div>`;}).join('');
      return `<section class="project-close-preview-group"><div class="project-close-preview-row is-project"><span><small>P${escapeHTML(project.code||'')}</small><strong>${escapeHTML(project.title)}</strong></span><span>${escapeHTML(projectStatus||'—')}</span><span class="project-close-preview-value"><b>${projectClosePreviewValue(projectResult.value)}</b>${closePreviewOriginBadge(projectResult)}</span></div>${taskMarkup}</section>`;
    }).join(''):`<p class="planner-empty">Nenhum projeto existia em ${escapeHTML(projectPeriodLabel(projectMonthKey(key)))}. Nada será salvo.</p>`;
    const confirm=$('#project-close-preview-confirm');if(confirm)confirm.disabled=!count;
    const dialog=$('#project-close-preview-dialog');if(dialog&&!dialog.open)dialog.showModal();
  }
  function confirmProjectClosePreview(){
    const key=projectClosePreviewMonth;if(!key)return;
    $('#project-close-preview-dialog').close();
    if($('#project-chart-dialog').open)$('#project-chart-dialog').close();
    setSelectedProjectMonth(key);setProjectMonthEditMode(false);
    closeProjectMonth();
  }
  function historyEditorPeriods(owner){const completion=completionPeriod(owner),currentPeriod=projectMonthKey(isoToday()),keys=[...new Set([...Object.keys(owner?.history||{}),...Object.keys(owner?.statusHistory||{}),...(completion?[completion]:[])])].filter(period=>/^\d{6}$/.test(period)).sort(),startKey=ownerStartPeriod(owner)||keys[0]||currentPeriod,start=startKey<=currentPeriod?startKey:currentPeriod,periods=[],cursor=safeDate(`${start.slice(0,4)}-${start.slice(4)}-01`),end=safeDate(`${currentPeriod.slice(0,4)}-${currentPeriod.slice(4)}-01`);while(cursor<=end){periods.push(`${cursor.getFullYear()}${String(cursor.getMonth()+1).padStart(2,'0')}`);cursor.setMonth(cursor.getMonth()+1);}return periods;}
  function renderHistoryEditor(selector,owner){
    const target=$(selector);if(!target)return;
    target.innerHTML=`<h3>Histórico mensal</h3><p class="schedule-hint">Progresso e status de cada mês. Os selos mostram a origem do valor preenchido: manual, valor do mês, snapshot, status final, Stand-by ou hábito. Meses após o fim de itens com status final são automáticos: o status é repetido e o progresso replicado. Meses em Stand-by usam o progresso herdado: o progresso fica bloqueado, mas o status continua editável. Meses fechados ficam bloqueados: reabra o mês na aba Progresso para editar.</p><div class="project-history-editor-grid">${historyEditorPeriods(owner).map(period=>{
      const currentConcluida=currentConcluidaMonth(owner,period),auto=monthAfterCompletion(owner,period)||currentConcluida,autoStatus=finalStatusForMonth(owner,period)||(currentConcluida?'Concluída':''),completion=completionPeriod(owner),completed=projectStatusClass(owner?.status)==='concluida',completedFrom=completed&&completion&&period>=completion,result=resolveProgress(owner,{mode:'history',period}),standBy=isStandByProgressMonth(owner,period),monthClosed=projectMonthClosed(period),habitCurrent=taskIsHabit(owner)&&projectMonthKey(period)===projectMonthKey(isoToday())&&!projectMonthClosed(period),progressDisabled=auto||standBy||habitCurrent||monthClosed,progressTitle=monthClosed?'Mês fechado: reabra o mês na aba Progresso para editar.':habitCurrent?'Mês atual do hábito: usa a aderência ao vivo; edite apenas meses passados.':standBy?'Stand-by: progresso herdado do mês anterior.':'Mês após o fim: progresso e status automáticos.',storedProgress=projectValue(owner?.history?.[period]),autoStored=storedProgress!==null&&isStoredRecurringAutoValue(owner,period,storedProgress),useDerived=!auto&&!projectMonthClosed(period)&&(storedProgress===null||autoStored||(taskIsHabit(owner)&&projectMonthKey(period)===projectMonthKey(isoToday()))),derivedProgress=useDerived?result.value:null,progress=auto?(currentConcluida?100:finalStatusProgress(owner,autoStatus)):(standBy?result.value:(useDerived?derivedProgress:storedProgress)),displayProgress=progress===null||progress===undefined?'':Math.round(Number(progress)),progressDerived=Boolean(standBy)||Boolean(useDerived&&derivedProgress!==null),status=auto?autoStatus:(owner?.statusHistory?.[period]||(completedFrom?'Concluída':'')),monthState=projectMonthState(period),stateIcon=monthState.key==='closed'?' 🔒':monthState.key==='ever-closed'||monthState.key==='reopened'?' ↺':'';
      return `<label${auto?' class="is-auto"':''}><span title="${escapeHTML(monthState.title)}">${escapeHTML(projectPeriodLabel(period))}${stateIcon}</span><span class="project-history-editor-value"><input class="text-input" type="number" min="0" max="100" step="1" data-form-history="${period}" value="${displayProgress}" data-initial-value="${displayProgress}" data-derived="${progressDerived?'true':'false'}" aria-label="Progresso de ${escapeHTML(projectPeriodLabel(period))}" ${progressDisabled?`disabled title="${progressTitle}"`:''}>${progressOriginBadge(result,{short:true,className:'project-history-editor-origin'})}${recurringGlobalBadge(owner,result)}</span><select class="text-input" data-form-status="${period}" aria-label="Status de ${escapeHTML(projectPeriodLabel(period))}" ${auto||monthClosed?`disabled title="${monthClosed?'Mês fechado: reabra o mês na aba Progresso para editar.':'Mês após o fim: progresso e status automáticos.'}"`:''}>${historyStatusOptions(status)}</select></label>`;
    }).join('')}</div>`;
  }
  function readHistoryEditor(selector){
    const history={};
    $$(`${selector} [data-form-history]`).forEach(input=>{
      const derived=input.dataset.derived==='true',initial=String(input.dataset.initialValue??'').trim(),current=input.value.trim();
      if(derived&&current===initial)return;
      const value=current===''?null:projectValue(current);
      if(value!==null)history[input.dataset.formHistory]=value;
    });
    return history;
  }
  function readStatusHistoryEditor(selector){const statuses={};$$(`${selector} [data-form-status]`).forEach(select=>{statuses[select.dataset.formStatus]=select.value;});return statuses;}
  function applyStatusHistoryEditor(selector,owner){if(!owner)return;const statuses=readStatusHistoryEditor(selector);if(!owner.statusHistory||typeof owner.statusHistory!=='object'||Array.isArray(owner.statusHistory))owner.statusHistory={};for(const [period,value] of Object.entries(statuses)){if(value)owner.statusHistory[period]=value;else delete owner.statusHistory[period];}}
  function projectHistoryRecordedPeriods(projects){const keys=new Set();for(const project of projects){for(const key of Object.keys(project.history||{}))keys.add(key);for(const key of Object.keys(project.statusHistory||{}))keys.add(key);const projectStart=ownerStartPeriod(project);if(projectStart)keys.add(projectStart);const projectCompletion=completionPeriod(project);if(projectCompletion)keys.add(projectCompletion);for(const task of project.tasks||[]){for(const key of Object.keys(task.history||{}))keys.add(key);for(const key of Object.keys(task.statusHistory||{}))keys.add(key);const taskStart=ownerStartPeriod(task);if(taskStart)keys.add(taskStart);const taskCompletion=completionPeriod(task);if(taskCompletion)keys.add(taskCompletion);for(const item of task.occurrences||[]){const key=String(item.date||'').slice(0,7).replace('-','');if(/^\d{6}$/.test(key))keys.add(key);}}}return [...keys].filter(key=>/^\d{6}$/.test(key)).sort();}
  function projectHistoryPeriodRange(projects){const recorded=projectHistoryRecordedPeriods(projects),periods=[],start=recorded[0]||projectMonthKey(isoToday()),endKey=projectMonthKey(isoToday()),cursor=safeDate(`${start.slice(0,4)}-${start.slice(4)}-01`),end=safeDate(`${endKey.slice(0,4)}-${endKey.slice(4)}-01`);while(cursor<=end){periods.push(`${cursor.getFullYear()}${String(cursor.getMonth()+1).padStart(2,'0')}`);cursor.setMonth(cursor.getMonth()+1);}return periods;}
  function projectHistoryAllView(projects){
    const periods=projectHistoryPeriodRange(projects);
    const header=periods.map(period=>{const state=projectMonthState(period),icon=getState().key==='closed'?'🔒':getState().key==='ever-closed'||getState().key==='reopened'?'↺':'';return `<th class="project-history-month is-${getState().key}" data-history-month-status="${period}" title="${escapeHTML(`${getState().title} Editar progresso e status de ${projectPeriodLabel(period)}.`)}">${escapeHTML(projectPeriodLabel(period))}${icon?`<span class="project-history-state" aria-hidden="true">${icon}</span>`:''}</th>`;}).join('');
    const rowKey=(owner,id)=>`${owner}:${id}`;
    const editingRow=(owner,id)=>projectHistoryEditTargets.has(rowKey(owner,id));
    const rowActions=(owner,id)=>editingRow(owner,id)
      ?`<span class="project-history-row-actions"><button type="button" class="primary-button compact-button" data-history-save-row="${rowKey(owner,id)}">Salvar</button><button type="button" class="secondary-button compact-button" data-history-cancel-row="${rowKey(owner,id)}">Cancelar</button></span>`
      :`<button type="button" class="small-edit" data-history-edit-row="${rowKey(owner,id)}" title="Editar meses deste item">Meses</button>`;
    const historyCell=(owner,period,isProject)=>{
      if(!ownerExistsInMonth(owner,period))return `<td class="project-history-cell"><span class="project-history-empty" title="Antes do início do projeto/atividade">—</span></td>`;
      const result=resolveProgress(owner,{mode:'history',period}),value=result.value,inputValue=value===null||value===undefined?'':Math.round(Number(value)),originBadge=progressOriginBadge(result,{short:true,className:'project-history-origin'}),statusTag=isProject?projectMonthStatusTag(owner,period):taskMonthStatusTag(owner,period),kind=isProject?'project':'task',key=rowKey(kind,owner.id),editing=projectHistoryEditTargets.has(key),habitCurrent=taskIsHabit(owner)&&projectMonthKey(period)===projectMonthKey(isoToday())&&!projectMonthClosed(period),monthClosed=projectMonthClosed(period);
      return `<td class="project-history-cell">${editing?`<input class="project-history-input" type="number" min="0" max="100" step="1" value="${inputValue}" data-history-owner="${kind}" data-history-id="${escapeHTML(owner.id)}" data-history-period="${period}" data-history-row="${key}" data-initial-value="${inputValue}" aria-label="${escapeHTML(projectPeriodLabel(period))}" ${monthClosed||habitCurrent||monthAfterCompletion(owner,period)||currentConcluidaMonth(owner,period)||isStandByProgressMonth(owner,period)?`disabled title="${monthClosed?'Mês fechado: reabra o mês na aba Progresso para editar.':habitCurrent?'Mês atual do hábito: usa a aderência ao vivo; edite apenas meses passados.':'Mês após o fim, mês atual Concluída ou Stand-by: progresso automático.'}"`:''}>`:historyValueLabel(value)}${originBadge}${statusTag}</td>`;
    };
    let rows='';
    for(const project of projects){
      const projectEditing=editingRow('project',project.id),projectGlobalResult=resolveProgress(project,{mode:'current'}),projectTasks=projectTasksForView(project).sort((a,b)=>(a.order??0)-(b.order??0)),projectCollapsed=collapsedProjectHistory.has(project.id),projectToggle=projectTasks.length?`<button type="button" class="recurring-expand project-history-expand${projectCollapsed?' is-collapsed':''}" data-toggle-history-project="${escapeHTML(project.id)}" aria-expanded="${projectCollapsed?'false':'true'}" aria-label="${projectCollapsed?'Mostrar':'Ocultar'} atividades de ${escapeHTML(project.title)}">${projectCollapsed?'▸':'▾'}</button>`:'';
      rows+=`<tr class="project-history-project-row${projectEditing?' is-history-row-editing':''}"><td><div class="project-history-name-wrap">${projectToggle}${projectEditing?`<strong>P${escapeHTML(project.code||'')} · ${escapeHTML(project.title)}</strong>`:`<button type="button" class="project-history-name project-history-project-name" data-open-project="${escapeHTML(project.id)}" title="Abrir ${escapeHTML(project.title)}"><strong>P${escapeHTML(project.code||'')} · ${escapeHTML(project.title)}</strong></button>`}${projectEditing?'':`<button type="button" class="small-edit" data-edit-project="${escapeHTML(project.id)}" title="Editar projeto">Editar</button>`}${rowActions('project',project.id)}<button class="small-edit project-chart-button" type="button" data-project-chart="${escapeHTML(project.id)}">Gráfico</button></div></td><td>${escapeHTML(project.type||'Projeto')}</td><td>${escapeHTML(project.startDate||'—')}</td><td>${escapeHTML(project.endDate||'—')}</td><td><span class="project-status project-status-${projectStatusClass(projectStatus(project))}">${escapeHTML(projectStatus(project))}</span></td><td>${progressLabel(projectGlobalResult.value)}${progressOriginBadge(projectGlobalResult,{short:true,className:'project-history-origin'})}</td>${periods.map(period=>historyCell(project,period,true)).join('')}</tr>`;
      for(const task of projectTasks){
        const taskEditing=editingRow('task',task.id),taskGlobalResult=resolveProgress(task,{mode:'current'});
        rows+=`<tr class="${taskEditing?'is-history-row-editing':''}"${projectCollapsed?' hidden':''}><td class="project-history-activity"><div class="project-history-activity-inner"><span>${escapeHTML(task.code||'')}</span>${taskEditing?escapeHTML(task.title||''):`<button type="button" class="project-history-name" data-open-project-task="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" title="Abrir ${escapeHTML(task.title||'')}">${escapeHTML(task.title||'')}</button>`}${taskEditing?'':`<button type="button" class="small-edit" data-edit-project-task="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" title="Editar atividade">Editar</button>`}${rowActions('task',task.id)}<button class="small-edit project-chart-button" type="button" data-task-chart="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}">Gráfico</button></div></td><td>${escapeHTML(task.type||'Tarefa')}</td><td>${escapeHTML(task.startDate||project.startDate||'—')}</td><td>${escapeHTML(task.endDate||project.endDate||'—')}</td><td><span class="project-status project-status-${projectStatusClass(task.status||'Em andamento')}">${escapeHTML(task.status||'Em andamento')}</span></td><td>${progressLabel(taskGlobalResult.value)}${progressOriginBadge(taskGlobalResult,{short:true,className:'project-history-origin'})}</td>${periods.map(period=>historyCell(task,period,false)).join('')}</tr>`;
      }
    }
    const actions=`<button type="button" class="secondary-button compact-button" id="project-history-status">Editar mês</button>`;
    return `<div class="project-history-controls"><div class="project-history-actions">${actions}<span>${periods.length} períodos até ${escapeHTML(projectPeriodLabel(projectMonthKey(isoToday())))} · ${projects.length} projetos</span></div><p class="project-history-hint">Clique no nome do projeto/atividade para abrir a tela; “Editar” abre o cadastro e “Meses” edita só os meses daquele item. “Editar mês” edita progresso e status juntos. “—” = sem medição (inclusive mês fechado sem snapshot, que não é recalculado). Meses passados já fechados não recalculam recorrência/hábito; use “Meses” para ajustar manualmente. Selos de origem: <strong>global</strong> = média ponderada das ocorrências; <strong>mês</strong> = valor registrado ou cálculo de mês aberto; <strong>snapshot</strong> = mês fechado; <strong>previsão</strong> = mês futuro; <strong>final</strong> = status final; <strong>herdado</strong> = Stand-by. No cabeçalho: 🔒 = mês fechado; ↺ = já fechado/reaberto (manual).</p></div><div class="action-list-scroll project-history-matrix-wrap"><table class="action-list-table project-history-matrix"><thead><tr><th>Projeto / Atividade</th><th>Tipo</th><th>Início</th><th>Fim</th><th>Status</th><th>% concluído</th>${header}</tr></thead><tbody>${rows||`<tr><td colspan="${6+periods.length}">Nenhum projeto cadastrado.</td></tr>`}</tbody></table></div>`;
  }
  function updateProjectMonthControls(){
    const snapshot=$('#project-snapshot'),reopen=$('#project-reopen-history'),inProgress=getProjectViewState()==='progress',monthState=projectMonthState(getSelectedProjectMonth()),closed=monthState.key==='closed',future=monthState.key==='forecast',past=getSelectedProjectMonth()<isoToday().slice(0,7);
    if(snapshot){
      snapshot.classList.toggle('hidden',!inProgress);
      snapshot.textContent=future?'Mês futuro':closed&&!getProjectMonthEditMode()?'Mês fechado':'Fechar mês';
      snapshot.disabled=!inProgress||future||(closed&&!getProjectMonthEditMode());
      snapshot.title=!inProgress?'Disponível na aba Progresso.':future?'Mês futuro: previsão do progresso global; não pode ser fechado.':getProjectMonthEditMode()?(past?'Salva as edições manuais do histórico e fecha o mês.':'Salva os status do mês e fecha com o progresso automático.'):closed?'Mês fechado. Reabra o histórico para editar.':'Calcula e fecha o mês selecionado.';
    }
    if(reopen){
      reopen.textContent=past?'Reabrir histórico':'Reabrir mês';
      reopen.classList.toggle('hidden',!inProgress||future||!closed||getProjectMonthEditMode());
    }
  }

  function refreshProjectCardStatus(project){
    const card=document.querySelector(`.project-card[data-project-id="${project.id}"]`);
    if(!card)return;
    const status=projectStatusForMonth(project,getSelectedProjectMonth());let statusTag=card.querySelector('.project-card-status');
    if(!statusTag&&status){statusTag=document.createElement('span');const title=card.querySelector('.project-card-title strong');if(title)title.append(document.createTextNode(' '),statusTag);}
    if(statusTag){statusTag.textContent=status;statusTag.className=`project-card-status is-${projectStatusClass(status)}`;statusTag.classList.toggle('hidden',!status);}
    const progress=projectProgressForMonth(project,getSelectedProjectMonth()),bar=card.querySelector('.project-progress-row .project-progress span'),label=card.querySelector('.project-progress-row > b');
    if(bar)bar.style.width=`${progress??0}%`;
    if(label)label.textContent=progressLabel(progress);
    const subtitle=card.querySelector('.project-card-title small');
    if(subtitle){const tasks=projectTasksForView(project),finalized=statusIsFinal(status),startLabel=projectStartLabel(project),endLabel=projectEndLabel(project);subtitle.textContent=`${tasks.length} ${tasks.length===1?'atividade':'atividades'}${startLabel?` · Início ${startLabel}`:''}${finalized&&endLabel?` · Fim ${endLabel}`:''}`;}
  }
  function refreshTaskStatusRow(project,task){
    const editButton=document.querySelector(`[data-edit-project-task="${task.id}"][data-project-id="${project.id}"]`),row=editButton?.closest('.project-task-row');
    if(row){
      const status=taskStatusForMonth(task,getSelectedProjectMonth()),completed=status==='Concluída',done=completed,excluded=PROJECT_EXCLUDED_STATUSES.has(status),progress=taskProgressForMonth(task,getSelectedProjectMonth());let statusTag=row.querySelector('.project-task-status');if(!statusTag&&status){statusTag=document.createElement('span');const titleRow=row.querySelector('.project-task-title-row');(titleRow||row).append(statusTag);}const bar=row.querySelector('.project-task-progress-cell .project-list-progress span'),input=row.querySelector('[data-project-progress]'),unit=row.querySelector('.project-task-progress-cell > em'),check=row.querySelector('.project-task-check');
      row.classList.toggle('is-done',done);row.classList.toggle('is-excluded',excluded);
      if(statusTag){statusTag.textContent=status;statusTag.className=`project-task-status is-${projectStatusClass(status)}`;statusTag.classList.toggle('hidden',!status);}
      if(bar)bar.style.width=`${progress??0}%`;
      if(input)input.value=progress===null?'':Math.round(progress);
      if(unit)unit.textContent=progress===null?'—':'%';
      if(check){check.textContent=completed?'✓':'';check.classList.toggle('is-habit-done',taskIsHabit(task)&&completed);check.setAttribute('aria-label',`${completed?'Reabrir':'Concluir'} ${task.title}`);}
    }
    refreshProjectCardStatus(project);
  }
  function renderProjects(){
    renderProjectFilters();
    const content=$('#projects-content');if(!content)return;
    const projects=filteredProjects(),monthLabel=fmtDate(`${getSelectedProjectMonth()}-01`,{month:'long',year:'numeric'}),monthCurrent=getSelectedProjectMonth()===isoToday().slice(0,7),period=projectMonthPeriod(),monthState=projectMonthState(getSelectedProjectMonth()),closed=monthState.key==='closed',futureMonth=monthState.key==='forecast';
    if(getProjectMonthEditMode()&&!closed&&getSelectedProjectMonth()<isoToday().slice(0,7))setProjectMonthEditMode(false);
    const monthStatus=futureMonth?'Mês futuro · previsão do progresso global · não é salvo no histórico':projectMonthManualProgress()?'Editando o histórico manualmente · digite os valores salvos':getProjectMonthEditMode()?'Editando os status do mês · progresso automático':closed?'Mês fechado · use “Reabrir histórico” para editar':monthState.key==='ever-closed'?'Mês passado já fechado · valores manuais, sem recálculo':monthState.key==='reopened'?'Mês atual reaberto · recalculando pelas recorrências/hábitos':'As atividades mostram o progresso do mês; o projeto usa a consistência 3m dos hábitos · os selos indicam a origem do valor';
    $('.project-toolbar').classList.toggle('hidden',getProjectViewState()==='habits');
    const statusFilterLabel=$('#project-filter-status-label');
    if(statusFilterLabel){const progressView=getProjectViewState()==='progress';statusFilterLabel.textContent=progressView?'Status do mês':'Status';const statusFilterField=statusFilterLabel.parentElement;if(statusFilterField)statusFilterField.title=progressView?`Filtra pelo status de ${monthLabel}.`:'Filtra pelo status atual do cadastro.';}
    $$('.project-tab').forEach(button=>button.classList.toggle('active',button.dataset.projectView===getProjectViewState()));
    captureProjectScroll();
    const monthBar=`<div class="project-month-bar${getProjectMonthEditMode()?' is-editing':''}"><div class="project-month-nav"><button type="button" class="secondary-button compact-button" data-project-month-shift="-1" aria-label="Mês anterior">‹</button><input type="month" id="project-month" class="text-input" value="${getSelectedProjectMonth()}" aria-label="Mês do progresso"><button type="button" class="secondary-button compact-button" data-project-month-shift="1" aria-label="Próximo mês">›</button><button type="button" class="text-button" data-project-month-today>Atual</button></div><span class="project-month-status-line"><span class="project-month-state is-${monthState.key}" title="${escapeHTML(monthState.title)}">${escapeHTML(monthState.label)}</span> Progresso de ${escapeHTML(monthLabel)}${monthCurrent?' · mês atual':''} · ${escapeHTML(monthStatus)}</span></div>`;
    if(getProjectViewState()==='habits')content.innerHTML=renderHabitsView();
    else if(getProjectViewState()==='progress')content.innerHTML=monthBar+(projects.length?`<div class="project-board">${projects.map(projectCard).join('')}</div>`:'<div class="empty-state"><span>◈</span><h3>Nenhum projeto encontrado</h3><p>Crie um projeto ou ajuste os filtros.</p></div>');
    else if(getProjectViewState()==='recurring')content.innerHTML=recurringView(projects);
    else if(getProjectViewState()==='calendar')content.innerHTML=projectCalendarView();
    else if(getProjectViewState()==='gantt')content.innerHTML=projectGanttView(projects);
    else if(getProjectViewState()==='history')content.innerHTML=projectHistoryAllView(projects);
    else content.innerHTML=projectListView(projects);
    content.classList.toggle('is-history-editing',getProjectMonthEditMode());
    restoreProjectScroll();
    updateProjectMonthControls();
    if($('#project-focus-dialog')?.open)renderProjectFocus();
    if($('#project-activity-dialog')?.open)renderProjectActivity();
  }
  function openProjectDialog(id=''){const project=projectList().find(item=>item.id===id);$('#project-form').reset();$('#project-id').value=project?.id||'';$('#project-dialog-title').textContent=project?'Editar projeto':'Novo projeto';$('#project-code').value=project?.code||'';$('#project-order').value=project?.order??projectList().length;$('#project-title').value=project?.title||'';$('#project-description').value=project?.description||'';const projectAreas=orderedActionAreas();$('#project-area').innerHTML='<option value="">Sem área</option>'+projectAreas.map(item=>`<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)}</option>`).join('');if(project?.areaId&&!projectAreas.some(item=>item.id===project.areaId))$('#project-area').insertAdjacentHTML('beforeend',`<option value="${escapeHTML(project.areaId)}">Área indisponível</option>`);$('#project-area').value=project?.areaId||'';$('#project-status').value=project?.status||'Em andamento';$('#project-start').value=project?.startDate||'';$('#project-end').value=project?.endDate||'';$('#project-icon').value=project?.icon||'◈';$('#project-color').value=project?.color||'#6657e8';$('#project-type').value=project?.type||'Descrição';$('#project-notes').value=project?.notes||'';$('#delete-project').classList.toggle('hidden',!project);renderHistoryEditor('#project-history-editor',project);$('#project-dialog').showModal();}
  function saveProject(event){event.preventDefault();const id=$('#project-id').value||uid(),existing=projectList().find(project=>project.id===id),now=stamp(),code=$('#project-code').value.trim()||String(Date.now()).slice(-6);const areaId=$('#project-area').value;const next={id,code,order:Number($('#project-order').value)||0,title:$('#project-title').value.trim(),description:$('#project-description').value.trim(),areaId,area:actionAreaName({areaId}),status:$('#project-status').value,startDate:$('#project-start').value,endDate:completionEndDate($('#project-status').value,$('#project-end').value),icon:$('#project-icon').value.trim()||'◈',color:$('#project-color').value,type:$('#project-type').value,notes:$('#project-notes').value.trim(),history:existing?.history||{},statusHistory:existing?.statusHistory||{},monthNotes:existing?.monthNotes||{},monthNotesUpdatedAt:existing?.monthNotesUpdatedAt||{},source:existing?.source||'app',tasks:existing?.tasks||[],updatedAt:now,deleted:false};if(!next.title)return;getState().projects=getState().projects.filter(project=>project.id!==id);getState().projects.push(next);saveLocal();$('#project-dialog').close();renderProjects();toast('Projeto salvo.');}
  function deleteProject(){const id=$('#project-id').value,project=projectList().find(item=>item.id===id);if(!project||!confirm(`Excluir “${project.title}”?`))return;project.deleted=true;project.updatedAt=stamp();saveLocal();$('#project-dialog').close();renderProjects();toast('Projeto excluído.');}
  function updateProjectTaskProgressMode(){
    const habit=taskTypeIsHabit($('#project-task-type').value),recurring=$('#project-task-recurring').value==='yes',status=$('#project-task-status').value,finalStatus=statusIsFinal(status),standBy=projectStatusClass(status)==='stand-by',automatic=habit||recurring||finalStatus||standBy,mode=$('#project-task-progress-mode'),month=$('#project-task-progress').dataset.month;
    if(status==='Concluída')$('#project-task-progress').value=100;
    mode.textContent=finalStatus?'Status final':standBy?'Stand-by':habit?'Hábito':recurring?'Global':'Manual';
    mode.className=`progress-mode ${automatic?'is-automatic':'is-manual'}`;
    mode.title=finalStatus?(status==='Concluída'?'Concluída: 100% automático em todos os meses.':`${status}: progresso replicado do mês de encerramento.`):standBy?'Stand-by: herda o progresso do mês anterior.':habit?`Hábito: o campo mostra a aderência do mês${month?` (${projectPeriodLabel(projectMonthKey(month))})`:''} até hoje. O progresso global usa a consistência dos últimos 3 meses (pesos 3/2/1).`:recurring?'Global: média ponderada das ocorrências (pesos 3/2/1 nas 12 mais recentes).':'Manual: progresso informado por você.';
    $('#project-task-progress').disabled=automatic;
  }
  function updateProjectTaskRecurrence(){
    const habit=taskTypeIsHabit($('#project-task-type').value),recurrenceSelect=$('#project-task-recurring');
    if(habit)recurrenceSelect.value='yes';
    recurrenceSelect.disabled=habit;
    const quantityHabit=habit&&$('#project-task-habit-tracking').value==='quantity';
    if(quantityHabit)$('#project-task-frequency').value='daily';
    $('#project-task-frequency').disabled=quantityHabit;
    $('#project-task-frequency').closest('.field')?.classList.toggle('hidden',quantityHabit);
    recurrenceSelect.title=habit?'Hábitos são sempre recorrentes. Ajuste a frequência para mudar o período.':'';
    const recurring=recurrenceSelect.value==='yes',frequency=$('#project-task-frequency').value,weekly=frequency==='weekly'||frequency==='biweekly',monthly=MONTHLY_TASK_FREQUENCIES.includes(frequency),status=$('#project-task-status').value,finalStatus=statusIsFinal(status),automatic=habit||recurring||finalStatus;
    $('#project-task-recurrence-fields').classList.toggle('hidden',!recurring);
    $('#project-task-weekday-field')?.classList.toggle('hidden',!recurring||!weekly||quantityHabit);
    $('#project-task-month-week')?.closest('.field')?.classList.toggle('hidden',!recurring||!monthly||quantityHabit);
    $('#project-task-habit-hint').classList.toggle('hidden',!habit);
    $('#project-task-habit-target-field').classList.toggle('hidden',!habit||quantityHabit);
    $('#project-task-habit-tracking-field').classList.toggle('hidden',!habit);
    $('#project-task-habit-quantity-fields').classList.toggle('hidden',!quantityHabit);
    if(habit&&!quantityHabit&&!Number($('#project-task-habit-target').value))$('#project-task-habit-target').value=defaultHabitTarget(frequency);
    if(quantityHabit){
      if(!$('#project-task-habit-unit').value.trim())$('#project-task-habit-unit').value='vezes';
      if(!Number($('#project-task-habit-quantity-target').value))$('#project-task-habit-quantity-target').value=1;
      if(!['day','week','month'].includes($('#project-task-habit-quantity-period').value))$('#project-task-habit-quantity-period').value='day';
      $('#project-task-habit-hint').textContent='Hábito quantitativo: registre o total do dia. A meta define a aderência do período e o hábito aparece todos os dias.';
    }else{
      $('#project-task-habit-hint').textContent='Hábito: o progresso é calculado pelas marcações no mês em relação ao esperado definido abaixo. Hábitos são sempre recorrentes; a frequência acima define o período.';
    }
    if(recurring&&weekly&&!quantityHabit){
      const inputs=$$('#project-task-weekday-options input');
      if(inputs.length&&!inputs.some(input=>input.checked)){
        const day=safeDate($('#project-task-start').value||isoToday()).getDay(),input=inputs.find(item=>Number(item.value)===day);
        if(input)input.checked=true;
      }
    }
    updateProjectTaskProgressMode();
  }
  function updateProjectProgressMode(){const automatic=$('#project-progress').value==='';const mode=$('#project-progress-mode');mode.textContent=automatic?'Média das atividades':'Manual';mode.className=`progress-mode ${automatic?'is-automatic':'is-manual'}`;mode.title=automatic?'Média simples das atividades com medição.':'Progresso informado manualmente; prevalece sobre a média das atividades.';}
  function openProjectTaskDialog(taskId='',projectId=''){let project=projectList().find(item=>item.id===projectId)||projectList()[0],task=project?.tasks.find(item=>item.id===taskId);if(!task&&taskId){for(const item of projectList()){const found=(item.tasks||[]).find(entry=>entry.id===taskId);if(found){project=item;task=found;break;}}}$('#project-task-form').reset();$('#project-task-id').value=task?.id||'';$('#project-task-dialog-title').textContent=task?(taskIsHabit(task)?'Editar hábito':'Editar atividade'):'Nova atividade';$('#project-task-project').innerHTML=projectList().map(item=>`<option value="${escapeHTML(item.id)}">P${escapeHTML(item.code||'')} · ${escapeHTML(item.title)}</option>`).join('');$('#project-task-project').value=task?.projectId||project?.id||'';$('#project-task-code').value=task?.code||`${project?.code||''}-${(project?.tasks.filter(item=>!item.deleted).length||0)+1}`;$('#project-task-order').value=task?.order??(project?.tasks.filter(item=>!item.deleted).length||0)+1;$('#project-task-title').value=task?.title||'';$('#project-task-description').value=task?.description||'';$('#project-task-type').value=task?.type||'Tarefa';$('#project-task-habit-tracking').value=task?.habitTracking==='quantity'?'quantity':'check';$('#project-task-habit-unit').value=task?.habitUnitLabel||'vezes';$('#project-task-habit-quantity-target').value=task?.habitQuantityTarget??1;$('#project-task-habit-quantity-period').value=task?.habitQuantityPeriod||'day';$('#project-task-recurring').value=task?.recurring?'yes':'no';$('#project-task-frequency').value=task?.frequency||(taskIsHabit(task)?'daily':'monthly');$('#project-task-month-week').value=task?.monthWeek||'';$('#project-task-habit-target').value=task?.habitTarget||defaultHabitTarget(task?.frequency||'monthly');$('#project-task-status').value=task?.status||'Em andamento';const taskStatusValue=task?.status||'Em andamento',openFinalStatus=statusIsFinal(taskStatusValue),openStandBy=projectStatusClass(taskStatusValue)==='stand-by',automaticProgress=taskIsHabit(task)||Boolean(task?.recurring)||openFinalStatus||openStandBy,progressMonth=task&&automaticProgress?getSelectedProjectMonth():isoToday().slice(0,7),progressFinal=task?finalStatusForMonth(task,progressMonth):'';$('#project-task-progress').dataset.month=progressMonth;$('#project-task-progress').dataset.finalStatus=progressFinal||'';$('#project-task-progress').value=progressInputValue(task?(taskStatusValue==='Concluída'?100:(automaticProgress?taskProgressForMonth(task,progressMonth):taskProgress(task))):'');$('#project-task-start').value=task?.startDate||project?.startDate||'';$('#project-task-end').value=task?.endDate||project?.endDate||'';buildWeekdayOptions(task?.weekdays?.length?task.weekdays:[safeDate(task?.startDate||project?.startDate||isoToday()).getDay()],'#project-task-weekday-options');$('#project-task-color').value=task?.color||project?.color||'#6657e8';$('#project-task-icon').value=task?.icon||'';document.querySelectorAll('#project-task-icon-picker [data-task-icon]').forEach(button=>button.classList.toggle('is-selected',button.dataset.taskIcon===$('#project-task-icon').value));$('#project-task-notes').value=task?.notes||'';renderHistoryEditor('#project-task-history-editor',task||null);updateProjectTaskRecurrence();$('#delete-project-task').classList.toggle('hidden',!task);$('#project-task-dialog').showModal();}
  function saveProjectTask(event){event.preventDefault();const projectId=$('#project-task-project').value,project=projectList().find(item=>item.id===projectId);if(!project)return;const id=$('#project-task-id').value||uid(),now=stamp();let existing=null;for(const item of projectList())existing=item.tasks.find(task=>task.id===id)||existing;const type=$('#project-task-type').value,habit=taskTypeIsHabit(type),tracking=habit?($('#project-task-habit-tracking').value==='quantity'?'quantity':'check'):null,quantityHabit=tracking==='quantity',unitLabel=quantityHabit?($('#project-task-habit-unit').value.trim().slice(0,24)||'vezes'):null,quantityTarget=quantityHabit?Math.max(0.01,Number(String($('#project-task-habit-quantity-target').value).replace(',','.'))||1):null,quantityPeriod=quantityHabit?($('#project-task-habit-quantity-period').value||'day'):null,recurring=habit?true:$('#project-task-recurring').value==='yes',status=$('#project-task-status').value,standBy=projectStatusClass(status)==='stand-by',manualProgress=projectValue($('#project-task-progress').value),frequency=quantityHabit?'daily':(recurring?($('#project-task-frequency').value||(habit?'daily':'monthly')):''),monthWeek=recurring&&MONTHLY_TASK_FREQUENCIES.includes(frequency)?Number($('#project-task-month-week').value)||null:null;const weekdayMode=recurring&&(frequency==='weekly'||frequency==='biweekly'),weekdays=weekdayMode?$$('#project-task-weekday-options input:checked').map(input=>Number(input.value)):[];if(weekdayMode&&!weekdays.length){toast('Escolha ao menos um dia da semana.');return;}const task={id,projectId,code:$('#project-task-code').value.trim()||`${project.code}-${$('#project-task-order').value}`,order:Number($('#project-task-order').value)||1,title:$('#project-task-title').value.trim(),description:$('#project-task-description').value.trim(),type,recurring,frequency,monthWeek,weekdays,status,progress:habit?null:(standBy?(existing?.progress??null):manualProgress),startDate:$('#project-task-start').value,endDate:completionEndDate(status,$('#project-task-end').value),icon:$('#project-task-icon').value.trim()||'▰',color:$('#project-task-color').value,notes:$('#project-task-notes').value.trim(),criteria:[],occurrences:existing?.occurrences||[],history:existing?.history||{},statusHistory:existing?.statusHistory||{},habitTarget:habit&&!quantityHabit?Math.max(1,Number($('#project-task-habit-target').value)||defaultHabitTarget(frequency)):null,habitTracking:habit?tracking:null,habitUnitLabel:quantityHabit?unitLabel:null,habitQuantityTarget:quantityHabit?quantityTarget:null,habitQuantityPeriod:quantityHabit?quantityPeriod:null,completed:!recurring&&status==='Concluída',updatedAt:now,deleted:false};if(quantityHabit&&existing&&existing.habitTracking!=='quantity'){task.occurrences=(existing.occurrences||[]).map(item=>{if(item.result!=='realized'||item.amount!==undefined)return item;const date=String(item.date||''),amount=habitQuantityDailyTarget(task,date.slice(0,7)||isoToday().slice(0,7));return{...item,amount,unit:task.habitUnitLabel,progress:100};});}if(!task.title)return;const previousProjects=getState().projects.filter(item=>item.id!==project.id&&(item.tasks||[]).some(entry=>entry.id===id));for(const item of getState().projects)item.tasks=(item.tasks||[]).filter(entry=>entry.id!==id);project.tasks.push(task);project.updatedAt=now;for(const item of previousProjects)item.updatedAt=now;saveLocal();$('#project-task-dialog').close();renderProjects();renderPlanner();renderWeekly();renderMonthly();if($('#habit-detail-dialog')?.open)renderHabitDetail();toast(habit?'Hábito salvo.':'Atividade salva.');}
  function deleteProjectTask(){const id=$('#project-task-id').value;if(!id||!confirm('Excluir esta atividade?'))return;for(const project of getState().projects){const task=project.tasks.find(item=>item.id===id);if(task){task.deleted=true;task.updatedAt=stamp();project.updatedAt=stamp();}}saveLocal();$('#project-task-dialog').close();renderProjects();renderPlanner();renderWeekly();renderMonthly();if($('#habit-detail-dialog')?.open)renderHabitDetail();toast('Atividade excluída.');}
  function deleteProjectOccurrence(projectId,taskId,occurrenceId){const{project,task}=findProjectTask(projectId,taskId);if(!task)return;if(!confirm('Excluir esta ocorrência?'))return;const occurrence=task.occurrences.find(item=>item.id===occurrenceId);task.occurrences=task.occurrences.filter(item=>item.id!==occurrenceId);task.progress=recurringTaskProgress(task);if(occurrence?.period&&canRecalculateTaskHistory(occurrence.period))delete task.history[occurrence.period];task.updatedAt=stamp();project.updatedAt=stamp();saveLocal();renderProjects();toast('Ocorrência excluída.');}
  function findProjectTask(projectId,taskId){const project=projectList().find(item=>item.id===projectId),task=project?.tasks.find(item=>item.id===taskId&&!item.deleted);return{project,task};}
  function openProjectOccurrence(projectId,taskId,occurrenceId='',options={}){
    const{project,task}=findProjectTask(projectId,taskId);if(!task)return;
    const occurrence=occurrenceId?task.occurrences.find(item=>item.id===occurrenceId):null;
    const initialResult=occurrence?.result||options.result||'realized',initialDate=occurrence?.date||options.date||isoToday();
    $('#project-occurrence-form').reset();
    $('#project-occurrence-project').value=project.id;$('#project-occurrence-task').value=task.id;$('#project-occurrence-id').value=occurrence?.id||'';
    $('#project-occurrence-expected').value=occurrence?.expectedDate||options.expectedDate||'';
    $('#project-occurrence-title').textContent=occurrence?'Reagendar ocorrência':'Registrar ocorrência';
    $('#project-occurrence-task-label').textContent=task.title;
    $('#project-occurrence-date').value=initialDate;
    $('#project-occurrence-result').value=initialResult;
    const defaultProgress={realized:100,partial:50,'not-realized':0,skipped:null,scheduled:null}[initialResult],progressValue=occurrence?projectValue(occurrence.progress):defaultProgress;
    $('#project-occurrence-progress').value=progressInputValue(progressValue);
    $('#project-occurrence-progress').disabled=initialResult==='skipped'||initialResult==='scheduled';
    $('#project-occurrence-notes').value=occurrence?.notes||'';
    $('#project-occurrence-save').textContent=occurrence?'Salvar':'Registrar';
    $('#project-occurrence-dialog').showModal();
  }
  function saveProjectOccurrence(event){
    event.preventDefault();
    const{project,task}=findProjectTask($('#project-occurrence-project').value,$('#project-occurrence-task').value);if(!task)return;
    const id=$('#project-occurrence-id').value,date=$('#project-occurrence-date').value,result=$('#project-occurrence-result').value,scheduled=result==='scheduled',progressInput=projectValue($('#project-occurrence-progress').value),progress=scheduled||result==='skipped'?null:result==='not-realized'?(progressInput===null?0:progressInput):progressInput,existing=id?task.occurrences.find(item=>item.id===id):null,oldPeriod=existing?.period||projectMonthKey(existing?.date||''),period=projectMonthKey(date),expectedDate=existing?(existing.expectedDate||existing.date):($('#project-occurrence-expected').value||date),occurrence={id:id||uid(),date,expectedDate,period,result,progress,notes:$('#project-occurrence-notes').value.trim(),updatedAt:stamp()};
    if(existing)task.occurrences=[...task.occurrences.filter(item=>item.id!==id),occurrence];else task.occurrences.push(occurrence);
    const recalcPeriod=periodKey=>{if(!periodKey||!canRecalculateTaskHistory(periodKey))return;delete task.history[periodKey];};
    const touchesMeasurement=scheduled?(existing&&existing.result!=='scheduled'):true;
    if(touchesMeasurement){
      recalcPeriod(period);if(oldPeriod&&oldPeriod!==period)recalcPeriod(oldPeriod);
      if(task.recurring)task.progress=recurringTaskProgress(task);
      else{const current=task.occurrences.filter(item=>item.period===period&&item.result!=='skipped'&&item.result!=='scheduled').map(item=>projectValue(item.progress)).filter(value=>value!==null);if(current.length)task.progress=current.reduce((sum,value)=>sum+value,0)/current.length;}
    }
    task.updatedAt=stamp();project.updatedAt=stamp();saveLocal();$('#project-occurrence-dialog').close();renderProjects();
    toast(existing?(existing.date===date?'Ocorrência atualizada.':'Ocorrência reagendada.'):(scheduled?'Ocorrência pendente reagendada.':'Ocorrência registrada sem encerrar a recorrência.'));
  }
  function toggleProjectTask(id,projectId){const{project,task}=findProjectTask(projectId,id);if(!task)return;task.completed=task.status!=='Concluída';task.status=task.completed?'Concluída':'Em andamento';task.progress=task.completed?100:0;if(task.completed&&!task.endDate)task.endDate=isoToday();task.updatedAt=stamp();project.updatedAt=stamp();saveLocal();renderProjects();}
  function moveProjectTask(projectId,taskId,direction){const project=projectList().find(item=>item.id===projectId);if(!project)return;const tasks=project.tasks.filter(task=>!task.deleted).sort((a,b)=>(a.order??0)-(b.order??0)),index=tasks.findIndex(task=>task.id===taskId),other=index+(direction==='up'?-1:1);if(index<0||other<0||other>=tasks.length)return;[tasks[index].order,tasks[other].order]=[tasks[other].order,tasks[index].order];project.updatedAt=stamp();saveLocal();renderProjects();}
  function projectRecurringEntries(){const area=$('#project-filter-area').value,status=$('#project-filter-status').value,type=$('#project-filter-type').value,recurrence=$('#project-filter-recurring').value,year=$('#project-filter-year').value,progressFilter=$('#project-filter-progress').value,sort=$('#project-sort').value,search=$('#project-filter-search').value.trim().toLocaleLowerCase('pt-BR');let entries=projectList().flatMap(project=>(project.tasks||[]).filter(task=>!task.deleted&&task.recurring&&!taskIsHabit(task)).map(task=>({project,task}))).filter(({project,task})=>{const dates=[task.startDate,task.endDate,...(task.occurrences||[]).map(item=>item.date)];return recurrence!=='no'&&(!area||project.areaId===area)&&(!status||(task.status||'Em andamento')===status)&&(!type||projectTaskTypeMatches(task.type,type))&&(!year||dates.some(date=>String(date||'').startsWith(String(year))))&&projectMatchesProgress(taskProgress(task),progressFilter)&&(!search||[project.code,project.title,projectAreaName(project),task.code,task.title,task.description,task.notes].some(value=>String(value||'').toLocaleLowerCase('pt-BR').includes(search)));});return entries.sort((a,b)=>sort==='title'?a.task.title.localeCompare(b.task.title,'pt-BR'):sort==='progress-desc'?(taskProgress(b.task)??-1)-(taskProgress(a.task)??-1):sort==='progress-asc'?(taskProgress(a.task)??101)-(taskProgress(b.task)??101):sort==='updated'?(b.task.updatedAt||'').localeCompare(a.task.updatedAt||''):String(a.task.code||'').localeCompare(String(b.task.code||''),'pt-BR',{numeric:true}));}
  function projectOccurrenceEntriesForDate(date){
    const entries=[];
    for(const project of projectList()){
      for(const task of project.tasks||[]){
        if(task.deleted||!task.recurring||taskIsHabit(task))continue;
        const match=projectOccurrenceItems(task).find(item=>item.date===date);
        if(match)entries.push({project,task,occurrence:match.virtual?null:match,date});
      }
    }
    return entries.sort((left,right)=>String(left.task.code||'').localeCompare(String(right.task.code||''),'pt-BR',{numeric:true})||String(left.task.title||'').localeCompare(String(right.task.title||''),'pt-BR'));
  }
  function projectOccurrenceCard(entry,options={}){
    const{project,task,occurrence,date}=entry,virtual=!occurrence,result=virtual?'scheduled':(occurrence.result||'scheduled'),value=virtual?null:projectValue(occurrence.progress),color=projectAreaColor(project)||task.color||'#6657e8',rescheduled=!virtual&&occurrence.expectedDate&&occurrence.expectedDate!==occurrence.date;
    const attrs=virtual?`data-app-project-occurrence="${escapeHTML(task.id)}" data-app-project-id="${escapeHTML(project.id)}" data-app-occurrence-date="${escapeHTML(date)}"`:`data-app-project-occurrence="${escapeHTML(task.id)}" data-app-project-id="${escapeHTML(project.id)}" data-app-occurrence-id="${escapeHTML(occurrence.id)}" data-app-occurrence-date="${escapeHTML(date||occurrence.date)}"`;
    return `<button type="button" class="project-occurrence-card is-${escapeHTML(result)}${result!=='scheduled'?' is-done':''}${virtual?' is-next':''}${rescheduled?' is-rescheduled':''}" style="--project-occ-color:${escapeHTML(color)}" ${attrs} title="${escapeHTML(`${task.title||''} · ${project.title||''}${rescheduled?` · Remarcada de ${occurrence.expectedDate}`:''}`)}"><span class="project-occurrence-card-top"><small>${escapeHTML(task.code||'')}</small><span class="project-occurrence-card-status">${escapeHTML(PROJECT_OCCURRENCE_RESULT_LABELS[result]||result)}</span></span><strong>${escapeHTML(task.title||'Atividade')}</strong>${virtual?'<span class="occurrence-flag is-next">Próxima</span>':''}${rescheduled?'<span class="occurrence-flag is-rescheduled">Remarcada</span>':''}<small class="project-occurrence-card-meta">${options.showDate?`${escapeHTML(fmtDate(date,{day:'2-digit',month:'short'}))} · `:''}${escapeHTML(project.title||'')}${value!==null?` · ${Math.round(value)}%`:''}</small></button>`;
  }
  function projectOccurrencePlannerRow(entry){
    const{project,task,occurrence,date}=entry,virtual=!occurrence,result=virtual?'scheduled':(occurrence.result||'scheduled'),value=virtual?null:projectValue(occurrence.progress),rescheduled=!virtual&&occurrence.expectedDate&&occurrence.expectedDate!==occurrence.date,status=PROJECT_OCCURRENCE_RESULT_LABELS[result]||result;
    const attrs=virtual?`data-app-project-occurrence="${escapeHTML(task.id)}" data-app-project-id="${escapeHTML(project.id)}" data-app-occurrence-date="${escapeHTML(date)}"`:`data-app-project-occurrence="${escapeHTML(task.id)}" data-app-project-id="${escapeHTML(project.id)}" data-app-occurrence-id="${escapeHTML(occurrence.id)}" data-app-occurrence-date="${escapeHTML(date||occurrence.date)}"`;
    const meta=[task.code,project.title].filter(Boolean).join(' · '),valueText=value!==null?`${Math.round(value)}%`:'',detail=[meta,valueText].filter(Boolean).join(' · ');
    return `<button type="button" class="planner-item project-occurrence-planner is-${escapeHTML(result)}${result!=='scheduled'?' is-done':''}${virtual?' is-next':''}${rescheduled?' is-rescheduled':''}" ${attrs}><span class="planner-item-icon" aria-hidden="true">◈</span><span class="project-occurrence-planner-copy"><span class="project-occurrence-planner-title"><strong>${escapeHTML(task.title||'Atividade')}</strong>${virtual?'<small class="occurrence-flag is-next">Próxima</small>':''}${rescheduled?'<small class="occurrence-flag is-rescheduled">Remarcada</small>':''}</span>${detail?`<small>${escapeHTML(detail)}</small>`:''}</span><span class="project-occurrence-planner-status is-${escapeHTML(result)}">${escapeHTML(status)}</span></button>`;
  }
  function projectOccurrenceCompactChip(entry,date,extraClass=''){
    const{project,task,occurrence}=entry,virtual=!occurrence,result=virtual?'scheduled':(occurrence.result||'scheduled'),rescheduled=!virtual&&occurrence.expectedDate&&occurrence.expectedDate!==occurrence.date,status=PROJECT_OCCURRENCE_RESULT_LABELS[result]||result;
    const attrs=virtual?`data-app-project-occurrence="${escapeHTML(task.id)}" data-app-project-id="${escapeHTML(project.id)}" data-app-occurrence-date="${escapeHTML(date)}"`:`data-app-project-occurrence="${escapeHTML(task.id)}" data-app-project-id="${escapeHTML(project.id)}" data-app-occurrence-id="${escapeHTML(occurrence.id)}" data-app-occurrence-date="${escapeHTML(date||occurrence.date)}"`;
    const title=`${task.title||'Atividade'} · ${status}${project.title?` · ${project.title}`:''}${rescheduled?' · Remarcada':''}${virtual?' · Próxima':''}`;
    return `<button type="button" class="weekly-anchor${extraClass?` ${extraClass}`:''} project-occurrence-compact-chip is-${escapeHTML(result)}${result!=='scheduled'?' is-done':''}" ${attrs} title="${escapeHTML(title)}"><span aria-hidden="true">◈</span><span>${escapeHTML(task.title||'Atividade')}</span></button>`;
  }
  function projectOccurrenceGroupItem(entry,date){
    const{project,task,occurrence}=entry,virtual=!occurrence,result=occurrence?.result||'scheduled',value=occurrence?projectValue(occurrence.progress):null,rescheduled=!virtual&&occurrence.expectedDate&&occurrence.expectedDate!==occurrence.date;
    const attrs=occurrence?`data-app-project-occurrence="${escapeHTML(task.id)}" data-app-project-id="${escapeHTML(project.id)}" data-app-occurrence-id="${escapeHTML(occurrence.id)}" data-app-occurrence-date="${escapeHTML(date)}"`:`data-app-project-occurrence="${escapeHTML(task.id)}" data-app-project-id="${escapeHTML(project.id)}" data-app-occurrence-date="${escapeHTML(date)}"`;
    return `<button type="button" class="monthly-group-item project-occurrence-group-item is-${escapeHTML(result)}${result!=='scheduled'?' is-done':''}${virtual?' is-next':''}${rescheduled?' is-rescheduled':''}" ${attrs}><span class="monthly-group-date">${escapeHTML(fmtDate(date,{day:'2-digit',month:'short'}))}</span><span class="monthly-group-copy"><strong>${escapeHTML(task.title||'Atividade')}</strong><small>${escapeHTML(task.code||'')} · ${escapeHTML(project.title||'')} · ${escapeHTML(PROJECT_OCCURRENCE_RESULT_LABELS[result]||result)}${virtual?' · Próxima':''}${rescheduled?` · Remarcada de ${escapeHTML(fmtDate(occurrence.expectedDate,{day:'2-digit',month:'short'}))}`:''}${value!==null?` · ${Math.round(value)}%`:''}</small></span></button>`;
  }
  function projectOccurrenceItems(task){
    const occurrences=(task.occurrences||[]).filter(item=>item.date).map(item=>({...item,virtual:false})),covered=new Set(occurrences.map(item=>item.expectedDate||item.date)),next=task.status==='Concluída'?null:recurringNextOccurrence(task),items=[...occurrences,...(next&&!covered.has(next.date)?[next]:[])];
    items.sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
    return items;
  }
  function projectOccurrenceFlags(item){
    const flags=[];
    if(item.virtual)flags.push('<span class="occurrence-flag is-next" title="Próxima ocorrência projetada pela recorrência">Próxima</span>');
    if(!item.virtual&&item.expectedDate&&item.expectedDate!==item.date)flags.push(`<span class="occurrence-flag is-rescheduled" title="Data original: ${escapeHTML(item.expectedDate)}">Remarcada</span>`);
    return flags.join('');
  }
  function recurringNextOccurrence(task){const date=recurrenceNextDate(task);return date?{ id:`next-${task.id}-${date}`,date,result:'scheduled',progress:null,virtual:true}:null;}
  function setProjectView(view){
    const recurrence=$('#project-filter-recurring'),previous=getProjectViewState(),wasSpecial=previous==='recurring'||previous==='calendar',isSpecial=view==='recurring'||view==='calendar';
    if(isSpecial&&!wasSpecial)setProjectRecurrenceFilterSaved(recurrence.value);
    setProjectViewState(view);
    recurrence.disabled=isSpecial;
    if(isSpecial)recurrence.value='yes';
    else if(wasSpecial)recurrence.value=getProjectRecurrenceFilterSaved();
    $$('.project-tab').forEach(button=>button.classList.toggle('active',button.dataset.projectView===view));
    updateProjectMonthControls();
    if(view==='calendar')$('#projects-content').innerHTML=projectCalendarView();
    else renderProjects();
  }
  function recurringView(){
    const entries=projectRecurringEntries(),labels={realized:'Realizada',partial:'Realizada parcial','not-realized':'Não realizada',skipped:'Ignorada',scheduled:'Pendente'},rows=[];
    for(const{project,task}of entries){
      const collapsed=collapsedRecurringTasks.has(task.id),items=projectOccurrenceItems(task),globalResult=resolveProgress(task,{mode:'current'}),weights=new Map((task.occurrences||[]).filter(item=>item.result!=='skipped'&&item.result!=='scheduled'&&item.date).sort((a,b)=>String(b.date).localeCompare(String(a.date))).map((item,index)=>[item.id||item.date,index<3?3:index<6?2:index<12?1:0]));
      rows.push(`<tr class="recurring-parent-row"><td><div class="recurring-parent-name"><div class="recurring-parent-title"><button type="button" class="recurring-expand${collapsed?' is-collapsed':''}" data-toggle-recurring-task="${escapeHTML(task.id)}" aria-expanded="${collapsed?'false':'true'}" aria-label="${collapsed?'Mostrar':'Ocultar'} ocorrências de ${escapeHTML(task.title||'Atividade')}">${collapsed?'▸':'▾'}</button><button type="button" class="recurring-title-button" data-open-project-task="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" title="Abrir ${escapeHTML(task.title||'Atividade')}"><strong>${escapeHTML(task.title||'Atividade')}</strong><small>${escapeHTML(task.code||'')} · ${escapeHTML(projectFrequencyLabel(task.frequency))}</small></button></div><button type="button" class="primary-button compact-button" data-project-occurrence="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}">Registrar</button></div></td><td>${escapeHTML(project.title||'')}</td><td>—</td><td>—</td><td>${escapeHTML(task.status||'Em andamento')}</td><td><span class="recurring-progress"><strong>${progressLabel(globalResult.value)}</strong>${progressOriginBadge(globalResult)}</span></td><td><button type="button" class="small-edit" data-edit-project-task="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}">Editar</button></td></tr>`);
      items.forEach(item=>{
        const weight=item.virtual?null:weights.get(item.id||item.date)??null,counted=weight!==null&&weight>0&&projectValue(item.progress)!==null,weightClass=counted?`is-weight-${weight}`:'is-off',weightLabel=item.virtual?'':weight===0?'peso 0':counted?`peso ${weight}`:(item.result==='scheduled'?'—':'fora'),weightMarkup=item.virtual?'':`<span class="project-occurrence-weight ${weightClass}" title="${counted?'Peso no cálculo do progresso':'Não entra no cálculo do progresso'}">${weightLabel}</span>`;
        rows.push(`<tr class="recurring-occurrence-row${item.virtual?' is-pending':''}"${collapsed?' hidden':''}><td><span class="recurring-indent">↳</span> Ocorrência${task.code?` <small class="recurring-occurrence-code">${escapeHTML(task.code)}</small>`:''}${projectOccurrenceFlags(item)}</td><td>${escapeHTML(project.title||'')}</td><td>${escapeHTML(item.expectedDate||item.date||'—')}</td><td>${escapeHTML(item.date||'—')}</td><td>${escapeHTML(labels[item.result]||item.result||'Pendente')}</td><td><span class="project-occurrence-progress">${progressLabel(projectValue(item.progress))}${weightMarkup}</span></td><td><div class="recurring-row-actions">${item.virtual?`<button type="button" class="primary-button compact-button" data-project-occurrence="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" data-project-occurrence-date="${escapeHTML(item.date||'')}" data-project-occurrence-expected="${escapeHTML(item.date||'')}">Registrar</button>`:`<button type="button" class="small-edit" data-project-occurrence-edit="${escapeHTML(item.id)}" data-project-id="${escapeHTML(project.id)}" data-project-task-id="${escapeHTML(task.id)}">Editar</button><button type="button" class="recurring-delete-button" data-delete-project-occurrence="${escapeHTML(item.id)}" data-project-id="${escapeHTML(project.id)}" data-task-id="${escapeHTML(task.id)}">Excluir</button>`}</div></td></tr>`);
      });
    }
    return `<div class="action-list-scroll recurring-history-wrap"><table class="action-list-table recurring-history-table"><thead><tr><th>Atividade / Ocorrência</th><th>Projeto</th><th>Data original</th><th>Data</th><th>Status</th><th>Progresso</th><th></th></tr></thead><tbody>${rows.join('')||'<tr><td colspan="7" class="action-list-empty">Nenhuma ocorrência encontrada.</td></tr>'}</tbody></table></div>`;
  }
  function ganttDateValue(value){const text=String(value||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(text)?text:'';}
  function ganttMonthStart(value){const key=String(value||'').slice(0,7);return /^\d{4}-\d{2}$/.test(key)?`${key}-01`:'';}
  function ganttMonthEnd(value){const key=String(value||'').slice(0,7);if(!/^\d{4}-\d{2}$/.test(key))return'';const[year,month]=key.split('-').map(Number);return`${key}-${String(new Date(year,month,0).getDate()).padStart(2,'0')}`;}
  function ganttDaysBetween(start,end){const left=safeDate(start),right=safeDate(end);return Math.round((Date.UTC(right.getFullYear(),right.getMonth(),right.getDate())-Date.UTC(left.getFullYear(),left.getMonth(),left.getDate()))/86400000);}
  function ganttProgress(owner){return resolveProgress(owner,{mode:'current'}).value;}
  function scrollGanttToToday(){
    const scroller=$('.project-gantt-scroll');if(!scroller)return;
    const offset=Number(scroller.dataset.ganttTodayOffset);if(!Number.isFinite(offset)||offset<0)return;
    const label=scroller.querySelector('.project-gantt-label'),labelWidth=label?.offsetWidth||250;
    scroller.scrollLeft=Math.max(0,offset-(scroller.clientWidth-labelWidth)/2);
  }
  function projectGanttView(projects){
    if(!projects.length)return '<div class="empty-state"><span>◈</span><h3>Nenhum projeto encontrado</h3><p>Crie um projeto ou ajuste os filtros.</p></div>';
    const today=isoToday(),rows=[],endFor=(start,end)=>start&&end&&end<start?start:end;
    for(const project of projects){
      const allTasks=project.tasks.filter(task=>!task.deleted).sort((a,b)=>(a.order??0)-(b.order??0)||String(a.code||'').localeCompare(String(b.code||''),'pt-BR',{numeric:true})),tasks=projectTasksForView(project).sort((a,b)=>(a.order??0)-(b.order??0)||String(a.code||'').localeCompare(String(b.code||''),'pt-BR',{numeric:true})),taskStarts=allTasks.map(task=>ganttDateValue(task.startDate)).filter(Boolean).sort(),taskEnds=allTasks.map(task=>ganttDateValue(task.endDate)).filter(Boolean).sort();
      const projectStart=ganttDateValue(project.startDate)||taskStarts[0]||'',projectExplicitEnd=ganttDateValue(project.endDate)||taskEnds[taskEnds.length-1]||'',projectOpenEnd=!projectExplicitEnd&&Boolean(projectStart)&&projectStart<=today,projectEnd=endFor(projectStart,projectExplicitEnd||(projectOpenEnd?today:projectStart));
      rows.push({kind:'project',project,task:null,start:projectStart||projectEnd,end:projectEnd,openEnd:projectOpenEnd,progress:ganttProgress(project),status:projectStatus(project)});
      if(getShowGanttTasks())for(const task of tasks){
        const taskStart=ganttDateValue(task.startDate)||ganttDateValue(project.startDate)||'',taskExplicitEnd=ganttDateValue(task.endDate)||ganttDateValue(project.endDate)||'',taskOpenEnd=!taskExplicitEnd&&Boolean(taskStart)&&taskStart<=today,taskEnd=endFor(taskStart,taskExplicitEnd||(taskOpenEnd?today:taskStart));
        rows.push({kind:'task',project,task,start:taskStart||taskEnd,end:taskEnd,openEnd:taskOpenEnd,progress:ganttProgress(task),status:task.status||'Em andamento'});
      }
    }
    const dates=rows.flatMap(row=>[row.start,row.end]).filter(Boolean).sort();
    if(!dates.length)return '<section class="project-gantt-panel"><div class="project-gantt-empty"><h3>Sem datas para o Gantt</h3><p>Preencha o início e o fim dos projetos ou atividades para desenhar o gráfico.</p></div></section>';
    let minDate=dates[0],maxDate=dates[dates.length-1];
    const hasOpen=rows.some(row=>row.openEnd),includeToday=hasOpen||(today>=minDate&&today<=maxDate);
    if(includeToday){if(today<minDate)minDate=today;if(today>maxDate)maxDate=today;}
    let rangeStart=ganttMonthStart(minDate),rangeEnd=ganttMonthEnd(maxDate),cursor=rangeStart.slice(0,7),monthCount=0;
    while(cursor<=rangeEnd.slice(0,7)){monthCount++;cursor=shiftProgressMonth(cursor,1);}
    if(monthCount<3)rangeEnd=ganttMonthEnd(shiftProgressMonth(rangeStart.slice(0,7),2));
    const groupStartDate=value=>{const key=value.slice(0,7),[year,month]=key.split('-').map(Number);if(getGanttGroup()==='quarter'){const first=Math.floor((month-1)/3)*3+1;return`${year}-${String(first).padStart(2,'0')}-01`;}if(getGanttGroup()==='semester'){const first=month<=6?1:7;return`${year}-${String(first).padStart(2,'0')}-01`;}if(getGanttGroup()==='year')return`${year}-01-01`;return`${key}-01`;};
    const groupEndDate=value=>{const key=value.slice(0,7),[year,month]=key.split('-').map(Number);if(getGanttGroup()==='quarter'){const last=Math.floor((month-1)/3)*3+3;return ganttMonthEnd(`${year}-${String(last).padStart(2,'0')}`);}if(getGanttGroup()==='semester'){const last=month<=6?6:12;return ganttMonthEnd(`${year}-${String(last).padStart(2,'0')}`);}if(getGanttGroup()==='year')return`${year}-12-31`;return ganttMonthEnd(key);};
    rangeStart=groupStartDate(rangeStart);rangeEnd=groupEndDate(rangeEnd);
    const totalDays=ganttDaysBetween(rangeStart,rangeEnd)+1,baseDayWidth=totalDays<=120?8:totalDays<=400?4:totalDays<=800?2.5:1.8,groupFactor=getGanttGroup()==='month'?1:getGanttGroup()==='quarter'?0.55:getGanttGroup()==='semester'?0.32:0.18,dayWidth=Math.max(0.35,baseDayWidth*groupFactor),groups=[];
    cursor=rangeStart.slice(0,7);
    while(cursor<=rangeEnd.slice(0,7)){
      const[year,month]=cursor.split('-').map(Number),days=new Date(year,month,0).getDate(),monthEnd=ganttMonthEnd(cursor);
      if(getGanttGroup()==='month'){
        groups.push({key:cursor,start:`${cursor}-01`,end:monthEnd,days,label:fmtDate(`${cursor}-01`,{month:'short'}),sub:String(year),title:fmtDate(`${cursor}-01`,{month:'long',year:'numeric'}),isYear:false});
      }else{
        const groupIndex=getGanttGroup()==='quarter'?Math.floor((month-1)/3):getGanttGroup()==='semester'?Math.floor((month-1)/6):0,key=`${year}-${groupIndex}`,previous=groups[groups.length-1];
        if(!previous||previous.key!==key){
          const label=getGanttGroup()==='quarter'?`${groupIndex+1}º tri`:getGanttGroup()==='semester'?`${groupIndex+1}º sem`:String(year),title=getGanttGroup()==='quarter'?`${groupIndex+1}º trimestre de ${year}`:getGanttGroup()==='semester'?`${groupIndex+1}º semestre de ${year}`:`Ano de ${year}`;
          groups.push({key,start:`${cursor}-01`,end:monthEnd,days:0,label,sub:getGanttGroup()==='year'?'':String(year),title,isYear:getGanttGroup()==='year'});
        }
        const group=groups[groups.length-1];group.end=monthEnd;group.days+=days;
      }
      cursor=shiftProgressMonth(cursor,1);
    }
    groups.forEach(group=>group.width=Math.max(1,Math.round(group.days*dayWidth)));
    const timelineWidth=groups.reduce((sum,group)=>sum+group.width,0),todayOffset=today>=rangeStart&&today<=rangeEnd?ganttDaysBetween(rangeStart,today)*dayWidth:-1,position=date=>ganttDaysBetween(rangeStart,date)*dayWidth,widthFor=(start,end)=>Math.max(5,(ganttDaysBetween(start,end)+1)*dayWidth-2),currentMonth=today.slice(0,7);
    const barColor=row=>row.kind==='project'?projectAreaColor(row.project):(row.task?.color||projectAreaColor(row.project));
    const statusForMonth=(row,monthKey)=>{const status=row.kind==='project'?projectStatusForMonth(row.project,monthKey):taskStatusForMonth(row.task,monthKey);if(status)return status;if(monthKey>currentMonth)return row.kind==='project'?projectStatus(row.project):(row.task.status||'Em andamento');return'Em andamento';};
    const segmentsFor=row=>{
      if(!row.start||!row.end)return[];
      const active=[];let cursor=row.start.slice(0,7),last=row.end.slice(0,7);
      while(cursor<=last){
        const monthStart=`${cursor}-01`,monthEnd=ganttMonthEnd(cursor),start=row.start>monthStart?row.start:monthStart,end=row.end<monthEnd?row.end:monthEnd;
        if(start<=end&&statusForMonth(row,cursor)==='Em andamento')active.push({key:cursor,start,end});
        cursor=shiftProgressMonth(cursor,1);
      }
      if(getGanttGroup()==='month')return active;
      const merged=[];
      for(const month of active){
        const previous=merged[merged.length-1];
        if(previous&&shiftProgressMonth(previous.endKey,1)===month.key){previous.end=month.end;previous.endKey=month.key;}
        else merged.push({...month,endKey:month.key});
      }
      return merged;
    };
    const rowMarkup=row=>{
      const label=row.kind==='project'?`P${row.project.code||''} · ${row.project.title}`:`${row.task.code||''} · ${row.task.title}`,status=row.status||'',progress=row.progress,hasDates=Boolean(row.start&&row.end),segments=hasDates?segmentsFor(row):[];
      const bar=!hasDates?'<span class="project-gantt-no-date">Sem datas</span>':segments.length?segments.map(segment=>`<div class="project-gantt-bar is-${row.kind}${row.openEnd&&segment.end===row.end?' is-open':''}" style="left:${position(segment.start)}px;width:${widthFor(segment.start,segment.end)}px;--gantt-color:${escapeHTML(barColor(row))}" title="${escapeHTML(`${label} · ${fmtDate(segment.start,{day:'2-digit',month:'short',year:'numeric'})} → ${fmtDate(segment.end,{day:'2-digit',month:'short',year:'numeric'})} · Em andamento${progress===null?'':` · ${Math.round(progress)}%`}`)}"></div>`).join(''):'<span class="project-gantt-no-date">Sem meses em andamento</span>';
      const who=row.kind==='project'?`<button type="button" class="project-gantt-label-button" data-open-project="${escapeHTML(row.project.id)}" title="Abrir ${escapeHTML(row.project.title)}"><strong>P${escapeHTML(row.project.code||'')} · ${escapeHTML(row.project.title)}</strong></button>`:`<button type="button" class="project-gantt-label-button" data-task-chart="${escapeHTML(row.task.id)}" data-project-id="${escapeHTML(row.project.id)}" title="Abrir evolução de ${escapeHTML(row.task.title)}"><strong>${escapeHTML(row.task.code||'')} · ${escapeHTML(row.task.title)}</strong></button>`;
      return `<div class="project-gantt-row is-${row.kind}${hasDates?'':' is-undated'}"><div class="project-gantt-label">${who}<small>${escapeHTML([status,progress===null?'—':`${Math.round(progress)}%`].filter(Boolean).join(' · '))}</small></div><div class="project-gantt-track" style="width:${timelineWidth}px">${todayOffset>=0?`<i class="project-gantt-today" style="left:${todayOffset}px"></i>`:''}${bar}</div></div>`;
    };
    const scaleLabel=getGanttGroup()==='month'?'Visão mês a mês':getGanttGroup()==='quarter'?'Visão trimestre a trimestre':getGanttGroup()==='semester'?'Visão semestre a semestre':'Visão ano a ano',zoom=`<div class="project-gantt-zoom" role="group" aria-label="Escala do Gantt">${[['month','Mês'],['quarter','Trim.'],['semester','Sem.'],['year','Ano']].map(([key,label])=>`<button type="button" data-gantt-group="${key}" class="${getGanttGroup()===key?'is-active':''}" aria-pressed="${getGanttGroup()===key}">${label}</button>`).join('')}</div>`;
    const groupMarkup=groups.map(group=>`<div class="project-gantt-month${group.isYear?' is-year':''}" style="width:${group.width}px" title="${escapeHTML(group.title)}"><strong>${escapeHTML(group.label)}</strong>${group.sub?`<small>${escapeHTML(group.sub)}</small>`:''}</div>`).join('');
    return `<section class="project-gantt-panel"><div class="project-gantt-head"><div><div class="eyebrow">LINHA DO TEMPO</div><h3>Gráfico de Gantt</h3><p>${scaleLabel}. Barras somente nos meses em andamento. ${getShowGanttTasks()?'Atividades visíveis.':'Somente projetos.'}</p></div><div class="project-gantt-actions">${zoom}<button type="button" class="secondary-button compact-button" data-gantt-toggle-tasks>${getShowGanttTasks()?'Ocultar atividades':'Mostrar atividades'}</button><button type="button" class="secondary-button compact-button" data-gantt-today ${todayOffset<0?'disabled':''}>Hoje</button></div></div><div class="project-gantt-scroll" data-gantt-today-offset="${todayOffset}"><div class="project-gantt-canvas"><div class="project-gantt-header"><div class="project-gantt-corner">Projeto / atividade</div><div class="project-gantt-months" style="width:${timelineWidth}px">${groupMarkup}${todayOffset>=0?`<span class="project-gantt-today-label" style="left:${todayOffset}px">Hoje</span>`:''}</div></div>${rows.map(rowMarkup).join('')}</div></div><div class="project-gantt-legend"><span><i class="is-project"></i>Projeto</span><span><i class="is-task"></i>Atividade</span><span><i class="is-open"></i>Mês em andamento</span><span><i class="is-today"></i>Hoje</span><span>${escapeHTML(fmtDate(rangeStart,{day:'2-digit',month:'short',year:'numeric'}))} → ${escapeHTML(fmtDate(rangeEnd,{day:'2-digit',month:'short',year:'numeric'}))}</span></div></section>`;
  }
  function projectCalendarView(){
    const month=getSelectedProjectCalendarMonth(),[year,monthNumber]=month.split('-').map(Number),first=new Date(year,monthNumber-1,1),days=new Date(year,monthNumber,0).getDate(),leading=(first.getDay()+6)%7,entries=projectRecurringEntries(),byDate=new Map();
    for(const{project,task}of entries){
      for(const item of projectOccurrenceItems(task)){
        if(!String(item.date||'').startsWith(month))continue;
        if(!byDate.has(item.date))byDate.set(item.date,[]);
        byDate.get(item.date).push({project,task,item});
      }
    }
    const cells=[];
    for(let index=0;index<leading;index++)cells.push('<div class="project-calendar-day is-empty"></div>');
    for(let day=1;day<=days;day++){
      const date=`${year}-${String(monthNumber).padStart(2,'0')}-${String(day).padStart(2,'0')}`,items=byDate.get(date)||[];
      cells.push(`<div class="project-calendar-day"><strong>${day}</strong>${items.map(({project,task,item})=>{const rescheduled=!item.virtual&&item.expectedDate&&item.expectedDate!==item.date;return `<button type="button" class="project-calendar-item is-${escapeHTML(item.result||'scheduled')}${item.virtual?' is-next':''}${rescheduled?' is-rescheduled':''}" data-project-occurrence="${escapeHTML(task.id)}" data-project-id="${escapeHTML(project.id)}" data-project-occurrence-date="${item.date}" ${item.virtual?'':`data-project-occurrence-edit="${escapeHTML(item.id)}" data-project-task-id="${escapeHTML(task.id)}"`} title="${escapeHTML(`${task.title||''} · ${project.title||''}${rescheduled?` · Remarcada de ${item.expectedDate}`:''}`)}"><span class="project-calendar-item-title">${escapeHTML(task.title)}</span>${item.virtual?'<span class="project-calendar-flag is-next">próxima</span>':''}${rescheduled?'<span class="project-calendar-flag is-rescheduled">remarcada</span>':''}</button>`;}).join('')}</div>`);
    }
    return `<div class="project-calendar-heading"><div class="project-calendar-navigation"><button type="button" class="secondary-button compact-button" data-project-calendar-shift="-1">‹</button><h3>${escapeHTML(fmtDate(`${month}-01`,{month:'long',year:'numeric'}))}</h3><button type="button" class="secondary-button compact-button" data-project-calendar-shift="1">›</button><button type="button" class="text-button" data-project-calendar-today>Hoje</button></div><span>${entries.length} tarefas recorrentes</span></div><div class="project-calendar-grid"><div class="project-calendar-weekday">Seg</div><div class="project-calendar-weekday">Ter</div><div class="project-calendar-weekday">Qua</div><div class="project-calendar-weekday">Qui</div><div class="project-calendar-weekday">Sex</div><div class="project-calendar-weekday">Sáb</div><div class="project-calendar-weekday">Dom</div>${cells.join('')}</div>`;
  }
  function setProgressOriginBadge(container,result,options={}){
    if(!container||!result)return null;
    let badge=container.querySelector('.progress-origin');
    if(result.value===null&&!options.showEmpty){badge?.remove();return null;}
    if(!badge){badge=document.createElement('span');container.append(badge);}
    const meta=PROGRESS_ORIGIN_META[result.origin]||PROGRESS_ORIGIN_META.empty;
    badge.textContent=result.label||meta.label;badge.className=`progress-origin is-${meta.tone}`;badge.title=result.detail||meta.detail;
    return badge;
  }
  function decorateProjectProgressModes(){
    const root=$('#projects-content');if(!root)return;
    $$('[data-project-progress]',root).forEach(input=>{
      const task=projectList().flatMap(project=>project.tasks).find(item=>item.id===input.dataset.projectProgress);
      if(task)setProgressOriginBadge(input.closest('.project-task-progress-cell'),resolveProgress(task,{mode:'month',monthKey:getSelectedProjectMonth()}),{showEmpty:true});
    });
    $$('.project-card',root).forEach(card=>{
      const id=card.querySelector('[data-edit-project]')?.dataset.editProject,project=projectList().find(item=>item.id===id);
      if(project)setProgressOriginBadge(card.querySelector('.project-progress-row'),resolveProgress(project,{mode:'month',monthKey:getSelectedProjectMonth()}));
    });
  }
  function decorateRecurringStatuses(){const root=$('#projects-content');if(!root)return;$$('.recurring-history-table tbody td:nth-child(5)',root).forEach(cell=>{if(cell.querySelector('.project-status,.project-occurrence-result,.recurring-status'))return;const label=cell.textContent.trim(),normalized=label.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,''),parent=cell.closest('tr')?.classList.contains('recurring-parent-row');if(parent){cell.innerHTML=`<span class="project-task-status is-${projectStatusClass(label)}">${escapeHTML(label)}</span>`;return;}const kind=normalized==='realizada'?'realized':normalized.includes('parcial')?'partial':normalized==='nao realizada'?'not-realized':normalized==='programada'||normalized==='pendente'?'scheduled':normalized==='ignorada'?'skipped':'';cell.innerHTML=`<span class="project-occurrence-result${kind?` is-${kind}`:''}">${escapeHTML(label)}</span>`;});}

    return {
      projectList,
      projectAreaName,
      projectArea,
      projectAreaColor,
      progressOriginBadge,
      projectMonthStatusTag,
      projectStartLabel,
      projectEndLabel,
      taskMonthStatusTag,
      historyStatusOptions,
      recurringChartBarColor,
      captureProjectScroll,
      restoreProjectScroll,
      projectProgressForView,
      markProjectMonthClosed,
      projectMonthState,
      projectMonthManualProgress,
      closeProjectMonth,
      reopenProjectMonthHistory,
      progressInputValue,
      progressTrend,
      progressTrendMarkup,
      recurringGlobalBadge,
      progressToneClass,
      historyValueLabel,
      projectFrequencyLabel,
      projectPeriodLabel,
      projectColorForArea,
      renderProjectFilters,
      projectMatchesProgress,
      projectTaskTypeMatches,
      filteredProjects,
      projectTasksForView,
      projectTaskRow,
      projectCard,
      projectFocusOccurrences,
      projectFocusTaskRow,
      projectProgressExplanation,
      renderProjectFocus,
      projectNoteLabel,
      projectNotePreview,
      projectNoteSavedLabel,
      projectNotesSavedSummary,
      projectNoteMonths,
      renderProjectMonthNotes,
      saveProjectNotes,
      openProjectFocus,
      openProjectActivity,
      renderProjectActivity,
      projectListView,
      applyProjectHistoryDraft,
      projectHistoryRowTarget,
      startProjectHistoryRowEdit,
      saveProjectHistoryRow,
      cancelProjectHistoryRow,
      historyStatusColor,
      projectMonthNoteForChart,
      historyChartTooltip,
      projectChartPointDetails,
      bindHistoryChartTooltips,
      projectHistoryChart,
      projectChartChangeYear(year){return projectHistoryChart(projectChartSubject,projectChartTitle,year);},
      openProjectMonthEditor,
      applyProjectMonthEdits,
      saveProjectMonthEdits,
      closeProjectMonthFromEditor,
      projectClosePreviewGroups,
      projectClosePreviewValue,
      projectClosePreviewResult,
      taskClosePreviewResult,
      closePreviewOriginBadge,
      showProjectClosePreview,
      confirmProjectClosePreview,
      historyEditorPeriods,
      renderHistoryEditor,
      readHistoryEditor,
      readStatusHistoryEditor,
      applyStatusHistoryEditor,
      projectHistoryRecordedPeriods,
      projectHistoryPeriodRange,
      projectHistoryAllView,
      updateProjectMonthControls,
      refreshProjectCardStatus,
      refreshTaskStatusRow,
      renderProjects,
      openProjectDialog,
      saveProject,
      deleteProject,
      updateProjectTaskProgressMode,
      updateProjectTaskRecurrence,
      updateProjectProgressMode,
      openProjectTaskDialog,
      saveProjectTask,
      deleteProjectTask,
      deleteProjectOccurrence,
      findProjectTask,
      openProjectOccurrence,
      saveProjectOccurrence,
      toggleProjectTask,
      moveProjectTask,
      projectRecurringEntries,
      projectOccurrenceEntriesForDate,
      projectOccurrenceCard,
      projectOccurrencePlannerRow,
      projectOccurrenceCompactChip,
      projectOccurrenceGroupItem,
      projectOccurrenceItems,
      projectOccurrenceFlags,
      recurringNextOccurrence,
      setProjectView,
      recurringView,
      ganttDateValue,
      ganttMonthStart,
      ganttMonthEnd,
      ganttDaysBetween,
      ganttProgress,
      scrollGanttToToday,
      projectGanttView,
      projectCalendarView,
      setProgressOriginBadge,
      decorateProjectProgressModes,
      decorateRecurringStatuses,
    };
  }

  return { createProjects };
});
