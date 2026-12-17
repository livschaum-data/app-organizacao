/*
 * Eventos de Tarefas: navegação, filtros, revisão, foco, diálogo e gerenciamento.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraTasksEvents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function bindTasksEvents(deps) {
    const {
      getSelectedDate, getSelectedTaskWeekDateValue, setSelectedTaskWeekDateValue,
      getSelectedTaskMonthValue, setSelectedTaskMonthValue, getSelectedTaskYearValue, setSelectedTaskYearValue,
      getSelectedTaskManageViewValue, setSelectedTaskManageViewValue, getTaskManageSortValue, setTaskManageSortValue,
      getActiveTaskIdValue, setActiveTaskIdValue, getActiveTaskDateValue, setActiveTaskDateValue,
      getTaskFocusOriginSectionValue, setTaskFocusOriginSectionValue, getCurrentSection,
      setSelectedSettingsViewValue, $, $$, document, window, isoToday, safeDate, stamp, fmtDate,
      clearMultiSelect, setMultiSelectValues, renderTasks, renderTaskReview, renderTaskCalendar,
      renderTaskWeekly, renderTaskMonthly, renderTaskAnnual, renderTaskFocus, renderRegistries,
      renderPlanner, renderWeekly, renderSummary, reviewTaskOccurrence, openTaskFocus,
      mutateTaskDay, taskIsConsultation, removeTaskFromDay, postponeTaskOccurrence,
      undoPostponement, openTaskDialog, saveTask, deleteTask, updateTaskFrequency, updateTaskKind,
      addTaskItemEditor, updateTaskItemOrderButtons, exportTaskCSV, setSection, setTaskView,
      setSelectedDate, toast, openManageTasks, openTaskHistoryDates, shiftTaskWeek,
    } = deps;

  $('#task-week-prev').onclick=()=>shiftTaskWeek(-1);$('#task-week-next').onclick=()=>shiftTaskWeek(1);
  $('#task-week-today').onclick=()=>{setSelectedTaskWeekDateValue(isoToday());renderTaskWeekly();};
  $('#task-week-date').onchange=e=>{if(e.target.value){setSelectedTaskWeekDateValue(e.target.value);renderTaskWeekly();}};
  const syncTaskFilters=(source,renderSource=true)=>{const calendar=source==='calendar',frequency=$(calendar?'#task-calendar-filter-frequency':'#task-filter-frequency').value,kind=$(calendar?'#task-calendar-filter-kind':'#task-filter-kind').value;$(calendar?'#task-filter-frequency':'#task-calendar-filter-frequency').value=frequency;$(calendar?'#task-filter-kind':'#task-calendar-filter-kind').value=kind;if(renderSource)renderTasks();renderTaskCalendar();};
  $('#task-manage-filters').addEventListener('change',()=>syncTaskFilters('manage'));
  $('#task-calendar-filters').addEventListener('change',()=>syncTaskFilters('calendar'));
  $('#task-review-filters').addEventListener('change',renderTaskReview);$('#task-review-filters').addEventListener('input',event=>{if(event.target.id==='task-review-search')renderTaskReview();});
  $('#task-review-clear').onclick=()=>{const search=$('#task-review-search');if(search)search.value='';clearMultiSelect($('#task-review-frequency'));setMultiSelectValues('#task-review-status',['open']);$('#task-review-period').value='90';renderTaskReview();};
  $('#task-review-list').addEventListener('click',event=>{const action=event.target.closest('[data-review-action]'),card=event.target.closest('[data-review-date][data-review-task]');if(action&&card)reviewTaskOccurrence(card.dataset.reviewDate,card.dataset.reviewTask,action.dataset.reviewAction);});
  const clearTaskFilters=()=>{$('#task-filter-frequency').value='';$('#task-filter-kind').value='';$('#task-filter-area').value='';$('#task-calendar-filter-frequency').value='';$('#task-calendar-filter-kind').value='';renderTasks();renderTaskCalendar();};
  $('#task-clear-filters').onclick=$('#task-calendar-clear-filters').onclick=clearTaskFilters;
  $('#task-manage-areas').onclick=()=>{$('#task-dialog').close();setSelectedSettingsViewValue('categories');setSection('settings');$('#settings-workspace .area-settings-panel')?.scrollIntoView({behavior:'smooth',block:'start'});};
  const renderTaskMonthViews=()=>{renderTaskMonthly();renderTaskCalendar();};
  const shiftTaskMonth=amount=>{const [year,month]=getSelectedTaskMonthValue().split('-').map(Number),date=new Date(year,month-1+amount,1);setSelectedTaskMonthValue(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`);renderTaskMonthViews();};
  $('#task-month-prev').onclick=$('#task-calendar-prev').onclick=()=>shiftTaskMonth(-1);$('#task-month-next').onclick=$('#task-calendar-next').onclick=()=>shiftTaskMonth(1);
  $('#task-month-today').onclick=$('#task-calendar-today').onclick=()=>{setSelectedTaskMonthValue(isoToday().slice(0,7));renderTaskMonthViews();};
  $('#task-month-date').onchange=$('#task-calendar-date').onchange=event=>{if(event.target.value){setSelectedTaskMonthValue(event.target.value);renderTaskMonthViews();}};
  $('#task-annual-prev').onclick=()=>{setSelectedTaskYearValue(getSelectedTaskYearValue()-1);renderTaskAnnual();};$('#task-annual-next').onclick=()=>{setSelectedTaskYearValue(getSelectedTaskYearValue()+1);renderTaskAnnual();};$('#task-annual-today').onclick=()=>{setSelectedTaskYearValue(Number(isoToday().slice(0,4)));renderTaskAnnual();};$('#task-annual-year').onchange=event=>{const year=Number(event.target.value);if(year>=2000&&year<=2100){setSelectedTaskYearValue(year);renderTaskAnnual();}};
  $('#task-focus-complete').onchange=event=>mutateTaskDay(day=>{const task=day.tasks[getActiveTaskIdValue()];if(task&&task.kind!=='block'&&!taskIsConsultation(task)){task.done=event.target.checked;task.doneTouched=true;task.doneChangedAt=stamp();}});
  $('#task-focus-remove-day').onclick=()=>{if(getActiveTaskIdValue())removeTaskFromDay(getActiveTaskIdValue(),getActiveTaskDateValue()||getSelectedDate());};
  $('#task-focus-postpone').onclick=()=>{
    const date=getActiveTaskDateValue()||getSelectedDate(),id=getActiveTaskIdValue();if(!id)return;
    if(!postponeTaskOccurrence(date,id))return;
    $('#task-focus-dialog').close();
    renderTasks();renderTaskReview();renderPlanner();renderWeekly();renderTaskWeekly();renderTaskCalendar();renderSummary();toast('Ocorrência adiada.');
  };
  $('#task-focus-undo-postpone').onclick=()=>{
    const date=getActiveTaskDateValue()||getSelectedDate(),id=getActiveTaskIdValue();if(!id)return;
    if(!undoPostponement(date,id))return;
    $('#task-focus-dialog').close();
    renderTasks();renderTaskReview();renderPlanner();renderWeekly();renderTaskWeekly();renderTaskCalendar();renderSummary();toast('Adiamento desfeito.');
  };
  $('#task-focus-block-result').addEventListener('change',event=>{
    const input=event.target.closest('input[name="block-result"]');if(!input)return;
    mutateTaskDay(day=>{const task=day.tasks[getActiveTaskIdValue()];if(task?.kind!=='block'||taskIsConsultation(task))return;task.blockStatus=input.value;task.done=true;task.doneTouched=true;task.doneChangedAt=stamp();});
  });
  $('#task-focus-block-clear').onclick=()=>mutateTaskDay(day=>{const task=day.tasks[getActiveTaskIdValue()];if(task?.kind!=='block'||taskIsConsultation(task))return;task.blockStatus='';task.done=false;task.doneTouched=true;task.doneChangedAt=stamp();});
  $('#task-focus-steps').addEventListener('change',event=>{
    const input=event.target.closest('[data-task-item]');if(!input)return;
    mutateTaskDay(day=>{
      const task=day.tasks[getActiveTaskIdValue()],item=task?.items.find(entry=>entry.id===input.dataset.taskItem);if(!item||taskIsConsultation(task))return;
      item.done=input.checked;item.touched=true;item.changedAt=stamp();
      if(task.kind!=='block'){
        const allDone=task.items.length>0&&task.items.every(entry=>entry.done);
        if(allDone||!input.checked||['completed','not-realized'].includes(task.reviewStatus)){
          task.done=allDone;task.doneTouched=allDone;
          if(!['postponed','canceled'].includes(task.reviewStatus))task.reviewStatus='';
          task.doneChangedAt=stamp();
        }
      }
    });
  });
  $('#close-task-focus').onclick=()=>$('#task-focus-dialog').close();
  $('#task-focus-day').onclick=()=>{const origin=getTaskFocusOriginSectionValue()||'planner';$('#task-focus-dialog').close();setSection(origin);window.scrollTo({top:0,behavior:'smooth'});};
  $('#task-focus-done').onclick=()=>{const taskId=getActiveTaskIdValue();$('#task-focus-dialog').close();openTaskDialog(taskId);};
  $('#task-focus-dialog').addEventListener('close',()=>{setActiveTaskIdValue(null);setActiveTaskDateValue(null);setTaskFocusOriginSectionValue(getCurrentSection());if(getCurrentSection()==='registries')renderRegistries();});
  $('#add-task').onclick=()=>openTaskDialog();
  $('#task-form').addEventListener('submit',saveTask);$('#task-delete').onclick=deleteTask;
  $('#task-frequency').onchange=updateTaskFrequency;$('#task-kind').onchange=updateTaskKind;$('#task-add-step').onclick=()=>addTaskItemEditor();
  $('#task-items-editor').addEventListener('click',event=>{
    const row=event.target.closest('.item-editor-row');if(!row)return;
    if(event.target.closest('.task-remove-item'))row.remove();
    else{
      const move=event.target.closest('[data-task-move]');if(!move)return;
      if(move.dataset.taskMove==='up'&&row.previousElementSibling)row.parentNode.insertBefore(row,row.previousElementSibling);
      if(move.dataset.taskMove==='down'&&row.nextElementSibling)row.parentNode.insertBefore(row,row.nextElementSibling);
    }
    updateTaskItemOrderButtons();
  });
  $('#task-manage-list').addEventListener('click',event=>{
    const toggle=event.target.closest('[data-task-manage-toggle]');
    if(toggle){
      const id=toggle.dataset.taskManageToggle,card=toggle.closest('.manage-card'),expanded=!openManageTasks.has(id);
      if(expanded)openManageTasks.add(id);else openManageTasks.delete(id);
      card.classList.toggle('is-open',expanded);
      card.querySelector('.manage-step-list').classList.toggle('hidden',!expanded);
      toggle.setAttribute('aria-expanded',String(expanded));
      toggle.setAttribute('aria-label',`${expanded?'Ocultar':'Mostrar'} passos de ${card.querySelector('.manage-info strong').textContent}`);
      return;
    }
    const button=event.target.closest('[data-edit-task]');if(button)openTaskDialog(button.dataset.editTask);
  });
  $$('.task-manage-view-button').forEach(button=>button.onclick=()=>{setSelectedTaskManageViewValue(button.dataset.taskManageView==='table'?'table':'cards');renderTasks();});
  $('#task-manage-table').addEventListener('click',event=>{
    const sort=event.target.closest('[data-sort-task-manage]');
    if(sort){const key=sort.dataset.sortTaskManage;setTaskManageSortValue(getTaskManageSortValue().key===key?{key,dir:getTaskManageSortValue().dir==='asc'?'desc':'asc'}:{key,dir:'asc'});renderTasks();return;}
    const button=event.target.closest('[data-edit-task]');if(button)openTaskDialog(button.dataset.editTask);
  });
  $('#task-history-list').addEventListener('click',event=>{const toggle=event.target.closest('[data-task-history-toggle]');if(toggle){const date=toggle.dataset.taskHistoryToggle,expanded=!openTaskHistoryDates.has(date);if(expanded)openTaskHistoryDates.add(date);else openTaskHistoryDates.delete(date);const card=toggle.closest('.task-history-card');card.classList.toggle('is-open',expanded);card.querySelector('.task-history-items').classList.toggle('hidden',!expanded);toggle.setAttribute('aria-expanded',String(expanded));toggle.setAttribute('aria-label',`${expanded?'Ocultar':'Mostrar'} tarefas de ${fmtDate(date)}`);return;}const button=event.target.closest('[data-task-history-date]');if(button){setSelectedDate(button.dataset.taskHistoryDate);setSection('tasks');setTaskView('day');}});
  $('#task-history-export').onclick=exportTaskCSV;
  $('#task-today').onclick=()=>setSelectedDate(isoToday());
  $('#task-date').onchange=event=>setSelectedDate(event.target.value);
  }

  return { bindTasksEvents };
});
