/*
 * Diálogo de cadastro de ações, estudos e lazer.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraActionsEditor = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createActionsEditor(deps) {
    const {
      getState, getSelectedDate, getSelectedActionMonth, setSelectedActionMonth,
      getSelectedLeisureMonth, setSelectedLeisureMonth, getLastLeisureAutoComplete,
      setLastLeisureAutoComplete, $, escapeHTML, fmtDate, isoToday, stamp, uid,
      monthWeekNumber, orderedActionAreas, actionChildren, actionScheduleDetail,
      pushActionHistory, saveLocal, renderActions, renderStudies, renderLeisure,
      renderPlanner, toast, refreshColorPalettes, orderedLeisureTypes, leisureTypeRecord,
      leisureTypeName, leisureSeriesOf, leisureSeasonsOf, leisureHasSeasons,
      leisureTypeUsesSeasons, leisureItemStatus, leisureStartedDate, leisureFinishedDate,
      leisureStatusOptions, leisureTypeKind, leisureEpisodeProgress, leisureStatusLabel,
      leisureScheduleSummary, leisureIsContainer, leisureDateOnly, ensureLeisureSeasons,
      syncLeisureSeriesCompletion, syncLeisureSeasonFromEpisodes, LEISURE_STATUSES,
    } = deps;

  function updateLeisureFields(){
    const form=$('#action-form'),leisureActive=$('#action-leisure').value==='true',isSeason=form.dataset.editingSeason==='true',typeId=$('#action-leisure-type').value,usesSeasons=leisureTypeUsesSeasons(typeId);
    $('#action-schedule-fields').classList.remove('hidden');
    $('#action-backlog-hint').classList.add('hidden');
    $('#action-regular-backlog-hint').classList.add('hidden');
    $('#action-series-container-hint').classList.add('hidden');
    $('#action-time-fields').classList.remove('hidden');
    $('#action-due-field').classList.remove('hidden');
    $('#action-completed-field').classList.toggle('hidden',leisureActive);
    $('#action-regular-backlog-field').classList.toggle('hidden',leisureActive||$('#action-study').value==='true');
    $('#leisure-extra-fields').classList.toggle('hidden',!leisureActive);
    if(!leisureActive){updateActionSchedule();return;}
    const current=getState().actions.find(entry=>entry.id===$('#action-id').value&&!entry.deleted),existingSeasons=current?leisureSeasonsOf(current):[];
    const seriesContainer=leisureActive&&!isSeason&&(existingSeasons.length>0||(usesSeasons&&(Number($('#action-series-seasons').value)||0)>0));
    const statusSelect=$('#action-leisure-status'),currentStatus=statusSelect.value||'wishlist';
    statusSelect.innerHTML=leisureStatusOptions(leisureTypeKind(typeId)).map(([value,label])=>`<option value="${value}">${escapeHTML(label)}</option>`).join('');
    statusSelect.value=LEISURE_STATUSES.includes(currentStatus)?currentStatus:'wishlist';
    $('#action-leisure-status-row').classList.toggle('hidden',seriesContainer);
    $('#action-leisure-dates-row').classList.toggle('hidden',seriesContainer);
    $('#action-episode-count-field').classList.toggle('hidden',!isSeason);
    $('#action-series-episode-count-field').classList.toggle('hidden',!seriesContainer);
    $('#action-leisure-status-hint').classList.toggle('hidden',!seriesContainer);
    $('#action-leisure-status-hint').textContent=seriesContainer?'O status e as datas da série são calculados pelas temporadas.':'';
    $('#action-leisure-type-field').classList.toggle('hidden',isSeason);
    $('#action-series-seasons-field').classList.toggle('hidden',isSeason||!usesSeasons);
    $('#action-season-field').classList.toggle('hidden',!isSeason);
    $('#action-backlog-field').classList.toggle('hidden',seriesContainer);
    $('#action-series-seasons-hint').classList.toggle('hidden',isSeason||!usesSeasons);
    $('#action-series-container-hint').classList.toggle('hidden',!seriesContainer);
    $('#action-series-seasons-hint').textContent=existingSeasons.length?`${existingSeasons.length} ${existingSeasons.length===1?'temporada criada':'temporadas criadas'}. Aumente o número para criar as que faltam; diminuir não exclui nenhuma.`:'Ao salvar, as temporadas serão criadas no backlog para agendar separadamente.';
    const backlog=!seriesContainer&&$('#action-leisure-backlog').checked;
    $('#action-schedule-fields').classList.toggle('hidden',backlog||seriesContainer);
    $('#action-time-fields').classList.toggle('hidden',seriesContainer);
    $('#action-due-field').classList.toggle('hidden',seriesContainer);
    $('#action-backlog-hint').classList.toggle('hidden',!backlog||seriesContainer);
    if(!backlog&&!seriesContainer)updateActionSchedule();
  }

  function updateActionSchedule(){
    const studyActive=$('#action-study').value==='true',leisureActive=$('#action-leisure').value==='true',backlog=!studyActive&&!leisureActive&&$('#action-regular-backlog').checked,date=$('#action-schedule').value==='date';
    $('#action-regular-backlog-hint').classList.toggle('hidden',!backlog);
    $('#action-schedule-fields').classList.toggle('hidden',backlog);
    $('#action-time-fields').classList.toggle('hidden',backlog);
    $('#action-due-field').classList.toggle('hidden',backlog);
    if(backlog)return;
    $('#action-month-field').classList.toggle('hidden',date);
    $('#action-date-field').classList.toggle('hidden',!date);
    $('#action-date-week').textContent=date&&$('#action-scheduled-date').value?`Semana ${monthWeekNumber($('#action-scheduled-date').value)} · calculada a partir da data`:'';
  }
  function openActionDialog(id=null,parentId='',studyMode=false,leisureMode=false,backlogMode=false){
    const action=getState().actions.find(entry=>entry.id===id&&!entry.deleted),suggestedParent=!action&&parentId?getState().actions.find(entry=>entry.id===parentId&&!entry.deleted):null;
    const editingSeason=Boolean(action?.seasonOf);
    $('#action-form').reset();$('#action-id').value=action?.id||'';$('#action-form').dataset.editingSeason=editingSeason?'true':'false';
    $('#action-study').value=String(action?.study||studyMode||suggestedParent?.study||false);
    $('#action-leisure').value=String(action?.leisure||leisureMode||suggestedParent?.leisure||false);
    const typeSelect=$('#action-leisure-type'),types=orderedLeisureTypes();
    typeSelect.innerHTML='<option value="">Sem tipo</option>'+types.map(type=>`<option value="${escapeHTML(type.id)}">${type.icon?`${escapeHTML(type.icon)} `:''}${escapeHTML(type.name)}</option>`).join('');
    if(action?.leisureType&&leisureTypeRecord(action.leisureType)&&!types.some(type=>type.id===action.leisureType))typeSelect.insertAdjacentHTML('beforeend',`<option value="${escapeHTML(action.leisureType)}">${escapeHTML(leisureTypeName(action.leisureType))} (indisponível)</option>`);
    typeSelect.value=action?.leisureType||(editingSeason?leisureSeriesOf(action)?.leisureType:'')||'';
    $('#action-season').value=action?.season||'';
    $('#action-series-seasons').value=action?leisureSeasonsOf(action).length:1;
    $('#action-leisure-backlog').checked=action?action.backlog===true:Boolean(backlogMode);
    $('#action-regular-backlog').checked=action?(action.backlog===true&&!action.study&&!action.leisure):Boolean(!studyMode&&!leisureMode&&(backlogMode||suggestedParent?.backlog));
    const studyActive=$('#action-study').value==='true',leisureActive=$('#action-leisure').value==='true',isChild=Boolean(action?.parentId||suggestedParent?.id),isSeries=leisureActive&&!editingSeason&&(leisureHasSeasons(action)||leisureTypeUsesSeasons(typeSelect.value));
    $('#action-dialog-title').textContent=action?(action.study?(action.parentId?'Editar tópico':'Editar matéria'):action.leisure?(editingSeason?'Editar temporada':leisureHasSeasons(action)?'Editar série':'Editar item'):'Editar ação'):(studyMode||suggestedParent?.study?(suggestedParent?'Novo tópico':'Nova matéria'):leisureMode||suggestedParent?.leisure?'Novo item':suggestedParent?'Nova subação':'Nova ação');
    $('#action-title').value=action?.title||'';$('#action-description').value=action?.description||'';
    $('#action-icon').value=action?.icon||'';$('#action-color').value=action?.color||suggestedParent?.color||'#bbdcd8';
    const hideArea=studyActive||leisureActive,actionAreas=orderedActionAreas();
    const contextNoun=studyActive?(isChild?'tópico':'matéria'):leisureActive?(editingSeason?'temporada':leisureHasSeasons(action)?'série':'item'):(isChild?'subação':'ação');
    const childSingular=studyActive?'tópico':leisureActive?'item':'subação',childPlural=studyActive?'tópicos':leisureActive?'itens':'subações';
    $('#action-title-label').textContent=studyActive?(isChild?'Nome do tópico':'Nome da matéria'):leisureActive?(editingSeason?'Nome da temporada':leisureHasSeasons(action)?'Nome da série':'Nome do item'):(isChild?'Nome da subação':'Nome da ação');
    $('#action-title').placeholder=studyActive?(isChild?'Ex.: Frações':'Ex.: Matemática'):leisureActive?(editingSeason?'Ex.: Temporada 1':leisureHasSeasons(action)?'Ex.: Dark':'Ex.: Interestelar'):(isChild?'Ex.: Reservar hotel':'Ex.: Preparar viagem');
    $('#action-completed-label').textContent=`${contextNoun.charAt(0).toUpperCase()+contextNoun.slice(1)} concluíd${['tópico','item','série'].includes(contextNoun)&&contextNoun!=='série'?'o':'a'}`;
    $('#delete-action').textContent=editingSeason?'Excluir temporada':`Excluir ${contextNoun}`;$('#action-save').textContent=editingSeason?'Salvar temporada':`Salvar ${contextNoun}`;
    $('#action-area-field').classList.toggle('hidden',hideArea);
    $('#action-area').innerHTML='<option value="">Sem área</option>'+actionAreas.map(area=>`<option value="${escapeHTML(area.id)}">${escapeHTML(area.name)}</option>`).join('');
    if(action?.areaId&&!actionAreas.some(area=>area.id===action.areaId))$('#action-area').insertAdjacentHTML('beforeend',`<option value="${escapeHTML(action.areaId)}">Área indisponível</option>`);
    $('#action-area').value=hideArea?'':(action?.areaId||suggestedParent?.areaId||'');
    const allChildren=action?actionChildren(action):[],children=leisureActive&&!editingSeason?allChildren.filter(item=>!item.seasonOf):allChildren,parentFilter=studyActive?(entry=>entry.study===true):leisureActive?(entry=>entry.leisure===true):(entry=>!entry.study&&!entry.leisure),parentOptions=getState().actions.filter(entry=>!entry.deleted&&!entry.parentId&&entry.id!==action?.id&&parentFilter(entry)).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    const currentParent=action?.parentId?getState().actions.find(entry=>entry.id===action.parentId&&!entry.deleted):null;
    if(currentParent&&!parentOptions.some(entry=>entry.id===currentParent.id))parentOptions.unshift(currentParent);
    const parentPlaceholder=studyActive?'Sem matéria':leisureActive?'Sem vínculo':'Ação principal';
    $('#action-parent').innerHTML=`<option value="">${parentPlaceholder}</option>`+parentOptions.map(entry=>`<option value="${escapeHTML(entry.id)}">${escapeHTML(entry.title)}</option>`).join('');
    $('#action-parent').value=action?.parentId||suggestedParent?.id||'';$('#action-parent').disabled=children.length>0||editingSeason;
    $('#action-parent-field').classList.toggle('hidden',editingSeason||((studyActive||leisureActive)&&!isChild));
    $('#action-parent-label').innerHTML=studyActive?'Matéria':leisureActive?'Categoria':'Ação mãe <span class="optional">(opcional)</span>';
    $('#action-parent-hint').textContent=studyActive?'O tópico mantém planejamento, vencimento e conclusão próprios.':leisureActive?'O item mantém planejamento, vencimento e conclusão próprios.':'A subação mantém planejamento, vencimento e conclusão próprios.';
    $('#action-schedule').value=action?.schedule||suggestedParent?.schedule||'month';
    $('#action-scheduled-month').value=action?.scheduledMonth||suggestedParent?.scheduledMonth||suggestedParent?.scheduledDate?.slice(0,7)||(leisureActive?getSelectedLeisureMonth():getSelectedActionMonth());
    $('#action-scheduled-date').value=action?.scheduledDate||suggestedParent?.scheduledDate||getSelectedDate();
    $('#action-time').value=action?.scheduledTime||suggestedParent?.scheduledTime||'';
    $('#action-duration').value=action?.durationMinutes??suggestedParent?.durationMinutes??'';
    $('#action-due').value=action?.dueDate||'';
    $('#action-week').value=action?.week||suggestedParent?.week||'';
    $('#action-completed').checked=action?.completed===true;
    const leisureStatusKind=leisureTypeKind(typeSelect.value);
    $('#action-leisure-status').innerHTML=leisureStatusOptions(leisureStatusKind).map(([value,label])=>`<option value="${value}">${escapeHTML(label)}</option>`).join('');
    $('#action-leisure-status').value=action?.leisure?leisureItemStatus(action):'wishlist';
    $('#action-started-at').value=leisureStartedDate(action);$('#action-finished-at').value=leisureFinishedDate(action);$('#action-episode-count').value=action?.episodeCount||'';
    const knownSeasonCounts=action&&leisureActive&&!editingSeason?leisureSeasonsOf(action).map(season=>Number(season.episodeCount)||0).filter(Boolean):[];
    $('#action-series-episode-count').value=knownSeasonCounts.length&&new Set(knownSeasonCounts).size===1?knownSeasonCounts[0]:'';
    $('#action-created-at').textContent=action?`${['tópico','item'].includes(contextNoun)?'Criado':'Criada'} em ${fmtDate((action.createdAt||action.updatedAt).slice(0,10),{day:'numeric',month:'long',year:'numeric'})}`:'';
    $('#action-created-at').classList.toggle('hidden',!action);
    $('#action-notes').value=action?.notes||'';
    $('#action-notes').placeholder=studyActive?(isChild?'Anotações sobre este tópico':'Anotações sobre esta matéria'):leisureActive?(editingSeason?'Anotações sobre esta temporada':leisureHasSeasons(action)?'Anotações sobre esta série':'Anotações sobre este item'):(isChild?'Anotações sobre esta subação':'Anotações sobre esta ação');
    $('#delete-action').classList.toggle('hidden',!action);
    const seriesSeasons=action&&leisureActive&&!editingSeason?leisureSeasonsOf(action):[],showSeasons=leisureActive&&!editingSeason&&isSeries,showSubactions=Boolean(action)&&!editingSeason&&(leisureActive?showSeasons:!action.parentId);
    $('#action-subactions-section').classList.toggle('hidden',!showSubactions);
    $('#action-subactions-eyebrow').textContent=studyActive?'TÓPICOS':showSeasons?'TEMPORADAS':leisureActive?'ITENS':'SUBAÇÕES';
    $('#add-subaction').textContent=studyActive?'＋ Novo tópico':showSeasons?'＋ Adicionar temporada':leisureActive?'＋ Novo item':'＋ Nova subação';
    $('#add-subaction').dataset.addSeason=showSeasons?action.id:'';
    if(showSeasons){
      $('#action-subactions-count').textContent=seriesSeasons.length?`${seriesSeasons.length} ${seriesSeasons.length===1?'temporada':'temporadas'}`:'Nenhuma temporada';
      $('#action-subactions-list').innerHTML=seriesSeasons.length?seriesSeasons.map(season=>{const progress=leisureEpisodeProgress(season);return `<button type="button" class="action-dialog-child${leisureItemStatus(season)==='done'?' is-complete':''}" data-edit-subaction="${escapeHTML(season.id)}"><span>${leisureItemStatus(season)==='done'?'✓':'○'}</span><strong>Temporada ${escapeHTML(season.season)}</strong><small>${escapeHTML([leisureStatusLabel(season,leisureItemStatus(season)),progress.total?`${progress.watched}/${progress.total} episódios`:progress.watched?`${progress.watched} episódios`:'',leisureScheduleSummary(season)].filter(Boolean).join(' · '))}</small></button>`;}).join(''):'<p class="planner-empty">Adicione temporadas para agendar cada uma separadamente.</p>';
    }else{
      $('#action-subactions-count').textContent=children.length?`${children.length} ${children.length===1?childSingular:childPlural}`:(studyActive?'Nenhum tópico':leisureActive?'Nenhum item':'Nenhuma subação');
      $('#action-subactions-list').innerHTML=children.length?children.map(child=>`<button type="button" class="action-dialog-child${child.completed?' is-complete':''}" data-edit-subaction="${escapeHTML(child.id)}"><span>${child.completed?'✓':'○'}</span><strong>${escapeHTML(child.title)}</strong><small>${escapeHTML(actionScheduleDetail(child)||'Sem período')}</small></button>`).join(''):`<p class="planner-empty">${studyActive?'Crie tópicos para organizar a matéria.':leisureActive?'Crie temporadas para organizar a série.':'Crie ações menores, cada uma com seu próprio planejamento.'}</p>`;
    }
    updateActionSchedule();updateLeisureFields();refreshColorPalettes();if(!$('#action-dialog').open)$('#action-dialog').showModal();
  }
  function saveAction(event){
    event.preventDefault();
    const title=$('#action-title').value.trim(),schedule=$('#action-schedule').value,scheduledMonth=$('#action-scheduled-month').value,scheduledDate=$('#action-scheduled-date').value;
    const studyFlag=$('#action-study').value==='true',leisureFlag=$('#action-leisure').value==='true',hasParent=Boolean($('#action-parent').value),editingSeason=$('#action-form').dataset.editingSeason==='true',backlogFlag=leisureFlag?$('#action-leisure-backlog').checked:(!studyFlag&&$('#action-regular-backlog').checked);
    const contextNoun=studyFlag?(hasParent?'tópico':'matéria'):leisureFlag?(editingSeason?'temporada':'item'):(hasParent?'subação':'ação'),contextArticle=['tópico','item'].includes(contextNoun)?'ao':'à';
    if(!title){toast(`Dê um nome ${contextArticle} ${contextNoun}.`);return;}
    const existingId=$('#action-id').value,existing=getState().actions.find(action=>action.id===existingId),leisureTypeValue=$('#action-leisure-type').value,existingSeasonCount=existing?leisureSeasonsOf(existing).length:0,seriesContainerFlag=leisureFlag&&!editingSeason&&(existingSeasonCount>0||(leisureTypeUsesSeasons(leisureTypeValue)&&(Number($('#action-series-seasons').value)||0)>0)),containerLike=seriesContainerFlag;
    if(existing&&getLastLeisureAutoComplete()?.itemId===existing.id)setLastLeisureAutoComplete(null);
    if(!backlogFlag&&!seriesContainerFlag&&(schedule==='date'?!scheduledDate:!scheduledMonth)){toast('Escolha a data ou o mês, ou deixe o item no backlog.');return;}
    const id=existingId||uid(),now=stamp(),completed=$('#action-completed').checked,parentId=leisureFlag?'':($('#action-parent').disabled?existing?.parentId||'':$('#action-parent').value);
    const parent=parentId?getState().actions.find(action=>action.id===parentId&&!action.deleted&&!action.parentId):null;if(parentId&&!parent){toast('Escolha um vínculo válido.');return;}
    const study=$('#action-study').value==='true'||existing?.study===true;
    const leisure=$('#action-leisure').value==='true'||existing?.leisure===true;
    const leisureType=leisure?leisureTypeValue:'',existingSeasons=existing?leisureSeasonsOf(existing):[];
    if(existingSeasons.length&&!leisureTypeUsesSeasons(leisureType)){toast('Este item possui temporadas. Exclua as temporadas antes de trocar para um tipo sem temporadas.');return;}
    const season=editingSeason?Number($('#action-season').value)||null:null;
    if(editingSeason&&(!Number.isInteger(season)||season<1)){toast('Informe um número de temporada válido.');return;}
    if(editingSeason){const series=leisureSeriesOf(existing),duplicate=series?leisureSeasonsOf(series).find(item=>item.id!==existing.id&&Number(item.season)===season):null;if(duplicate){toast(`A Temporada ${season} já existe nesta série.`);return;}}
    const previousTitle=existing?.title||'',previousIcon=existing?.icon||'',previousColor=existing?.color||'';
    const finishedInput=leisureDateOnly($('#action-finished-at').value),requestedStatus=leisure&&!containerLike?$('#action-leisure-status').value:'';
    let leisureStatus=leisure?(LEISURE_STATUSES.includes(requestedStatus)?requestedStatus:(existing?.status||'wishlist')):(existing?.status||'');
    if(leisure&&!containerLike&&finishedInput&&leisureStatus!=='done')leisureStatus='done';
    const leisureFinishedAt=leisure&&!containerLike&&leisureStatus==='done'?(finishedInput||leisureFinishedDate(existing)||isoToday()):'';
    const leisureStartedAt=leisure&&!containerLike?leisureDateOnly($('#action-started-at').value):'';
    const episodeCountValue=leisure&&editingSeason?(Number($('#action-episode-count').value)||null):null;
    const seriesEpisodeCountValue=leisure&&containerLike?(Number($('#action-series-episode-count').value)||null):null;
    if(leisureStartedAt&&leisureFinishedAt&&leisureFinishedAt<leisureStartedAt){toast('A conclusão não pode ser anterior ao início.');return;}
    const completedFinal=leisure?(containerLike?false:leisureStatus==='done'):$('#action-completed').checked;
    const completionChangedAtFinal=leisure
      ?(existing&&existing.completed===completedFinal&&existing.status===leisureStatus&&leisureFinishedDate(existing)===leisureFinishedAt?existing.completionChangedAt||'':now)
      :(existing?.completed===completedFinal?existing?.completionChangedAt||'':now);
    const next={id,parentId:parent?.id||'',study,leisure,leisureType:leisure?leisureType:'',backlog:seriesContainerFlag||backlogFlag,seasonOf:existing?.seasonOf||'',season,title,description:$('#action-description').value.trim(),notes:$('#action-notes').value.trim(),icon:$('#action-icon').value.trim(),color:$('#action-color').value,areaId:(study||leisure)?'':$('#action-area').value,scheduledTime:(containerLike||backlogFlag)?'':$('#action-time').value,durationMinutes:(containerLike||backlogFlag)?null:($('#action-duration').value?Number($('#action-duration').value):null),schedule:(containerLike||backlogFlag)?'month':schedule,scheduledMonth:(containerLike||backlogFlag)?'':(schedule==='month'?scheduledMonth:''),scheduledDate:(containerLike||backlogFlag)?'':(schedule==='date'?scheduledDate:''),week:(containerLike||backlogFlag)?null:(schedule==='month'?Number($('#action-week').value)||null:null),dueDate:(containerLike||backlogFlag)?'':$('#action-due').value,createdAt:existing?.createdAt||isoToday(),completed:completedFinal,completedAt:completedFinal?(leisure?(leisureFinishedAt||isoToday()):(existing?.completed?existing.completedAt||existing.completionChangedAt||isoToday():isoToday())):'',completionChangedAt:completionChangedAtFinal,...(leisure?{status:containerLike?(existing?.status||leisureItemStatus(existing)):leisureStatus,startedAt:containerLike?(existing?.startedAt||''):leisureStartedAt,finishedAt:containerLike?(existing?.finishedAt||''):leisureFinishedAt,episodeCount:episodeCountValue,autoCompleted:existing?.autoCompleted===true&&leisureStatus==='done'}:{}),history:Array.isArray(existing?.history)?existing.history.slice():[],updatedAt:now,deleted:false};
    const index=getState().actions.findIndex(action=>action.id===id);
    if(index<0)getState().actions.push(next);else getState().actions[index]=next;
    const saved=getState().actions.find(action=>action.id===id)||next;
    if(!existing){
      pushActionHistory(saved,saved.backlog?'Ação criada em Algum dia':saved.study?'Tópico criado':saved.leisure?'Item criado':'Ação criada','created',now);
    }else{
      if(!(saved.leisure&&leisureIsContainer(saved))&&existing.completed!==saved.completed)pushActionHistory(saved,saved.leisure?`Status: ${leisureStatusLabel(saved,leisureItemStatus(saved))}`:saved.completed?'Concluída':'Reaberta',saved.completed?'completed':'reopened',now);
      else if(saved.leisure&&!leisureIsContainer(saved)&&existing.status!==saved.status)pushActionHistory(saved,`Status: ${leisureStatusLabel(saved,leisureItemStatus(saved))}`,'status',now);
      if(!existing.backlog&&saved.backlog)pushActionHistory(saved,'Movida para Algum dia','backlog',now);
      else if(existing.backlog&&!saved.backlog)pushActionHistory(saved,`Agendada para ${actionScheduleDetail(saved)||'o calendário'}`,'scheduled',now);
      else if(!saved.backlog&&(existing.schedule!==saved.schedule||existing.scheduledMonth!==saved.scheduledMonth||existing.scheduledDate!==saved.scheduledDate||Number(existing.week||0)!==Number(saved.week||0)))pushActionHistory(saved,`Agendamento atualizado: ${actionScheduleDetail(saved)||'sem período'}`,'schedule',now);
      else pushActionHistory(saved,'Dados atualizados','updated',now);
    }
    if(saved.leisure&&!saved.seasonOf){
      for(const seasonItem of leisureSeasonsOf(saved)){
        if(!previousTitle||seasonItem.title===previousTitle)seasonItem.title=saved.title;
        if(!previousIcon||seasonItem.icon===previousIcon)seasonItem.icon=saved.icon;
        if(!previousColor||seasonItem.color===previousColor)seasonItem.color=saved.color;
        seasonItem.parentId=saved.parentId;seasonItem.leisureType=saved.leisureType;seasonItem.updatedAt=now;
      }
      if(leisureTypeUsesSeasons(saved.leisureType)){
        const requested=Math.max(0,Math.min(30,Number($('#action-series-seasons').value)||0));
        ensureLeisureSeasons(saved,requested,now);
      }
      if(seriesEpisodeCountValue){
        for(const seasonItem of leisureSeasonsOf(saved)){if(!seasonItem.episodeCount){seasonItem.episodeCount=seriesEpisodeCountValue;seasonItem.updatedAt=now;}}
      }
      if(leisureHasSeasons(saved))syncLeisureSeriesCompletion(saved.id);
    }
    if(saved.seasonOf){syncLeisureSeasonFromEpisodes(saved);syncLeisureSeriesCompletion(saved.seasonOf);}
    const monthKey=(containerLike||backlogFlag)?'':(schedule==='date'?scheduledDate:scheduledMonth).slice(0,7);
    if(/^\d{4}-\d{2}$/.test(monthKey)){setSelectedActionMonth(monthKey);if(leisure)setSelectedLeisureMonth(monthKey);}
    saveLocal();$('#action-dialog').close();renderActions();renderStudies();renderLeisure();renderPlanner();
    toast(saved.study?(saved.parentId?'Tópico salvo.':'Matéria salva.'):saved.leisure?(saved.seasonOf?'Temporada salva.':leisureHasSeasons(saved)?'Série salva.':saved.backlog?'Item salvo no backlog.':'Item salvo.'):(saved.parentId?'Subação salva.':'Ação salva.'));
  }
  function deleteAction(){
    const action=getState().actions.find(entry=>entry.id===$('#action-id').value&&!entry.deleted);if(!action)return;
    const study=action.study===true,leisure=action.leisure===true,season=Boolean(action.seasonOf),child=Boolean(action.parentId),seasons=leisure&&!season?leisureSeasonsOf(action):[],noun=study?(child?'tópico':'matéria'):leisure?(season?'temporada':leisureHasSeasons(action)?'série':'item'):(child?'subação':'ação'),childNoun=study?'tópico':season?'temporada':leisure?'item':'subação',childPlural=study?'tópicos':season?'temporadas':leisure?'itens':'subações';
    const children=actionChildren(action),seasonNote=seasons.length?` As ${seasons.length} ${seasons.length===1?'temporada também será excluída':'temporadas também serão excluídas'}.`:'',kept=children.length?` ${children.length} ${children.length===1?childNoun:childPlural} ${children.length===1?'permanecerá':'permanecerão'} na lista.`:'';
    if(!confirm(`Excluir ${noun} “${action.title}”?${seasonNote}${kept}`))return;
    const now=stamp();action.deleted=true;action.updatedAt=now;
    for(const seasonItem of seasons){seasonItem.deleted=true;seasonItem.updatedAt=now;}
    const deletedIds=new Set([action.id,...seasons.map(item=>item.id)]);
    for(const episode of getState().leisureEpisodes||[]){if(!episode.deleted&&deletedIds.has(episode.itemId)){episode.deleted=true;episode.updatedAt=now;}}
    for(const childItem of children){childItem.parentId='';childItem.updatedAt=now;}
    const seriesId=action.seasonOf;
    if(seriesId){const series=getState().actions.find(entry=>entry.id===seriesId&&!entry.deleted);if(series&&!leisureSeasonsOf(series).length){series.completed=false;series.completedAt='';series.status='wishlist';series.finishedAt='';series.startedAt='';series.backlog=true;series.updatedAt=now;}syncLeisureSeriesCompletion(seriesId);}
    saveLocal();$('#action-dialog').close();renderActions();renderStudies();renderLeisure();renderPlanner();
    const label=noun.charAt(0).toUpperCase()+noun.slice(1),suffix=['tópico','item'].includes(noun)?'o':'a';
    toast(seasons.length?`${label} excluíd${suffix}; ${seasons.length} ${seasons.length===1?'temporada também foi excluída':'temporadas também foram excluídas'}.`:children.length?`${label} excluíd${suffix}; ${children.length} ${children.length===1?childNoun:childPlural} ${children.length===1?'permaneceu':'permaneceram'} na lista.`:`${label} excluíd${suffix}.`);
  }

    return {
      updateLeisureFields,
      updateActionSchedule,
      openActionDialog,
      saveAction,
      deleteAction,
    };
  }

  return { createActionsEditor };
});
