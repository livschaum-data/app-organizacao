/*
 * Processos: tipos, acompanhamento, tópicos, vínculos e recordações.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraRegistries = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createRegistries(deps) {
    const {
      getState, getSelectedRegistriesView, getSelectedRecordTypeCategory,
      setSelectedRecordTypeCategory, getSelectedRecordTypeView, getRecordTypeSort,
      getSelectedRecordLinkedView, getRecordLinkedSort, getRecordDirectorySearch,
      getRecordTypeSearch, getRecordLinkedSearch, $, $$, isoToday, safeDate, stamp, uid,
      fmtDate, escapeHTML, weekDates, monthWeekNumber, weekRegistryLabel,
      taskIsConsultation, taskOccurrenceStatus, taskIsScheduled, dayIsScheduled,
      RECORD_FREQUENCY_LABELS, RECORD_CATEGORY_LABELS, RECORD_CATEGORY_COLORS,
      toast, confirm, saveLocal,
    } = deps;

  function recordTypeTargetOptions(kind){
    if(kind==='routine')return '<option value="">Selecione o passo…</option>'+getState().routines.filter(routine=>!routine.deleted).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(routine=>{
      const steps=(routine.items||[]).filter(item=>item.active!==false);
      if(!steps.length)return '';
      return `<optgroup label="${escapeHTML(`${routine.icon?`${routine.icon} `:''}${routine.name}`)}">${steps.map(item=>`<option value="${escapeHTML(routine.id)}::${escapeHTML(item.id)}">${escapeHTML(item.label)}</option>`).join('')}</optgroup>`;
    }).join('');
    return '<option value="">Selecione…</option>'+getState().tasks.filter(task=>!task.deleted).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(task=>`<option value="${escapeHTML(task.id)}">${escapeHTML(task.icon||'✓')} ${escapeHTML(task.name)}${taskIsConsultation(task)?' · Consulta':''}</option>`).join('');
  }
  function updateRecordTypeTargets(preserve=''){
    const select=$('#record-type-target'),current=preserve||select.value;
    select.innerHTML=recordTypeTargetOptions($('#record-type-kind').value);
    if([...select.options].some(option=>option.value===current))select.value=current;
  }
  function updateRecordTypeKindUI(){
    $('#record-type-target-label').textContent=$('#record-type-kind').value==='routine'?'Passo da rotina':'Tarefa vinculada';
    updateRecordTypeTargets();
  }
  function openRecordTypeDialog(id=''){
    const type=getState().recordTypes.find(item=>item.id===id&&!item.deleted);
    $('#record-type-form').reset();
    $('#record-type-id').value=type?.id||'';
    $('#record-type-dialog-title').textContent=type?'Editar tipo de processo':'Novo tipo de processo';
    $('#record-type-name').value=type?.name||'';
    $('#record-type-icon').value=type?.icon||'';
    $('#record-type-category').value=type?.category||'record';
    $('#record-type-frequency').value=type?.frequency||'weekly';
    $('#record-type-kind').value=type?.kind||'task';
    $('#record-type-target-label').textContent=$('#record-type-kind').value==='routine'?'Passo da rotina':'Tarefa vinculada';
    const targetValue=type?(type.kind==='routine'?(type.targetId&&type.stepId?`${type.targetId}::${type.stepId}`:''):type.targetId):'';
    updateRecordTypeTargets(targetValue);
    $('#delete-record-type').classList.toggle('hidden',!type);
    $('#record-type-dialog').showModal();
  }
  function saveRecordType(event){
    event.preventDefault();
    const id=$('#record-type-id').value||uid(),name=$('#record-type-name').value.trim(),icon=$('#record-type-icon').value.trim(),category=$('#record-type-category').value,frequency=$('#record-type-frequency').value,kind=$('#record-type-kind').value,targetValue=$('#record-type-target').value;
    if(!name){toast('Dê um nome ao tipo de processo.');return;}
    if(!RECORD_CATEGORY_LABELS[category]){toast('Escolha uma categoria.');return;}
    let targetId=targetValue,stepId='';
    if(kind==='routine'){
      const [routineId,itemId]=targetValue.split('::');targetId=routineId||'';stepId=itemId||'';
      const routine=getState().routines.find(item=>item.id===targetId&&!item.deleted);
      if(!routine||!routine.items?.some(item=>item.id===stepId)){toast('Escolha um passo válido da rotina.');return;}
    }else if(!targetValue){toast('Escolha uma tarefa.');return;}
    const existing=getState().recordTypes.find(item=>item.id===id),now=stamp(),categoryChanged=existing?.category!==category;
    const next={id,name,icon,category,frequency,kind,targetId,stepId,createdAt:existing?.createdAt||now,categoryUpdatedAt:categoryChanged?now:(existing?.categoryUpdatedAt||''),updatedAt:now,deleted:false};
    if(existing)getState().recordTypes=getState().recordTypes.map(item=>item.id===id?next:item);else getState().recordTypes.push(next);
    setSelectedRecordTypeCategory('');
    saveLocal();$('#record-type-dialog').close();renderRegistries();toast(`Tipo de processo salvo: ${RECORD_CATEGORY_LABELS[category]||category}.`);
  }
  function deleteRecordType(){
    const id=$('#record-type-id').value,type=getState().recordTypes.find(item=>item.id===id&&!item.deleted);if(!type)return;
    if(!confirm(`Excluir “${type.name}”?`))return;
    type.deleted=true;type.updatedAt=stamp();saveLocal();$('#record-type-dialog').close();renderRegistries();toast('Tipo de processo excluído.');
  }
  function recordTypeOccurrences(type,limit=8){
    const target=type.kind==='task'?getState().tasks.find(task=>task.id===type.targetId&&!task.deleted):getState().routines.find(routine=>routine.id===type.targetId&&!routine.deleted);
    if(!target)return {target:null,step:null,occurrences:[]};
    const step=type.kind==='routine'?((target.items||[]).find(item=>item.id===type.stepId)||null):null;
    if(type.kind==='routine'&&!step)return {target,step:null,occurrences:[]};
    const consultation=type.kind==='task'&&taskIsConsultation(target);
    const today=isoToday(),floor=safeDate(today);floor.setFullYear(floor.getFullYear()-5);
    const startKey=String(target.startDate||target.createdAt||'').slice(0,10),start=startKey?safeDate(startKey):floor,earliest=start>floor?start:floor;
    const occurrences=[],cursor=safeDate(today);
    for(let guard=0;cursor>=earliest&&occurrences.length<limit&&guard<3700;guard++){
      const key=`${cursor.getFullYear()}-${String(cursor.getMonth()+1).padStart(2,'0')}-${String(cursor.getDate()).padStart(2,'0')}`;
      if(type.kind==='task'){
        const day=getState().taskHistory[key],snapshot=day?.tasks?.[target.id],excluded=day?.excludedTasks?.[target.id];
        if(!excluded&&(taskIsScheduled(target,key)||snapshot)){
          const record=snapshot?{...snapshot,taskId:target.id}:{...target,taskId:target.id},status=consultation?'completed':taskOccurrenceStatus(record);
          occurrences.push({date:key,status,done:consultation||status==='completed',total:0,doneCount:0});
        }
      }else{
        const day=getState().history[key],excluded=day?.excludedRoutines?.[target.id];
        if(!excluded&&dayIsScheduled(target,key)){
          const snapshot=day?.routines?.[target.id],item=snapshot?.items?.find(entry=>entry.id===step.id),done=Boolean(item?.done);
          occurrences.push({date:key,status:done?'completed':(key===today?'open':(day?.finalized?'not-realized':'open')),done,total:0,doneCount:0});
        }
      }
      cursor.setDate(cursor.getDate()-1);
    }
    if(consultation&&!occurrences.length)occurrences.push({date:today,status:'completed',done:true,total:0,doneCount:0});
    return {target,step,occurrences};
  }
  function recordTypeCardStatus(occurrences){
    if(!occurrences.length)return {key:'empty',label:'Sem ocorrências'};
    const effective=occurrences.find(item=>!['postponed','canceled'].includes(item.status));
    if(!effective)return {key:'empty',label:'Sem pendências'};
    if(effective.done)return {key:'ok',label:'Em dia'};
    if(effective.date===isoToday())return {key:'pending',label:'Pendente hoje'};
    return {key:'late',label:'Atrasado'};
  }
  function recordOccurrenceLabel(item){
    return item.done?'Realizado':item.status==='postponed'?'Adiada':item.status==='canceled'?'Cancelada':item.status==='not-realized'?'Não realizado':item.date===isoToday()?'Pendente':'Atrasado';
  }
  function recordTypeInfo(type){
    const {target,step,occurrences}=recordTypeOccurrences(type);
    const linked=type.kind==='task'?Boolean(target):Boolean(target&&step);
    const status=recordTypeCardStatus(occurrences);
    const doneCount=occurrences.filter(item=>item.done).length,rate=occurrences.length?Math.round(doneCount/occurrences.length*100):0;
    const frequency=RECORD_FREQUENCY_LABELS[type.frequency]||'Semanal',category=RECORD_CATEGORY_LABELS[type.category]||'Registro';
    const linkLabel=type.kind==='task'?`Tarefa: ${target?.name||'item não encontrado'}`:`Rotina: ${target?.name||'item não encontrado'}${target&&!step?' · passo não encontrado':step?` · ${step.label}`:''}`;
    return {type,target,step,occurrences,linked,status,doneCount,rate,frequency,category,linkLabel,meta:`${category} · ${linkLabel}`,icon:type.icon||target?.icon||'✍',color:target?.color||'#8fb2aa'};
  }
  function recordTypeCardsHtml(infos){
    return infos.map(info=>{
      const {type,target,occurrences,linked,status,doneCount,rate,frequency,category,linkLabel,icon,color}=info;
      const rows=occurrences.map(item=>{
        const classes=item.done?'is-done':item.date===isoToday()?'is-pending':'is-open';
        const progress=item.total?`<span class="record-occurrence-progress">${item.doneCount}/${item.total}</span>`:'';
        const attributes=linked?type.kind==='task'?`data-record-task="${escapeHTML(target.id)}" data-record-date="${item.date}"`:`data-record-routine="${escapeHTML(target.id)}" data-record-date="${item.date}"`:'disabled';
        return `<li><button type="button" class="record-occurrence ${classes}" ${attributes}><span class="record-occurrence-date">${escapeHTML(fmtDate(item.date,{weekday:'short',day:'2-digit',month:'2-digit'}))}</span><span class="record-occurrence-label">${recordOccurrenceLabel(item)}</span>${progress}</button></li>`;
      }).join('');
      const statusKey=linked?status.key:'empty',statusLabel=linked?status.label:'Sem vínculo';
      return `<article class="record-type-card${linked?'':' is-missing'}" style="--record-color:${escapeHTML(color)}"><header><span class="record-type-icon" aria-hidden="true">${escapeHTML(icon)}</span><div class="record-type-title"><strong>${escapeHTML(type.name)}</strong></div><span class="record-type-status is-${statusKey}">${escapeHTML(statusLabel)}</span></header><div class="record-directory-meta">${recordCategoryTagHtml(type.category,category)}<span class="record-directory-frequency">${escapeHTML(frequency)}</span></div><small class="record-directory-link">${escapeHTML(linkLabel)}</small><div class="record-type-summary"><span>${doneCount} de ${occurrences.length} realizadas</span><span>${rate}%</span></div><ul class="record-type-occurrences">${rows||'<li class="record-occurrence-empty">Nenhuma ocorrência registrada.</li>'}</ul><div class="record-type-actions"><button type="button" class="small-edit" data-edit-record-type="${escapeHTML(type.id)}">Editar</button></div></article>`;
    }).join('');
  }
  function recordTypeSortValue(info,key){
    if(key==='name')return info.type.name;
    if(key==='category')return info.category;
    if(key==='frequency')return Object.keys(RECORD_FREQUENCY_LABELS).indexOf(info.type.frequency);
    if(key==='link')return info.linkLabel;
    if(key==='status')return ({ok:0,pending:1,late:2,empty:3}[info.linked?info.status.key:'empty']);
    if(key==='done')return info.doneCount*1000+info.rate;
    if(key==='last')return info.occurrences[0]?.date||'';
    return '';
  }
  function sortRecordTypeInfos(infos,key,dir){
    const multiplier=dir==='desc'?-1:1;
    return [...infos].sort((a,b)=>{
      const left=recordTypeSortValue(a,key),right=recordTypeSortValue(b,key);
      const result=typeof left==='number'&&typeof right==='number'?left-right:String(left).localeCompare(String(right),'pt-BR');
      return result*multiplier||a.type.name.localeCompare(b.type.name,'pt-BR');
    });
  }
  function recordTypeTableHtml(infos){
    const columns=[['name','Registro'],['category','Categoria'],['frequency','Frequência'],['link','Vínculo'],['status','Status'],['done','Realizadas'],['last','Última']];
    const sorted=sortRecordTypeInfos(infos,getRecordTypeSort().key,getRecordTypeSort().dir);
    const headers=columns.map(([key,label])=>{
      const active=getRecordTypeSort().key===key,mark=active?(getRecordTypeSort().dir==='asc'?'↑':'↓'):'↕';
      return `<th scope="col" aria-sort="${active?(getRecordTypeSort().dir==='asc'?'ascending':'descending'):'none'}"><button type="button" class="record-sort-button${active?' is-sorted':''}" data-sort-record="${key}">${label}<span class="record-sort-mark" aria-hidden="true">${mark}</span></button></th>`;
    }).join('');
    return `<div class="record-type-table-scroll"><table class="record-type-table"><thead><tr>${headers}<th scope="col" aria-label="Ações"></th></tr></thead><tbody>${sorted.map(info=>{
      const {type,occurrences,linked,status,doneCount,rate,frequency,category,linkLabel,icon,color}=info;
      const statusKey=linked?status.key:'empty',statusLabel=linked?status.label:'Sem vínculo',latest=occurrences[0];
      return `<tr class="record-type-table-row${linked?'':' is-missing'}"><td><span class="record-type-table-name"><span class="record-type-icon" style="--record-color:${escapeHTML(color)}" aria-hidden="true">${escapeHTML(icon)}</span><strong>${escapeHTML(type.name)}</strong></span></td><td>${escapeHTML(category)}</td><td>${escapeHTML(frequency)}</td><td>${escapeHTML(linkLabel)}</td><td><span class="record-type-status is-${statusKey}">${escapeHTML(statusLabel)}</span></td><td>${occurrences.length?`${doneCount}/${occurrences.length} · ${rate}%`:'—'}</td><td>${latest?`${escapeHTML(fmtDate(latest.date,{day:'2-digit',month:'2-digit'}))} · ${escapeHTML(recordOccurrenceLabel(latest))}`:'—'}</td><td><button type="button" class="small-edit" data-edit-record-type="${escapeHTML(type.id)}">Editar</button></td></tr>`;
    }).join('')}</tbody></table></div>`;
  }
  function renderRecordTypes(){
    const all=getState().recordTypes.filter(item=>!item.deleted),table=getSelectedRecordTypeView()==='table',search=normalizeRecordSearch(getRecordTypeSearch().trim());
    $$('.record-type-view-button').forEach(button=>{const active=button.dataset.recordTypeView===getSelectedRecordTypeView();button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));});
    $('#record-type-list').classList.toggle('hidden',table);
    $('#record-type-table').classList.toggle('hidden',!table);
    const emptyAll='<div class="empty-state"><span>✍</span><h3>Nenhum tipo de processo ainda</h3><p>Crie um tipo e vincule a uma tarefa ou passo de rotina para acompanhar as ocorrências.</p></div>';
    if(!all.length){
      $('#record-type-filters').innerHTML='';
      if(table){$('#record-type-list').innerHTML='';$('#record-type-table').innerHTML=emptyAll;}
      else{$('#record-type-table').innerHTML='';$('#record-type-list').innerHTML=emptyAll;}
      return;
    }
    const visible=search?all.filter(type=>recordTypeMatchesSearch(type,search)):all;
    const counts={};for(const type of visible)counts[type.category]=(counts[type.category]||0)+1;
    $('#record-type-filters').innerHTML=[['','Todas',visible.length],...Object.entries(RECORD_CATEGORY_LABELS).map(([key,label])=>[key,label,counts[key]||0])].map(([value,label,count])=>`<button type="button" class="record-type-filter${getSelectedRecordTypeCategory()===value?' is-active':''}" data-record-category="${value}" aria-pressed="${getSelectedRecordTypeCategory()===value}">${label}<small>${count}</small></button>`).join('');
    if(!visible.length){
      const emptySearch='<div class="empty-state"><span>✍</span><h3>Nenhum tipo encontrado</h3><p>Revise a busca ou limpe o campo para ver todos os tipos.</p></div>';
      if(table){$('#record-type-list').innerHTML='';$('#record-type-table').innerHTML=emptySearch;}
      else{$('#record-type-table').innerHTML='';$('#record-type-list').innerHTML=emptySearch;}
      return;
    }
    const types=visible.filter(type=>!getSelectedRecordTypeCategory()||type.category===getSelectedRecordTypeCategory()).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
    const infos=types.map(recordTypeInfo);
    if(!infos.length){
      const emptyFilter='<div class="empty-state"><span>✍</span><h3>Nenhum tipo nesta categoria</h3><p>Escolha outra categoria ou ajuste a busca.</p></div>';
      if(table){$('#record-type-list').innerHTML='';$('#record-type-table').innerHTML=emptyFilter;}
      else{$('#record-type-table').innerHTML='';$('#record-type-list').innerHTML=emptyFilter;}
      return;
    }
    if(table){$('#record-type-list').innerHTML='';$('#record-type-table').innerHTML=recordTypeTableHtml(infos);}
    else{$('#record-type-table').innerHTML='';$('#record-type-list').innerHTML=recordTypeCardsHtml(infos);}
  }
  function recordTypeTargetLabel(type){
    if(type.kind==='task'){
      const task=getState().tasks.find(item=>item.id===type.targetId&&!item.deleted);
      return task?.name||'Item não encontrado';
    }
    const routine=getState().routines.find(item=>item.id===type.targetId&&!item.deleted),step=routine?.items?.find(item=>item.id===type.stepId);
    if(!routine)return 'Item não encontrado';
    return `${routine.name}${step?` · ${step.label}`:' · Passo não encontrado'}`;
  }
  function recordCategoryTagHtml(key,label){
    const category=label||RECORD_CATEGORY_LABELS[key]||'Registro';
    return `<span class="record-directory-tag is-${escapeHTML(key)}">${escapeHTML(category)}</span>`;
  }
  function recordDirectoryCardHtml(group){
    const first=group.types[0],color=RECORD_CATEGORY_COLORS[first.category]||'#8fb2aa';
    const categoryOrder=Object.keys(RECORD_CATEGORY_LABELS),frequencyOrder=Object.keys(RECORD_FREQUENCY_LABELS),seen=new Set();
    const entries=[...group.types].sort((a,b)=>categoryOrder.indexOf(a.category)-categoryOrder.indexOf(b.category)||frequencyOrder.indexOf(a.frequency)-frequencyOrder.indexOf(b.frequency)||a.name.localeCompare(b.name,'pt-BR')).filter(type=>{
      const key=[type.category,type.frequency,type.kind,type.targetId,type.stepId].join('::');
      if(seen.has(key))return false;seen.add(key);return true;
    });
    const count=entries.length;
    const rows=entries.map(type=>{
      const category=RECORD_CATEGORY_LABELS[type.category]||'Registro',frequency=RECORD_FREQUENCY_LABELS[type.frequency]||'Semanal';
      return `<div class="record-directory-entry"><div class="record-directory-entry-head">${recordCategoryTagHtml(type.category,category)}<span class="record-directory-frequency">${escapeHTML(frequency)}</span></div><small class="record-directory-link">${escapeHTML(recordTypeTargetLabel(type))}</small></div>`;
    }).join('');
    return `<article class="record-type-card record-directory-card" style="--record-color:${color}"><header><span class="record-type-icon" aria-hidden="true">${escapeHTML(first.icon||'✍')}</span><div class="record-type-title"><strong>${escapeHTML(group.name)}</strong><small>${count===1?'1 cadastro':`${count} cadastros`}</small></div></header><div class="record-directory-entries">${rows}</div></article>`;
  }
  function recordDirectoryGroups(types){
    const groups=new Map();
    for(const type of types){
      const name=String(type.name||'').trim(),key=name.toLocaleLowerCase('pt-BR');
      if(!key)continue;
      if(!groups.has(key))groups.set(key,{name,types:[]});
      groups.get(key).types.push(type);
    }
    return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  }
  function normalizeRecordSearch(value){
    return String(value||'').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  }
  function recordTypeMatchesSearch(type,search){
    if(!search)return true;
    const text=[type.name,RECORD_CATEGORY_LABELS[type.category]||'Registro',RECORD_FREQUENCY_LABELS[type.frequency]||'Semanal',recordTypeTargetLabel(type)].join(' ');
    return normalizeRecordSearch(text).includes(search);
  }
  function renderRecordDirectory(){
    const list=$('#record-directory-list'),allTypes=getState().recordTypes.filter(item=>!item.deleted),search=normalizeRecordSearch(getRecordDirectorySearch().trim());
    const allGroups=recordDirectoryGroups(allTypes),groups=search?recordDirectoryGroups(allTypes.filter(type=>recordTypeMatchesSearch(type,search))):allGroups;
    $('#record-directory-summary').textContent=allGroups.length?(search?`${groups.length} de ${allGroups.length} ${allGroups.length===1?'tópico':'tópicos'}`:`${allGroups.length} ${allGroups.length===1?'tópico':'tópicos'}`):'';
    if(!allGroups.length){list.innerHTML='<div class="empty-state"><span>✍</span><h3>Nenhum acompanhamento cadastrado ainda</h3><p>Crie um tipo na aba Processos para vê-lo listado aqui.</p></div>';return;}
    if(!groups.length){list.innerHTML='<div class="empty-state"><span>✍</span><h3>Nenhum tópico encontrado</h3><p>Revise a busca ou limpe o campo para ver todos os tópicos.</p></div>';return;}
    list.innerHTML=groups.map(recordDirectoryCardHtml).join('');
  }
  function recordLinkedEntries(){
    const items=new Map();
    const ensure=(key,base)=>{if(!items.has(key))items.set(key,{...base,topics:[]});return items.get(key);};
    for(const type of getState().recordTypes.filter(item=>!item.deleted)){
      const info=recordTypeInfo(type);if(!info.linked)continue;
      if(type.kind==='task'){
        ensure(`task::${type.targetId}`,{kind:'task',id:type.targetId,name:info.target.name,context:'Tarefa',icon:info.target.icon||'✓',color:info.target.color||'#8fb2aa'}).topics.push({type,info});
      }else{
        ensure(`routine::${type.targetId}::${type.stepId}`,{kind:'routine',id:type.targetId,stepId:type.stepId,name:info.step.label,context:info.target.name,icon:info.target.icon||'✍',color:info.target.color||'#8fb2aa'}).topics.push({type,info});
      }
    }
    return [...items.values()].map(item=>{
      const categoryOrder=Object.keys(RECORD_CATEGORY_LABELS),seen=new Set();
      const topics=[...item.topics].sort((a,b)=>categoryOrder.indexOf(a.type.category)-categoryOrder.indexOf(b.type.category)||a.type.name.localeCompare(b.type.name,'pt-BR')).filter(({type})=>{
        const key=[String(type.name||'').trim().toLocaleLowerCase('pt-BR'),type.category,type.frequency,type.kind,type.targetId,type.stepId].join('::');
        if(seen.has(key))return false;seen.add(key);return true;
      });
      const categories=[...new Set(topics.map(({type})=>type.category))].sort((a,b)=>categoryOrder.indexOf(a)-categoryOrder.indexOf(b)).map(key=>({key,label:RECORD_CATEGORY_LABELS[key]||'Registro'}));
      const info=topics[0].info;
      return {...item,topics,categories,info,status:info.status,occurrences:info.occurrences,doneCount:info.doneCount,rate:info.rate};
    }).sort((a,b)=>a.kind!==b.kind?(a.kind==='task'?-1:1):a.name.localeCompare(b.name,'pt-BR'));
  }
  function recordLinkedCardHtml(item){
    const count=item.topics.length;
    const occurrenceRows=item.occurrences.map(occurrence=>{
      const classes=occurrence.done?'is-done':occurrence.date===isoToday()?'is-pending':'is-open';
      const progress=occurrence.total?`<span class="record-occurrence-progress">${occurrence.doneCount}/${occurrence.total}</span>`:'';
      const attributes=item.kind==='task'?`data-record-task="${escapeHTML(item.id)}" data-record-date="${escapeHTML(occurrence.date)}"`:`data-record-routine="${escapeHTML(item.id)}" data-record-date="${escapeHTML(occurrence.date)}"`;
      return `<li><button type="button" class="record-occurrence ${classes}" ${attributes}><span class="record-occurrence-date">${escapeHTML(fmtDate(occurrence.date,{weekday:'short',day:'2-digit',month:'2-digit'}))}</span><span class="record-occurrence-label">${recordOccurrenceLabel(occurrence)}</span>${progress}</button></li>`;
    }).join('');
    const topicRows=item.topics.map(({type})=>{
      const category=RECORD_CATEGORY_LABELS[type.category]||'Registro',frequency=RECORD_FREQUENCY_LABELS[type.frequency]||'Semanal';
      return `<div class="record-linked-topic"><span class="record-linked-topic-name">${type.icon?`${escapeHTML(type.icon)} `:''}${escapeHTML(type.name)}</span>${recordCategoryTagHtml(type.category,category)}<span class="record-directory-frequency">${escapeHTML(frequency)}</span></div>`;
    }).join('');
    const editAttribute=item.kind==='task'?`data-edit-linked-task="${escapeHTML(item.id)}"`:`data-edit-linked-routine="${escapeHTML(item.id)}"`;
    return `<article class="record-type-card record-linked-card" style="--record-color:${escapeHTML(item.color)}"><header><button type="button" class="record-linked-open" ${editAttribute} aria-label="Editar ${escapeHTML(item.name)}"><span class="record-type-icon" aria-hidden="true">${escapeHTML(item.icon)}</span><span class="record-type-title"><strong>${escapeHTML(item.name)}</strong><small>${escapeHTML(item.context)} · ${count} ${count===1?'tópico':'tópicos'}</small></span></button><span class="record-type-status is-${item.status.key}">${escapeHTML(item.status.label)}</span></header><div class="record-type-summary"><span>${item.doneCount} de ${item.occurrences.length} realizadas</span><span>${item.rate}%</span></div><ul class="record-type-occurrences">${occurrenceRows||'<li class="record-occurrence-empty">Nenhuma ocorrência registrada.</li>'}</ul><div class="record-linked-topics"><span class="record-linked-topics-label">Tópicos vinculados</span>${topicRows}</div></article>`;
  }
  function recordLinkedSortValue(item,key){
    if(key==='name')return item.name;
    if(key==='context')return item.context;
    if(key==='category')return item.categories.map(category=>category.label).join(', ');
    if(key==='status')return ({ok:0,pending:1,late:2,empty:3}[item.status.key]??4);
    if(key==='done')return item.doneCount*1000+item.rate;
    if(key==='last')return item.occurrences[0]?.date||'';
    if(key==='topics')return item.topics.map(({type})=>type.name).join(', ');
    return '';
  }
  function sortRecordLinkedItems(items,key,dir){
    const multiplier=dir==='desc'?-1:1;
    return [...items].sort((a,b)=>{
      const left=recordLinkedSortValue(a,key),right=recordLinkedSortValue(b,key);
      const result=typeof left==='number'&&typeof right==='number'?left-right:String(left).localeCompare(String(right),'pt-BR');
      return result*multiplier||a.name.localeCompare(b.name,'pt-BR');
    });
  }
  function recordLinkedTableHtml(items){
    const columns=[['name','Item'],['context','Tipo'],['category','Categoria'],['status','Status'],['done','Realizadas'],['last','Última'],['topics','Tópicos']];
    const sorted=sortRecordLinkedItems(items,getRecordLinkedSort().key,getRecordLinkedSort().dir);
    const headers=columns.map(([key,label])=>{
      const active=getRecordLinkedSort().key===key,mark=active?(getRecordLinkedSort().dir==='asc'?'↑':'↓'):'↕';
      return `<th scope="col" aria-sort="${active?(getRecordLinkedSort().dir==='asc'?'ascending':'descending'):'none'}"><button type="button" class="record-sort-button${active?' is-sorted':''}" data-sort-linked="${key}">${label}<span class="record-sort-mark" aria-hidden="true">${mark}</span></button></th>`;
    }).join('');
    return `<div class="record-type-table-scroll"><table class="record-type-table record-linked-table"><thead><tr>${headers}</tr></thead><tbody>${sorted.map(item=>{
      const latest=item.occurrences[0];
      const topics=item.topics.map(({type})=>{
        const category=RECORD_CATEGORY_LABELS[type.category]||'Registro',frequency=RECORD_FREQUENCY_LABELS[type.frequency]||'Semanal';
        return `<span class="record-linked-table-topic"><strong>${type.icon?`${escapeHTML(type.icon)} `:''}${escapeHTML(type.name)}</strong><small>${escapeHTML(category)} · ${escapeHTML(frequency)}</small></span>`;
      }).join('');
      return `<tr class="record-type-table-row"><td><button type="button" class="record-type-table-name record-linked-table-open" ${item.kind==='task'?`data-edit-linked-task="${escapeHTML(item.id)}"`:`data-edit-linked-routine="${escapeHTML(item.id)}"`} aria-label="Editar ${escapeHTML(item.name)}"><span class="record-type-icon" style="--record-color:${escapeHTML(item.color)}" aria-hidden="true">${escapeHTML(item.icon)}</span><strong>${escapeHTML(item.name)}</strong></button></td><td>${escapeHTML(item.context)}</td><td><div class="record-linked-table-categories">${item.categories.map(category=>recordCategoryTagHtml(category.key,category.label)).join('')}</div></td><td><span class="record-type-status is-${item.status.key}">${escapeHTML(item.status.label)}</span></td><td>${item.occurrences.length?`${item.doneCount}/${item.occurrences.length} · ${item.rate}%`:'—'}</td><td>${latest?`${escapeHTML(fmtDate(latest.date,{day:'2-digit',month:'2-digit'}))} · ${escapeHTML(recordOccurrenceLabel(latest))}`:'—'}</td><td><div class="record-linked-table-topics">${topics}</div></td></tr>`;
    }).join('')}</tbody></table></div>`;
  }
  function recordLinkedMatchesSearch(item,search){
    if(!search)return true;
    const text=[item.name,item.context,item.status.label,...item.categories.map(category=>category.label),...item.topics.map(({type})=>type.name)].join(' ');
    return normalizeRecordSearch(text).includes(search);
  }
  function renderRecordLinked(){
    const list=$('#record-linked-list'),tableWrap=$('#record-linked-table'),allItems=recordLinkedEntries(),search=normalizeRecordSearch(getRecordLinkedSearch().trim()),items=search?allItems.filter(item=>recordLinkedMatchesSearch(item,search)):allItems,table=getSelectedRecordLinkedView()==='table';
    $$('.record-linked-view-button').forEach(button=>{const active=button.dataset.recordLinkedView===getSelectedRecordLinkedView();button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));});
    list.classList.toggle('hidden',table);tableWrap.classList.toggle('hidden',!table);
    $('#record-linked-summary').textContent=allItems.length?(search?`${items.length} de ${allItems.length} ${allItems.length===1?'item':'itens'}`:`${allItems.length} ${allItems.length===1?'item':'itens'}`):'';
    if(!allItems.length){
      const empty='<div class="empty-state"><span>✍</span><h3>Nenhuma rotina ou tarefa vinculada ainda</h3><p>Vincule um tópico a uma tarefa ou passo de rotina na aba Processos.</p></div>';
      if(table){list.innerHTML='';tableWrap.innerHTML=empty;}else{tableWrap.innerHTML='';list.innerHTML=empty;}
      return;
    }
    if(!items.length){
      const empty='<div class="empty-state"><span>✍</span><h3>Nenhum item encontrado</h3><p>Revise a busca ou limpe o campo para ver todos os itens.</p></div>';
      if(table){list.innerHTML='';tableWrap.innerHTML=empty;}else{tableWrap.innerHTML='';list.innerHTML=empty;}
      return;
    }
    if(table){list.innerHTML='';tableWrap.innerHTML=recordLinkedTableHtml(items);}
    else{tableWrap.innerHTML='';list.innerHTML=items.map(recordLinkedCardHtml).join('');}
  }
  function renderPeriodEntries(options){
    const months=new Map(),ensure=key=>{if(!months.has(key))months.set(key,{monthKey:key,monthText:'',weeks:[]});return months.get(key);};
    const ensureWeek=(monthKey,weekKey)=>{const month=ensure(monthKey);let week=month.weeks.find(item=>item.key===weekKey);if(!week){week={key:weekKey,text:'',days:[]};month.weeks.push(week);}return week;};
    const weekMonth=date=>weekDates(date)[3].slice(0,7);
    for(const [key,entry] of Object.entries(getState()[options.monthSource]||{})){
      if(!/^\d{4}-\d{2}$/.test(key))continue;
      const text=String(entry?.text||'').trim();if(text)ensure(key).monthText=text;
    }
    for(const [key,entry] of Object.entries(getState()[options.weekSource]||{})){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(key))continue;
      const text=String(entry?.text||'').trim();if(!text)continue;
      ensureWeek(weekMonth(key),key).text=text;
    }
    if(options.daySource)for(const [key,entry] of Object.entries(getState()[options.daySource]||{})){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(key))continue;
      const text=String(entry?.text||'').trim();if(!text)continue;
      ensureWeek(weekMonth(key),weekDates(key)[0]).days.push({key,text});
    }
    const byYear=new Map();
    for(const record of months.values()){
      if(!record.monthText&&!record.weeks.length)continue;
      const year=record.monthKey.slice(0,4);if(!byYear.has(year))byYear.set(year,[]);byYear.get(year).push(record);
    }
    const target=$(options.target),openMonths=new Set($$('details.registry-month[open]',target).map(node=>node.dataset.registryMonth));
    if(!byYear.size){target.innerHTML=`<div class="empty-state"><span>✍</span><h3>${escapeHTML(options.emptyTitle)}</h3><p>${escapeHTML(options.emptyText)}</p></div>`;return;}
    target.innerHTML=[...byYear.keys()].sort().reverse().map(year=>{
      const records=byYear.get(year).sort((a,b)=>b.monthKey.localeCompare(a.monthKey));
      return `<section class="registry-year"><h2>${escapeHTML(year)}</h2>${records.map(record=>{
        record.weeks.sort((a,b)=>b.key.localeCompare(a.key));
        const monthLabel=fmtDate(`${record.monthKey}-01`,{month:'long'}),title=monthLabel.charAt(0).toLocaleUpperCase('pt-BR')+monthLabel.slice(1);
        const count=record.weeks.length,head=`<span class="registry-month-name">${escapeHTML(title)}</span>${count?`<span class="registry-week-count">${count} ${count===1?'semana':'semanas'}</span><span class="registry-arrow" aria-hidden="true">▸</span>`:''}`;
        const monthText=record.monthText?`<p class="registry-month-text">${escapeHTML(record.monthText)}</p>`:`<p class="registry-empty">${escapeHTML(options.monthEmpty)}</p>`;
        if(!count)return `<article class="registry-month is-static"><div class="registry-month-head">${head}</div>${monthText}</article>`;
        const weeks=record.weeks.map(week=>{
          const days=(week.days||[]).slice().sort((a,b)=>b.key.localeCompare(a.key)).map(day=>{
            const dateLabel=fmtDate(day.key,{weekday:'short',day:'2-digit',month:'short'});
            const openButton=options.dayOpen?`<button type="button" class="registry-day-open" data-open-day-note="${escapeHTML(day.key)}" aria-label="Abrir a visão diária de ${escapeHTML(fmtDate(day.key,{day:'numeric',month:'long',year:'numeric'}))}" title="Abrir na visão diária">Visão diária <span aria-hidden="true">↗</span></button>`:'';
            return `<article class="registry-day"><div class="registry-day-head"><strong>${escapeHTML(dateLabel)}</strong>${openButton}</div><p>${escapeHTML(day.text)}</p></article>`;
          }).join('');
          return `<article class="registry-week"><h4><span>${escapeHTML(weekRegistryLabel(week.key))}</span><span class="registry-week-number">Semana ${monthWeekNumber(weekDates(week.key)[3])}</span></h4>${week.text?`<p>${escapeHTML(week.text)}</p>`:''}${days?`<div class="registry-week-days">${days}</div>`:''}</article>`;
        }).join('');
        return `<details class="registry-month" data-registry-month="${escapeHTML(record.monthKey)}"${openMonths.has(record.monthKey)?' open':''}><summary><div class="registry-month-head">${head}</div>${monthText}</summary><div class="registry-weeks">${weeks}</div></details>`;
      }).join('')}</section>`;
    }).join('');
  }
  function renderRecordacoes(){
    renderPeriodEntries({
      monthSource:'monthRegistries',weekSource:'weekRegistries',target:'#recordacoes-list',
      emptyTitle:'Nenhuma recordação ainda',
      emptyText:'Use os campos “Registro da semana” e “Registro do mês” nas visões semanal e mensal.',
      monthEmpty:'Sem registro do mês.',
    });
  }
  function renderNotas(){
    renderPeriodEntries({
      monthSource:'monthNotes',weekSource:'weekNotes',daySource:'dayNotes',target:'#notas-list',dayOpen:true,
      emptyTitle:'Nenhuma anotação ainda',
      emptyText:'Use os campos “Anotações do dia”, “Anotações da semana” e “Anotações do mês” nas visões diária, semanal e mensal.',
      monthEmpty:'Sem anotação do mês.',
    });
  }
  function renderRegistries(){
    $$('.registries-tab').forEach(button=>{const active=button.dataset.registriesView===getSelectedRegistriesView();button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});
    const trackersView=getSelectedRegistriesView()==='trackers',itemsView=getSelectedRegistriesView()==='items',linkedView=getSelectedRegistriesView()==='linked';
    $('#registries-trackers').classList.toggle('hidden',!trackersView);
    $('#registries-items').classList.toggle('hidden',!itemsView);
    $('#registries-linked').classList.toggle('hidden',!linkedView);
    $('#registries-heading').textContent=trackersView?'Acompanhamento de processos.':itemsView?'Tópicos cadastrados.':'Rotinas e Tarefas.';
    $('#registries-subtitle').textContent=trackersView?'Veja se os processos ligados a tarefas e rotinas estão em dia.':itemsView?'Veja cada tópico, os processos em que aparece, a frequência e a tarefa ou passo relacionado.':'Veja as tarefas e passos usados nos tópicos, seus processos, o status e as ocorrências do item.';
    if(trackersView)renderRecordTypes();
    if(itemsView)renderRecordDirectory();
    if(linkedView)renderRecordLinked();
  }

    return {
      recordTypeTargetOptions,
      updateRecordTypeTargets,
      updateRecordTypeKindUI,
      openRecordTypeDialog,
      saveRecordType,
      deleteRecordType,
      recordTypeOccurrences,
      recordTypeCardStatus,
      recordOccurrenceLabel,
      recordTypeInfo,
      recordTypeCardsHtml,
      recordTypeSortValue,
      sortRecordTypeInfos,
      recordTypeTableHtml,
      renderRecordTypes,
      recordTypeTargetLabel,
      recordCategoryTagHtml,
      recordDirectoryCardHtml,
      recordDirectoryGroups,
      normalizeRecordSearch,
      recordTypeMatchesSearch,
      renderRecordDirectory,
      recordLinkedEntries,
      recordLinkedCardHtml,
      recordLinkedSortValue,
      sortRecordLinkedItems,
      recordLinkedTableHtml,
      recordLinkedMatchesSearch,
      renderRecordLinked,
      renderRecordacoes,
      renderNotas,
      renderRegistries,
    };
  }

  return { createRegistries };
});
