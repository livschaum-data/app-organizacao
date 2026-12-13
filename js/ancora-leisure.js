/*
 * Domínio de lazer: tipos, status, episódios, temporadas, conclusão e agendamento.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraLeisure = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createLeisure(deps) {
    const {
      getState, isoToday, stamp, uid, fmtDate, actionIsScheduled, actionScheduleLabel,
      monthWeekLabel, LEISURE_KINDS, LEISURE_KIND_BY_ID, LEISURE_STATUSES,
      LEISURE_STATUS_LABELS, LEISURE_STATUS_FILTER_LABELS,
    } = deps;

  function leisureActions(){return getState().actions.filter(action=>!action.deleted&&action.leisure);}
  function orderedLeisureTypes(){return (getState().leisureTypes||[]).filter(type=>!type.deleted).sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0)||a.name.localeCompare(b.name,'pt-BR'));}
  function leisureTypeRecord(id){return (getState().leisureTypes||[]).find(type=>type.id===id)||null;}
  function leisureTypeName(id){const type=leisureTypeRecord(id);return type?type.name:(id?String(id):'');}
  function leisureTypeLabel(type){return leisureTypeName(type);}
  function leisureTypeUsesSeasons(id){return Boolean(leisureTypeRecord(id)?.usesSeasons);}
  function leisureKindFromName(name,id=''){
    const text=`${name||''} ${id||''}`.toLocaleLowerCase('pt-BR');
    if(/s[ée]rie|filme|assist|v[íi]deo|cinema|anime|novela|document[áa]rio/.test(text))return 'watch';
    if(/livro|ler|leitura|quadrinho|mang[áa]|ebook/.test(text))return 'read';
    if(/jogo|jogar|game/.test(text))return 'play';
    if(/podcast|m[úu]sica|ouvir|[áa]udio|disco|[áa]lbum/.test(text))return 'listen';
    if(/pintura|artesanato|costur|bordad|desenho|criar|craft/.test(text))return 'craft';
    if(/viagem|passeio|experi[êe]ncia|trilha/.test(text))return 'experience';
    return 'other';
  }
  function leisureTypeKind(typeId){
    const type=leisureTypeRecord(typeId);
    if(type?.kind&&LEISURE_KINDS.includes(type.kind))return type.kind;
    if(LEISURE_KIND_BY_ID[typeId])return LEISURE_KIND_BY_ID[typeId];
    return leisureKindFromName(type?.name||typeId,typeId);
  }
  function leisureStatusFallback(action){
    if(action&&LEISURE_STATUSES.includes(action.status))return action.status;
    return action?.completed?'done':'wishlist';
  }
  function leisureDateOnly(value){const match=/^(\d{4}-\d{2}-\d{2})/.exec(String(value||''));return match?match[1]:'';}
  function leisureKindStatusLabels(kind){return LEISURE_STATUS_LABELS[kind]||LEISURE_STATUS_LABELS.other;}
  function leisureStatusLabel(actionOrType,status){
    const kind=typeof actionOrType==='string'?leisureTypeKind(actionOrType):leisureTypeKind(actionOrType?.leisureType);
    return leisureKindStatusLabels(kind)[status]||LEISURE_STATUS_FILTER_LABELS[status]||status;
  }
  function leisureStatusOptions(kind){const labels=leisureKindStatusLabels(kind);return LEISURE_STATUSES.map(status=>[status,labels[status]]);}
  function leisureStatusClass(status){return `is-${LEISURE_STATUSES.includes(status)?status:'wishlist'}`;}
  function leisureFinishedDate(action){return leisureDateOnly(action?.finishedAt||action?.completedAt);}
  function leisureStartedDate(action){return leisureDateOnly(action?.startedAt);}
  function leisureDateLabel(action){
    const finished=leisureFinishedDate(action);if(finished)return `concluído em ${fmtDate(finished,{day:'2-digit',month:'2-digit',year:'numeric'})}`;
    const started=leisureStartedDate(action);if(started)return `desde ${fmtDate(started,{day:'2-digit',month:'2-digit',year:'numeric'})}`;
    return '';
  }
  function leisureEpisodesFor(itemId){return (getState().leisureEpisodes||[]).filter(entry=>!entry.deleted&&entry.itemId===itemId).sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(Number(a.episode)||0)-(Number(b.episode)||0));}
  function leisureEpisodeProgress(item){
    const episodes=leisureEpisodesFor(item?.id),watched=new Set(episodes.map(entry=>Number(entry.episode)||0).filter(Boolean)).size,total=Number(item?.episodeCount)||0;
    return {watched,total,percent:total?Math.min(100,Math.round(watched/total*100)):0,episodes};
  }
  function leisureNextEpisode(item){
    const {episodes}=leisureEpisodeProgress(item),used=new Set(episodes.map(entry=>Number(entry.episode)||0).filter(Boolean));
    let number=1;while(used.has(number))number++;
    return number;
  }
  function leisureEpisodeLabel(entry){return `E${Number(entry?.episode)||1}`;}
  function leisureEpisodeDateLabel(entry){return entry?.date?fmtDate(entry.date,{day:'2-digit',month:'2-digit',year:'numeric'}):'';}
  function leisureSeriesStatus(series){
    const seasons=leisureSeasonsOf(series);
    if(!seasons.length)return LEISURE_STATUSES.includes(series?.status)?series.status:'wishlist';
    if(seasons.every(season=>leisureItemStatus(season)==='done'))return 'done';
    if(seasons.some(season=>leisureItemStatus(season)==='in-progress'))return 'in-progress';
    if(seasons.some(season=>leisureItemStatus(season)==='paused'))return 'paused';
    if(seasons.some(season=>leisureItemStatus(season)==='done'))return 'in-progress';
    if(seasons.every(season=>leisureItemStatus(season)==='dropped'))return 'dropped';
    return 'wishlist';
  }
  function leisureItemStatus(action){
    if(!action)return 'wishlist';
    if(leisureIsContainer(action))return leisureSeriesStatus(action);
    return LEISURE_STATUSES.includes(action.status)?action.status:(action.completed?'done':'wishlist');
  }
  function leisureSeasonsOf(series){return getState().actions.filter(action=>!action.deleted&&action.leisure&&action.seasonOf===series?.id).sort((a,b)=>(Number(a.season)||0)-(Number(b.season)||0));}
  function leisureSeriesOf(action){return action?.seasonOf?getState().actions.find(entry=>entry.id===action.seasonOf&&!entry.deleted)||null:null;}
  function leisureIsSeason(action){return Boolean(action?.seasonOf);}
  function leisureHasSeasons(action){return Boolean(action)&&!action.seasonOf&&leisureSeasonsOf(action).length>0;}
  function leisureIsContainer(action){return leisureHasSeasons(action);}
  function leisureInCalendar(action){return Boolean(action)&&!action.backlog&&!leisureIsContainer(action);}
  function leisureIsScheduled(action,date){return leisureInCalendar(action)&&actionIsScheduled(action,date);}
  function leisureSeasonLabel(action){return leisureIsSeason(action)&&action.season?`Temporada ${action.season}`:'';}
  function leisureScheduleSummary(action){
    if(action.backlog)return 'Backlog';
    if(action.schedule==='date')return actionScheduleLabel(action)||'Sem data';
    if(action.scheduledMonth)return `${action.week?monthWeekLabel(action.week):'Mês inteiro'} · ${fmtDate(`${action.scheduledMonth}-01`,{month:'short',year:'numeric'})}`;
    return 'Sem período';
  }
  function leisureDisplayTitle(action){const season=leisureSeasonLabel(action);return season?`${action.title} · ${season}`:action.title;}
  function createLeisureSeason(series,number,now=stamp()){
    const date=isoToday();
    return {id:uid(),parentId:'',study:false,leisure:true,leisureType:series.leisureType||'',backlog:true,seasonOf:series.id,season:number,title:series.title,description:'',notes:'',icon:series.icon||'',color:series.color||'#d58ca6',areaId:'',scheduledTime:'',durationMinutes:null,schedule:'month',scheduledMonth:'',scheduledDate:'',week:null,dueDate:'',createdAt:date,status:'wishlist',startedAt:'',finishedAt:'',episodeCount:null,autoCompleted:false,completed:false,completedAt:'',completionChangedAt:'',updatedAt:now,deleted:false};
  }
  function ensureLeisureSeasons(series,count,now=stamp()){
    const target=Math.max(0,Math.min(30,Number(count)||0)),used=new Set(leisureSeasonsOf(series).map(item=>Number(item.season)||0)),created=[];
    for(let number=1;number<=target;number++){if(used.has(number))continue;const season=createLeisureSeason(series,number,now);getState().actions.push(season);created.push(season);}
    if(created.length){series.backlog=true;series.updatedAt=now;}
    return created;
  }
  function syncLeisureSeriesCompletion(seriesId){
    const series=getState().actions.find(entry=>entry.id===seriesId&&!entry.deleted);if(!series)return;
    const seasons=leisureSeasonsOf(series);if(!seasons.length)return;
    const status=leisureSeriesStatus(series),complete=status==='done',now=stamp();
    const finishedDates=seasons.map(leisureFinishedDate).filter(Boolean).sort(),startedDates=seasons.map(leisureStartedDate).filter(Boolean).sort();
    series.status=status;
    series.completed=complete;
    series.finishedAt=complete?(finishedDates[finishedDates.length-1]||leisureDateOnly(series.finishedAt)||isoToday()):'';
    series.completedAt=series.finishedAt;
    series.startedAt=startedDates[0]||leisureDateOnly(series.startedAt)||'';
    series.completionChangedAt=now;series.updatedAt=now;
  }
  function leisureReopenStatus(action){
    if(leisureEpisodeProgress(action).watched)return 'in-progress';
    return leisureStartedDate(action)?'in-progress':'wishlist';
  }
  function leisureTypeUsageCount(id){return getState().actions.filter(action=>!action.deleted&&action.leisure&&action.leisureType===id).length;}
  function leisureBacklogItems(items=leisureActions()){return items.filter(item=>item.backlog&&!leisureIsContainer(item));}
  function leisureTypeGroups(items){
    const groups=new Map();
    for(const item of items){const key=item.leisureType||'';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}
    const typeOrder=new Map(orderedLeisureTypes().map((type,index)=>[type.id,index]));
    return [...groups.entries()].sort(([a],[b])=>{
      if(!a)return 1;if(!b)return -1;
      return (typeOrder.get(a)??999)-(typeOrder.get(b)??999)||a.localeCompare(b);
    });
  }
  function leisureListMatches(item,filters){
    const search=String(filters.search||'').trim().toLocaleLowerCase('pt-BR');
    if(filters.status&&leisureItemStatus(item)!==filters.status)return false;
    if(filters.type&&(item.leisureType||'')!==filters.type)return false;
    if(!search)return true;
    return [item.title,item.description,item.notes,leisureTypeName(item.leisureType),leisureSeasonLabel(item)].some(value=>String(value||'').toLocaleLowerCase('pt-BR').includes(search));
  }
  function leisureListSortValue(item,key){
    const progress=leisureEpisodeProgress(item),container=leisureIsContainer(item),seasons=container?leisureSeasonsOf(item):[];
    const episodes=container?(seasons.length?seasons.filter(season=>leisureItemStatus(season)==='done').length/seasons.length:0):(progress.total?progress.watched/progress.total:progress.watched);
    const started=container?(seasons.map(leisureStartedDate).filter(Boolean).sort()[0]||''):leisureStartedDate(item),finished=container?(seasons.map(leisureFinishedDate).filter(Boolean).sort().pop()||''):leisureFinishedDate(item);
    return ({title:item.title,type:leisureTypeName(item.leisureType),status:leisureStatusLabel(item,leisureItemStatus(item)),schedule:leisureScheduleSummary(item),started:started||'9999-12-31',finished:finished||'9999-12-31',episodes}[key]??'');
  }

    return {
      leisureActions,
      orderedLeisureTypes,
      leisureTypeRecord,
      leisureTypeName,
      leisureTypeLabel,
      leisureTypeUsesSeasons,
      leisureKindFromName,
      leisureTypeKind,
      leisureStatusFallback,
      leisureDateOnly,
      leisureKindStatusLabels,
      leisureStatusLabel,
      leisureStatusOptions,
      leisureStatusClass,
      leisureFinishedDate,
      leisureStartedDate,
      leisureDateLabel,
      leisureEpisodesFor,
      leisureEpisodeProgress,
      leisureNextEpisode,
      leisureEpisodeLabel,
      leisureEpisodeDateLabel,
      leisureSeriesStatus,
      leisureItemStatus,
      leisureSeasonsOf,
      leisureSeriesOf,
      leisureIsSeason,
      leisureHasSeasons,
      leisureIsContainer,
      leisureInCalendar,
      leisureIsScheduled,
      leisureSeasonLabel,
      leisureScheduleSummary,
      leisureDisplayTitle,
      createLeisureSeason,
      ensureLeisureSeasons,
      syncLeisureSeriesCompletion,
      leisureReopenStatus,
      leisureTypeUsageCount,
      leisureBacklogItems,
      leisureTypeGroups,
      leisureListMatches,
      leisureListSortValue,
    };
  }

  return { createLeisure };
});
