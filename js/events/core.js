/*
 * Eventos centrais: navegação, datas, abas e notas.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraCoreEvents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function bindCoreEvents(deps) {
    const {
      getState, getSelectedDate, getSelectedWeekDate, getSelectedMonthlyMonth, $, $$,
      document, window, localStorage, SIDEBAR_KEY, isoToday, stamp, weekDates, setSection,
      setView, setTaskView, setSelectedDate, shiftSelectedDate, updateSidebarToggle,
      scheduleLocalSave, flushScheduledLocalSave, renderEntries, getTimelineView,
      setTimelineView, renderTimeline,
    } = deps;

  $$('.sidebar-link').forEach(link=>link.addEventListener('click',()=>setSection(link.dataset.section)));
  try{if(localStorage.getItem(SIDEBAR_KEY)==='true')document.body.classList.add('sidebar-collapsed');}catch{}
  updateSidebarToggle();
  $('#sidebar-toggle').onclick=()=>{
    if(window.matchMedia('(max-width:700px)').matches)document.body.classList.toggle('sidebar-open');
    else{const collapsed=document.body.classList.toggle('sidebar-collapsed');try{localStorage.setItem(SIDEBAR_KEY,String(collapsed));}catch{}}
    updateSidebarToggle();
  };
  $('#sidebar-scrim').onclick=()=>{document.body.classList.remove('sidebar-open');updateSidebarToggle();};
  window.matchMedia('(max-width:700px)').addEventListener('change',()=>{document.body.classList.remove('sidebar-open');updateSidebarToggle();});
  $('.brand').onclick=event=>{event.preventDefault();setSection('timeline');};
  $$('#routines-workspace .tab').forEach(tab=>tab.addEventListener('click',()=>setView(tab.dataset.view)));
  $$('.planner-daily-tab').forEach(tab=>tab.addEventListener('click',()=>{
    const view=tab.dataset.plannerView;
    $$('.planner-daily-tab').forEach(button=>button.classList.toggle('active',button===tab));
    $$('.planner-daily-panel').forEach(panel=>panel.classList.toggle('active-panel',panel.id===`planner-${view}-panel`));
    if(view==='entries')renderEntries();
  }));
  $$('.task-tab').forEach(tab=>tab.addEventListener('click',()=>setTaskView(tab.dataset.taskView)));
  $$('.timeline-view-tab').forEach(tab=>tab.addEventListener('click',()=>{setTimelineView(tab.dataset.timelineView==='week'?'week':'day');renderTimeline();}));
  const shiftTimeline = amount => {
    if((typeof getTimelineView==='function'?getTimelineView():'day')!=='week'){shiftSelectedDate(amount);return;}
    const date=new Date(`${getSelectedDate()}T12:00:00`);date.setDate(date.getDate()+amount*7);
    const next=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    setSelectedDate(next);
  };
  $('#prev-day').onclick=$('#planner-prev-day').onclick=$('#planner-secondary-prev-day').onclick=$('#task-prev-day').onclick=()=>shiftSelectedDate(-1);
  $('#next-day').onclick=$('#planner-next-day').onclick=$('#planner-secondary-next-day').onclick=$('#task-next-day').onclick=()=>shiftSelectedDate(1);
  $('#timeline-prev-day').onclick=()=>shiftTimeline(-1);
  $('#timeline-next-day').onclick=()=>shiftTimeline(1);
  $('#today-button').onclick=()=>setSelectedDate(isoToday());$('#selected-date').onchange=e=>setSelectedDate(e.target.value);
  $('#planner-today').onclick=()=>setSelectedDate(isoToday());$('#planner-date').onchange=e=>setSelectedDate(e.target.value);
  $('#timeline-today').onclick=()=>setSelectedDate(isoToday());$('#timeline-date').onchange=e=>setSelectedDate(e.target.value);
  $('#planner-secondary-today').onclick=()=>setSelectedDate(isoToday());$('#planner-secondary-date').onchange=e=>setSelectedDate(e.target.value);
  $('#routines-open-tasks').onclick=()=>{setSection('tasks');setTaskView('day');window.scrollTo({top:0,behavior:'smooth'});};
  $('#task-open-planner').onclick=()=>{setSection('routines');setView('day');window.scrollTo({top:0,behavior:'smooth'});};
  $('#planner-notes-input').addEventListener('input',event=>{
    getState().dayNotes[getSelectedDate()]={text:event.target.value,updatedAt:stamp()};
    scheduleLocalSave();
  });
  $('#planner-entries-input').addEventListener('input',event=>{
    getState().globalEntries={text:event.target.value,updatedAt:stamp()};
    scheduleLocalSave();
  });
  $('#weekly-notes-input').addEventListener('input',event=>{
    getState().weekNotes=getState().weekNotes||{};
    getState().weekNotes[weekDates(getSelectedWeekDate())[0]]={text:event.target.value,updatedAt:stamp()};
    scheduleLocalSave();
  });
  $('#monthly-notes-input').addEventListener('input',event=>{
    getState().monthNotes=getState().monthNotes||{};
    getState().monthNotes[getSelectedMonthlyMonth()]={text:event.target.value,updatedAt:stamp()};
    scheduleLocalSave();
  });
  $('#weekly-registry-input').addEventListener('input',event=>{
    getState().weekRegistries=getState().weekRegistries||{};
    getState().weekRegistries[weekDates(getSelectedWeekDate())[0]]={text:event.target.value,updatedAt:stamp()};
    scheduleLocalSave();
  });
  $('#monthly-registry-input').addEventListener('input',event=>{
    getState().monthRegistries=getState().monthRegistries||{};
    getState().monthRegistries[getSelectedMonthlyMonth()]={text:event.target.value,updatedAt:stamp()};
    scheduleLocalSave();
  });
  ['planner-notes-input','planner-entries-input','weekly-notes-input','monthly-notes-input','weekly-registry-input','monthly-registry-input'].forEach(id=>{
    const input=document.getElementById(id);
    if(input)input.addEventListener('change',flushScheduledLocalSave);
  });
  }

  return { bindCoreEvents };
});
