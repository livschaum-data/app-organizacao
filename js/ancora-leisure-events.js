/*
 * Eventos da seção Lazer: abas, navegação, arraste, filtros, foco, episódios e tipos.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraLeisureEvents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function bindLeisureEvents(deps) {
    const {
      getState, getLeisureView, setLeisureView, getHideCompletedLeisure,
      setHideCompletedLeisure, getSelectedLeisureMonth, setSelectedLeisureMonth,
      getSelectedLeisureWeekDate, setSelectedLeisureWeekDate, getActiveLeisureId,
      setActiveLeisureId, getLeisureListFilter, setLeisureListFilter, getLeisureListSort,
      setLeisureListSort, getIgnoreLeisureClickUntil, setIgnoreLeisureClickUntil,
      $, $$, safeDate, isoToday, stamp, openNewLeisureItem, openActionDialog, renderLeisure,
      renderLeisureFocus, changeLeisureStatus, openLeisureFocus, openLeisureEpisodeDialog,
      addNextLeisureSeason, scheduleLeisureItem, undoLeisureAutoComplete, saveLeisureEpisode,
      deleteLeisureEpisode, setLeisureStatus, leisureReopenStatus, leisureDateOnly,
      leisureStartedDate, leisureFinishedDate, syncLeisureSeriesCompletion, pushActionHistory,
      saveLocal, renderPlanner, toast, updateActionSchedule, updateLeisureFields,
      moveLeisureToMonth, moveLeisureToWeekDate, moveLeisureToMonthlyWeek, saveLeisureType,
      deleteLeisureType, openLeisureTypeDialog, moveLeisureType, toggleAction,
    } = deps;

  $('#add-leisure-item').onclick=()=>openNewLeisureItem(getLeisureView()==='backlog');
  const leisureContent=$('#leisure-content');
  let draggedLeisureId='',leisureDropTarget=null,touchLeisureDrag=null;
  const setLeisureDropTarget=column=>{
    if(leisureDropTarget===column)return;
    leisureDropTarget?.classList.remove('is-drop-target');
    leisureDropTarget=column;
    leisureDropTarget?.classList.add('is-drop-target');
  };
  const clearLeisureDropTargets=()=>{
    $$('[data-catalog-week-date]',leisureContent).forEach(cell=>cell.classList.remove('is-drop-target'));
    $$('[data-catalog-month-week]',leisureContent).forEach(cell=>cell.classList.remove('is-drop-target'));
    setLeisureDropTarget(null);
  };
  leisureContent.addEventListener('dragstart',event=>{
    if(!['annual','monthly','week'].includes(getLeisureView()))return;
    const card=event.target.closest('[data-drag-leisure]');if(!card)return;
    draggedLeisureId=card.dataset.dragLeisure;card.classList.add('is-dragging');
    event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedLeisureId);
  });
  leisureContent.addEventListener('dragover',event=>{
    if(!draggedLeisureId)return;
    if(getLeisureView()==='week'){
      const target=event.target.closest('td[data-catalog-week-date]');
      if(target){event.preventDefault();event.dataTransfer.dropEffect='move';$$('[data-catalog-week-date]',leisureContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
      return;
    }
    if(getLeisureView()==='monthly'){
      const target=event.target.closest('td[data-catalog-month-week]');
      if(target){event.preventDefault();event.dataTransfer.dropEffect='move';$$('[data-catalog-month-week]',leisureContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
      return;
    }
    if(getLeisureView()==='annual'){
      const board=$('.action-month-board',leisureContent),rect=board?.getBoundingClientRect();
      if(rect&&event.clientX>rect.right-34)board.scrollLeft+=18;
      else if(rect&&event.clientX<rect.left+34)board.scrollLeft-=18;
      const column=event.target.closest('[data-catalog-month]');setLeisureDropTarget(column);
      if(column){event.preventDefault();event.dataTransfer.dropEffect='move';}
    }
  });
  leisureContent.addEventListener('drop',event=>{
    const id=draggedLeisureId;if(!id)return;
    if(getLeisureView()==='week'){
      const target=event.target.closest('td[data-catalog-week-date]');
      clearLeisureDropTargets();draggedLeisureId='';
      if(target){event.preventDefault();moveLeisureToWeekDate(id,target.dataset.catalogWeekDate);}
      return;
    }
    if(getLeisureView()==='monthly'){
      const target=event.target.closest('td[data-catalog-month-week]');
      clearLeisureDropTargets();draggedLeisureId='';
      if(target){event.preventDefault();moveLeisureToMonthlyWeek(id,target.dataset.catalogMonthWeek);}
      return;
    }
    if(getLeisureView()==='annual'){
      const column=event.target.closest('[data-catalog-month]');
      clearLeisureDropTargets();draggedLeisureId='';
      if(column){event.preventDefault();moveLeisureToMonth(id,column.dataset.catalogMonth);}
    }
  });
  leisureContent.addEventListener('dragend',()=>{
    leisureContent.querySelector('.weekly-action.is-dragging')?.classList.remove('is-dragging');
    clearLeisureDropTargets();draggedLeisureId='';
  });
  const finishTouchLeisureDrag=()=>{
    if(!touchLeisureDrag)return;
    clearTimeout(touchLeisureDrag.timer);
    touchLeisureDrag.preview?.remove();
    touchLeisureDrag.source.classList.remove('is-dragging');
    clearLeisureDropTargets();touchLeisureDrag=null;
  };
  leisureContent.addEventListener('touchstart',event=>{
    if(!['annual','monthly','week'].includes(getLeisureView())||event.touches.length!==1)return;
    if(event.target.closest('[data-leisure-status-toggle],[data-leisure-status-menu],[data-add-leisure-episode],[data-schedule-leisure]'))return;
    const card=event.target.closest('[data-drag-leisure]');if(!card)return;
    const touch=event.touches[0];
    touchLeisureDrag={id:card.dataset.dragLeisure,view:getLeisureView(),touchId:touch.identifier,startX:touch.clientX,startY:touch.clientY,x:touch.clientX,y:touch.clientY,source:card,preview:null,active:false,timer:null};
    touchLeisureDrag.timer=setTimeout(()=>{
      const drag=touchLeisureDrag;if(!drag)return;
      drag.active=true;drag.source.classList.add('is-dragging');
      drag.preview=drag.source.cloneNode(true);drag.preview.removeAttribute('draggable');drag.preview.classList.add('action-drag-preview');
      drag.preview.style.width=`${drag.source.getBoundingClientRect().width}px`;
      document.body.append(drag.preview);
      drag.preview.style.left=`${drag.x}px`;drag.preview.style.top=`${drag.y}px`;
    },300);
  },{passive:true});
  leisureContent.addEventListener('touchmove',event=>{
    const drag=touchLeisureDrag;if(!drag)return;
    const touch=[...event.touches].find(item=>item.identifier===drag.touchId);if(!touch)return;
    drag.x=touch.clientX;drag.y=touch.clientY;
    if(!drag.active){if(Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>10)finishTouchLeisureDrag();return;}
    event.preventDefault();
    drag.preview.style.left=`${drag.x}px`;drag.preview.style.top=`${drag.y}px`;
    if(drag.view==='week'){const target=document.elementFromPoint(drag.x,drag.y)?.closest('[data-catalog-week-date]');$$('[data-catalog-week-date]',leisureContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
    else if(drag.view==='monthly'){const target=document.elementFromPoint(drag.x,drag.y)?.closest('[data-catalog-month-week]');$$('[data-catalog-month-week]',leisureContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
    else{const board=$('.action-month-board',leisureContent),rect=board?.getBoundingClientRect();if(rect&&drag.x>rect.right-34)board.scrollLeft+=18;else if(rect&&drag.x<rect.left+34)board.scrollLeft-=18;setLeisureDropTarget(document.elementFromPoint(drag.x,drag.y)?.closest('[data-catalog-month]')||null);}
  },{passive:false});
  leisureContent.addEventListener('touchend',event=>{
    const drag=touchLeisureDrag;if(!drag)return;
    const touch=[...event.changedTouches].find(item=>item.identifier===drag.touchId);if(!touch)return;
    const id=drag.id,active=drag.active,view=drag.view,moved=Math.hypot(touch.clientX-drag.startX,touch.clientY-drag.startY)>10,target=document.elementFromPoint(touch.clientX,touch.clientY),date=target?.closest('[data-catalog-week-date]')?.dataset.catalogWeekDate,week=target?.closest('[data-catalog-month-week]')?.dataset.catalogMonthWeek,month=target?.closest('[data-catalog-month]')?.dataset.catalogMonth;
    finishTouchLeisureDrag();
    if(!active||!moved)return;
    setIgnoreLeisureClickUntil(Date.now()+500);
    if(view==='week'&&date)moveLeisureToWeekDate(id,date);
    else if(view==='monthly'&&week)moveLeisureToMonthlyWeek(id,week);
    else if(view==='annual'&&month)moveLeisureToMonth(id,month);
  },{passive:true});
  leisureContent.addEventListener('touchcancel',finishTouchLeisureDrag);
  $$('.leisure-tab').forEach(button=>button.onclick=()=>{setLeisureView(button.dataset.leisureView);renderLeisure();});
  $('#leisure-toggle-completed').onclick=()=>{setHideCompletedLeisure(!getHideCompletedLeisure());renderLeisure();};
  $('#leisure-prev-month').onclick=()=>{const d=safeDate(`${getSelectedLeisureMonth()}-01`);d.setMonth(d.getMonth()-1);setSelectedLeisureMonth(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);renderLeisure();};$('#leisure-next-month').onclick=()=>{const d=safeDate(`${getSelectedLeisureMonth()}-01`);d.setMonth(d.getMonth()+1);setSelectedLeisureMonth(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);renderLeisure();};$('#leisure-current-month').onclick=()=>{setSelectedLeisureMonth(isoToday().slice(0,7));renderLeisure();};$('#leisure-month').onchange=e=>{if(e.target.value){setSelectedLeisureMonth(e.target.value);renderLeisure();}};
  $('#leisure-week-prev').onclick=()=>{const d=safeDate(getSelectedLeisureWeekDate());d.setDate(d.getDate()-7);setSelectedLeisureWeekDate(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);renderLeisure();};$('#leisure-week-next').onclick=()=>{const d=safeDate(getSelectedLeisureWeekDate());d.setDate(d.getDate()+7);setSelectedLeisureWeekDate(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);renderLeisure();};$('#leisure-week-today').onclick=()=>{setSelectedLeisureWeekDate(isoToday());renderLeisure();};$('#leisure-week-date').onchange=e=>{if(e.target.value){setSelectedLeisureWeekDate(e.target.value);renderLeisure();}};
  $('#leisure-content').addEventListener('click',event=>{
    if(Date.now()<getIgnoreLeisureClickUntil()){event.preventDefault();return;}
    const annualMonth=event.target.closest('[data-open-leisure-month]');if(annualMonth){setSelectedLeisureMonth(annualMonth.dataset.openLeisureMonth);setLeisureView('monthly');renderLeisure();return;}
    const statusToggle=event.target.closest('[data-leisure-status-toggle]');if(statusToggle){const menu=statusToggle.parentElement.querySelector('[data-leisure-status-menu]'),open=Boolean(menu&&menu.classList.contains('hidden'));$$('[data-leisure-status-menu]').forEach(item=>item.classList.add('hidden'));$$('[data-leisure-status-toggle]').forEach(button=>button.setAttribute('aria-expanded','false'));if(menu&&open){const rect=statusToggle.getBoundingClientRect(),gap=6;menu.style.visibility='hidden';menu.style.left='0px';menu.style.top='0px';menu.classList.remove('hidden');const width=menu.offsetWidth,height=menu.offsetHeight;let left=rect.left,top=rect.bottom+gap;if(left+width>window.innerWidth-8)left=Math.max(8,window.innerWidth-width-8);if(top+height>window.innerHeight-8)top=Math.max(8,rect.top-height-gap);menu.style.left=`${left}px`;menu.style.top=`${top}px`;menu.style.visibility='';statusToggle.setAttribute('aria-expanded','true');}return;}
    const statusSet=event.target.closest('[data-leisure-status-set]');if(statusSet){changeLeisureStatus(statusSet.dataset.leisureStatusSet,statusSet.dataset.leisureStatus);return;}
    const completeDate=event.target.closest('[data-leisure-open-complete]');if(completeDate){$$('[data-leisure-status-menu]').forEach(item=>item.classList.add('hidden'));$$('[data-leisure-status-toggle]').forEach(button=>button.setAttribute('aria-expanded','false'));openLeisureFocus(completeDate.dataset.leisureOpenComplete);requestAnimationFrame(()=>$('[data-leisure-focus-finished]')?.focus());return;}
    const open=event.target.closest('[data-open-leisure]');if(open){openLeisureFocus(open.dataset.openLeisure);return;}
    const edit=event.target.closest('[data-edit-leisure]');if(edit){openActionDialog(edit.dataset.editLeisure,'',false,true);return;}
    const episode=event.target.closest('[data-add-leisure-episode]');if(episode){openLeisureEpisodeDialog(episode.dataset.addLeisureEpisode);return;}
    const season=event.target.closest('[data-add-leisure-season]');if(season){addNextLeisureSeason(season.dataset.addLeisureSeason);return;}
    const schedule=event.target.closest('[data-schedule-leisure]');if(schedule){scheduleLeisureItem(schedule.dataset.scheduleLeisure);return;}
    const addDate=event.target.closest('[data-add-leisure-date]');if(addDate){openActionDialog(null,'',false,true);$('#action-schedule').value='date';$('#action-scheduled-date').value=addDate.dataset.addLeisureDate;updateActionSchedule();updateLeisureFields();return;}
    const sort=event.target.closest('[data-leisure-sort]');if(sort){const key=sort.dataset.leisureSort;setLeisureListSort(getLeisureListSort().key===key?{key,dir:getLeisureListSort().dir==='asc'?'desc':'asc'}:{key,dir:'asc'});renderLeisure();return;}
    const undo=event.target.closest('[data-undo-leisure-complete]');if(undo){undoLeisureAutoComplete();return;}
    const toggle=event.target.closest('[data-toggle-action]');if(toggle)toggleAction(toggle.dataset.toggleAction);
  });
  document.addEventListener('click',event=>{if(event.target.closest('[data-leisure-status-menu]')||event.target.closest('[data-leisure-status-toggle]'))return;$$('[data-leisure-status-menu]').forEach(menu=>menu.classList.add('hidden'));$$('[data-leisure-status-toggle]').forEach(button=>button.setAttribute('aria-expanded','false'));});
  document.addEventListener('keydown',event=>{if(event.key!=='Escape')return;$$('[data-leisure-status-menu]').forEach(menu=>menu.classList.add('hidden'));$$('[data-leisure-status-toggle]').forEach(button=>button.setAttribute('aria-expanded','false'));});
  $('#leisure-undo-banner').addEventListener('click',event=>{if(event.target.closest('[data-undo-leisure-complete]'))undoLeisureAutoComplete();});
  $('#leisure-list-filters').addEventListener('input',event=>{if(event.target.id==='leisure-filter-search'){getLeisureListFilter().search=event.target.value;renderLeisure();}});
  $('#leisure-list-filters').addEventListener('change',event=>{if(event.target.id==='leisure-filter-status')getLeisureListFilter().status=event.target.value;else if(event.target.id==='leisure-filter-type')getLeisureListFilter().type=event.target.value;else return;renderLeisure();});
  $('#leisure-clear-filters').onclick=()=>{setLeisureListFilter({search:'',status:'',type:''});renderLeisure();};
  $('#close-leisure-focus').onclick=()=>$('#leisure-focus-dialog').close();
  $('#leisure-focus-edit').onclick=()=>{const id=getActiveLeisureId();$('#leisure-focus-dialog').close();openActionDialog(id,'',false,true);};
  $('#leisure-focus-add-episode').onclick=()=>{if(getActiveLeisureId())openLeisureEpisodeDialog(getActiveLeisureId());};
  $('#leisure-focus-undo-complete').onclick=()=>undoLeisureAutoComplete();
  $('#leisure-focus-schedule').onclick=()=>{if(getActiveLeisureId()){scheduleLeisureItem(getActiveLeisureId());renderLeisureFocus();}};
  $('#leisure-focus-dialog').addEventListener('click',event=>{const status=event.target.closest('[data-leisure-focus-status]');if(status){changeLeisureStatus(getActiveLeisureId(),status.dataset.leisureFocusStatus);return;}const open=event.target.closest('[data-leisure-focus-open]');if(open){openLeisureFocus(open.dataset.leisureFocusOpen);return;}const editEpisode=event.target.closest('[data-edit-leisure-episode]');if(editEpisode){openLeisureEpisodeDialog(getActiveLeisureId(),'',editEpisode.dataset.editLeisureEpisode);return;}const deleteEpisode=event.target.closest('[data-delete-leisure-episode]');if(deleteEpisode){deleteLeisureEpisode(deleteEpisode.dataset.deleteLeisureEpisode);return;}});
  $('#leisure-focus-dialog').addEventListener('change',event=>{const started=event.target.closest('[data-leisure-focus-started]'),finished=event.target.closest('[data-leisure-focus-finished]');if(!started&&!finished)return;const action=getState().actions.find(entry=>entry.id===getActiveLeisureId()&&!entry.deleted);if(!action)return;const startedValue=started?leisureDateOnly(started.value):leisureStartedDate(action),finishedValue=finished?leisureDateOnly(finished.value):leisureFinishedDate(action);if(startedValue&&finishedValue&&finishedValue<startedValue){toast('A conclusão não pode ser anterior ao início.');renderLeisureFocus();return;}if(started){action.startedAt=startedValue;action.updatedAt=stamp();if(action.seasonOf)syncLeisureSeriesCompletion(action.seasonOf);pushActionHistory(action,'Início atualizado','updated',action.updatedAt);}if(finished){if(finishedValue)setLeisureStatus(action.id,'done',{date:finishedValue});else setLeisureStatus(action.id,leisureReopenStatus(action));}saveLocal();renderLeisure();renderLeisureFocus();renderPlanner();});
  $('#leisure-focus-dialog').addEventListener('close',()=>{setActiveLeisureId(null);});
  $('#leisure-episode-form').addEventListener('submit',saveLeisureEpisode);
  $('#leisure-episode-save-next').onclick=()=>saveLeisureEpisode(null,true);
  $('#delete-leisure-episode').onclick=()=>deleteLeisureEpisode($('#leisure-episode-id').value);
  $('#leisure-content').addEventListener('change',event=>{if(event.target.id==='leisure-backlog-month'&&event.target.value){setSelectedLeisureMonth(event.target.value);renderLeisure();}});
  $('#action-leisure-type').onchange=updateLeisureFields;
  $('#action-leisure-backlog').onchange=updateLeisureFields;
  $('#action-series-seasons').onchange=updateLeisureFields;
  $('#action-series-episode-count').onchange=updateLeisureFields;
  $('#action-leisure-status').onchange=()=>{const status=$('#action-leisure-status').value;$('#action-completed').checked=status==='done';if(status!=='done')$('#action-finished-at').value='';else if(!$('#action-finished-at').value)$('#action-finished-at').value=isoToday();};
  $('#action-finished-at').onchange=()=>{if($('#action-finished-at').value){$('#action-leisure-status').value='done';$('#action-completed').checked=true;}else if($('#action-leisure-status').value==='done'){$('#action-leisure-status').value='in-progress';$('#action-completed').checked=false;}};
  $('#action-parent').onchange=updateLeisureFields;
  $('#leisure-type-form').addEventListener('submit',saveLeisureType);$('#delete-leisure-type').onclick=deleteLeisureType;$('#add-leisure-type').onclick=()=>openLeisureTypeDialog();
  $('#leisure-type-list').addEventListener('click',event=>{const move=event.target.closest('[data-move-leisure-type]');if(move){moveLeisureType(move.dataset.leisureTypeId,move.dataset.moveLeisureType);return;}const edit=event.target.closest('[data-edit-leisure-type]');if(edit)openLeisureTypeDialog(edit.dataset.editLeisureType);});
  $('#add-subaction').onclick=()=>{const parentId=$('#action-id').value,seasonParent=$('#add-subaction').dataset.addSeason;if(seasonParent){const season=addNextLeisureSeason(seasonParent);if(season)openActionDialog(season.id);return;}if(parentId)openActionDialog(null,parentId);};
  }

  return { bindLeisureEvents };
});
