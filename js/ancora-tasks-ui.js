/*
 * Tarefas: diálogo, foco, adiamento, revisão, dia e exportação.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraTasksUI = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createTasksUI(deps) {
    const {
      getState, getSelectedDate, getActiveTaskId, setActiveTaskId, getActiveTaskDate,
      setActiveTaskDate, getTaskFocusOriginSection, setTaskFocusOriginSection,
      getCurrentSection, $, $$, isoToday, safeDate, stamp, uid, fmtDate, escapeHTML, WEEKDAYS,
      MONTHLY_TASK_FREQUENCIES, ensureTaskDay, reconcileTaskDay, taskIsConsultation,
      taskIsVisibleOnDay, taskIsRegistered, taskAreaOptions, buildWeekdayOptions,
      taskPostponementHistory, renderTaskFocus, renderTasks, renderTaskReview, renderPlanner,
      renderWeekly, renderMonthly, renderTaskWeekly, renderTaskCalendar, renderSummary,
      saveLocal, toast, confirm, refreshColorPalettes, csvCell, render,
      markOpenTasksNotDone, taskFrequencyLabel, blockStatusLabel, blockStatusOf,
    } = deps;

  function postponeTaskOccurrence(date,id){
    const day=ensureTaskDay(date),task=day.tasks[id];if(!task)return false;
    if(day.finalized){toast('Este dia já foi concluído e não pode mais ser alterado.');return false;}
    const suggested=new Date(safeDate(date));suggested.setDate(suggested.getDate()+7);
    const keyOf=value=>`${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`;
    while(keyOf(suggested)<isoToday())suggested.setDate(suggested.getDate()+7);
    const target=prompt('Para qual data deseja adiar?',keyOf(suggested));
    if(!target||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(target))return false;
    const targetDay=ensureTaskDay(target);
    if(targetDay.finalized){toast('A data escolhida já foi concluída e não pode receber tarefas.');return false;}
    const now=stamp(),history=[...(task.postponements||[]),{from:date,to:target,at:now}];
    task.done=false;task.doneTouched=true;task.reviewStatus='postponed';task.postponedTo=target;task.postponements=history;task.doneChangedAt=now;task.reviewChangedAt=now;day.updatedAt=now;
    const existing=targetDay.tasks[id];
    if(!existing)targetDay.tasks[id]={...structuredClone(task),done:false,doneTouched:false,reviewStatus:'',postponedTo:'',postponements:history,manualOccurrence:true,originalDate:date,items:(task.items||[]).map(item=>({...item,done:false,touched:false}))};
    else existing.postponements=history;
    targetDay.updatedAt=now;saveLocal();return true;
  }
  function undoPostponement(date,id){
    const day=ensureTaskDay(date),task=day.tasks[id];if(!task)return false;
    if(day.finalized){toast('Este dia já foi concluído e não pode mais ser alterado.');return false;}
    if(task.postponedTo){
      const target=task.postponedTo,targetDay=getState().taskHistory[target],targetTask=targetDay?.tasks?.[id];
      if(targetDay?.finalized){toast('A data de destino já foi concluída e não pode mais ser alterada.');return false;}
      if(targetTask?.postponedTo){toast('Desfaça primeiro o adiamento mais recente desta ocorrência.');return false;}
      const registered=targetTask&&taskIsRegistered(targetTask);
      const message=registered?`A ocorrência de ${fmtDate(target)} já tem registro. Cancelar o adiamento vai removê-la e reabrir ${fmtDate(date)}. Continuar?`:`Cancelar o adiamento? ${fmtDate(date)} voltará a ficar pendente e a ocorrência de ${fmtDate(target)} será removida.`;
      if(!confirm(message))return false;
      if(targetDay&&targetTask){delete targetDay.tasks[id];targetDay.updatedAt=stamp();}
      task.reviewStatus='';task.postponedTo='';task.doneTouched=false;task.done=false;task.doneChangedAt=stamp();
      const history=(task.postponements||[]).slice();if(history.length&&history[history.length-1].to===target)history.pop();
      if(history.length)task.postponements=history;else delete task.postponements;
      day.updatedAt=stamp();saveLocal();return true;
    }
    const history=taskPostponementHistory(task,date).slice(),last=history[history.length-1];
    if(!last||last.to!==date){toast('Esta ocorrência não foi adiada.');return false;}
    const originDay=ensureTaskDay(last.from),originTask=originDay.tasks[id];
    if(!originTask){toast('A ocorrência original não foi encontrada.');return false;}
    if(originDay.finalized){toast('A data de origem já foi concluída e não pode mais ser alterada.');return false;}
    if(originTask.postponedTo!==date){toast('A ocorrência original já foi alterada. Abra a data de origem para desfazer.');return false;}
    if(!confirm(`Voltar esta ocorrência para ${fmtDate(last.from)}? A ocorrência em ${fmtDate(date)} será removida.`))return false;
    delete day.tasks[id];day.updatedAt=stamp();
    originTask.reviewStatus='';originTask.postponedTo='';originTask.doneTouched=false;originTask.done=false;originTask.doneChangedAt=stamp();
    const originHistory=(originTask.postponements||[]).slice();if(originHistory.length&&originHistory[originHistory.length-1].to===date)originHistory.pop();
    if(originHistory.length)originTask.postponements=originHistory;else delete originTask.postponements;
    originDay.updatedAt=stamp();saveLocal();return true;
  }
  function reviewTaskOccurrence(date,id,action){
    const day=ensureTaskDay(date),task=day.tasks[id];if(!task)return;
    if(day.finalized){toast('Este dia já foi concluído e não pode mais ser alterado.');return;}
    const now=stamp();
    if(action==='complete'){task.done=true;task.doneTouched=true;task.reviewStatus='completed';if(task.kind==='block')task.blockStatus='realized';for(const item of task.items||[]){item.done=true;item.touched=true;item.changedAt=now;}}
    if(action==='not-realized'){task.done=false;task.doneTouched=true;task.reviewStatus='not-realized';if(task.kind==='block')task.blockStatus='not-realized';}
    if(action==='cancel'){task.done=false;task.doneTouched=true;task.reviewStatus='canceled';}
    if(action==='reopen'){task.done=false;task.doneTouched=false;task.reviewStatus='';task.blockStatus='';task.postponedTo='';}
    if(action==='postpone'){if(!postponeTaskOccurrence(date,id))return;}
    task.doneChangedAt=now;task.reviewChangedAt=now;day.updatedAt=now;saveLocal();renderTasks();renderTaskReview();renderPlanner();renderWeekly();renderTaskWeekly();renderTaskCalendar();renderSummary();toast('Ocorrência atualizada.');
  }
  function openTaskFocus(id,date=getSelectedDate(),fromWeek=false){
    const task=ensureTaskDay(date).tasks[id];
    if(!task||!taskIsVisibleOnDay(task,date))return;
    setActiveTaskId(id);setActiveTaskDate(date);setTaskFocusOriginSection(getCurrentSection());
    renderTaskFocus();$('#task-focus-dialog').showModal();
  }
  function mutateTaskDay(fn){
    const day=ensureTaskDay(getActiveTaskDate()||getSelectedDate());if(day.finalized){toast('Este dia já foi concluído e não pode mais ser alterado.');renderTaskFocus();return;}fn(day);day.updatedAt=stamp();saveLocal();renderTasks();renderPlanner();renderWeekly();renderTaskWeekly();renderTaskCalendar();renderSummary();renderTaskFocus();
  }
  function openTaskDialog(id=null){
    const task=getState().tasks.find(item=>item.id===id&&!item.deleted);
    $('#task-form').reset();$('#task-id').value=task?.id||'';
    $('#task-dialog-title').textContent=task?'Editar tarefa':'Nova tarefa';
    $('#task-name').value=task?.name||'';$('#task-description').value=task?.description||'';$('#task-notes').value=task?.notes||'';$('#task-notes-field').classList.toggle('hidden',!task);
    $('#task-icon').value=task?.icon||'✓';$('#task-color').value=task?.color||'#87aaa2';
    $('#task-time').value=task?.scheduledTime||'';$('#task-duration').value=task?.durationMinutes||'';$('#task-frequency').value=task?.frequency||'weekly';$('#task-kind').value=task?.consultation===true?'consultation':task?.kind==='block'?'block':'regular';
    $('#task-area').innerHTML=taskAreaOptions(task?.areaId||'');$('#task-area').value=task?.areaId||'';
    $('#task-month-week').value=String(task?.monthWeek||1);
    $('#task-start').value=task?.startDate||'';$('#task-end').value=task?.endDate||'';
    buildWeekdayOptions(task?.weekdays||[safeDate(getSelectedDate()).getDay()],'#task-weekday-options');
    $('#task-items-editor').innerHTML='';(task?.items||[]).filter(item=>item.active!==false).forEach(addTaskItemEditor);
    updateTaskFrequency();updateTaskKind();$('#task-delete').classList.toggle('hidden',!task);refreshColorPalettes();$('#task-dialog').showModal();
  }
  function saveTask(event){
    event.preventDefault();
    const id=$('#task-id').value||uid(),existing=getState().tasks.find(task=>task.id===id),name=$('#task-name').value.trim();
    const frequency=$('#task-frequency').value,weekdays=$$('#task-weekday-options input:checked').map(input=>Number(input.value));
    const items=$$('.item-editor-row',$('#task-items-editor')).map(row=>({id:row.dataset.itemId,label:$('.item-name-input',row).value.trim(),description:$('.item-description-input',row).value.trim(),active:true})).filter(item=>item.label);
    if(!name){toast('Dê um nome para a tarefa.');return;}
    if(!weekdays.length){toast('Escolha ao menos um dia da semana.');return;}
    if((frequency==='biweekly'||MONTHLY_TASK_FREQUENCIES.includes(frequency))&&!$('#task-start').value){toast('Escolha a data inicial desta recorrência.');return;}
    if($('#task-end').value&&$('#task-start').value&&$('#task-end').value<$('#task-start').value){toast('A data final precisa ser igual ou posterior à inicial.');return;}
    const oldItems=new Map((existing?.items||[]).map(item=>[item.id,item]));
    const kind=$('#task-kind').value;
    const next={id,name,description:$('#task-description').value.trim(),notes:existing?$('#task-notes').value.trim():'',icon:$('#task-icon').value.trim()||'✓',color:$('#task-color').value,areaId:$('#task-area').value,scheduledTime:$('#task-time').value,durationMinutes:Number($('#task-duration').value)||45,kind:kind==='block'?'block':'regular',consultation:kind==='consultation',frequency,monthWeek:MONTHLY_TASK_FREQUENCIES.includes(frequency)?Number($('#task-month-week').value)||1:null,weekdays,startDate:$('#task-start').value,endDate:$('#task-end').value,items:items.map(item=>({...oldItems.get(item.id),...item})),createdAt:existing?.createdAt||existing?.updatedAt||stamp(),updatedAt:stamp(),deleted:false};
    if(existing)getState().tasks=getState().tasks.map(task=>task.id===id?next:task);else getState().tasks.push(next);
    for(const [date,day] of Object.entries(getState().taskHistory))if(date>=isoToday())reconcileTaskDay(date,day,getState().tasks);
    saveLocal();$('#task-dialog').close();render();toast('Tarefa salva.');
  }
  function deleteTask(){
    const task=getState().tasks.find(item=>item.id===$('#task-id').value);if(!task)return;
    if(!confirm(`Excluir “${task.name}”? Os registros anteriores permanecem no histórico.`))return;
    task.deleted=true;task.updatedAt=stamp();
    for(const [date,day] of Object.entries(getState().taskHistory))if(date>=isoToday())reconcileTaskDay(date,day,getState().tasks);
    saveLocal();$('#task-dialog').close();render();toast('Tarefa excluída.');
  }
  function removeTaskFromDay(taskId,date=getSelectedDate()){
    const day=ensureTaskDay(date),task=day.tasks[taskId];if(!task)return;
    if(day.finalized){toast('Este dia já foi concluído e não pode mais ser alterado.');return;}
    if(!confirm(`Remover “${task.name}” de ${fmtDate(date)}? O registro e seus passos serão excluídos somente deste dia. A programação da tarefa continua igual.`))return;
    day.excludedTasks={...day.excludedTasks,[taskId]:stamp()};
    delete day.tasks[taskId];day.updatedAt=stamp();
    if(getActiveTaskId()===taskId&&(getActiveTaskDate()||getSelectedDate())===date)$('#task-focus-dialog').close();
    saveLocal();render();toast('Tarefa removida apenas deste dia.');
  }
  function finishTaskDay(){
    const day=ensureTaskDay(getSelectedDate());if(day.finalized)return;
    if(!confirm('Concluir as tarefas e blocos deste dia? Os itens ainda abertos serão registrados como não realizados.'))return;
    const now=stamp();markOpenTasksNotDone(day,now);
    day.finalized=true;day.updatedAt=now;
    saveLocal();render();toast('Tarefas e blocos registrados no histórico.');
  }
  function addTaskItemEditor(item=''){
    const row=document.createElement('div');row.className='item-editor-row';
    row.dataset.itemId=typeof item==='string'?uid():item.id;
    const label=typeof item==='string'?item:item.label,description=typeof item==='string'?'':item.description||'';
    row.innerHTML=`<div class="item-editor-main"><div class="item-order-actions"><button type="button" data-task-move="up" aria-label="Mover passo para cima">↑</button><button type="button" data-task-move="down" aria-label="Mover passo para baixo">↓</button></div><input class="text-input item-name-input" maxlength="120" value="${escapeHTML(label)}" aria-label="Nome do passo" placeholder="Nome do passo"><button type="button" class="remove-item task-remove-item" aria-label="Remover passo">×</button></div><textarea class="text-input description-input item-description-input" maxlength="300" rows="2" aria-label="Descrição do passo" placeholder="Descrição do passo (opcional)">${escapeHTML(description)}</textarea>`;
    $('#task-items-editor').append(row);updateTaskItemOrderButtons();
  }
  function updateTaskItemOrderButtons(){
    const rows=$$('.item-editor-row',$('#task-items-editor'));
    rows.forEach((row,index)=>{row.querySelector('[data-task-move="up"]').disabled=index===0;row.querySelector('[data-task-move="down"]').disabled=index===rows.length-1;});
  }
  function updateTaskFrequency(){
    const frequency=$('#task-frequency').value,monthly=MONTHLY_TASK_FREQUENCIES.includes(frequency),anchored=frequency==='biweekly'||monthly;
    $('#task-start').required=anchored;
    $('#task-month-week-field').classList.toggle('hidden',!monthly);
    $('#task-biweekly-hint').classList.toggle('hidden',!anchored);
    $('#task-biweekly-hint').textContent=monthly?'A repetição conta a partir do mês da data inicial e ocorre sempre na semana escolhida.':'A repetição quinzenal conta a partir da semana da data inicial, de segunda a domingo.';
    if(anchored&&!$('#task-start').value)$('#task-start').value=getSelectedDate();
  }
  function updateTaskKind(){
    const hints={regular:'Pode ser concluída com ou sem passos.',block:'Aparece em um cartão separado e pode ser concluído com ou sem passos.',consultation:'Aparece nos dias agendados e desaparece quando o dia passa, sem exigir conclusão.'};
    $('#task-kind-hint').textContent=hints[$('#task-kind').value]||hints.regular;
  }
  function exportTaskCSV(){
    const rows=[['Data','Frequência','Tipo','Tarefa','Ícone','Tarefa concluída','Resultado do bloco','Adiada para','Histórico de adiamentos','Passo','Passo realizado','Descrição da tarefa','Descrição do passo','Horário sugerido','Duração (minutos)']];
    for(const date of Object.keys(getState().taskHistory).sort())for(const task of Object.values(getState().taskHistory[date].tasks||{})){
      const consultation=taskIsConsultation(task),postponedTo=task.reviewStatus==='postponed'?(task.postponedTo||''):'',postponeHistory=taskPostponementHistory(task,date).map(entry=>`${entry.from} → ${entry.to}`).join(' | ');
      const base=[date,taskFrequencyLabel(task.frequency),consultation?'Consulta':task.kind==='block'?'Bloco':'Regular',task.name,task.icon,consultation&&!task.done?'Não se aplica':task.done?'Sim':'Não',task.kind==='block'?blockStatusLabel(blockStatusOf(task)):'',postponedTo,postponeHistory];
      if(!task.items?.length)rows.push([...base,'','',task.description||'','',task.scheduledTime||'',task.durationMinutes||45]);
      else for(const item of task.items)rows.push([...base,item.label,consultation&&!item.done?'Não se aplica':item.done?'Sim':'Não',task.description||'',item.description||'',task.scheduledTime||'',task.durationMinutes||45]);
    }
    if(rows.length===1){toast('Ainda não há tarefas no histórico.');return;}
    const csv='\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');
    link.href=url;link.download=`ancora-tarefas-${isoToday()}.csv`;link.click();URL.revokeObjectURL(url);toast('Histórico de tarefas exportado em CSV.');
  }
  function exportCSV() {
    const rows=[['Data','Rotina','Ícone','Passo','Status','Dia concluído','Descrição da rotina','Descrição do passo','Horário agendado','Duração (minutos)','Anotações do dia']];
    for(const date of new Set([...Object.keys(getState().history),...Object.keys(getState().dayNotes||{})].sort())) {
      const day=getState().history[date]||{},note=getState().dayNotes?.[date]?.text||'';
      const previous=rows.length;
      for(const routine of Object.values(day.routines||{}))for(const item of routine.items||[]) rows.push([date,routine.name,routine.icon,item.label,item.done?'Realizado':'Não realizado',day.finalized?'Sim':'Não',routine.description||'',item.description||'',routine.scheduledTime||'',routine.durationMinutes||45,note]);
      if(previous===rows.length&&note)rows.push([date,'','','','','','','','','',note]);
    }
    if(rows.length===1){toast('Ainda não há registros para exportar.');return;}
    const csv='\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=`ancora-historico-${isoToday()}.csv`;a.click();URL.revokeObjectURL(url);toast('Histórico exportado em CSV.');
  }

    return {
      postponeTaskOccurrence,
      undoPostponement,
      reviewTaskOccurrence,
      openTaskFocus,
      mutateTaskDay,
      openTaskDialog,
      saveTask,
      deleteTask,
      removeTaskFromDay,
      finishTaskDay,
      addTaskItemEditor,
      updateTaskItemOrderButtons,
      updateTaskFrequency,
      updateTaskKind,
      exportTaskCSV,
      exportCSV,
    };
  }

  return { createTasksUI };
});
