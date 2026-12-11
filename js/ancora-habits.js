/*
 * Hábitos do Âncora: metas, quantidade, aderência e consistência 3m.
 * Recebe estado e resolução de progresso por injeção; não acessa DOM.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraHabits = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createHabits(deps) {
    const {
      isoToday, progressMonthLabel, progressMonthKeyValue, shiftProgressMonth,
      projectMonthKey, projectMonthClosed, resolveProgress, projectList,
    } = deps;

  function defaultHabitTarget(frequency){return frequency==='daily'?30:frequency==='weekly'?4:frequency==='biweekly'?2:1;}
  function habitTargetOf(task){const target=Number(task?.habitTarget);return Number.isFinite(target)&&target>0?Math.round(target):defaultHabitTarget(task?.frequency);}
  function taskIsQuantityHabit(task){return taskIsHabit(task)&&task?.habitTracking==='quantity';}
  function habitUnitOf(task){return String(task?.habitUnitLabel||'vezes').trim()||'vezes';}
  function habitQuantityTargetOf(task){const value=Number(task?.habitQuantityTarget);return Number.isFinite(value)&&value>0?value:1;}
  function habitQuantityPeriodOf(task){return ['day','week','month'].includes(task?.habitQuantityPeriod)?task.habitQuantityPeriod:'day';}
  function habitQuantityPeriodShort(task){const period=habitQuantityPeriodOf(task);return period==='day'?'dia':period==='week'?'semana':'mês';}
  function habitQuantityTargetLabel(task){return `${habitAmountLabel(habitQuantityTargetOf(task),habitUnitOf(task))}/${habitQuantityPeriodShort(task)}`;}
  function habitAmountValue(value){const number=Number(value);return Number.isFinite(number)?Math.max(0,number):0;}
  function habitAmountLabel(value,unit=''){const text=habitAmountValue(value).toLocaleString('pt-BR',{maximumFractionDigits:2});return unit?`${text} ${unit}`:text;}
  function habitQuantityAmount(task,date){const entries=(task?.occurrences||[]).filter(item=>String(item.date||'')===String(date||''));return entries.reduce((sum,item)=>sum+(item.amount!==undefined&&item.amount!==null?habitAmountValue(item.amount):item.result==='realized'?1:0),0);}
  function habitQuantityMonthAmount(task,monthKey){return (task?.occurrences||[]).filter(item=>String(item.date||'').startsWith(monthKey)).reduce((sum,item)=>sum+(item.amount!==undefined&&item.amount!==null?habitAmountValue(item.amount):item.result==='realized'?1:0),0);}
  function habitQuantityDaysInMonth(monthKey){const [year,month]=String(monthKey||isoToday().slice(0,7)).split('-').map(Number);return Number.isFinite(year)&&Number.isFinite(month)?new Date(year,month,0).getDate():31;}
  function habitQuantityDailyTarget(task,monthKey=isoToday().slice(0,7)){const target=habitQuantityTargetOf(task),period=habitQuantityPeriodOf(task);return period==='day'?target:period==='week'?target/7:target/habitQuantityDaysInMonth(monthKey);}
  function habitQuantityExpected(task,monthKey,activeDays){const target=habitQuantityTargetOf(task),period=habitQuantityPeriodOf(task);return period==='day'?target*activeDays:period==='week'?target*activeDays/7:target*activeDays/habitQuantityDaysInMonth(monthKey);}
  function habitQuantityWeekStats(task,dates){const list=Array.isArray(dates)?dates:[],amount=list.reduce((sum,date)=>sum+habitQuantityAmount(task,date),0),monthKey=String(list[0]||isoToday()).slice(0,7),target=habitQuantityTargetOf(task),period=habitQuantityPeriodOf(task),days=habitQuantityDaysInMonth(monthKey),expected=period==='day'?target*list.length:period==='week'?target:target*list.length/days;return{amount,expected,percent:expected>0?Math.min(100,amount/expected*100):null};}
  function taskTypeIsHabit(type){return /h[aá]bito/i.test(String(type||''));}
  function taskIsHabit(task){return taskTypeIsHabit(task?.type);}
  function activeHabits(){return projectList().flatMap(project=>project.tasks.filter(task=>!task.deleted&&taskIsHabit(task)&&task.status==='Em andamento').map(task=>({project,task}))).sort((a,b)=>String(a.task.code||'').localeCompare(String(b.task.code||''),'pt-BR',{numeric:true})||a.task.title.localeCompare(b.task.title,'pt-BR'));}
  function habitDoneOn(task,date){if(taskIsQuantityHabit(task))return habitQuantityAmount(task,date)>0;return (task.occurrences||[]).some(item=>item.date===date&&item.result==='realized');}
  function habitMonthStats(task,monthKey=isoToday().slice(0,7)){
    const current=isoToday().slice(0,7),target=habitTargetOf(task),quantity=taskIsQuantityHabit(task),unit=habitUnitOf(task),quantityTarget=habitQuantityTargetOf(task),quantityPeriod=habitQuantityPeriodOf(task);
    const empty={done:0,expected:0,expectedTotal:quantity?quantityTarget:target,percent:null,prorated:false,monthKey,quantity,unit,quantityTarget,quantityPeriod,dailyTarget:null,amount:0,expectedAmount:0};
    if(!taskIsHabit(task)||!/^\d{4}-\d{2}$/.test(monthKey))return empty;
    if(monthKey>current)return{...empty};
    const [year,month]=monthKey.split('-').map(Number),daysInMonth=new Date(year,month,0).getDate(),startDate=String(task.startDate||'').slice(0,10),startMonth=startDate?startDate.slice(0,7):'';
    const occurrenceMonths=(task.occurrences||[]).map(item=>String(item.date||'').slice(0,7)).filter(key=>/^\d{4}-\d{2}$/.test(key)).sort(),firstMonth=startMonth||occurrenceMonths[0]||'';
    if(firstMonth&&monthKey<firstMonth)return{...empty};
    if(monthKey<current&&!firstMonth)return{...empty};
    const startDay=startDate&&startDate.startsWith(monthKey)?Number(startDate.slice(8,10)):1;
    const activeDays=(()=>{if(monthKey===current){const todayDay=Number(isoToday().slice(8,10));return todayDay<startDay?0:todayDay-startDay+1;}return Math.max(0,daysInMonth-startDay+1);})();
    if(quantity){
      const amount=habitQuantityMonthAmount(task,monthKey);
      if(activeDays<=0)return{...empty,amount,quantity:true,unit,quantityTarget,quantityPeriod,dailyTarget:habitQuantityDailyTarget(task,monthKey),expectedAmount:0};
      const expectedAmount=habitQuantityExpected(task,monthKey,activeDays),percent=expectedAmount>0?Math.min(100,amount/expectedAmount*100):null;
      return{done:amount,expected:expectedAmount,expectedTotal:quantityTarget,percent,prorated:monthKey===current||startDay>1,monthKey,daysInMonth,elapsedDays:monthKey===current?activeDays:null,quantity:true,unit,quantityTarget,quantityPeriod,dailyTarget:habitQuantityDailyTarget(task,monthKey),amount,expectedAmount};
    }
    const done=new Set((task.occurrences||[]).filter(item=>item.result==='realized'&&String(item.date||'').startsWith(monthKey)).map(item=>item.date)).size;
    let expected=target,prorated=false,elapsedDays=null;
    if(monthKey===current){
      const today=isoToday(),todayDay=Number(today.slice(8,10));
      if(todayDay<startDay)return{...empty,done,prorated:true};
      elapsedDays=todayDay-startDay+1;
      expected=Math.round(target*elapsedDays/daysInMonth);
      prorated=true;
    }else if(startDay>1){
      const activeDaysInMonth=daysInMonth-startDay+1;
      expected=Math.round(target*activeDaysInMonth/daysInMonth);
      prorated=true;
    }
    return{done,expected,expectedTotal:target,percent:expected>0?Math.min(100,done/expected*100):null,prorated,monthKey,daysInMonth,elapsedDays,quantity:false,unit,quantityTarget,quantityPeriod,dailyTarget:null,amount:0,expectedAmount:0};
  }
  function habitProgress(task,monthKey=isoToday().slice(0,7)){return habitMonthStats(task,monthKey);}
  function habitHistoryPercent(task,monthKey){
    if(!taskIsHabit(task)||!/^\d{4}-\d{2}$/.test(monthKey)||monthKey>isoToday().slice(0,7))return null;
    return habitMonthStats(task,monthKey).percent;
  }
  function habitMonthDetail(stats,monthKey){
    if(stats.quantity){
      const label=progressMonthLabel(monthKey),amount=habitAmountLabel(stats.amount,stats.unit),expected=habitAmountLabel(stats.expectedAmount,stats.unit);
      if(stats.percent===null)return stats.prorated?'Hábito sem quantidade esperada até hoje.':'Hábito sem medição neste mês.';
      return stats.prorated?`Hábito — ${amount} de ${expected} até hoje (${label}).`:`Hábito — ${amount} de ${expected} em ${label}.`;
    }
    if(stats.percent===null)return stats.prorated?'Hábito sem marcações esperadas até hoje.':'Hábito sem medição neste mês.';
    const label=progressMonthLabel(monthKey);
    return stats.prorated?`Hábito — ${stats.done} de ${stats.expected} marcações até hoje (${label}).`:`Hábito — ${stats.done} de ${stats.expectedTotal} marcações em ${label}.`;
  }
  function habitConsistencyStats(task,endMonthKey=isoToday().slice(0,7)){
    const current=isoToday().slice(0,7),end=progressMonthKeyValue(endMonthKey)||current,windowEnd=end>current?current:end,months=[windowEnd,shiftProgressMonth(windowEnd,-1),shiftProgressMonth(windowEnd,-2)],weights=[3,2,1],parts=[];
    let weighted=0,totalWeight=0;
    for(let index=0;index<months.length;index++){
      const monthKey=months[index],period=projectMonthKey(monthKey);
      let value=null;
      if(monthKey===current&&!projectMonthClosed(current)){value=habitMonthStats(task,current).percent;}
      else value=resolveProgress(task,{mode:'history',period}).value;
      if(value===null)continue;
      const weight=weights[index];
      weighted+=value*weight;totalWeight+=weight;
      parts.push(`${progressMonthLabel(monthKey)}: ${Math.round(value)}% ×${weight}`);
    }
    const endLabel=progressMonthLabel(windowEnd);
    if(!totalWeight)return{percent:null,detail:`Hábito sem medição nos 3 meses até ${endLabel}.`,parts:[],monthsUsed:0,endMonthKey:windowEnd};
    return{percent:weighted/totalWeight,detail:`Consistência dos 3 meses até ${endLabel} (pesos 3/2/1): ${parts.join(' · ')}.`,parts,monthsUsed:parts.length,endMonthKey:windowEnd};
  }

    return {
      defaultHabitTarget,
      habitTargetOf,
      taskIsQuantityHabit,
      habitUnitOf,
      habitQuantityTargetOf,
      habitQuantityPeriodOf,
      habitQuantityPeriodShort,
      habitQuantityTargetLabel,
      habitAmountValue,
      habitAmountLabel,
      habitQuantityAmount,
      habitQuantityMonthAmount,
      habitQuantityDaysInMonth,
      habitQuantityDailyTarget,
      habitQuantityExpected,
      habitQuantityWeekStats,
      taskTypeIsHabit,
      taskIsHabit,
      activeHabits,
      habitDoneOn,
      habitMonthStats,
      habitProgress,
      habitHistoryPercent,
      habitMonthDetail,
      habitConsistencyStats,
    };
  }

  return { createHabits };
});
