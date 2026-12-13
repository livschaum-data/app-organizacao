/*
 * Eventos de Processos: abas, buscas, filtros, ordenação e vínculos.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraRegistriesEvents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function bindRegistriesEvents(deps) {
    const {
      setSelectedRegistriesView, setSelectedRecordTypeCategory, setRecordDirectorySearch,
      setRecordTypeSearch, setRecordLinkedSearch, setSelectedRecordTypeView,
      getRecordTypeSort, setRecordTypeSort, setSelectedRecordLinkedView,
      getRecordLinkedSort, setRecordLinkedSort, $, $$, openRecordTypeDialog,
      renderRegistries, renderRecordTypes, renderRecordDirectory, renderRecordLinked,
      updateRecordTypeKindUI, saveRecordType, deleteRecordType, openTaskFocus,
      openFocusRoutine, toast, openTaskDialog, openRoutineDialog,
    } = deps;

  $$('.registries-tab').forEach(button=>button.onclick=()=>{const view=button.dataset.registriesView;setSelectedRegistriesView(['trackers','items','linked'].includes(view)?view:'trackers');renderRegistries();});
  $$('.add-record-type-button').forEach(button=>button.onclick=()=>openRecordTypeDialog());
  $('#record-type-filters').addEventListener('click',event=>{const button=event.target.closest('[data-record-category]');if(!button)return;setSelectedRecordTypeCategory(button.dataset.recordCategory||'');renderRecordTypes();});
  $('#record-directory-search').addEventListener('input',event=>{setRecordDirectorySearch(event.target.value);renderRecordDirectory();});
  $('#record-type-search').addEventListener('input',event=>{setRecordTypeSearch(event.target.value);renderRecordTypes();});
  $('#record-linked-search').addEventListener('input',event=>{setRecordLinkedSearch(event.target.value);renderRecordLinked();});
  $$('.record-type-view-button').forEach(button=>button.onclick=()=>{setSelectedRecordTypeView(button.dataset.recordTypeView==='table'?'table':'cards');renderRecordTypes();});
  $('#record-type-kind').onchange=()=>updateRecordTypeKindUI();
  $('#record-type-form').addEventListener('submit',saveRecordType);
  $('#close-record-type').onclick=$('#cancel-record-type').onclick=()=>$('#record-type-dialog').close();
  $('#delete-record-type').onclick=deleteRecordType;
  for(const selector of ['#record-type-list','#record-type-table'])$(selector).addEventListener('click',event=>{
    const sort=event.target.closest('[data-sort-record]');if(sort){const key=sort.dataset.sortRecord;setRecordTypeSort(getRecordTypeSort().key===key?{key,dir:getRecordTypeSort().dir==='asc'?'desc':'asc'}:{key,dir:['done','last'].includes(key)?'desc':'asc'});renderRecordTypes();return;}
    const edit=event.target.closest('[data-edit-record-type]');if(edit){openRecordTypeDialog(edit.dataset.editRecordType);return;}
    const task=event.target.closest('[data-record-task]');if(task){openTaskFocus(task.dataset.recordTask,task.dataset.recordDate);return;}
    const routine=event.target.closest('[data-record-routine]');if(routine){openFocusRoutine(routine.dataset.recordRoutine,routine.dataset.recordDate);if(!$('#routine-focus-dialog').open)toast('Não há registro desta rotina nesse dia.');return;}
  });
  const openLinkedEdit=event=>{
    const task=event.target.closest('[data-edit-linked-task]');if(task){openTaskDialog(task.dataset.editLinkedTask);return true;}
    const routine=event.target.closest('[data-edit-linked-routine]');if(routine){openRoutineDialog(routine.dataset.editLinkedRoutine);return true;}
    return false;
  };
  $('#record-linked-list').addEventListener('click',event=>{
    if(openLinkedEdit(event))return;
    const task=event.target.closest('[data-record-task]');if(task){openTaskFocus(task.dataset.recordTask,task.dataset.recordDate);return;}
    const routine=event.target.closest('[data-record-routine]');if(routine){openFocusRoutine(routine.dataset.recordRoutine,routine.dataset.recordDate);if(!$('#routine-focus-dialog').open)toast('Não há registro desta rotina nesse dia.');return;}
  });
  $$('.record-linked-view-button').forEach(button=>button.onclick=()=>{setSelectedRecordLinkedView(button.dataset.recordLinkedView==='table'?'table':'cards');renderRecordLinked();});
  $('#record-linked-table').addEventListener('click',event=>{
    if(openLinkedEdit(event))return;
    const sort=event.target.closest('[data-sort-linked]');if(!sort)return;
    const key=sort.dataset.sortLinked;
    setRecordLinkedSort(getRecordLinkedSort().key===key?{key,dir:getRecordLinkedSort().dir==='asc'?'desc':'asc'}:{key,dir:['done','last'].includes(key)?'desc':'asc'});
    renderRecordLinked();
  });
  }

  return { bindRegistriesEvents };
});
