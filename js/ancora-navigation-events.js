/*
 * Eventos globais: navegação semanal/mensal, cronograma, grades, seleção múltipla,
 * controles anuais, categorias recolhíveis e atualização de contexto.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraNavigationEvents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function bindNavigationEvents(deps) {
    const {
      getSelectedWeekDate, setSelectedWeekDate,
      getSelectedWeeklyView, setSelectedWeeklyView,
      getSelectedMonthlyMonth, setSelectedMonthlyMonth,
      getSelectedMonthlyView, setSelectedMonthlyView,
      getSelectedTaskWeekDate, setSelectedTaskWeekDate,
      getSelectedActionWeekDate, setSelectedActionWeekDate,
      getActionView, setActionView,
      getSelectedStudyWeekDate, setSelectedStudyWeekDate,
      getStudyView, setStudyView,
      getSelectedLeisureWeekDate, setSelectedLeisureWeekDate,
      getLeisureView, setLeisureView,
      getSelectedTaskMonth, setSelectedTaskMonth,
      getTaskAnnualMonthlyHidden, setTaskAnnualMonthlyHidden,
      getSelectedAnchorMonth, getSelectedAnchorWeekDate, setSelectedAnchorWeekDate,
      getSelectedDate, $, $$, document, window, isoToday,
      shiftWeek, renderWeekly, renderMonthly, updateMultiSelect, closeMultiSelects,
      clearMultiSelect, renderActions, renderOccurrences, renderTaskReview, renderStudies,
      renderLeisure, renderTaskAnnual, setSection, setTaskView, setSelectedDate, setView,
      openActionsWeek, openFocusRoutine, openTaskFocus, openActionFocus, openActionDialog,
      openLeisureFocus, openOccurrenceFocusFromElement, openTaskDialog, finishRoutineDay,
      finishTaskDay, exportCSV, refreshCalendarDay, updateTimelineNow, refreshFromCloud,
      toggleAction, removeTaskFromDay,
      flushScheduledLocalSave, enhanceCollapsibleCategoryRows, enhanceAnnualMonthControls,
      decorateProjectProgressModes, decorateRecurringStatuses, annualHiddenMonths,
      monthWeekRange, openProjectOccurrence, setStorageNotice, collapsedCategoryRows,
    } = deps;

  const anchorDateKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;

  $('#weekly-prev').onclick=()=>shiftWeek(-1);$('#weekly-next').onclick=()=>shiftWeek(1);
  $('#weekly-today').onclick=()=>{setSelectedWeekDate(isoToday());renderWeekly();};
  $('#weekly-date').onchange=e=>{if(e.target.value){setSelectedWeekDate(e.target.value);renderWeekly();}};
  $$('.weekly-tab').forEach(button=>button.onclick=()=>{setSelectedWeeklyView(button.dataset.weeklyView==='groups'?'groups':'days');renderWeekly();});
  $('#weekly-groups').addEventListener('click',event=>{
    const task=event.target.closest('[data-open-task]');if(task){openTaskFocus(task.dataset.openTask,task.dataset.taskDate);return;}
    const action=event.target.closest('[data-open-action]');if(action){openActionFocus(action.dataset.openAction);return;}
    const study=event.target.closest('[data-open-study]');if(study){openActionDialog(study.dataset.openStudy,'',true);return;}
    const leisure=event.target.closest('[data-open-leisure]');if(leisure){openLeisureFocus(leisure.dataset.openLeisure);return;}
    const occurrence=event.target.closest('[data-open-occurrence]');if(occurrence)openOccurrenceFocusFromElement(occurrence);
  });
  const shiftMonthlyMonth=amount=>{const [year,month]=getSelectedMonthlyMonth().split('-').map(Number),date=new Date(year,month-1+amount,1);setSelectedMonthlyMonth(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`);renderMonthly();};
  $('#monthly-prev').onclick=()=>shiftMonthlyMonth(-1);$('#monthly-next').onclick=()=>shiftMonthlyMonth(1);
  $('#monthly-today').onclick=()=>{setSelectedMonthlyMonth(isoToday().slice(0,7));renderMonthly();};
  $('#monthly-date').onchange=event=>{if(event.target.value){setSelectedMonthlyMonth(event.target.value);renderMonthly();}};
  $$('.monthly-tab').forEach(button=>button.onclick=()=>{setSelectedMonthlyView(button.dataset.monthlyView==='groups'?'groups':'weeks');renderMonthly();});
  const openMonthlyEntry=event=>{
    const task=event.target.closest('[data-open-task]');if(task){openTaskFocus(task.dataset.openTask,task.dataset.taskDate);return;}
    const action=event.target.closest('[data-open-action]');if(action){openActionFocus(action.dataset.openAction);return;}
    const study=event.target.closest('[data-open-study]');if(study){openActionDialog(study.dataset.openStudy,'',true);return;}
    const leisure=event.target.closest('[data-open-leisure]');if(leisure){openLeisureFocus(leisure.dataset.openLeisure);return;}
    const occurrence=event.target.closest('[data-open-occurrence]');if(occurrence)openOccurrenceFocusFromElement(occurrence);
  };
  $('#monthly-groups').addEventListener('click',openMonthlyEntry);
  $('#monthly-grid').addEventListener('click',openMonthlyEntry);
  $$('[data-multi-select]').forEach(updateMultiSelect);
  document.addEventListener('click',event=>{const toggle=event.target.closest('.multi-select-toggle');if(toggle){const box=toggle.closest('[data-multi-select]'),menu=box.querySelector('.multi-select-menu'),open=!menu.classList.contains('hidden');closeMultiSelects(box);menu.classList.toggle('hidden',open);toggle.setAttribute('aria-expanded',String(!open));return;}const clear=event.target.closest('.multi-select-clear');if(clear){const box=clear.closest('[data-multi-select]');clearMultiSelect(box);if(box.closest('#action-list-filters'))renderActions();else if(box.closest('#occurrence-list-filters')||box.closest('#occurrence-calendar-filters')||box.closest('#occurrence-review-filters'))renderOccurrences();else if(box.closest('#task-review-filters'))renderTaskReview();return;}if(!event.target.closest('[data-multi-select]'))closeMultiSelects();});
  document.addEventListener('change',event=>{const box=event.target.closest('[data-multi-select]');if(!box)return;updateMultiSelect(box);if(box.closest('#occurrence-list-filters')||box.closest('#occurrence-calendar-filters')||box.closest('#occurrence-review-filters'))renderOccurrences();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMultiSelects();});
  document.addEventListener('click',event=>{const button=event.target.closest('[data-open-month-week]');if(!button)return;const date=button.dataset.openMonthWeek,root=button.closest('#monthly-grid,#task-month-grid,#actions-content,#studies-content,#leisure-content');if(!root)return;if(root.id==='monthly-grid'){setSelectedWeekDate(date);setSection('weekly');renderWeekly();window.scrollTo({top:0,behavior:'smooth'});}else if(root.id==='task-month-grid'){setSelectedTaskWeekDate(date);setTaskView('week');}else if(root.id==='actions-content'){setSelectedActionWeekDate(date);setActionView('week');renderActions();}else if(root.id==='studies-content'){setSelectedStudyWeekDate(date);setStudyView('week');renderStudies();}else{setSelectedLeisureWeekDate(date);setLeisureView('week');renderLeisure();}});
  $('#planner-grid').addEventListener('click',event=>{
    if(event.target.closest('[data-open-action-week]')){openActionsWeek();return;}
    if(event.target.closest('[data-open-routine-day]')){setSection('routines');setView('day');window.scrollTo({top:0,behavior:'smooth'});return;}
    if(event.target.closest('[data-open-task-day]')){setSection('tasks');setTaskView('day');window.scrollTo({top:0,behavior:'smooth'});return;}
    const routine=event.target.closest('[data-planner-routine]'),task=event.target.closest('[data-open-task]'),action=event.target.closest('[data-open-action]'),study=event.target.closest('[data-open-study]'),leisure=event.target.closest('[data-open-leisure]'),occurrence=event.target.closest('[data-open-occurrence]');if(routine)openFocusRoutine(routine.dataset.plannerRoutine);else if(task)openTaskFocus(task.dataset.openTask,task.dataset.taskOverdueDate||getSelectedDate());else if(action)openActionFocus(action.dataset.openAction);else if(study)openActionDialog(study.dataset.openStudy,'',true);else if(leisure)openLeisureFocus(leisure.dataset.openLeisure);else if(occurrence)openOccurrenceFocusFromElement(occurrence,getSelectedDate());
  });
  $('#planner-timeline').addEventListener('click',event=>{
    const more=event.target.closest('[data-timeline-week-more]');
    if(more){const extra=more.nextElementSibling,hidden=extra?.classList.toggle('hidden');more.textContent=hidden?`Mostrar mais ${extra.children.length}`:'Mostrar menos';return;}
    const routine=event.target.closest('[data-timeline-routine]'),task=event.target.closest('[data-timeline-task]'),action=event.target.closest('[data-timeline-action]'),study=event.target.closest('[data-timeline-study]'),leisure=event.target.closest('[data-timeline-leisure]');if(routine)openFocusRoutine(routine.dataset.timelineRoutine);else if(task)openTaskFocus(task.dataset.timelineTask);else if(action)openActionFocus(action.dataset.timelineAction);else if(study)openActionDialog(study.dataset.timelineStudy,'',true);else if(leisure)openLeisureFocus(leisure.dataset.timelineLeisure);
  });
  for(const selector of ['#planner-secondary-grid','#task-day-list'])$(selector).addEventListener('click',event=>{
    if(event.target.closest('[data-open-action-week]')){openActionsWeek();return;}
    if(event.target.closest('[data-open-task-day]')){setSection('tasks');setTaskView('day');window.scrollTo({top:0,behavior:'smooth'});return;}
    const openAction=event.target.closest('[data-open-action]');if(openAction){openActionFocus(openAction.dataset.openAction);return;}
    const openOccurrence=event.target.closest('[data-open-occurrence]');if(openOccurrence){openOccurrenceFocusFromElement(openOccurrence,getSelectedDate());return;}
    const action=event.target.closest('[data-toggle-action]');if(action){toggleAction(action.dataset.toggleAction);return;}
    const remove=event.target.closest('[data-remove-task-day]');if(remove){removeTaskFromDay(remove.dataset.removeTaskDay);return;}
    const button=event.target.closest('[data-open-task]');if(button)openTaskFocus(button.dataset.openTask,button.dataset.taskOverdueDate||getSelectedDate());
  });
  $('#task-week-grid').addEventListener('click',event=>{const day=event.target.closest('[data-task-week-open-date]'),button=event.target.closest('[data-task-week-date][data-open-task]');if(day){setSelectedDate(day.dataset.taskWeekOpenDate);setTaskView('day');window.scrollTo({top:0,behavior:'smooth'});}else if(button)openTaskFocus(button.dataset.openTask,button.dataset.taskWeekDate,true);});
  for(const selector of ['#task-month-grid','#task-annual-grid'])$(selector).addEventListener('click',event=>{const month=event.target.closest('[data-open-task-month]');if(month){setSelectedTaskMonth(month.dataset.openTaskMonth);setTaskView('month');return;}const button=event.target.closest('[data-edit-task]');if(button)openTaskDialog(button.dataset.editTask);});
  $('#task-annual-grid').addEventListener('click',event=>{if(!event.target.closest('[data-toggle-task-annual-monthly]'))return;setTaskAnnualMonthlyHidden(!getTaskAnnualMonthlyHidden());renderTaskAnnual();});
  $('#task-calendar-grid').addEventListener('click',event=>{const task=event.target.closest('[data-task-calendar-task-date][data-open-task]');if(task){openTaskFocus(task.dataset.openTask,task.dataset.taskCalendarTaskDate,true);return;}const day=event.target.closest('[data-task-calendar-date]');if(day){setSelectedDate(day.dataset.taskCalendarDate);setTaskView('day');window.scrollTo({top:0,behavior:'smooth'});}});
  $('#weekly-grid').addEventListener('click',event=>{const day=event.target.closest('[data-weekly-open-date]'),routine=event.target.closest('[data-weekly-routine]'),task=event.target.closest('[data-task-week-date][data-open-task]'),action=event.target.closest('[data-open-action]'),study=event.target.closest('[data-open-study]'),leisure=event.target.closest('[data-open-leisure]'),occurrence=event.target.closest('[data-open-occurrence]');if(day){setSelectedDate(day.dataset.weeklyOpenDate);setSection('planner');window.scrollTo({top:0,behavior:'smooth'});}else if(routine)openFocusRoutine(routine.dataset.weeklyRoutine,routine.dataset.weeklyRoutineDate);else if(task)openTaskFocus(task.dataset.openTask,task.dataset.taskWeekDate,true);else if(action)openActionFocus(action.dataset.openAction);else if(study)openActionDialog(study.dataset.openStudy,'',true);else if(leisure)openLeisureFocus(leisure.dataset.openLeisure);else if(occurrence)openOccurrenceFocusFromElement(occurrence);});
  $$('[data-close]').forEach(button=>button.onclick=()=>$('#'+button.dataset.close).close());
  $('#finish-day').onclick=finishRoutineDay;$('#finish-tasks-day').onclick=finishTaskDay;$('#export-button').onclick=$('#history-export').onclick=exportCSV;
  window.addEventListener('focus',()=>{refreshCalendarDay();updateTimelineNow();refreshFromCloud();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flushScheduledLocalSave();else{refreshCalendarDay();updateTimelineNow();refreshFromCloud();}});
  window.addEventListener('pagehide',flushScheduledLocalSave);
  window.addEventListener('online',refreshFromCloud);
  window.setInterval(()=>{refreshCalendarDay();updateTimelineNow();refreshFromCloud();},60000);
  document.addEventListener('click',event=>{const button=event.target.closest('.category-row-toggle');if(!button)return;const row=button.closest('tr'),key=row?.dataset.categoryRowKey;if(!row||!key)return;const collapsed=!row.classList.contains('is-category-collapsed');row.classList.toggle('is-category-collapsed',collapsed);if(collapsed)collapsedCategoryRows.add(key);else collapsedCategoryRows.delete(key);button.setAttribute('aria-expanded',String(!collapsed));button.setAttribute('aria-label',`${collapsed?'Mostrar':'Ocultar'} categoria ${row.querySelector(':scope > th')?.textContent.replace(/[\u25b8▾]/g,'').trim()||''}`);button.querySelector('span').textContent=collapsed?'▸':'▾';});
  let domEnhanceFrame=0;
  const Observer=window.MutationObserver;
  const domEnhanceObserver=Observer?new Observer(()=>{
    if(domEnhanceFrame)return;
    domEnhanceFrame=window.requestAnimationFrame(()=>{
      domEnhanceFrame=0;
      domEnhanceObserver.disconnect();
      try{enhanceCollapsibleCategoryRows();enhanceAnnualMonthControls();}
      finally{domEnhanceObserver.observe(document.querySelector('main')||document.body,{childList:true,subtree:true});}
    });
  }):{observe(){},disconnect(){}};
  domEnhanceObserver.observe(document.querySelector('main')||document.body,{childList:true,subtree:true});
  const projectProgressObserver=Observer?new Observer(()=>{projectProgressObserver.disconnect();decorateProjectProgressModes();decorateRecurringStatuses();projectProgressObserver.observe($('#projects-content'),{childList:true,subtree:true});}):{observe(){},disconnect(){}};projectProgressObserver.observe($('#projects-content'),{childList:true,subtree:true});
  document.addEventListener('click',event=>{const button=event.target.closest('.annual-month-toggle');if(!button)return;event.preventDefault();event.stopPropagation();const view=button.dataset.annualMonthView,key=button.dataset.toggleAnnualMonth;annualHiddenMonths[view]?.has(key)?annualHiddenMonths[view].delete(key):annualHiddenMonths[view]?.add(key);enhanceAnnualMonthControls();});
  $('#anchor-month-grid').addEventListener('click',event=>{const header=event.target.closest('.monthly-week');if(!header)return;const match=header.className.match(/monthly-week-(\d+)/);if(!match)return;const [start]=monthWeekRange(getSelectedAnchorMonth(),Number(match[1]));setSelectedAnchorWeekDate(anchorDateKey(start));document.querySelector('.anchor-tab[data-anchor-view="week"]')?.click();});
  document.addEventListener('dragstart',event=>{const card=event.target.closest('[data-drag-occurrence]');if(card)window.__occurrenceDragDate=card.dataset.occurrenceStart||card.dataset.occurrenceDate||'';});
  document.addEventListener('dragend',()=>{window.__occurrenceDragDate='';});
  document.addEventListener('click',event=>{
    const card=event.target.closest('[data-app-project-occurrence]');if(!card)return;
    const occurrenceId=card.dataset.appOccurrenceId||'';
    openProjectOccurrence(card.dataset.appProjectId,card.dataset.appProjectOccurrence,occurrenceId,occurrenceId?{}:{date:card.dataset.appOccurrenceDate,expectedDate:card.dataset.appOccurrenceDate});
  });
  document.getElementById('storage-alert-close')?.addEventListener('click',()=>setStorageNotice(''));
  }

  return { bindNavigationEvents };
});
