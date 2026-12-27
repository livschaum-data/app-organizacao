/*
 * Eventos de Resumo, Medidas e Esmaltes.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraRecordsEvents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function bindRecordsEvents(deps) {
    const {
      getSelectedSummaryMonth, setSelectedSummaryMonth, setSelectedSummaryView,
      getSelectedEsmaltesMonth, setSelectedEsmaltesMonth, setSelectedMedidasView,
      setSelectedMedidasPeriod, setSelectedMedidasMode, setSelectedMedidaKey,
      getMedidasSearch, setMedidasSearch, $, $$, isoToday, renderSummary,
      renderSummaryWorkspace, renderEsmaltes, esmaltesLatestMonth, openEsmalteDialog,
      renderMedidas, openMeasurementDialog, exportMeasurementsCSV, importarLegadoAutomatico,
      importarLegadoMedidas, deleteMeasurement, filtrarMedidasHistorico, showMedidasTip,
      hideMedidasTip, saveMeasurement, deleteEsmalte, saveEsmalte, setSelectedDate, setSection,
      setTaskView, setView,
    } = deps;

  const shiftSummaryMonth=amount=>{const [year,month]=getSelectedSummaryMonth().split('-').map(Number);const date=new Date(year,month-1+amount,1);setSelectedSummaryMonth(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`);renderSummary();};
  $('#summary-prev-month').onclick=()=>shiftSummaryMonth(-1);$('#summary-next-month').onclick=()=>shiftSummaryMonth(1);
  $('#summary-today').onclick=()=>{setSelectedSummaryMonth(isoToday().slice(0,7));renderSummary();};
  $('#summary-date').onchange=event=>{if(event.target.value){setSelectedSummaryMonth(event.target.value);renderSummary();}};
  $$('.summary-tab').forEach(button=>button.onclick=()=>{const view=button.dataset.summaryView;setSelectedSummaryView(view==='notas'?'notas':view==='recordacoes'?'recordacoes':view==='esmaltes'?'esmaltes':view==='medidas'?'medidas':'summary');renderSummaryWorkspace();});
  $('#summary-esmaltes').addEventListener('click',event=>{if(event.target.closest('[data-add-esmalte]')){openEsmalteDialog();return;}const editChip=event.target.closest('[data-edit-esmalte]');if(editChip){openEsmalteDialog(editChip.dataset.editEsmalte);return;}const shift=event.target.closest('[data-esmalte-month-shift]');if(shift){const [year,month]=getSelectedEsmaltesMonth().split('-').map(Number),date=new Date(year,month-1+Number(shift.dataset.esmalteMonthShift),1);setSelectedEsmaltesMonth(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`);renderEsmaltes();return;}if(event.target.closest('[data-esmalte-month-today]')){setSelectedEsmaltesMonth(isoToday().slice(0,7));renderEsmaltes();return;}if(event.target.closest('[data-esmalte-month-latest]')){setSelectedEsmaltesMonth(esmaltesLatestMonth());renderEsmaltes();}});
  $('#summary-esmaltes').addEventListener('change',event=>{if(event.target.matches('[data-esmalte-month]')){setSelectedEsmaltesMonth(event.target.value||esmaltesLatestMonth());renderEsmaltes();}});
  $('#summary-medidas').addEventListener('click',event=>{
    const viewTab=event.target.closest('[data-medidas-view]');
    if(viewTab){setSelectedMedidasView(viewTab.dataset.medidasView);renderMedidas();return;}
    if(event.target.closest('[data-medida-open]')){openMeasurementDialog();return;}
    if(event.target.closest('[data-medida-export]')){exportMeasurementsCSV();return;}
    if(event.target.closest('[data-medida-import-auto]')){importarLegadoAutomatico();return;}
    if(event.target.closest('[data-medida-import]')){importarLegadoMedidas();return;}
    const period=event.target.closest('[data-medida-period]');
    if(period){setSelectedMedidasPeriod(period.dataset.medidaPeriod);renderMedidas();return;}
    const mode=event.target.closest('[data-medida-mode]');
    if(mode){setSelectedMedidasMode(mode.dataset.medidaMode);renderMedidas();return;}
    const edit=event.target.closest('[data-edit-measurement]');
    if(edit){openMeasurementDialog(edit.dataset.editMeasurement);return;}
    const remove=event.target.closest('[data-delete-measurement]');
    if(remove){deleteMeasurement(remove.dataset.deleteMeasurement);}
  });
  $('#summary-medidas').addEventListener('change',event=>{if(event.target.matches('#medidas-medida-select')){setSelectedMedidaKey(event.target.value||'cintura');renderMedidas();}else if(event.target.matches('#medidas-import-file')){importarLegadoMedidas(event.target.files?.[0]);}});
  $('#summary-medidas').addEventListener('input',event=>{
    if(event.target.matches('#medidas-search')){setMedidasSearch(event.target.value);filtrarMedidasHistorico();}
  });
  $('#summary-medidas').addEventListener('pointerover',showMedidasTip);
  $('#summary-medidas').addEventListener('pointerout',hideMedidasTip);
  $('#summary-medidas').addEventListener('focusin',showMedidasTip);
  $('#summary-medidas').addEventListener('focusout',hideMedidasTip);
  $('#summary-open-task-review').onclick=()=>{setSection('tasks');setTaskView('review');window.scrollTo({top:0,behavior:'smooth'});};
  $('#notas-list').addEventListener('click',event=>{const button=event.target.closest('[data-open-day-note]');if(!button)return;setSelectedDate(button.dataset.openDayNote);setSection('planner');if(typeof window!=='undefined')window.scrollTo({top:0,behavior:'smooth'});});
  $('#summary-content').addEventListener('click',event=>{const button=event.target.closest('[data-summary-date][data-summary-section]');if(!button)return;setSelectedDate(button.dataset.summaryDate);setSection(button.dataset.summarySection==='tasks'?'tasks':'routines');if(button.dataset.summarySection==='tasks')setTaskView('day');else setView('day');});
  $('#measurement-form').addEventListener('submit',saveMeasurement);
  $('#close-measurement').onclick=$('#cancel-measurement').onclick=()=>$('#measurement-dialog').close();
  $('#delete-measurement').onclick=()=>deleteMeasurement($('#measurement-id').value);
  $('#esmalte-form').addEventListener('submit',saveEsmalte);
  $('#close-esmalte').onclick=$('#cancel-esmalte').onclick=()=>$('#esmalte-dialog').close();
  $('#delete-esmalte').onclick=()=>deleteEsmalte($('#esmalte-id').value);
  }

  return { bindRecordsEvents };
});
