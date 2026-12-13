/*
 * Movimentação de estudos entre mês, dia e semana do mês.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraStudiesActions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createStudiesActions(deps) {
    const {
      getState, getSelectedStudyMonth, setSelectedStudyMonth, getSelectedStudyWeekDate,
      setSelectedStudyWeekDate, actionMonth, monthWeekNumber, monthWeekMatches, monthWeekLabel,
      stamp, saveLocal, renderStudies, renderPlanner, toast, fmtDate,
    } = deps;

  function moveStudyToMonth(id,monthKey){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey))return;
    const study=getState().actions.find(entry=>entry.id===id&&!entry.deleted&&entry.study===true);if(!study||actionMonth(study)===monthKey)return;
    const [year,month]=monthKey.split('-').map(Number),lastDay=new Date(year,month,0).getDate();
    if(study.schedule==='date'){
      const day=Math.min(Number(study.scheduledDate?.slice(8,10))||1,lastDay);
      study.scheduledDate=`${monthKey}-${String(day).padStart(2,'0')}`;
    }else{
      study.scheduledMonth=monthKey;
      if(study.week&&Number(study.week)!==6){const weeks=Array.from({length:lastDay},(_,index)=>monthWeekNumber(`${monthKey}-${String(index+1).padStart(2,'0')}`));study.week=Math.min(Number(study.week),Math.max(...weeks));}
    }
    study.updatedAt=stamp();setSelectedStudyMonth(monthKey);saveLocal();renderStudies();renderPlanner();toast(`Estudo movido para ${fmtDate(`${monthKey}-01`,{month:'long',year:'numeric'})}.`);
  }
  function moveStudyToWeekDate(id,date){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    const study=getState().actions.find(entry=>entry.id===id&&!entry.deleted&&entry.study===true);if(!study)return;
    if(study.schedule==='date'&&study.scheduledDate===date&&!study.scheduledMonth&&!study.week)return;
    study.schedule='date';study.scheduledDate=date;study.scheduledMonth='';study.week=null;study.updatedAt=stamp();setSelectedStudyWeekDate(date);setSelectedStudyMonth(date.slice(0,7));
    saveLocal();renderStudies();renderPlanner();toast('Estudo movido para o dia escolhido.');
  }
  function moveStudyToMonthlyWeek(id,week){
    const study=getState().actions.find(entry=>entry.id===id&&!entry.deleted&&entry.study===true),targetWeek=Number(week);if(!study||!targetWeek)return;
    const [year,month]=getSelectedStudyMonth().split('-').map(Number),lastDay=new Date(year,month,0).getDate();
    const targetDay=Array.from({length:lastDay},(_,index)=>index+1).find(day=>monthWeekMatches(targetWeek,`${getSelectedStudyMonth()}-${String(day).padStart(2,'0')}`));
    if(!targetDay)return;
    const date=`${getSelectedStudyMonth()}-${String(targetDay).padStart(2,'0')}`;
    if(study.schedule==='date'&&study.scheduledDate===date)return;
    study.schedule='date';study.scheduledDate=date;study.scheduledMonth='';study.week=null;study.updatedAt=stamp();
    saveLocal();renderStudies();renderPlanner();toast(`Estudo movido para ${monthWeekLabel(targetWeek).toLowerCase()}.`);
  }

    return { moveStudyToMonth,
      moveStudyToWeekDate,
      moveStudyToMonthlyWeek };
  }

  return { createStudiesActions };
});
