/*
 * Ações de lazer: status, temporadas, episódios, agendamento, movimentação e tipos.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraLeisureActions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createLeisureActions(deps) {
    const {
      getState, getSelectedLeisureMonth, setSelectedLeisureMonth,
      getSelectedLeisureWeekDate, setSelectedLeisureWeekDate, setActiveLeisureId,
      getLastLeisureAutoComplete, setLastLeisureAutoComplete, $, isoToday, stamp, uid,
      fmtDate, escapeHTML, monthWeekNumber, monthWeekMatches, monthWeekLabel, actionMonth,
      saveLocal, renderPlanner, renderSettings, toast, confirm, refreshColorPalettes,
      openActionDialog, renderLeisure, renderLeisureFocus, pushActionHistory,
      LEISURE_KINDS, LEISURE_STATUSES, leisureIsContainer, leisureItemStatus,
      leisureDateOnly, leisureFinishedDate, leisureStartedDate, leisureEpisodeProgress,
      leisureNextEpisode, leisureEpisodeDateLabel, leisureEpisodesFor, leisureDisplayTitle,
      leisureReopenStatus, leisureSeriesOf, leisureStatusLabel, leisureInCalendar,
      syncLeisureSeriesCompletion, createLeisureSeason, leisureSeasonsOf,
      orderedLeisureTypes, leisureKindFromName, leisureTypeUsageCount,
    } = deps;

  function setLeisureStatus(id,status,options={}){
    const action=getState().actions.find(entry=>entry.id===id&&!entry.deleted&&entry.leisure);
    if(!action||leisureIsContainer(action)||!LEISURE_STATUSES.includes(status))return false;
    if(options.manual!==false&&getLastLeisureAutoComplete()?.itemId===action.id)setLastLeisureAutoComplete(null);
    const now=stamp();
    if(options.manual!==false)action.autoCompleted=false;
    action.status=status;
    if(status==='done'){
      const date=leisureDateOnly(options.date)||leisureFinishedDate(action)||isoToday();
      action.completed=true;action.finishedAt=date;action.completedAt=date;
    }else{
      action.completed=false;action.finishedAt='';action.completedAt='';
      if(status==='in-progress'&&!action.startedAt)action.startedAt=isoToday();
      if(status==='wishlist'&&!leisureEpisodeProgress(action).watched)action.startedAt='';
    }
    action.completionChangedAt=now;action.updatedAt=now;
    if(options.silent!==true)pushActionHistory(action,`Status: ${leisureStatusLabel(action,status)}`,'status',now);
    if(action.seasonOf)syncLeisureSeriesCompletion(action.seasonOf);
    return true;
  }
  function changeLeisureStatus(id,status,options={}){
    if(!setLeisureStatus(id,status,options))return;
    saveLocal();renderLeisure();renderPlanner();
    if($('#leisure-focus-dialog')?.open)renderLeisureFocus();
  }
  function toggleLeisureDone(id){
    const action=getState().actions.find(entry=>entry.id===id&&!entry.deleted&&entry.leisure);
    if(!action||leisureIsContainer(action))return;
    changeLeisureStatus(id,leisureItemStatus(action)==='done'?leisureReopenStatus(action):'done');
  }
  function syncLeisureSeasonFromEpisodes(item){
    if(!item||!item.seasonOf)return;
    const progress=leisureEpisodeProgress(item),now=stamp(),latest=progress.episodes[progress.episodes.length-1]?.date||isoToday();
    if(progress.watched){
      const first=progress.episodes[0]?.date||isoToday();
      if(!leisureStartedDate(item)||leisureStartedDate(item)>first)item.startedAt=first;
      if(item.status!=='done')item.status='in-progress';
    }
    const preComplete={status:item.status,completed:item.completed,finishedAt:leisureFinishedDate(item),startedAt:leisureStartedDate(item),completedAt:leisureDateOnly(item.completedAt)};
    if(progress.total&&progress.watched>=progress.total){
      if(item.status!=='done'){
        setLastLeisureAutoComplete({itemId:item.id,previous:preComplete});
        item.status='done';item.completed=true;item.autoCompleted=true;
        item.finishedAt=latest;
        item.completedAt=item.finishedAt;item.completionChangedAt=now;
        pushActionHistory(item,'Concluída automaticamente pelos episódios','completed',now);
        toast(`“${leisureDisplayTitle(item)}” concluída automaticamente.`);
      }else if(item.autoCompleted){item.finishedAt=latest;item.completedAt=latest;}
    }else if(item.status==='done'&&item.autoCompleted&&progress.total&&progress.watched<progress.total){
      item.status='in-progress';item.completed=false;item.autoCompleted=false;item.finishedAt='';item.completedAt='';item.completionChangedAt=now;
      pushActionHistory(item,'Reaberta: episódios pendentes','reopened',now);
    }
    item.updatedAt=now;
    if(item.seasonOf)syncLeisureSeriesCompletion(item.seasonOf);
  }
  function addNextLeisureSeason(seriesId){
    const series=getState().actions.find(entry=>entry.id===seriesId&&!entry.deleted&&entry.leisure);
    if(!series)return null;
    const existing=leisureSeasonsOf(series),number=existing.reduce((max,item)=>Math.max(max,Number(item.season)||0),0)+1,season=createLeisureSeason(series,number),sample=existing.find(item=>item.episodeCount)?.episodeCount;
    if(sample)season.episodeCount=sample;
    getState().actions.push(season);series.backlog=true;series.updatedAt=season.updatedAt;
    syncLeisureSeriesCompletion(series.id);
    saveLocal();renderLeisure();toast(`Temporada ${number} adicionada ao backlog.`);
    return season;
  }
  function scheduleLeisureItem(id){
    const action=getState().actions.find(entry=>entry.id===id&&!entry.deleted&&entry.leisure);
    if(!action||leisureIsContainer(action))return;
    action.backlog=false;action.schedule='month';action.scheduledMonth=getSelectedLeisureMonth();action.scheduledDate='';action.week=null;action.updatedAt=stamp();
    saveLocal();renderLeisure();renderPlanner();
    toast(`“${leisureDisplayTitle(action)}” agendado para ${fmtDate(`${getSelectedLeisureMonth()}-01`,{month:'long',year:'numeric'})}.`);
  }
  function openNewLeisureItem(backlog=false){
    openActionDialog(null,'',false,true,Boolean(backlog));
  }
  function openLeisureFocus(id){
    const action=getState().actions.find(entry=>entry.id===id&&!entry.deleted&&entry.leisure);
    if(!action)return;
    setActiveLeisureId(id);renderLeisureFocus();
    if(!$('#leisure-focus-dialog').open)$('#leisure-focus-dialog').showModal();
  }
  function openLeisureEpisodeDialog(itemId,date=isoToday(),episodeId=''){
    const item=getState().actions.find(entry=>entry.id===itemId&&!entry.deleted&&entry.leisure);
    if(!item||!item.seasonOf){toast('Os episódios são registrados dentro de uma temporada.');return;}
    const editing=episodeId?getState().leisureEpisodes.find(entry=>entry.id===episodeId&&!entry.deleted):null,series=leisureSeriesOf(item),progress=leisureEpisodeProgress(item);
    $('#leisure-episode-form').reset();
    $('#leisure-episode-id').value=editing?.id||'';$('#leisure-episode-item').value=item.id;
    $('#leisure-episode-dialog-title').textContent=editing?'Editar episódio':'Registrar episódio';
    $('#leisure-episode-title').textContent=`${series?series.title:item.title}${item.season?` · Temporada ${item.season}`:''}`;
    $('#leisure-episode-date').value=editing?.date||leisureDateOnly(date)||isoToday();
    $('#leisure-episode-number').value=editing?.episode||leisureNextEpisode(item);
    $('#leisure-episode-note').value=editing?.note||'';
    $('#leisure-episode-hint').textContent=progress.total?`${progress.watched} de ${progress.total} episódios registrados.`:'Sem total de episódios definido.';
    $('#delete-leisure-episode').classList.toggle('hidden',!editing);
    if(!$('#leisure-episode-dialog').open)$('#leisure-episode-dialog').showModal();
    $('#leisure-episode-number').focus();
  }
  function saveLeisureEpisode(event,saveNext=false){
    if(event)event.preventDefault();
    const itemId=$('#leisure-episode-item').value,id=$('#leisure-episode-id').value,date=leisureDateOnly($('#leisure-episode-date').value),rawNumber=Number($('#leisure-episode-number').value);
    const item=getState().actions.find(entry=>entry.id===itemId&&!entry.deleted&&entry.leisure);
    if(!item){toast('Temporada não encontrada.');return;}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){toast('Escolha o dia em que assistiu.');return;}
    if(!Number.isInteger(rawNumber)||rawNumber<1){toast('Informe o número do episódio.');return;}
    const number=rawNumber;
    const duplicate=leisureEpisodesFor(itemId).find(entry=>entry.id!==id&&Number(entry.episode)===number);
    if(duplicate){toast(`O episódio ${number} já foi registrado em ${leisureEpisodeDateLabel(duplicate)}.`);return;}
    const now=stamp(),existing=id?getState().leisureEpisodes.find(entry=>entry.id===id):null,entry={...existing,id:existing?.id||uid(),itemId,date,episode:number,note:$('#leisure-episode-note').value.trim(),rewatch:existing?.rewatch===true,deleted:false,createdAt:existing?.createdAt||now,updatedAt:now};
    if(existing){const index=getState().leisureEpisodes.findIndex(entry=>entry.id===id);getState().leisureEpisodes[index]=entry;}
    else getState().leisureEpisodes.push(entry);
    setLastLeisureAutoComplete(null);
    syncLeisureSeasonFromEpisodes(item);
    pushActionHistory(item,`${existing?'Episódio atualizado':'Episódio assistido'}: E${number} em ${fmtDate(date,{day:'2-digit',month:'2-digit',year:'numeric'})}`,'episode',now);
    const auto=getLastLeisureAutoComplete()?.itemId===item.id;
    saveLocal();renderLeisure();renderPlanner();
    if($('#leisure-focus-dialog')?.open)renderLeisureFocus();
    if(saveNext){
      $('#leisure-episode-id').value='';$('#leisure-episode-number').value=leisureNextEpisode(item);$('#leisure-episode-note').value='';$('#delete-leisure-episode').classList.add('hidden');$('#leisure-episode-dialog-title').textContent='Registrar episódio';
      const progress=leisureEpisodeProgress(item);$('#leisure-episode-hint').textContent=progress.total?`${progress.watched} de ${progress.total} episódios registrados.`:'Sem total de episódios definido.';
      if(!auto)toast(`Episódio ${number} registrado.`);
      $('#leisure-episode-number').focus();
    }else{
      $('#leisure-episode-dialog').close();
      if(!auto)toast(`Episódio ${number} registrado em ${fmtDate(date,{day:'2-digit',month:'2-digit',year:'numeric'})}.`);
    }
  }
  function deleteLeisureEpisode(id){
    const entry=getState().leisureEpisodes.find(item=>item.id===id&&!item.deleted),item=entry?getState().actions.find(action=>action.id===entry.itemId&&!action.deleted):null;
    if(!entry||!item)return;
    if(!confirm(`Excluir o registro do episódio ${entry.episode}?`))return;
    entry.deleted=true;entry.updatedAt=stamp();
    setLastLeisureAutoComplete(null);
    syncLeisureSeasonFromEpisodes(item);
    pushActionHistory(item,`Episódio removido: E${entry.episode}`,'episode',stamp());
    saveLocal();renderLeisure();renderPlanner();
    if($('#leisure-focus-dialog')?.open)renderLeisureFocus();
    $('#leisure-episode-dialog').close();
    toast('Registro de episódio removido.');
  }
  function undoLeisureAutoComplete(){
    const info=getLastLeisureAutoComplete(),item=info?getState().actions.find(entry=>entry.id===info.itemId&&!entry.deleted):null;
    if(!info||!item)return;
    item.status=info.previous.status||'in-progress';
    item.completed=info.previous.completed===true;
    item.finishedAt=info.previous.finishedAt||'';
    item.completedAt=info.previous.completedAt||'';
    item.startedAt=info.previous.startedAt||leisureStartedDate(item)||'';
    item.autoCompleted=false;item.completionChangedAt=stamp();item.updatedAt=stamp();
    pushActionHistory(item,'Conclusão automática desfeita','reopened',item.completionChangedAt);
    if(item.seasonOf)syncLeisureSeriesCompletion(item.seasonOf);
    setLastLeisureAutoComplete(null);
    saveLocal();renderLeisure();renderPlanner();
    if($('#leisure-focus-dialog')?.open)renderLeisureFocus();
    toast('Conclusão automática desfeita.');
  }

  function moveLeisureToMonth(id,monthKey){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey))return;
    const item=getState().actions.find(entry=>entry.id===id&&!entry.deleted&&entry.leisure&&leisureInCalendar(entry));if(!item||actionMonth(item)===monthKey)return;
    const [year,month]=monthKey.split('-').map(Number),lastDay=new Date(year,month,0).getDate();
    if(item.schedule==='date'){
      const day=Math.min(Number(item.scheduledDate?.slice(8,10))||1,lastDay);
      item.scheduledDate=`${monthKey}-${String(day).padStart(2,'0')}`;
    }else{
      item.scheduledMonth=monthKey;
      if(item.week&&Number(item.week)!==6){const weeks=Array.from({length:lastDay},(_,index)=>monthWeekNumber(`${monthKey}-${String(index+1).padStart(2,'0')}`));item.week=Math.min(Number(item.week),Math.max(...weeks));}
    }
    item.updatedAt=stamp();setSelectedLeisureMonth(monthKey);saveLocal();renderLeisure();renderPlanner();toast(`“${leisureDisplayTitle(item)}” movido para ${fmtDate(`${monthKey}-01`,{month:'long',year:'numeric'})}.`);
  }
  function moveLeisureToWeekDate(id,date){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    const item=getState().actions.find(entry=>entry.id===id&&!entry.deleted&&entry.leisure&&leisureInCalendar(entry));if(!item)return;
    if(item.schedule==='date'&&item.scheduledDate===date&&!item.scheduledMonth&&!item.week)return;
    item.schedule='date';item.scheduledDate=date;item.scheduledMonth='';item.week=null;item.updatedAt=stamp();setSelectedLeisureWeekDate(date);setSelectedLeisureMonth(date.slice(0,7));
    saveLocal();renderLeisure();renderPlanner();toast(`“${leisureDisplayTitle(item)}” movido para o dia escolhido.`);
  }
  function moveLeisureToMonthlyWeek(id,week){
    const item=getState().actions.find(entry=>entry.id===id&&!entry.deleted&&entry.leisure&&leisureInCalendar(entry)),targetWeek=Number(week);if(!item||!targetWeek)return;
    const [year,month]=getSelectedLeisureMonth().split('-').map(Number),lastDay=new Date(year,month,0).getDate();
    const targetDay=Array.from({length:lastDay},(_,index)=>index+1).find(day=>monthWeekMatches(targetWeek,`${getSelectedLeisureMonth()}-${String(day).padStart(2,'0')}`));
    if(!targetDay)return;
    const date=`${getSelectedLeisureMonth()}-${String(targetDay).padStart(2,'0')}`;
    if(item.schedule==='date'&&item.scheduledDate===date)return;
    item.schedule='date';item.scheduledDate=date;item.scheduledMonth='';item.week=null;item.updatedAt=stamp();
    saveLocal();renderLeisure();renderPlanner();toast(`“${leisureDisplayTitle(item)}” movido para ${monthWeekLabel(targetWeek).toLowerCase()}.`);
  }
  function openLeisureTypeDialog(id=null){
    getState().leisureTypes=getState().leisureTypes||[];
    const type=getState().leisureTypes.find(entry=>entry.id===id&&!entry.deleted);
    $('#leisure-type-form').reset();$('#leisure-type-id').value=type?.id||'';
    $('#leisure-type-dialog-title').textContent=type?'Editar tipo':'Novo tipo';
    $('#leisure-type-name').value=type?.name||'';$('#leisure-type-icon').value=type?.icon||'';$('#leisure-type-color').value=type?.color||'#f4e1e9';$('#leisure-type-seasons').checked=type?.usesSeasons===true;$('#leisure-type-kind').value=type?.kind||leisureKindFromName(type?.name||'',type?.id||'');
    $('#delete-leisure-type').classList.toggle('hidden',!type);refreshColorPalettes();$('#leisure-type-dialog').showModal();
  }
  function saveLeisureType(event){
    event.preventDefault();getState().leisureTypes=getState().leisureTypes||[];const name=$('#leisure-type-name').value.trim();if(!name){toast('Dê um nome ao tipo de lazer.');return;}
    const id=$('#leisure-type-id').value||uid(),existing=getState().leisureTypes.find(type=>type.id===id),order=existing&&Number.isFinite(Number(existing.order))?existing.order:getState().leisureTypes.reduce((max,type)=>Math.max(max,Number(type.order)||0),-1)+1,next={id,name,icon:$('#leisure-type-icon').value.trim(),color:$('#leisure-type-color').value,usesSeasons:$('#leisure-type-seasons').checked,kind:LEISURE_KINDS.includes($('#leisure-type-kind').value)?$('#leisure-type-kind').value:leisureKindFromName(name,id),order,updatedAt:stamp(),deleted:false};
    if(existing?.usesSeasons&&!next.usesSeasons&&getState().actions.some(action=>!action.deleted&&action.leisure&&action.leisureType===id&&action.seasonOf)){toast('Este tipo tem temporadas em uso. Exclua essas temporadas antes de desativar o uso de temporadas.');return;}
    const index=getState().leisureTypes.findIndex(type=>type.id===id);
    if(index<0)getState().leisureTypes.push(next);else getState().leisureTypes[index]=next;
    saveLocal();$('#leisure-type-dialog').close();renderSettings();renderLeisure();toast('Tipo de lazer salvo.');
  }
  function deleteLeisureType(){
    getState().leisureTypes=getState().leisureTypes||[];
    const type=getState().leisureTypes.find(entry=>entry.id===$('#leisure-type-id').value&&!entry.deleted);if(!type)return;
    const count=leisureTypeUsageCount(type.id);
    if(count){toast(`Este tipo está em ${count} ${count===1?'item':'itens'} de lazer. Troque o tipo desses itens antes de excluí-lo.`);return;}
    if(!confirm(`Excluir o tipo “${type.name}”?`))return;
    type.deleted=true;type.updatedAt=stamp();saveLocal();$('#leisure-type-dialog').close();renderSettings();renderLeisure();toast('Tipo de lazer excluído.');
  }
  function moveLeisureType(id,direction){
    const types=orderedLeisureTypes(),index=types.findIndex(type=>type.id===id),target=direction==='up'?index-1:index+1;
    if(index<0||target<0||target>=types.length)return;
    [types[index],types[target]]=[types[target],types[index]];
    const now=stamp();
    types.forEach((type,order)=>{if(type.order!==order){type.order=order;type.updatedAt=now;}});
    saveLocal();renderSettings();renderLeisure();toast('Ordem dos tipos de lazer atualizada.');
  }

    return {
      setLeisureStatus,
      changeLeisureStatus,
      toggleLeisureDone,
      syncLeisureSeasonFromEpisodes,
      addNextLeisureSeason,
      scheduleLeisureItem,
      openNewLeisureItem,
      openLeisureFocus,
      openLeisureEpisodeDialog,
      saveLeisureEpisode,
      deleteLeisureEpisode,
      undoLeisureAutoComplete,
      moveLeisureToMonth,
      moveLeisureToWeekDate,
      moveLeisureToMonthlyWeek,
      openLeisureTypeDialog,
      saveLeisureType,
      deleteLeisureType,
      moveLeisureType,
    };
  }

  return { createLeisureActions };
});
