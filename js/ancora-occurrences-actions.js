/*
 * Ações de acontecimentos: conclusão, movimentação e diálogo de cadastro.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraOccurrencesActions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createOccurrencesActions(deps) {
    const {
      getState, getSelectedDate, getSelectedOccurrenceMonth, setSelectedOccurrenceMonth,
      getOccurrenceDragDate, $, $$, isoToday, stamp, uid, WEEKDAYS, MONTH_WEEK_OPTIONS,
      monthWeekLabel, occurrenceAfterCompletionDue, occurrenceCompletedKeys,
      occurrenceCycleStart, occurrenceCycleInstance, occurrenceCycleDefaultRange,
      saveLocal, renderOccurrences, renderPlanner, renderWeekly, toast, refreshColorPalettes,
    } = deps;

  const ISO_DATE=/^\d{4}-\d{2}-\d{2}$/;
  function shiftIsoDate(date,days){const cursor=new Date(`${date}T12:00:00`);cursor.setDate(cursor.getDate()+Number(days||0));return `${cursor.getFullYear()}-${String(cursor.getMonth()+1).padStart(2,'0')}-${String(cursor.getDate()).padStart(2,'0')}`;}
  function cycleSpanDays(start,end){return Math.max(0,Math.round((new Date(`${end}T12:00:00`)-new Date(`${start}T12:00:00`))/86400000));}
  function applyOccurrenceCycleDates(item,fromKey,start,end){
    if(!Array.isArray(item.dateExceptions))item.dateExceptions=[];
    const defaults=occurrenceCycleDefaultRange(item,fromKey);
    const unchanged=start===defaults.start&&end===defaults.end;
    item.dateExceptions=item.dateExceptions.filter(exception=>exception.from!==fromKey);
    if(!unchanged)item.dateExceptions.push({from:fromKey,to:start,end});
    return !unchanged;
  }

  function occurrenceInstanceToggle(id,key){
    const item=getState().occurrences.find(entry=>entry.id===id&&!entry.deleted);
    if(!item||!key||item.consultative)return;
    if(item.schedule==='recurrence'&&item.recurrenceMode==='after-completion'){
      if(key!==occurrenceAfterCompletionDue(item))return;
      if(!Array.isArray(item.completionHistory))item.completionHistory=[];
      item.completionHistory.push(isoToday());item.updatedAt=stamp();saveLocal();
      renderOccurrences();renderPlanner();renderWeekly();
      toast('Acontecimento concluído. A próxima ocorrência foi recalculada a partir de hoje.');return;
    }
    const keys=occurrenceCompletedKeys(item),completed=keys.includes(key);
    item.completedDates=completed?keys.filter(entry=>entry!==key):[...keys,key];
    item.updatedAt=stamp();saveLocal();
    renderOccurrences();renderPlanner();renderWeekly();
    toast(completed?'Acontecimento reaberto.':'Acontecimento concluído.');
  }
  function moveOccurrenceToDate(id,date,fromDate=''){fromDate=fromDate||getOccurrenceDragDate()||'';
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    const item=getState().occurrences.find(entry=>entry.id===id&&!entry.deleted);if(!item)return;
    if(item.schedule==='month'){item.schedule='date';item.scheduledDate=date;item.scheduledMonth='';item.week=null;item.scheduledEndDate='';item.updatedAt=stamp();setSelectedOccurrenceMonth(date.slice(0,7));saveLocal();renderOccurrences();renderPlanner();toast('Acontecimento recebeu uma data específica.');return;}
    if(item.schedule==='recurrence'&&fromDate){
      if(item.type==='cycle'){
        const fromKey=occurrenceCycleStart(item,fromDate)||fromDate,current=occurrenceCycleInstance(item,fromKey),span=cycleSpanDays(current.start,current.end);
        applyOccurrenceCycleDates(item,fromKey,date,shiftIsoDate(date,span));
        item.updatedAt=stamp();setSelectedOccurrenceMonth(date.slice(0,7));saveLocal();renderOccurrences();renderPlanner();renderWeekly();toast('Datas desta ocorrência ajustadas.');return;
      }
      if(!Array.isArray(item.dateExceptions))item.dateExceptions=[];item.dateExceptions=item.dateExceptions.filter(exception=>exception.from!==fromDate);item.dateExceptions.push({from:fromDate,to:date});item.updatedAt=stamp();setSelectedOccurrenceMonth(date.slice(0,7));saveLocal();renderOccurrences();renderPlanner();toast('Data desta ocorrência ajustada.');return;
    }
    if(item.schedule!=='date'||!item.scheduledDate)return;
    const start=new Date(`${item.scheduledDate}T12:00:00`),end=item.scheduledEndDate?new Date(`${item.scheduledEndDate}T12:00:00`):start,duration=Math.max(0,Math.round((end-start)/86400000));
    const next=new Date(`${date}T12:00:00`);next.setDate(next.getDate()+duration);
    item.scheduledDate=date;item.scheduledEndDate=duration?`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}-${String(next.getDate()).padStart(2,'0')}`:'';item.updatedAt=stamp();setSelectedOccurrenceMonth(date.slice(0,7));saveLocal();renderOccurrences();renderPlanner();toast('Acontecimento movido para a nova data.');
  }
  function buildOccurrenceOptions(item={}){
    $('#occurrence-weekday-options').innerHTML=WEEKDAYS.map((day,index)=>`<label class="weekday-option"><input type="checkbox" value="${index}" ${(item.weekdays||[]).includes(index)?'checked':''}><span>${day}</span></label>`).join('');
    $('#occurrence-month-week-options').innerHTML=MONTH_WEEK_OPTIONS.map(week=>`<label class="weekday-option"><input type="checkbox" value="${week}" ${(item.monthWeeks||[]).includes(week)?'checked':''}><span>${monthWeekLabel(week)}</span></label>`).join('');
  }
  function updateOccurrenceForm(){
    const type=$('#occurrence-type').value,schedule=$('#occurrence-schedule'),recurrenceOption=$('#occurrence-schedule option[value="recurrence"]');
    recurrenceOption.disabled=!['reminder','cycle'].includes(type);recurrenceOption.hidden=!['reminder','cycle'].includes(type);
    if(type==='birthday')schedule.value='date';else if(schedule.value==='recurrence'&&!['reminder','cycle'].includes(type))schedule.value='date';
    schedule.disabled=type==='birthday';
    const mode=schedule.value;
    $('#occurrence-month-field').classList.toggle('hidden',mode!=='month');$('#occurrence-date-field').classList.toggle('hidden',mode!=='date');$('#occurrence-recurrence-field').classList.toggle('hidden',mode!=='recurrence');
    $('#occurrence-end-date-field').classList.toggle('hidden',mode!=='date'||!['event','holiday','cycle'].includes(type));
    $('#occurrence-annual-hint').classList.toggle('hidden',type!=='birthday');
    $('#occurrence-lead-days-field').classList.toggle('hidden',type!=='birthday');
    const repeatMode=$('#occurrence-repeat-mode').value,dateBasedMode=['after-completion','annual','after-date'].includes(repeatMode);$('#occurrence-recurrence-date-field').classList.toggle('hidden',mode!=='recurrence');$('#occurrence-recurrence-end-date-field').classList.toggle('hidden',mode!=='recurrence'||type!=='cycle');$('#occurrence-month-weeks-field').classList.toggle('hidden',mode!=='recurrence'||repeatMode!=='month-weeks');$('#occurrence-after-completion-field').classList.toggle('hidden',mode!=='recurrence'||!['after-completion','after-date'].includes(repeatMode));$('#occurrence-weekdays-field').classList.toggle('hidden',mode!=='recurrence'||dateBasedMode);if(repeatMode==='after-date'){$('#occurrence-after-completion-field .field-label').textContent='Repetir quantos dias após a data agendada?';$('#occurrence-after-completion-field .schedule-hint').textContent='As próximas ocorrências são calculadas a partir da data agendada.';}else{$('#occurrence-after-completion-field .field-label').textContent='Repetir quantos dias após concluir?';$('#occurrence-after-completion-field .schedule-hint').textContent='A próxima ocorrência só aparece depois que a anterior for concluída.';}
  }
  function openOccurrenceDialog(id=null){
    const item=getState().occurrences.find(entry=>entry.id===id&&!entry.deleted);
    $('#occurrence-form').reset();$('#occurrence-id').value=item?.id||'';$('#occurrence-dialog-title').textContent=item?'Editar acontecimento':'Novo acontecimento';
    $('#occurrence-title').value=item?.title||'';$('#occurrence-type').value=item?.type||'reminder';$('#occurrence-description').value=item?.description||'';$('#occurrence-icon').value=item?.icon||'';$('#occurrence-color').value=item?.color||'#5DFF5D';$('#occurrence-consultative').checked=Boolean(item?.consultative);
    $('#occurrence-schedule').value=item?.schedule||'date';$('#occurrence-scheduled-month').value=item?.scheduledMonth||getSelectedOccurrenceMonth();$('#occurrence-scheduled-date').value=item?.scheduledDate||getSelectedDate();$('#occurrence-scheduled-end-date').value=item?.scheduledEndDate||'';$('#occurrence-week').value=item?.week||'';$('#occurrence-lead-days').value=item?.leadDays||0;
    $('#occurrence-repeat-mode').value=item?.recurrenceMode|| (item?.monthWeeks?.length?'month-weeks':'every-week');$('#occurrence-recurrence-date').value=item?.scheduledDate||item?.startDate||getSelectedDate();$('#occurrence-recurrence-end-date').value=item?.schedule==='recurrence'?item?.scheduledEndDate||'':'';$('#occurrence-interval-days').value=item?.intervalDays||'';$('#occurrence-start').value=item?.startDate||'';$('#occurrence-end').value=item?.endDate||'';$('#occurrence-notes').value=item?.notes||'';
    buildOccurrenceOptions(item);$('#delete-occurrence').classList.toggle('hidden',!item);updateOccurrenceForm();refreshColorPalettes();$('#occurrence-dialog').showModal();
  }
  function saveOccurrence(event){
    event.preventDefault();const title=$('#occurrence-title').value.trim(),type=$('#occurrence-type').value,schedule=type==='birthday'?'date':$('#occurrence-schedule').value,scheduledMonth=$('#occurrence-scheduled-month').value,scheduledDate=$('#occurrence-scheduled-date').value;
    const scheduledEndDate=type==='cycle'&&schedule==='recurrence'?$('#occurrence-recurrence-end-date').value:['event','holiday','cycle'].includes(type)&&schedule==='date'?$('#occurrence-scheduled-end-date').value:'',recurrenceStart=$('#occurrence-start').value,recurrenceEnd=$('#occurrence-end').value;
    if(!title){toast('Dê um nome ao acontecimento.');return;}if(schedule==='date'&&!scheduledDate){toast('Escolha a data do acontecimento.');return;}if(schedule==='month'&&!scheduledMonth){toast('Escolha o mês do acontecimento.');return;}if(schedule==='date'&&scheduledEndDate&&scheduledEndDate<scheduledDate){toast('A data final deve ser igual ou posterior à data inicial.');return;}
    if(schedule==='recurrence'&&recurrenceStart&&recurrenceEnd&&recurrenceEnd<recurrenceStart){toast('O término da recorrência deve ser igual ou posterior ao início.');return;}
    const repeatMode=$('#occurrence-repeat-mode').value,dateBasedMode=['after-completion','annual','after-date'].includes(repeatMode),recurrenceScheduledDate=$('#occurrence-recurrence-date').value,weekdays=dateBasedMode?[]:$$('#occurrence-weekday-options input:checked').map(input=>Number(input.value)),monthWeeks=repeatMode==='month-weeks'?$$('#occurrence-month-week-options input:checked').map(input=>Number(input.value)):[],intervalDays=['after-completion','after-date'].includes(repeatMode)?Number($('#occurrence-interval-days').value)||0:null;
    if(schedule==='recurrence'&&!dateBasedMode&&!weekdays.length){toast('Escolha ao menos um dia da semana.');return;}if(schedule==='recurrence'&&repeatMode==='month-weeks'&&!monthWeeks.length){toast('Escolha ao menos uma semana do mês.');return;}if(schedule==='recurrence'&&['after-completion','after-date'].includes(repeatMode)&&intervalDays<1){toast('Informe um intervalo de dias válido.');return;}if(schedule==='recurrence'&&!recurrenceScheduledDate){toast('Informe a data agendada da primeira ocorrência.');return;}if(schedule==='recurrence'&&scheduledEndDate&&scheduledEndDate<recurrenceScheduledDate){toast('A data final da primeira ocorrência deve ser igual ou posterior à data agendada.');return;}if(schedule==='recurrence'&&recurrenceStart&&recurrenceScheduledDate&&recurrenceScheduledDate<recurrenceStart){toast('A primeira ocorrência não pode ser anterior ao início da recorrência.');return;}if(schedule==='recurrence'&&recurrenceEnd&&recurrenceScheduledDate&&recurrenceScheduledDate>recurrenceEnd){toast('A primeira ocorrência não pode ser posterior ao fim da recorrência.');return;}
    const id=$('#occurrence-id').value||uid(),existing=getState().occurrences.find(item=>item.id===id),next={id,title,type,description:$('#occurrence-description').value.trim(),notes:$('#occurrence-notes').value.trim(),icon:$('#occurrence-icon').value.trim(),color:$('#occurrence-color').value,schedule,scheduledMonth:schedule==='month'?scheduledMonth:'',scheduledDate:schedule==='date'?scheduledDate:schedule==='recurrence'?recurrenceScheduledDate:'',scheduledEndDate,week:schedule==='month'?Number($('#occurrence-week').value)||null:null,weekdays:schedule==='recurrence'?weekdays:[],monthWeeks:schedule==='recurrence'?monthWeeks:[],recurrenceMode:schedule==='recurrence'?repeatMode:'',intervalDays:schedule==='recurrence'?intervalDays:null,completionHistory:existing?.completionHistory||[],completedDates:existing?.completedDates||[],consultative:$('#occurrence-consultative').checked,leadDays:type==='birthday'?Math.max(0,Math.min(365,Number($('#occurrence-lead-days').value)||0)):0,dateExceptions:existing?.dateExceptions||[],startDate:schedule==='recurrence'?recurrenceStart:'',endDate:schedule==='recurrence'?recurrenceEnd:'',createdAt:existing?.createdAt||isoToday(),updatedAt:stamp(),deleted:false};
    const index=getState().occurrences.findIndex(item=>item.id===id);if(index<0)getState().occurrences.push(next);else getState().occurrences[index]=next;
    setSelectedOccurrenceMonth((schedule==='date'?`${getSelectedOccurrenceMonth().slice(0,4)}-${scheduledDate.slice(5,7)}`:schedule==='month'?scheduledMonth:schedule==='recurrence'&&recurrenceScheduledDate?recurrenceScheduledDate.slice(0,7):getSelectedOccurrenceMonth()));saveLocal();$('#occurrence-dialog').close();renderOccurrences();renderPlanner();toast('Acontecimento salvo.');
  }
  function setOccurrenceCycleDates(id,fromKey,start,end){
    const item=getState().occurrences.find(entry=>entry.id===id&&!entry.deleted);
    if(!item||item.type!=='cycle'||item.schedule!=='recurrence'||!fromKey)return false;
    if(!ISO_DATE.test(start)||!ISO_DATE.test(end)){toast('Informe as duas datas da ocorrência.');return false;}
    if(end<start){toast('A data final deve ser igual ou posterior à data inicial.');return false;}
    const changed=applyOccurrenceCycleDates(item,fromKey,start,end);
    item.updatedAt=stamp();saveLocal();renderOccurrences();renderPlanner();renderWeekly();
    toast(changed?'Datas desta ocorrência ajustadas.':'Datas padrão desta ocorrência restauradas.');
    return true;
  }
  function resetOccurrenceCycleDates(id,fromKey){
    const item=getState().occurrences.find(entry=>entry.id===id&&!entry.deleted);
    if(!item||!fromKey)return false;
    item.dateExceptions=(item.dateExceptions||[]).filter(exception=>exception.from!==fromKey);
    item.updatedAt=stamp();saveLocal();renderOccurrences();renderPlanner();renderWeekly();
    toast('Datas padrão desta ocorrência restauradas.');
    return true;
  }
  function deleteOccurrence(){
    const item=getState().occurrences.find(entry=>entry.id===$('#occurrence-id').value&&!entry.deleted);if(!item)return;if(!confirm(`Excluir o acontecimento “${item.title}”?`))return;
    item.deleted=true;item.updatedAt=stamp();saveLocal();$('#occurrence-dialog').close();renderOccurrences();renderPlanner();toast('Acontecimento excluído.');
  }

    return {
      occurrenceInstanceToggle,
      moveOccurrenceToDate,
      buildOccurrenceOptions,
      updateOccurrenceForm,
      openOccurrenceDialog,
      saveOccurrence,
      setOccurrenceCycleDates,
      resetOccurrenceCycleDates,
      deleteOccurrence,
    };
  }

  return { createOccurrencesActions };
});
