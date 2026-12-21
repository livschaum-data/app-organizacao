/*
 * Domínio de acontecimentos: recorrência, conclusão por data, atrasos e revisão.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraOccurrences = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createOccurrences(deps) {
    const {
      getState, getSelectedDate, getSelectedOccurrenceMonth, getReviewPeriod,
      safeDate, isoDateKey, isoToday, dateKeyOffset, monthWeekRange, monthWeekMatches,
      monthWeekPeriod, monthWeekLabel, fmtDate, WEEKDAYS,
    } = deps;

  function occurrenceCompletedKeys(item){return Array.isArray(item.completedDates)?item.completedDates:[];}
  function occurrenceInstanceCompleted(item,key){return Boolean(key)&&occurrenceCompletedKeys(item).includes(key);}
  function occurrenceCompletedOn(item,date){return occurrenceInstanceCompleted(item,occurrenceInstanceKey(item,date));}
  const DATE_KEY=/^\d{4}-\d{2}-\d{2}$/;
  function occurrenceIsDateKey(value){return DATE_KEY.test(String(value||''));}
  function occurrenceShiftDateKey(date,days){const cursor=safeDate(date);cursor.setDate(cursor.getDate()+Number(days||0));return isoDateKey(cursor);}
  function occurrenceCycleDuration(item){
    if(item.type!=='cycle'||!occurrenceIsDateKey(item.scheduledDate)||!occurrenceIsDateKey(item.scheduledEndDate)||item.scheduledEndDate<=item.scheduledDate)return 0;
    return Math.max(0,Math.round((safeDate(item.scheduledEndDate)-safeDate(item.scheduledDate))/86400000));
  }
  function occurrenceDateExceptions(item){
    return (Array.isArray(item.dateExceptions)?item.dateExceptions:[]).filter(exception=>exception&&occurrenceIsDateKey(exception.from)&&occurrenceIsDateKey(exception.to));
  }
  function occurrenceCycleException(item,from){return occurrenceDateExceptions(item).find(exception=>exception.from===from)||null;}
  function occurrenceCycleDefaultRange(item,from){return {key:from,start:from,end:occurrenceShiftDateKey(from,occurrenceCycleDuration(item)),overridden:false};}
  function occurrenceCycleInstance(item,from){
    const fallback=occurrenceCycleDefaultRange(item,from),exception=occurrenceCycleException(item,from);
    if(!exception)return fallback;
    const start=exception.to,end=occurrenceIsDateKey(exception.end)&&exception.end>=start?exception.end:occurrenceShiftDateKey(start,occurrenceCycleDuration(item));
    return {key:from,start,end,overridden:true};
  }
  function occurrenceCycleInstanceForDate(item,date){
    if(item.type!=='cycle'||!occurrenceIsDateKey(date))return null;
    for(const exception of occurrenceDateExceptions(item)){
      const instance=occurrenceCycleInstance(item,exception.from);
      if(date>=instance.start&&date<=instance.end)return instance;
    }
    const duration=occurrenceCycleDuration(item);
    for(let offset=0;offset<=duration;offset++){
      const candidate=occurrenceShiftDateKey(date,-offset);
      if(!occurrenceRecurrenceStartsOn(item,candidate)||occurrenceCycleException(item,candidate))continue;
      const instance=occurrenceCycleInstance(item,candidate);
      if(date>=instance.start&&date<=instance.end)return instance;
    }
    return null;
  }
  function occurrenceCycleInstancesInRange(item,rangeStart,rangeEnd){
    if(item.type!=='cycle'||!occurrenceIsDateKey(rangeStart)||!occurrenceIsDateKey(rangeEnd)||rangeEnd<rangeStart)return [];
    const duration=occurrenceCycleDuration(item),instances=new Map(),exceptions=occurrenceDateExceptions(item);
    const add=instance=>{if(instance.end<rangeStart||instance.start>rangeEnd)return;const current=instances.get(instance.key);if(!current||(instance.overridden&&!current.overridden))instances.set(instance.key,instance);};
    for(const exception of exceptions)add(occurrenceCycleInstance(item,exception.from));
    const overridden=new Set(exceptions.map(exception=>exception.from)),scanStart=occurrenceShiftDateKey(rangeStart,-duration);
    for(let cursor=safeDate(scanStart),end=safeDate(rangeEnd);cursor<=end;cursor.setDate(cursor.getDate()+1)){
      const key=isoDateKey(cursor);
      if(overridden.has(key)||instances.has(key)||!occurrenceRecurrenceStartsOn(item,key))continue;
      add(occurrenceCycleInstance(item,key));
    }
    return [...instances.values()].sort((a,b)=>a.start.localeCompare(b.start)||a.key.localeCompare(b.key));
  }
  function occurrenceAfterCompletionDue(item){
    const history=(item.completionHistory||[]).filter(Boolean).sort(),last=history[history.length-1];
    if(!last&&!item.scheduledDate)return '';
    const due=safeDate(last||item.scheduledDate);
    if(last)due.setDate(due.getDate()+Math.max(1,Number(item.intervalDays)||1));
    return isoDateKey(due);
  }
  function occurrenceAnnualDateAllowed(item,date){
    if(item.scheduledDate&&date<item.scheduledDate)return false;
    if(item.startDate&&date<item.startDate)return false;
    if(item.endDate&&date>item.endDate)return false;
    return true;
  }
  function occurrenceLeadDays(item){return item.type==='birthday'?Math.max(0,Math.min(365,Number(item.leadDays)||0)):0;}
  function occurrenceBirthdayForDate(item,date=''){
    if(item.type!=='birthday'||!item.scheduledDate)return '';
    const ref=date||isoToday(),year=Number(ref.slice(0,4)),mmdd=item.scheduledDate.slice(5),lead=occurrenceLeadDays(item);
    for(const birthday of [`${year}-${mmdd}`,`${year+1}-${mmdd}`]){
      const start=dateKeyOffset(birthday,-lead);
      if(date>=start&&date<=birthday&&occurrenceAnnualDateAllowed(item,birthday))return birthday;
    }
    return '';
  }
  function occurrenceAppearsOn(item,date){
    if(item.deleted)return false;
    if(item.type==='birthday')return Boolean(occurrenceBirthdayForDate(item,date));
    return occurrenceIsScheduled(item,date);
  }
  function occurrenceViewDatesInMonth(item,monthKey){
    const [year,month]=monthKey.split('-').map(Number),length=new Date(year,month,0).getDate(),dates=[];
    for(let day=1;day<=length;day++){const date=`${monthKey}-${String(day).padStart(2,'0')}`;if(occurrenceAppearsOn(item,date))dates.push(date);}
    return dates;
  }
  function occurrenceVisibleOnDate(item,date){return date>=isoToday()||!item.consultative;}
  function occurrenceVisibleInMonth(item,monthKey){
    if(!item.consultative)return true;
    if(item.schedule==='month'&&!item.week)return monthKey>=isoToday().slice(0,7);
    return occurrenceViewDatesInMonth(item,monthKey).some(date=>occurrenceVisibleOnDate(item,date));
  }
  function occurrenceCycleStart(item,date){
    if(item.type!=='cycle'||!date)return date;
    const instance=occurrenceCycleInstanceForDate(item,date);
    return instance?instance.key:date;
  }
  function occurrenceInstanceKey(item,date=''){
    if(item.type==='birthday'){
      const key=date?occurrenceBirthdayForDate(item,date):`${isoToday().slice(0,4)}-${(item.scheduledDate||'').slice(5)}`;
      return key&&occurrenceAnnualDateAllowed(item,key)?key:'';
    }
    if(item.schedule==='date')return item.scheduledDate||'';
    if(item.schedule==='month')return item.scheduledMonth?`${item.scheduledMonth}${item.week?`-W${item.week}`:''}`:'';
    if(item.schedule==='recurrence'){
      if(item.recurrenceMode==='after-completion'){
        const due=occurrenceAfterCompletionDue(item);
        return due&&occurrenceIsScheduled(item,due)?due:'';
      }
      return item.type==='cycle'&&date?occurrenceCycleStart(item,date):(date||item.scheduledDate||'');
    }
    return '';
  }
  function occurrenceCardKey(item){
    if(item.consultative)return '';
    if(item.type==='birthday')return '';
    if(item.schedule==='date'||item.schedule==='month')return occurrenceInstanceKey(item);
    if(item.schedule==='recurrence'&&item.recurrenceMode==='after-completion')return occurrenceInstanceKey(item);
    return '';
  }
  function occurrenceLatestScheduledKey(item,referenceDate=isoToday()){
    const floor=safeDate(referenceDate);floor.setDate(floor.getDate()-366);
    if(item.type==='cycle'&&item.schedule==='recurrence'){
      const instances=occurrenceCycleInstancesInRange(item,isoDateKey(floor),referenceDate).filter(instance=>instance.start<=referenceDate);
      return instances.length?instances[instances.length-1].key:'';
    }
    for(let cursor=safeDate(referenceDate);cursor>=floor;cursor.setDate(cursor.getDate()-1)){
      const key=isoDateKey(cursor);if(occurrenceIsScheduled(item,key))return item.type==='cycle'?occurrenceCycleStart(item,key):key;
    }
    return '';
  }
  function occurrenceListKey(item){
    if(item.consultative)return '';
    if(item.type==='birthday'||item.schedule==='date'||item.schedule==='month')return occurrenceInstanceKey(item);
    if(item.schedule==='recurrence'){
      if(item.recurrenceMode==='after-completion')return occurrenceInstanceKey(item);
      if(item.recurrenceMode==='annual'){
        if(!item.scheduledDate)return '';
        const key=`${isoToday().slice(0,4)}-${item.scheduledDate.slice(5)}`;
        return key<=isoToday()&&occurrenceAnnualDateAllowed(item,key)?key:'';
      }
      return occurrenceLatestScheduledKey(item);
    }
    return '';
  }
  function occurrenceKeyIsFuture(key){
    if(!key)return false;
    if(/^\d{4}-\d{2}-\d{2}$/.test(key))return key>isoToday();
    if(/^\d{4}-\d{2}(-W\d)?$/.test(key))return key.slice(0,7)>isoToday().slice(0,7);
    return false;
  }
  function occurrenceStatusKind(item){
    if(item.consultative)return 'consultative';
    const key=occurrenceListKey(item);
    if(!key)return 'neutral';
    if(occurrenceInstanceCompleted(item,key))return 'completed';
    const statusDate=item.type==='cycle'&&item.schedule==='recurrence'?occurrenceCycleInstance(item,key).start:key;
    if(occurrenceKeyIsFuture(statusDate))return 'neutral';
    return 'pending';
  }
  function occurrenceFrequencyLabel(item){
    if(item.type==='birthday')return 'Anual';
    if(item.schedule==='date')return 'Única';
    if(item.schedule==='month')return 'Mensal';
    const mode=item.recurrenceMode||'every-week';
    if(mode==='annual')return 'Anual';
    if(mode==='month-weeks')return 'Semanas do mês';
    if(mode==='after-completion')return 'Após conclusão';
    if(mode==='after-date')return 'Após data';
    return 'Semanal';
  }
  function occurrenceNextDate(item){
    const today=isoToday();
    if(item.type==='birthday'){
      if(!item.scheduledDate)return '';
      for(let year=Number(today.slice(0,4));year<=Number(today.slice(0,4))+1;year++){
        const date=`${year}-${item.scheduledDate.slice(5)}`;
        if(date>=today&&occurrenceAnnualDateAllowed(item,date))return date;
      }
      return '';
    }
    if(item.schedule==='date'){
      if(!item.scheduledDate)return '';
      const end=item.scheduledEndDate||item.scheduledDate;
      if(today>=item.scheduledDate&&today<=end)return today;
      return item.scheduledDate>=today?item.scheduledDate:'';
    }
    if(item.schedule==='month'){
      if(!item.scheduledMonth)return '';
      if(item.scheduledMonth<today.slice(0,7))return '';
      if(!item.week)return `${item.scheduledMonth}-01`;
      return occurrenceDatesInMonth(item,item.scheduledMonth).find(date=>date>=today)||'';
    }
    if(item.schedule==='recurrence'){
      if(item.recurrenceMode==='after-completion'){
        const due=occurrenceInstanceKey(item);
        return due&&due>=today?due:'';
      }
      if(item.recurrenceMode==='annual'){
        if(!item.scheduledDate)return '';
        for(let year=Number(today.slice(0,4));year<=Number(today.slice(0,4))+1;year++){
          const date=`${year}-${item.scheduledDate.slice(5)}`;
          if(date>=today&&occurrenceAnnualDateAllowed(item,date))return date;
        }
        return '';
      }
      const limit=safeDate(today);limit.setDate(limit.getDate()+366);
      if(item.type==='cycle'){
        const instances=occurrenceCycleInstancesInRange(item,today,isoDateKey(limit));
        const next=instances.find(instance=>instance.start>=today);
        return next?next.start:'';
      }
      for(let cursor=safeDate(today);cursor<=limit;cursor.setDate(cursor.getDate()+1)){
        const date=isoDateKey(cursor);
        if(occurrenceIsScheduled(item,date))return date;
      }
    }
    return '';
  }
  function occurrenceOldestPendingDate(item){
    if(item.consultative)return '';
    const today=isoToday(),completed=key=>occurrenceInstanceCompleted(item,key);
    let oldest='';
    const consider=date=>{if(date&&date<today&&(!oldest||date<oldest))oldest=date;};
    if(item.type==='birthday'){
      if(!item.scheduledDate)return '';
      const date=`${Number(today.slice(0,4))}-${item.scheduledDate.slice(5)}`;
      if(occurrenceAnnualDateAllowed(item,date)&&!completed(date))consider(date);
      return oldest;
    }
    if(item.schedule==='date'){
      const due=item.scheduledEndDate||item.scheduledDate;
      if(due&&!completed(item.scheduledDate))consider(due);
      return oldest;
    }
    if(item.schedule==='month'){
      if(!item.scheduledMonth)return '';
      const key=occurrenceInstanceKey(item);
      let due='';
      if(item.week){const [,weekEnd]=monthWeekRange(item.scheduledMonth,item.week);due=isoDateKey(weekEnd);}
      else{const [year,month]=item.scheduledMonth.split('-').map(Number);due=isoDateKey(new Date(year,month,0));}
      if(!completed(key))consider(due);
      return oldest;
    }
    if(item.schedule==='recurrence'){
      if(item.recurrenceMode==='after-completion'){
        const due=occurrenceInstanceKey(item);
        if(due&&!completed(due))consider(due);
        return oldest;
      }
      if(item.recurrenceMode==='annual'){
        if(!item.scheduledDate)return '';
        const year=Number(today.slice(0,4));
        for(let y=year-1;y<=year;y++){
          const date=`${y}-${item.scheduledDate.slice(5)}`;
          if(occurrenceAnnualDateAllowed(item,date)&&!completed(date))consider(date);
        }
        return oldest;
      }
      if(item.type==='cycle'){
        const floor=safeDate(today);floor.setFullYear(floor.getFullYear()-5);
        const start=item.startDate?safeDate(item.startDate):(item.scheduledDate?safeDate(item.scheduledDate):new Date(floor.getTime()));
        const instances=occurrenceCycleInstancesInRange(item,isoDateKey(start<floor?floor:start),today);
        const pending=instances.find(instance=>instance.start<today&&!completed(instance.key));
        return pending?pending.start:'';
      }
      const floor=safeDate(today);floor.setFullYear(floor.getFullYear()-5);
      const start=item.startDate?safeDate(item.startDate):(item.scheduledDate?safeDate(item.scheduledDate):new Date(floor.getTime()));
      const cursor=start<floor?new Date(floor.getTime()):start,end=safeDate(today);
      for(;cursor<end;cursor.setDate(cursor.getDate()+1)){
        const date=isoDateKey(cursor);
        if(!occurrenceIsScheduled(item,date))continue;
        if(!completed(date))consider(date);
      }
    }
    return oldest;
  }
  function occurrenceOverdueInstances(date=getSelectedDate()){
    const cutoff=date<isoToday()?date:isoToday(),end=safeDate(cutoff),instances=[];
    const push=(item,key,display)=>instances.push({item,key,date:display||key});
    for(const item of getState().occurrences){
      if(item.deleted||item.consultative)continue;
      if(item.type==='birthday'){
        if(!item.scheduledDate)continue;
        const key=`${cutoff.slice(0,4)}-${item.scheduledDate.slice(5)}`;
        if(key<cutoff&&occurrenceAnnualDateAllowed(item,key)&&!occurrenceInstanceCompleted(item,key))push(item,key,key);
        continue;
      }
      if(item.schedule==='date'){
        const lastDate=item.scheduledEndDate||item.scheduledDate;
        if(!lastDate||lastDate>=cutoff)continue;
        if(!occurrenceInstanceCompleted(item,item.scheduledDate))push(item,item.scheduledDate,lastDate);
        continue;
      }
      if(item.schedule==='month'){
        if(!item.scheduledMonth)continue;
        const key=occurrenceInstanceKey(item);
        let due='';
        if(item.week){const [,weekEnd]=monthWeekRange(item.scheduledMonth,item.week);due=isoDateKey(weekEnd);}
        else{const [year,month]=item.scheduledMonth.split('-').map(Number);due=isoDateKey(new Date(year,month,0));}
        if(due<cutoff&&!occurrenceInstanceCompleted(item,key))push(item,key,due);
        continue;
      }
      if(item.schedule==='recurrence'){
        if(item.recurrenceMode==='after-completion'){
          const due=occurrenceInstanceKey(item);
          if(due&&due<cutoff&&!occurrenceInstanceCompleted(item,due))push(item,due,due);
          continue;
        }
        if(item.recurrenceMode==='annual'){
          if(!item.scheduledDate)continue;
          const key=`${cutoff.slice(0,4)}-${item.scheduledDate.slice(5)}`;
          if(key<cutoff&&occurrenceAnnualDateAllowed(item,key)&&!occurrenceInstanceCompleted(item,key))push(item,key,key);
          continue;
        }
        if(item.type==='cycle'){
          const windowDays=Math.max(84,(Number(item.intervalDays)||1)*2);
          const floor=safeDate(cutoff);floor.setDate(floor.getDate()-windowDays);
          const start=item.startDate?safeDate(item.startDate):new Date(floor.getTime());
          const instances=occurrenceCycleInstancesInRange(item,isoDateKey(start<floor?floor:start),cutoff);
          for(const instance of instances){
            if(instance.start>=cutoff||occurrenceInstanceCompleted(item,instance.key))continue;
            push(item,instance.key,instance.start);
          }
          continue;
        }
        const windowDays=item.recurrenceMode==='after-date'?Math.max(84,(Number(item.intervalDays)||1)*2):84;
        const floor=safeDate(cutoff);floor.setDate(floor.getDate()-windowDays);
        const start=item.startDate?safeDate(item.startDate):new Date(floor.getTime());
        const cursor=start<floor?new Date(floor.getTime()):start;
        for(;cursor<end;cursor.setDate(cursor.getDate()+1)){
          const key=isoDateKey(cursor);
          if(!occurrenceIsScheduled(item,key))continue;
          if(!occurrenceInstanceCompleted(item,key))push(item,key,key);
        }
      }
    }
    return instances.sort((a,b)=>a.date.localeCompare(b.date)||a.item.title.localeCompare(b.item.title,'pt-BR'));
  }
  function occurrenceReviewRange(){
    const period=getReviewPeriod(),today=isoToday(),end=safeDate(today);end.setDate(end.getDate()-1);
    let start;
    if(period==='all'){
      const candidates=getState().occurrences.flatMap(item=>[item.scheduledDate,item.scheduledEndDate,item.startDate,item.endDate,(item.createdAt||'').slice(0,10),...(item.completionHistory||[]),...(item.dateExceptions||[]).flatMap(exception=>[exception?.from,exception?.to,exception?.end])]).filter(Boolean).sort();
      start=safeDate(candidates[0]||today);
      const floor=new Date(end);floor.setFullYear(floor.getFullYear()-5);if(start<floor)start=floor;
    }else{start=new Date(end);start.setDate(start.getDate()-(Number(period)||90)+1);}
    return {start:isoDateKey(start),end:isoDateKey(end)};
  }
  function occurrenceReviewInstances(){
    const {start,end}=occurrenceReviewRange(),instances=[],within=date=>date>=start&&date<=end;
    const push=(item,key,date,status,extra={})=>instances.push({item,key,date,status,...extra});
    for(const item of getState().occurrences){
      if(item.deleted||item.consultative)continue;
      const statusOf=key=>occurrenceInstanceCompleted(item,key)?'completed':'pending';
      if(item.type==='birthday'){
        if(!item.scheduledDate)continue;
        for(let year=Number(start.slice(0,4));year<=Number(end.slice(0,4));year++){
          const date=`${year}-${item.scheduledDate.slice(5)}`;if(within(date)&&occurrenceAnnualDateAllowed(item,date))push(item,date,date,statusOf(date));
        }
        continue;
      }
      if(item.schedule==='date'){
        const date=item.scheduledDate;if(date&&within(date))push(item,date,date,statusOf(date));
        continue;
      }
      if(item.schedule==='month'){
        if(!item.scheduledMonth)continue;
        const key=occurrenceInstanceKey(item);
        let due='';
        if(item.week){const [,weekEnd]=monthWeekRange(item.scheduledMonth,item.week);due=isoDateKey(weekEnd);}
        else{const [year,month]=item.scheduledMonth.split('-').map(Number);due=isoDateKey(new Date(year,month,0));}
        if(within(due))push(item,key,due,statusOf(key));
        continue;
      }
      if(item.schedule==='recurrence'){
        if(item.recurrenceMode==='after-completion'){
          for(const date of (item.completionHistory||[])){
            if(within(date)&&(!item.startDate||date>=item.startDate))push(item,date,date,'completed',{historical:true});
          }
          const due=occurrenceInstanceKey(item);
          if(due&&within(due))push(item,due,due,'pending');
          continue;
        }
        if(item.recurrenceMode==='annual'){
          if(!item.scheduledDate)continue;
          for(let year=Number(start.slice(0,4));year<=Number(end.slice(0,4));year++){
            const date=`${year}-${item.scheduledDate.slice(5)}`;if(within(date)&&occurrenceAnnualDateAllowed(item,date))push(item,date,date,statusOf(date));
          }
          continue;
        }
        if(item.type==='cycle'){
          for(const instance of occurrenceCycleInstancesInRange(item,start,end)){
            push(item,instance.key,instance.start,statusOf(instance.key),instance.end!==instance.start?{endDate:instance.end}:{});
          }
          continue;
        }
        const endDate=safeDate(end),cursor=safeDate(start);
        if(item.startDate){const itemStart=safeDate(item.startDate);if(itemStart>cursor)cursor.setTime(itemStart.getTime());}
        for(;cursor<=endDate;cursor.setDate(cursor.getDate()+1)){
          const date=isoDateKey(cursor);
          if(!occurrenceIsScheduled(item,date))continue;
          push(item,date,date,statusOf(date));
        }
      }
    }
    return instances.sort((a,b)=>b.date.localeCompare(a.date)||a.item.title.localeCompare(b.item.title,'pt-BR'));
  }
  function occurrenceRecurrenceStartsOn(item,date){
    if(item.startDate&&date<item.startDate||item.endDate&&date>item.endDate||item.scheduledDate&&date<item.scheduledDate)return false;
    if(item.recurrenceMode==='annual'){const base=item.scheduledDate;if(!base||date<base||date.slice(5)!==base.slice(5))return false;return true;}
    if(item.recurrenceMode==='after-date'){
      if(!item.scheduledDate||date<item.scheduledDate)return false;const base=safeDate(item.scheduledDate),interval=Math.max(1,Number(item.intervalDays)||1),target=safeDate(base);while(target<safeDate(date))target.setDate(target.getDate()+interval);const targetKey=`${target.getFullYear()}-${String(target.getMonth()+1).padStart(2,'0')}-${String(target.getDate()).padStart(2,'0')}`;return date===targetKey;
    }
    if(item.recurrenceMode==='after-completion'){
      const history=(item.completionHistory||[]).filter(Boolean).sort(),last=history[history.length-1];if(!last&&!item.scheduledDate)return false;const due=safeDate(last||item.scheduledDate);if(last)due.setDate(due.getDate()+Math.max(1,Number(item.intervalDays)||1));const dueKey=`${due.getFullYear()}-${String(due.getMonth()+1).padStart(2,'0')}-${String(due.getDate()).padStart(2,'0')}`;return date===dueKey;
    }
    if(item.scheduledDate&&date===item.scheduledDate)return true;
    if(Array.isArray(item.monthWeeks)&&item.monthWeeks.length&&!item.monthWeeks.some(week=>monthWeekMatches(week,date)))return false;
    return (item.weekdays||[]).includes(safeDate(date).getDay());
  }
  function occurrenceIsScheduled(item,date){
    if(item.deleted)return false;
    if(item.type==='cycle'&&item.schedule==='recurrence')return Boolean(occurrenceCycleInstanceForDate(item,date));
    if(item.schedule==='recurrence'&&item.startDate&&date<item.startDate)return false;
    if(item.schedule==='recurrence'&&item.endDate&&date>item.endDate)return false;
    if((item.dateExceptions||[]).some(exception=>exception.to===date))return true;
    if((item.dateExceptions||[]).some(exception=>exception.from===date))return false;
    if(item.type==='birthday')return Boolean(item.scheduledDate)&&item.scheduledDate.slice(5)===date.slice(5)&&(!item.startDate||date>=item.startDate)&&(!item.endDate||date<=item.endDate)&&occurrenceAnnualDateAllowed(item,date);
    if(item.schedule==='date')return Boolean(item.scheduledDate)&&date>=item.scheduledDate&&date<=(item.scheduledEndDate||item.scheduledDate);
    if(item.schedule==='month')return Boolean(item.week)&&item.scheduledMonth===monthWeekPeriod(date).monthKey&&monthWeekMatches(item.week,date);
    if(item.schedule!=='recurrence'||!['reminder','cycle'].includes(item.type))return false;
    return occurrenceRecurrenceStartsOn(item,date);
  }
  function occurrenceDatesInMonth(item,monthKey){
    const [year,month]=monthKey.split('-').map(Number),length=new Date(year,month,0).getDate(),dates=[];
    for(let day=1;day<=length;day++){const date=`${monthKey}-${String(day).padStart(2,'0')}`;if(occurrenceIsScheduled(item,date))dates.push(date);}
    return dates;
  }
  function occurrenceMonth(item,year=Number(getSelectedOccurrenceMonth().slice(0,4))){
    if(item.type==='birthday'&&item.scheduledDate)return `${year}-${item.scheduledDate.slice(5,7)}`;
    if(item.schedule==='date')return item.scheduledDate?.slice(0,7)||'';
    return item.schedule==='month'?item.scheduledMonth||'':'';
  }
  function occurrenceScheduleLabel(item){
    if(item.type==='birthday'&&item.scheduledDate)return `Todo ano em ${fmtDate(item.scheduledDate,{day:'numeric',month:'long'})}${occurrenceLeadDays(item)?` · ${occurrenceLeadDays(item)} dias antes`:''}`;
    if(item.schedule==='date'&&item.scheduledDate){const start=fmtDate(item.scheduledDate,{day:'numeric',month:'short',year:'numeric'});return item.scheduledEndDate&&item.scheduledEndDate!==item.scheduledDate?`${start} a ${fmtDate(item.scheduledEndDate,{day:'numeric',month:'short',year:'numeric'})}`:start;}
    if(item.schedule==='month')return `${item.week?`${monthWeekLabel(item.week)} · `:''}${fmtDate(`${item.scheduledMonth}-01`,{month:'long',year:'numeric'})}`;
    if(item.recurrenceMode==='annual')return `Anual · ${item.scheduledDate?fmtDate(item.scheduledDate,{day:'numeric',month:'long'}):'sem data agendada'}`;
    if(item.recurrenceMode==='after-date')return `${item.intervalDays||1} ${Number(item.intervalDays)===1?'dia':'dias'} após a data agendada`;
    if(item.recurrenceMode==='after-completion')return `${item.intervalDays||1} ${Number(item.intervalDays)===1?'dia':'dias'} após a conclusão`;
    const days=(item.weekdays||[]).map(day=>WEEKDAYS[day]).join(', '),weeks=item.monthWeeks?.length?` · ${item.monthWeeks.map(week=>monthWeekLabel(week).toLowerCase()).join(', ')}`:'';
    return `${days||'Sem dias'}${weeks}`;
  }
  function occurrenceFrequencyKind(item){
    if(item.type==='birthday')return 'annual';
    if(item.schedule!=='recurrence')return 'none';
    return item.recurrenceMode||'every-week';
  }

    return {
      occurrenceCompletedKeys,
      occurrenceInstanceCompleted,
      occurrenceCompletedOn,
      occurrenceAfterCompletionDue,
      occurrenceAnnualDateAllowed,
      occurrenceLeadDays,
      occurrenceBirthdayForDate,
      occurrenceAppearsOn,
      occurrenceViewDatesInMonth,
      occurrenceVisibleOnDate,
      occurrenceVisibleInMonth,
      occurrenceCycleStart,
      occurrenceCycleDuration,
      occurrenceCycleInstance,
      occurrenceCycleDefaultRange,
      occurrenceCycleInstancesInRange,
      occurrenceInstanceKey,
      occurrenceCardKey,
      occurrenceLatestScheduledKey,
      occurrenceListKey,
      occurrenceKeyIsFuture,
      occurrenceStatusKind,
      occurrenceFrequencyLabel,
      occurrenceNextDate,
      occurrenceOldestPendingDate,
      occurrenceOverdueInstances,
      occurrenceReviewRange,
      occurrenceReviewInstances,
      occurrenceRecurrenceStartsOn,
      occurrenceIsScheduled,
      occurrenceDatesInMonth,
      occurrenceMonth,
      occurrenceScheduleLabel,
      occurrenceFrequencyKind,
    };
  }

  return { createOccurrences };
});
