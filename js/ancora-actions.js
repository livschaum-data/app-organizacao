/*
 * Domínio de ações: agendamento, vencimento, status, histórico e áreas.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraActions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createActions(deps) {
    const {
      getState, isoToday, stamp, uid, SEED_TIMESTAMP, fmtDate, monthWeekPeriod,
      monthWeekMatches, monthWeekNumber, monthWeekLabel,
    } = deps;

    const ACTION_HISTORY_LIMIT = 30;

  function actionIsScheduled(action,date){
    if(action.deleted||action.backlog)return false;
    if(action.schedule==='date')return action.scheduledDate===date;
    if(!action.week)return action.scheduledMonth===date.slice(0,7);
    return action.scheduledMonth===monthWeekPeriod(date).monthKey&&monthWeekMatches(action.week,date);
  }
  function actionAppearsOnDay(action,date){
    return Boolean(action)&&!action.deleted&&!action.backlog&&!action.study&&!action.leisure&&action.schedule==='date'&&action.scheduledDate===date;
  }
  function actionAreaName(action){return getState().actionAreas.find(area=>area.id===action.areaId&&!area.deleted)?.name||'';}
  function actionIsBacklog(action){return Boolean(action)&&!action.deleted&&action.backlog===true&&!action.study&&!action.leisure;}
  function pushActionHistory(action,label,type='update',at=stamp()){
    if(!action)return;
    if(!Array.isArray(action.history))action.history=[];
    action.history.push({at,type,label});
    if(action.history.length>ACTION_HISTORY_LIMIT)action.history=action.history.slice(-ACTION_HISTORY_LIMIT);
  }
  function actionHistoryEntries(action){
    if(!action)return[];
    const logged=(Array.isArray(action.history)?action.history:[]).filter(entry=>entry&&entry.at).map(entry=>({at:entry.at,label:entry.label||'Atualização'}));
    if(logged.length)return logged.sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,ACTION_HISTORY_LIMIT);
    const fallback=[];
    if(action.createdAt)fallback.push({at:action.createdAt,label:'Ação criada'});
    if(action.completedAt)fallback.push({at:action.completedAt,label:'Ação concluída'});
    else if(action.completionChangedAt)fallback.push({at:action.completionChangedAt,label:'Conclusão atualizada'});
    if(action.updatedAt&&(!action.createdAt||String(action.updatedAt)>String(action.createdAt)))fallback.push({at:action.updatedAt,label:'Última atualização'});
    return fallback.sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  }
  function orderedActionAreas(){return getState().actionAreas.filter(area=>!area.deleted).sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0)||a.name.localeCompare(b.name,'pt-BR'));}
  function areaNameKey(name){return String(name||'').trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');}
  function areaSlug(name){return areaNameKey(name).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');}
  function ensureProjectArea(data,project){
    if(!project)return;
    const current=project.areaId?data.actionAreas.find(area=>area.id===project.areaId&&!area.deleted):null;
    if(current)return;
    project.areaId='';
    const name=String(project.area||'').trim();if(!name)return;
    const key=areaNameKey(name),existing=data.actionAreas.find(area=>!area.deleted&&areaNameKey(area.name)===key);
    if(existing){project.areaId=existing.id;return;}
    const id=`area-proj-${areaSlug(name)||'sem-nome'}`,known=data.actionAreas.find(area=>area.id===id&&!area.deleted);
    if(known){project.areaId=known.id;return;}
    const area={id:data.actionAreas.some(area=>area.id===id)?uid():id,name,color:'#dcebe7',order:data.actionAreas.reduce((max,item)=>Math.max(max,Number(item.order)||0),-1)+1,updatedAt:SEED_TIMESTAMP,deleted:false};
    data.actionAreas.push(area);project.areaId=area.id;
  }
  function actionAreaUsage(data,areaId){
    const count=list=>Array.isArray(list)?list.filter(item=>item&&!item.deleted&&item.areaId===areaId).length:0;
    return {actions:count(data.actions),tasks:count(data.tasks),projects:count(data.projects)};
  }
  function actionAreasNeedDedupe(data){
    const seen=new Set();
    return (data.actionAreas||[]).some(area=>{if(!area||area.deleted)return false;const key=areaNameKey(area.name);if(!key)return false;if(seen.has(key))return true;seen.add(key);return false;});
  }
  // Áreas de projeto e áreas de ações podem ter sido criadas com IDs diferentes; consolida pelo nome.
  function dedupeActionAreas(data){
    if(!data||!Array.isArray(data.actionAreas))return false;
    const groups=new Map();
    for(const area of data.actionAreas){
      if(!area||area.deleted)continue;
      const key=areaNameKey(area.name);if(!key)continue;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(area);
    }
    let changed=false;const now=stamp();
    for(const areas of groups.values()){
      if(areas.length<2)continue;
      const scored=areas.map(area=>{const usage=actionAreaUsage(data,area.id),custom=String(area.color||'').toLowerCase()!=='#dcebe7'?1:0,generated=String(area.id).startsWith('area-proj-')?1:0;return {area,...usage,total:usage.actions*3+usage.tasks*2+usage.projects,custom,generated};});
      scored.sort((a,b)=>a.generated-b.generated||b.total-a.total||b.custom-a.custom||(Number(a.area.order)||0)-(Number(b.area.order)||0)||String(a.area.id).localeCompare(String(b.area.id)));
      const canonical=scored[0].area;
      for(const {area} of scored.slice(1)){
        for(const item of data.actions||[])if(item&&!item.deleted&&item.areaId===area.id)item.areaId=canonical.id;
        for(const item of data.tasks||[])if(item&&!item.deleted&&item.areaId===area.id)item.areaId=canonical.id;
        for(const item of data.projects||[])if(item&&!item.deleted&&item.areaId===area.id){item.areaId=canonical.id;if(item.area)item.area=canonical.name;}
        area.deleted=true;area.updatedAt=now;changed=true;
      }
    }
    return changed;
  }
  function actionScheduleLabel(action){
    if(action.backlog)return 'Algum dia';
    if(action.schedule==='date'&&action.scheduledDate)return fmtDate(action.scheduledDate,{day:'numeric',month:'short'});
    return action.week?monthWeekLabel(action.week):'';
  }
  function actionScheduleDetail(action){
    if(action.backlog)return 'Algum dia';
    if(action.schedule==='date'&&action.scheduledDate)return fmtDate(action.scheduledDate,{day:'numeric',month:'short'});
    if(action.schedule==='month'&&action.scheduledMonth)return `${action.week?monthWeekLabel(action.week):'Mês inteiro'} · ${fmtDate(`${action.scheduledMonth}-01`,{month:'short',year:'numeric'})}`;
    return '';
  }
  function actionParent(action){return action?.parentId?getState().actions.find(entry=>entry.id===action.parentId&&!entry.deleted)||null:null;}
  function actionDisplayTitle(action){const parent=actionParent(action);return parent?`↳ ${action.title} · ${parent.title}`:action.title;}
  function actionChildren(action){return getState().actions.filter(entry=>!entry.deleted&&entry.parentId===action.id).sort((a,b)=>actionDueDate(a).localeCompare(actionDueDate(b))||a.title.localeCompare(b.title,'pt-BR'));}
  function actionMonth(action){return action.schedule==='date'?action.scheduledDate?.slice(0,7)||'':action.scheduledMonth||'';}
  function actionWeek(action){return action.schedule==='date'&&action.scheduledDate?monthWeekNumber(action.scheduledDate):Number(action.week)||null;}
  function actionDueDate(action){
    if(action.backlog)return '';
    if(action.dueDate)return action.dueDate;
    if(action.schedule==='date')return action.scheduledDate||'';
    if(!/^\d{4}-\d{2}$/.test(action.scheduledMonth||''))return '';
    const [year,month]=action.scheduledMonth.split('-').map(Number),last=new Date(year,month,0).getDate();
    if(!action.week)return `${action.scheduledMonth}-${String(last).padStart(2,'0')}`;
    for(let day=last;day>=1;day--){const date=`${action.scheduledMonth}-${String(day).padStart(2,'0')}`;if(monthWeekMatches(action.week,date))return date;}
    return '';
  }
  function actionStatus(action){if(action.completed)return 'Concluída';if(action.backlog)return 'Algum dia';return actionDueDate(action)<isoToday()&&actionDueDate(action)?'Vencida':'Em aberto';}

    return {
      actionIsScheduled,
      actionAppearsOnDay,
      actionAreaName,
      actionIsBacklog,
      pushActionHistory,
      actionHistoryEntries,
      orderedActionAreas,
      areaNameKey,
      areaSlug,
      ensureProjectArea,
      actionAreaUsage,
      actionAreasNeedDedupe,
      dedupeActionAreas,
      actionScheduleLabel,
      actionScheduleDetail,
      actionParent,
      actionDisplayTitle,
      actionChildren,
      actionMonth,
      actionWeek,
      actionDueDate,
      actionStatus,
    };
  }

  return { createActions };
});
