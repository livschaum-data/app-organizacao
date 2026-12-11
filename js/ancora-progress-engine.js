/*
 * Motor stateful de progresso do Âncora.
 * Recebe estado e utilitários por injeção; não acessa DOM.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraProgressEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createProgressEngine(deps) {
    const {
      getState, getSelectedProjectMonth, isoToday, projectMonthKey, progressMonthLabel, progressMonthKeyValue, shiftProgressMonth, projectStatusClass, statusIsFinal, projectValue, progressAverage, progressLabel, progressResult, recurringWeightedValues, recurringTaskProgress, recurringMonthValues, taskIsHabit, habitMonthStats, habitConsistencyStats, habitHistoryPercent, habitMonthDetail,
    } = deps;

    const PROJECT_EXCLUDED_STATUSES = new Set(['Remodelada', 'Descartada']);
    let lastClosedProjectMonthCache = { stamp: '', value: '' };

  function isStoredRecurringAutoValue(owner,monthKey,stored){
    const key=progressMonthKeyValue(monthKey);
    if(!owner?.recurring||projectMonthClosed(key)||key>=isoToday().slice(0,7)||stored===null)return false;
    const simple=progressAverage(recurringMonthValues(owner,key));
    return simple!==null&&Math.abs(simple-stored)<0.001;
  }
  function finalProgressResult(owner,status,scope,monthKey){
    const completion=completionPeriod(owner),value=finalStatusProgress(owner,status),detail=status==='Concluída'?'Concluída: 100% automático.':`${status}: progresso replicado do encerramento${completion?` (${progressMonthLabel(completion)})`:''}.`;
    if(value===null)return progressResult(null,'empty',scope,{monthKey,detail:`${status}: sem progresso registrado para replicar.`});
    return progressResult(value,'final',scope,{monthKey,detail});
  }
  function resolveCurrentProgress(owner,isProject,scope='global',skipStandBy=false){
    const currentMonth=isoToday().slice(0,7);
    if(projectStatusClass(owner.status)==='concluida')return progressResult(100,'final',scope,{detail:'Concluída: 100% automático.'});
    if(!skipStandBy&&projectStatusClass(owner.status)==='stand-by'){
      const source=standBySourceMonth(owner,currentMonth);
      if(source){
        const carried=resolveMonthProgress(owner,isProject,{monthKey:source,skipStandBy:true});
        if(carried.value!==null)return progressResult(carried.value,'standby',scope,{monthKey:currentMonth,detail:`Stand-by: usa o valor de ${progressMonthLabel(source)}.`});
      }
      return progressResult(null,'empty',scope,{monthKey:currentMonth,detail:'Stand-by sem valor herdado.'});
    }
    if(!isProject){
      const frozen=finalStatusForMonth(owner,currentMonth);
      if(frozen)return finalProgressResult(owner,frozen,scope,currentMonth);
      if(taskIsHabit(owner)){
        const consistency=habitConsistencyStats(owner);
        return consistency.percent===null?progressResult(null,'empty',scope,{monthKey:currentMonth,detail:consistency.detail}):progressResult(consistency.percent,'habit-consistency',scope,{monthKey:currentMonth,detail:consistency.detail});
      }
      if(owner.recurring){
        const measured=recurringWeightedValues(owner),value=recurringTaskProgress(owner);
        return value===null?progressResult(null,'empty',scope,{monthKey:currentMonth,detail:'Sem ocorrências medidas e sem progresso manual.'}):progressResult(value,'recurring-global',scope,{monthKey:currentMonth,detail:measured.length?`Média ponderada de ${measured.length} ${measured.length===1?'ocorrência medida':'ocorrências medidas'} (pesos 3/2/1).`:'Sem ocorrências medidas; usa o progresso manual.'});
      }
      const manual=projectValue(owner.progress);
      return manual===null?progressResult(null,'empty',scope,{monthKey:currentMonth,detail:'Sem progresso manual nem ocorrências medidas.'}):progressResult(manual,'manual',scope,{monthKey:currentMonth});
    }
    if(isProject){const frozen=finalStatusForMonth(owner,currentMonth);if(frozen)return finalProgressResult(owner,frozen,scope,currentMonth);}
    if(owner.progress!==null&&owner.progress!==undefined&&owner.progress!=='')return progressResult(projectValue(owner.progress),'manual',scope,{monthKey:currentMonth});
    const values=owner.tasks.filter(task=>!task.deleted&&ownerExistsInMonth(task,currentMonth)&&!PROJECT_EXCLUDED_STATUSES.has(task.status)).map(task=>resolveCurrentProgress(task,false,scope).value).filter(value=>value!==null);
    return values.length?progressResult(progressAverage(values),'average',scope,{monthKey:currentMonth,detail:`Média simples de ${values.length} ${values.length===1?'atividade com medição':'atividades com medição'}.`}):progressResult(null,'empty',scope,{monthKey:currentMonth});
  }
  function resolveMonthProgress(owner,isProject,options={}){
    const monthKey=progressMonthKeyValue(options.monthKey||options.period||''),currentMonth=isoToday().slice(0,7);
    if(!/^\d{4}-\d{2}$/.test(monthKey))return progressResult(null,'empty','month');
    if(!ownerExistsInMonth(owner,monthKey))return progressResult(null,'empty','month',{monthKey,detail:'Item ainda não existia neste mês.'});
    if(monthKey>currentMonth){const current=resolveCurrentProgress(owner,isProject,'month');return current.value===null?progressResult(null,'empty','month',{monthKey,detail:'Mês futuro sem previsão de progresso.'}):progressResult(current.value,'forecast','month',{monthKey,detail:`Previsão para ${progressMonthLabel(monthKey)}: ${current.detail}`});}
    if(!options.skipStandBy&&isStandByProgressMonth(owner,monthKey)){
      const source=standBySourceMonth(owner,monthKey);
      if(source){
        const carried=resolveMonthProgress(owner,isProject,{monthKey:source,skipStandBy:true});
        if(carried.value!==null)return progressResult(carried.value,'standby','month',{monthKey,detail:`Stand-by: usa o valor de ${progressMonthLabel(source)}.`});
      }
      return progressResult(null,'empty','month',{monthKey,detail:'Stand-by sem valor herdado.'});
    }
    if(monthKey===currentMonth&&projectStatusClass(owner.status)==='concluida')return progressResult(100,'final','month',{monthKey,detail:'Concluída: 100% automático.'});
    const final=finalStatusForMonth(owner,monthKey);
    if(final)return finalProgressResult(owner,final,'month',monthKey);
    const period=projectMonthKey(monthKey);
    if(!isProject){
      if(taskIsHabit(owner)&&monthKey===currentMonth&&!projectMonthClosed(monthKey)){
        const stats=habitMonthStats(owner,monthKey);
        return stats.percent===null?progressResult(null,'empty','month',{monthKey,detail:habitMonthDetail(stats,monthKey)}):progressResult(stats.percent,'habit','month',{monthKey,detail:habitMonthDetail(stats,monthKey)});
      }
      if(owner.recurring&&!taskIsHabit(owner)&&monthKey>=currentMonth&&!projectMonthClosed(monthKey)){
        const current=resolveCurrentProgress(owner,false,'month');
        return{...current,scope:'month',monthKey,detail:`Mês aberto: ${current.detail}`};
      }
      const recordedValue=projectValue(owner.history?.[period]),recorded=recordedValue!==null&&!isStoredRecurringAutoValue(owner,monthKey,recordedValue)?recordedValue:null;
      if(recorded!==null)return progressResult(recorded,projectMonthClosed(monthKey)?'snapshot':'recorded','month',{monthKey,detail:projectMonthClosed(monthKey)?`Snapshot salvo no fechamento de ${progressMonthLabel(monthKey)}.`:`Valor registrado para ${progressMonthLabel(monthKey)}.`});
      if(projectMonthFrozen(monthKey))return progressResult(null,'empty','month',{monthKey,detail:projectMonthFrozenDetail(monthKey)});
      if(taskIsHabit(owner)){
        const stats=habitMonthStats(owner,monthKey);
        return stats.percent===null?progressResult(null,'empty','month',{monthKey,detail:habitMonthDetail(stats,monthKey)}):progressResult(stats.percent,'habit','month',{monthKey,detail:habitMonthDetail(stats,monthKey)});
      }
      if(monthKey<currentMonth&&owner.recurring){
        const measured=recurringWeightedValues(owner,monthKey);
        if(measured.length){
          const monthValue=recurringTaskProgress(owner,monthKey),globalValue=recurringTaskProgress(owner);
          return progressResult(monthValue,'recurring-month','month',{monthKey,globalValue,detail:`Mês ponderado até ${progressMonthLabel(monthKey)}: ${progressLabel(monthValue)} com ${measured.length} ${measured.length===1?'ocorrência':'ocorrências'} até o mês (pesos 3/2/1; ocorrências posteriores não entram). Global atual: ${progressLabel(globalValue)}.`});
        }
      }
      const monthStatus=ownerStatusForMonth(owner,monthKey),skipForStatus=options.skipStandBy||(projectStatusClass(monthStatus)==='em-andamento'&&projectStatusClass(owner?.status)!=='em-andamento');
      if(monthKey>=currentMonth)return resolveCurrentProgress(owner,false,'month',skipForStatus);
      return progressResult(null,'empty','month',{monthKey});
    }
    const recorded=projectValue(owner.history?.[period]);
    if(recorded!==null)return progressResult(recorded,projectMonthClosed(monthKey)?'snapshot':'recorded','month',{monthKey,detail:projectMonthClosed(monthKey)?`Snapshot salvo no fechamento de ${progressMonthLabel(monthKey)}.`:`Valor registrado para ${progressMonthLabel(monthKey)}.`});
    if(projectMonthFrozen(monthKey))return progressResult(null,'empty','month',{monthKey,detail:projectMonthFrozenDetail(monthKey)});
    if(monthKey===currentMonth){const manual=projectValue(owner.progress);if(manual!==null)return progressResult(manual,'manual','month',{monthKey,detail:`Progresso manual do projeto em ${progressMonthLabel(monthKey)}.`});}
    const included=owner.tasks.filter(task=>!task.deleted&&ownerExistsInMonth(task,monthKey)&&!PROJECT_EXCLUDED_STATUSES.has(taskStatusForMonth(task,monthKey))).map(task=>({task,result:projectTaskCalcResult(task,monthKey)})).filter(item=>item.result.value!==null),values=included.map(item=>item.result.value),habitConsistencyIncluded=included.some(item=>taskIsHabit(item.task)&&item.result.origin==='habit-consistency');
    if(values.length)return progressResult(progressAverage(values),'average','month',{monthKey,detail:`Média de ${values.length} ${values.length===1?'atividade com medição':'atividades com medição'} em ${progressMonthLabel(monthKey)}${habitConsistencyIncluded?' (hábitos pela consistência 3m)':''}.`});
    const monthStatus=ownerStatusForMonth(owner,monthKey),skipForStatus=options.skipStandBy||(projectStatusClass(monthStatus)==='em-andamento'&&projectStatusClass(owner?.status)!=='em-andamento');
    if(monthKey>=currentMonth)return resolveCurrentProgress(owner,true,'month',skipForStatus);
    return progressResult(null,'empty','month',{monthKey});
  }
  function resolveHistoryProgress(owner,isProject,options={}){
    const raw=String(options.period||''),monthKey=progressMonthKeyValue(raw),currentMonth=isoToday().slice(0,7);
    if(/^\d{4}-\d{2}$/.test(monthKey)&&!ownerExistsInMonth(owner,monthKey))return progressResult(null,'empty','history',{monthKey,detail:'Item ainda não existia neste mês.'});
    if(!options.skipStandBy&&isStandByProgressMonth(owner,raw||monthKey)){
      const source=standBySourceMonth(owner,raw||monthKey);
      if(source){
        const carried=resolveHistoryProgress(owner,isProject,{period:projectMonthKey(source),skipStandBy:true});
        if(carried.value!==null)return progressResult(carried.value,'standby','history',{monthKey,detail:`Stand-by: usa o valor de ${progressMonthLabel(source)}.`});
      }
      return progressResult(null,'empty','history',{monthKey,detail:'Stand-by sem valor herdado.'});
    }
    if(monthKey===currentMonth&&projectStatusClass(owner?.status)==='concluida')return progressResult(100,'final','history',{monthKey,detail:'Concluída: 100% automático.'});
    const final=finalStatusForMonth(owner,raw||monthKey);
    if(final)return finalProgressResult(owner,final,'history',monthKey);
    if(!isProject){
      if(taskIsHabit(owner)&&monthKey===currentMonth&&!projectMonthClosed(monthKey)){
        const stats=habitMonthStats(owner,monthKey);
        return stats.percent===null?progressResult(null,'empty','history',{monthKey,detail:habitMonthDetail(stats,monthKey)}):progressResult(stats.percent,'habit','history',{monthKey,detail:habitMonthDetail(stats,monthKey)});
      }
      if(monthKey===currentMonth&&!projectMonthClosed(monthKey)&&owner.recurring&&!taskIsHabit(owner)){const current=resolveCurrentProgress(owner,false,'history');return{...current,scope:'history',monthKey,detail:`Mês atual: ${current.detail}`};}
      const recordedValue=projectValue(owner?.history?.[raw]),recorded=recordedValue!==null&&!isStoredRecurringAutoValue(owner,monthKey,recordedValue)?recordedValue:null;
      if(recorded!==null)return progressResult(recorded,projectMonthClosed(monthKey)?'snapshot':'recorded','history',{monthKey,detail:projectMonthClosed(monthKey)?`Snapshot salvo no fechamento de ${progressMonthLabel(monthKey)}.`:`Valor registrado para ${progressMonthLabel(monthKey)}.`});
      if(projectMonthFrozen(monthKey))return progressResult(null,'empty','history',{monthKey,detail:projectMonthFrozenDetail(monthKey)});
      if(!/^\d{6}$/.test(raw))return progressResult(null,'empty','history',{monthKey});
      if(monthKey>currentMonth)return progressResult(null,'empty','history',{monthKey,detail:'Mês futuro: ainda sem histórico.'});
      if(taskIsHabit(owner)){
        const habit=habitHistoryPercent(owner,monthKey);
        if(habit!==null){const stats=habitMonthStats(owner,monthKey);return progressResult(habit,'habit','history',{monthKey,detail:habitMonthDetail(stats,monthKey)});}
      }
      if(owner.recurring){
        const measured=recurringWeightedValues(owner,monthKey);
        if(measured.length){
          const monthValue=recurringTaskProgress(owner,monthKey),globalValue=recurringTaskProgress(owner);
          return progressResult(monthValue,'recurring-month','history',{monthKey,globalValue,detail:`Mês ponderado até ${progressMonthLabel(monthKey)}: ${progressLabel(monthValue)} com ${measured.length} ${measured.length===1?'ocorrência':'ocorrências'} até o mês (pesos 3/2/1; ocorrências posteriores não entram). Global atual: ${progressLabel(globalValue)}.`});
        }
      }
      return progressResult(null,'empty','history',{monthKey});
    }
    const recorded=projectValue(owner?.history?.[raw]);
    if(recorded!==null)return progressResult(recorded,projectMonthClosed(monthKey)?'snapshot':'recorded','history',{monthKey,detail:projectMonthClosed(monthKey)?`Snapshot salvo no fechamento de ${progressMonthLabel(monthKey)}.`:`Valor registrado para ${progressMonthLabel(monthKey)}.`});
    if(projectMonthFrozen(monthKey))return progressResult(null,'empty','history',{monthKey,detail:projectMonthFrozenDetail(monthKey)});
    if(monthKey>currentMonth)return progressResult(null,'empty','history',{monthKey,detail:'Mês futuro: ainda sem histórico.'});
    const result=resolveMonthProgress(owner,true,{monthKey});
    return {...result,scope:'history'};
  }
  function resolveProgress(owner,options={}){
    const mode=options.mode||'month',isProject=Array.isArray(owner?.tasks);
    if(!owner)return progressResult(null,'empty',mode);
    if(mode==='current')return resolveCurrentProgress(owner,isProject,'global',options.skipStandBy);
    if(mode==='history')return resolveHistoryProgress(owner,isProject,options);
    return resolveMonthProgress(owner,isProject,options);
  }
  function taskProgress(task){return resolveProgress(task,{mode:'current'}).value;}
  function projectProgress(project){return resolveProgress(project,{mode:'current'}).value;}
  function projectTaskCalcResult(task,monthKey){
    if(!taskIsHabit(task))return resolveMonthProgress(task,false,{monthKey});
    if(finalStatusForMonth(task,monthKey)||isStandByProgressMonth(task,monthKey))return resolveMonthProgress(task,false,{monthKey});
    const stats=habitConsistencyStats(task,monthKey);
    return stats.percent===null?progressResult(null,'empty','month',{monthKey,detail:stats.detail}):progressResult(stats.percent,'habit-consistency','month',{monthKey,detail:stats.detail});
  }
  function projectStatus(project){return project.status||'Em andamento';}
  function ownerEndDate(owner){const own=String(owner?.endDate||'');if(own)return own;if(owner?.projectId){const project=getState().projects.find(item=>item.id===owner.projectId);return String(project?.endDate||'');}return '';}
  function ownerStartDate(owner){const own=String(owner?.startDate||'');if(own)return own;if(owner?.projectId){const project=getState().projects.find(item=>item.id===owner.projectId);return String(project?.startDate||'');}return '';}
  function ownerStartPeriod(owner){const value=ownerStartDate(owner);return /^\d{4}-\d{2}/.test(value)?value.slice(0,7).replace('-',''):'';}
  function projectStartPeriod(project){const own=String(project?.startDate||'').slice(0,10);return /^\d{4}-\d{2}/.test(own)?own.slice(0,7).replace('-',''):'';}
  function ownerStartPeriodForExistence(owner){
    if(Array.isArray(owner?.tasks))return projectStartPeriod(owner);
    const project=owner?.projectId?getState().projects.find(item=>item.id===owner.projectId):null,projectStart=projectStartPeriod(project);
    if(!projectStart)return '';
    const own=String(owner?.startDate||'').slice(0,10),ownPeriod=/^\d{4}-\d{2}/.test(own)?own.slice(0,7).replace('-',''):'';
    return ownPeriod&&ownPeriod>projectStart?ownPeriod:projectStart;
  }
  function ownerExistsInMonth(owner,monthKey){const start=ownerStartPeriodForExistence(owner);if(!start)return false;return start<=projectMonthKey(monthKey);}
  function monthAfterCompletion(owner,monthKey){return Boolean(finalStatusForMonth(owner,monthKey));}
  function currentConcluidaMonth(owner,monthKey){return progressMonthKeyValue(monthKey)===isoToday().slice(0,7)&&projectStatusClass(owner?.status)==='concluida'&&!isStandByProgressMonth(owner,monthKey);}
  function completionPeriod(owner){const status=String(owner?.status||'');return statusIsFinal(status)&&/^\d{4}-\d{2}/.test(ownerEndDate(owner))?ownerEndDate(owner).slice(0,7).replace('-',''):'';}
  function projectStatusForMonth(project,monthKey=getSelectedProjectMonth()){
    if(!ownerExistsInMonth(project,monthKey))return '';
    const final=finalStatusForMonth(project,monthKey);if(final)return final;
    const key=progressMonthKeyValue(monthKey),saved=project?.statusHistory?.[projectMonthKey(monthKey)];if(saved)return saved;
    const lastClosed=lastClosedProjectMonth(),rawKey=projectMonthKey(key);
    if(lastClosed&&projectMonthClosed(key)){const carried=lastRecordedStatusAtOrBefore(project,key);if(carried)return carried;}
    if(lastClosed&&rawKey>lastClosed){
      if(ownerEndDate(project))return projectStatus(project);
      const carried=lastRecordedStatusAtOrBefore(project,lastClosed);
      if(carried)return carried;
    }
    return key===isoToday().slice(0,7)?projectStatus(project):'';
  }
  function lastRecordedStatusAtOrBefore(owner,monthKey){
    let key=progressMonthKeyValue(monthKey),guard=0;
    const start=ownerStartPeriodForExistence(owner);
    while(key&&guard++<240){
      const status=finalStatusForMonth(owner,key)||owner?.statusHistory?.[projectMonthKey(key)];
      if(status)return status;
      if(start&&projectMonthKey(key)<=start)break;
      key=shiftProgressMonth(key,-1);
    }
    return '';
  }
  function statusForMonthOnClose(owner,monthKey){
    return ownerStatusForMonth(owner,monthKey)||lastRecordedStatusAtOrBefore(owner,monthKey)||(Array.isArray(owner?.tasks)?projectStatus(owner):(owner?.status||'Em andamento'));
  }
  function finalStatusForMonth(owner,monthKey){const status=String(owner?.status||'');if(!statusIsFinal(status))return'';const end=/^\d{4}-\d{2}/.test(ownerEndDate(owner))?ownerEndDate(owner).slice(0,7):'';if(!end)return'';const raw=String(monthKey||''),key=/^\d{6}$/.test(raw)?`${raw.slice(0,4)}-${raw.slice(4)}`:raw.slice(0,7);return /^\d{4}-\d{2}$/.test(key)&&key>end?status:'';}
  function finalStatusProgress(owner,status){
    if(status==='Concluída')return 100;
    const period=completionPeriod(owner),history=owner?.history||{};
    if(period){
      const recorded=projectValue(history[period]);if(recorded!==null)return recorded;
      const keys=Object.keys(history).filter(key=>/^\d{6}$/.test(key)&&key<=period).sort();
      for(let index=keys.length-1;index>=0;index--){const value=projectValue(history[keys[index]]);if(value!==null)return value;}
    }
    return null;
  }
  function ownerStatusForMonth(owner,monthKey){return Array.isArray(owner?.tasks)?projectStatusForMonth(owner,monthKey):taskStatusForMonth(owner,monthKey);}
  function isStandByProgressMonth(owner,value){const monthKey=progressMonthKeyValue(value);if(!/^\d{4}-\d{2}$/.test(monthKey))return false;return projectStatusClass(ownerStatusForMonth(owner,monthKey))==='stand-by';}
  function standBySourceMonth(owner,value){let key=shiftProgressMonth(progressMonthKeyValue(value),-1),guard=0;while(key&&guard++<120){const standBy=projectStatusClass(ownerStatusForMonth(owner,key))==='stand-by',recorded=projectValue(owner?.history?.[projectMonthKey(key)]);if(standBy&&recorded===null){key=shiftProgressMonth(key,-1);continue;}return key;}return '';}
  function canRecalculateTaskHistory(periodKey){
    const raw=String(periodKey||'');if(!/^\d{6}$/.test(raw))return false;
    const monthKey=`${raw.slice(0,4)}-${raw.slice(4)}`;
    return monthKey===isoToday().slice(0,7)&&!projectMonthClosed(monthKey);
  }
  function completionEndDate(status,endDate){const value=String(endDate||'').trim();return value||(status==='Concluída'?isoToday():'');}
  function projectIsFinalized(project){return statusIsFinal(projectStatus(project));}
  function taskStatusForMonth(task,monthKey=getSelectedProjectMonth()){
    if(!ownerExistsInMonth(task,monthKey))return '';
    const final=finalStatusForMonth(task,monthKey);if(final)return final;
    const key=progressMonthKeyValue(monthKey),saved=task?.statusHistory?.[projectMonthKey(monthKey)];if(saved)return saved;
    const lastClosed=lastClosedProjectMonth(),rawKey=projectMonthKey(key);
    if(lastClosed&&projectMonthClosed(key)){const carried=lastRecordedStatusAtOrBefore(task,key);if(carried)return carried;}
    if(lastClosed&&rawKey>lastClosed){
      if(ownerEndDate(task))return task?.status||'Em andamento';
      const carried=lastRecordedStatusAtOrBefore(task,lastClosed);
      if(carried)return carried;
    }
    return key===isoToday().slice(0,7)?(task?.status||'Em andamento'):'';
  }
  function taskProgressForMonth(task,monthKey,skipStandBy=false){return resolveProgress(task,{mode:'month',monthKey,skipStandBy}).value;}
  function taskHistoryValue(task,period){return resolveProgress(task,{mode:'history',period}).value;}
  function projectHistoryValue(project,period){return resolveProgress(project,{mode:'history',period}).value;}
  function recurringHistoryPercent(task,monthKey){const values=recurringWeightedValues(task,monthKey);return values.length?recurringTaskProgress(task,monthKey):null;}
  function projectProgressForMonth(project,monthKey,skipStandBy=false){return resolveProgress(project,{mode:'month',monthKey,skipStandBy}).value;}
  function projectMonthPeriod(monthKey=getSelectedProjectMonth()){return projectMonthKey(monthKey);}
  function projectMonthClosed(monthKey=getSelectedProjectMonth()){return Boolean(getState().closedProjectMonths?.[projectMonthPeriod(monthKey)]);}
  function lastClosedProjectMonth(){
    const stamp=String(getState().closedProjectMonthsUpdatedAt||'');
    if(lastClosedProjectMonthCache.stamp===stamp)return lastClosedProjectMonthCache.value;
    const keys=Object.keys(getState().closedProjectMonths||{}).filter(key=>/^\d{6}$/.test(key)&&getState().closedProjectMonths[key]).sort();
    lastClosedProjectMonthCache={stamp,value:keys[keys.length-1]||''};
    return lastClosedProjectMonthCache.value;
  }
  function projectMonthEverClosed(monthKey=getSelectedProjectMonth()){return Boolean(getState().everClosedProjectMonths?.[projectMonthPeriod(monthKey)]);}
  function projectMonthFrozen(monthKey=getSelectedProjectMonth()){return projectMonthClosed(monthKey)||(String(monthKey).slice(0,7)<isoToday().slice(0,7)&&projectMonthEverClosed(monthKey));}
  function projectMonthFrozenDetail(monthKey){const label=progressMonthLabel(monthKey);return projectMonthClosed(monthKey)?`Mês fechado sem snapshot salvo para ${label}.`:`Mês passado já fechado sem snapshot salvo para ${label}.`;}
  function projectCloseValue(project,monthKey){return projectProgressForMonth(project,monthKey);}
  function taskCloseValue(task,monthKey){
    if(isStandByProgressMonth(task,monthKey))return monthKey===isoToday().slice(0,7)?taskProgress(task):taskProgressForMonth(task,monthKey);
    if(monthKey===isoToday().slice(0,7)&&projectStatusClass(task.status)==='concluida')return 100;
    const final=finalStatusForMonth(task,monthKey);if(final)return finalStatusProgress(task,final);
    if(taskIsHabit(task))return habitMonthStats(task,monthKey).percent;
    const current=monthKey===isoToday().slice(0,7);
    if(current)return taskProgress(task);
    return taskProgressForMonth(task,monthKey);
  }

    function resetCache() {
      lastClosedProjectMonthCache = { stamp: '', value: '' };
    }

    return {
      PROJECT_EXCLUDED_STATUSES,
      isStoredRecurringAutoValue,
      finalProgressResult,
      resolveCurrentProgress,
      resolveMonthProgress,
      resolveHistoryProgress,
      resolveProgress,
      taskProgress,
      projectProgress,
      projectTaskCalcResult,
      projectStatus,
      ownerEndDate,
      ownerStartDate,
      ownerStartPeriod,
      projectStartPeriod,
      ownerStartPeriodForExistence,
      ownerExistsInMonth,
      monthAfterCompletion,
      currentConcluidaMonth,
      completionPeriod,
      projectStatusForMonth,
      lastRecordedStatusAtOrBefore,
      statusForMonthOnClose,
      finalStatusForMonth,
      finalStatusProgress,
      ownerStatusForMonth,
      isStandByProgressMonth,
      standBySourceMonth,
      canRecalculateTaskHistory,
      completionEndDate,
      projectIsFinalized,
      taskStatusForMonth,
      taskProgressForMonth,
      taskHistoryValue,
      projectHistoryValue,
      recurringHistoryPercent,
      projectProgressForMonth,
      projectMonthPeriod,
      projectMonthClosed,
      lastClosedProjectMonth,
      projectMonthEverClosed,
      projectMonthFrozen,
      projectMonthFrozenDetail,
      projectCloseValue,
      taskCloseValue,
      resetCache,
    };
  }

  return { createProgressEngine };
});
