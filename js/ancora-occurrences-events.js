/*
 * Eventos de Acontecimentos: abas, filtros, calendário, revisão, arraste e foco.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraOccurrencesEvents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function bindOccurrencesEvents(deps) {
    const {
      getOccurrenceView, setOccurrenceView,
      getSelectedOccurrenceWeekDate, setSelectedOccurrenceWeekDate,
      getSelectedOccurrenceMonth, setSelectedOccurrenceMonth,
      getOccurrenceListSort, setOccurrenceListSort,
      getActiveOccurrenceId, setActiveOccurrenceId,
      getActiveOccurrenceDate, setActiveOccurrenceDate,
      getActiveOccurrenceKey, setActiveOccurrenceKey,
      getCurrentSection, getState, $, $$, document, isoToday, safeDate,
      renderOccurrences, clearMultiSelect, setMultiSelectValues, updateOccurrenceForm,
      openOccurrenceDialog, saveOccurrence, deleteOccurrence, moveOccurrenceToDate,
      setOccurrenceCycleDates, resetOccurrenceCycleDates,
      openOccurrenceFocus, openOccurrenceFocusFromElement, occurrenceInstanceToggle,
      occurrenceFocusKey, renderOccurrenceFocus, renderMonthly, renderWeekly,
    } = deps;

  $$('.occurrence-tab').forEach(button=>button.onclick=()=>{setOccurrenceView(button.dataset.occurrenceView);if(getOccurrenceView()==='week'&&getSelectedOccurrenceWeekDate().slice(0,7)!==getSelectedOccurrenceMonth())setSelectedOccurrenceWeekDate(`${getSelectedOccurrenceMonth()}-01`);renderOccurrences();});
  $('#occurrence-list-filters').addEventListener('input',event=>{if(event.target.matches('input[type="search"],input[type="month"]'))renderOccurrences();});
  $('#occurrence-clear-filters').onclick=()=>{$('#occurrence-filter-search').value='';$('#occurrence-filter-month').value='';$$('#occurrence-list-filters [data-multi-select]').forEach(clearMultiSelect);setOccurrenceListSort({key:'schedule',dir:'asc'});renderOccurrences();};
  const shiftOccurrencePeriod=amount=>{const [year,month]=getSelectedOccurrenceMonth().split('-').map(Number),next=new Date(year,month-1+(getOccurrenceView()==='annual'?amount*12:amount),1);setSelectedOccurrenceMonth(`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}`);renderOccurrences();};
  $('#occurrence-prev-month').onclick=()=>shiftOccurrencePeriod(-1);$('#occurrence-next-month').onclick=()=>shiftOccurrencePeriod(1);$('#occurrence-current-month').onclick=()=>{setSelectedOccurrenceMonth(isoToday().slice(0,7));renderOccurrences();};
  $('#occurrence-month').onchange=event=>{if(event.target.value){setSelectedOccurrenceMonth(event.target.value);renderOccurrences();}};
  $('#occurrences-content').addEventListener('change',event=>{const input=event.target.closest('[data-occurrence-calendar-month]');if(input?.value){setSelectedOccurrenceMonth(input.value);renderOccurrences();}});
  const shiftOccurrenceWeek=amount=>{const date=safeDate(getSelectedOccurrenceWeekDate());date.setDate(date.getDate()+amount*7);setSelectedOccurrenceWeekDate(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`);setSelectedOccurrenceMonth(getSelectedOccurrenceWeekDate().slice(0,7));renderOccurrences();};
  $('#occurrence-week-prev').onclick=()=>shiftOccurrenceWeek(-1);$('#occurrence-week-next').onclick=()=>shiftOccurrenceWeek(1);$('#occurrence-week-today').onclick=()=>{setSelectedOccurrenceWeekDate(isoToday());setSelectedOccurrenceMonth(isoToday().slice(0,7));renderOccurrences();};
  $('#occurrence-week-date').onchange=event=>{if(event.target.value){setSelectedOccurrenceWeekDate(event.target.value);setSelectedOccurrenceMonth(event.target.value.slice(0,7));renderOccurrences();}};
  $('#add-occurrence').onclick=()=>openOccurrenceDialog();$('#occurrence-form').addEventListener('submit',saveOccurrence);$('#delete-occurrence').onclick=deleteOccurrence;
  $('#occurrence-type').onchange=updateOccurrenceForm;$('#occurrence-schedule').onchange=updateOccurrenceForm;$('#occurrence-repeat-mode').onchange=updateOccurrenceForm;
  $('#occurrence-review-filters').addEventListener('input',event=>{if(event.target.id==='occurrence-review-search'&&getOccurrenceView()==='review')renderOccurrences();});
  $('#occurrence-review-filters').addEventListener('change',event=>{if(event.target.id==='occurrence-review-period'&&getOccurrenceView()==='review')renderOccurrences();});
  $('#occurrence-review-clear').onclick=()=>{$('#occurrence-review-search').value='';$$('#occurrence-review-filters [data-multi-select]').forEach(clearMultiSelect);setMultiSelectValues('#occurrence-review-status',['pending']);$('#occurrence-review-period').value='90';renderOccurrences();};
  if(!$('#occurrence-repeat-mode option[value="annual"]'))$('#occurrence-repeat-mode').insertAdjacentHTML('beforeend','<option value="annual">Anual</option><option value="after-date">Dias após a data agendada</option>');
  $('#occurrence-repeat-mode').addEventListener('change',event=>{if(['annual','after-date'].includes(event.target.value)){$('#occurrence-weekday-options').querySelectorAll('input').forEach(input=>input.checked=false);$('#occurrence-weekdays-field').classList.add('hidden');}if(event.target.value==='after-date'){$('#occurrence-after-completion-field').classList.remove('hidden');$('#occurrence-after-completion-field .field-label').textContent='Repetir quantos dias após a data agendada?';}});
  $('#occurrences-content').addEventListener('click',event=>{const periodShift=event.target.closest('[data-occurrence-calendar-shift]');if(periodShift){shiftOccurrencePeriod(Number(periodShift.dataset.occurrenceCalendarShift));return;}const calendarToday=event.target.closest('[data-occurrence-calendar-today]');if(calendarToday){setSelectedOccurrenceMonth(isoToday().slice(0,7));renderOccurrences();return;}const sort=event.target.closest('[data-sort-occurrence]');if(sort){const key=sort.dataset.sortOccurrence;setOccurrenceListSort(getOccurrenceListSort().key===key?{key,dir:getOccurrenceListSort().dir==='asc'?'desc':'asc'}:{key,dir:'asc'});renderOccurrences();return;}const reviewAction=event.target.closest('[data-review-occurrence-action]');if(reviewAction){const id=reviewAction.dataset.occurrenceId,key=reviewAction.dataset.occurrenceKey||'',date=reviewAction.dataset.occurrenceDate||'';if(reviewAction.dataset.reviewOccurrenceAction==='open')openOccurrenceFocus(id,date,key);else occurrenceInstanceToggle(id,key);return;}const annualMonth=event.target.closest('[data-open-occurrence-month]');if(annualMonth){setSelectedOccurrenceMonth(annualMonth.dataset.openOccurrenceMonth);setOccurrenceView('monthly');renderOccurrences();return;}const open=event.target.closest('[data-open-occurrence]');if(open){openOccurrenceFocusFromElement(open);return;}const edit=event.target.closest('[data-edit-occurrence]');if(edit){openOccurrenceDialog(edit.dataset.editOccurrence);return;}const month=event.target.closest('[data-add-occurrence-month]');if(month){openOccurrenceDialog();$('#occurrence-schedule').value='month';$('#occurrence-scheduled-month').value=month.dataset.addOccurrenceMonth;updateOccurrenceForm();return;}const date=event.target.closest('[data-add-occurrence-date]');if(date){openOccurrenceDialog();$('#occurrence-schedule').value='date';$('#occurrence-scheduled-date').value=date.dataset.addOccurrenceDate;updateOccurrenceForm();}});
  $('#occurrences-content').addEventListener('click',event=>{const occurrenceWeek=event.target.closest('[data-open-occurrence-week]');if(!occurrenceWeek)return;setSelectedOccurrenceWeekDate(occurrenceWeek.dataset.openOccurrenceWeek);setOccurrenceView('week');renderOccurrences();});
  let draggedOccurrenceId='',draggedOccurrenceDate='';
  $('#occurrences-content').addEventListener('dragstart',event=>{if(getOccurrenceView()!=='date')return;const card=event.target.closest('[data-drag-occurrence]');if(!card)return;draggedOccurrenceId=card.dataset.dragOccurrence;card.classList.add('is-dragging');event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedOccurrenceId);});
  $('#occurrences-content').addEventListener('dragover',event=>{if(!draggedOccurrenceId)return;const target=event.target.closest('[data-occurrence-calendar-date]');if(!target)return;event.preventDefault();$$('[data-occurrence-calendar-date]',$('#occurrences-content')).forEach(day=>day.classList.toggle('is-drop-target',day===target));});
  $('#occurrences-content').addEventListener('drop',event=>{if(!draggedOccurrenceId)return;const target=event.target.closest('[data-occurrence-calendar-date]'),id=draggedOccurrenceId;draggedOccurrenceId='';$$('[data-occurrence-calendar-date]',$('#occurrences-content')).forEach(day=>day.classList.remove('is-drop-target'));if(target){event.preventDefault();moveOccurrenceToDate(id,target.dataset.occurrenceCalendarDate);}});
  $('#occurrences-content').addEventListener('dragend',event=>{event.target.closest('[data-drag-occurrence]')?.classList.remove('is-dragging');draggedOccurrenceId='';$$('[data-occurrence-calendar-date]',$('#occurrences-content')).forEach(day=>day.classList.remove('is-drop-target'));});
  $('#close-occurrence-focus').onclick=()=>$('#occurrence-focus-dialog').close();
  $('#occurrence-focus-edit').onclick=()=>{const id=getActiveOccurrenceId();$('#occurrence-focus-dialog').close();openOccurrenceDialog(id);};
  $('#occurrence-focus-complete').addEventListener('change',()=>{
    const item=getState().occurrences.find(entry=>entry.id===getActiveOccurrenceId()&&!entry.deleted);if(!item||item.consultative)return;
    const key=getActiveOccurrenceKey()||occurrenceFocusKey(item,getActiveOccurrenceDate()||'');if(!key)return;
    const recalculates=item.schedule==='recurrence'&&item.recurrenceMode==='after-completion';
    occurrenceInstanceToggle(item.id,key);
    if(recalculates)$('#occurrence-focus-dialog').close();else renderOccurrenceFocus();
  });
  $('#occurrence-focus-cycle-save').onclick=()=>{
    const item=getState().occurrences.find(entry=>entry.id===getActiveOccurrenceId()&&!entry.deleted);if(!item)return;
    const key=getActiveOccurrenceKey()||occurrenceFocusKey(item,getActiveOccurrenceDate()||'');if(!key)return;
    const start=$('#occurrence-focus-cycle-start').value,end=$('#occurrence-focus-cycle-end').value;
    if(setOccurrenceCycleDates(item.id,key,start,end)){setActiveOccurrenceDate(start);renderOccurrenceFocus();}
  };
  $('#occurrence-focus-cycle-reset').onclick=()=>{
    const item=getState().occurrences.find(entry=>entry.id===getActiveOccurrenceId()&&!entry.deleted);if(!item)return;
    const key=getActiveOccurrenceKey()||occurrenceFocusKey(item,getActiveOccurrenceDate()||'');if(!key)return;
    if(resetOccurrenceCycleDates(item.id,key)){setActiveOccurrenceDate(key);renderOccurrenceFocus();}
  };
  $('#occurrence-focus-dialog').addEventListener('close',()=>{setActiveOccurrenceId(null);setActiveOccurrenceDate('');setActiveOccurrenceKey('');});
  $('#occurrence-dialog').addEventListener('close',()=>{if(getCurrentSection()==='monthly')renderMonthly();if(getCurrentSection()==='weekly')renderWeekly();});
  }

  return { bindOccurrencesEvents };
});
