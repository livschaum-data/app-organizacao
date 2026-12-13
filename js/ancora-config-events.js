/*
 * Eventos de Configuração e Âncoras.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraConfigEvents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function bindConfigEvents(deps) {
    const {
      setSelectedSettingsView, getSelectedAnchorArea, setSelectedAnchorArea,
      getSelectedAnchorSchedule, setSelectedAnchorSchedule, getSelectedAnchorDate,
      setSelectedAnchorDate, getSelectedAnchorWeekDate, setSelectedAnchorWeekDate,
      getSelectedAnchorMonth, setSelectedAnchorMonth, getSelectedAnchorYear,
      setSelectedAnchorYear, $, $$, isoToday, safeDate, openAnchorDialog, saveAnchor,
      deleteAnchor, saveDailyViewGroups, renderSettings, updateMenuIconPreview,
      sidebarLinkFor, sidebarDefaultIcon, moveMenuRow, resetMenuIcon, resetMenuIcons,
      saveMenuSettings, setAnchorTab, renderAnchors, openAnchorListForArea,
      updateAnchorScheduleFields, moveAnchorMonthWeek, openAreaDialog, saveArea, deleteArea,
      moveArea,
    } = deps;

  $('#add-anchor').onclick=()=>openAnchorDialog();$('#anchor-form').addEventListener('submit',saveAnchor);$('#delete-anchor').onclick=deleteAnchor;$('#daily-view-groups-form').addEventListener('submit',saveDailyViewGroups);
  $$('.settings-tab').forEach(button=>button.onclick=()=>{setSelectedSettingsView(['categories','menu'].includes(button.dataset.settingsView)?button.dataset.settingsView:'views');renderSettings();});
  $('#menu-icon-list').addEventListener('input',event=>{const input=event.target.closest('[data-menu-icon-input]');if(input)updateMenuIconPreview(input.closest('.menu-icon-row'));});
  $('#menu-icon-list').addEventListener('focusout',event=>{const input=event.target.closest('[data-menu-icon-input]');if(!input||input.value.trim())return;const link=sidebarLinkFor(input.dataset.menuIconInput);if(link){input.value=sidebarDefaultIcon(link);updateMenuIconPreview(input.closest('.menu-icon-row'));}});
  $('#menu-icon-list').addEventListener('change',event=>{const input=event.target.closest('[data-menu-icon-input]');if(!input||input.value.trim())return;const link=sidebarLinkFor(input.dataset.menuIconInput);if(link){input.value=sidebarDefaultIcon(link);updateMenuIconPreview(input.closest('.menu-icon-row'));}});
  $('#menu-icon-list').addEventListener('click',event=>{const move=event.target.closest('[data-move-menu]');if(move){moveMenuRow(move.dataset.menuSection,move.dataset.moveMenu);return;}const button=event.target.closest('[data-reset-menu-icon]');if(button)resetMenuIcon(button.dataset.resetMenuIcon);});
  $('#reset-menu-icons').onclick=resetMenuIcons;
  $('#menu-settings-form').addEventListener('submit',saveMenuSettings);
  $$('.anchor-tab').forEach(button=>button.onclick=()=>{setAnchorTab(button.dataset.anchorView);renderAnchors();});
  document.addEventListener('click',event=>{const link=event.target.closest('[data-anchor-area-link]');if(link)openAnchorListForArea(link.dataset.anchorAreaLink);});
  $('#anchor-schedule-type').onchange=updateAnchorScheduleFields;
  $('#anchor-area-filter').onchange=event=>{setSelectedAnchorArea(event.target.value);renderAnchors();};$('#anchor-schedule-filter').onchange=event=>{setSelectedAnchorSchedule(event.target.value);renderAnchors();};
  const anchorDateKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  const shiftAnchorDay=amount=>{const date=safeDate(getSelectedAnchorDate());date.setDate(date.getDate()+amount);setSelectedAnchorDate(anchorDateKey(date));renderAnchors();};
  $('#anchor-day-prev').onclick=()=>shiftAnchorDay(-1);$('#anchor-day-next').onclick=()=>shiftAnchorDay(1);$('#anchor-day-today').onclick=()=>{setSelectedAnchorDate(isoToday());renderAnchors();};$('#anchor-day-date').onchange=event=>{if(event.target.value){setSelectedAnchorDate(event.target.value);renderAnchors();}};
  const shiftAnchorWeek=amount=>{const date=safeDate(getSelectedAnchorWeekDate());date.setDate(date.getDate()+amount*7);setSelectedAnchorWeekDate(anchorDateKey(date));renderAnchors();};
  $('#anchor-week-prev').onclick=()=>shiftAnchorWeek(-1);$('#anchor-week-next').onclick=()=>shiftAnchorWeek(1);$('#anchor-week-today').onclick=()=>{setSelectedAnchorWeekDate(isoToday());renderAnchors();};$('#anchor-week-date').onchange=event=>{if(event.target.value){setSelectedAnchorWeekDate(event.target.value);renderAnchors();}};
  const shiftAnchorMonth=amount=>{const [year,month]=getSelectedAnchorMonth().split('-').map(Number),date=new Date(year,month-1+amount,1);setSelectedAnchorMonth(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`);renderAnchors();};
  $('#anchor-month-prev').onclick=()=>shiftAnchorMonth(-1);$('#anchor-month-next').onclick=()=>shiftAnchorMonth(1);$('#anchor-month-today').onclick=()=>{setSelectedAnchorMonth(isoToday().slice(0,7));renderAnchors();};$('#anchor-month-date').onchange=event=>{if(event.target.value){setSelectedAnchorMonth(event.target.value);renderAnchors();}};
  $('#anchor-annual-prev').onclick=()=>{setSelectedAnchorYear(getSelectedAnchorYear()-1);renderAnchors();};$('#anchor-annual-next').onclick=()=>{setSelectedAnchorYear(getSelectedAnchorYear()+1);renderAnchors();};$('#anchor-annual-today').onclick=()=>{setSelectedAnchorYear(Number(isoToday().slice(0,4)));renderAnchors();};$('#anchor-annual-year').onchange=event=>{const year=Number(event.target.value);if(year>=2000&&year<=2100){setSelectedAnchorYear(year);renderAnchors();}};
  for(const selector of ['#anchor-day-list','#anchor-week-grid','#anchor-month-grid','#anchor-annual-grid','#anchor-list'])$(selector).addEventListener('click',event=>{const month=event.target.closest('[data-open-anchor-month]');if(month){setSelectedAnchorMonth(month.dataset.openAnchorMonth);document.querySelector('.anchor-tab[data-anchor-view="month"]')?.click();return;}const button=event.target.closest('[data-edit-anchor]');if(button)openAnchorDialog(button.dataset.editAnchor);});
  let draggedAnchorMonth=null;
  $('#anchor-month-grid').addEventListener('dragstart',event=>{const card=event.target.closest('[data-drag-anchor-month]');if(!card)return;draggedAnchorMonth={id:card.dataset.dragAnchorMonth,fromWeek:card.dataset.dragAnchorWeek};card.classList.add('is-dragging');event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',card.dataset.dragAnchorMonth);});
  $('#anchor-month-grid').addEventListener('dragend',event=>{event.target.closest('[data-drag-anchor-month]')?.classList.remove('is-dragging');draggedAnchorMonth=null;$$('[data-anchor-month-week]',$('#anchor-month-grid')).forEach(cell=>cell.classList.remove('is-drop-target'));});
  $('#anchor-month-grid').addEventListener('dragover',event=>{const cell=event.target.closest('[data-anchor-month-week]');if(!cell||!draggedAnchorMonth)return;event.preventDefault();$$('[data-anchor-month-week]',$('#anchor-month-grid')).forEach(item=>item.classList.toggle('is-drop-target',item===cell));});
  $('#anchor-month-grid').addEventListener('drop',event=>{const cell=event.target.closest('[data-anchor-month-week]');if(!cell||!draggedAnchorMonth)return;event.preventDefault();const drag=draggedAnchorMonth;draggedAnchorMonth=null;moveAnchorMonthWeek(drag.id,drag.fromWeek,cell.dataset.anchorMonthWeek);});
  $('#add-area').onclick=()=>openAreaDialog();$('#area-form').addEventListener('submit',saveArea);$('#delete-area').onclick=deleteArea;
  $('#area-list').addEventListener('click',event=>{
    const move=event.target.closest('[data-move-area]');if(move){moveArea(move.dataset.areaId,move.dataset.moveArea);return;}
    const edit=event.target.closest('[data-edit-area]');if(edit)openAreaDialog(edit.dataset.editArea);
  });
  }

  return { bindConfigEvents };
});
