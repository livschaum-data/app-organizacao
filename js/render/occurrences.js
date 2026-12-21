/*
 * Componentes e telas de acontecimentos: foco, revisão, cartões, lista e calendário.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraOccurrencesRender = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createOccurrencesRender(deps) {
    const {
      getState, getActiveOccurrenceId, getActiveOccurrenceDate, getActiveOccurrenceKey,
      getOccurrenceListSort, $, $$, fmtDate, escapeHTML, multiSelectValues, isoToday,
      dateKeyOffset, WEEKDAYS, OCCURRENCE_TYPES, monthWeekLabel,
      occurrenceLatestScheduledKey, occurrenceInstanceKey, occurrenceInstanceCompleted,
      occurrenceBirthdayForDate, occurrenceKeyIsFuture, occurrenceReviewInstances,
      occurrenceFrequencyKind, occurrenceFrequencyLabel, occurrenceCardKey, occurrenceScheduleLabel, occurrenceMonth,
      occurrenceViewDatesInMonth, occurrenceVisibleOnDate, occurrenceAppearsOn,
      occurrenceAnnualDateAllowed, occurrenceLeadDays, occurrenceStatusKind,
      occurrenceListKey, occurrenceNextDate, occurrenceOldestPendingDate,
      occurrenceCycleInstance, occurrenceCycleInstancesInRange,
    } = deps;

  function occurrenceFocusKey(item,date=''){
    if(!date&&item.schedule==='recurrence'&&item.recurrenceMode!=='after-completion')return occurrenceLatestScheduledKey(item)||'';
    return occurrenceInstanceKey(item,date||'');
  }
  function occurrenceFocusMonthLabel(item,key){
    if(/^\d{4}-\d{2}(-W\d)?$/.test(key))return fmtDate(`${key.slice(0,7)}-01`,{month:'long',year:'numeric'});
    if(item.schedule==='month'&&item.scheduledMonth)return fmtDate(`${item.scheduledMonth}-01`,{month:'long',year:'numeric'});
    return '';
  }
  function occurrenceFocusScheduleLabel(item){
    if(item.schedule==='recurrence'&&['every-week','month-weeks'].includes(item.recurrenceMode||'every-week')){
      if((item.recurrenceMode||'every-week')==='month-weeks'){
        const weeks=(item.monthWeeks||[]).map(week=>monthWeekLabel(week).toLowerCase()).join(', ')||'sem semanas';
        return `Semanas específicas do mês · ${weeks}`;
      }
      const days=(item.weekdays||[]).map(day=>WEEKDAYS[day]).join(', ')||'sem dias';
      return `Todas as semanas · ${days}`;
    }
    return occurrenceScheduleLabel(item);
  }
  function renderOccurrenceFocus(){
    if(!getActiveOccurrenceId())return;
    const item=getState().occurrences.find(entry=>entry.id===getActiveOccurrenceId()&&!entry.deleted);
    if(!item){$('#occurrence-focus-dialog').close();return;}
    const kind=OCCURRENCE_TYPES[item.type]||OCCURRENCE_TYPES.reminder,key=getActiveOccurrenceKey()||occurrenceFocusKey(item,getActiveOccurrenceDate()||''),completed=Boolean(key)&&occurrenceInstanceCompleted(item,key),markable=!item.consultative&&Boolean(key),monthLabel=occurrenceFocusMonthLabel(item,key);
    const cycleInstance=item.type==='cycle'&&item.schedule==='recurrence'&&key&&typeof occurrenceCycleInstance==='function'?occurrenceCycleInstance(item,key):null;
    const birthdayDate=item.type==='birthday'?(getActiveOccurrenceDate()?occurrenceBirthdayForDate(item,getActiveOccurrenceDate()):key):'';
    const displayDate=cycleInstance?cycleInstance.start:birthdayDate||(getActiveOccurrenceDate()&&/^\d{4}-\d{2}-\d{2}$/.test(getActiveOccurrenceDate())?getActiveOccurrenceDate():(/^\d{4}-\d{2}-\d{2}$/.test(key)?key:''));
    const eyebrow=displayDate?fmtDate(displayDate).toLocaleUpperCase('pt-BR'):monthLabel?monthLabel.toLocaleUpperCase('pt-BR'):kind.label.toLocaleUpperCase('pt-BR');
    const statusDate=cycleInstance?cycleInstance.start:key;
    const statusClass=item.consultative?'consultative':completed?'done':markable?(occurrenceKeyIsFuture(statusDate)?'neutral':'pending'):'neutral',statusLabel=item.consultative?'Consultivo':completed?'Concluído':markable?(occurrenceKeyIsFuture(statusDate)?'—':'Pendente'):'—',scheduleLabel=occurrenceFocusScheduleLabel(item);
    $('#occurrence-focus-dialog').style.setProperty('--routine-color',item.color||'#5DFF5D');
    $('#occurrence-focus-date').textContent=eyebrow;
    $('#occurrence-focus-icon').textContent=item.icon||kind.icon;
    $('#occurrence-focus-name').textContent=item.title;
    $('#occurrence-focus-count').textContent=`${kind.label} · ${scheduleLabel}${item.consultative?' · Consultivo':''}`;
    $('#occurrence-focus-description').textContent=item.description||'';
    $('#occurrence-focus-description-section').classList.toggle('hidden',!item.description);
    const dataText=cycleInstance?`${fmtDate(cycleInstance.start,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}${cycleInstance.end!==cycleInstance.start?` a ${fmtDate(cycleInstance.end,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}`:''}`:displayDate?fmtDate(displayDate,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):monthLabel||scheduleLabel;
    const rows=[['Tipo',escapeHTML(kind.label)],[item.schedule==='recurrence'?'Frequência':'Agendamento',escapeHTML(scheduleLabel)],['Data',escapeHTML(dataText)],['Situação',`<span class="occurrence-status is-${statusClass}">${escapeHTML(statusLabel)}</span>`],['Criado em',item.createdAt?escapeHTML(fmtDate(item.createdAt,{day:'2-digit',month:'2-digit',year:'numeric'})):'—']];
    $('#occurrence-focus-details').innerHTML=rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
    const cycleSection=$('#occurrence-focus-cycle-dates');
    if(cycleSection){
      cycleSection.classList.toggle('hidden',!cycleInstance);
      if(cycleInstance){
        $('#occurrence-focus-cycle-start').value=cycleInstance.start;
        $('#occurrence-focus-cycle-end').value=cycleInstance.end;
        $('#occurrence-focus-cycle-reset').classList.toggle('hidden',!cycleInstance.overridden);
        $('#occurrence-focus-cycle-hint').textContent=cycleInstance.overridden?'Esta ocorrência está com datas próprias. As demais seguem a recorrência do ciclo.':'Ajuste as datas apenas desta ocorrência. As demais seguem a recorrência do ciclo.';
      }
    }
    $('#occurrence-focus-completion').classList.toggle('hidden',!markable);
    $('#occurrence-focus-complete').checked=completed;
    const hint=item.consultative?'Acontecimento consultivo: apenas aparece conforme a recorrência, sem marcação de conclusão.':item.schedule==='recurrence'&&item.recurrenceMode==='after-completion'?'A próxima ocorrência será calculada a partir da data de conclusão.':!markable?'Sem ocorrência pendente para concluir.':'';
    $('#occurrence-focus-hint').textContent=hint;$('#occurrence-focus-hint').classList.toggle('hidden',!hint);
    const notes=item.notes||'';
    $('#occurrence-focus-notes-section').classList.toggle('hidden',!notes);
    $('#occurrence-focus-notes').textContent=notes;
  }
  function renderOccurrenceReview(){
    const all=occurrenceReviewInstances(),types=multiSelectValues('#occurrence-review-type'),frequencies=multiSelectValues('#occurrence-review-frequency'),statuses=multiSelectValues('#occurrence-review-status'),search=($('#occurrence-review-search')?.value||'').trim().toLocaleLowerCase('pt-BR');
    const filtered=all.filter(({item,status:kind})=>(!types.length||types.includes(item.type))&&(!frequencies.length||frequencies.includes(occurrenceFrequencyKind(item)))&&(!statuses.length||statuses.includes(kind))&&(!search||[item.title,item.description,item.notes].some(value=>String(value||'').toLocaleLowerCase('pt-BR').includes(search))));
    const pending=all.filter(entry=>entry.status==='pending').length,completed=all.filter(entry=>entry.status==='completed').length;
    $('#occurrences-content').innerHTML=`<div class="task-review-summary occurrence-review-summary"><article><span>PENDENTES</span><strong>${pending}</strong></article><article><span>CONCLUÍDOS</span><strong>${completed}</strong></article><article><span>TOTAL</span><strong>${all.length}</strong></article></div><div class="task-review-list"></div>`;
    const groups=new Map();
    for(const entry of filtered){
      const title=String(entry.item.title||'').trim();
      if(!groups.has(title))groups.set(title,{title,records:new Map(),entries:[]});
      const group=groups.get(title);
      group.records.set(entry.item.id,entry.item);
      group.entries.push(entry);
    }
    const labels={pending:'Pendente',completed:'Concluído'};
    const list=[...groups.values()].sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')).map(group=>{
      const entries=group.entries.sort((a,b)=>b.date.localeCompare(a.date)),records=[...group.records.values()],primary=records[0],kind=OCCURRENCE_TYPES[primary.type]||OCCURRENCE_TYPES.reminder;
      const groupPending=entries.filter(entry=>entry.status==='pending').length,groupCompleted=entries.length-groupPending;
      const counts=`${groupPending?`<b class="is-pending">${groupPending} ${groupPending===1?'pendente':'pendentes'}</b>`:''}${groupCompleted?`<b class="is-completed">${groupCompleted} ${groupCompleted===1?'concluído':'concluídos'}</b>`:''}`;
      const typeLabels=[...new Set(records.map(record=>(OCCURRENCE_TYPES[record.type]||OCCURRENCE_TYPES.reminder).label))],scheduleText=occurrenceFocusScheduleLabel(primary);
      const detail=records.length>1?`${typeLabels.join(' / ')} · ${records.length} cadastros`:`${typeLabels[0]} · ${scheduleText}`;
      return `<details class="task-review-task-group" open><summary><span class="task-review-icon">${escapeHTML(primary.icon||kind.icon)}</span><span class="task-review-task-title"><strong>${escapeHTML(group.title)}</strong><small>${escapeHTML(detail)}</small></span><span class="task-review-task-counts">${counts}</span></summary><div class="task-review-occurrences">${entries.map(entry=>{
        const entryKind=OCCURRENCE_TYPES[entry.item.type]||OCCURRENCE_TYPES.reminder,recordHint=records.length>1?`<small>${escapeHTML(entryKind.label)} · ${escapeHTML(occurrenceFocusScheduleLabel(entry.item))}</small>`:'';
        const actions=entry.status==='pending'?`<button type="button" data-review-occurrence-action="complete" data-occurrence-id="${escapeHTML(entry.item.id)}" data-occurrence-key="${escapeHTML(entry.key)}" data-occurrence-date="${escapeHTML(entry.date)}">Concluir</button>`:entry.status==='completed'&&!entry.historical?`<button type="button" data-review-occurrence-action="reopen" data-occurrence-id="${escapeHTML(entry.item.id)}" data-occurrence-key="${escapeHTML(entry.key)}" data-occurrence-date="${escapeHTML(entry.date)}">Reabrir</button>`:'';
        const displayDate=entry.endDate&&entry.endDate!==entry.date?`${fmtDate(entry.date,{weekday:'short',day:'numeric',month:'short',year:'numeric'})} a ${fmtDate(entry.endDate,{weekday:'short',day:'numeric',month:'short',year:'numeric'})}`:fmtDate(entry.date,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
        return `<article class="task-review-occurrence is-${entry.status}"><div class="task-review-occurrence-date"><strong>${escapeHTML(displayDate)}</strong>${recordHint}${entry.historical?'<small>Concluído no histórico</small>':''}</div><span class="task-review-status is-${entry.status}">${labels[entry.status]}</span><div class="task-review-actions">${actions}<button type="button" data-review-occurrence-action="open" data-occurrence-id="${escapeHTML(entry.item.id)}" data-occurrence-key="${entry.historical?'':escapeHTML(entry.key)}" data-occurrence-date="${escapeHTML(entry.date)}">Abrir</button></div></article>`;
      }).join('')}</div></details>`;
    }).join('');
    $('.task-review-list',$('#occurrences-content')).innerHTML=list||'<div class="empty-state"><span>◉</span><h3>Nenhuma pendência encontrada</h3><p>Altere os filtros ou o período da revisão.</p></div>';
  }
  function occurrenceCard(item,referenceDate=''){
    const type=OCCURRENCE_TYPES[item.type]||OCCURRENCE_TYPES.reminder,key=occurrenceCardKey(item),completed=Boolean(key)&&occurrenceInstanceCompleted(item,key);
    const status=item.consultative?'<span class="occurrence-status is-consultative">Consultivo</span>':completed?'<span class="occurrence-status is-done">Concluído</span>':key&&!occurrenceKeyIsFuture(key)?'<span class="occurrence-status is-pending">Pendente</span>':'';
    const detail=`${item.schedule==='recurrence'?escapeHTML(occurrenceScheduleLabel(item)):''}${status?`${item.schedule==='recurrence'?' · ':''}${status}`:''}`;
    return `<div class="action-card occurrence-card${completed?' is-complete':''}" style="--action-color:${escapeHTML(item.color||'#5DFF5D')}"><button type="button" class="action-card-main" data-open-occurrence="${escapeHTML(item.id)}"${referenceDate?` data-occurrence-date="${escapeHTML(referenceDate)}"`:''}${key?` data-occurrence-key="${escapeHTML(key)}"`:''}><span class="action-card-title"><span class="action-card-mark">${escapeHTML(item.icon||type.icon)}</span><strong>${escapeHTML(item.title)}</strong></span>${detail?`<small>${detail}</small>`:''}</button></div>`;
  }
  function renderOccurrenceList(items){
    const search=$('#occurrence-filter-search').value.trim().toLocaleLowerCase('pt-BR'),types=multiSelectValues('#occurrence-filter-type'),schedules=multiSelectValues('#occurrence-filter-schedule'),statuses=multiSelectValues('#occurrence-filter-status'),month=$('#occurrence-filter-month').value;
    const filtered=items.filter(item=>{
      if(search&&![item.title,item.description,item.notes].some(value=>String(value||'').toLocaleLowerCase('pt-BR').includes(search)))return false;
      if(types.length&&!types.includes(item.type))return false;
      if(schedules.length&&!schedules.includes(item.type==='birthday'?'recurrence':item.schedule))return false;
      if(statuses.length&&!statuses.includes(occurrenceStatusKind(item)))return false;
      if(month&&!(item.schedule==='month'?occurrenceMonth(item,Number(month.slice(0,4)))===month:occurrenceViewDatesInMonth(item,month).some(date=>occurrenceVisibleOnDate(item,date))))return false;
      return true;
    });
    const meta=new Map();
    for(const item of filtered){const key=occurrenceListKey(item),completed=Boolean(key)&&occurrenceInstanceCompleted(item,key);meta.set(item.id,{key,completed,status:occurrenceStatusKind(item),frequency:occurrenceFrequencyLabel(item),next:occurrenceNextDate(item),oldest:occurrenceOldestPendingDate(item)});}
    const sortValue=(item,key)=>{const info=meta.get(item.id)||{};return ({title:item.title,type:OCCURRENCE_TYPES[item.type]?.label||'',frequency:info.frequency||'',schedule:item.type==='birthday'?item.scheduledDate?.slice(5)||'':item.scheduledDate||item.scheduledMonth||item.startDate||'',next:info.next||'9999-12-31',overdue:info.oldest||'9999-12-31',status:({pending:0,completed:1,consultative:2,neutral:3}[info.status]??4),created:(item.createdAt||'').slice(0,10)})[key]??'';};
    const multiplier=getOccurrenceListSort().dir==='desc'?-1:1,missing=value=>value==='9999-12-31';
    filtered.sort((a,b)=>{const left=sortValue(a,getOccurrenceListSort().key),right=sortValue(b,getOccurrenceListSort().key);if(missing(left)!==missing(right))return missing(left)?1:-1;const result=typeof left==='number'&&typeof right==='number'?left-right:String(left).localeCompare(String(right),'pt-BR',{numeric:true});return result*multiplier||a.title.localeCompare(b.title,'pt-BR');});
    const columns=[['title','Acontecimento'],['type','Tipo'],['frequency','Frequência'],['schedule','Agendamento'],['next','Próxima ocorrência'],['overdue','Vencida desde'],['status','Situação'],['created','Criação']],headers=columns.map(([key,label])=>{const active=getOccurrenceListSort().key===key,mark=active?(getOccurrenceListSort().dir==='asc'?'↑':'↓'):'↕';return `<th scope="col" aria-sort="${active?(getOccurrenceListSort().dir==='asc'?'ascending':'descending'):'none'}"><button type="button" class="record-sort-button${active?' is-sorted':''}" data-sort-occurrence="${key}">${label}<span class="record-sort-mark" aria-hidden="true">${mark}</span></button></th>`;}).join('');
    const rows=filtered.map(item=>{const kind=OCCURRENCE_TYPES[item.type]||OCCURRENCE_TYPES.reminder,info=meta.get(item.id),key=info.key,completed=info.status==='completed',status=info.status==='consultative'?'<span class="occurrence-status is-consultative">Consultivo</span>':info.status==='completed'?'<span class="occurrence-status is-done">Concluído</span>':info.status==='pending'?'<span class="occurrence-status is-pending">Pendente</span>':'<span class="occurrence-status is-neutral">—</span>',nextLabel=info.next?(item.schedule==='month'&&!item.week?fmtDate(info.next,{month:'short',year:'numeric'}):fmtDate(info.next,{day:'2-digit',month:'2-digit',year:'numeric'})):'—',overdueLabel=info.oldest?fmtDate(info.oldest,{day:'2-digit',month:'2-digit',year:'numeric'}):'—';return `<tr class="${completed?'is-complete':''}"><td><div class="action-list-title"><span>${escapeHTML(item.icon||kind.icon)}</span><button type="button" class="occurrence-list-link" data-open-occurrence="${escapeHTML(item.id)}"${key?` data-occurrence-key="${escapeHTML(key)}"`:''}><strong>${escapeHTML(item.title)}</strong>${item.description?`<small class="occurrence-list-description">${escapeHTML(item.description)}</small>`:''}</button></div></td><td><span class="occurrence-type occurrence-type-${escapeHTML(item.type)}">${escapeHTML(kind.label)}</span></td><td>${escapeHTML(info.frequency)}</td><td>${escapeHTML(occurrenceScheduleLabel(item))}</td><td>${escapeHTML(nextLabel)}</td><td>${info.oldest?`<span class="occurrence-late-date">${escapeHTML(overdueLabel)}</span>`:'—'}</td><td>${status}</td><td>${item.createdAt?escapeHTML(fmtDate(item.createdAt.slice(0,10),{day:'2-digit',month:'2-digit',year:'numeric'})):'—'}</td><td><button type="button" class="small-edit" data-edit-occurrence="${escapeHTML(item.id)}">Editar</button></td></tr>`;}).join('');
    $('#occurrences-content').innerHTML=`<p class="action-list-count">${filtered.length} ${filtered.length===1?'acontecimento encontrado':'acontecimentos encontrados'}</p><div class="action-list-scroll occurrence-list-scroll"><table class="action-list-table occurrence-list-table"><thead><tr>${headers}<th scope="col" aria-label="Ações"></th></tr></thead><tbody>${rows||'<tr><td colspan="9" class="action-list-empty">Nenhum acontecimento corresponde aos filtros.</td></tr>'}</tbody></table></div>`;
  }
  function renderOccurrenceCalendarCells(items,start,weeks,visibleMonth){
    const keyOf=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    const weekMarkup=[];
    for(let week=0;week<weeks;week++){
      const days=Array.from({length:7},(_,index)=>{const date=new Date(start);date.setDate(start.getDate()+week*7+index);return {date,key:keyOf(date)};});
      const segments=[];
      for(const item of items){
        if(item.schedule==='month')continue;
        if(item.type==='birthday'){
          if(!item.scheduledDate)continue;
          const lead=occurrenceLeadDays(item),weekStart=days[0].key,weekEnd=days[6].key,baseYear=Number(weekStart.slice(0,4));
          for(const birthday of [`${baseYear}-${item.scheduledDate.slice(5)}`,`${baseYear+1}-${item.scheduledDate.slice(5)}`]){
            if(!occurrenceAnnualDateAllowed(item,birthday))continue;
            const windowStart=dateKeyOffset(birthday,-lead);
            if(birthday<weekStart||windowStart>weekEnd)continue;
            let startKey=windowStart>weekStart?windowStart:weekStart,endKey=birthday<weekEnd?birthday:weekEnd;
            if(item.consultative&&startKey<isoToday())startKey=isoToday();
            if(startKey>endKey)continue;
            const first=days.findIndex(day=>day.key===startKey),last=days.findIndex(day=>day.key===endKey);
            if(first>=0&&last>=first)segments.push({item,start:first,end:last});
          }
          continue;
        }
        if(item.type==='cycle'&&item.schedule==='recurrence'){
          const weekStart=days[0].key,weekEnd=days[6].key,instances=typeof occurrenceCycleInstancesInRange==='function'?occurrenceCycleInstancesInRange(item,weekStart,weekEnd):[];
          for(const instance of instances){
            let startKey=instance.start>weekStart?instance.start:weekStart,endKey=instance.end<weekEnd?instance.end:weekEnd;
            if(item.consultative&&startKey<isoToday())startKey=isoToday();
            if(startKey>endKey)continue;
            const first=days.findIndex(day=>day.key===startKey),last=days.findLastIndex(day=>day.key===endKey);
            if(first>=0&&last>=first)segments.push({item,start:first,end:last,instance});
          }
          continue;
        }
        if(item.schedule==='date'&&item.scheduledDate&&item.scheduledEndDate&&item.scheduledEndDate>item.scheduledDate){
          const minKey=item.consultative?isoToday():'',first=days.findIndex(day=>day.key>=item.scheduledDate&&day.key<=item.scheduledEndDate&&(!minKey||day.key>=minKey)),last=days.findLastIndex(day=>day.key>=item.scheduledDate&&day.key<=item.scheduledEndDate);
          if(first>=0)segments.push({item,start:first,end:last});
        }else days.forEach((day,index)=>{if(occurrenceAppearsOn(item,day.key)&&occurrenceVisibleOnDate(item,day.key))segments.push({item,start:index,end:index});});
      }
      segments.sort((a,b)=>a.start-b.start||(b.end-b.start)-(a.end-a.start)||a.item.title.localeCompare(b.item.title,'pt-BR'));
      const lanes=[];
      for(const segment of segments){let lane=lanes.findIndex(occupied=>Array.from({length:segment.end-segment.start+1},(_,offset)=>!occupied[segment.start+offset]).every(Boolean));if(lane<0){lane=lanes.length;lanes.push(Array(7).fill(false));}for(let index=segment.start;index<=segment.end;index++)lanes[lane][index]=true;segment.lane=lane;}
      for(let dayIndex=0;dayIndex<7;dayIndex++){
        const {date,key}=days[dayIndex],slots=Array.from({length:lanes.length},(_,lane)=>{
          const segment=segments.find(entry=>entry.lane===lane&&entry.start===dayIndex);
          if(segment){const {item,instance}=segment,kind=OCCURRENCE_TYPES[item.type]||OCCURRENCE_TYPES.reminder,span=segment.end-segment.start+1,width=`calc(${span*100}% + ${(span-1)*13}px)`,cardDate=instance?instance.start:days[dayIndex].key,key=instance?instance.key:occurrenceInstanceKey(item,days[dayIndex].key),completed=occurrenceInstanceCompleted(item,key),statusText=[completed?'Concluído':'',item.consultative?'Consultivo':''].filter(Boolean).join(' · ');return `<div class="action-calendar-item occurrence-calendar-item occurrence-calendar-range${completed?' is-complete':''}" draggable="true" data-drag-occurrence="${escapeHTML(item.id)}" data-occurrence-date="${escapeHTML(cardDate)}"${instance?` data-occurrence-start="${escapeHTML(instance.start)}"`:''} style="--action-color:${escapeHTML(item.color||'#5DFF5D')};width:${width}"><button type="button" class="occurrence-calendar-main" data-open-occurrence="${escapeHTML(item.id)}" data-occurrence-date="${escapeHTML(cardDate)}" data-occurrence-key="${escapeHTML(key)}"><span>${escapeHTML(item.icon||kind.icon)}</span><span class="occurrence-calendar-copy"><span class="occurrence-calendar-title">${escapeHTML(item.title)}</span>${statusText?`<small>${escapeHTML(statusText)}</small>`:''}</span></button></div>`;}
          return `<span class="occurrence-calendar-slot${segments.some(entry=>entry.lane===lane&&entry.start<dayIndex&&entry.end>=dayIndex)?' is-continuation':''}" aria-hidden="true"></span>`;
        }).join('');
        weekMarkup.push(`<div class="action-calendar-day occurrence-calendar-day${date.getMonth()!==visibleMonth-1?' is-outside':''}${key===isoToday()?' is-today':''}" data-occurrence-calendar-date="${key}"><div class="action-calendar-day-head"><span>${date.getDate()}</span><button type="button" data-add-occurrence-date="${key}" aria-label="Adicionar acontecimento em ${escapeHTML(fmtDate(key))}">＋</button></div><div class="action-calendar-items occurrence-calendar-items">${slots}</div></div>`);
      }
    }
    return weekMarkup.join('');
  }

    return {
      occurrenceFocusKey,
      occurrenceFocusMonthLabel,
      occurrenceFocusScheduleLabel,
      renderOccurrenceFocus,
      renderOccurrenceReview,
      occurrenceCard,
      renderOccurrenceList,
      renderOccurrenceCalendarCells,
    };
  }

  return { createOccurrencesRender };
});
