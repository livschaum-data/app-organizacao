/*
 * Tela principal de acontecimentos: anual, mensal, semanal, calendário, lista e revisão.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraOccurrencesScreen = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createOccurrencesScreen(deps) {
    const {
      getState, getSelectedOccurrenceMonth, getSelectedOccurrenceWeekDate, getOccurrenceView,
      $, $$, fmtDate, escapeHTML, isoToday, multiSelectValues, releaseTopScrolls, setupTopScroll,
      weeklyHeaders, monthlyWeeksFor, monthWeekRange, monthWeekLabel, monthWeekNumber, weekDates,
      OCCURRENCE_TYPES, occurrenceFrequencyKind, occurrenceStatusKind, occurrenceMonth,
      occurrenceVisibleInMonth, occurrenceViewDatesInMonth, occurrenceVisibleOnDate,
      occurrenceAppearsOn, occurrenceInstanceKey, occurrenceInstanceCompleted,
      occurrenceCard, renderOccurrenceCalendarCells, renderOccurrenceReview, renderOccurrenceList,
    } = deps;

  function renderOccurrences(){
    releaseTopScrolls($('#occurrences-content'));
    $('#occurrence-month').value=getSelectedOccurrenceMonth();
    $('#occurrence-current-month').classList.toggle('hidden',getSelectedOccurrenceMonth()===isoToday().slice(0,7));
    $('.occurrence-month-navigator').classList.toggle('hidden',getOccurrenceView()==='list'||getOccurrenceView()==='week'||getOccurrenceView()==='review'||getOccurrenceView()==='date');
    $('.occurrence-week-navigator').classList.toggle('hidden',getOccurrenceView()!=='week');
    $('#occurrence-list-filters').classList.toggle('hidden',getOccurrenceView()!=='list');
    $('#occurrence-calendar-filters').classList.toggle('hidden',getOccurrenceView()!=='date');
    $('#occurrence-review-filters').classList.toggle('hidden',getOccurrenceView()!=='review');
    $$('.occurrence-tab').forEach(button=>{const active=button.dataset.occurrenceView===getOccurrenceView();button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});
    const calendarView=getOccurrenceView()==='date',calendarTypes=calendarView?multiSelectValues('#occurrence-calendar-filter-type'):[],calendarFrequencies=calendarView?multiSelectValues('#occurrence-calendar-filter-frequency'):[],calendarStatuses=calendarView?multiSelectValues('#occurrence-calendar-filter-status'):[],items=getState().occurrences.filter(item=>!item.deleted&&(!calendarTypes.length||calendarTypes.includes(item.type))&&(!calendarFrequencies.length||calendarFrequencies.includes(occurrenceFrequencyKind(item)))&&(!calendarStatuses.length||calendarStatuses.includes(occurrenceStatusKind(item)))),[year,month]=getSelectedOccurrenceMonth().split('-').map(Number);
    if(getOccurrenceView()==='annual'){
      const months=Array.from({length:12},(_,index)=>`${year}-${String(index+1).padStart(2,'0')}`),headers=months.map((key,index)=>`<th scope="col" data-open-occurrence-month="${key}"><button type="button" class="annual-month-link" data-open-occurrence-month="${key}"><span class="annual-month-label annual-month-${index+1}">${escapeHTML(fmtDate(`${key}-01`,{month:'short'}))}</span></button></th>`).join(''),typeRows=Object.entries(OCCURRENCE_TYPES).map(([type,kind])=>{const cells=months.map(key=>{const entries=items.map(item=>{if(item.type!==type)return null;if(item.schedule==='month')return occurrenceMonth(item,year)===key&&occurrenceVisibleInMonth(item,key)?{item,date:`${key}-01`}:null;const dates=occurrenceViewDatesInMonth(item,key).filter(date=>occurrenceVisibleOnDate(item,date));return dates.length?{item,date:dates[0]}:null;}).filter(Boolean).sort((a,b)=>a.item.title.localeCompare(b.item.title,'pt-BR'));return `<td>${entries.map(({item,date})=>occurrenceCard(item,date)).join('')}</td>`;}).join('');return `<tr style="--area-color:#e8eeee"><th scope="row"><span class="weekly-area-icon" aria-hidden="true">${escapeHTML(kind.icon)}</span><span>${escapeHTML(kind.label)}s</span></th>${cells}</tr>`;}).join('');
      $('#occurrences-content').innerHTML=`<h3 class="action-period-title">${year}</h3><div class="weekly-scroll"><table class="weekly-table task-annual-table occurrence-annual-table"><thead><tr><th scope="col" class="weekly-corner">Tipo</th>${headers}</tr></thead><tbody>${typeRows}</tbody></table></div>`;
      setupTopScroll($('#occurrences-content .weekly-scroll'));
    }else if(getOccurrenceView()==='monthly'){
      const weeks=monthlyWeeksFor(getSelectedOccurrenceMonth()), headers=weeks.map(week=>{const [start,end]=monthWeekRange(getSelectedOccurrenceMonth(),week),key=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;return `<th scope="col" class="monthly-week monthly-week-${week}"><button type="button" class="monthly-week-link" data-open-occurrence-week="${key(start)}"><span class="monthly-week-pill">${monthWeekLabel(week).toLowerCase()}</span><small>${escapeHTML(fmtDate(key(start),{day:'numeric',month:'short'}))} a ${escapeHTML(fmtDate(key(end),{day:'numeric',month:'short'}))}</small></button></th>`;}).join('');
      const visibleDates=item=>occurrenceViewDatesInMonth(item,getSelectedOccurrenceMonth()).filter(date=>occurrenceVisibleOnDate(item,date));
      const entries=items.filter(item=>item.schedule==='month'?occurrenceMonth(item,year)===getSelectedOccurrenceMonth()&&occurrenceVisibleInMonth(item,getSelectedOccurrenceMonth()):visibleDates(item).length>0);
      const typeRows=Object.entries(OCCURRENCE_TYPES).map(([type,kind])=>{const cells=weeks.map(week=>{const cards=entries.flatMap(item=>{if(item.type!==type)return [];if(item.schedule==='month'&&!item.week)return [];if(item.monthWeeks?.length&&!item.monthWeeks.includes(week))return [];if(!item.monthWeeks?.length&&week===6)return [];const dates=visibleDates(item).filter(date=>monthWeekNumber(date)===week);return dates.length?[{item,date:dates[0]}]:[];}).sort((a,b)=>a.item.title.localeCompare(b.item.title,'pt-BR'));return `<td>${cards.map(({item,date})=>occurrenceCard(item,date)).join('')}</td>`;}).join('');return `<tr><th scope="row"><span class="weekly-area-icon" aria-hidden="true">${escapeHTML(kind.icon)}</span><span>${escapeHTML(kind.label)}s</span></th>${cells}</tr>`;}).join('');
      const monthOnly=entries.filter(item=>item.schedule==='month'&&!item.week).map(item=>occurrenceCard(item,`${getSelectedOccurrenceMonth()}-01`)).join('');
      $('#occurrences-content').innerHTML=`<h3 class="action-period-title">${escapeHTML(fmtDate(`${getSelectedOccurrenceMonth()}-01`,{month:'long',year:'numeric'}))}</h3><div class="weekly-scroll"><table class="weekly-table monthly-table"><thead><tr><th class="weekly-corner">Tipo</th>${headers}</tr></thead><tbody>${typeRows}</tbody></table></div>${monthOnly?`<section class="occurrence-month-undated"><h3>Sem data específica</h3><p>Agendados para algum momento deste mês.</p><div>${monthOnly}</div></section>`:''}`;
    }else if(getOccurrenceView()==='week'){
      const dates=weekDates(getSelectedOccurrenceWeekDate()), entries=items.filter(item=>item.schedule!=='month'&&dates.some(date=>occurrenceAppearsOn(item,date)&&occurrenceVisibleOnDate(item,date)));
      $('#occurrence-week-date').value=getSelectedOccurrenceWeekDate();
      $('#occurrence-week-today').classList.toggle('hidden',dates.includes(isoToday()));
      const typeRows=Object.entries(OCCURRENCE_TYPES).map(([type,kind])=>`<tr><th scope="row"><span class="weekly-area-icon" aria-hidden="true">${escapeHTML(kind.icon)}</span><span>${escapeHTML(kind.label)}s</span></th>${dates.map(date=>`<td>${entries.filter(item=>item.type===type&&occurrenceAppearsOn(item,date)&&occurrenceVisibleOnDate(item,date)).map(item=>occurrenceCard(item,date)).join('')}</td>`).join('')}</tr>`).join('');
      $('#occurrences-content').innerHTML=`<h3 class="action-period-title">${escapeHTML(fmtDate(dates[0],{day:'numeric',month:'short'}))} a ${escapeHTML(fmtDate(dates[6],{day:'numeric',month:'short',year:'numeric'}))}</h3><div class="weekly-scroll"><table class="weekly-table"><thead><tr><th class="weekly-corner">Tipo</th>${weeklyHeaders(dates,'occurrences')}</tr></thead><tbody>${typeRows}</tbody></table></div>`;
    }else if(getOccurrenceView()==='date'){
      const first=new Date(year,month-1,1),start=new Date(year,month-1,1-(first.getDay()+6)%7),last=new Date(year,month,0),weeks=Math.ceil(((first.getDay()+6)%7+last.getDate())/7),dateKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
      const heads=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'].map(label=>`<div class="action-calendar-heading">${label}</div>`).join('');
      const cells=renderOccurrenceCalendarCells(items,start,weeks,month);
      const monthOnly=items.filter(item=>item.schedule==='month'&&!item.week&&occurrenceMonth(item,year)===getSelectedOccurrenceMonth()&&occurrenceVisibleInMonth(item,getSelectedOccurrenceMonth())).map(item=>{const key=occurrenceInstanceKey(item),completed=occurrenceInstanceCompleted(item,key),statusText=[completed?'Concluído':'',item.consultative?'Consultivo':''].filter(Boolean).join(' · ');return `<div class="action-calendar-item occurrence-calendar-undated${completed?' is-complete':''}" draggable="true" data-drag-occurrence="${escapeHTML(item.id)}" style="--action-color:${escapeHTML(item.color||'#5DFF5D')}"><button type="button" class="occurrence-calendar-main" data-open-occurrence="${escapeHTML(item.id)}" data-occurrence-key="${escapeHTML(key)}"><span>${escapeHTML(item.icon||'◉')}</span><span class="occurrence-calendar-copy"><span class="occurrence-calendar-title">${escapeHTML(item.title)}</span>${statusText?`<small>${escapeHTML(statusText)}</small>`:''}</span></button></div>`;}).join('');
      const calendarNavigator=`<div class="date-navigator occurrence-calendar-navigator"><button type="button" class="round-button" data-occurrence-calendar-shift="-1" aria-label="Mês anterior">←</button><input type="month" value="${escapeHTML(getSelectedOccurrenceMonth())}" data-occurrence-calendar-month aria-label="Escolher mês do calendário de acontecimentos"><button type="button" class="round-button" data-occurrence-calendar-shift="1" aria-label="Próximo mês">→</button><button type="button" class="today-button${getSelectedOccurrenceMonth()===isoToday().slice(0,7)?' hidden':''}" data-occurrence-calendar-today>Atual</button></div>`;
      $('#occurrences-content').innerHTML=`<div class="occurrence-calendar-heading"><h3 class="action-period-title">${escapeHTML(fmtDate(`${getSelectedOccurrenceMonth()}-01`,{month:'long',year:'numeric'}))}</h3>${calendarNavigator}</div><div class="action-calendar-scroll"><div class="action-calendar">${heads}${cells}</div></div>${monthOnly?`<section class="occurrence-month-undated"><h3>Sem data específica</h3><p>Arraste para um dia do calendário para definir a data.</p><div>${monthOnly}</div></section>`:''}`;
    }else if(getOccurrenceView()==='review'){
      renderOccurrenceReview();
    }else renderOccurrenceList(items);
  }

    return {
      renderOccurrences,
    };
  }

  return { createOccurrencesScreen };
});
