/*
 * Ações de ações: foco, conclusão, movimentação e agendamento.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraActionsActions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createActionsActions(deps) {
    const {
      getState, getSelectedActionMonth, setSelectedActionMonth,
      getSelectedActionWeekDate, setSelectedActionWeekDate, setActiveActionId,
      $, isoToday, stamp, fmtDate, monthWeekNumber, monthWeekMatches, monthWeekLabel, actionMonth,
      openLeisureFocus, openActionDialog, renderActionFocus, toggleLeisureDone,
      syncLeisureSeriesCompletion, pushActionHistory, saveLocal, renderActions,
      renderStudies, renderLeisure, renderPlanner, toast,
    } = deps;

  function openActionFocus(id){
    const action=getState().actions.find(entry=>entry.id===id&&!entry.deleted);
    if(!action)return;
    if(action.leisure){openLeisureFocus(action.id);return;}
    if(action.study){openActionDialog(action.id,'',true);return;}
    setActiveActionId(id);renderActionFocus();if(!$('#action-focus-dialog').open)$('#action-focus-dialog').showModal();
  }
  function toggleAction(id){
    const action=getState().actions.find(entry=>entry.id===id&&!entry.deleted);if(!action)return;
    if(action.leisure){toggleLeisureDone(id);return;}
    const scroll=$('.action-month-board')?.scrollLeft,now=stamp();
    action.completed=!action.completed;action.completionChangedAt=now;action.completedAt=action.completed?isoToday():'';action.updatedAt=now;
    pushActionHistory(action,action.completed?'Concluída':'Reaberta',action.completed?'completed':'reopened',now);
    if(action.seasonOf)syncLeisureSeriesCompletion(action.seasonOf);
    saveLocal();renderActions();renderStudies();renderLeisure();if(scroll!==undefined&&$('.action-month-board'))$('.action-month-board').scrollLeft=scroll;renderPlanner();
    if($('#action-focus-dialog')?.open)renderActionFocus();
  }

  function moveActionToMonth(id,monthKey){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey))return;
    const action=getState().actions.find(entry=>entry.id===id&&!entry.deleted);
    if(!action||actionMonth(action)===monthKey)return;
    const [year,month]=monthKey.split('-').map(Number),lastDay=new Date(year,month,0).getDate();
    if(action.schedule==='date'){
      const day=Math.min(Number(action.scheduledDate?.slice(8,10))||1,lastDay);
      action.scheduledDate=`${monthKey}-${String(day).padStart(2,'0')}`;
    }else{
      action.scheduledMonth=monthKey;
      if(action.week&&Number(action.week)!==6){
        const weeks=Array.from({length:lastDay},(_,index)=>monthWeekNumber(`${monthKey}-${String(index+1).padStart(2,'0')}`));
        action.week=Math.min(Number(action.week),Math.max(...weeks));
      }
    }
    action.backlog=false;
    action.updatedAt=stamp();setSelectedActionMonth(monthKey);
    pushActionHistory(action,`Movida para ${fmtDate(`${monthKey}-01`,{month:'long',year:'numeric'})}`,'moved',action.updatedAt);
    saveLocal();renderActions();renderPlanner();
    if($('#action-focus-dialog')?.open)renderActionFocus();
    toast(`Ação movida para ${fmtDate(`${monthKey}-01`,{month:'long',year:'numeric'})}.`);
  }
  function moveActionToWeekDate(id,date){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    const action=getState().actions.find(entry=>entry.id===id&&!entry.deleted);if(!action)return;
    if(action.schedule==='date'&&action.scheduledDate===date&&!action.scheduledMonth&&!action.week)return;
    action.schedule='date';action.scheduledDate=date;action.scheduledMonth='';action.week=null;action.backlog=false;
    action.updatedAt=stamp();setSelectedActionWeekDate(date);setSelectedActionMonth(date.slice(0,7));
    pushActionHistory(action,`Movida para ${fmtDate(date,{day:'2-digit',month:'2-digit',year:'numeric'})}`,'moved',action.updatedAt);
    saveLocal();renderActions();renderPlanner();toast('Ação movida para a semana escolhida.');
  }
  function moveActionToMonthlyWeek(id,week){
    const action=getState().actions.find(entry=>entry.id===id&&!entry.deleted),targetWeek=Number(week);if(!action||!targetWeek)return;
    const [year,month]=getSelectedActionMonth().split('-').map(Number),lastDay=new Date(year,month,0).getDate();
    const targetDay=Array.from({length:lastDay},(_,index)=>index+1).find(day=>monthWeekMatches(targetWeek,`${getSelectedActionMonth()}-${String(day).padStart(2,'0')}`));
    if(!targetDay)return;
    const date=`${getSelectedActionMonth()}-${String(targetDay).padStart(2,'0')}`;
    if(action.schedule==='date'&&action.scheduledDate===date)return;
    action.schedule='date';action.scheduledDate=date;action.scheduledMonth='';action.week=null;action.backlog=false;action.updatedAt=stamp();
    pushActionHistory(action,`Movida para ${monthWeekLabel(targetWeek).toLowerCase()}`,'moved',action.updatedAt);
    saveLocal();renderActions();renderPlanner();toast(`Ação movida para ${monthWeekLabel(targetWeek).toLowerCase()}.`);
  }
  function scheduleActionItem(id){
    const action=getState().actions.find(entry=>entry.id===id&&!entry.deleted&&!entry.study&&!entry.leisure);
    if(!action)return;
    const input=$('#action-backlog-month'),monthKey=String(input?.value||getSelectedActionMonth()||isoToday().slice(0,7)).slice(0,7);
    if(!/^\d{4}-\d{2}$/.test(monthKey)){toast('Escolha um mês para agendar.');return;}
    const now=stamp();
    action.backlog=false;action.schedule='month';action.scheduledMonth=monthKey;action.scheduledDate='';action.week=null;action.dueDate='';action.updatedAt=now;
    pushActionHistory(action,`Agendada para ${fmtDate(`${monthKey}-01`,{month:'long',year:'numeric'})}`,'scheduled',now);
    setSelectedActionMonth(monthKey);saveLocal();renderActions();renderPlanner();
    if($('#action-focus-dialog')?.open)renderActionFocus();
    toast(`“${action.title}” agendada para ${fmtDate(`${monthKey}-01`,{month:'long',year:'numeric'})}.`);
  }

    return {
      openActionFocus,
      toggleAction,
      moveActionToMonth,
      moveActionToWeekDate,
      moveActionToMonthlyWeek,
      scheduleActionItem,
    };
  }

  return { createActionsActions };
});
