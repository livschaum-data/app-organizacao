/*
 * Planner: cronograma, visão diária, semanal, mensal e grupos.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraPlannerRender = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createPlannerRender(deps) {
    const {
      getState, getSelectedDate, getSelectedWeekDate, getTimelineView, getSelectedWeeklyView,
      getSelectedMonthlyMonth, getSelectedMonthlyView, getRenderedNotesDate, setRenderedNotesDate,
      $, $$, isoToday, safeDate, fmtDate,
      escapeHTML, weekDates, monthlyWeeksFor, monthWeekLabel, monthWeekNumber, monthWeekRange,
      plannerHeadingInk, WEEKDAYS, AREA_ICONS, OCCURRENCE_TYPES, TASK_FREQUENCY_LABELS,
      MONTHLY_TASK_FREQUENCIES, ensureDay, ensureTaskDay, orderedAreas, scheduledRoutines,
      dayIsScheduled, dailyViewOfGroup, groupInTimeline, groupInWeeklyTimeline, dayStatus, renderDayStatus, weeklyHeaders,
      taskIsConsultation, taskFrequencyGroup, taskIsVisibleOnDay, taskGroup, monthlyTaskGroups,
      blockGroup, actionAppearsOnDay, actionDisplayTitle, actionIsScheduled, actionDueDate,
      leisureIsScheduled, leisureDisplayTitle, leisureItemStatus, leisureStatusClass,
      leisureStatusLabel, leisureInCalendar, leisureFinishedDate, leisureStartedDate,
      leisureEpisodeProgress, overdueTaskOccurrences, overdueTaskOccurrencesInWeek,
      overdueTaskOccurrencesInMonth, overdueActions, occurrenceOverdueInstances,
      occurrenceAppearsOn, occurrenceVisibleOnDate, occurrenceCompletedOn, activeHabits,
      habitDoneOn, habitProgress, taskIsQuantityHabit, projectMonthClosed, habitQuantityAmount, habitAmountLabel,
      projectAreaColor, projectOccurrenceEntriesForDate, projectOccurrencePlannerRow,
      projectOccurrenceCard, resetPostponedOriginsCache, plannerDoneMark, anchorAreaLink,
      anchorPlanningCard, anchorTypeLink, taskWeekSnapshot, groupInWeeklyDays,
      groupInWeeklyGroups, groupInMonthlyWeeks, groupInMonthly, taskSnapshots,
      taskOccurrenceStatus, taskPostponementBadge, habitUnitOf, habitQuantityTargetOf,
      habitQuantityTargetLabel, habitQuantityWeekStats, monthWeekMatches, taskIsScheduled,
      anchorAppearsInMonth, anchorDatesInMonth, anchorHasSchedule, projectOccurrenceCompactChip,
      TASK_FREQUENCY_PLURAL, projectOccurrenceGroupItem, projectOccurrenceItems,
      projectOccurrenceFlags, occurrenceViewDatesInMonth, occurrenceVisibleInMonth,
      blockStatusOf, blockStatusLabel,
    } = deps;

  function updateTimelineChrome(view){
    const date=getSelectedDate(),dates=weekDates(date),weekView=view==='week';
    $$('.timeline-view-tab').forEach(button=>{const active=button.dataset.timelineView===view;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});
    const eyebrow=$('#timeline-eyebrow'),heading=$('#timeline-heading'),subtitle=$('#timeline-subtitle'),label=$('#timeline-date-label'),weekday=$('#timeline-weekday'),dateInput=$('#timeline-date'),todayButton=$('#timeline-today'),prev=$('#timeline-prev-day'),next=$('#timeline-next-day');
    if(eyebrow)eyebrow.textContent=weekView?'CRONOGRAMA · SEMANA':'CRONOGRAMA';
    if(heading)heading.textContent=weekView?'Sua semana, hora a hora.':'Seu dia, hora a hora.';
    if(subtitle)subtitle.textContent=weekView?'A semana inteira no mesmo lugar, com o dia todo e os horários.':'Rotinas, tarefas, blocos, âncoras e ações no mesmo lugar.';
    if(dateInput)dateInput.value=date;
    if(label)label.textContent=weekView?`${fmtDate(dates[0],{day:'numeric',month:'short'})} a ${fmtDate(dates[6],{day:'numeric',month:'short',year:'numeric'})}`:fmtDate(date);
    if(weekday)weekday.textContent=weekView?`Semana ${monthWeekNumber(dates[3])}`:fmtDate(date,{weekday:'long'});
    if(todayButton){todayButton.classList.toggle('hidden',weekView?dates.includes(isoToday()):date===isoToday());todayButton.textContent=weekView?'Esta semana':'Hoje';}
    if(prev)prev.setAttribute('aria-label',weekView?'Semana anterior':'Dia anterior');
    if(next)next.setAttribute('aria-label',weekView?'Próxima semana':'Próximo dia');
  }
  function renderTimelineWeek(){
    const dates=weekDates(getSelectedDate()),areas=orderedAreas(),areaById=new Map(areas.map(area=>[area.id,area]));
    const hasTime=entry=>/^\d{2}:\d{2}$/.test(entry.scheduledTime||'');
    const minutes=value=>Number(value.slice(0,2))*60+Number(value.slice(3,5));
    const duration=entry=>Math.max(5,Math.min(480,Number(entry.durationMinutes)||45));
    const taskBucket=task=>task.kind==='block'?'blocks':taskIsConsultation(task)?'consultations':taskFrequencyGroup(task.frequency);
    const dayData=dates.map(dayKey=>{
      const state=getState(),hasDay=Boolean(state.history?.[dayKey]),hasTaskDay=Boolean(state.taskHistory?.[dayKey]),futureOrToday=dayKey>=isoToday();
      const day=hasDay||futureOrToday?ensureDay(dayKey):{routines:{},excludedRoutines:{},finalized:false};
      const taskDay=hasTaskDay||futureOrToday?ensureTaskDay(dayKey):{tasks:{}};
      const scheduledAnchors=state.anchors.filter(anchor=>areaById.has(anchor.areaId)&&areaById.get(anchor.areaId)?.weeklyTimelineView!==false&&dayIsScheduled(anchor,dayKey));
      const routineEntries=hasDay||futureOrToday?Object.values(day.routines||{}):state.routines.filter(routine=>!routine.deleted&&dayIsScheduled(routine,dayKey)&&!day.excludedRoutines?.[routine.id]).map(routine=>({routineId:routine.id,name:routine.name,icon:routine.icon,color:routine.color,scheduledTime:routine.scheduledTime||'',durationMinutes:routine.durationMinutes,items:routine.items||[]}));
      const routines=groupInWeeklyTimeline('routines')?routineEntries:[];
      const taskEntries=hasTaskDay||futureOrToday?Object.values(taskDay.tasks||{}):state.tasks.filter(task=>!task.deleted&&!task.consultation&&taskIsScheduled(task,dayKey)).map(task=>({...task,taskId:task.id}));
      const visibleTasks=taskEntries.filter(task=>taskIsVisibleOnDay(task,dayKey)&&groupInWeeklyTimeline(taskBucket(task)));
      const scheduledActions=groupInWeeklyTimeline('actions')?state.actions.filter(action=>actionAppearsOnDay(action,dayKey)):[];
      const scheduledStudies=groupInWeeklyTimeline('studies')?state.actions.filter(action=>action.study&&actionIsScheduled(action,dayKey)):[];
      const scheduledLeisure=groupInWeeklyTimeline('leisure')?state.actions.filter(action=>action.leisure&&leisureIsScheduled(action,dayKey)):[];
      const entries=[
        ...routines.map(routine=>({...routine,type:'routine',id:routine.routineId})),
        ...visibleTasks.map(task=>({...task,type:'task',id:task.taskId})),
        ...scheduledAnchors.map(anchor=>({...anchor,type:'anchor',name:anchor.title,color:areaById.get(anchor.areaId)?.color||'#8eada8'})),
        ...scheduledActions.map(action=>({...action,type:'action',name:actionDisplayTitle(action)})),
        ...scheduledStudies.map(action=>({...action,type:'study',name:actionDisplayTitle(action)})),
        ...scheduledLeisure.map(action=>({...action,type:'leisure',name:leisureDisplayTitle(action)})),
      ];
      return {date:dayKey,timed:entries.filter(hasTime).sort((a,b)=>a.scheduledTime.localeCompare(b.scheduledTime)),allDay:entries.filter(entry=>!hasTime(entry)),projects:groupInWeeklyTimeline('project-occurrences')?projectOccurrenceEntriesForDate(dayKey):[]};
    });
    const today=isoToday(),now=new Date(),nowMinutes=now.getHours()*60+now.getMinutes(),allTimed=dayData.flatMap(day=>day.timed),includesToday=dates.includes(today);
    const startHour=Math.min(5,...allTimed.map(entry=>Math.floor(minutes(entry.scheduledTime)/60)),...(includesToday?[Math.floor(nowMinutes/60)]:[]));
    const endHour=Math.max(includesToday?24:23,...allTimed.map(entry=>Math.ceil((minutes(entry.scheduledTime)+duration(entry))/60)));
    const hourHeight=64,range=(endHour-startHour)*hourHeight;
    const timeLabels=Array.from({length:endHour-startHour+1},(_,index)=>`<div class="timeline-week-hour" style="top:${index*hourHeight}px"><time>${String(startHour+index).padStart(2,'0')}:00</time></div>`).join('');
    const header=dates.map(dayKey=>`<div class="timeline-week-day-head${dayKey===today?' is-today':''}" data-timeline-week-date="${dayKey}"><strong>${escapeHTML(fmtDate(dayKey,{weekday:'long'}))}</strong><small>${escapeHTML(fmtDate(dayKey,{day:'numeric',month:'short'}))}</small></div>`).join('');
    const allDayCell=day=>{
      const chips=[...day.allDay.map(entry=>{
        const style=`--event-color:${escapeHTML(entry.color||'#7daaa1')}`,content=`${entry.icon?`${escapeHTML(entry.icon)} `:''}${escapeHTML(entry.name)}`;
        if(entry.type==='anchor')return `<span class="timeline-week-allday-chip timeline-anchor" style="${style}" title="${escapeHTML(entry.description||entry.name)}">${content}</span>`;
        return `<button type="button" class="timeline-week-allday-chip timeline-${entry.type}${entry.kind==='block'?' timeline-block':''}" style="${style}" data-timeline-${entry.type}="${escapeHTML(entry.id)}">${content}</button>`;
      }),...day.projects.map(entry=>projectOccurrenceCard(entry))];
      const visible=chips.slice(0,5),extra=chips.slice(5);
      const more=extra.length?`<button type="button" class="timeline-week-more" data-timeline-week-more="${day.date}">Mostrar mais ${extra.length}</button><div class="timeline-week-allday-extra hidden" data-timeline-week-extra="${day.date}">${extra.join('')}</div>`:'';
      return `<div class="timeline-week-allday${day.date===today?' is-today':''}" data-timeline-week-allday="${day.date}">${visible.join('')}${more}</div>`;
    };
    const allDayRow=`<div class="timeline-week-allday-row"><div class="timeline-week-allday-label"><span>O dia todo</span></div>${dayData.map(allDayCell).join('')}</div>`;
    const columns=dayData.map(day=>{
      const lanes=[];
      const events=day.timed.map(entry=>{
        const start=minutes(entry.scheduledTime),lane=lanes.findIndex(end=>end<=start),index=lane<0?lanes.length:lane;
        lanes[index]=start+duration(entry);
        return {...entry,lane:index,top:(start-startHour*60)/60*hourHeight,height:duration(entry)/60*hourHeight};
      });
      const laneCount=Math.max(lanes.length,1);
      const eventMarkup=events.map(entry=>{
        const style=`top:${entry.top}px;height:${Math.max(24,entry.height-3)}px;left:calc(${entry.lane/laneCount*100}% + 2px);width:calc(${100/laneCount}% - 4px);--event-color:${escapeHTML(entry.color||'#7daaa1')}`;
        const content=`<time>${escapeHTML(entry.scheduledTime)}</time><span>${entry.icon?`${escapeHTML(entry.icon)} `:''}${escapeHTML(entry.name)}</span>`;
        return entry.type==='anchor'?`<div class="timeline-event timeline-week-event timeline-anchor" style="${style}" title="${escapeHTML(entry.description||entry.name)}">${content}</div>`:`<button type="button" class="timeline-event timeline-week-event timeline-${entry.type}${entry.kind==='block'?' timeline-block':''}" style="${style}" data-timeline-${entry.type}="${escapeHTML(entry.id)}">${content}</button>`;
      }).join('');
      const nowMarker=day.date===today?`<div class="timeline-week-now" data-timeline-now style="top:${(nowMinutes-startHour*60)/60*hourHeight}px" aria-label="Horário atual ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}"><time>${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}</time></div>`:'';
      return `<div class="timeline-week-col${day.date===today?' is-today':''}" data-timeline-week-day="${day.date}" style="height:${range}px">${eventMarkup}${nowMarker}</div>`;
    }).join('');
    $('#planner-timeline').innerHTML=`<div class="timeline-week-scroll"><div class="timeline-week" role="grid" aria-label="Cronograma semanal"><div class="timeline-week-head"><div class="timeline-week-gutter"></div>${header}</div>${allDayRow}<div class="timeline-week-body" style="height:${range}px;--hour-height:${hourHeight}px" data-start-hour="${startHour}" data-hour-height="${hourHeight}"><div class="timeline-week-times">${timeLabels}</div>${columns}</div></div></div>`;
  }
  function renderTimeline(){
    const timelineView=typeof getTimelineView==='function'?(getTimelineView()==='week'?'week':'day'):'day';
    updateTimelineChrome(timelineView);
    if(timelineView==='week'){renderTimelineWeek();return;}
    const unscheduledOpen=$('#planner-timeline .timeline-unscheduled')?.open??true;
    const date=getSelectedDate(),day=ensureDay(date),taskDay=ensureTaskDay(date),areas=orderedAreas();
    const areaById=new Map(areas.map(area=>[area.id,area]));
    const scheduledAnchors=getState().anchors.filter(anchor=>areaById.has(anchor.areaId)&&areaById.get(anchor.areaId)?.timelineView!==false&&dayIsScheduled(anchor,date));
    const hasTime=entry=>/^\d{2}:\d{2}$/.test(entry.scheduledTime||'');
    const todayTheme=scheduledAnchors.filter(anchor=>anchor.areaId==='area-tema-do-dia'&&!hasTime(anchor));
    const scheduledRoutines=groupInTimeline('routines')?Object.values(day.routines||{}):[];
    const taskGroup=task=>task.kind==='block'?'blocks':taskIsConsultation(task)?'consultations':taskFrequencyGroup(task.frequency);
    const visibleTasks=Object.values(taskDay.tasks||{}).filter(task=>taskIsVisibleOnDay(task,date)&&groupInTimeline(taskGroup(task)));
    const scheduledActions=groupInTimeline('actions')?getState().actions.filter(action=>actionAppearsOnDay(action,date)):[];
    const scheduledStudies=groupInTimeline('studies')?getState().actions.filter(action=>action.study&&actionIsScheduled(action,date)):[];
    const scheduledLeisure=groupInTimeline('leisure')?getState().actions.filter(action=>action.leisure&&leisureIsScheduled(action,date)):[];
    const timed=[...scheduledRoutines.map(routine=>({...routine,type:'routine',id:routine.routineId})),...visibleTasks.map(task=>({...task,type:'task',id:task.taskId})),...scheduledAnchors.map(anchor=>({...anchor,type:'anchor',name:anchor.title,color:areaById.get(anchor.areaId)?.color||'#8eada8'})),...scheduledActions.map(action=>({...action,type:'action',name:actionDisplayTitle(action)})),...scheduledStudies.map(action=>({...action,type:'study',name:actionDisplayTitle(action)})),...scheduledLeisure.map(action=>({...action,type:'leisure',name:leisureDisplayTitle(action)}))].filter(hasTime).sort((a,b)=>a.scheduledTime.localeCompare(b.scheduledTime));
    const untimedRoutines=scheduledRoutines.filter(routine=>!hasTime(routine));
    const untimedTasks=visibleTasks.filter(task=>!hasTime(task));
    const untimedActions=scheduledActions.filter(action=>!hasTime(action)),untimedStudies=scheduledStudies.filter(action=>!hasTime(action)),untimedLeisure=scheduledLeisure.filter(action=>!hasTime(action));
    const anchors=areas.filter(area=>area.id!=='area-tema-do-dia').map(area=>({area,entries:scheduledAnchors.filter(anchor=>anchor.areaId===area.id&&!hasTime(anchor))})).filter(group=>group.entries.length);
    const minutes=value=>Number(value.slice(0,2))*60+Number(value.slice(3,5));
    const isToday=date===isoToday(),now=new Date();
    const nowMinutes=now.getHours()*60+now.getMinutes();
    const startHour=Math.min(5,...timed.map(entry=>Math.floor(minutes(entry.scheduledTime)/60)),...(isToday?[Math.floor(nowMinutes/60)]:[]));
    const duration=entry=>Math.max(5,Math.min(480,Number(entry.durationMinutes)||45));
    const endHour=Math.max(isToday?24:23,...timed.map(entry=>Math.ceil((minutes(entry.scheduledTime)+duration(entry))/60)));
    const hourHeight=70,range=(endHour-startHour)*hourHeight;
    const lanes=[];
    const events=timed.map(entry=>{
      const start=minutes(entry.scheduledTime),lane=lanes.findIndex(end=>end<=start);
      const index=lane<0?lanes.length:lane;lanes[index]=start+duration(entry);
      return {...entry,lane:index,top:(start-startHour*60)/60*hourHeight,height:duration(entry)/60*hourHeight};
    });
    const markers=Array.from({length:endHour-startHour+1},(_,index)=>`<div class="timeline-hour" style="top:${index*hourHeight}px"><time>${String(startHour+index).padStart(2,'0')}:00</time></div>`).join('');
    const eventMarkup=events.map(entry=>{
      const style=`top:${entry.top}px;height:${Math.max(30,entry.height-4)}px;left:calc(75px + (100% - 85px) * ${entry.lane/Math.max(lanes.length,1)});width:calc((100% - 85px) * ${1/Math.max(lanes.length,1)} - 5px);--event-color:${escapeHTML(entry.color||'#7daaa1')}`;
      const content=`<time>${escapeHTML(entry.scheduledTime)}</time><span>${entry.icon?`${escapeHTML(entry.icon)} `:''}${escapeHTML(entry.name)}</span>`;
      return entry.type==='anchor'?`<div class="timeline-event timeline-anchor" style="${style}" title="${escapeHTML(entry.description||entry.name)}">${content}</div>`:`<button type="button" class="timeline-event timeline-${entry.type}${entry.kind==='block'?' timeline-block':''}" style="${style}" data-timeline-${entry.type}="${escapeHTML(entry.id)}">${content}</button>`;
    }).join('');
    const themeMarkup=todayTheme.length?`<div class="timeline-theme"><strong>Tema do dia</strong>${todayTheme.map(anchor=>`<span>${escapeHTML(anchor.icon)} ${escapeHTML(anchor.title)}</span>`).join('')}</div>`:'';
    const untimedGroups=[
      {label:'Rotinas',entries:untimedRoutines.map(entry=>`<button type="button" data-timeline-routine="${escapeHTML(entry.routineId)}">${entry.icon?`${escapeHTML(entry.icon)} `:''}${escapeHTML(entry.name)}</button>`)},
      {label:'Tarefas',entries:untimedTasks.filter(task=>task.kind!=='block').map(entry=>`<button type="button" data-timeline-task="${escapeHTML(entry.taskId)}">${entry.icon?`${escapeHTML(entry.icon)} `:''}${escapeHTML(entry.name)}</button>`)},
      {label:'Blocos',entries:untimedTasks.filter(task=>task.kind==='block').map(entry=>`<button type="button" data-timeline-task="${escapeHTML(entry.taskId)}">${entry.icon?`${escapeHTML(entry.icon)} `:''}${escapeHTML(entry.name)}</button>`)},
      ...anchors.map(({area,entries})=>({label:area.name,entries:entries.map(anchor=>`<span>${anchor.icon?`${escapeHTML(anchor.icon)} `:''}${escapeHTML(anchor.title)}</span>`)})),
      {label:'Ações',entries:untimedActions.map(action=>`<button type="button" data-timeline-action="${escapeHTML(action.id)}">${action.icon?`${escapeHTML(action.icon)} `:''}${escapeHTML(actionDisplayTitle(action))}</button>`)},
      {label:'Estudos',entries:untimedStudies.map(action=>`<button type="button" data-timeline-study="${escapeHTML(action.id)}">${action.icon?`${escapeHTML(action.icon)} `:''}${escapeHTML(actionDisplayTitle(action))}</button>`)},
      {label:'Lazer',entries:untimedLeisure.map(action=>`<button type="button" data-timeline-leisure="${escapeHTML(action.id)}">${action.icon?`${escapeHTML(action.icon)} `:''}${escapeHTML(leisureDisplayTitle(action))}</button>`)},
      {label:'Atividades de projetos',entries:groupInTimeline('project-occurrences')?projectOccurrenceEntriesForDate(getSelectedDate()).map(entry=>projectOccurrenceCard(entry)):[]}
    ].filter(group=>group.entries.length);
    const unscheduled=untimedGroups.map(group=>`<div class="timeline-anchor-group"><strong>${escapeHTML(group.label)}</strong>${group.entries.join('')}</div>`);
    const untimedCount=untimedGroups.reduce((total,group)=>total+group.entries.length,0);
    const nowMarker=isToday?`<div class="timeline-now" data-timeline-now style="top:${(nowMinutes-startHour*60)/60*hourHeight}px" aria-label="Horário atual ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}"><time>${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}</time></div>`:'';
    $('#planner-timeline').innerHTML=`${themeMarkup}${unscheduled.length?`<details class="timeline-unscheduled"${unscheduledOpen?' open':''}><summary>Sem horário · ${untimedCount} ${untimedCount===1?'item':'itens'}</summary><div>${unscheduled.join('')}</div></details>`:''}<div class="timeline-axis" style="height:${range}px" data-start-hour="${startHour}" data-hour-height="${hourHeight}">${markers}${eventMarkup}${nowMarker}</div>`;
  }
  function updateTimelineNow(){
    if(!$('#timeline-workspace').classList.contains('active-workspace'))return;
    const now=new Date(),time=`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`,root=$('#planner-timeline');
    if(!root)return;
    root.querySelectorAll('[data-timeline-now]').forEach(marker=>{
      const axis=marker.closest('[data-start-hour][data-hour-height]');if(!axis)return;
      marker.style.top=`${(now.getHours()*60+now.getMinutes()-Number(axis.dataset.startHour)*60)/60*Number(axis.dataset.hourHeight)}px`;
      marker.setAttribute('aria-label',`Horário atual ${time}`);
      const label=marker.querySelector('time');if(label)label.textContent=time;
    });
  }
  function renderPlanner(){
    resetPostponedOriginsCache();
    $('#planner-date').value=getSelectedDate();
    $('#planner-date-label').textContent=fmtDate(getSelectedDate());
    $('#planner-weekday').textContent=fmtDate(getSelectedDate(),{weekday:'long'});
    $('#planner-today').classList.toggle('hidden',getSelectedDate()===isoToday());
    $('#timeline-date').value=getSelectedDate();
    $('#timeline-date-label').textContent=fmtDate(getSelectedDate());
    $('#timeline-weekday').textContent=fmtDate(getSelectedDate(),{weekday:'long'});
    $('#timeline-today').classList.toggle('hidden',getSelectedDate()===isoToday());
    $('#planner-secondary-date').value=getSelectedDate();
    $('#planner-secondary-date-label').textContent=fmtDate(getSelectedDate());
    $('#planner-secondary-weekday').textContent=fmtDate(getSelectedDate(),{weekday:'long'});
    $('#planner-secondary-today').classList.toggle('hidden',getSelectedDate()===isoToday());
    renderDayStatus('#planner-day-status',getSelectedDate());
    renderDayStatus('#planner-secondary-day-status',getSelectedDate());
    renderDayStatus('#timeline-day-status',getSelectedDate());
    const areas=orderedAreas(),day=ensureDay(getSelectedDate());
    const areaBlocks=new Map(areas.map(area=>{
      const anchors=getState().anchors.filter(anchor=>anchor.areaId===area.id&&dayIsScheduled(anchor,getSelectedDate())).sort((a,b)=>(a.scheduledTime||'99:99').localeCompare(b.scheduledTime||'99:99')||a.title.localeCompare(b.title,'pt-BR'));
      return [area.id,`<section class="planner-block${area.id==='area-tema-do-dia'?' planner-theme':''}" style="--area-color:${escapeHTML(area.color)};--heading-ink:${plannerHeadingInk(area.color)}"><h2><button type="button" class="planner-block-link" data-anchor-area-link="${escapeHTML(area.id)}" aria-label="Ver a lista de âncoras do tipo ${escapeHTML(area.name)}"><span class="planner-heading-icon" aria-hidden="true">${AREA_ICONS[area.id]||'✦'}</span><span>${escapeHTML(area.name)}</span></button></h2><div class="planner-block-body">${anchors.length?anchors.map(anchor=>`<div class="planner-item"><span class="planner-item-icon">${escapeHTML(anchor.icon||'✦')}</span><div><strong>${escapeHTML(anchor.title)}</strong>${anchor.description?`<p>${escapeHTML(anchor.description)}</p>`:''}</div>${anchor.scheduledTime?`<time class="planner-anchor-time">${escapeHTML(anchor.scheduledTime)}</time>`:''}</div>`).join(''):'<p class="planner-empty">Nenhuma âncora neste dia.</p>'}</div></section>`];
    }));
    const primaryAreas=areas.filter(area=>area.dailyView!=='secondary');
    const secondaryAreas=areas.filter(area=>area.dailyView==='secondary');
    const blocksFor=selected=>({theme:selected.some(area=>area.id==='area-tema-do-dia')?areaBlocks.get('area-tema-do-dia'):'',other:selected.filter(area=>area.id!=='area-tema-do-dia').map(area=>areaBlocks.get(area.id)).join('')});
    const primaryBlocks=blocksFor(primaryAreas),secondaryBlocks=blocksFor(secondaryAreas);
    const routines=scheduledRoutines(day);
    const taskDay=ensureTaskDay(getSelectedDate());
    const overdue=overdueTaskOccurrences(getSelectedDate());
    const overdueWeek=overdueTaskOccurrencesInWeek(getSelectedDate());
    const overdueMonth=overdueTaskOccurrencesInMonth(getSelectedDate());
    const overdueActionEntries=overdueActions(getSelectedDate());
    const overdueOccurrenceEntries=occurrenceOverdueInstances(getSelectedDate());
    const routineBlock=view=>{const entries=dailyViewOfGroup('routines')===view?routines:[],complete=entries.length>0&&Boolean(day.finalized);return `<section class="planner-block planner-routines"><h2><button type="button" class="planner-block-link" data-open-routine-day><span class="planner-heading-icon" aria-hidden="true">☑</span><span>Rotinas do dia</span></button>${plannerDoneMark(complete)}</h2><div class="planner-block-body">${entries.length?entries.map(r=>{const total=(r.items||[]).length,done=(r.items||[]).filter(item=>item.done).length;return `<button type="button" class="planner-routine" data-planner-routine="${escapeHTML(r.routineId)}"><span>${escapeHTML(r.icon)}</span><strong>${escapeHTML(r.name)}</strong><small class="planner-routine-progress" aria-label="${done} de ${total} passos concluídos">${done}/${total}</small>${r.scheduledTime?`<time class="planner-routine-time">${escapeHTML(r.scheduledTime)}</time>`:''}</button>`;}).join(''):'<p class="planner-empty">Nenhuma rotina nesta visão.</p>'}</div></section>`;};
    const overdueTaskCard=(title,icon,entries)=>{
      if(!entries.length)return'';
      const groups=new Map();for(const item of entries){if(!groups.has(item.id))groups.set(item.id,{task:item.task,items:[]});groups.get(item.id).items.push(item);}
      const frequencyOrder=Object.keys(TASK_FREQUENCY_LABELS),groupRank=task=>task.kind==='block'?1:0,frequencyRank=task=>{const index=frequencyOrder.indexOf(task.frequency);return index<0?frequencyOrder.length:index;};
      const list=[...groups.values()].sort((a,b)=>groupRank(a.task)-groupRank(b.task)||frequencyRank(a.task)-frequencyRank(b.task)||a.task.name.localeCompare(b.task.name,'pt-BR'));
      return `<section class="planner-block planner-overdue"><h2><span class="planner-heading-icon" aria-hidden="true">${icon}</span><span>${escapeHTML(title)}</span><span class="planner-overdue-count" title="${list.length} ${list.length===1?'tarefa':'tarefas'} · ${entries.length} ${entries.length===1?'pendência':'pendências'}">${list.length}</span></h2><div class="planner-block-body">${list.map(({task,items})=>{const count=items.length,first=items[0],short=value=>fmtDate(value,{day:'2-digit',month:'2-digit'});const subtitle=count===1?`1 pendência em ${short(first.date)}`:`${count} pendências · desde ${short(first.date)}`;return `<details class="planner-overdue-item"><summary aria-label="${escapeHTML(task.name)} — ${count} ${count===1?'pendência':'pendências'}. Mostrar datas."><span class="planner-item-icon" aria-hidden="true">${escapeHTML(task.icon||'✓')}</span><span class="planner-overdue-copy"><strong>${escapeHTML(task.name)}</strong><small>${escapeHTML(subtitle)}</small></span><span class="planner-overdue-arrow" aria-hidden="true">⌄</span></summary><div class="planner-overdue-dates">${items.map(({date,id})=>`<button type="button" class="planner-overdue-date" data-open-task="${escapeHTML(id)}" data-task-overdue-date="${date}" title="${escapeHTML(fmtDate(date))}" aria-label="${escapeHTML(task.name)} — pendente em ${escapeHTML(fmtDate(date))}. Abrir tarefa.">${short(date)}</button>`).join('')}</div></details>`;}).join('')}</div></section>`;
    };
    const overdueBlock=view=>[
      ['overdue-day','Tarefas vencidas dia','⏰',overdue],
      ['overdue-week','Tarefas vencidas semana','▤',overdueWeek],
      ['overdue-month','Tarefas vencidas mês','▦',overdueMonth],
    ].map(([key,title,icon,entries])=>dailyViewOfGroup(key)===view?overdueTaskCard(title,icon,entries):'').join('');
    const overdueActionBlock=view=>{
      const entries=dailyViewOfGroup('actions-overdue')===view?overdueActionEntries:[];if(!entries.length)return'';
      return `<section class="planner-block planner-block-actions planner-overdue-actions"><h2><button type="button" class="planner-block-link" data-open-action-week aria-label="Abrir Ações na visão semanal"><span class="planner-heading-icon" aria-hidden="true">⚑</span><span>Ações vencidas</span></button><span class="planner-overdue-count" title="${entries.length} ${entries.length===1?'ação vencida':'ações vencidas'}">${entries.length}</span></h2><div class="planner-block-body">${entries.map(action=>{const area=getState().actionAreas.find(entry=>entry.id===action.areaId&&!entry.deleted),due=actionDueDate(action);return `<div class="planner-item planner-overdue-action${action.parentId?' is-subaction':''}"><span class="planner-item-icon" aria-hidden="true">${escapeHTML(action.icon||'✦')}</span><span class="planner-overdue-action-copy"><button type="button" class="planner-action-link" data-open-action="${escapeHTML(action.id)}">${escapeHTML(actionDisplayTitle(action))}</button><span class="planner-overdue-action-meta"><small class="planner-action-due">${escapeHTML(fmtDate(due,{day:'2-digit',month:'2-digit'}))}</small>${area?`<span class="planner-action-area-tag" style="--tag-color:${escapeHTML(area.color||'#dcebe7')};--tag-ink:${plannerHeadingInk(area.color)}">${escapeHTML(area.name)}</span>`:''}</span></span></div>`;}).join('')}</div></section>`;
    };
    const overdueOccurrenceBlock=view=>{
      const entries=dailyViewOfGroup('occurrences-overdue')===view?overdueOccurrenceEntries:[];if(!entries.length)return'';
      const groups=new Map();for(const entry of entries){if(!groups.has(entry.item.id))groups.set(entry.item.id,{item:entry.item,instances:[]});groups.get(entry.item.id).instances.push(entry);}
      const list=[...groups.values()].sort((a,b)=>a.instances[0].date.localeCompare(b.instances[0].date)||a.item.title.localeCompare(b.item.title,'pt-BR')),short=value=>fmtDate(value,{day:'2-digit',month:'2-digit'});
      return `<section class="planner-block planner-block-occurrences planner-overdue planner-overdue-occurrences"><h2><span class="planner-heading-icon" aria-hidden="true">◉</span><span>Acontecimentos vencidos</span><span class="planner-overdue-count" title="${list.length} ${list.length===1?'acontecimento':'acontecimentos'} · ${entries.length} ${entries.length===1?'pendência':'pendências'}">${list.length}</span></h2><div class="planner-block-body">${list.map(({item,instances})=>{const kind=OCCURRENCE_TYPES[item.type]||OCCURRENCE_TYPES.reminder,count=instances.length,first=instances[0],subtitle=count===1?`1 pendência em ${short(first.date)}`:`${count} pendências · desde ${short(first.date)}`;return `<details class="planner-overdue-item"><summary aria-label="${escapeHTML(item.title)} — ${count} ${count===1?'pendência':'pendências'}. Mostrar datas."><span class="planner-item-icon" aria-hidden="true">${escapeHTML(item.icon||kind.icon)}</span><span class="planner-overdue-copy"><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(subtitle)} · ${escapeHTML(kind.label)}</small></span><span class="planner-overdue-arrow" aria-hidden="true">⌄</span></summary><div class="planner-overdue-dates">${instances.map(instance=>`<button type="button" class="planner-overdue-date" data-open-occurrence="${escapeHTML(item.id)}" data-occurrence-date="${escapeHTML(instance.date)}" data-occurrence-key="${escapeHTML(instance.key)}" title="${escapeHTML(fmtDate(instance.date))}" aria-label="${escapeHTML(item.title)} — pendente em ${escapeHTML(fmtDate(instance.date))}. Abrir acontecimento.">${short(instance.date)}</button>`).join('')}</div></details>`;}).join('')}</div></section>`;
    };
    const actions=getState().actions.filter(action=>actionAppearsOnDay(action,getSelectedDate())).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    const studies=getState().actions.filter(action=>!action.deleted&&action.study&&action.schedule==='date'&&action.scheduledDate===getSelectedDate()).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    const leisure=getState().actions.filter(action=>!action.deleted&&action.leisure&&leisureIsScheduled(action,getSelectedDate())).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    const actionBlock=view=>{const entries=dailyViewOfGroup('actions')===view?actions:[];return entries.length?`<section class="planner-block planner-block-actions"><h2><span class="planner-heading-icon" aria-hidden="true">✦</span><span>Ações</span></h2><div class="planner-block-body">${entries.map(action=>{const area=getState().actionAreas.find(entry=>entry.id===action.areaId&&!entry.deleted);return `<div class="planner-item planner-action-item${action.parentId?' is-subaction':''}${action.completed?' is-done':''}"><button type="button" class="planner-action-link" data-open-action="${escapeHTML(action.id)}">${escapeHTML(actionDisplayTitle(action))}</button>${area?`<span class="planner-action-area-tag" style="--tag-color:${escapeHTML(area.color||'#dcebe7')};--tag-ink:${plannerHeadingInk(area.color)}">${escapeHTML(area.name)}</span>`:''}</div>`;}).join('')}</div></section>`:'';};
    const studyBlock=view=>{const entries=dailyViewOfGroup('studies')===view?studies:[];return entries.length?`<section class="planner-block planner-block-studies"><h2><span class="planner-heading-icon">✎</span><span>Estudos</span></h2><div class="planner-block-body">${entries.map(action=>`<div class="planner-item planner-action-item${action.parentId?' is-subaction':''}${action.completed?' is-done':''}"><button type="button" class="planner-action-link" data-open-study="${escapeHTML(action.id)}">${escapeHTML(actionDisplayTitle(action))}</button></div>`).join('')}</div></section>`:'';};
    const leisureBlock=view=>{const entries=dailyViewOfGroup('leisure')===view?leisure:[];return entries.length?`<section class="planner-block planner-block-studies"><h2><span class="planner-heading-icon">♡</span><span>Lazer</span></h2><div class="planner-block-body">${entries.map(action=>{const status=leisureItemStatus(action);return `<div class="planner-item planner-action-item${action.parentId?' is-subaction':''}${status==='done'?' is-done':''}"><button type="button" class="planner-action-link" data-open-leisure="${escapeHTML(action.id)}">${escapeHTML(leisureDisplayTitle(action))}</button><span class="leisure-status-chip is-derived ${leisureStatusClass(status)}">${escapeHTML(leisureStatusLabel(action,status))}</span></div>`;}).join('')}</div></section>`:'';};
    const projectOccurrenceBlock=view=>{
      if(dailyViewOfGroup('project-occurrences')!==view)return'';
      const entries=projectOccurrenceEntriesForDate(getSelectedDate());if(!entries.length)return'';
      return `<section class="planner-block planner-project-occurrences"><h2><span class="planner-heading-icon" aria-hidden="true">◈</span><span>Atividades de projetos</span><span class="planner-overdue-count" title="${entries.length} ${entries.length===1?'atividade':'atividades'}">${entries.length}</span></h2><div class="planner-block-body">${entries.map(entry=>projectOccurrencePlannerRow(entry)).join('')}</div></section>`;
    };
    const habitBlock=view=>{const entries=dailyViewOfGroup('habits')===view?activeHabits():[];if(!entries.length)return'';return `<section class="planner-block planner-habits"><h2><span class="planner-heading-icon" aria-hidden="true">↻</span><span>Hábitos</span></h2><div class="planner-block-body">${entries.map(({project,task})=>{const done=habitDoneOn(task,getSelectedDate()),future=getSelectedDate()>isoToday(),closed=projectMonthClosed(getSelectedDate().slice(0,7)),progress=habitProgress(task,getSelectedDate().slice(0,7)),quantity=taskIsQuantityHabit(task),amount=quantity?habitQuantityAmount(task,getSelectedDate()):0;return `<div class="planner-habit${done?' is-done':''}${quantity?' is-quantity':''}" style="--habit-color:${escapeHTML(projectAreaColor(project))}"><button type="button" class="planner-habit-toggle" data-toggle-habit="${escapeHTML(task.id)}" data-habit-project="${escapeHTML(project.id)}" data-habit-date="${getSelectedDate()}" ${future||closed?'disabled':''} aria-label="${quantity?(amount>0?'Editar':'Registrar'):(done?'Desmarcar':'Marcar')} ${escapeHTML(task.title)} em ${escapeHTML(fmtDate(getSelectedDate()))}"><span class="planner-habit-check${quantity?' is-quantity':''}" aria-hidden="true">${quantity?(amount>0?escapeHTML(habitAmountLabel(amount)):'0'):done?'✓':''}</span></button><button type="button" class="planner-habit-open" data-open-habit="${escapeHTML(task.id)}" data-open-habit-month="${getSelectedDate().slice(0,7)}" data-project-id="${escapeHTML(project.id)}" aria-label="Abrir a tela do hábito ${escapeHTML(task.title)}" title="Abrir a tela do hábito"><span class="planner-habit-name">${escapeHTML(task.icon||'↻')} ${escapeHTML(task.title)}</span></button><button type="button" class="planner-habit-percent" data-toggle-habit="${escapeHTML(task.id)}" data-habit-project="${escapeHTML(project.id)}" data-habit-date="${getSelectedDate()}" ${future||closed?'disabled':''} aria-label="${quantity?(amount>0?'Editar':'Registrar'):(done?'Desmarcar':'Marcar')} ${escapeHTML(task.title)} em ${escapeHTML(fmtDate(getSelectedDate()))}"><small>${progress.percent===null?'—':`${Math.round(progress.percent)}%`}</small></button></div>`;}).join('')}</div></section>`;};
    const occurrences=getState().occurrences.filter(item=>occurrenceAppearsOn(item,getSelectedDate())&&occurrenceVisibleOnDate(item,getSelectedDate())).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    const occurrenceBlock=view=>{const entries=occurrences.filter(item=>dailyViewOfGroup(`occurrence-${item.type}`)===view);return entries.length?`<section class="planner-block planner-block-occurrences"><h2><span class="planner-heading-icon" aria-hidden="true">◉</span><span>Acontecimentos</span></h2><div class="planner-block-body">${entries.map(item=>{const kind=OCCURRENCE_TYPES[item.type]||OCCURRENCE_TYPES.reminder,completed=occurrenceCompletedOn(item,getSelectedDate());return `<div class="planner-item planner-action-item occurrence-planner-row${completed?' is-done':''}"><span class="planner-item-icon" aria-hidden="true">${escapeHTML(item.icon||kind.icon)}</span><button type="button" class="planner-action-link" data-open-occurrence="${escapeHTML(item.id)}" data-occurrence-date="${escapeHTML(getSelectedDate())}">${escapeHTML(item.title)}</button><span class="occurrence-type occurrence-type-${escapeHTML(item.type)}">${escapeHTML(kind.label)}</span>${item.consultative?'<span class="occurrence-status is-consultative">Consultivo</span>':''}</div>`;}).join('')}</div></section>`:'';};
    const plannerExtras=view=>`${dailyViewOfGroup('routines')===view?routineBlock(view):''}${overdueBlock(view)}${dailyViewOfGroup('actions-overdue')===view?overdueActionBlock(view):''}${dailyViewOfGroup('occurrences-overdue')===view?overdueOccurrenceBlock(view):''}${dailyViewOfGroup('tasks-weekly')===view?taskGroup(taskDay,'weekly',true,view,'tasks-weekly',false):''}${dailyViewOfGroup('tasks-biweekly')===view?taskGroup(taskDay,'biweekly',true,view,'tasks-biweekly',false):''}${dailyViewOfGroup('tasks-monthly')===view?monthlyTaskGroups(taskDay,true,view):''}${dailyViewOfGroup('consultations')===view?taskGroup(taskDay,null,true,view,'consultations',true):''}${dailyViewOfGroup('blocks')===view?blockGroup(taskDay,true,view):''}${actionBlock(view)}${studyBlock(view)}${leisureBlock(view)}${habitBlock(view)}${occurrenceBlock(view)}${projectOccurrenceBlock(view)}`;
    $('#planner-grid').innerHTML=`${primaryBlocks.theme}<div class="planner-areas">${primaryBlocks.other||'<p class="planner-empty">Nenhum tipo de âncora na visão principal.</p>'}</div><div class="planner-extras">${plannerExtras('primary')}</div>`;
    $('#planner-secondary-grid').innerHTML=`${secondaryBlocks.theme}${secondaryBlocks.other}${plannerExtras('secondary')}`;
    if($('#timeline-workspace').classList.contains('active-workspace'))renderTimeline();
    renderNotes();
    renderEntries();
  }
  function renderWeekly(){
    const dates=weekDates(getSelectedWeekDate());
    $('#weekly-date').value=getSelectedWeekDate();
    $('#weekly-range-label').textContent=`${fmtDate(dates[0],{day:'numeric',month:'short'})} a ${fmtDate(dates[6],{day:'numeric',month:'short',year:'numeric'})}`;
    $('#weekly-today').classList.toggle('hidden',dates.includes(isoToday()));
    const monthWeek=monthWeekNumber(dates[3]);
    const monthWeekBadge=$('#weekly-month-week');monthWeekBadge.textContent=`Semana ${monthWeek}`;monthWeekBadge.title=`Semana ${monthWeek} do mês`;
    renderWeeklyNotes(dates);
    $$('.weekly-tab').forEach(button=>{const active=button.dataset.weeklyView===getSelectedWeeklyView();button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});
    const groupsView=getSelectedWeeklyView()==='groups';
    $('#weekly-grid').classList.toggle('hidden',groupsView);
    $('#weekly-groups').classList.toggle('hidden',!groupsView);
    $('#weekly-heading').textContent=groupsView?'Sua semana por grupos.':'Sua semana, de relance.';
    $('#weekly-subtitle').textContent=groupsView?'Itens da semana organizados por grupo.':'Itens da semana organizados por dia.';
    if(groupsView){renderWeeklyGroups(dates);return;}
    const areas=orderedAreas().filter(area=>area.weeklyView!==false);
    const headers=weeklyHeaders(dates);
    const areaRows=areas.map(area=>{
      const cells=dates.map(date=>{
        const anchors=getState().anchors.filter(anchor=>anchor.areaId===area.id&&dayIsScheduled(anchor,date)).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
        return `<td>${anchors.map(anchor=>`<div class="weekly-anchor" title="${escapeHTML(anchor.description||anchor.title)}"><span aria-hidden="true">${escapeHTML(anchor.icon||'✦')}</span><span>${escapeHTML(anchor.title)}</span></div>`).join('')}</td>`;
      }).join('');
      return `<tr style="--area-color:${escapeHTML(area.color)}"><th scope="row">${anchorAreaLink(area)}</th>${cells}</tr>`;
    }).join('');
    const snapshots=dates.map(taskWeekSnapshot);
    const taskEntries=(index,frequency,kind='regular',consultation=false)=>taskSnapshots(snapshots[index],frequency,dates[index],kind,'','',consultation);
    const card=(icon,title,attrs='',extraClass='',suffix='')=>`<button type="button" class="weekly-anchor weekly-global-item${extraClass?` ${extraClass}`:''}" ${attrs}><span aria-hidden="true">${escapeHTML(icon||'✦')}</span><span>${escapeHTML(title)}</span>${suffix}</button>`;
    const groupDefinitions=[
      ['routines','Rotinas','#e2eee6','☑',(date)=>weekRoutinesFor(date).map(item=>card(item.icon,item.name,`data-weekly-routine="${escapeHTML(item.id)}" data-weekly-routine-date="${date}"`))],
      ['tasks-weekly','Tarefas semanais','#e9e3f0','✓',(_,index)=>taskEntries(index,'weekly').map(item=>card(item.done?'✓':item.icon,item.name,`data-open-task="${escapeHTML(item.taskId)}" data-task-week-date="${dates[index]}" aria-label="${escapeHTML(item.name)}${item.done?' — concluída':' — não concluída'}"`,`weekly-task${item.done?' is-done':''}`,taskPostponementBadge(item,dates[index])))],
      ['tasks-biweekly','Tarefas quinzenais','#eee5dc','◫',(_,index)=>taskEntries(index,'biweekly').map(item=>card(item.done?'✓':item.icon,item.name,`data-open-task="${escapeHTML(item.taskId)}" data-task-week-date="${dates[index]}" aria-label="${escapeHTML(item.name)}${item.done?' — concluída':' — não concluída'}"`,`weekly-task${item.done?' is-done':''}`,taskPostponementBadge(item,dates[index])))],
      ['tasks-monthly','Tarefas mensais','#e6e9f3','▦',(_,index)=>MONTHLY_TASK_FREQUENCIES.flatMap(frequency=>taskEntries(index,frequency).map(item=>card(item.done?'✓':item.icon,item.name,`data-open-task="${escapeHTML(item.taskId)}" data-task-week-date="${dates[index]}" aria-label="${escapeHTML(item.name)}${item.done?' — concluída':' — não concluída'}"`,`weekly-task${item.done?' is-done':''}`,taskPostponementBadge(item,dates[index]))))],
      ['blocks','Blocos','#e6edf2','▣',(_,index)=>taskEntries(index,null,'block',false).map(item=>{const result=blockStatusOf(item);return card(result?'✓':item.icon,item.name,`data-open-task="${escapeHTML(item.taskId)}" data-task-week-date="${dates[index]}"`,`weekly-task${result?' is-done':''}`,taskPostponementBadge(item,dates[index]));} )],
      ['consultations','Consultas','#edf0e5','◌',(_,index)=>taskEntries(index,null,'regular',true).map(item=>card(item.icon,item.name,`data-open-task="${escapeHTML(item.taskId)}" data-task-week-date="${dates[index]}"`,'',taskPostponementBadge(item,dates[index])))],
      ['actions','Ações','#f3e6d7','✦',(date)=>getState().actions.filter(item=>!item.deleted&&!item.backlog&&!item.study&&!item.leisure&&item.schedule==='date'&&actionIsScheduled(item,date)).map(item=>card(item.icon,actionDisplayTitle(item),`data-open-action="${escapeHTML(item.id)}"`,item.completed?'weekly-action-done':''))],
      ['studies','Estudos','#e8e7f3','✎',(date)=>getState().actions.filter(item=>!item.deleted&&item.study&&item.schedule==='date'&&actionIsScheduled(item,date)).map(item=>card(item.icon||'✎',actionDisplayTitle(item),`data-open-study="${escapeHTML(item.id)}"`,item.completed?'weekly-action-done':''))],
      ['leisure','Lazer','#f4e1e9','♡',(date)=>getState().actions.filter(item=>!item.deleted&&item.leisure&&leisureIsScheduled(item,date)).map(item=>card(item.icon||'♡',leisureDisplayTitle(item),`data-open-leisure="${escapeHTML(item.id)}"`,item.completed?'weekly-action-done':''))],
      ['project-occurrences','Atividades de projetos','#e6eef7','◈',(date)=>projectOccurrenceEntriesForDate(date).map(entry=>projectOccurrenceCompactChip(entry,date,'weekly-global-item'))],
      ...Object.entries(OCCURRENCE_TYPES).map(([type,kind])=>[`occurrence-${type}`,`${kind.label}${type==='holiday'?'s':'s'}`,'#e8eeee',kind.icon,(date)=>getState().occurrences.filter(item=>!item.deleted&&item.type===type&&occurrenceAppearsOn(item,date)&&occurrenceVisibleOnDate(item,date)).map(item=>card(item.icon||kind.icon,item.title,`data-open-occurrence="${escapeHTML(item.id)}" data-occurrence-date="${date}"`,occurrenceCompletedOn(item,date)?'weekly-action-done':''))])
    ];
    const groupRows=groupDefinitions.filter(([key])=>groupInWeeklyDays(key)).map(([,label,color,icon,entriesFor])=>{
      const cells=dates.map((date,index)=>`<td>${entriesFor(date,index).join('')}</td>`).join('');
      return `<tr class="weekly-global-row" style="--area-color:${color}"><th scope="row"><span class="weekly-area-icon" aria-hidden="true">${icon}</span><span>${escapeHTML(label)}</span></th>${cells}</tr>`;
    }).join('');
    const habitRows=groupInWeeklyDays('habits')?(habits=>{const cells=dates.map(date=>{const entries=habits.filter(({task})=>!task.startDate||date>=task.startDate);return `<td>${entries.map(({project,task})=>{const future=date>isoToday(),closed=projectMonthClosed(date.slice(0,7)),quantity=taskIsQuantityHabit(task),amount=quantity?habitQuantityAmount(task,date):0,unit=habitUnitOf(task),done=habitDoneOn(task,date),label=quantity?`${amount>0?'Editar':'Registrar'} ${task.title} em ${fmtDate(date)}`:`${done?'Desmarcar':'Marcar'} ${task.title} em ${fmtDate(date)}`;return `<button type="button" class="weekly-anchor weekly-global-item weekly-habit${done?' is-done':future?' is-off':' is-missed'}${quantity?' is-quantity':''}" style="--habit-color:${escapeHTML(projectAreaColor(project))}" data-toggle-habit="${escapeHTML(task.id)}" data-habit-project="${escapeHTML(project.id)}" data-habit-date="${date}" ${future||closed?'disabled':''} aria-label="${escapeHTML(label)}" title="${escapeHTML(`${task.title} · ${project.title}`)}"><span class="weekly-habit-mark${quantity?' is-quantity':''}" aria-hidden="true">${quantity?(future?'·':amount>0?escapeHTML(habitAmountLabel(amount)):'0'):done?'✓':future?'·':'×'}</span><span>${escapeHTML(task.title)}</span></button>`;}).join('')}</td>`;}).join('');return `<tr class="weekly-global-row weekly-habit-row" style="--area-color:#e8f1ec"><th scope="row"><span class="weekly-area-icon" aria-hidden="true">↻</span><span>Hábitos</span></th>${cells}</tr>`;})(activeHabits()):'';
    $('#weekly-grid').innerHTML=`<table class="weekly-table"><thead><tr><th scope="col" class="weekly-corner">Tipo / grupo</th>${headers}</tr></thead><tbody>${areaRows}${groupRows}${habitRows}</tbody></table>`;
  }
  function renderMonthly(){
    const [year,month]=getSelectedMonthlyMonth().split('-').map(Number),weeks=monthlyWeeksFor(getSelectedMonthlyMonth());
    const lastDay=new Date(year,month,0).getDate();
    const monthDates=Array.from({length:lastDay},(_,index)=>`${getSelectedMonthlyMonth()}-${String(index+1).padStart(2,'0')}`);
    $('#monthly-date').value=getSelectedMonthlyMonth();
    $('#monthly-range-label').textContent=fmtDate(`${getSelectedMonthlyMonth()}-01`,{month:'long',year:'numeric'});
    $('#monthly-today').classList.toggle('hidden',getSelectedMonthlyMonth()===isoToday().slice(0,7));
    renderMonthlyNotes(getSelectedMonthlyMonth());
    $$('.monthly-tab').forEach(button=>{const active=button.dataset.monthlyView===getSelectedMonthlyView();button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});
    const groupsView=getSelectedMonthlyView()==='groups';
    $('#monthly-grid').classList.toggle('hidden',groupsView);
    $('#monthly-groups').classList.toggle('hidden',!groupsView);
    $('#monthly-heading').textContent=groupsView?'Seu mês por grupos.':'Suas semanas do mês.';
    $('#monthly-subtitle').textContent=groupsView?'Itens do mês organizados por grupo.':'Itens do mês organizados por semana.';
    if(groupsView){renderMonthlyGroups(monthDates);return;}
    const datesByWeek=new Map(weeks.map(week=>[week,monthDates.filter(date=>monthWeekMatches(week,date))]));
    const specificAnchors=getState().anchors.filter(anchor=>!anchor.deleted&&anchor.scheduleType==='week'&&Array.isArray(anchor.monthWeeks)&&anchor.monthWeeks.length>0&&anchorAppearsInMonth(anchor,getSelectedMonthlyMonth()));
    const recurringAnchors=getState().anchors.filter(anchor=>!anchor.deleted&&anchor.scheduleType!=='week'&&anchorAppearsInMonth(anchor,getSelectedMonthlyMonth())).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    const areas=orderedAreas().filter(area=>area.monthlyView!==false&&(specificAnchors.some(anchor=>anchor.areaId===area.id)||recurringAnchors.some(anchor=>anchor.areaId===area.id)));
    const headers=weeks.map(week=>{
      const days=datesByWeek.get(week),[start,end]=monthWeekRange(getSelectedMonthlyMonth(),week),key=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`,range=days.length?`${fmtDate(key(start),{day:'numeric',month:'short'})} a ${fmtDate(key(end),{day:'numeric',month:'short'})}`:'Sem dias neste mês',content=`<span class="monthly-week-pill">${monthWeekLabel(week).toLowerCase()}</span><small>${escapeHTML(range)}</small>`;
      return `<th scope="col" class="monthly-week monthly-week-${week}${days.length?'':' is-empty'}">${days.length?`<button type="button" class="monthly-week-link" data-open-month-week="${key(start)}" aria-label="Abrir semana de ${escapeHTML(fmtDate(key(start),{day:'numeric',month:'long'}))}">${content}</button>`:content}</th>`;
    }).join('');
    const daysOfWeek=week=>datesByWeek.get(week)||[];
    const chip=(icon,title,attrs='',extraClass='')=>`<button type="button" class="weekly-anchor weekly-global-item${extraClass?` ${extraClass}`:''}" ${attrs}><span aria-hidden="true">${escapeHTML(icon||'✦')}</span><span>${escapeHTML(title)}</span></button>`;
    const groupRow=(label,icon,color,cells)=>`<tr class="weekly-global-row" style="--area-color:${color}"><th scope="row"><span class="weekly-area-icon" aria-hidden="true">${icon}</span><span>${escapeHTML(label)}</span></th>${cells.map(content=>`<td>${content}</td>`).join('')}</tr>`;
    const monthlyTaskEntries=days=>{const seen=new Set();return groupViewCollectTasks(days,task=>!task.consultation&&task.kind!=='block'&&MONTHLY_TASK_FREQUENCIES.includes(task.frequency)).filter(entry=>{if(seen.has(entry.id))return false;seen.add(entry.id);return true;});};
    const taskChip=({id,date,source})=>{const completed=taskOccurrenceStatus(source)==='completed';return chip(completed?'✓':source.icon,source.name,`data-open-task="${escapeHTML(id)}" data-task-date="${date}"`,`weekly-task${completed?' is-done':''}`);};
    const actionEntries=(days,kind)=>{
      const found=new Map();
      for(const date of days)for(const item of getState().actions){
        if(item.deleted||item.backlog||found.has(item.id))continue;
        if(kind==='action'&&(item.study||item.leisure))continue;
        if(kind==='study'&&!item.study)continue;
        if(kind==='leisure'&&(!item.leisure||!leisureInCalendar(item)))continue;
        if(kind==='leisure'?leisureIsScheduled(item,date):actionIsScheduled(item,date))found.set(item.id,{item,date});
      }
      return [...found.values()].sort((a,b)=>a.date.localeCompare(b.date)||String(a.item.title||'').localeCompare(String(b.item.title||''),'pt-BR'));
    };
    const actionChip=({item,date},kind)=>{
      const label=kind==='leisure'?leisureDisplayTitle(item):actionDisplayTitle(item),attrs=kind==='study'?`data-open-study="${escapeHTML(item.id)}"`:kind==='leisure'?`data-open-leisure="${escapeHTML(item.id)}"`:`data-open-action="${escapeHTML(item.id)}"`;
      return chip(item.icon||(kind==='study'?'✎':kind==='leisure'?'♡':'✦'),label,attrs,item.completed?'weekly-action-done':'');
    };
    const occurrenceEntries=(days,type)=>{
      const found=new Map();
      for(const date of days)for(const item of getState().occurrences){
        if(item.deleted||item.type!==type||found.has(item.id))continue;
        if(occurrenceAppearsOn(item,date)&&occurrenceVisibleOnDate(item,date))found.set(item.id,{item,date});
      }
      return [...found.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.item.title.localeCompare(b.item.title,'pt-BR'));
    };
    const habitEntries=days=>activeHabits().map(({project,task})=>{const quantity=taskIsQuantityHabit(task),amount=quantity?days.reduce((sum,date)=>sum+habitQuantityAmount(task,date),0):0;return{project,task,done:days.filter(date=>habitDoneOn(task,date)).length,amount,unit:habitUnitOf(task),quantity,started:Boolean(days.length)&&(!task.startDate||days[days.length-1]>=task.startDate)};}).filter(entry=>entry.started);
    const habitChip=({project,task,done,amount,unit,quantity})=>`<button type="button" class="weekly-anchor weekly-global-item weekly-habit${done?' has-marks':''}" style="--habit-color:${escapeHTML(projectAreaColor(project))}" data-open-habit="${escapeHTML(task.id)}" data-open-habit-month="${getSelectedMonthlyMonth()}" data-project-id="${escapeHTML(project.id)}" title="${escapeHTML(quantity?`${task.title} · ${habitAmountLabel(amount,unit)} na semana`:`${task.title} · ${done} ${done===1?'marcação':'marcações'} na semana`)}"><span class="weekly-habit-mark${quantity?' is-quantity':''}" aria-hidden="true">${quantity?(amount>0?escapeHTML(habitAmountLabel(amount)):'·'):done?'✓':'↻'}</span><span>${escapeHTML(task.title)}</span></button>`;
    const projectRow=groupInMonthlyWeeks('project-occurrences')?(()=>{const seen=new Set(),cells=weeks.map(week=>{const items=daysOfWeek(week).flatMap(date=>projectOccurrenceEntriesForDate(date).map(entry=>{const key=`${date}|${entry.project.id}|${entry.task.id}`;if(seen.has(key))return'';seen.add(key);return projectOccurrenceCompactChip(entry,date,'monthly-anchor');}));return items.join('');});return groupRow('Atividades de projetos','◈','#e6eef7',cells);})():'';
    const groupRows=[];
    if(groupInMonthlyWeeks('tasks-monthly'))groupRows.push(groupRow('Tarefas mensais','▦','#e6e9f3',weeks.map(week=>monthlyTaskEntries(daysOfWeek(week)).map(taskChip).join(''))));
    if(groupInMonthlyWeeks('actions'))groupRows.push(groupRow('Ações','✦','#f3e6d7',weeks.map(week=>actionEntries(daysOfWeek(week),'action').map(entry=>actionChip(entry,'action')).join(''))));
    if(groupInMonthlyWeeks('studies'))groupRows.push(groupRow('Estudos','✎','#e8e7f3',weeks.map(week=>actionEntries(daysOfWeek(week),'study').map(entry=>actionChip(entry,'study')).join(''))));
    if(groupInMonthlyWeeks('leisure'))groupRows.push(groupRow('Lazer','♡','#f4e1e9',weeks.map(week=>actionEntries(daysOfWeek(week),'leisure').map(entry=>actionChip(entry,'leisure')).join(''))));
    for(const [type,kind] of Object.entries(OCCURRENCE_TYPES))if(groupInMonthlyWeeks(`occurrence-${type}`))groupRows.push(groupRow(`${kind.label}s`,kind.icon,'#e8eeee',weeks.map(week=>occurrenceEntries(daysOfWeek(week),type).map(({item,date})=>chip(item.icon||kind.icon,item.title,`data-open-occurrence="${escapeHTML(item.id)}" data-occurrence-date="${date}"`,occurrenceCompletedOn(item,date)?'weekly-action-done':'')).join(''))));
    if(groupInMonthlyWeeks('habits'))groupRows.push(groupRow('Hábitos','↻','#e8f1ec',weeks.map(week=>habitEntries(daysOfWeek(week)).map(habitChip).join(''))));
    if(!areas.length&&!projectRow&&!groupRows.length){$('#monthly-grid').innerHTML=`<table class="weekly-table monthly-table"><thead><tr><th scope="col" class="weekly-corner">Tipo</th>${headers}</tr></thead><tbody><tr><td colspan="${weeks.length+1}" class="monthly-empty">Nenhum item configurado para esta visão neste mês.</td></tr></tbody></table>`;return;}
    const rows=areas.map(area=>{
      const cells=weeks.map(week=>{
        const weekDates=datesByWeek.get(week)||[];
        const entries=[...specificAnchors.filter(anchor=>anchor.areaId===area.id&&anchor.monthWeeks.includes(week)),...recurringAnchors.filter(anchor=>anchor.areaId===area.id&&weekDates.some(date=>dayIsScheduled(anchor,date)))].sort((left,right)=>left.title.localeCompare(right.title,'pt-BR'));
        return `<td>${entries.map(anchor=>`<div class="weekly-anchor monthly-anchor" title="${escapeHTML(anchor.description||anchor.title)}"><span aria-hidden="true">${escapeHTML(anchor.icon||'✦')}</span><span>${escapeHTML(anchor.title)}</span></div>`).join('')}</td>`;
      }).join('');
      return `<tr style="--area-color:${escapeHTML(area.color)}"><th scope="row">${anchorAreaLink(area)}</th>${cells}</tr>`;
    }).join('')+projectRow+groupRows.join('');
    $('#monthly-grid').innerHTML=`<table class="weekly-table monthly-table"><thead><tr><th scope="col" class="weekly-corner">Tipo</th>${headers}</tr></thead><tbody>${rows}</tbody></table>`;
  }
  function renderWeeklyGroups(dates){
    const dateLabel=value=>fmtDate(value,{day:'2-digit',month:'2-digit'});
    const actionCard=(kind,title,icon,color)=>{
      const list=getState().actions.filter(action=>!action.deleted&&(kind==='action'?!action.study&&!action.leisure:kind==='study'?action.study:action.leisure)&&(kind!=='leisure'||leisureInCalendar(action))).map(action=>{const date=dates.find(day=>kind==='leisure'?leisureIsScheduled(action,day):actionIsScheduled(action,day));return date?{action,date}:null;}).filter(Boolean).sort((a,b)=>a.date.localeCompare(b.date)||a.action.title.localeCompare(b.action.title,'pt-BR'));
      return groupViewCard(title,icon,color,list.map(({action,date})=>groupViewActionItem(action,kind,dateLabel(date))));
    };
    const taskCards=groupInWeeklyGroups('tasks-monthly')?MONTHLY_TASK_FREQUENCIES.map(frequency=>groupViewCard(`Tarefas ${TASK_FREQUENCY_PLURAL[frequency].toLowerCase()}`,'▦','#e6e9f3',groupViewCollectTasks(dates,task=>!task.consultation&&task.kind!=='block'&&task.frequency===frequency).map(entry=>groupViewTaskItem(entry,dateLabel)))):[];
    const occurrenceCards=Object.entries(OCCURRENCE_TYPES).map(([type,kind])=>{
      if(!groupInWeeklyGroups(`occurrence-${type}`))return'';
      const items=getState().occurrences.filter(item=>!item.deleted&&item.type===type).map(item=>({item,dates:dates.filter(date=>occurrenceAppearsOn(item,date)&&occurrenceVisibleOnDate(item,date))})).filter(entry=>entry.dates.length).sort((a,b)=>a.dates[0].localeCompare(b.dates[0])||a.item.title.localeCompare(b.item.title,'pt-BR'));
      return groupViewOccurrenceCard(type,kind,items,dateLabel);
    });
    const habitCard=groupInWeeklyGroups('habits')?groupViewHabitCard(activeHabits(),dates[3].slice(0,7),'week'):'';
    const weekProjectOccurrences=groupInWeeklyGroups('project-occurrences')?dates.flatMap(date=>projectOccurrenceEntriesForDate(date).map(entry=>projectOccurrenceGroupItem(entry,date))):[];
    const weekProjectOccurrenceCard=groupViewCard('Atividades de projetos','◈','#e6eef7',weekProjectOccurrences);
    const cards=[groupInWeeklyGroups('actions')?actionCard('action','Ações','✦','#f3e6d7'):'',groupInWeeklyGroups('studies')?actionCard('study','Estudos','✎','#e8e7f3'):'',groupInWeeklyGroups('leisure')?actionCard('leisure','Lazer','♡','#f4e1e9'):'',...taskCards,...occurrenceCards,habitCard,weekProjectOccurrenceCard].filter(Boolean);
    $('#weekly-groups').innerHTML=cards.length?cards.join(''):'<div class="empty-state"><span>▦</span><h3>Nenhum item nesta semana</h3><p>Ações, tarefas e acontecimentos da semana aparecem aqui.</p></div>';
  }
  function renderMonthlyGroups(monthDates){
    const monthKey=getSelectedMonthlyMonth(),dateLabel=value=>fmtDate(value,{day:'2-digit',month:'2-digit'});
    const actionSortKey=action=>action.schedule==='date'?action.scheduledDate||'':`${action.scheduledMonth||''}-${String(action.week||0).padStart(2,'0')}`;
    const actionCard=(kind,title,icon,color)=>{
      const list=getState().actions.filter(action=>!action.deleted&&!action.backlog&&(kind==='action'?!action.study&&!action.leisure:kind==='study'?action.study:action.leisure)&&(kind!=='leisure'||leisureInCalendar(action))&&((action.schedule==='date'&&(action.scheduledDate||'').startsWith(monthKey))||(action.schedule==='month'&&action.scheduledMonth===monthKey))).sort((a,b)=>actionSortKey(a).localeCompare(actionSortKey(b))||a.title.localeCompare(b.title,'pt-BR'));
      return groupViewCard(title,icon,color,list.map(action=>{
        const dateText=action.schedule==='date'?(action.scheduledDate?dateLabel(action.scheduledDate):'—'):(action.week?`Sem ${action.week}`:'Mês');
        return groupViewActionItem(action,kind,dateText);
      }));
    };
    const monthlyCards=groupInMonthly('tasks-monthly')?MONTHLY_TASK_FREQUENCIES.map(frequency=>groupViewCard(`Tarefas ${TASK_FREQUENCY_PLURAL[frequency].toLowerCase()}`,'▦','#e6e9f3',groupViewCollectTasks(monthDates,task=>!task.consultation&&task.kind!=='block'&&task.frequency===frequency).map(entry=>groupViewTaskItem(entry,dateLabel)))):[];
    const occurrenceCards=Object.entries(OCCURRENCE_TYPES).map(([type,kind])=>{
      if(!groupInMonthly(`occurrence-${type}`))return'';
      const items=getState().occurrences.filter(item=>!item.deleted&&item.type===type).map(item=>({item,dates:occurrenceViewDatesInMonth(item,monthKey).filter(date=>occurrenceVisibleOnDate(item,date))})).filter(entry=>entry.dates.length).sort((a,b)=>a.dates[0].localeCompare(b.dates[0])||a.item.title.localeCompare(b.item.title,'pt-BR'));
      return groupViewOccurrenceCard(type,kind,items,dateLabel);
    });
    const habitCard=groupInMonthly('habits')?groupViewHabitCard(activeHabits(),monthKey,'month'):'';
    const monthProjectOccurrences=groupInMonthly('project-occurrences')?monthDates.flatMap(date=>projectOccurrenceEntriesForDate(date).map(entry=>projectOccurrenceGroupItem(entry,date))):[];
    const monthProjectOccurrenceCard=groupViewCard('Atividades de projetos','◈','#e6eef7',monthProjectOccurrences);
    const cards=[groupInMonthly('actions')?actionCard('action','Ações','✦','#f3e6d7'):'',groupInMonthly('studies')?actionCard('study','Estudos','✎','#e8e7f3'):'',groupInMonthly('leisure')?actionCard('leisure','Lazer','♡','#f4e1e9'):'',...monthlyCards,...occurrenceCards,habitCard,monthProjectOccurrenceCard].filter(Boolean);
    $('#monthly-groups').innerHTML=cards.length?cards.join(''):'<div class="empty-state"><span>▦</span><h3>Nenhum item neste mês</h3><p>Ações, tarefas e acontecimentos do mês aparecem aqui.</p></div>';
  }
  function groupViewCard(title,icon,color,items){
    return items.length?`<section class="planner-block monthly-group" style="--area-color:${color}"><h2><span class="planner-heading-icon" aria-hidden="true">${icon}</span><span>${escapeHTML(title)}</span><span class="monthly-group-count">${items.length}</span></h2><div class="planner-block-body">${items.join('')}</div></section>`:'';
  }
  function groupViewActionItem(action,kind,dateText){
    const area=kind==='action'?getState().actionAreas.find(entry=>entry.id===action.areaId&&!entry.deleted):null,leisure=kind==='leisure',done=leisure?leisureItemStatus(action)==='done':action.completed;
    const attribute=kind==='study'?`data-open-study="${escapeHTML(action.id)}"`:kind==='leisure'?`data-open-leisure="${escapeHTML(action.id)}"`:`data-open-action="${escapeHTML(action.id)}"`;
    const status=leisure?`<small>${escapeHTML([leisureStatusLabel(action,leisureItemStatus(action)),leisureFinishedDate(action)?fmtDate(leisureFinishedDate(action),{day:'2-digit',month:'2-digit'}):''].filter(Boolean).join(' · '))}</small>`:'';
    return `<button type="button" class="monthly-group-item${done?' is-done':''}" ${attribute}><span class="monthly-group-date">${escapeHTML(dateText)}</span><span class="monthly-group-copy"><strong>${escapeHTML(kind==='leisure'?leisureDisplayTitle(action):actionDisplayTitle(action))}</strong>${status}${area?`<small>${escapeHTML(area.name)}</small>`:''}</span>${done?'<span class="monthly-group-done" aria-hidden="true">✓</span>':''}</button>`;
  }
  function groupViewCollectTasks(dates,filter){
    const found=new Map();
    for(const date of dates){
      const day=getState().taskHistory[date],snapshots=day?.tasks||{},excluded=day?.excludedTasks||{};
      for(const [id,snapshot] of Object.entries(snapshots)){
        if(excluded[id])continue;
        const catalog=getState().tasks.find(task=>task.id===id);if(catalog?.deleted)continue;
        const source={...snapshot,taskId:id};
        if(!filter(source))continue;
        found.set(id+'|'+date,{id,date,source});
      }
      for(const task of getState().tasks){
        if(task.deleted||excluded[task.id]||found.has(task.id+'|'+date)||!filter(task))continue;
        if(taskIsScheduled(task,date))found.set(task.id+'|'+date,{id:task.id,date,source:{...task,taskId:task.id}});
      }
    }
    return [...found.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.source.name.localeCompare(b.source.name,'pt-BR'));
  }
  function groupViewTaskItem({id,date,source},dateLabel){
    const completed=taskOccurrenceStatus(source)==='completed',postponed=taskPostponementBadge(source,date);
    return `<button type="button" class="monthly-group-item${completed?' is-done':''}" data-open-task="${escapeHTML(id)}" data-task-date="${date}"><span class="monthly-group-date">${dateLabel(date)}</span><span class="monthly-group-copy"><strong>${escapeHTML(source.name)}</strong>${postponed}</span>${completed?'<span class="monthly-group-done" aria-hidden="true">✓</span>':''}</button>`;
  }
  function groupViewOccurrenceCard(type,kind,items,dateLabel){
    return groupViewCard(`${kind.label}s`,kind.icon,'#e8e6f2',items.map(({item,dates})=>{const completed=occurrenceCompletedOn(item,dates[0]);return `<button type="button" class="monthly-group-item${completed?' is-done':''}" data-open-occurrence="${escapeHTML(item.id)}" data-occurrence-date="${dates[0]}"><span class="monthly-group-date">${dateLabel(dates[0])}</span><span class="monthly-group-copy"><strong>${escapeHTML(item.title)}</strong>${dates.length>1?`<small>até ${dateLabel(dates[dates.length-1])}</small>`:''}</span></button>`;}));
  }
  function groupViewHabitCard(entries,monthKey,mode){
    return groupViewCard('Hábitos','↻','#e8f1ec',entries.map(({project,task})=>{
      const progress=habitProgress(task,monthKey);
      const dateText=mode==='week'?(progress.expected?`${progress.done}/${progress.expected}`:'—'):(progress.percent===null?'—':`${Math.round(progress.percent)}%`);
      const detail=mode==='week'?`${project.title} · ${progress.prorated?'esperado até hoje':'esperado mensal'}`:`${progress.expected?`${progress.done}/${progress.expected}${progress.prorated?' até hoje':' no mês'}`:'sem esperado'} · ${project.title}`;
      return `<button type="button" class="monthly-group-item habit-item" style="--habit-color:${escapeHTML(projectAreaColor(project))}" data-open-habit="${escapeHTML(task.id)}" data-open-habit-month="${monthKey}" data-project-id="${escapeHTML(project.id)}"><span class="monthly-group-date">${escapeHTML(dateText)}</span><span class="monthly-group-copy"><strong>${escapeHTML(task.title)}</strong><small>${escapeHTML(detail)}</small></span>${progress.percent===100?'<span class="monthly-group-done" aria-hidden="true">✓</span>':''}</button>`;
    }));
  }
  function weekRoutinesFor(date){
    const history=getState().history[date];
    if(date<isoToday()&&history&&(Object.keys(history.routines||{}).length||history.finalized))return Object.values(history.routines||{}).filter(routine=>!history.excludedRoutines?.[routine.routineId]).map(routine=>({id:routine.routineId,icon:routine.icon,name:routine.name}));
    return getState().routines.filter(routine=>!routine.deleted&&dayIsScheduled(routine,date)&&!history?.excludedRoutines?.[routine.id]);
  }
  function renderNotes(){
    $('#planner-notes-date').textContent=fmtDate(getSelectedDate());
    const input=$('#planner-notes-input');
    if(getRenderedNotesDate()!==getSelectedDate()||document.activeElement!==input)input.value=getState().dayNotes?.[getSelectedDate()]?.text||'';
    setRenderedNotesDate(getSelectedDate());
  }
  function renderEntries(){
    const input=$('#planner-entries-input');
    if(document.activeElement!==input)input.value=getState().globalEntries?.text||'';
  }
  function renderWeeklyNotes(dates){
    const label=`${fmtDate(dates[0],{day:'numeric',month:'short'})} a ${fmtDate(dates[6],{day:'numeric',month:'short',year:'numeric'})}`;
    $('#weekly-notes-range').textContent=label;$('#weekly-registry-range').textContent=label;
    const notes=$('#weekly-notes-input');if(document.activeElement!==notes)notes.value=getState().weekNotes?.[dates[0]]?.text||'';
    const registry=$('#weekly-registry-input');if(document.activeElement!==registry)registry.value=getState().weekRegistries?.[dates[0]]?.text||'';
  }
  function renderMonthlyNotes(monthKey){
    const label=fmtDate(`${monthKey}-01`,{month:'long',year:'numeric'});
    $('#monthly-notes-range').textContent=label;$('#monthly-registry-range').textContent=label;
    const notes=$('#monthly-notes-input');if(document.activeElement!==notes)notes.value=getState().monthNotes?.[monthKey]?.text||'';
    const registry=$('#monthly-registry-input');if(document.activeElement!==registry)registry.value=getState().monthRegistries?.[monthKey]?.text||'';
  }

    return {
      renderTimeline,
      updateTimelineNow,
      renderPlanner,
      renderWeekly,
      renderMonthly,
      renderWeeklyGroups,
      renderMonthlyGroups,
      groupViewCard,
      groupViewActionItem,
      groupViewCollectTasks,
      groupViewTaskItem,
      groupViewOccurrenceCard,
      groupViewHabitCard,
      weekRoutinesFor,
      renderNotes,
      renderEntries,
      renderWeeklyNotes,
      renderMonthlyNotes,
    };
  }

  return { createPlannerRender };
});
