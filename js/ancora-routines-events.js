/*
 * Eventos de Rotinas: lista do dia, foco, diálogo, gerenciamento e histórico.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraRoutinesEvents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function bindRoutinesEvents(deps) {
    const {
      getActiveRoutineId, setActiveRoutineId, getActiveRoutineDate, setActiveRoutineDate,
      getSelectedDate, getCurrentSection, openManageRoutines, $, $$,
      removeRoutineFromDay, openFocusRoutine, mutateDay, stamp, openRoutineDialog,
      saveRoutine, addItemEditor, deleteRoutine, updateItemOrderButtons,
      finishRoutineDay, finishTaskDay, exportCSV, setSelectedDate, setSection, setView,
      renderRegistries,
    } = deps;

  $('#routine-list').addEventListener('click',e=>{
    const remove=e.target.closest('[data-remove-routine-day]');if(remove){removeRoutineFromDay(remove.dataset.removeRoutineDay);return;}
    const button=e.target.closest('[data-open-routine]');if(button)openFocusRoutine(button.dataset.openRoutine);
  });
  $('#focus-steps').addEventListener('change',e=>{
    if(!e.target.matches('[data-focus-item]'))return;
    const itemId=e.target.dataset.focusItem,checked=e.target.checked,routineId=getActiveRoutineId();
    mutateDay(day=>{const item=day.routines[routineId]?.items.find(x=>x.id===itemId);if(item){item.done=checked;item.touched=true;item.changedAt=stamp();}});
  });
  $('#close-routine-focus').onclick=()=>$('#routine-focus-dialog').close();
  $('#routine-focus-remove-day').onclick=()=>{const routineId=getActiveRoutineId();if(routineId)removeRoutineFromDay(routineId,getActiveRoutineDate()||getSelectedDate());};
  $('#focus-done').onclick=()=>{const routineId=getActiveRoutineId();$('#routine-focus-dialog').close();openRoutineDialog(routineId);};
  $('#routine-focus-dialog').addEventListener('close',()=>{setActiveRoutineId(null);setActiveRoutineDate(null);if(getCurrentSection()==='registries')renderRegistries();});
  $('#add-routine').onclick=$('#add-routine-from-day').onclick=$('#empty-add').onclick=()=>openRoutineDialog();
  $('#routine-form').addEventListener('submit',saveRoutine);$('#add-item').onclick=()=>addItemEditor();$('#delete-routine').onclick=deleteRoutine;
  $('#routine-items-editor').addEventListener('click',event=>{
    const row=event.target.closest('.item-editor-row');if(!row)return;
    if(event.target.closest('.remove-item'))row.remove();
    else {
      const move=event.target.closest('[data-move]');
      if(!move)return;
      if(move.dataset.move==='up'&&row.previousElementSibling)row.parentNode.insertBefore(row,row.previousElementSibling);
      if(move.dataset.move==='down'&&row.nextElementSibling)row.parentNode.insertBefore(row.nextElementSibling,row);
    }
    updateItemOrderButtons();
  });
  $('#manage-list').addEventListener('click',e=>{
    const toggle=e.target.closest('[data-manage-toggle]');
    if(toggle){
      const id=toggle.dataset.manageToggle,card=toggle.closest('.manage-card'),expanded=!openManageRoutines.has(id);
      if(expanded)openManageRoutines.add(id);else openManageRoutines.delete(id);
      card.classList.toggle('is-open',expanded);
      card.querySelector('.manage-step-list').classList.toggle('hidden',!expanded);
      toggle.setAttribute('aria-expanded',String(expanded));
      toggle.setAttribute('aria-label',`${expanded?'Ocultar':'Mostrar'} passos de ${card.querySelector('.manage-info strong').textContent}`);
      return;
    }
    const button=e.target.closest('[data-edit]');if(button)openRoutineDialog(button.dataset.edit);
  });
  $('#history-list').addEventListener('click',e=>{const button=e.target.closest('[data-history-date]');if(button){setSelectedDate(button.dataset.historyDate);setSection('routines');setView('day');}});
  }

  return { bindRoutinesEvents };
});
