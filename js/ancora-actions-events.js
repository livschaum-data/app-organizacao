/*
 * Eventos de Ações e Estudos: filtros, navegação, diálogos, arraste e foco.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraActionsEvents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function bindActionsEvents(deps) {
    const {
      getSelectedActionWeekDate, setSelectedActionWeekDate, getActionView, setActionView,
      getHideCompletedActions, setHideCompletedActions,
      getSelectedActionMonth, setSelectedActionMonth,
      getActionListSort, setActionListSort, getStudyView, setStudyView,
      getHideCompletedStudies, setHideCompletedStudies,
      getSelectedStudyMonth, setSelectedStudyMonth,
      getSelectedStudyWeekDate, setSelectedStudyWeekDate,
      getIgnoreStudyClickUntil, setIgnoreStudyClickUntil,
      getActiveActionId, setActiveActionId, getCurrentSection,
      $, $$, document, window, isoToday, safeDate,
      renderActions, renderStudies, openActionDialog, toggleAction,
      moveStudyToWeekDate, moveStudyToMonthlyWeek, moveStudyToMonth,
      openActionAreaDialog, saveActionArea, deleteActionArea, moveActionArea,
      updateActionSchedule, saveAction, deleteAction, openActionFocus,
      scheduleActionItem, moveActionToMonth, moveActionToWeekDate,
      moveActionToMonthlyWeek, renderMonthly, renderWeekly, clearMultiSelect,
    } = deps;

  const actionsContent=$('#actions-content');
  const shiftActionWeek=amount=>{const date=safeDate(getSelectedActionWeekDate());date.setDate(date.getDate()+amount*7);setSelectedActionWeekDate(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`);renderActions();};
  $('#action-week-prev').onclick=()=>shiftActionWeek(-1);$('#action-week-next').onclick=()=>shiftActionWeek(1);
  $('#action-week-today').onclick=()=>{setSelectedActionWeekDate(isoToday());renderActions();};
  $('#action-week-date').onchange=e=>{if(e.target.value){setSelectedActionWeekDate(e.target.value);renderActions();}};
  $$('.action-tab').forEach(button=>button.onclick=()=>{setActionView(button.dataset.actionView);renderActions();});
  $('#action-toggle-completed').onclick=()=>{setHideCompletedActions(!getHideCompletedActions());renderActions();};
  $('#action-list-filters').addEventListener('input',renderActions);
  $('#action-list-filters').addEventListener('change',renderActions);
  $('#action-clear-filters').onclick=()=>{
    $('#action-filter-search').value='';
    $('#action-filter-month').value='';
    $('#action-filter-due-from').value='';
    $('#action-filter-due-to').value='';
    $$('#action-list-filters [data-multi-select]').forEach(clearMultiSelect);
    renderActions();
  };
  const shiftActionPeriod=amount=>{const [year,month]=getSelectedActionMonth().split('-').map(Number),next=new Date(year,month-1+(getActionView()==='annual'?amount*12:amount),1);setSelectedActionMonth(`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}`);renderActions();};
  $('#action-prev-month').onclick=()=>shiftActionPeriod(-1);$('#action-next-month').onclick=()=>shiftActionPeriod(1);
  $('#action-current-month').onclick=()=>{setSelectedActionMonth(isoToday().slice(0,7));renderActions();};
  $('#action-month').onchange=event=>{if(event.target.value){setSelectedActionMonth(event.target.value);renderActions();}};
  $('#add-action').onclick=()=>openActionDialog(null,'',false,false,getActionView()==='backlog');
  $('#add-study').onclick=()=>openActionDialog(null,'',true);
  $$('.study-tab').forEach(button=>button.onclick=()=>{setStudyView(button.dataset.studyView);renderStudies();});
  $('#study-toggle-completed').onclick=()=>{setHideCompletedStudies(!getHideCompletedStudies());renderStudies();};
  $('#study-prev-month').onclick=()=>{const d=safeDate(`${getSelectedStudyMonth()}-01`);d.setMonth(d.getMonth()-1);setSelectedStudyMonth(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);renderStudies();};
  $('#study-next-month').onclick=()=>{const d=safeDate(`${getSelectedStudyMonth()}-01`);d.setMonth(d.getMonth()+1);setSelectedStudyMonth(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);renderStudies();};
  $('#study-current-month').onclick=()=>{setSelectedStudyMonth(isoToday().slice(0,7));renderStudies();};$('#study-month').onchange=e=>{if(e.target.value){setSelectedStudyMonth(e.target.value);renderStudies();}};
  $('#study-week-prev').onclick=()=>{const d=safeDate(getSelectedStudyWeekDate());d.setDate(d.getDate()-7);setSelectedStudyWeekDate(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);renderStudies();};
  $('#study-week-next').onclick=()=>{const d=safeDate(getSelectedStudyWeekDate());d.setDate(d.getDate()+7);setSelectedStudyWeekDate(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);renderStudies();};$('#study-week-today').onclick=()=>{setSelectedStudyWeekDate(isoToday());renderStudies();};$('#study-week-date').onchange=e=>{if(e.target.value){setSelectedStudyWeekDate(e.target.value);renderStudies();}};
  $('#studies-content').addEventListener('click',event=>{if(Date.now()<getIgnoreStudyClickUntil()){event.preventDefault();return;}const annualMonth=event.target.closest('[data-open-study-month]');if(annualMonth){setSelectedStudyMonth(annualMonth.dataset.openStudyMonth);setStudyView('monthly');renderStudies();return;}const edit=event.target.closest('[data-edit-study]');if(edit){openActionDialog(edit.dataset.editStudy,'',true);return;}const topic=event.target.closest('[data-add-study-topic]');if(topic){openActionDialog(null,topic.dataset.addStudyTopic,true);return;}const toggle=event.target.closest('[data-toggle-action]');if(toggle)toggleAction(toggle.dataset.toggleAction);});
  const studiesContent=$('#studies-content');
  let draggedStudyId='',studyDropTarget=null,touchStudyDrag=null;
  const setStudyDropTarget=column=>{
    if(studyDropTarget===column)return;
    studyDropTarget?.classList.remove('is-drop-target');
    studyDropTarget=column;
    studyDropTarget?.classList.add('is-drop-target');
  };
  const clearStudyDropTargets=()=>{
    $$('[data-study-week-date]',studiesContent).forEach(cell=>cell.classList.remove('is-drop-target'));
    $$('[data-study-month-week]',studiesContent).forEach(cell=>cell.classList.remove('is-drop-target'));
    setStudyDropTarget(null);
  };
  studiesContent.addEventListener('dragstart',event=>{
    if(!['annual','monthly','week'].includes(getStudyView()))return;
    const card=event.target.closest('[data-drag-study]');if(!card)return;
    draggedStudyId=card.dataset.dragStudy;card.classList.add('is-dragging');
    event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedStudyId);
  });
  studiesContent.addEventListener('dragover',event=>{
    if(!draggedStudyId)return;
    if(getStudyView()==='week'){
      const target=event.target.closest('td[data-study-week-date]');
      if(target){event.preventDefault();event.dataTransfer.dropEffect='move';$$('[data-study-week-date]',studiesContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
      return;
    }
    if(getStudyView()==='monthly'){
      const target=event.target.closest('td[data-study-month-week]');
      if(target){event.preventDefault();event.dataTransfer.dropEffect='move';$$('[data-study-month-week]',studiesContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
      return;
    }
    if(getStudyView()==='annual'){
      const board=$('.action-month-board',studiesContent),rect=board?.getBoundingClientRect();
      if(rect&&event.clientX>rect.right-34)board.scrollLeft+=18;
      else if(rect&&event.clientX<rect.left+34)board.scrollLeft-=18;
      const column=event.target.closest('[data-study-month]');setStudyDropTarget(column);
      if(column){event.preventDefault();event.dataTransfer.dropEffect='move';}
    }
  });
  studiesContent.addEventListener('drop',event=>{
    const id=draggedStudyId;if(!id)return;
    if(getStudyView()==='week'){
      const target=event.target.closest('td[data-study-week-date]');
      clearStudyDropTargets();draggedStudyId='';
      if(target){event.preventDefault();moveStudyToWeekDate(id,target.dataset.studyWeekDate);}
      return;
    }
    if(getStudyView()==='monthly'){
      const target=event.target.closest('td[data-study-month-week]');
      clearStudyDropTargets();draggedStudyId='';
      if(target){event.preventDefault();moveStudyToMonthlyWeek(id,target.dataset.studyMonthWeek);}
      return;
    }
    if(getStudyView()==='annual'){
      const column=event.target.closest('[data-study-month]');
      clearStudyDropTargets();draggedStudyId='';
      if(column){event.preventDefault();moveStudyToMonth(id,column.dataset.studyMonth);}
    }
  });
  studiesContent.addEventListener('dragend',()=>{
    studiesContent.querySelector('.weekly-action.is-dragging')?.classList.remove('is-dragging');
    clearStudyDropTargets();draggedStudyId='';
  });
  const finishTouchStudyDrag=()=>{
    if(!touchStudyDrag)return;
    clearTimeout(touchStudyDrag.timer);
    touchStudyDrag.preview?.remove();
    touchStudyDrag.source.classList.remove('is-dragging');
    clearStudyDropTargets();touchStudyDrag=null;
  };
  studiesContent.addEventListener('touchstart',event=>{
    if(!['annual','monthly','week'].includes(getStudyView())||event.touches.length!==1)return;
    const card=event.target.closest('[data-drag-study]');if(!card)return;
    const touch=event.touches[0];
    touchStudyDrag={id:card.dataset.dragStudy,view:getStudyView(),touchId:touch.identifier,startX:touch.clientX,startY:touch.clientY,x:touch.clientX,y:touch.clientY,source:card,preview:null,active:false,timer:null};
    touchStudyDrag.timer=setTimeout(()=>{
      const drag=touchStudyDrag;if(!drag)return;
      drag.active=true;drag.source.classList.add('is-dragging');
      drag.preview=drag.source.cloneNode(true);drag.preview.removeAttribute('draggable');drag.preview.classList.add('action-drag-preview');
      drag.preview.style.width=`${drag.source.getBoundingClientRect().width}px`;
      document.body.append(drag.preview);
      drag.preview.style.left=`${drag.x}px`;drag.preview.style.top=`${drag.y}px`;
    },300);
  },{passive:true});
  studiesContent.addEventListener('touchmove',event=>{
    const drag=touchStudyDrag;if(!drag)return;
    const touch=[...event.touches].find(item=>item.identifier===drag.touchId);if(!touch)return;
    drag.x=touch.clientX;drag.y=touch.clientY;
    if(!drag.active){if(Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>10)finishTouchStudyDrag();return;}
    event.preventDefault();
    drag.preview.style.left=`${drag.x}px`;drag.preview.style.top=`${drag.y}px`;
    if(drag.view==='week'){const target=document.elementFromPoint(drag.x,drag.y)?.closest('[data-study-week-date]');$$('[data-study-week-date]',studiesContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
    else if(drag.view==='monthly'){const target=document.elementFromPoint(drag.x,drag.y)?.closest('[data-study-month-week]');$$('[data-study-month-week]',studiesContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
    else{const board=$('.action-month-board',studiesContent),rect=board?.getBoundingClientRect();if(rect&&drag.x>rect.right-34)board.scrollLeft+=18;else if(rect&&drag.x<rect.left+34)board.scrollLeft-=18;setStudyDropTarget(document.elementFromPoint(drag.x,drag.y)?.closest('[data-study-month]')||null);}
  },{passive:false});
  studiesContent.addEventListener('touchend',event=>{
    const drag=touchStudyDrag;if(!drag)return;
    const touch=[...event.changedTouches].find(item=>item.identifier===drag.touchId);if(!touch)return;
    const id=drag.id,active=drag.active,view=drag.view,moved=Math.hypot(touch.clientX-drag.startX,touch.clientY-drag.startY)>10,target=document.elementFromPoint(touch.clientX,touch.clientY),date=target?.closest('[data-study-week-date]')?.dataset.studyWeekDate,week=target?.closest('[data-study-month-week]')?.dataset.studyMonthWeek,month=target?.closest('[data-study-month]')?.dataset.studyMonth;
    finishTouchStudyDrag();
    if(!active||!moved)return;
    setIgnoreStudyClickUntil(Date.now()+500);
    if(view==='week'&&date)moveStudyToWeekDate(id,date);
    else if(view==='monthly'&&week)moveStudyToMonthlyWeek(id,week);
    else if(view==='annual'&&month)moveStudyToMonth(id,month);
  },{passive:true});
  studiesContent.addEventListener('touchcancel',finishTouchStudyDrag);
  $('#add-action-area').onclick=()=>openActionAreaDialog();
  $('#action-area-form').addEventListener('submit',saveActionArea);$('#delete-action-area').onclick=deleteActionArea;
  $('#action-area-list').addEventListener('click',event=>{const move=event.target.closest('[data-move-action-area]');if(move){moveActionArea(move.dataset.areaId,move.dataset.moveActionArea);return;}const edit=event.target.closest('[data-edit-action-area]');if(edit)openActionAreaDialog(edit.dataset.editActionArea);});
  $('#action-schedule').onchange=updateActionSchedule;
  $('#action-regular-backlog').onchange=updateActionSchedule;
  $('#action-scheduled-date').onchange=updateActionSchedule;
  $('#action-form').addEventListener('submit',saveAction);$('#delete-action').onclick=deleteAction;
  $('#action-subactions-list').addEventListener('click',event=>{const child=event.target.closest('[data-edit-subaction]');if(child)openActionDialog(child.dataset.editSubaction);});
  let draggedActionId='',draggedWeeklyActionId='',draggedMonthlyActionId='',draggedCalendarActionId='',actionDropTarget=null,touchActionDrag=null,ignoreActionClickUntil=0;
  const setActionDropTarget=column=>{
    if(actionDropTarget===column)return;
    actionDropTarget?.classList.remove('is-drop-target');
    actionDropTarget=column;
    actionDropTarget?.classList.add('is-drop-target');
  };
  actionsContent.addEventListener('dragstart',event=>{
    if(touchActionDrag){event.preventDefault();return;}
    if(getActionView()==='date'){
      const calendarCard=event.target.closest('[data-drag-action-calendar]');if(!calendarCard)return;
      draggedCalendarActionId=calendarCard.dataset.dragActionCalendar;calendarCard.classList.add('is-dragging');event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedCalendarActionId);return;
    }
    const card=event.target.closest('[data-drag-action]');
    if(event.target.closest('.action-card-children')){event.preventDefault();return;}
    if(getActionView()==='monthly'){
      const monthlyCard=event.target.closest('[data-drag-action-monthly]');if(!monthlyCard)return;
      draggedMonthlyActionId=monthlyCard.dataset.dragActionMonthly;monthlyCard.classList.add('is-dragging');event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedMonthlyActionId);return;
    }
    if(getActionView()==='week'){
      const weeklyCard=event.target.closest('[data-drag-action-week]');if(!weeklyCard)return;
      draggedWeeklyActionId=weeklyCard.dataset.dragActionWeek;weeklyCard.classList.add('is-dragging');
      event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedWeeklyActionId);return;
    }
    if(getActionView()!=='annual'||!card)return;
    draggedActionId=card.dataset.dragAction;
    card.classList.add('is-dragging');
    event.dataTransfer.effectAllowed='move';
    event.dataTransfer.setData('text/plain',draggedActionId);
  });
  actionsContent.addEventListener('dragover',event=>{
    if(getActionView()==='date'&&draggedCalendarActionId){const target=event.target.closest('[data-action-calendar-date]');if(target){event.preventDefault();$$('[data-action-calendar-date]',actionsContent).forEach(day=>day.classList.toggle('is-drop-target',day===target));}return;}
    if(getActionView()==='monthly'&&draggedMonthlyActionId){const target=event.target.closest('[data-action-month-week]');if(target){event.preventDefault();target.classList.add('is-drop-target');}return;}
    if(getActionView()==='week'&&(draggedWeeklyActionId||event.dataTransfer?.types?.includes('text/plain'))){const target=event.target.closest('td[data-action-week-date]');if(target){event.preventDefault();target.classList.add('is-drop-target');event.dataTransfer.dropEffect='move';}return;}
    if(!draggedActionId)return;
    const board=$('.action-month-board'),rect=board?.getBoundingClientRect();
    if(rect&&event.clientX>rect.right-34)board.scrollLeft+=18;
    else if(rect&&event.clientX<rect.left+34)board.scrollLeft-=18;
    const column=event.target.closest('[data-action-month]');
    setActionDropTarget(column);
    if(column){event.preventDefault();event.dataTransfer.dropEffect='move';}
  });
  actionsContent.addEventListener('drop',event=>{
    if(getActionView()==='date'&&draggedCalendarActionId){const target=event.target.closest('[data-action-calendar-date]'),id=draggedCalendarActionId;$$('[data-action-calendar-date]',actionsContent).forEach(day=>day.classList.remove('is-drop-target'));draggedCalendarActionId='';if(target){event.preventDefault();moveActionToWeekDate(id,target.dataset.actionCalendarDate);}return;}
    if(getActionView()==='monthly'&&draggedMonthlyActionId){const target=event.target.closest('[data-action-month-week]'),id=draggedMonthlyActionId;$$('[data-action-month-week]',actionsContent).forEach(cell=>cell.classList.remove('is-drop-target'));draggedMonthlyActionId='';if(target){event.preventDefault();moveActionToMonthlyWeek(id,target.dataset.actionMonthWeek);}return;}
    if(getActionView()==='week'&&(draggedWeeklyActionId||event.dataTransfer?.types?.includes('text/plain'))){const target=event.target.closest('td[data-action-week-date]'),id=draggedWeeklyActionId||event.dataTransfer?.getData('text/plain');$$('[data-action-week-date]',actionsContent).forEach(cell=>cell.classList.remove('is-drop-target'));draggedWeeklyActionId='';if(target&&id){event.preventDefault();moveActionToWeekDate(id,target.dataset.actionWeekDate);}return;}
    const column=event.target.closest('[data-action-month]'),id=draggedActionId;
    if(column&&id){event.preventDefault();setActionDropTarget(null);draggedActionId='';moveActionToMonth(id,column.dataset.actionMonth);}
  });
  actionsContent.addEventListener('dragend',()=>{
    actionsContent.querySelector('.action-calendar-item.is-dragging')?.classList.remove('is-dragging');$$('[data-action-calendar-date]',actionsContent).forEach(day=>day.classList.remove('is-drop-target'));draggedCalendarActionId='';
    actionsContent.querySelector('.action-monthly-table .weekly-action.is-dragging')?.classList.remove('is-dragging');$$('[data-action-month-week]',actionsContent).forEach(cell=>cell.classList.remove('is-drop-target'));draggedMonthlyActionId='';
    actionsContent.querySelector('.weekly-action.is-dragging')?.classList.remove('is-dragging');$$('[data-action-week-date]',actionsContent).forEach(cell=>cell.classList.remove('is-drop-target'));draggedWeeklyActionId='';
    actionsContent.querySelector('.action-card.is-dragging')?.classList.remove('is-dragging');
    setActionDropTarget(null);draggedActionId='';
  });
  const finishTouchActionDrag=()=>{
    const drag=touchActionDrag;
    if(!drag)return;
    clearTimeout(drag.timer);
    document.querySelectorAll('.action-drag-preview').forEach(previewNode=>previewNode.remove());
    drag.source.classList.remove('is-dragging');
    if(drag.sourceWasDraggable===null)drag.source.removeAttribute('draggable');
    else drag.source.setAttribute('draggable',drag.sourceWasDraggable);
    $$('[data-action-calendar-date]',actionsContent).forEach(day=>day.classList.remove('is-drop-target'));
    $$('[data-action-week-date]',actionsContent).forEach(cell=>cell.classList.remove('is-drop-target'));
    $$('[data-action-month-week]',actionsContent).forEach(cell=>cell.classList.remove('is-drop-target'));
    touchActionDrag=null;setActionDropTarget(null);
  };
  const actionDragScrollContainer=()=>{
    if(getActionView()==='annual')return $('.action-month-board',actionsContent);
    if(getActionView()==='date')return $('.action-calendar-scroll',actionsContent);
    if(getActionView()==='week'||getActionView()==='monthly')return $('.weekly-scroll',actionsContent);
    return null;
  };
  const autoScrollActionDrag=(x,y)=>{
    const board=actionDragScrollContainer();
    if(board){
      const rect=board.getBoundingClientRect(),edge=44;
      if(x<rect.left+edge)board.scrollLeft-=18;
      else if(x>rect.right-edge)board.scrollLeft+=18;
    }
    const viewportHeight=window.innerHeight,edgeY=88;
    if(y<edgeY)window.scrollBy(0,-14);
    else if(y>viewportHeight-edgeY)window.scrollBy(0,14);
  };
  actionsContent.addEventListener('touchstart',event=>{
    if(!['date','annual','week','monthly'].includes(getActionView())||event.touches.length!==1)return;
    finishTouchActionDrag();
    const calendar=getActionView()==='date',weekly=getActionView()==='week',monthly=getActionView()==='monthly',card=event.target.closest(calendar?'[data-drag-action-calendar]':monthly?'[data-drag-action-monthly]':weekly?'[data-drag-action-week]':'[data-drag-action]');if(!card)return;
    const touch=event.touches[0],sourceWasDraggable=card.getAttribute('draggable');
    card.setAttribute('draggable','false');
    touchActionDrag={id:calendar?card.dataset.dragActionCalendar:monthly?card.dataset.dragActionMonthly:weekly?card.dataset.dragActionWeek:card.dataset.dragAction,calendar,weekly,monthly,touchId:touch.identifier,startX:touch.clientX,startY:touch.clientY,x:touch.clientX,y:touch.clientY,source:card,sourceWasDraggable,active:false,timer:null};
    touchActionDrag.timer=setTimeout(()=>{
      const drag=touchActionDrag;if(!drag)return;
      drag.active=true;drag.source.classList.add('is-dragging');
      document.querySelectorAll('.action-drag-preview').forEach(previewNode=>previewNode.remove());
      navigator.vibrate?.(10);
    },300);
  },{passive:true});
  actionsContent.addEventListener('touchmove',event=>{
    const drag=touchActionDrag;if(!drag)return;
    const touch=[...event.touches].find(item=>item.identifier===drag.touchId);if(!touch)return;
    drag.x=touch.clientX;drag.y=touch.clientY;
    if(!drag.active){if(Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>10)finishTouchActionDrag();return;}
    event.preventDefault();
    autoScrollActionDrag(drag.x,drag.y);
    if(drag.calendar){const target=document.elementFromPoint(drag.x,drag.y)?.closest('[data-action-calendar-date]');$$('[data-action-calendar-date]',actionsContent).forEach(day=>day.classList.toggle('is-drop-target',day===target));}
    else if(drag.monthly){const target=document.elementFromPoint(drag.x,drag.y)?.closest('[data-action-month-week]');$$('[data-action-month-week]',actionsContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
    else if(drag.weekly){const target=document.elementFromPoint(drag.x,drag.y)?.closest('[data-action-week-date]');$$('[data-action-week-date]',actionsContent).forEach(cell=>cell.classList.toggle('is-drop-target',cell===target));}
    else setActionDropTarget(document.elementFromPoint(drag.x,drag.y)?.closest('[data-action-month]')||null);
  },{passive:false});
  actionsContent.addEventListener('touchend',event=>{
    const drag=touchActionDrag;if(!drag)return;
    const touch=[...event.changedTouches].find(item=>item.identifier===drag.touchId),x=touch?.clientX??drag.x,y=touch?.clientY??drag.y;
    const id=drag.id,active=drag.active,target=document.elementFromPoint(x,y),month=target?.closest('[data-action-month]')?.dataset.actionMonth,date=target?.closest('[data-action-calendar-date]')?.dataset.actionCalendarDate||target?.closest('[data-action-week-date]')?.dataset.actionWeekDate,week=target?.closest('[data-action-month-week]')?.dataset.actionMonthWeek;
    finishTouchActionDrag();
    if(active){ignoreActionClickUntil=Date.now()+500;if(drag.calendar&&date)moveActionToWeekDate(id,date);else if(drag.monthly&&week)moveActionToMonthlyWeek(id,week);else if(drag.weekly&&date)moveActionToWeekDate(id,date);else if(month)moveActionToMonth(id,month);}
  });
  actionsContent.addEventListener('touchcancel',finishTouchActionDrag);
  window.addEventListener('blur',finishTouchActionDrag);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finishTouchActionDrag();});
  actionsContent.addEventListener('contextmenu',event=>{
    if(touchActionDrag||event.target.closest('[data-drag-action],[data-drag-action-week],[data-drag-action-monthly],[data-drag-action-calendar]'))event.preventDefault();
  });
  $('#actions-content').addEventListener('change',event=>{if(event.target.id==='action-backlog-month'&&event.target.value){setSelectedActionMonth(event.target.value);renderActions();}});
  $('#actions-content').addEventListener('click',event=>{
    if(Date.now()<ignoreActionClickUntil){event.preventDefault();return;}
    const sort=event.target.closest('[data-sort-action]');if(sort){const key=sort.dataset.sortAction;setActionListSort(getActionListSort().key===key?{key,dir:getActionListSort().dir==='asc'?'desc':'asc'}:{key,dir:'asc'});renderActions();return;}
    const annualMonth=event.target.closest('[data-open-action-month]');if(annualMonth){setSelectedActionMonth(annualMonth.dataset.openActionMonth);setActionView('monthly');renderActions();return;}
    const addChild=event.target.closest('[data-add-subaction]');if(addChild){openActionDialog(null,addChild.dataset.addSubaction);return;}
    const toggle=event.target.closest('[data-toggle-action]');if(toggle){toggleAction(toggle.dataset.toggleAction);return;}
    const open=event.target.closest('[data-open-action]');if(open){openActionFocus(open.dataset.openAction);return;}
    const schedule=event.target.closest('[data-schedule-action]');if(schedule){scheduleActionItem(schedule.dataset.scheduleAction);return;}
    const edit=event.target.closest('[data-edit-action]');if(edit){openActionDialog(edit.dataset.editAction);return;}
    const month=event.target.closest('[data-add-action-month]');if(month){openActionDialog();$('#action-schedule').value='month';$('#action-scheduled-month').value=month.dataset.addActionMonth;updateActionSchedule();return;}
    const date=event.target.closest('[data-add-action-date]');if(date){openActionDialog();$('#action-schedule').value='date';$('#action-scheduled-date').value=date.dataset.addActionDate;updateActionSchedule();}
  });
  $('#close-action-focus').onclick=()=>$('#action-focus-dialog').close();
  $('#action-focus-edit').onclick=()=>{const id=getActiveActionId();$('#action-focus-dialog').close();openActionDialog(id);};
  $('#action-focus-schedule').onclick=()=>{
    const id=getActiveActionId();if(!id)return;
    $('#action-focus-dialog').close();openActionDialog(id);
    $('#action-regular-backlog').checked=false;
    if(!$('#action-scheduled-month').value)$('#action-scheduled-month').value=getSelectedActionMonth();
    updateActionSchedule();
  };
  $('#action-focus-complete').addEventListener('change',()=>{if(getActiveActionId())toggleAction(getActiveActionId());});
  $('#action-focus-add-subaction').onclick=()=>{const id=getActiveActionId();if(!id)return;$('#action-focus-dialog').close();openActionDialog(null,id);};
  $('#action-focus-subactions').addEventListener('click',event=>{
    const toggle=event.target.closest('[data-focus-toggle-action]');if(toggle){toggleAction(toggle.dataset.focusToggleAction);return;}
    const open=event.target.closest('[data-focus-child-action]');if(open)openActionFocus(open.dataset.focusChildAction);
  });
  $('#action-focus-dialog').addEventListener('click',event=>{const open=event.target.closest('[data-open-action]');if(open)openActionFocus(open.dataset.openAction);});
  $('#action-focus-dialog').addEventListener('close',()=>{setActiveActionId(null);});
  $('#action-dialog').addEventListener('close',()=>{if(getCurrentSection()==='monthly')renderMonthly();if(getCurrentSection()==='weekly')renderWeekly();});
  }

  return { bindActionsEvents };
});
