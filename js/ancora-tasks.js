/*
 * Domínio de tarefas do Âncora: agendamento, snapshots, ocorrências e adiamentos.
 * Recebe estado e utilitários por injeção; a renderização permanece no app.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraTasks = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createTasks(deps) {
    const {
      getState, getSelectedDate, getReviewPeriod, isoToday, safeDate, isoDateKey,
      weekDates, stamp, dayIsScheduled, monthWeekMatches, postponedDestinationInfo,
      TASK_FREQUENCY_LABELS, MONTHLY_TASK_FREQUENCIES, TASK_FREQUENCY_MONTHS,
    } = deps;

    let postponedOriginsCache = { date: '', map: null };
    function resetPostponedOriginsCache() {
      postponedOriginsCache = { date: '', map: null };
    }

  function taskIsScheduled(task,date){
    if(!task.startDate&&task.createdAt&&date<String(task.createdAt).slice(0,10))return false;
    if(!dayIsScheduled(task,date))return false;
    if(MONTHLY_TASK_FREQUENCIES.includes(task.frequency)){
      if(!task.startDate||!monthWeekMatches(task.monthWeek||1,date))return false;
      const current=safeDate(date),start=safeDate(task.startDate),months=(current.getFullYear()-start.getFullYear())*12+current.getMonth()-start.getMonth();
      return months>=0&&months%TASK_FREQUENCY_MONTHS[task.frequency]===0;
    }
    if(task.frequency!=='biweekly')return true;
    if(!task.startDate)return false;
    const mondayUTC=value=>{const day=safeDate(value);day.setDate(day.getDate()-(day.getDay()+6)%7);return Date.UTC(day.getFullYear(),day.getMonth(),day.getDate());};
    const weeks=Math.round((mondayUTC(date)-mondayUTC(task.startDate))/604800000);
    return weeks>=0&&weeks%2===0;
  }
  function taskFrequencyLabel(frequency){return TASK_FREQUENCY_LABELS[frequency]||'Semanal';}
  function taskFrequencyGroup(frequency){return MONTHLY_TASK_FREQUENCIES.includes(frequency)?'tasks-monthly':frequency==='biweekly'?'tasks-biweekly':'tasks-weekly';}
  function taskIsConsultation(task){
    const catalog=getState().tasks.find(entry=>entry.id===(task.taskId||task.id));
    return catalog?catalog.consultation===true:task.consultation===true;
  }
  function blockStatusOf(task){
    if(task.kind!=='block')return '';
    return ['realized','partial','not-realized'].includes(task.blockStatus)?task.blockStatus:task.done?'realized':'';
  }
  function taskIsRegistered(task){if(taskIsConsultation(task))return true;return task.kind==='block'?Boolean(blockStatusOf(task)):Boolean(task.done||task.doneTouched);}
  function markOpenTasksNotDone(day,changedAt){
    for(const task of Object.values(day.tasks||{})){
      if(task.consultation===true)continue;
      if(task.kind==='block'&&!blockStatusOf(task)){
        task.blockStatus='not-realized';task.done=true;task.doneTouched=true;task.doneChangedAt=changedAt;
      }else if(task.kind!=='block'&&!task.done&&!task.doneTouched){
        task.done=false;task.doneTouched=true;task.doneChangedAt=changedAt;
      }
      for(const item of task.items||[])if(!item.done&&!item.touched){item.done=false;item.touched=true;item.changedAt=changedAt;}
    }
  }
  function blockStatusLabel(status){return {realized:'Realizado',partial:'Realizado parcialmente','not-realized':'Não realizado'}[status]||'Pendente';}
  function taskIsVisibleOnDay(task,date){return date>=isoToday()||!taskIsConsultation(task);}
  function ensureTaskDay(date){
    const isNew=!getState().taskHistory[date];
    if(isNew)getState().taskHistory[date]={tasks:{},excludedTasks:{},finalized:false,updatedAt:stamp()};
    const day=getState().taskHistory[date];
    if(!day.tasks)day.tasks={};
    if(!day.excludedTasks)day.excludedTasks={};
    if(isNew||date>=isoToday())reconcileTaskDay(date,day,getState().tasks,isNew);
    return day;
  }
  function reconcileTaskDay(date,day,tasks,includePast=false){
    if(day.finalized)return false;
    if(!includePast&&date<isoToday())return false;
    if(!day.excludedTasks)day.excludedTasks={};
    const scheduled=new Map(tasks.filter(task=>taskIsScheduled(task,date)).map(task=>[task.id,task]));
    const now=stamp();let changed=false;
    for(const id of Object.keys(day.tasks||{}))if((!scheduled.has(id)&&!day.tasks[id]?.manualOccurrence)||day.excludedTasks[id]){delete day.tasks[id];changed=true;}
    for(const [id,task] of scheduled){
      if(day.excludedTasks[id])continue;
      let snapshot=day.tasks[id];
      if(!snapshot){snapshot={taskId:id,items:[],done:false,doneTouched:false,doneChangedAt:now,blockStatus:''};day.tasks[id]=snapshot;changed=true;}
      for(const [key,value] of Object.entries({name:task.name,description:task.description||'',icon:task.icon,color:task.color,frequency:task.frequency,scheduledTime:task.scheduledTime||'',durationMinutes:task.durationMinutes||45,consultation:task.consultation===true,kind:task.kind==='block'?'block':'regular',areaId:task.areaId||''})){
        if(snapshot[key]!==value){snapshot[key]=value;changed=true;}
      }
      const previous=new Map((snapshot.items||[]).map(item=>[item.id,item]));
      const items=(task.items||[]).filter(item=>item.active!==false).map(item=>{
        const old=previous.get(item.id);
        return old?{...old,label:item.label,description:item.description||''}:{id:item.id,label:item.label,description:item.description||'',done:false,touched:false,changedAt:now};
      });
      if(JSON.stringify(snapshot.items)!==JSON.stringify(items)){snapshot.items=items;changed=true;}
    }
    if(changed)day.updatedAt=now;
    return changed;
  }
  function taskOccurrenceStatus(task){
    if(['postponed','canceled','not-realized','completed'].includes(task.reviewStatus))return task.reviewStatus;
    if(task.kind==='block'){const result=blockStatusOf(task);if(result==='realized'||result==='partial')return'completed';if(result==='not-realized')return'not-realized';}
    if(task.done)return'completed';if(task.doneTouched)return'not-realized';return'open';
  }
  function taskOverdueCutoffKey(date=getSelectedDate()){const today=isoToday();return date<today?date:today;}
  function taskOverdueOccurrencesForDates(dates){
    const catalog=new Map(getState().tasks.map(task=>[task.id,task])),occurrences=[];
    for(const dateKey of dates){
      const day=getState().taskHistory[dateKey],snapshots=day?.tasks||{},excluded=day?.excludedTasks||{},ids=new Set(Object.keys(snapshots));
      for(const task of getState().tasks){
        if(task.deleted||taskIsConsultation(task)||excluded[task.id])continue;
        if(dateKey<String(task.startDate||task.createdAt||dateKey).slice(0,10))continue;
        if(taskIsScheduled(task,dateKey))ids.add(task.id);
      }
      for(const id of ids){
        if(excluded[id])continue;
        const catalogTask=catalog.get(id);if(catalogTask?.deleted)continue;
        const source=snapshots[id]||catalogTask;if(!source)continue;
        const task={...source,taskId:source.taskId||id};
        if(taskIsConsultation(task)||taskOccurrenceStatus(task)!=='open')continue;
        occurrences.push({date:dateKey,id,task});
      }
    }
    return occurrences.sort((a,b)=>a.date.localeCompare(b.date)||a.task.name.localeCompare(b.task.name,'pt-BR'));
  }
  function overdueTaskOccurrences(date=getSelectedDate()){
    const cutoffKey=taskOverdueCutoffKey(date),cutoff=safeDate(cutoffKey),weekday=safeDate(date).getDay();
    const activity=[...Object.keys(getState().taskHistory||{}),...Object.keys(getState().history||{}),...getState().tasks.flatMap(task=>[String(task.startDate||'').slice(0,10),String(task.createdAt||'').slice(0,10)])].filter(Boolean).sort();
    const earliestKey=activity[0];if(!earliestKey)return[];
    const earliest=safeDate(earliestKey),dates=[];
    const cursor=new Date(cutoff);cursor.setDate(cursor.getDate()-(((cursor.getDay()-weekday)+7)%7||7));
    for(let weeks=0;weeks<12&&cursor>=earliest;weeks++){dates.push(isoDateKey(cursor));cursor.setDate(cursor.getDate()-7);}
    return taskOverdueOccurrencesForDates(dates);
  }
  function overdueTaskOccurrencesInWeek(date=getSelectedDate()){
    const cutoffKey=taskOverdueCutoffKey(date);
    return taskOverdueOccurrencesForDates(weekDates(date).filter(key=>key<cutoffKey));
  }
  function overdueTaskOccurrencesInMonth(date=getSelectedDate()){
    const cutoffKey=taskOverdueCutoffKey(date),month=String(date).slice(0,7),[year,monthNumber]=month.split('-').map(Number),length=new Date(year,monthNumber,0).getDate(),dates=[],catalog=new Map(getState().tasks.map(task=>[task.id,task]));
    for(let day=1;day<=length;day++){const key=`${month}-${String(day).padStart(2,'0')}`;if(key<cutoffKey)dates.push(key);}
    return taskOverdueOccurrencesForDates(dates).filter(({id,task})=>((catalog.get(id)?.frequency||task.frequency||'weekly')!=='weekly'));
  }
  function taskReviewOccurrences(){
    const today=isoToday(),period=getReviewPeriod(),end=safeDate(today);end.setDate(end.getDate()-1);let start=new Date(end);
    if(period==='all'){const candidates=[...getState().tasks.map(task=>task.startDate).filter(Boolean),...Object.keys(getState().taskHistory)];start=safeDate(candidates.sort()[0]||today);const floor=new Date(end);floor.setFullYear(floor.getFullYear()-5);if(start<floor)start=floor;}else start.setDate(start.getDate()-(Number(period)||90)+1);
    const catalog=new Map(getState().tasks.filter(task=>!task.deleted).map(task=>[task.id,task])),occurrences=[];
    for(const cursor=new Date(start);cursor<=end;cursor.setDate(cursor.getDate()+1)){
      const date=`${cursor.getFullYear()}-${String(cursor.getMonth()+1).padStart(2,'0')}-${String(cursor.getDate()).padStart(2,'0')}`,day=getState().taskHistory[date],snapshots=day?.tasks||{},ids=new Set([...Object.keys(snapshots),...getState().tasks.filter(task=>!task.deleted&&!task.consultation&&date>=String(task.startDate||task.createdAt||task.updatedAt||date).slice(0,10)&&taskIsScheduled(task,date)).map(task=>task.id)]);
      for(const id of ids){const source=snapshots[id]||catalog.get(id);if(!source||taskIsConsultation(source))continue;const task={...source,taskId:source.taskId||id},status=taskOccurrenceStatus(task);occurrences.push({date,id,task,status});}
    }
    return occurrences.sort((a,b)=>b.date.localeCompare(a.date)||a.task.name.localeCompare(b.task.name,'pt-BR'));
  }
  function postponedOriginsFor(date){
    if(postponedOriginsCache.date===date&&postponedOriginsCache.map)return postponedOriginsCache.map;
    const map=new Map();
    for(const [originDate,day] of Object.entries(getState().taskHistory||{}))for(const [id,task] of Object.entries(day.tasks||{}))if(task.postponedTo===date&&!map.has(id))map.set(id,originDate);
    postponedOriginsCache={date,map};return map;
  }
  function taskPostponementHistory(task,date){
    const list=Array.isArray(task.postponements)?task.postponements:[];
    if(list.length)return list;
    if(task.manualOccurrence&&task.originalDate&&task.originalDate!==date)return [{from:task.originalDate,to:date,at:task.doneChangedAt||task.reviewChangedAt||''}];
    const origin=postponedOriginsFor(date).get(task.taskId||task.id);
    return origin?[{from:origin,to:date,at:''}]:[];
  }
  function taskPreviousOccurrences(task,date){
    const id=task.taskId||task.id,catalog=getState().tasks.find(entry=>entry.id===id&&!entry.deleted)||task,dates=new Set();
    for(const [entryDate,day] of Object.entries(getState().taskHistory||{}))if(entryDate<date&&day.tasks?.[id])dates.add(entryDate);
    return [...dates].sort((a,b)=>b.localeCompare(a)).slice(0,12).map(entryDate=>taskOccurrenceSummary(catalog,id,entryDate,'open'));
  }
  function taskFollowingOccurrences(task,date){
    const id=task.taskId||task.id,catalog=getState().tasks.find(entry=>entry.id===id&&!entry.deleted)||task,dates=new Set();
    for(const [entryDate,day] of Object.entries(getState().taskHistory||{}))if(entryDate>date&&day.tasks?.[id])dates.add(entryDate);
    return [...dates].sort((a,b)=>a.localeCompare(b)).slice(0,12).map(entryDate=>taskOccurrenceSummary(catalog,id,entryDate,'open'));
  }
  function taskOccurrenceSummary(catalog,id,entryDate,fallbackStatus){
    const snapshot=getState().taskHistory[entryDate]?.tasks?.[id],source=snapshot||catalog,status=snapshot?taskOccurrenceStatus(snapshot):fallbackStatus;
    const history=taskPostponementHistory(source,entryDate),last=history[history.length-1];
    const blockStatus=status!=='postponed'&&status!=='canceled'&&source.kind==='block'&&!taskIsConsultation(source)?blockStatusOf(source):'';
    const postponedStatus=source.reviewStatus==='postponed'&&source.postponedTo?postponedDestinationInfo(source):null;
    return {date:entryDate,status,blockStatus,postponedStatus,postponedTo:source.reviewStatus==='postponed'&&source.postponedTo?source.postponedTo:'',postponedFrom:last&&last.to===entryDate?last.from:''};
  }

    return {
      taskIsScheduled,
      taskFrequencyLabel,
      taskFrequencyGroup,
      taskIsConsultation,
      blockStatusOf,
      taskIsRegistered,
      markOpenTasksNotDone,
      blockStatusLabel,
      taskIsVisibleOnDay,
      ensureTaskDay,
      reconcileTaskDay,
      taskOccurrenceStatus,
      taskOverdueCutoffKey,
      taskOverdueOccurrencesForDates,
      overdueTaskOccurrences,
      overdueTaskOccurrencesInWeek,
      overdueTaskOccurrencesInMonth,
      taskReviewOccurrences,
      postponedOriginsFor,
      taskPostponementHistory,
      taskPreviousOccurrences,
      taskFollowingOccurrences,
      taskOccurrenceSummary,
      resetPostponedOriginsCache,
    };
  }

  return { createTasks };
});
