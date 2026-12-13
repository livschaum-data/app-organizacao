/*
 * Catálogo compartilhado por Estudos e Lazer.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraCatalogRender = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createCatalogRender(deps) {
    const {
      getStudyView, getLeisureView, getSelectedStudyMonth, getSelectedStudyWeekDate,
      getSelectedLeisureMonth, getSelectedLeisureWeekDate, studyCard, leisureCard,
      actionIsScheduled, actionMonth, actionWeek, monthWeekMatches, monthWeekLabel,
      monthlyWeeksFor, monthlyWeekHeader, weeklyHeaders, releaseTopScrolls, setupTopScroll,
      $, escapeHTML, fmtDate, weekDates,
    } = deps;

  function renderCatalogSchedule(items,target,label,editAttr,options={}){
    releaseTopScrolls($(target));
    const dates=weekDates(label==='Lazer'?getSelectedLeisureWeekDate():getSelectedStudyWeekDate()),month=label==='Lazer'?getSelectedLeisureMonth():getSelectedStudyMonth();
    const studyMode=label==='Estudos',card=item=>studyMode?studyCard(item,{drag:true}):leisureCard(item,{drag:true});
    const annualNavigation=options.annualNavigation===true,unscheduledColumn=options.unscheduledColumn===true;
    if((label==='Lazer'?getLeisureView():getStudyView())==='week'){
      const months=new Set(dates.map(date=>date.slice(0,7)));
      const datedItems=unscheduledColumn?items.filter(item=>item.schedule==='date'&&dates.includes(item.scheduledDate)):items;
      const unscheduledItems=unscheduledColumn?items.filter(item=>item.schedule==='month'&&months.has(item.scheduledMonth)&&(!Number(item.week)||dates.some(date=>monthWeekMatches(item.week,date)))):[];
      const cells=dates.map(date=>`<td data-catalog-date="${date}"${studyMode?` data-study-week-date="${date}"`:` data-catalog-week-date="${date}"`}><div class="weekly-action-dropzone">${datedItems.filter(item=>actionIsScheduled(item,date)).map(card).join('')}</div></td>`).join('');
      if(unscheduledColumn){
        const unscheduledCards=unscheduledItems.map(card).join('');
        $(target).innerHTML=`<h3 class="action-period-title">${escapeHTML(fmtDate(dates[0],{day:'numeric',month:'short'}))} a ${escapeHTML(fmtDate(dates[6],{day:'numeric',month:'short',year:'numeric'}))}</h3><div class="weekly-scroll"><table class="weekly-table action-week-table action-weekly-table"><thead><tr><th scope="col" class="weekly-corner">${label}</th>${weeklyHeaders(dates,'actions')}<th scope="col" class="monthly-week monthly-week-undated"><span class="monthly-week-pill">não agendadas</span><small>mês ou semana</small></th></tr></thead><tbody><tr style="--area-color:${label==='Lazer'?'#f4e1e9':'#e8e7f3'}"><th scope="row"><span class="weekly-area-icon">${label==='Lazer'?'♡':'✎'}</span><span>Com data</span></th>${cells}<td class="monthly-undated-cell">${unscheduledCards||'<span class="planner-empty">Nenhum item.</span>'}</td></tr></tbody></table></div>`;
        return;
      }
      const undatedCards=items.filter(item=>item.schedule==='month'&&!item.week).map(card).join('');
      $(target).innerHTML=`<h3 class="action-period-title">${escapeHTML(fmtDate(dates[0],{day:'numeric',month:'short'}))} a ${escapeHTML(fmtDate(dates[6],{day:'numeric',month:'short',year:'numeric'}))}</h3><div class="action-monthly-layout"><div class="weekly-scroll"><table class="weekly-table action-week-table"><thead><tr><th scope="col" class="weekly-corner">${label}</th>${weeklyHeaders(dates,'actions')}</tr></thead><tbody><tr style="--area-color:${label==='Lazer'?'#f4e1e9':'#e8e7f3'}"><th scope="row"><span class="weekly-area-icon">${label==='Lazer'?'♡':'✎'}</span><span>Planejado</span></th>${cells}</tr></tbody></table></div><aside class="action-monthly-undated"><h4>Sem data específica</h4><p>Itens agendados por mês ou semana.</p><div>${undatedCards||'<span class="planner-empty">Nenhum item.</span>'}</div></aside></div>`;
      return;
    }
    if((label==='Lazer'?getLeisureView():getStudyView())==='monthly'){
      const weeks=monthlyWeeksFor(month),headers=weeks.map(week=>monthlyWeekHeader(month,week)).join('');
      const monthItems=items.filter(item=>actionMonth(item)===month),datedItems=monthItems.filter(item=>item.schedule==='date'||Number(item.week)>0),undatedItems=monthItems.filter(item=>item.schedule==='month'&&!item.week);
      const cells=weeks.map(week=>`<td${studyMode?` data-study-month-week="${week}"`:` data-catalog-month-week="${week}"`}>${datedItems.filter(item=>actionWeek(item)===week).map(card).join('')}</td>`).join('');
      const undatedCards=undatedItems.map(card).join('');
      const body=monthItems.length?`<tr style="--area-color:${label==='Lazer'?'#f4e1e9':'#e8e7f3'}"><th scope="row"><span class="weekly-area-icon">${label==='Lazer'?'♡':'✎'}</span><span>Planejado</span></th>${cells}<td class="monthly-undated-cell">${undatedCards||'<span class="planner-empty">Nenhum item</span>'}</td></tr>`:`<tr><td colspan="${weeks.length+2}" class="monthly-empty">${label==='Estudos'?'Nenhuma matéria neste mês.':'Nenhum item neste mês.'}</td></tr>`;
      $(target).innerHTML=`<h3 class="action-period-title">${escapeHTML(fmtDate(`${month}-01`,{month:'long',year:'numeric'}))}</h3><div class="weekly-scroll"><table class="weekly-table monthly-table action-monthly-table"><thead><tr><th scope="col" class="weekly-corner">${label}</th>${headers}<th scope="col" class="monthly-week monthly-week-undated"><span class="monthly-week-pill">sem data</span><small>mês inteiro</small></th></tr></thead><tbody>${body}</tbody></table></div>`;
      return;
    }
    const year=month.slice(0,4),months=Array.from({length:12},(_,index)=>`${year}-${String(index+1).padStart(2,'0')}`),columns=months.map((key,index)=>{
      const entries=items.filter(item=>actionMonth(item)===key),selected=annualNavigation&&key===month;
      const monthLabel=`<span class="annual-month-label${annualNavigation?` annual-month-${index+1}`:''}">${escapeHTML(fmtDate(`${key}-01`,{month:'short'}))}</span>`,monthTarget=studyMode?` data-study-month="${key}"`:'',monthAction=studyMode?`data-open-study-month="${key}"`:`data-open-leisure-month="${key}"`;
      return `<section class="action-month-column${selected?' is-selected':''}" data-catalog-month="${key}"${annualNavigation?monthTarget:''}><header>${annualNavigation?`<button type="button" class="annual-month-link" ${monthAction}>${monthLabel}</button>`:monthLabel}<b>${entries.length}</b></header><div class="action-card-list">${entries.map(card).join('')||'<p class="planner-empty">—</p>'}</div></section>`;
    }).join('');
    $(target).innerHTML=`<h3 class="action-period-title">${year}</h3><div class="action-month-board" role="region" aria-label="${label} por mês" tabindex="0">${columns}</div>`;
    if(annualNavigation){const container=$(target),board=container?.querySelector('.action-month-board'),selected=board?.querySelector('.action-month-column.is-selected');if(board&&selected)board.scrollLeft=Math.max(0,selected.offsetLeft-board.offsetLeft-12);}
    setupTopScroll($(target)?.querySelector('.action-month-board'));
  }

    return { renderCatalogSchedule };
  }

  return { createCatalogRender };
});
