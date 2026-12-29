/*
 * Configuração: menu, visualizações, categorias e tipos de âncora.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraSettings = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createSettings(deps) {
    const {
      getState, getSelectedSettingsView, $, $$, isoToday, stamp, uid, escapeHTML, orderedAreas,
      renderActionAreas, renderLeisureTypeSettings, renderAnchors, renderPlanner, renderWeekly,
      renderTimeline, renderMonthly, renderTaskWeekly, renderActions, render, dailyViewOfGroup, groupInWeeklyDays, groupInWeeklyGroups, groupInMonthlyWeeks,
      groupInMonthly, groupInTimeline, groupInWeeklyTimeline, DAILY_VIEW_GROUPS, VIEW_GROUP_SECTIONS,
      MENU_ICON_DEFAULTS, saveLocal, toast, confirm, refreshColorPalettes,
    } = deps;

    const MENU_ICON_MAX_LENGTH = 12;

  function sidebarMenuLinks(){return $$('.sidebar-link[data-section]');}
  function sidebarLinkFor(section){return sidebarMenuLinks().find(link=>link.dataset.section===section)||null;}
  function sidebarSectionLabel(link){
    const copy=link.cloneNode(true);
    copy.querySelector('span')?.remove();
    return copy.textContent.trim()||link.dataset.section;
  }
  function sidebarDefaultIcon(link){
    if(!link.dataset.defaultIcon){
      const icon=MENU_ICON_DEFAULTS.get(link.dataset.section)||link.querySelector('span')?.textContent.trim();
      link.dataset.defaultIcon=icon||'•';
    }
    return link.dataset.defaultIcon;
  }
  function menuIconFor(section){
    const icon=getState().menuIcons?.[section];
    return typeof icon==='string'&&icon.trim()?icon:'';
  }
  function applyMenuIcons(){
    for(const link of sidebarMenuLinks()){
      const icon=link.querySelector('span');
      if(icon)icon.textContent=menuIconFor(link.dataset.section)||sidebarDefaultIcon(link);
    }
  }
  function applyMenuLayout(){
    const links=sidebarMenuLinks();if(!links.length)return;
    const nav=links[0].parentElement,order=Array.isArray(getState().menuLayout?.order)?getState().menuLayout.order:[],hidden=new Set(Array.isArray(getState().menuLayout?.hidden)?getState().menuLayout.hidden:[]),original=new Map(links.map((link,index)=>[link.dataset.section,index]));
    const rank=section=>{const index=order.indexOf(section);return index>=0?index:order.length+(original.get(section)??0);};
    const sorted=[...links].sort((a,b)=>rank(a.dataset.section)-rank(b.dataset.section));
    const settings=sorted.find(link=>link.dataset.section==='settings');
    if(settings){sorted.splice(sorted.indexOf(settings),1);sorted.push(settings);}
    for(const link of sorted)nav.appendChild(link);
    for(const link of links)link.classList.toggle('is-menu-hidden',link.dataset.section!=='settings'&&hidden.has(link.dataset.section));
  }
  function menuRowFor(section){return $(`#menu-icon-list .menu-icon-row[data-menu-icon-row="${section}"]`);}
  function menuRowInput(row){return row?.querySelector('[data-menu-icon-input]')||null;}
  function updateMenuIconPreview(row){
    if(!row)return;
    const input=menuRowInput(row),section=row.dataset.menuIconRow,link=sidebarLinkFor(section),defaultIcon=link?sidebarDefaultIcon(link):'•',icon=Array.from(input?.value||'').slice(0,MENU_ICON_MAX_LENGTH).join('').trim()||defaultIcon;
    row.querySelector('[data-menu-icon-preview]').textContent=icon;
    row.querySelector('[data-menu-icon-status]').textContent=icon!==defaultIcon?'Ícone personalizado':'Ícone padrão';
    const reset=row.querySelector('[data-reset-menu-icon]');if(reset)reset.disabled=icon===defaultIcon;
    refreshMenuResetState();
  }
  function refreshMenuResetState(){
    const rows=$$('#menu-icon-list .menu-icon-row'),changed=rows.some(row=>{const input=menuRowInput(row),link=sidebarLinkFor(row.dataset.menuIconRow);return input&&link&&Array.from(input.value||'').slice(0,MENU_ICON_MAX_LENGTH).join('').trim()!==sidebarDefaultIcon(link);});
    const reset=$('#reset-menu-icons');if(reset)reset.disabled=!changed;
  }
  function refreshMenuOrderButtons(){
    const rows=$$('#menu-icon-list .menu-icon-row').filter(row=>row.dataset.menuIconRow!=='settings');
    rows.forEach((row,index)=>{const up=row.querySelector('[data-move-menu="up"]'),down=row.querySelector('[data-move-menu="down"]');if(up)up.disabled=index===0;if(down)down.disabled=index===rows.length-1;});
  }
  function moveMenuRow(section,direction){
    const row=menuRowFor(section);if(!row)return;
    const rows=$$('#menu-icon-list .menu-icon-row').filter(item=>item.dataset.menuIconRow!=='settings'),index=rows.indexOf(row),target=index+(direction==='up'?-1:1);
    if(index<0||target<0||target>=rows.length)return;
    const list=$('#menu-icon-list');
    if(direction==='up')list.insertBefore(row,rows[target]);else list.insertBefore(row,rows[target].nextSibling);
    refreshMenuOrderButtons();
  }
  function renderMenuIconSettings(){
    const list=$('#menu-icon-list');if(!list)return;
    // Preserva edições ainda não salvas quando a tela é redesenhada
    // (sincronização, troca de aba etc.).
    const draftOrder=[],drafts=new Map();
    for(const row of $$('#menu-icon-list .menu-icon-row')){
      const section=row.dataset.menuIconRow,input=menuRowInput(row),visible=row.querySelector('[data-menu-visible]');
      if(!section)continue;
      draftOrder.push(section);
      drafts.set(section,{value:input?input.value:null,visible:visible?visible.checked:null});
    }
    const links=sidebarMenuLinks(),hidden=new Set(Array.isArray(getState().menuLayout?.hidden)?getState().menuLayout.hidden:[]);
    list.innerHTML=links.length?links.map(link=>{
      const section=link.dataset.section,label=sidebarSectionLabel(link),custom=menuIconFor(section),defaultIcon=sidebarDefaultIcon(link),icon=custom||defaultIcon,fixed=section==='settings';
      const visibility=fixed?'<span class="menu-icon-fixed">Sempre visível</span>':`<label class="menu-icon-visible"><input type="checkbox" data-menu-visible="${escapeHTML(section)}" ${hidden.has(section)?'':'checked'}><span>Mostrar</span></label>`;
      const order=fixed?'':`<div class="menu-icon-order"><button type="button" class="menu-order-button" data-move-menu="up" data-menu-section="${escapeHTML(section)}" aria-label="Mover ${escapeHTML(label)} para cima">↑</button><button type="button" class="menu-order-button" data-move-menu="down" data-menu-section="${escapeHTML(section)}" aria-label="Mover ${escapeHTML(label)} para baixo">↓</button></div>`;
      return `<div class="menu-icon-row${fixed?' is-fixed':''}" data-menu-icon-row="${escapeHTML(section)}"><span class="menu-icon-preview" data-menu-icon-preview aria-hidden="true">${escapeHTML(icon)}</span><div class="menu-icon-copy"><strong>${escapeHTML(label)}</strong><small data-menu-icon-status>${custom?'Ícone personalizado':'Ícone padrão'}</small></div><label class="menu-icon-field"><span>Ícone</span><input class="text-input" type="text" maxlength="${MENU_ICON_MAX_LENGTH}" autocomplete="off" spellcheck="false" value="${escapeHTML(icon)}" placeholder="${escapeHTML(defaultIcon)}" data-menu-icon-input="${escapeHTML(section)}" aria-label="Ícone da seção ${escapeHTML(label)}"></label>${visibility}${order}<button type="button" class="small-edit" data-reset-menu-icon="${escapeHTML(section)}" ${custom?'':'disabled'}>Restaurar</button></div>`;
    }).join(''):'<p class="planner-empty">Nenhuma seção encontrada no menu.</p>';
    if(drafts.size){
      for(const section of draftOrder){const row=menuRowFor(section);if(row)list.appendChild(row);}
      for(const [section,draft] of drafts){
        const row=menuRowFor(section);if(!row)continue;
        const input=menuRowInput(row),visible=row.querySelector('[data-menu-visible]');
        if(input&&draft.value!==null)input.value=draft.value;
        if(visible&&draft.visible!==null)visible.checked=draft.visible;
        updateMenuIconPreview(row);
      }
    }
    refreshMenuOrderButtons();refreshMenuResetState();
  }
  function resetMenuIcon(section){
    const row=menuRowFor(section),input=menuRowInput(row),link=sidebarLinkFor(section);
    if(!row||!input||!link)return;
    input.value=sidebarDefaultIcon(link);updateMenuIconPreview(row);
  }
  function resetMenuIcons(){
    const rows=$$('#menu-icon-list .menu-icon-row');if(!rows.length)return;
    if(!confirm('Restaurar todos os ícones padrão do menu?'))return;
    for(const row of rows){const input=menuRowInput(row),link=sidebarLinkFor(row.dataset.menuIconRow);if(input&&link)input.value=sidebarDefaultIcon(link);updateMenuIconPreview(row);}
    toast('Ícones restaurados. Clique em Salvar alterações para aplicar.');
  }
  function saveMenuSettings(event){
    event.preventDefault();
    const rows=$$('#menu-icon-list .menu-icon-row'),order=[],hidden=[],icons={},now=stamp();
    for(const row of rows){
      const section=row.dataset.menuIconRow,link=sidebarLinkFor(section),input=menuRowInput(row),icon=Array.from(input?.value||'').slice(0,MENU_ICON_MAX_LENGTH).join('').trim();
      if(!section)continue;
      if(link&&icon&&icon!==sidebarDefaultIcon(link))icons[section]=icon;
      if(section==='settings')continue;
      order.push(section);
      const visible=row.querySelector('[data-menu-visible]');
      if(visible&&!visible.checked)hidden.push(section);
    }
    getState().menuIcons=icons;getState().menuIconsUpdatedAt=now;
    getState().menuLayout={order,hidden,updatedAt:now};
    saveLocal();applyMenuLayout();applyMenuIcons();renderSettings();
    toast('Configurações do menu salvas.');
  }
  function renderAnchorTypeSettings(){
    const list=$('#area-list');if(!list)return;
    const areas=orderedAreas();
    list.innerHTML=areas.length?areas.map((area,index)=>`<article class="area-card"><span class="area-swatch" style="background:${escapeHTML(area.color)}"></span><strong>${escapeHTML(area.name)}</strong><div class="area-card-actions"><button type="button" data-move-area="up" data-area-id="${escapeHTML(area.id)}" aria-label="Mover ${escapeHTML(area.name)} para cima" ${index===0?'disabled':''}>↑</button><button type="button" data-move-area="down" data-area-id="${escapeHTML(area.id)}" aria-label="Mover ${escapeHTML(area.name)} para baixo" ${index===areas.length-1?'disabled':''}>↓</button><button type="button" class="small-edit" data-edit-area="${escapeHTML(area.id)}">Editar</button></div></article>`).join(''):'<p class="planner-empty">Crie tipos para organizar as âncoras.</p>';
  }
  function viewMatrixToggle(type,attrs,checked,label){
    return `<label class="matrix-toggle"><input type="${type}" ${attrs} ${checked?'checked':''}><span class="settings-check" aria-hidden="true"></span><span class="sr-only">${escapeHTML(label)}</span></label>`;
  }
  function viewMatrixEmpty(){return '<span class="matrix-na" title="Este elemento não aparece nesta visão" aria-label="Não se aplica">—</span>';}
  function renderViewSettings(){
    const meta=new Map(DAILY_VIEW_GROUPS.map(([key,label,,weekly,timeline,monthly])=>[key,{label,weekly,timeline,monthly}])),areas=orderedAreas();
    const groupRow=key=>{
      const data=meta.get(key);if(!data)return'';
      const primary=dailyViewOfGroup(key)==='primary',id=escapeHTML(key);
      const weeklyDays=data.weekly?viewMatrixToggle('checkbox',`data-view-group-weekly-days="${id}"`,groupInWeeklyDays(key),'Semanal · Dias'):viewMatrixEmpty();
      const weeklyGroups=data.weekly?viewMatrixToggle('checkbox',`data-view-group-weekly-groups="${id}"`,groupInWeeklyGroups(key),'Semanal · Semana'):viewMatrixEmpty();
      const monthlyWeeks=data.monthly?viewMatrixToggle('checkbox',`data-view-group-monthly-weeks="${id}"`,groupInMonthlyWeeks(key),'Mensal · Semanas'):viewMatrixEmpty();
      const monthlyGroups=data.monthly?viewMatrixToggle('checkbox',`data-view-group-monthly="${id}"`,groupInMonthly(key),'Mensal · Mês'):viewMatrixEmpty();
      const weeklyTimeline=data.timeline?viewMatrixToggle('checkbox',`data-view-group-weekly-timeline="${id}"`,groupInWeeklyTimeline(key),'Cronograma semanal'):viewMatrixEmpty();
      return `<div class="daily-view-group-row views-matrix" data-view-group-row="${id}"><strong>${escapeHTML(data.label)}</strong>${data.timeline?viewMatrixToggle('checkbox',`data-view-group-timeline="${id}"`,groupInTimeline(key),'Cronograma diário'):viewMatrixEmpty()}${weeklyTimeline}${viewMatrixToggle('radio',`name="view-day-${id}" value="primary" data-view-group-day="${id}"`,primary,'Principal')}${viewMatrixToggle('radio',`name="view-day-${id}" value="secondary" data-view-group-day="${id}"`,!primary,'Secundária')}${weeklyDays}${weeklyGroups}${monthlyWeeks}${monthlyGroups}</div>`;
    };
    const anchorRow=area=>{
      const id=escapeHTML(area.id),primary=area.dailyView!=='secondary';
      return `<div class="daily-view-group-row views-matrix" data-view-anchor-row="${id}"><strong>${escapeHTML(area.name)}</strong>${viewMatrixToggle('checkbox',`data-view-anchor-timeline="${id}"`,area.timelineView!==false,'Cronograma diário')}${viewMatrixToggle('checkbox',`data-view-anchor-weekly-timeline="${id}"`,area.weeklyTimelineView!==false,'Cronograma semanal')}${viewMatrixToggle('radio',`name="view-anchor-day-${id}" value="primary" data-view-anchor-day="${id}"`,primary,'Principal')}${viewMatrixToggle('radio',`name="view-anchor-day-${id}" value="secondary" data-view-anchor-day="${id}"`,!primary,'Secundária')}${viewMatrixToggle('checkbox',`data-view-anchor-weekly="${id}"`,area.weeklyView!==false,'Semanal · Dias')}${viewMatrixEmpty()}${viewMatrixToggle('checkbox',`data-view-anchor-monthly="${id}"`,area.monthlyView!==false,'Mensal · Semanas')}${viewMatrixEmpty()}</div>`;
    };
    $('#daily-view-groups').innerHTML=VIEW_GROUP_SECTIONS.map(section=>`<div class="settings-matrix-group">${escapeHTML(section.label)}</div>${section.anchors?(areas.map(anchorRow).join('')||'<p class="planner-empty">Nenhum tipo de âncora cadastrado.</p>'):section.keys.map(groupRow).join('')}`).join('');
  }
  function renderSettings(){
    applyMenuLayout();
    $$('.settings-tab').forEach(button=>{const active=button.dataset.settingsView===getSelectedSettingsView();button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});
    const viewsView=getSelectedSettingsView()==='views',categoriesView=getSelectedSettingsView()==='categories',menuView=getSelectedSettingsView()==='menu';
    $('#settings-views-panel').classList.toggle('hidden',!viewsView);
    $('#settings-categories-panel').classList.toggle('hidden',!categoriesView);
    $('#settings-menu-panel').classList.toggle('hidden',!menuView);
    $('#settings-subtitle').textContent=menuView?'Personalize ícones, ordem e visibilidade das seções do menu.':categoriesView?'Organize as áreas e tipos usados em ações, âncoras e lazer.':'Escolha quais elementos aparecem em cada visualização.';
    if(viewsView)renderViewSettings();
    if(categoriesView){renderActionAreas();renderAnchorTypeSettings();renderLeisureTypeSettings();}
    if(menuView)renderMenuIconSettings();
    applyMenuIcons();
  }
  function persistDailyViewGroups(){
    const now=stamp();let changed=false;
    for(const [key,,defaultView,weeklySupported,timelineSupported,monthlySupported] of DAILY_VIEW_GROUPS){
      const previous=getState().dailyViews[key]||{};
      const primary=Boolean($(`[data-view-group-day="${key}"][value="primary"]`)?.checked),secondary=Boolean($(`[data-view-group-day="${key}"][value="secondary"]`)?.checked);
      const weeklyDays=weeklySupported?Boolean($(`[data-view-group-weekly-days="${key}"]`)?.checked):false,weeklyGroups=weeklySupported?Boolean($(`[data-view-group-weekly-groups="${key}"]`)?.checked):false;
      const monthlyWeeks=monthlySupported?Boolean($(`[data-view-group-monthly-weeks="${key}"]`)?.checked):false,monthlyGroups=monthlySupported?Boolean($(`[data-view-group-monthly="${key}"]`)?.checked):false;
      const weeklyTimeline=timelineSupported?Boolean($(`[data-view-group-weekly-timeline="${key}"]`)?.checked):false;
      const next={view:primary?'primary':secondary?'secondary':(previous.view==='primary'?'primary':'secondary'),weekly:weeklyDays&&weeklyGroups,weeklyDays,weeklyGroups,timeline:timelineSupported?Boolean($(`[data-view-group-timeline="${key}"]`)?.checked):false,weeklyTimeline,monthly:monthlyGroups,monthlyWeeks};
      const updated=previous.view!==next.view||previous.weeklyDays!==next.weeklyDays||previous.weeklyGroups!==next.weeklyGroups||previous.weekly!==next.weekly||previous.timeline!==next.timeline||previous.weeklyTimeline!==next.weeklyTimeline||previous.monthly!==next.monthly||previous.monthlyWeeks!==next.monthlyWeeks;
      getState().dailyViews[key]={...next,updatedAt:updated?now:(previous.updatedAt||'')};
      if(updated)changed=true;
    }
    for(const area of orderedAreas()){
      const primary=Boolean($(`[data-view-anchor-day="${area.id}"][value="primary"]`)?.checked),secondary=Boolean($(`[data-view-anchor-day="${area.id}"][value="secondary"]`)?.checked);
      const next={dailyView:primary?'primary':secondary?'secondary':area.dailyView,weeklyView:Boolean($(`[data-view-anchor-weekly="${area.id}"]`)?.checked),timelineView:Boolean($(`[data-view-anchor-timeline="${area.id}"]`)?.checked),weeklyTimelineView:Boolean($(`[data-view-anchor-weekly-timeline="${area.id}"]`)?.checked),monthlyView:Boolean($(`[data-view-anchor-monthly="${area.id}"]`)?.checked)};
      const updated=area.dailyView!==next.dailyView||area.weeklyView!==next.weeklyView||area.timelineView!==next.timelineView||area.weeklyTimelineView!==next.weeklyTimelineView||area.monthlyView!==next.monthlyView;
      area.dailyView=next.dailyView;area.weeklyView=next.weeklyView;area.timelineView=next.timelineView;area.weeklyTimelineView=next.weeklyTimelineView;area.monthlyView=next.monthlyView;
      if(updated){area.updatedAt=now;changed=true;}
    }
    if(changed)getState().dailyViewsUpdatedAt=now;
    saveLocal();
    renderPlanner();renderTimeline();renderWeekly();renderMonthly();renderAnchors();renderTaskWeekly();renderActions();renderSettings();
    toast('Configurações salvas.');
  }
  function saveDailyViewGroups(event){event.preventDefault();persistDailyViewGroups();}
  function openAreaDialog(id=null){
    const area=getState().areas.find(item=>item.id===id&&!item.deleted);
    $('#area-form').reset();$('#area-id').value=area?.id||'';
    $('#area-dialog-title').textContent=area?'Editar tipo de âncora':'Novo tipo de âncora';
    $('#area-name').value=area?.name||'';$('#area-color').value=area?.color||'#e8e5dd';
    $('#delete-area').classList.toggle('hidden',!area);refreshColorPalettes();$('#area-dialog').showModal();
  }
  function saveArea(event){
    event.preventDefault();const id=$('#area-id').value||uid(),name=$('#area-name').value.trim();
    if(!name){toast('Dê um nome ao tipo de âncora.');return;}
    const existing=getState().areas.find(area=>area.id===id);
    const next={id,name,color:$('#area-color').value,dailyView:existing?.dailyView||'primary',weeklyView:existing?.weeklyView??true,timelineView:existing?.timelineView??true,weeklyTimelineView:existing?.weeklyTimelineView??existing?.timelineView??true,monthlyView:existing?.monthlyView??true,order:existing?.order??getState().areas.length,updatedAt:stamp(),deleted:false};
    if(existing)getState().areas=getState().areas.map(area=>area.id===id?next:area);else getState().areas.push(next);
    saveLocal();$('#area-dialog').close();render();toast('Tipo de âncora salvo.');
  }
  function deleteArea(){
    const area=getState().areas.find(item=>item.id===$('#area-id').value);if(!area)return;
    if(getState().anchors.some(anchor=>!anchor.deleted&&anchor.areaId===area.id)){toast('Mova ou exclua as âncoras deste tipo antes de excluí-lo.');return;}
    if(!confirm(`Excluir o tipo de âncora “${area.name}”?`))return;
    area.deleted=true;area.updatedAt=stamp();saveLocal();$('#area-dialog').close();render();toast('Tipo de âncora excluído.');
  }
  function moveArea(id,direction){
    const areas=orderedAreas(),index=areas.findIndex(area=>area.id===id),other=index+(direction==='up'?-1:1);
    if(index<0||other<0||other>=areas.length)return;
    [areas[index],areas[other]]=[areas[other],areas[index]];
    const now=stamp();areas.forEach((area,order)=>{if(area.order!==order){area.order=order;area.updatedAt=now;}});
    saveLocal();renderAnchors();renderPlanner();renderWeekly();
  }

    return {
      sidebarMenuLinks,
      sidebarLinkFor,
      sidebarSectionLabel,
      sidebarDefaultIcon,
      menuIconFor,
      applyMenuIcons,
      applyMenuLayout,
      menuRowFor,
      menuRowInput,
      updateMenuIconPreview,
      refreshMenuResetState,
      refreshMenuOrderButtons,
      moveMenuRow,
      renderMenuIconSettings,
      resetMenuIcon,
      resetMenuIcons,
      saveMenuSettings,
      renderAnchorTypeSettings,
      viewMatrixToggle,
      viewMatrixEmpty,
      renderViewSettings,
      renderSettings,
      persistDailyViewGroups,
      saveDailyViewGroups,
      openAreaDialog,
      saveArea,
      deleteArea,
      moveArea,
    };
  }

  return { createSettings };
});
