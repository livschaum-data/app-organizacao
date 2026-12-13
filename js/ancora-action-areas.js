/*
 * Áreas de ações: lista, diálogo, salvamento e ordem.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraActionAreas = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createActionAreas(deps) {
    const {
      getState, orderedActionAreas, areaNameKey, $, escapeHTML, uid, stamp, saveLocal, render,
      renderActions, renderPlanner, renderTasks, refreshColorPalettes, toast,
    } = deps;

  function renderActionAreas(){
    const actionAreas=orderedActionAreas();
    $('#action-area-list').innerHTML=actionAreas.length?actionAreas.map((area,index)=>{
      const actionCount=getState().actions.filter(action=>!action.deleted&&action.areaId===area.id).length,taskCount=getState().tasks.filter(task=>!task.deleted&&task.areaId===area.id).length,projectCount=getState().projects.filter(project=>!project.deleted&&project.areaId===area.id).length;
      return `<article class="area-card"><span class="area-swatch" style="background:${escapeHTML(area.color||'#dcebe7')}"></span><strong>${escapeHTML(area.name)}</strong><small class="area-view-tag">${actionCount} ${actionCount===1?'ação':'ações'} · ${taskCount} ${taskCount===1?'tarefa':'tarefas'} · ${projectCount} ${projectCount===1?'projeto':'projetos'}</small><div class="area-card-actions"><button type="button" data-move-action-area="up" data-area-id="${escapeHTML(area.id)}" aria-label="Mover ${escapeHTML(area.name)} para cima" ${index===0?'disabled':''}>↑</button><button type="button" data-move-action-area="down" data-area-id="${escapeHTML(area.id)}" aria-label="Mover ${escapeHTML(area.name)} para baixo" ${index===actionAreas.length-1?'disabled':''}>↓</button><button type="button" class="small-edit" data-edit-action-area="${escapeHTML(area.id)}">Editar</button></div></article>`;
    }).join(''):'<p class="planner-empty">Crie áreas para organizar ações, tarefas e projetos.</p>';
  }
  function moveActionArea(id,direction){
    const areas=orderedActionAreas(),index=areas.findIndex(area=>area.id===id),target=direction==='up'?index-1:index+1;
    if(index<0||target<0||target>=areas.length)return;
    [areas[index],areas[target]]=[areas[target],areas[index]];
    const now=stamp();
    areas.forEach((area,order)=>{if(area.order!==order){area.order=order;area.updatedAt=now;}});
    saveLocal();render();toast('Ordem das áreas atualizada.');
  }
  function openActionAreaDialog(id=null){
    const area=getState().actionAreas.find(entry=>entry.id===id&&!entry.deleted);
    $('#action-area-form').reset();$('#action-area-id').value=area?.id||'';
    $('#action-area-dialog-title').textContent=area?'Editar área':'Nova área';
    $('#action-area-name').value=area?.name||'';$('#action-area-color').value=area?.color||'#dcebe7';
    $('#delete-action-area').classList.toggle('hidden',!area);refreshColorPalettes();$('#action-area-dialog').showModal();
  }
  function saveActionArea(event){
    event.preventDefault();const name=$('#action-area-name').value.trim();if(!name){toast('Dê um nome à área.');return;}
    const id=$('#action-area-id').value||uid();
    if(getState().actionAreas.some(area=>!area.deleted&&area.id!==id&&areaNameKey(area.name)===areaNameKey(name))){toast('Já existe uma área com esse nome.');return;}
    const existing=getState().actionAreas.find(area=>area.id===id),order=existing&&Number.isFinite(Number(existing.order))?existing.order:getState().actionAreas.reduce((max,area)=>Math.max(max,Number(area.order)||0),-1)+1,next={id,name,color:$('#action-area-color').value,order,updatedAt:stamp(),deleted:false};
    const index=getState().actionAreas.findIndex(area=>area.id===id);
    if(index<0)getState().actionAreas.push(next);else getState().actionAreas[index]=next;
    saveLocal();$('#action-area-dialog').close();renderActions();renderPlanner();renderTasks();toast('Área salva.');
  }
  function deleteActionArea(){
    const area=getState().actionAreas.find(entry=>entry.id===$('#action-area-id').value&&!entry.deleted);if(!area)return;
    if(getState().actions.some(action=>!action.deleted&&action.areaId===area.id)||getState().tasks.some(task=>!task.deleted&&task.areaId===area.id)||getState().projects.some(project=>!project.deleted&&project.areaId===area.id)){toast('Mova ou exclua as ações, tarefas e projetos desta área antes de excluí-la.');return;}
    if(!confirm(`Excluir a área “${area.name}”?`))return;
    area.deleted=true;area.updatedAt=stamp();saveLocal();$('#action-area-dialog').close();renderActions();renderTasks();toast('Área excluída.');
  }

    return { renderActionAreas,
      moveActionArea,
      openActionAreaDialog,
      saveActionArea,
      deleteActionArea };
  }

  return { createActionAreas };
});
