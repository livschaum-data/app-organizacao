/*
 * Mescla de estado local e remoto, preservando conclusões, históricos e configurações.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraMerge = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createMerge(deps) {
    const {
      CURRENT_VERSION, isoToday, ensurePlannerData, normalizeSeedItemIds, dedupeActionAreas,
      reconcileDay, markOpenTasksNotDone, reconcileTaskDay, normalizeEsmalte,
    } = deps;

  function mergeState(a={},b={},options={}) {
    const isActionBackup=options.actionBackup===true;
    a=ensurePlannerData(normalizeSeedItemIds(a));b=ensurePlannerData(normalizeSeedItemIds(b),{skipLeisureCategoryMigration:isActionBackup});
    if(isActionBackup){
      b.actions=(b.actions||[]).filter(action=>!action.leisure||action.seasonOf||action.leisureType||action.backlog||action.scheduledMonth||action.scheduledDate||action.scheduledTime||action.dueDate||action.completed).map(action=>action.leisure?{...action,parentId:''}:action);
    }
    const mergeRecords=(left,right)=>{
      const records=new Map();
      for(const record of [...left,...right]){
        const previous=records.get(record.id),currentTime=Date.parse(record.updatedAt||0)||0,previousTime=Date.parse(previous?.updatedAt||0)||0;
        if(!previous||currentTime>=previousTime)records.set(record.id,structuredClone(record));
      }
      return [...records.values()];
    };
    const areas=mergeRecords(a.areas,b.areas),anchors=mergeRecords(a.anchors,b.anchors),tasks=mergeRecords(a.tasks,b.tasks),actions=mergeRecords(a.actions,b.actions),occurrences=mergeRecords(a.occurrences,b.occurrences),actionAreas=mergeRecords(a.actionAreas,b.actionAreas),leisureTypes=mergeRecords(a.leisureTypes,b.leisureTypes),leisureEpisodes=mergeRecords(a.leisureEpisodes||[],b.leisureEpisodes||[]),projects=mergeRecords(a.projects,b.projects);
    dedupeActionAreas({actionAreas,actions,tasks,projects});
    const leftActions=new Map(a.actions.map(action=>[action.id,action])),rightActions=new Map(b.actions.map(action=>[action.id,action]));
    for(const action of actions){
      const left=leftActions.get(action.id),right=rightActions.get(action.id);
      if(!left||!right)continue;
      const leftCompletion=Date.parse(left.completionChangedAt||0)||0,rightCompletion=Date.parse(right.completionChangedAt||0)||0;
      const completion=rightCompletion>=leftCompletion?right:left;
      action.completed=completion.completed===true;
      action.completedAt=action.completed?completion.completedAt||completion.completionChangedAt||'':'';
      action.completionChangedAt=completion.completionChangedAt||'';
      action.createdAt=[left.createdAt,right.createdAt].filter(Boolean).sort()[0]||action.createdAt;
    }
    const routines=new Map();
    for(const r of [...(a.routines||[]),...(b.routines||[])]) {
      const prev=routines.get(r.id), rt=Date.parse(r.updatedAt||0)||0, pt=Date.parse(prev?.updatedAt||0)||0;
      if(!prev||rt>=pt)routines.set(r.id,structuredClone(r));
    }
    const history={};
    for(const date of new Set([...Object.keys(a.history||{}),...Object.keys(b.history||{})])) {
      const x=a.history?.[date]||{},y=b.history?.[date]||{},routinesForDay={};
      const excludedRoutines={};
      for(const rid of new Set([...Object.keys(x.excludedRoutines||{}),...Object.keys(y.excludedRoutines||{})])){
        const left=x.excludedRoutines?.[rid]||'',right=y.excludedRoutines?.[rid]||'';
        excludedRoutines[rid]=left>right?left:right;
      }
      for(const rid of new Set([...Object.keys(x.routines||{}),...Object.keys(y.routines||{})])) {
        if(excludedRoutines[rid])continue;
        const p=x.routines?.[rid],q=y.routines?.[rid];if(!p||!q){routinesForDay[rid]=structuredClone(p||q);continue;}
        const base=(Date.parse(y.updatedAt||'')||0)>=(Date.parse(x.updatedAt||'')||0)?q:p;
        const itemMap=new Map();
        for(const it of [...(p.items||[]),...(q.items||[])]){
          const old=itemMap.get(it.id);
          // Um passo recém-criado como incompleto não substitui uma ação da pessoa,
          // mesmo que o outro aparelho tenha aberto o dia mais tarde.
          const changed=it.touched===true||it.done===true;
          const oldChanged=old&&(old.touched===true||old.done===true);
          const time=Date.parse(it.changedAt||'')||0,oldTime=Date.parse(old?.changedAt||'')||0;
          if(!old||(changed&&!oldChanged)||(changed===oldChanged&&(time>oldTime||(time===oldTime&&it.done&&!old.done)))){
            itemMap.set(it.id,{...structuredClone(it),touched:changed});
          }
        }
        routinesForDay[rid]={...structuredClone(base),items:[...itemMap.values()]};
      }
      const maxStamp=Math.max(Date.parse(x.updatedAt||0)||0,Date.parse(y.updatedAt||0)||0);
      const finalized=Boolean(x.finalized||y.finalized);
      history[date]={routines:routinesForDay,excludedRoutines,finalized,updatedAt:new Date(maxStamp||Date.now()).toISOString()};
      if(!finalized&&date>=isoToday())reconcileDay(date,history[date],[...routines.values()]);
    }
    const taskHistory={};
    for(const date of new Set([...Object.keys(a.taskHistory||{}),...Object.keys(b.taskHistory||{})])){
      const x=a.taskHistory?.[date]||{},y=b.taskHistory?.[date]||{},tasksForDay={};
      const excludedTasks={};
      for(const id of new Set([...Object.keys(x.excludedTasks||{}),...Object.keys(y.excludedTasks||{})])){
        const left=x.excludedTasks?.[id]||'',right=y.excludedTasks?.[id]||'';
        excludedTasks[id]=left>right?left:right;
      }
      for(const id of new Set([...Object.keys(x.tasks||{}),...Object.keys(y.tasks||{})])){
        if(excludedTasks[id])continue;
        const p=x.tasks?.[id],q=y.tasks?.[id];
        if(!p||!q){tasksForDay[id]=structuredClone(p||q);continue;}
        const base=(Date.parse(y.updatedAt||'')||0)>=(Date.parse(x.updatedAt||'')||0)?q:p;
        const completionChoice=[p,q].sort((left,right)=>{
          const touchedLeft=left.doneTouched===true||left.done===true,touchedRight=right.doneTouched===true||right.done===true;
          if(touchedLeft!==touchedRight)return touchedLeft?1:-1;
          return (Date.parse(left.doneChangedAt||'')||0)-(Date.parse(right.doneChangedAt||'')||0);
        })[1];
        const itemMap=new Map();
        for(const item of [...(p.items||[]),...(q.items||[])]){
          const old=itemMap.get(item.id),changed=item.touched===true||item.done===true,oldChanged=old&&(old.touched===true||old.done===true);
          const time=Date.parse(item.changedAt||'')||0,oldTime=Date.parse(old?.changedAt||'')||0;
          if(!old||(changed&&!oldChanged)||(changed===oldChanged&&(time>oldTime||(time===oldTime&&item.done&&!old.done))))itemMap.set(item.id,{...structuredClone(item),touched:changed});
        }
        tasksForDay[id]={...structuredClone(base),items:[...itemMap.values()],done:Boolean(completionChoice.done),doneTouched:completionChoice.doneTouched===true||completionChoice.done===true,doneChangedAt:completionChoice.doneChangedAt||'',blockStatus:completionChoice.blockStatus||''};
      }
      const updatedAt=new Date(Math.max(Date.parse(x.updatedAt||0)||0,Date.parse(y.updatedAt||0)||0)||Date.now()).toISOString();
      const finalized=Boolean(x.finalized||y.finalized);
      taskHistory[date]={tasks:tasksForDay,excludedTasks,finalized,updatedAt};
      if(finalized)markOpenTasksNotDone(taskHistory[date],updatedAt);
      if(!finalized&&date>=isoToday())reconcileTaskDay(date,taskHistory[date],tasks);
    }
    const dayNotes={};
    for(const date of new Set([...Object.keys(a.dayNotes||{}),...Object.keys(b.dayNotes||{})])){
      const left=a.dayNotes?.[date],right=b.dayNotes?.[date];
      dayNotes[date]=structuredClone(!left?right:!right?left:(right.updatedAt||'')>=(left.updatedAt||'')?right:left);
    }
    const leftEntries=a.globalEntries,rightEntries=b.globalEntries;
    const globalEntries=structuredClone(!leftEntries?rightEntries:!rightEntries?leftEntries:(rightEntries.updatedAt||'')>=(leftEntries.updatedAt||'')?rightEntries:leftEntries);
    const mergeNotes=(left={},right={})=>{const merged={};for(const key of new Set([...Object.keys(left||{}),...Object.keys(right||{})])){const x=left?.[key],y=right?.[key];merged[key]=structuredClone(!x?y:!y?x:(y.updatedAt||'')>=(x.updatedAt||'')?y:x);}return merged;};
    const weekNotes=mergeNotes(a.weekNotes,b.weekNotes),monthNotes=mergeNotes(a.monthNotes,b.monthNotes),weekRegistries=mergeNotes(a.weekRegistries,b.weekRegistries),monthRegistries=mergeNotes(a.monthRegistries,b.monthRegistries);
    const recordTypesMap=new Map();
    for(const recordType of [...(a.recordTypes||[]),...(b.recordTypes||[])]){
      const existing=recordTypesMap.get(recordType.id);
      if(!existing){recordTypesMap.set(recordType.id,structuredClone(recordType));continue;}
      const latest=(recordType.updatedAt||'')>=(existing.updatedAt||'')?recordType:existing;
      const merged=structuredClone(latest);
      const existingCategoryAt=Date.parse(existing.categoryUpdatedAt||'')||0,recordCategoryAt=Date.parse(recordType.categoryUpdatedAt||'')||0;
      if(existingCategoryAt||recordCategoryAt){
        let categorySource;
        if(recordCategoryAt>existingCategoryAt)categorySource=recordType;
        else if(existingCategoryAt>recordCategoryAt)categorySource=existing;
        else categorySource=existing.category==='record'&&recordType.category!=='record'?recordType:recordType.category==='record'&&existing.category!=='record'?existing:latest;
        merged.category=categorySource.category;
        merged.categoryUpdatedAt=categorySource.categoryUpdatedAt||'';
      }else if(existing.category!==recordType.category){
        const categorySource=existing.category==='record'?recordType:recordType.category==='record'?existing:latest;
        merged.category=categorySource.category;
        merged.categoryUpdatedAt=categorySource.categoryUpdatedAt||'';
      }
      recordTypesMap.set(recordType.id,merged);
    }
    const recordTypes=[...recordTypesMap.values()];
    const leftClosedAt=a.closedProjectMonthsUpdatedAt||'',rightClosedAt=b.closedProjectMonthsUpdatedAt||'';
    const useRightClosed=rightClosedAt?rightClosedAt>=leftClosedAt:!leftClosedAt&&Boolean(b.closedProjectMonths);
    const closedProjectMonths=structuredClone((useRightClosed?b.closedProjectMonths:a.closedProjectMonths)||{});
    const everClosedProjectMonths={...(a.everClosedProjectMonths||{}),...(b.everClosedProjectMonths||{})};
    const closedProjectMonthsUpdatedAt=useRightClosed?rightClosedAt:leftClosedAt;
    const leftDailyViews=a.dailyViews||{},rightDailyViews=b.dailyViews||{};
    const leftDailyViewsAt=a.dailyViewsUpdatedAt||'',rightDailyViewsAt=b.dailyViewsUpdatedAt||'';
    const useRightDailyViews=rightDailyViewsAt?rightDailyViewsAt>=leftDailyViewsAt:!leftDailyViewsAt&&Boolean(b.dailyViews);
    const dailyViews={};
    for(const key of new Set([...Object.keys(leftDailyViews),...Object.keys(rightDailyViews)])){
      const x=leftDailyViews[key],y=rightDailyViews[key];
      if(!x){dailyViews[key]=structuredClone(y);continue;}
      if(!y){dailyViews[key]=structuredClone(x);continue;}
      const xTime=Date.parse(x.updatedAt||'')||0,yTime=Date.parse(y.updatedAt||'')||0;
      dailyViews[key]=structuredClone(xTime!==yTime?(yTime>xTime?y:x):(useRightDailyViews?y:x));
    }
    const dailyViewsUpdatedAt=useRightDailyViews?rightDailyViewsAt:leftDailyViewsAt;
    const leftMenuIconsAt=a.menuIconsUpdatedAt||'',rightMenuIconsAt=b.menuIconsUpdatedAt||'';
    const useRightMenuIcons=rightMenuIconsAt?rightMenuIconsAt>=leftMenuIconsAt:!leftMenuIconsAt&&Boolean(b.menuIcons);
    const menuIcons=structuredClone((useRightMenuIcons?b.menuIcons:a.menuIcons)||b.menuIcons||a.menuIcons||{});
    const menuIconsUpdatedAt=useRightMenuIcons?rightMenuIconsAt:leftMenuIconsAt;
    const leftMenuLayoutAt=a.menuLayout?.updatedAt||'',rightMenuLayoutAt=b.menuLayout?.updatedAt||'';
    const useRightMenuLayout=rightMenuLayoutAt?rightMenuLayoutAt>=leftMenuLayoutAt:!leftMenuLayoutAt&&Boolean(b.menuLayout);
    const menuLayout=structuredClone((useRightMenuLayout?b.menuLayout:a.menuLayout)||{order:[],hidden:[],updatedAt:''});
    if(!Array.isArray(menuLayout.order))menuLayout.order=[];
    if(!Array.isArray(menuLayout.hidden))menuLayout.hidden=[];
    const measurementsMap=new Map();
    for(const item of [...(a.measurements||[]),...(b.measurements||[])]){
      if(!item||typeof item.id!=='string')continue;
      const existing=measurementsMap.get(item.id);
      if(!existing){measurementsMap.set(item.id,structuredClone(item));continue;}
      if((item.updatedAt||'')>=(existing.updatedAt||''))measurementsMap.set(item.id,structuredClone(item));
    }
    const measurements=[...measurementsMap.values()];
    const measurementsImportedAt=(a.measurementsImportedAt||'')>=(b.measurementsImportedAt||'')?(a.measurementsImportedAt||''):(b.measurementsImportedAt||'');
    const esmalteEntriesMap=new Map();
    for(const item of [...(a.esmalteEntries||[]),...(b.esmalteEntries||[])]){
      if(!item||typeof item.id!=='string')continue;
      const existing=esmalteEntriesMap.get(item.id);
      if(!existing){esmalteEntriesMap.set(item.id,structuredClone(item));continue;}
      if((item.updatedAt||'')>=(existing.updatedAt||''))esmalteEntriesMap.set(item.id,structuredClone(item));
    }
    const esmalteEntries=[...esmalteEntriesMap.values()].map((item,index)=>normalizeEsmalte(item,index));
    return {version:CURRENT_VERSION,dailyViews,dailyViewsUpdatedAt,menuIcons,menuIconsUpdatedAt,menuLayout,leisureTypes,leisureEpisodes,routines:[...routines.values()],tasks,actions,occurrences,actionAreas,projects,areas,anchors,closedProjectMonths,everClosedProjectMonths,closedProjectMonthsUpdatedAt,history,taskHistory,dayNotes,weekNotes,monthNotes,weekRegistries,monthRegistries,recordTypes,measurements,measurementsImportedAt,esmalteEntries,globalEntries};
  }

    return { mergeState };
  }

  return { createMerge };
});
