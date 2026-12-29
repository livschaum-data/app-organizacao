/*
 * Estado inicial, normalização e migrações do Âncora.
 * Recebe seeds, constantes e utilitários por injeção.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraState = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createState(deps) {
    const {
      CURRENT_VERSION, SEED_TIMESTAMP, SEED, AREA_SEED, LEISURE_TYPE_SEED, ANCHOR_SEED,
      DAILY_VIEW_GROUPS, MONTHLY_TASK_FREQUENCIES, OCCURRENCE_TYPES,
      RECORD_FREQUENCY_LABELS, RECORD_CATEGORY_LABELS, LEISURE_KINDS, MEDIDA_FIELDS,
      uid, isoToday, stamp, getProjectSeed, getProjectImportSeed,
      ensureProjectArea, actionAreasNeedDedupe, dedupeActionAreas,
      taskIsHabit, defaultHabitTarget, leisureKindFromName, leisureStatusFallback, leisureDateOnly,
    } = deps;

  function makeProjectSeedData(){
    if(Array.isArray(getProjectImportSeed())&&getProjectImportSeed().length)return structuredClone(getProjectImportSeed());
    return getProjectSeed().map((project,projectOrder)=>({...project,code:project.id.replace('project-',''),order:projectOrder,history:{},source:'example',updatedAt:SEED_TIMESTAMP,deleted:false,tasks:project.tasks.map((task,taskOrder)=>({...task,code:`${project.id.replace('project-','')}-${taskOrder+1}`,order:taskOrder+1,type:'Tarefa',recurring:true,history:{},criteria:[],occurrences:[],projectId:project.id,updatedAt:SEED_TIMESTAMP,deleted:false,completed:task.status==='Concluída'}))}));
  }
  function makeSeed() {
    const now = SEED_TIMESTAMP;
    return {version:CURRENT_VERSION, dailyViews:Object.fromEntries(DAILY_VIEW_GROUPS.map(([key,,view,weekly,timeline,monthly])=>[key,{view,weekly,weeklyDays:weekly,weeklyGroups:weekly,timeline,weeklyTimeline:timeline,monthly,monthlyWeeks:monthly}])),dailyViewsUpdatedAt:'',menuIcons:{},menuIconsUpdatedAt:'',menuLayout:{order:[],hidden:[],updatedAt:''},leisureTypes:makeLeisureTypeSeed(), leisureEpisodes:[], routines:SEED.map(([icon,name,color,items], i) => ({id:`routine-seed-${i+1}`,name,description:'',icon,color,scheduledTime:'',weekdays:[0,1,2,3,4,5,6],startDate:'',endDate:'',items:items.map((label,j)=>({id:`routine-seed-${i+1}-item-${j+1}`,label,description:'',active:true})),updatedAt:now,deleted:false})),tasks:[],actions:[],occurrences:[],actionAreas:[],projects:makeProjectSeedData(),taskHistory:{},dayNotes:{},weekNotes:{},monthNotes:{},weekRegistries:{},monthRegistries:{},recordTypes:[],measurements:[],measurementsImportedAt:'',esmalteEntries:[],globalEntries:{text:'',updatedAt:''},areas:makeAreaSeed(),anchors:makeAnchorSeed(),closedProjectMonths:{},everClosedProjectMonths:{},closedProjectMonthsUpdatedAt:'',history:{}};
  }
  function makeAreaSeed(){return AREA_SEED.map(([id,name,color],order)=>({id:`area-${id}`,name,color,dailyView:'primary',weeklyView:true,timelineView:true,weeklyTimelineView:true,monthlyView:true,order:id==='tema-do-dia'?-1:order,updatedAt:SEED_TIMESTAMP,deleted:false}));}
  function makeLeisureTypeSeed(){return LEISURE_TYPE_SEED.map(([id,name,icon,color,usesSeasons,kind],order)=>({id,name,icon,color,usesSeasons,kind,order,updatedAt:SEED_TIMESTAMP,deleted:false}));}
  function makeAnchorSeed(){return ANCHOR_SEED.map(([area,icon,title,weekdays],index)=>({id:`anchor-seed-${index+1}`,areaId:`area-${area}`,icon,title,description:'',scheduleType:'day',weekdays,monthWeeks:[],scheduledMonths:[],startDate:'',endDate:'',updatedAt:SEED_TIMESTAMP,deleted:false}));}
  function plannerNeedsUpgrade(data){
    return !Array.isArray(data.areas)||!Array.isArray(data.anchors)||!Array.isArray(data.occurrences)||!data.globalEntries||typeof data.globalEntries!=='object'||
      !Array.isArray(data.measurements)||
      !Array.isArray(data.esmalteEntries)||
      Number(data.version)<CURRENT_VERSION||
      makeAreaSeed().some(seed=>!data.areas.some(area=>area.id===seed.id))||
      makeAnchorSeed().some(seed=>!data.anchors.some(anchor=>anchor.id===seed.id))||
      actionAreasNeedDedupe(data);
  }
  function normalizeMeasurement(item,index=0){
    const record=item&&typeof item==='object'?item:{};
    if(typeof record.id!=='string'||!record.id)record.id=`measurement-${index+1}`;
    if(typeof record.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(record.date))record.date='';
    const weight=Number(record.weightKg);
    record.weightKg=Number.isFinite(weight)&&weight>0?weight:null;
    if(!record.measures||typeof record.measures!=='object'||Array.isArray(record.measures))record.measures={};
    for(const field of MEDIDA_FIELDS){
      const value=Number(record.measures[field.key]);
      if(Number.isFinite(value)&&value>0)record.measures[field.key]=value;
      else delete record.measures[field.key];
    }
    if(typeof record.note!=='string')record.note='';
    if(typeof record.source!=='string'||!record.source)record.source='manual';
    if(!record.createdAt)record.createdAt=record.updatedAt||SEED_TIMESTAMP;
    if(!record.updatedAt)record.updatedAt=record.createdAt;
    if(typeof record.deleted!=='boolean')record.deleted=false;
    return record;
  }
  function normalizeEsmalte(item,index=0){
    const record=item&&typeof item==='object'?item:{};
    if(typeof record.id!=='string'||!record.id)record.id=`esmalte-${index+1}`;
    const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value);
    const hasStart=validDate(record.startDate);
    const start=hasStart?record.startDate:(validDate(record.date)?record.date:'');
    const end=validDate(record.endDate)?record.endDate:(hasStart?'':start);
    record.startDate=start;
    record.endDate=end&&end>=start?end:'';
    record.date=start;
    record.part=record.part==='Pés'?'Pés':'Mãos';
    if(typeof record.name!=='string')record.name='';
    const color=String(record.color||'').replace('#','').toUpperCase();
    record.color=/^[0-9A-F]{6}$/.test(color)?color:'D9D9D9';
    if(!record.createdAt)record.createdAt=record.updatedAt||SEED_TIMESTAMP;
    if(!record.updatedAt)record.updatedAt=record.createdAt;
    if(typeof record.deleted!=='boolean')record.deleted=false;
    return record;
  }
  function ensurePlannerData(data, options={}){
    const previousVersion=Number(data.version)||0;
    if(!Array.isArray(data.areas))data.areas=[];
    if(!Array.isArray(data.anchors))data.anchors=[];
    if(!Array.isArray(data.tasks))data.tasks=[];
    for(const task of data.tasks){if(MONTHLY_TASK_FREQUENCIES.includes(task.frequency)&&(!Number.isInteger(Number(task.monthWeek))||Number(task.monthWeek)<1||Number(task.monthWeek)>6))task.monthWeek=1;if(!task.createdAt)task.createdAt=task.startDate||task.updatedAt||SEED_TIMESTAMP;if(typeof task.areaId!=='string')task.areaId='';}
    if(!Array.isArray(data.actions))data.actions=[];
    if(!Array.isArray(data.occurrences))data.occurrences=[];
    for(const item of data.occurrences){if(!Array.isArray(item.completionHistory))item.completionHistory=[];if(!Array.isArray(item.dateExceptions))item.dateExceptions=[];if(!Array.isArray(item.completedDates))item.completedDates=[];if(typeof item.consultative!=='boolean')item.consultative=false;item.leadDays=Math.max(0,Math.min(365,Number(item.leadDays)||0));if(item.repeatMode==='after-completion'&&!item.recurrenceMode)item.recurrenceMode='after-completion';if(!Number.isFinite(Number(item.intervalDays))&&['after-completion','after-date'].includes(item.recurrenceMode))item.intervalDays=1;if(item.schedule==='recurrence'&&!item.scheduledDate)item.scheduledDate=item.startDate||(item.createdAt||'').slice(0,10);}
    if(!Array.isArray(data.actionAreas))data.actionAreas=[];
    data.actionAreas.forEach((area,index)=>{if(!Number.isFinite(Number(area.order)))area.order=index;if(typeof area.deleted!=='boolean')area.deleted=false;});
    if(!Array.isArray(data.leisureTypes))data.leisureTypes=[];
    if(previousVersion<12){const knownTypes=new Set(data.leisureTypes.map(type=>type.id));for(const type of makeLeisureTypeSeed())if(!knownTypes.has(type.id))data.leisureTypes.push(type);}
    data.leisureTypes.forEach((type,index)=>{
      if(typeof type.id!=='string'||!type.id)type.id=`leisure-type-${index+1}`;
      if(typeof type.name!=='string'||!type.name.trim())type.name='Tipo de lazer';
      if(typeof type.icon!=='string')type.icon='';
      if(!/^#[0-9a-f]{6}$/i.test(type.color||''))type.color='#eceae4';
      if(typeof type.usesSeasons!=='boolean')type.usesSeasons=false;
      if(!LEISURE_KINDS.includes(type.kind))type.kind=leisureKindFromName(type.name,type.id);
      if(!Number.isFinite(Number(type.order)))type.order=index;
      if(typeof type.deleted!=='boolean')type.deleted=false;
      if(!type.updatedAt)type.updatedAt=SEED_TIMESTAMP;
    });
    if(!Array.isArray(data.projects))data.projects=[];
    if(!data.projects.length)data.projects=makeProjectSeedData();
    else if(previousVersion<9&&Array.isArray(getProjectImportSeed())&&getProjectImportSeed().length){const custom=data.projects.filter(project=>!['example','spreadsheet'].includes(project.source));data.projects=[...makeProjectSeedData(),...custom];}
    const normalizedProjectIds=new Set(),normalizedTaskIds=new Set();
    for(const [projectIndex,project] of data.projects.entries()){
      if(typeof project.id!=='string'||!project.id||normalizedProjectIds.has(project.id))project.id=uid();
      normalizedProjectIds.add(project.id);
      if(typeof project.areaId!=='string')project.areaId='';if(typeof project.area!=='string')project.area='';
      ensureProjectArea(data,project);
      if(!Array.isArray(project.tasks))project.tasks=[];if(!project.history||typeof project.history!=='object')project.history={};if(!project.statusHistory||typeof project.statusHistory!=='object'||Array.isArray(project.statusHistory))project.statusHistory={};if(!project.monthNotes||typeof project.monthNotes!=='object'||Array.isArray(project.monthNotes))project.monthNotes={};if(!project.monthNotesUpdatedAt||typeof project.monthNotesUpdatedAt!=='object'||Array.isArray(project.monthNotesUpdatedAt))project.monthNotesUpdatedAt={};if(!project.code)project.code=project.id?.replace('project-','')||'';if(!Number.isFinite(Number(project.order)))project.order=projectIndex;if(!project.source)project.source='app';
      for(const [taskIndex,task] of project.tasks.entries()){
        if(typeof task.id!=='string'||!task.id||normalizedTaskIds.has(task.id))task.id=uid();
        normalizedTaskIds.add(task.id);
        task.projectId=project.id;if(!task.code)task.code=`${project.code||project.id}-${task.order||taskIndex+1}`;if(!Number.isFinite(Number(task.order)))task.order=taskIndex+1;if(!task.type)task.type='Tarefa';if(typeof task.description!=='string')task.description='';if(typeof task.recurring!=='boolean')task.recurring=Boolean(task.frequency);if(!task.history||typeof task.history!=='object')task.history={};if(!task.statusHistory||typeof task.statusHistory!=='object'||Array.isArray(task.statusHistory))task.statusHistory={};if(!Array.isArray(task.weekdays))task.weekdays=[];if(!Array.isArray(task.criteria))task.criteria=[];if(!Array.isArray(task.occurrences))task.occurrences=[];if(task.progress!==null&&task.progress!==''&&!Number.isFinite(Number(task.progress)))task.progress=null;if(task.progress===''||task.progress===undefined)task.progress=task.completed||task.status==='Concluída'?100:null;if(task.criteria.length){const criteria=task.criteria.filter(item=>!item.deleted&&!['Remodelada','Descartada'].includes(item.status)),totalWeight=criteria.reduce((sum,item)=>sum+Math.max(0,Number(item.weight)||0),0),currentProgress=task.progress===null||task.progress===undefined||task.progress===''?null:Number(task.progress);if(totalWeight&&currentProgress===null){const weighted=criteria.reduce((sum,item)=>sum+Math.max(0,Number(item.weight)||0)*Math.max(0,Math.min(100,Number(item.progress)||0)),0)/totalWeight;task.progress=Math.max(0,Math.min(100,weighted));}task.criteria=[];}if(typeof task.completed!=='boolean')task.completed=task.status==='Concluída';if(!task.updatedAt)task.updatedAt=project.updatedAt||SEED_TIMESTAMP;if(typeof task.deleted!=='boolean')task.deleted=false;if(taskIsHabit(task)){
          task.recurring=true;
          if(task.habitTracking!=='quantity')task.habitTracking='check';
          if(task.habitTracking==='quantity'){
            task.frequency='daily';
            if(typeof task.habitUnitLabel!=='string'||!task.habitUnitLabel.trim())task.habitUnitLabel='vezes';
            if(!Number.isFinite(Number(task.habitQuantityTarget))||Number(task.habitQuantityTarget)<=0)task.habitQuantityTarget=1;
            if(!['day','week','month'].includes(task.habitQuantityPeriod))task.habitQuantityPeriod='day';
            for(const item of task.occurrences||[]){if(item&&item.amount!==undefined){const amount=Number(item.amount);item.amount=Number.isFinite(amount)?Math.max(0,amount):0;}}
          }else{
            if(!task.frequency)task.frequency='daily';
            if(!Number.isFinite(Number(task.habitTarget))||Number(task.habitTarget)<1)task.habitTarget=defaultHabitTarget(task.frequency);
          }
        }
      }
    }
    if(!data.closedProjectMonths||typeof data.closedProjectMonths!=='object'||Array.isArray(data.closedProjectMonths))data.closedProjectMonths={};
    if(!data.everClosedProjectMonths||typeof data.everClosedProjectMonths!=='object'||Array.isArray(data.everClosedProjectMonths))data.everClosedProjectMonths={};
    if(typeof data.closedProjectMonthsUpdatedAt!=='string')data.closedProjectMonthsUpdatedAt='';
    if(previousVersion<14){
      const currentPeriod=isoToday().slice(0,7).replace('-','');
      let migrated=false;
      for(const project of data.projects){
        for(const period of Object.keys(project.history||{})){
          if(/^\d{6}$/.test(period)&&period<currentPeriod&&!data.closedProjectMonths[period]){data.closedProjectMonths[period]=true;migrated=true;}
        }
      }
      if(migrated)data.closedProjectMonthsUpdatedAt=stamp();
    }
    for(const [period,closed] of Object.entries(data.closedProjectMonths))if(closed)data.everClosedProjectMonths[period]=true;
    if(!data.dailyViews||typeof data.dailyViews!=='object')data.dailyViews={};
    if(typeof data.dailyViewsUpdatedAt!=='string')data.dailyViewsUpdatedAt='';
    const legacyOverdue=data.dailyViews.overdue,legacyOverdueView=typeof legacyOverdue==='string'?legacyOverdue:legacyOverdue?.view;
    if(legacyOverdueView==='primary'||legacyOverdueView==='secondary')for(const key of ['overdue-day','overdue-week','overdue-month'])if(!data.dailyViews[key])data.dailyViews[key]={...(legacyOverdue&&typeof legacyOverdue==='object'?legacyOverdue:{}),view:legacyOverdueView};
    delete data.dailyViews.overdue;
    for(const [key,,view,weekly,timeline,monthly] of DAILY_VIEW_GROUPS){if(typeof data.dailyViews[key]==='string')data.dailyViews[key]={view:data.dailyViews[key],weekly,timeline,monthly};if(!data.dailyViews[key]||typeof data.dailyViews[key]!=='object')data.dailyViews[key]={view,weekly,timeline,monthly};if(data.dailyViews[key].view!=='primary'&&data.dailyViews[key].view!=='secondary')data.dailyViews[key].view=view;if(typeof data.dailyViews[key].weekly!=='boolean')data.dailyViews[key].weekly=weekly;if(typeof data.dailyViews[key].weeklyDays!=='boolean')data.dailyViews[key].weeklyDays=data.dailyViews[key].weekly!==false;if(typeof data.dailyViews[key].weeklyGroups!=='boolean')data.dailyViews[key].weeklyGroups=data.dailyViews[key].weekly!==false;if(typeof data.dailyViews[key].timeline!=='boolean')data.dailyViews[key].timeline=timeline;if(typeof data.dailyViews[key].weeklyTimeline!=='boolean')data.dailyViews[key].weeklyTimeline=data.dailyViews[key].timeline;if(typeof data.dailyViews[key].monthly!=='boolean')data.dailyViews[key].monthly=monthly===true;if(typeof data.dailyViews[key].monthlyWeeks!=='boolean')data.dailyViews[key].monthlyWeeks=data.dailyViews[key].monthly!==false;if(previousVersion<17&&Object.keys(OCCURRENCE_TYPES).some(type=>key===`occurrence-${type}`)){data.dailyViews[key].monthly=true;data.dailyViews[key].monthlyWeeks=true;}if(previousVersion<16&&['actions','studies','leisure','tasks-monthly','habits'].includes(key)){data.dailyViews[key].monthly=true;data.dailyViews[key].monthlyWeeks=true;}}
    if(!data.menuIcons||typeof data.menuIcons!=='object'||Array.isArray(data.menuIcons))data.menuIcons={};
    if(typeof data.menuIconsUpdatedAt!=='string')data.menuIconsUpdatedAt='';
    for(const [section,value] of Object.entries(data.menuIcons)){
      const icon=typeof value==='string'?value.trim():'';
      if(icon)data.menuIcons[section]=Array.from(icon).slice(0,12).join('');else delete data.menuIcons[section];
    }
    if(!data.menuLayout||typeof data.menuLayout!=='object'||Array.isArray(data.menuLayout))data.menuLayout={};
    if(!Array.isArray(data.menuLayout.order))data.menuLayout.order=[];
    if(!Array.isArray(data.menuLayout.hidden))data.menuLayout.hidden=[];
    if(typeof data.menuLayout.updatedAt!=='string')data.menuLayout.updatedAt='';
    data.menuLayout.order=[...new Set(data.menuLayout.order.filter(section=>typeof section==='string'))];
    data.menuLayout.hidden=[...new Set(data.menuLayout.hidden.filter(section=>typeof section==='string'&&section!=='settings'))];
    for(const action of data.actions){
      if(typeof action.study!=='boolean')action.study=false;
      if(action.study&&action.areaId)action.areaId='';if(action.leisure&&action.areaId)action.areaId='';
      if(typeof action.leisure!=='boolean')action.leisure=false;
      if(typeof action.leisureType!=='string')action.leisureType='';
      if(typeof action.backlog!=='boolean')action.backlog=false;
      if(typeof action.seasonOf!=='string')action.seasonOf='';
      if(!Number.isFinite(Number(action.season)))action.season=null;
      if(typeof action.parentId!=='string')action.parentId='';
      if(!Array.isArray(action.history))action.history=[];
      if(action.history.length>30)action.history=action.history.slice(-30);
      if(!action.createdAt)action.createdAt=action.updatedAt||SEED_TIMESTAMP;
      if(action.leisure){
        action.status=leisureStatusFallback(action);
        action.startedAt=leisureDateOnly(action.startedAt);
        const finished=leisureDateOnly(action.finishedAt||action.completedAt||action.completionChangedAt);
        if(action.completed&&action.status!=='done')action.status='done';
        if(action.status==='done'){
          action.completed=true;
          action.finishedAt=finished||leisureDateOnly(action.updatedAt)||isoToday();
          action.completedAt=action.finishedAt;
        }else{
          action.completed=false;
          action.finishedAt='';
          action.completedAt='';
        }
        if(action.seasonOf){
          const count=Number(action.episodeCount);
          action.episodeCount=Number.isFinite(count)&&count>0?Math.min(500,Math.round(count)):null;
        }else action.episodeCount=null;
        if(typeof action.autoCompleted!=='boolean')action.autoCompleted=false;
      }else if(action.completed&&!action.completedAt)action.completedAt=action.completionChangedAt||action.updatedAt||'';
      else if(!action.completed)action.completedAt='';
      if(action.backlog&&!action.leisure&&!action.study){
        action.schedule='month';action.scheduledMonth='';action.scheduledDate='';action.week=null;action.dueDate='';action.scheduledTime='';action.durationMinutes=null;
      }
    }
    if(!Array.isArray(data.leisureEpisodes))data.leisureEpisodes=[];
    data.leisureEpisodes.forEach((entry,index)=>{
      if(!entry||typeof entry!=='object')return;
      if(typeof entry.id!=='string'||!entry.id)entry.id=`leisure-episode-${index+1}`;
      if(typeof entry.itemId!=='string')entry.itemId='';
      entry.date=leisureDateOnly(entry.date);
      entry.episode=Math.max(1,Math.round(Number(entry.episode)||1));
      if(typeof entry.note!=='string')entry.note='';
      if(typeof entry.rewatch!=='boolean')entry.rewatch=false;
      if(typeof entry.deleted!=='boolean')entry.deleted=false;
      if(!entry.createdAt)entry.createdAt=entry.updatedAt||SEED_TIMESTAMP;
      if(!entry.updatedAt)entry.updatedAt=entry.createdAt;
    });
    data.leisureEpisodes=data.leisureEpisodes.filter(entry=>entry.itemId&&entry.date);
    for(const action of data.actions.filter(action=>action.leisure&&action.seasonOf)){
      const dates=data.leisureEpisodes.filter(entry=>!entry.deleted&&entry.itemId===action.id).map(entry=>entry.date).filter(Boolean).sort();
      if(dates.length){if(!action.startedAt||action.startedAt>dates[0])action.startedAt=dates[0];if(action.status==='wishlist'&&!action.completed)action.status='in-progress';}
    }
    for(const series of data.actions.filter(action=>!action.deleted&&action.leisure&&!action.seasonOf&&action.season&&action.parentId)){
      const number=Number(series.season);if(!number)continue;
      const seasonId=`${series.id}-season-${number}`;
      if(!data.actions.some(action=>action.id===seasonId))data.actions.push({...structuredClone(series),id:seasonId,seasonOf:series.id,season:number,backlog:series.backlog===true,updatedAt:series.updatedAt||SEED_TIMESTAMP});
      series.season=null;series.backlog=true;
    }
    if(previousVersion<13&&options.skipLeisureCategoryMigration!==true){
      const now=new Date().toISOString(),categoryIds=new Set(data.actions.filter(action=>!action.deleted&&action.leisure&&!action.parentId&&!action.seasonOf).map(action=>action.id));
      if(categoryIds.size){
        for(const action of data.actions){
          if(categoryIds.has(action.id)){action.deleted=true;action.updatedAt=now;continue;}
          if(action.parentId&&categoryIds.has(action.parentId)){action.parentId='';action.updatedAt=now;}
        }
      }
    }
    if(!Array.isArray(data.recordTypes))data.recordTypes=[];
    for(const type of data.recordTypes){
      if(typeof type.name!=='string')type.name='';
      if(typeof type.icon!=='string')type.icon='';
      if(!RECORD_FREQUENCY_LABELS[type.frequency])type.frequency='weekly';
      const previousCategory=type.category;
      if(type.category==='entries')type.category='capture';
      else if(type.category==='Entrada | Captura')type.category='capture';
      else if(type.category==='Entrada | Processamento')type.category='processing';
      if(!RECORD_CATEGORY_LABELS[type.category])type.category='record';
      if(previousCategory!==type.category&&typeof type.categoryUpdatedAt!=='string')type.categoryUpdatedAt=type.updatedAt||type.createdAt||SEED_TIMESTAMP;
      if(typeof type.categoryUpdatedAt!=='string')type.categoryUpdatedAt='';
      if(!['task','routine'].includes(type.kind))type.kind='task';
      if(typeof type.targetId!=='string')type.targetId='';
      if(typeof type.stepId!=='string')type.stepId='';
      if(typeof type.deleted!=='boolean')type.deleted=false;
      if(!type.updatedAt)type.updatedAt=SEED_TIMESTAMP;
    }
    if(!data.taskHistory||typeof data.taskHistory!=='object')data.taskHistory={};
    if(!data.dayNotes||typeof data.dayNotes!=='object')data.dayNotes={};
    if(!data.weekNotes||typeof data.weekNotes!=='object')data.weekNotes={};
    if(!data.monthNotes||typeof data.monthNotes!=='object')data.monthNotes={};
    if(!data.weekRegistries||typeof data.weekRegistries!=='object')data.weekRegistries={};
    if(!data.monthRegistries||typeof data.monthRegistries!=='object')data.monthRegistries={};
    if(!data.globalEntries||typeof data.globalEntries!=='object')data.globalEntries={text:'',updatedAt:''};
    if(typeof data.globalEntries.text!=='string')data.globalEntries.text='';
    if(typeof data.globalEntries.updatedAt!=='string')data.globalEntries.updatedAt='';
    const activeActionIds=new Set(data.actions.filter(action=>!action.deleted).map(action=>action.id));
    for(const action of data.actions)if(action.parentId===action.id||action.parentId&&!activeActionIds.has(action.parentId))action.parentId='';
    for(const action of data.actions)if(action.seasonOf&&(action.seasonOf===action.id||!activeActionIds.has(action.seasonOf)))action.seasonOf='';
    if(!Array.isArray(data.measurements))data.measurements=[];
    data.measurements=data.measurements.map((item,index)=>normalizeMeasurement(item,index)).filter(item=>item.date);
    const measurementIds=new Set();
    data.measurements=data.measurements.filter(item=>{
      if(measurementIds.has(item.id))return false;
      measurementIds.add(item.id);
      return true;
    });
    if(typeof data.measurementsImportedAt!=='string')data.measurementsImportedAt='';
    if(!Array.isArray(data.esmalteEntries))data.esmalteEntries=[];
    data.esmalteEntries=data.esmalteEntries.map((item,index)=>normalizeEsmalte(item,index)).filter(item=>item.startDate&&item.name);
    const esmalteIds=new Set();
    data.esmalteEntries=data.esmalteEntries.filter(item=>{
      if(esmalteIds.has(item.id))return false;
      esmalteIds.add(item.id);
      return true;
    });
    data.version=CURRENT_VERSION;
    const areaIds=new Set(data.areas.map(area=>area.id)),anchorIds=new Set(data.anchors.map(anchor=>anchor.id));
    for(const area of makeAreaSeed())if(!areaIds.has(area.id))data.areas.push(area);
    for(const area of data.areas){if(typeof area.weeklyView!=='boolean')area.weeklyView=true;if(typeof area.timelineView!=='boolean')area.timelineView=area.weeklyView;if(typeof area.weeklyTimelineView!=='boolean')area.weeklyTimelineView=area.timelineView;if(typeof area.monthlyView!=='boolean')area.monthlyView=true;}
    for(const anchor of makeAnchorSeed())if(!anchorIds.has(anchor.id))data.anchors.push(anchor);
    for(const anchor of data.anchors){if(!['none','day','week','month'].includes(anchor.scheduleType))anchor.scheduleType=anchor.scheduledMonths?.length?'month':anchor.monthWeeks?.length?'week':anchor.weekdays?.length?'day':'none';if(!Array.isArray(anchor.weekdays))anchor.weekdays=[];if(!Array.isArray(anchor.monthWeeks))anchor.monthWeeks=[];if(!Array.isArray(anchor.scheduledMonths))anchor.scheduledMonths=[];}
    upgradePostponementLinks(data);
    normalizePartialStepCompletion(data);
    dedupeActionAreas(data);
    return data;
  }
  function upgradePostponementLinks(data){
    const add=(task,entry)=>{if(!task)return;if(!Array.isArray(task.postponements))task.postponements=[];if(!task.postponements.some(item=>item.from===entry.from&&item.to===entry.to))task.postponements.push(entry);};
    for(const [originDate,day] of Object.entries(data.taskHistory||{}))for(const [id,task] of Object.entries(day.tasks||{})){
      if(!task.postponedTo)continue;
      const targetDay=data.taskHistory[task.postponedTo],targetTask=targetDay?.tasks?.[id];if(!targetTask)continue;
      const entry={from:originDate,to:task.postponedTo,at:task.reviewChangedAt||task.doneChangedAt||''};
      add(task,entry);add(targetTask,entry);
      if(!targetTask.originalDate){targetTask.originalDate=originDate;targetTask.manualOccurrence=true;}
    }
  }
  function normalizePartialStepCompletion(data){
    for(const day of Object.values(data.taskHistory||{})){
      if(!day||day.finalized)continue;
      for(const task of Object.values(day.tasks||{})){
        if(!task||task.kind==='block'||task.reviewStatus||task.done||task.doneTouched!==true)continue;
        const items=Array.isArray(task.items)?task.items:[];
        if(items.length&&items.some(item=>item.done===true||item.touched===true))task.doneTouched=false;
      }
    }
  }
  function normalizeSeedItemIds(data) {
    for(let i=0;i<SEED.length;i++) {
      const routine=data.routines?.find(r=>r.id===`routine-seed-${i+1}`);if(!routine)continue;
      const idsByLabel=new Map(SEED[i][3].map((label,j)=>[label,`routine-seed-${i+1}-item-${j+1}`]));
      const remap=new Map(),used=new Set();
      for(const item of routine.items||[]) {
        const stableId=idsByLabel.get(item.label);
        if(!stableId||used.has(stableId))continue;
        used.add(stableId);remap.set(item.id,stableId);item.id=stableId;
      }
      for(const day of Object.values(data.history||{}))for(const item of day.routines?.[routine.id]?.items||[])if(remap.has(item.id))item.id=remap.get(item.id);
    }
    return data;
  }

    return {
      makeProjectSeedData,
      makeSeed,
      makeAreaSeed,
      makeLeisureTypeSeed,
      makeAnchorSeed,
      plannerNeedsUpgrade,
      normalizeMeasurement,
      normalizeEsmalte,
      ensurePlannerData,
      upgradePostponementLinks,
      normalizeSeedItemIds,
    };
  }

  return { createState };
});
