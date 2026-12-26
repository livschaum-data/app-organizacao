/*
 * Rotinas: visão do dia, gerenciamento, histórico, foco e diálogo.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraRoutinesUI = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createRoutinesUI(deps) {
    const {
      getState, getSelectedDate, getActiveRoutineId, setActiveRoutineId,
      getActiveRoutineDate, setActiveRoutineDate, openManageRoutines, $, $$, isoToday, stamp,
      uid, fmtDate, escapeHTML, safeDate, WEEKDAYS, ensureDay, reconcileDay, dayStatus,
      renderDayStatus,
      render, renderPlanner, renderWeekly, renderSummary, saveLocal, toast, confirm,
      refreshColorPalettes,
    } = deps;

  function renderDateHeader() {
    $('#selected-date').value = getSelectedDate();
    $('#routine-weekday').textContent=fmtDate(getSelectedDate(),{weekday:'long'});
    const d = safeDate(getSelectedDate()), today = isoToday();
    $('#today-label').textContent = getSelectedDate() === today ? 'UM PONTO DE APOIO PARA O SEU DIA' : fmtDate(getSelectedDate()).toLocaleUpperCase('pt-BR');
    $('#greeting').textContent = getSelectedDate() === today ? 'Um passo de cada vez.' : fmtDate(getSelectedDate(), {day:'numeric',month:'long'});
    $('#today-button').classList.toggle('hidden', getSelectedDate() === today);
    renderDayStatus('#routine-day-status',getSelectedDate(),'routines');
  }
  function renderProgress() {
    const day = ensureDay(getSelectedDate()), items = Object.values(day.routines).flatMap(r=>r.items);
    const done = items.filter(i=>i.done).length, pct = items.length ? Math.round(done/items.length*100) : 0;
    $('#progress-value').textContent = `${pct}%`;
    $('#progress-label').textContent = items.length ? `${done} de ${items.length} passos concluídos` : 'Seu progresso';
    $('#progress-bar').style.width = `${pct}%`;
    $('#finish-day').textContent = day.finalized ? 'Rotinas concluídas ✓' : 'Concluir rotinas';
    $('#finish-day').disabled = day.finalized;
  }
  function renderDay() {
    renderDateHeader();
    const day = ensureDay(getSelectedDate()), list = $('#routine-list');
    const routines = Object.values(day.routines).sort((a,b)=>{
      const aTime=a.scheduledTime||'99:99',bTime=b.scheduledTime||'99:99';
      return aTime.localeCompare(bTime);
    });
    $('#empty-day').classList.toggle('hidden', routines.length>0);
    list.innerHTML = routines.map(r => {
      const done=r.items.filter(i=>i.done).length, total=r.items.length;
      return `<article class="routine-card" style="--routine-color:${escapeHTML(r.color)}">
        <button class="routine-card-head" data-open-routine="${escapeHTML(r.routineId)}"><span class="routine-icon">${escapeHTML(r.icon)}</span><span class="routine-title"><strong>${escapeHTML(r.name)}</strong><small>${r.scheduledTime?`${escapeHTML(r.scheduledTime)} · `:''}${done} de ${total} passos</small></span></button>
        ${day.finalized?'':`<div class="routine-card-actions"><button type="button" class="routine-remove-day" data-remove-routine-day="${escapeHTML(r.routineId)}">Remover deste dia</button></div>`}
      </article>`;
    }).join('');
    renderProgress();
  }
  function renderManage() {
    const routines=getState().routines.filter(r=>!r.deleted).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
    $('#manage-list').innerHTML = routines.length ? routines.map(r=>{
      const items=r.items.filter(item=>item.active!==false),expanded=openManageRoutines.has(r.id);
      return `<article class="manage-card${expanded?' is-open':''}" style="--routine-color:${escapeHTML(r.color)}"><div class="manage-card-main"><span class="routine-icon">${escapeHTML(r.icon)}</span><div class="manage-info"><strong>${escapeHTML(r.name)}</strong><small>${r.scheduledTime?`${escapeHTML(r.scheduledTime)} · `:''}${items.length} passos · ${r.weekdays.length===7?'todos os dias':r.weekdays.length===5&&r.weekdays.includes(1)&&r.weekdays.includes(5)?'dias úteis':r.weekdays.length===2&&r.weekdays.includes(0)&&r.weekdays.includes(6)?'fim de semana':r.weekdays.map(d=>WEEKDAYS[d]).join(', ')}</small></div><button type="button" class="manage-toggle" data-manage-toggle="${escapeHTML(r.id)}" aria-expanded="${expanded}" aria-controls="manage-steps-${escapeHTML(r.id)}" aria-label="${expanded?'Ocultar':'Mostrar'} passos de ${escapeHTML(r.name)}">▾</button><button type="button" class="small-edit" data-edit="${escapeHTML(r.id)}">Editar</button></div><div id="manage-steps-${escapeHTML(r.id)}" class="manage-step-list${expanded?'':' hidden'}"><ol>${items.map(item=>`<li>${escapeHTML(item.label)}</li>`).join('')}</ol></div></article>`;
    }).join('') : '<div class="empty-state"><span>✦</span><h3>Suas rotinas começam aqui</h3><p>Crie uma rotina que combine com seu dia.</p></div>';
  }
  function renderHistory() {
    const days=Object.keys({...getState().history,...(getState().dayNotes||{})}).filter(date=>Object.values(getState().history[date]?.routines||{}).length||getState().dayNotes?.[date]?.text?.trim()).sort((a,b)=>b.localeCompare(a));
    $('#history-list').innerHTML = days.length ? days.map(date=>{
      const day=getState().history[date], items=Object.values(day?.routines||{}).flatMap(r=>r.items||[]), done=items.filter(i=>i.done).length, pct=items.length?Math.round(done/items.length*100):0;
      const stats=items.length?`<span class="history-stat"><strong>${done}/${items.length}</strong><small>passos concluídos</small></span><span class="history-meter"><i style="width:${pct}%"></i></span><span class="history-percent">${pct}%</span>`:`<span class="history-stat"><strong>Anotação</strong><small>sem passos registrados</small></span><span class="history-meter"><i style="width:0%"></i></span><span class="history-percent">—</span>`;
      return `<button class="history-card${date<isoToday()&&dayStatus(date).routinePending?' is-incomplete':''}" data-history-date="${date}"><span class="history-date"><strong>${escapeHTML(fmtDate(date,{day:'numeric'}))}</strong><small>${escapeHTML(fmtDate(date,{weekday:'long',month:'long'}))}</small></span>${stats}<span class="history-arrow">→</span></button>`;
    }).join('') : '<div class="empty-state"><span>♡</span><h3>Seu histórico vai aparecer aqui</h3><p>Comece uma rotina e seus passos ficam registrados por dia.</p></div>';
  }
  function renderFocusRoutine() {
    if(!getActiveRoutineId())return;
    const date=getActiveRoutineDate()||getSelectedDate(),day=ensureDay(date),routine=day.routines[getActiveRoutineId()];
    if(!routine){$('#routine-focus-dialog').close();return;}
    const done=routine.items.filter(item=>item.done).length,total=routine.items.length;
    const focus=$('#routine-focus-dialog');focus.style.setProperty('--routine-color',routine.color);
    $('#focus-date').textContent=fmtDate(date).toLocaleUpperCase('pt-BR');
    $('#focus-routine-icon').textContent=routine.icon;
    $('#focus-routine-name').textContent=routine.name;
    $('#focus-routine-count').textContent=`${routine.scheduledTime?`${routine.scheduledTime} · `:''}${done} de ${total} passos concluídos`;
    $('#focus-routine-description').textContent=routine.description||'';
    $('#focus-routine-description').classList.toggle('hidden',!routine.description);
    $('#focus-progress-bar').style.width=`${total?done/total*100:0}%`;
    $('#focus-steps').innerHTML=routine.items.map(item=>`<label class="focus-step ${item.done?'is-done':''}"><input type="checkbox" data-focus-item="${escapeHTML(item.id)}" ${item.done?'checked':''} ${day.finalized?'disabled':''}><span class="focus-check"></span><span class="focus-step-copy"><span>${escapeHTML(item.label)}</span>${item.description?`<small>${escapeHTML(item.description)}</small>`:''}</span></label>`).join('');
    $('#routine-focus-remove-day').classList.toggle('hidden',Boolean(day.finalized));
  }
  function openFocusRoutine(id,date=getSelectedDate()) {
    if(!ensureDay(date).routines[id])return;
    setActiveRoutineId(id);setActiveRoutineDate(date);renderFocusRoutine();$('#routine-focus-dialog').showModal();
  }
  function openRoutineDialog(id=null) {
    const r=getState().routines.find(x=>x.id===id && !x.deleted);
    $('#routine-form').reset(); $('#routine-id').value=r?.id||''; $('#routine-dialog-title').textContent=r?'Editar rotina':'Nova rotina';
    $('#routine-name').value=r?.name||''; $('#routine-description').value=r?.description||''; $('#routine-notes').value=r?.notes||''; $('#routine-notes-field').classList.toggle('hidden',!r); $('#routine-icon').value=r?.icon||'✨'; $('#routine-color').value=r?.color||'#e8a59c';$('#routine-time').value=r?.scheduledTime||'';$('#routine-duration').value=r?.durationMinutes||'';
    $('#routine-start').value=r?.startDate||''; $('#routine-end').value=r?.endDate||'';
    buildWeekdayOptions(r?.weekdays||[0,1,2,3,4,5,6]);
    $('#routine-items-editor').innerHTML=''; (r?.items.filter(i=>i.active!==false)||['']).forEach(addItemEditor);
    $('#delete-routine').classList.toggle('hidden',!r);refreshColorPalettes(); $('#routine-dialog').showModal();
  }
  function saveRoutine(event) {
    event.preventDefault();
    const id=$('#routine-id').value||uid(), existing=getState().routines.find(x=>x.id===id), name=$('#routine-name').value.trim();
    const items=$$('.item-editor-row',$('#routine-items-editor')).map(row=>({id:row.dataset.itemId,label:$('.item-name-input',row).value.trim(),description:$('.item-description-input',row).value.trim(),active:true})).filter(item=>item.label);
    if(!name){toast('Dê um nome para a rotina.');return;}
    if(!items.length){toast('Adicione pelo menos um passo.');return;}
    const weekdays=$$('#weekday-options input:checked').map(input=>Number(input.value));
    if(!weekdays.length){toast('Escolha ao menos um dia da semana.');return;}
    if($('#routine-end').value && $('#routine-start').value && $('#routine-end').value < $('#routine-start').value){toast('A data final precisa ser igual ou posterior à data inicial.');return;}
    const previousItems=new Map((existing?.items||[]).map(item=>[item.id,item]));
    const next={id,name,description:$('#routine-description').value.trim(),notes:existing?$('#routine-notes').value.trim():'',icon:$('#routine-icon').value.trim()||'✨',color:$('#routine-color').value,scheduledTime:$('#routine-time').value,durationMinutes:Number($('#routine-duration').value)||45,weekdays,startDate:$('#routine-start').value,endDate:$('#routine-end').value,items:items.map(item=>({...previousItems.get(item.id),...item})),updatedAt:stamp(),deleted:false};
    if(existing)getState().routines=getState().routines.map(x=>x.id===id?next:x);else getState().routines.push(next);
    for(const [date,day] of Object.entries(getState().history))if(date>=isoToday()&&!day.finalized)reconcileDay(date,day,getState().routines);
    saveLocal(); $('#routine-dialog').close(); render(); toast('Rotina salva.');
  }
  function deleteRoutine() {
    const id=$('#routine-id').value;if(!id)return;
    const r=getState().routines.find(x=>x.id===id); if(!r)return;
    if(!confirm(`Excluir “${r.name}”? Os registros antigos continuam no histórico.`))return;
    r.deleted=true;r.updatedAt=stamp();
    for(const [date,day] of Object.entries(getState().history))if(date>=isoToday()&&!day.finalized)reconcileDay(date,day,getState().routines);
    saveLocal();$('#routine-dialog').close();render();toast('Rotina excluída.');
  }
  function removeRoutineFromDay(routineId,date=getSelectedDate()) {
    const day=ensureDay(date),routine=day.routines[routineId];if(!routine)return;
    if(day.finalized){toast('Este dia já foi concluído e não pode mais ser alterado.');return;}
    if(!confirm(`Remover a rotina “${routine.name}” de ${fmtDate(date)}? O registro e seus passos serão excluídos somente deste dia. A programação da rotina continua igual.`))return;
    day.excludedRoutines={...day.excludedRoutines,[routineId]:stamp()};
    delete day.routines[routineId];day.updatedAt=stamp();
    if(getActiveRoutineId()===routineId&&(getActiveRoutineDate()||getSelectedDate())===date){setActiveRoutineId(null);$('#routine-focus-dialog').close();}
    saveLocal();render();toast('Rotina removida apenas deste dia.');
  }
  function finishRoutineDay() {
    const day=ensureDay(getSelectedDate());if(day.finalized)return;
    if(!confirm('Concluir as rotinas deste dia? Os passos ainda abertos serão registrados como não realizados.'))return;
    const now=stamp();
    for(const r of Object.values(day.routines))for(const i of r.items)if(!i.done){i.done=false;i.changedAt=now;}
    day.finalized=true;day.updatedAt=now;
    saveLocal();render();toast('Rotinas registradas no histórico.');
  }
  function addItemEditor(item='') {
    const row=document.createElement('div'); row.className='item-editor-row';
    row.dataset.itemId=typeof item==='string'?uid():item.id;
    const value=typeof item==='string'?item:item.label;
    const description=typeof item==='string'?'':item.description||'';
    row.innerHTML=`<div class="item-editor-main"><div class="item-order-actions"><button type="button" data-move="up" aria-label="Mover passo para cima" title="Mover para cima">↑</button><button type="button" data-move="down" aria-label="Mover passo para baixo" title="Mover para baixo">↓</button></div><input class="text-input item-name-input" maxlength="120" value="${escapeHTML(value)}" aria-label="Nome do passo" placeholder="Nome do passo"><button type="button" class="remove-item" aria-label="Remover passo">×</button></div><textarea class="text-input description-input item-description-input" maxlength="300" rows="2" aria-label="Descrição do passo ${escapeHTML(value||'novo')}" placeholder="Descrição do passo (opcional)">${escapeHTML(description)}</textarea>`;
    $('#routine-items-editor').append(row);updateItemOrderButtons();
  }
  function updateItemOrderButtons() {
    const rows=$$('.item-editor-row',$('#routine-items-editor'));
    rows.forEach((row,index)=>{row.querySelector('[data-move="up"]').disabled=index===0;row.querySelector('[data-move="down"]').disabled=index===rows.length-1;});
  }
  function buildWeekdayOptions(selected=[0,1,2,3,4,5,6],target='#weekday-options') {
    $(target).innerHTML = WEEKDAYS.map((day,i)=>`<label class="weekday-option"><input type="checkbox" value="${i}" ${selected.includes(i)?'checked':''}><span>${day}</span></label>`).join('');
  }

    return {
      renderDateHeader,
      renderProgress,
      renderDay,
      renderManage,
      renderHistory,
      renderFocusRoutine,
      openFocusRoutine,
      openRoutineDialog,
      saveRoutine,
      deleteRoutine,
      removeRoutineFromDay,
      finishRoutineDay,
      addItemEditor,
      updateItemOrderButtons,
      buildWeekdayOptions,
    };
  }

  return { createRoutinesUI };
});
