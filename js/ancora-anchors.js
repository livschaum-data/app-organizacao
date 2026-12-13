/*
 * Âncoras: visões diária, semanal, mensal e anual, filtros, diálogo e movimentação.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraAnchors = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createAnchors(deps) {
    const {
      getState, setAnchorView, getSelectedAnchorArea, setSelectedAnchorArea,
      getSelectedAnchorSchedule, setSelectedAnchorSchedule, getSelectedAnchorDate,
      getSelectedAnchorWeekDate, getSelectedAnchorMonth, getSelectedAnchorYear,
      $, $$, isoToday, stamp, uid, fmtDate, escapeHTML, weekDates, monthlyWeeksFor,
      monthWeekRange, monthWeekLabel, weeklyHeaders, setupTopScroll, dayIsScheduled,
      orderedAreas, AREA_ICONS, WEEKDAYS, MONTH_WEEK_OPTIONS, buildWeekdayOptions,
      setSection, renderAnchorTypeSettings, renderPlanner, renderWeekly, toast, confirm,
      saveLocal, render,
    } = deps;

  function anchorDatesInMonth(anchor,monthKey){const [year,month]=monthKey.split('-').map(Number),length=new Date(year,month,0).getDate(),dates=[];for(let day=1;day<=length;day++){const date=`${monthKey}-${String(day).padStart(2,'0')}`;if(dayIsScheduled(anchor,date))dates.push(date);}return dates;}
  function anchorHasSchedule(anchor){return anchor.scheduleType==='day'?(anchor.weekdays||[]).length>0:anchor.scheduleType==='week'?(anchor.monthWeeks||[]).length>0:anchor.scheduleType==='month'?(anchor.scheduledMonths||[]).length>0:false;}
  function anchorAppearsInMonth(anchor,monthKey){if(!anchorHasSchedule(anchor))return false;if(anchor.startDate&&`${monthKey}-31`<anchor.startDate||anchor.endDate&&`${monthKey}-01`>anchor.endDate)return false;if(anchor.scheduleType==='month')return anchor.scheduledMonths.includes(Number(monthKey.slice(5,7)));if(anchor.scheduleType==='week')return anchor.monthWeeks.length>0;return anchorDatesInMonth(anchor,monthKey).length>0;}
  function anchorPlanningCard(anchor,detail='',dragWeek=null){return `<button type="button" class="weekly-anchor weekly-global-item anchor-planning-card" data-edit-anchor="${escapeHTML(anchor.id)}"${dragWeek!==null?` draggable="true" data-drag-anchor-month="${escapeHTML(anchor.id)}" data-drag-anchor-week="${escapeHTML(dragWeek)}"`:''}><span aria-hidden="true">${escapeHTML(anchor.icon||'✦')}</span><span>${escapeHTML(anchor.title)}${detail?`<small>${escapeHTML(detail)}</small>`:''}</span></button>`;}
  function anchorAreaLink(area){const icon=AREA_ICONS[area.id]||'✦';return `<button type="button" class="anchor-area-link" data-anchor-area-link="${escapeHTML(area.id)}" aria-label="Ver a lista de âncoras do tipo ${escapeHTML(area.name)}" title="Ver âncoras do tipo ${escapeHTML(area.name)}"><span class="weekly-area-icon" aria-hidden="true">${icon}</span><span>${escapeHTML(area.name)}</span></button>`;}
  function anchorTypeLink(anchor,areaById){const area=areaById.get(anchor.areaId),name=area?.name||'Tipo indisponível';return area?`<button type="button" class="anchor-type-link" data-anchor-area-link="${escapeHTML(area.id)}" aria-label="Ver a lista de âncoras do tipo ${escapeHTML(name)}" title="Ver âncoras do tipo ${escapeHTML(name)}">${escapeHTML(name)}</button>`:`<span>${escapeHTML(name)}</span>`;}
  function setAnchorTab(view){setAnchorView(view);$$('.anchor-tab').forEach(tab=>tab.classList.toggle('active',tab.dataset.anchorView===view));$$('.anchor-view').forEach(el=>el.classList.toggle('active-view',el.id===`anchor-view-${view}`));$('#add-anchor').classList.toggle('hidden',view==='areas');}
  function openAnchorListForArea(areaId=''){setSelectedAnchorArea(areaId||'');setSelectedAnchorSchedule('');setAnchorTab('list');setSection('anchors');renderAnchors();window.scrollTo({top:0,behavior:'smooth'});}
  function renderAnchorViews(areas,areaById){
    const anchors=getState().anchors.filter(anchor=>!anchor.deleted),rowsForDates=dates=>areas.map(area=>{const cells=dates.map(date=>`<td>${anchors.filter(anchor=>anchor.areaId===area.id&&dayIsScheduled(anchor,date)).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')).map(anchor=>anchorPlanningCard(anchor)).join('')}</td>`).join('');return `<tr style="--area-color:${escapeHTML(area.color)}"><th scope="row">${anchorAreaLink(area)}</th>${cells}</tr>`;}).join('');
    $('#anchor-day-date').value=getSelectedAnchorDate();$('#anchor-day-label').textContent=fmtDate(getSelectedAnchorDate());$('#anchor-day-today').classList.toggle('hidden',getSelectedAnchorDate()===isoToday());
    const dayAnchors=anchors.filter(anchor=>dayIsScheduled(anchor,getSelectedAnchorDate())).sort((a,b)=>(areaById.get(a.areaId)?.order??999)-(areaById.get(b.areaId)?.order??999)||a.title.localeCompare(b.title,'pt-BR'));
    $('#anchor-day-list').innerHTML=dayAnchors.length?dayAnchors.map(anchor=>`<article class="anchor-card"><span class="anchor-icon">${escapeHTML(anchor.icon||'✦')}</span><div class="anchor-info"><strong>${escapeHTML(anchor.title)}</strong><small>${anchorTypeLink(anchor,areaById)}${anchor.scheduledTime?` · ${escapeHTML(anchor.scheduledTime)}`:''}</small>${anchor.description?`<p>${escapeHTML(anchor.description)}</p>`:''}</div><button type="button" class="small-edit" data-edit-anchor="${escapeHTML(anchor.id)}">Editar</button></article>`).join(''):'<div class="empty-state"><h3>Nenhuma âncora neste dia</h3><p>Escolha outra data ou crie uma nova âncora.</p></div>';
    const week=weekDates(getSelectedAnchorWeekDate());$('#anchor-week-date').value=getSelectedAnchorWeekDate();$('#anchor-week-label').textContent=`${fmtDate(week[0],{day:'numeric',month:'short'})} a ${fmtDate(week[6],{day:'numeric',month:'short',year:'numeric'})}`;$('#anchor-week-today').classList.toggle('hidden',week.includes(isoToday()));$('#anchor-week-grid').innerHTML=`<table class="weekly-table"><thead><tr><th scope="col" class="weekly-corner">Tipo</th>${weeklyHeaders(week,'actions')}</tr></thead><tbody>${rowsForDates(week)}</tbody></table>`;
    const weeks=monthlyWeeksFor(getSelectedAnchorMonth());$('#anchor-month-date').value=getSelectedAnchorMonth();$('#anchor-month-label').textContent=fmtDate(`${getSelectedAnchorMonth()}-01`,{month:'long',year:'numeric'});$('#anchor-month-today').classList.toggle('hidden',getSelectedAnchorMonth()===isoToday().slice(0,7));
    const monthHeaders=weeks.map(week=>{const [start,end]=monthWeekRange(getSelectedAnchorMonth(),week),startKey=`${start.getFullYear()}-${String(start.getMonth()+1).padStart(2,'0')}-${String(start.getDate()).padStart(2,'0')}`,endKey=`${end.getFullYear()}-${String(end.getMonth()+1).padStart(2,'0')}-${String(end.getDate()).padStart(2,'0')}`;return `<th scope="col" class="monthly-week monthly-week-${week}"><span class="monthly-week-pill">${monthWeekLabel(week).toLowerCase()}</span><small>${escapeHTML(fmtDate(startKey,{day:'numeric',month:'short'}))} a ${escapeHTML(fmtDate(endKey,{day:'numeric',month:'short'}))}</small></th>`}).join(''),monthRows=areas.map(area=>{const cells=weeks.map(week=>`<td data-anchor-month-week="${week}">${anchors.filter(anchor=>anchor.areaId===area.id&&anchor.scheduleType==='week'&&anchorAppearsInMonth(anchor,getSelectedAnchorMonth())&&(anchor.monthWeeks||[]).includes(week)).map(anchor=>anchorPlanningCard(anchor,monthWeekLabel(week),week)).join('')}</td>`).join('');return `<tr style="--area-color:${escapeHTML(area.color)}"><th scope="row">${anchorAreaLink(area)}</th>${cells}</tr>`;}).join('');$('#anchor-month-grid').innerHTML=`<table class="weekly-table monthly-table"><thead><tr><th scope="col" class="weekly-corner">Tipo</th>${monthHeaders}</tr></thead><tbody>${monthRows}</tbody></table>`;
    const months=Array.from({length:12},(_,index)=>`${getSelectedAnchorYear()}-${String(index+1).padStart(2,'0')}`);$('#anchor-annual-year').value=String(getSelectedAnchorYear());$('#anchor-annual-label').textContent=String(getSelectedAnchorYear());$('#anchor-annual-today').classList.toggle('hidden',getSelectedAnchorYear()===Number(isoToday().slice(0,4)));const annualHeaders=months.map((month,index)=>`<th scope="col" data-open-anchor-month="${month}"><button type="button" class="annual-month-link" data-open-anchor-month="${month}"><span class="annual-month-label annual-month-${index+1}">${escapeHTML(fmtDate(`${month}-01`,{month:'short'}))}</span></button></th>`).join(''),annualRows=areas.map(area=>{const cells=months.map(monthKey=>`<td>${anchors.filter(anchor=>anchor.areaId===area.id&&anchor.scheduleType==='month'&&anchorAppearsInMonth(anchor,monthKey)).map(anchor=>anchorPlanningCard(anchor)).join('')}</td>`).join('');return `<tr style="--area-color:${escapeHTML(area.color)}"><th scope="row">${anchorAreaLink(area)}</th>${cells}</tr>`;}).join('');$('#anchor-annual-grid').innerHTML=`<table class="weekly-table task-annual-table"><thead><tr><th scope="col" class="weekly-corner">Tipo</th>${annualHeaders}</tr></thead><tbody>${annualRows}</tbody></table>`;
    setupTopScroll($('#anchor-annual-grid'));
  }
  function renderAnchors(options={}){
    const areas=orderedAreas(),areaById=new Map(areas.map(area=>[area.id,area]));renderAnchorViews(areas,areaById);
    if(getSelectedAnchorArea()&&!areaById.has(getSelectedAnchorArea()))setSelectedAnchorArea('');$('#anchor-area-filter').innerHTML='<option value="">Todos os tipos</option>'+areas.map(area=>`<option value="${escapeHTML(area.id)}">${escapeHTML(area.name)}</option>`).join('');$('#anchor-area-filter').value=getSelectedAnchorArea();$('#anchor-schedule-filter').value=getSelectedAnchorSchedule();
    const scheduleLabel=anchor=>anchor.scheduleType==='week'?'Por semana':anchor.scheduleType==='month'?'Por mês':anchor.scheduleType==='day'?'Por dia':'Sem agendamento';
    const scheduleDetail=anchor=>{if(!anchorHasSchedule(anchor))return 'Sem opção marcada';if(anchor.scheduleType==='day')return (anchor.weekdays||[]).sort((a,b)=>a-b).map(day=>WEEKDAYS[day]).join(' · ');if(anchor.scheduleType==='week')return (anchor.monthWeeks||[]).sort((a,b)=>a-b).map(week=>monthWeekLabel(week).toLowerCase()).join(' · ');return (anchor.scheduledMonths||[]).sort((a,b)=>a-b).map(month=>fmtDate(`2020-${String(month).padStart(2,'0')}-01`,{month:'long'})).join(' · ');};
    const allAnchors=getState().anchors.filter(anchor=>!anchor.deleted&&(!getSelectedAnchorArea()||anchor.areaId===getSelectedAnchorArea())&&(!getSelectedAnchorSchedule()||(getSelectedAnchorSchedule()==='none'?!anchorHasSchedule(anchor):anchor.scheduleType===getSelectedAnchorSchedule()))).sort((a,b)=>(areaById.get(a.areaId)?.order??999)-(areaById.get(b.areaId)?.order??999)||a.title.localeCompare(b.title,'pt-BR'));
    $('#anchor-list').innerHTML=allAnchors.length?allAnchors.map(anchor=>`<article class="anchor-card"><span class="anchor-icon">${escapeHTML(anchor.icon||'✦')}</span><div class="anchor-info"><strong>${escapeHTML(anchor.title)}</strong><small>${anchorTypeLink(anchor,areaById)}</small>${anchor.description?`<p>${escapeHTML(anchor.description)}</p>`:''}</div><div class="anchor-schedule-column"><strong>${escapeHTML(scheduleLabel(anchor))}</strong><small>${escapeHTML(scheduleDetail(anchor))}</small></div><button type="button" class="small-edit" data-edit-anchor="${escapeHTML(anchor.id)}">Editar</button></article>`).join(''):'<div class="empty-state"><h3>Nenhuma âncora encontrada</h3><p>Altere os filtros ou crie uma nova âncora.</p></div>';
    renderAnchorTypeSettings();
  }
  function moveAnchorMonthWeek(id,fromWeek,toWeek){
    const anchor=getState().anchors.find(item=>item.id===id&&!item.deleted&&item.scheduleType==='week');if(!anchor||fromWeek===toWeek)return;
    const weeks=Array.isArray(anchor.monthWeeks)?anchor.monthWeeks.slice():[];const from=Number(fromWeek),to=Number(toWeek);if(!weeks.includes(from)||!Number.isInteger(to)||to<1||to>6)return;
    anchor.monthWeeks=weeks.filter(week=>Number(week)!==from);if(!anchor.monthWeeks.includes(to))anchor.monthWeeks.push(to);anchor.monthWeeks.sort((a,b)=>a-b);anchor.updatedAt=stamp();saveLocal();renderAnchors();toast(`Âncora movida para ${monthWeekLabel(to).toLowerCase()}.`);
  }
  function buildMonthWeekOptions(selected=[]){
    $('#anchor-month-week-options').innerHTML=MONTH_WEEK_OPTIONS.map(week=>`<label class="weekday-option"><input type="checkbox" value="${week}" ${selected.includes(week)?'checked':''}><span>${monthWeekLabel(week)}</span></label>`).join('');
  }
  function updateAnchorScheduleFields(){const type=$('#anchor-schedule-type').value;$('#anchor-weekdays-field').classList.toggle('hidden',type!=='day');$('#anchor-month-weeks-field').classList.toggle('hidden',type!=='week');$('#anchor-months-field').classList.toggle('hidden',type!=='month');}
  function buildAnchorMonthOptions(selected=[]){const labels=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];$('#anchor-month-options').innerHTML=labels.map((label,index)=>`<label class="weekday-option"><input type="checkbox" value="${index+1}" ${selected.includes(index+1)?'checked':''}><span>${label}</span></label>`).join('');}
  function openAnchorDialog(id=null){
    const anchor=getState().anchors.find(item=>item.id===id&&!item.deleted),areas=orderedAreas();
    if(!areas.length){toast('Crie um tipo de âncora em Configuração > Categorias antes de adicionar âncoras.');return;}
    $('#anchor-form').reset();$('#anchor-id').value=anchor?.id||'';
    $('#anchor-dialog-title').textContent=anchor?'Editar âncora':'Nova âncora';
    $('#anchor-title').value=anchor?.title||'';$('#anchor-icon').value=anchor?.icon||'✨';
    $('#anchor-description').value=anchor?.description||'';$('#anchor-time').value=anchor?.scheduledTime||'';$('#anchor-duration').value=anchor?.durationMinutes??'';$('#anchor-notes').value=anchor?.notes||'';$('#anchor-notes-field').classList.toggle('hidden',!anchor);
    $('#anchor-area').innerHTML=areas.map(area=>`<option value="${escapeHTML(area.id)}">${escapeHTML(area.name)}</option>`).join('');
    $('#anchor-area').value=anchor?.areaId||areas[0].id;
    $('#anchor-start').value=anchor?.startDate||'';$('#anchor-end').value=anchor?.endDate||'';$('#anchor-schedule-type').value=anchor?.scheduleType||'day';
    buildMonthWeekOptions(anchor?.monthWeeks||[]);buildAnchorMonthOptions(anchor?.scheduledMonths||[]);buildWeekdayOptions(anchor?.weekdays||[],'#anchor-weekday-options');updateAnchorScheduleFields();
    $('#delete-anchor').classList.toggle('hidden',!anchor);$('#anchor-dialog').showModal();
  }
  function saveAnchor(event){
    event.preventDefault();
    const id=$('#anchor-id').value||uid(),existing=getState().anchors.find(anchor=>anchor.id===id);
    const title=$('#anchor-title').value.trim(),scheduleType=$('#anchor-schedule-type').value,weekdays=scheduleType==='day'?$$('#anchor-weekday-options input:checked').map(input=>Number(input.value)):[],monthWeeks=scheduleType==='week'?$$('#anchor-month-week-options input:checked').map(input=>Number(input.value)):[],scheduledMonths=scheduleType==='month'?$$('#anchor-month-options input:checked').map(input=>Number(input.value)):[];
    if(!title){toast('Dê um nome à âncora.');return;}
    if(!orderedAreas().some(area=>area.id===$('#anchor-area').value)){toast('Escolha um tipo de âncora disponível.');return;}
    if($('#anchor-end').value&&$('#anchor-start').value&&$('#anchor-end').value<$('#anchor-start').value){toast('A data final precisa ser igual ou posterior à inicial.');return;}
    const next={id,title,icon:$('#anchor-icon').value.trim()||'✦',description:$('#anchor-description').value.trim(),notes:existing?$('#anchor-notes').value.trim():'',scheduledTime:$('#anchor-time').value,durationMinutes:$('#anchor-duration').value?Number($('#anchor-duration').value):null,areaId:$('#anchor-area').value,scheduleType,weekdays,monthWeeks,scheduledMonths,startDate:$('#anchor-start').value,endDate:$('#anchor-end').value,updatedAt:stamp(),deleted:false};
    if(existing)getState().anchors=getState().anchors.map(anchor=>anchor.id===id?next:anchor);else getState().anchors.push(next);
    saveLocal();$('#anchor-dialog').close();render();toast('Âncora salva.');
  }
  function deleteAnchor(){
    const anchor=getState().anchors.find(item=>item.id===$('#anchor-id').value);if(!anchor)return;
    if(!confirm(`Excluir a âncora “${anchor.title}”?`))return;
    anchor.deleted=true;anchor.updatedAt=stamp();saveLocal();$('#anchor-dialog').close();render();toast('Âncora excluída.');
  }

    return {
      anchorDatesInMonth,
      anchorHasSchedule,
      anchorAppearsInMonth,
      anchorPlanningCard,
      anchorAreaLink,
      anchorTypeLink,
      setAnchorTab,
      openAnchorListForArea,
      renderAnchorViews,
      renderAnchors,
      moveAnchorMonthWeek,
      buildMonthWeekOptions,
      updateAnchorScheduleFields,
      buildAnchorMonthOptions,
      openAnchorDialog,
      saveAnchor,
      deleteAnchor,
    };
  }

  return { createAnchors };
});
