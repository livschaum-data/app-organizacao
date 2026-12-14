/*
 * Resumo: visão mensal de pendências e navegação entre as abas do resumo.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraSummaryRender = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createSummaryRender(deps) {
    const {
      getSelectedSummaryMonth, getSelectedSummaryView, $, $$, isoToday, fmtDate, escapeHTML,
      weekDates, dayStatus, renderRecordacoes, renderNotas, renderEsmaltes, renderMedidas,
    } = deps;

  function renderSummary(){
    const openPeriods=new Set($$('#summary-content .summary-period[open]').map(period=>period.dataset.summaryPeriod));
    $('#summary-date').value=getSelectedSummaryMonth();
    $('#summary-today').classList.toggle('hidden',getSelectedSummaryMonth()===isoToday().slice(0,7));
    const [year,month]=getSelectedSummaryMonth().split('-').map(Number),length=new Date(year,month,0).getDate();
    const dates=Array.from({length},(_,index)=>`${getSelectedSummaryMonth()}-${String(index+1).padStart(2,'0')}`).filter(date=>date<=isoToday());
    const details=dates.map(date=>({date,...dayStatus(date)}));
    const pending=details.filter(day=>day.routinePending||day.taskPending);
    const counts=days=>({routines:days.filter(day=>day.routinePending).length,tasks:days.filter(day=>day.taskPending).length});
    const monthCounts=counts(details);
    const dayRow=day=>`<div class="summary-day${day.routinePending||day.taskPending?' is-pending':''}"><span>${escapeHTML(fmtDate(day.date,{weekday:'short',day:'numeric',month:'short'}))}</span><div>${day.routinePending?`<button type="button" data-summary-date="${day.date}" data-summary-section="routines">Rotinas pendentes →</button>`:''}${day.taskPending?`<button type="button" data-summary-date="${day.date}" data-summary-section="tasks">Tarefas pendentes →</button>`:''}</div></div>`;
    const weeks=new Map();
    for(const day of details){const monday=weekDates(day.date)[0];if(!weeks.has(monday))weeks.set(monday,[]);weeks.get(monday).push(day);}
    $('#summary-content').innerHTML=`<div class="summary-totals"><article><span>ROTINAS</span><strong>${monthCounts.routines}</strong><p>${monthCounts.routines===1?'dia incompleto':'dias incompletos'} no mês</p></article><article><span>TAREFAS</span><strong>${monthCounts.tasks}</strong><p>${monthCounts.tasks===1?'dia incompleto':'dias incompletos'} no mês</p></article></div><details class="summary-period" data-summary-period="month"${openPeriods.has('month')?' open':''}><summary><span>Mês de ${escapeHTML(fmtDate(`${getSelectedSummaryMonth()}-01`,{month:'long',year:'numeric'}))}</span><strong>${pending.length} ${pending.length===1?'dia pendente':'dias pendentes'}</strong></summary><div class="summary-days">${pending.length?pending.map(dayRow).join(''):'<p>Nenhum dia incompleto até agora.</p>'}</div></details><h2 class="summary-week-heading">Por semana</h2>${[...weeks].map(([monday,days])=>{const total=counts(days),pendingDays=days.filter(day=>day.routinePending||day.taskPending);return `<details class="summary-period" data-summary-period="${monday}"${openPeriods.has(monday)?' open':''}><summary><span>${escapeHTML(fmtDate(days[0].date,{day:'numeric',month:'short'}))} a ${escapeHTML(fmtDate(days[days.length-1].date,{day:'numeric',month:'short'}))}</span><strong>${total.routines} rotinas · ${total.tasks} tarefas</strong></summary><div class="summary-days">${pendingDays.length?pendingDays.map(dayRow).join(''):'<p>Nenhum dia incompleto nesta semana.</p>'}</div></details>`;}).join('')}`;
  }
  function renderSummaryWorkspace(){
    $$('.summary-tab').forEach(button=>{const active=button.dataset.summaryView===getSelectedSummaryView();button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});
    const notesView=getSelectedSummaryView()==='notas',recordsView=getSelectedSummaryView()==='recordacoes',esmaltesView=getSelectedSummaryView()==='esmaltes',medidasView=getSelectedSummaryView()==='medidas';
    $('#summary-panel').classList.toggle('hidden',notesView||recordsView||esmaltesView||medidasView);
    $('#summary-notas').classList.toggle('hidden',!notesView);
    $('#summary-recordacoes').classList.toggle('hidden',!recordsView);
    $('#summary-esmaltes').classList.toggle('hidden',!esmaltesView);
    $('#summary-medidas').classList.toggle('hidden',!medidasView);
    $('#summary-heading').textContent=notesView?'Notas.':recordsView?'Recordações.':esmaltesView?'Registro esmaltes.':medidasView?'Registro medidas.':'Resumo dos seus dias.';
    $('#summary-subtitle').textContent=notesView?'Abra um mês para ver as anotações de cada dia, semana e mês.':recordsView?'Abra um mês para ver os registros de cada semana.':esmaltesView?'Veja no calendário os esmaltes usados em cada dia.':medidasView?'Acompanhe peso, medidas corporais e observações ao longo do tempo.':'Veja quantos dias ainda têm rotinas ou tarefas pendentes.';
    $('#summary-month-navigator').classList.toggle('hidden',notesView||recordsView||esmaltesView||medidasView);
    if(notesView)renderNotas();else if(recordsView)renderRecordacoes();else if(esmaltesView)renderEsmaltes();else if(medidasView)renderMedidas();else renderSummary();
  }

    return {
      renderSummary,
      renderSummaryWorkspace,
    };
  }

  return { createSummaryRender };
});
