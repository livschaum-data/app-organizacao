/*
 * Orquestração de renderização, navegação e estado de tela.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraRenderOrchestrator = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createRenderOrchestrator(deps) {
    const {
      getState, getCurrentSection, setCurrentSection, getSelectedDateValue, setSelectedDateValue,
      getSelectedWeekDate, setSelectedWeekDate, getSelectedTaskWeekDate,
      setSelectedTaskWeekDate, getSelectedActionWeekDate, setSelectedActionWeekDate,
      getActionView, setActionView, getActiveOccurrenceId, setActiveOccurrenceId,
      getActiveOccurrenceDate, setActiveOccurrenceDate, getActiveOccurrenceKey,
      setActiveOccurrenceKey, getRenderedCalendarDate, setRenderedCalendarDate,
      $, $$, isoToday, safeDate, stamp, ensureDay, ensureTaskDay, saveLocal,
      restoreHorizontalScroll, applyMenuLayout, applyMenuIcons,
      renderFocusRoutine, renderTaskFocus, renderActionFocus, renderLeisureFocus,
      renderOccurrenceFocus, renderDay, renderManage, renderHistory, renderTasks,
      renderTaskReview, renderPlanner, renderWeekly, renderMonthly, renderRegistries,
      renderTaskWeekly, renderTaskMonthly, renderTaskAnnual, renderTaskCalendar,
      renderSummaryWorkspace, renderSummary, renderAnchors, renderActions, renderStudies,
      renderLeisure, renderProjects, renderOccurrences, renderSettings, renderTimeline,
    } = deps;

  function renderOpenDialogs(){
    if($('#routine-focus-dialog').open)renderFocusRoutine();
    if($('#task-focus-dialog').open)renderTaskFocus();
    if($('#action-focus-dialog')?.open)renderActionFocus();
    if($('#leisure-focus-dialog')?.open)renderLeisureFocus();
  }
  function renderAll(){
    applyMenuLayout();applyMenuIcons();
    renderDay();renderManage();renderHistory();renderTasks();renderTaskReview();renderPlanner();renderWeekly();renderMonthly();renderRegistries();renderTaskWeekly();renderTaskMonthly();renderTaskAnnual();renderTaskCalendar();renderSummaryWorkspace();renderAnchors();renderActions();renderStudies();renderLeisure();renderProjects();renderOccurrences();
    renderOpenDialogs();
  }
  function renderCurrentSection(){
    applyMenuLayout();applyMenuIcons();
    if(getCurrentSection()==='timeline')renderTimeline();
    else if(getCurrentSection()==='planner'||getCurrentSection()==='planner-secondary')renderPlanner();
    else if(getCurrentSection()==='weekly')renderWeekly();
    else if(getCurrentSection()==='monthly')renderMonthly();
    else if(getCurrentSection()==='summary')renderSummaryWorkspace();
    else if(getCurrentSection()==='registries')renderRegistries();
    else if(getCurrentSection()==='routines'){renderDay();renderManage();renderHistory();}
    else if(getCurrentSection()==='anchors')renderAnchors();
    else if(getCurrentSection()==='tasks'){renderTasks();renderTaskReview();renderTaskWeekly();renderTaskMonthly();renderTaskAnnual();renderTaskCalendar();}
    else if(getCurrentSection()==='occurrences')renderOccurrences();
    else if(getCurrentSection()==='actions')renderActions();
    else if(getCurrentSection()==='projects')renderProjects();
    else if(getCurrentSection()==='studies')renderStudies();
    else if(getCurrentSection()==='leisure')renderLeisure();
    else if(getCurrentSection()==='settings')renderSettings();
    else renderAll();
    renderOpenDialogs();
  }
  function render(options={}) { if(options.all)renderAll();else renderCurrentSection(); }
  function setSection(section){
    setCurrentSection(section);
    $$('.workspace-view').forEach(view=>view.classList.toggle('active-workspace',view.id===`${section}-workspace`));
    $$('.sidebar-link').forEach(link=>{const active=link.dataset.section===section;link.classList.toggle('active',active);if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});
    renderCurrentSection();
    restoreHorizontalScroll();
    document.body.classList.remove('sidebar-open');updateSidebarToggle();
  }
  function openActionsWeek(date=getSelectedDateValue()){
    setSelectedActionWeekDate(date);setActionView('week');setSection('actions');
    window.scrollTo({top:0,behavior:'smooth'});
  }
  function updateSidebarToggle(){
    const mobile=window.matchMedia('(max-width:700px)').matches;
    const expanded=mobile?document.body.classList.contains('sidebar-open'):!document.body.classList.contains('sidebar-collapsed');
    const button=$('#sidebar-toggle');
    button.setAttribute('aria-expanded',String(expanded));
    button.setAttribute('aria-label',mobile?(expanded?'Fechar menu':'Abrir menu'):(expanded?'Recolher menu':'Expandir menu'));
  }
  function setView(view) {
    $$('#routines-workspace .tab').forEach(t=>t.classList.toggle('active',t.dataset.view===view));
    $$('#routines-workspace .view').forEach(v=>v.classList.toggle('active-view',v.id===`${view}-view`));
    $('#routines-open-tasks').classList.toggle('hidden',view!=='day');
    if(view==='history')renderHistory(); if(view==='manage')renderManage();
  }
  function setTaskView(view){
    $$('.task-tab').forEach(tab=>tab.classList.toggle('active',tab.dataset.taskView===view));
    $$('.task-view').forEach(section=>section.classList.toggle('active-view',section.id===`task-${view}-view`));
    $('#task-day-navigator').classList.toggle('hidden',view!=='day');
    $('#task-date-label').classList.toggle('hidden',view!=='day');
    $('#task-open-planner').classList.toggle('hidden',view!=='day');
    if(view==='history'||view==='manage')renderTasks();
    if(view==='week')renderTaskWeekly();
    if(view==='month')renderTaskMonthly();
    if(view==='annual')renderTaskAnnual();
    if(view==='calendar')renderTaskCalendar();
    if(view==='review')renderTaskReview();
  }
  function setSelectedDate(date) {
    if(!date)return; setSelectedDateValue(date);ensureDay(date);ensureTaskDay(date);saveLocal();renderDay();renderTasks();renderPlanner();renderWeekly();renderTaskWeekly();renderSummary();
  }
  function shiftSelectedDate(amount){
    const date=safeDate(getSelectedDateValue());date.setDate(date.getDate()+amount);
    setSelectedDate(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`);
  }
  function shiftWeek(amount){
    const date=safeDate(getSelectedWeekDate());date.setDate(date.getDate()+amount*7);
    setSelectedWeekDate(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`);
    renderWeekly();
  }
  function shiftTaskWeek(amount){
    const date=safeDate(getSelectedTaskWeekDate());date.setDate(date.getDate()+amount*7);
    setSelectedTaskWeekDate(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`);
    renderTaskWeekly();
  }
  function openOccurrenceFocus(id,date='',key=''){
    const item=getState().occurrences.find(entry=>entry.id===id&&!entry.deleted);
    if(!item)return;
    setActiveOccurrenceId(id);setActiveOccurrenceDate(date||'');setActiveOccurrenceKey(key||'');
    renderOccurrenceFocus();$('#occurrence-focus-dialog').showModal();
  }
  function openOccurrenceFocusFromElement(element,fallbackDate=''){
    openOccurrenceFocus(element.dataset.openOccurrence,element.dataset.occurrenceDate||fallbackDate,element.dataset.occurrenceKey||'');
  }
  function refreshCalendarDay(){if(getRenderedCalendarDate()!==isoToday()){setRenderedCalendarDate(isoToday());render();}}

    return {
      renderOpenDialogs,
      renderAll,
      renderCurrentSection,
      render,
      setSection,
      openActionsWeek,
      updateSidebarToggle,
      setView,
      setTaskView,
      setSelectedDate,
      shiftSelectedDate,
      shiftWeek,
      shiftTaskWeek,
      openOccurrenceFocus,
      openOccurrenceFocusFromElement,
      refreshCalendarDay,
    };
  }

  return { createRenderOrchestrator };
});
