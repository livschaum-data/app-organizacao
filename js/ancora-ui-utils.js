/*
 * Utilitários de interface: paletas, seleção múltipla e controles anuais.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraUIUtils = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createUIUtils(deps) {
    const { $, $$, document, COLOR_PALETTE, getCollapsedCategoryRows, getAnnualHiddenMonths, escapeHTML } = deps;

  function refreshColorPalettes(){
    $$('.color-input').forEach(input=>{
      const selected=input.value.toUpperCase();
      $$('.color-swatch',input.nextElementSibling).forEach(button=>{
        const active=button.dataset.color===selected;
        button.classList.toggle('is-selected',active);
        button.setAttribute('aria-pressed',String(active));
      });
    });
  }
  function setupColorPalettes(){
    $$('.color-input').forEach(input=>{
      const palette=document.createElement('div');palette.className='color-palette';
      palette.setAttribute('role','group');palette.setAttribute('aria-label',`Cores sugeridas para ${input.labels?.[0]?.textContent.trim()||'este item'}`);
      for(const color of COLOR_PALETTE){
        const button=document.createElement('button');button.type='button';button.className='color-swatch';
        button.dataset.color=color;button.style.backgroundColor=color;
        button.setAttribute('aria-label',`Usar cor ${color}`);button.title=color;
        button.addEventListener('click',()=>{input.value=color;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));});
        palette.append(button);
      }
      input.insertAdjacentElement('afterend',palette);
      input.addEventListener('input',refreshColorPalettes);
      input.addEventListener('change',refreshColorPalettes);
    });
    refreshColorPalettes();
  }
  function multiSelectValues(target){const root=typeof target==='string'?$(target):target;return root?[...root.querySelectorAll('input[type="checkbox"]:checked')].map(input=>input.value):[];}
  function updateMultiSelect(box){if(!box||!box.matches('[data-multi-select]'))return;const checked=[...box.querySelectorAll('input[type="checkbox"]:checked')],toggle=box.querySelector('.multi-select-toggle'),menu=box.querySelector('.multi-select-menu');toggle.textContent=checked.length===0?(box.dataset.placeholder||'Todos'):checked.length===1?checked[0].closest('.multi-select-option').querySelector('span').textContent:`${checked.length} selecionados`;box.classList.toggle('has-value',checked.length>0);toggle.setAttribute('aria-expanded',String(!menu.classList.contains('hidden')));}
  function clearMultiSelect(box){box.querySelectorAll('input[type="checkbox"]').forEach(input=>input.checked=false);updateMultiSelect(box);}
  function setMultiSelectValues(target,values){const box=typeof target==='string'?$(target):target;if(!box)return;const set=new Set(values);box.querySelectorAll('input[type="checkbox"]').forEach(input=>input.checked=set.has(input.value));updateMultiSelect(box);}
  function closeMultiSelects(except){$$('[data-multi-select]').forEach(box=>{if(box===except)return;const menu=box.querySelector('.multi-select-menu');if(menu)menu.classList.add('hidden');box.querySelector('.multi-select-toggle')?.setAttribute('aria-expanded','false');});}
  function annualViewForRoot(root){if(root.closest('#task-annual-grid'))return'tasks';if(root.closest('#actions-content'))return'actions';if(root.closest('#occurrences-content'))return'occurrences';if(root.closest('#anchor-annual-grid'))return'anchors';return'';}
  function applyAnnualMonthVisibility(root,view){
    const hidden=getAnnualHiddenMonths()[view];
    if(!hidden)return;
    root.querySelectorAll('[data-annual-month-key]').forEach(element=>element.classList.toggle('annual-month-is-hidden',hidden.has(element.dataset.annualMonthKey)));
  }
  function enhanceAnnualMonthControls(root=document){
    const tables=root.querySelectorAll('.task-annual-table');
    tables.forEach(table=>{const view=annualViewForRoot(table),headers=[...table.querySelectorAll('thead th')].slice(1);headers.forEach(header=>{const key=header.dataset.openTaskMonth||header.dataset.openOccurrenceMonth||header.dataset.openAnchorMonth;if(!key)return;header.dataset.annualMonthKey=key;header.querySelectorAll(':scope > .annual-month-toggle').length||header.insertAdjacentHTML('beforeend',`<button type="button" class="annual-month-toggle" data-toggle-annual-month="${key}" data-annual-month-view="${view}" aria-label="Ocultar mês">⌄</button>`);[...table.querySelectorAll('tbody tr')].forEach(row=>{const cell=row.children[headers.indexOf(header)+1];if(cell)cell.dataset.annualMonthKey=key;});});applyAnnualMonthVisibility(table,view);});
    root.querySelectorAll('.action-month-column[data-action-month]').forEach(column=>{const view='actions',key=column.dataset.actionMonth;column.dataset.annualMonthKey=key;column.classList.toggle('annual-month-is-hidden',getAnnualHiddenMonths()[view].has(key));const header=column.querySelector('header');if(header&&!header.querySelector('.annual-month-toggle'))header.insertAdjacentHTML('beforeend',`<button type="button" class="annual-month-toggle" data-toggle-annual-month="${key}" data-annual-month-view="${view}" aria-label="Ocultar mês">⌄</button>`);});
  }
  function enhanceCollapsibleCategoryRows(root=document){
    $$('.weekly-table tbody tr',root).forEach(row=>{
      const heading=row.querySelector(':scope > th');if(!heading||heading.querySelector('.category-row-toggle')||heading.querySelector('.annual-row-toggle'))return;
      const container=row.closest('[id]'),tables=container?[...container.querySelectorAll('.weekly-table')]:[row.closest('.weekly-table')],table=row.closest('.weekly-table'),tableIndex=Math.max(0,tables.indexOf(table)),label=heading.textContent.trim(),rowIndex=[...row.parentElement.children].indexOf(row),key=`${container?.id||'page'}|${tableIndex}|${label}|${rowIndex}`;
      row.dataset.categoryRowKey=key;const collapsed=getCollapsedCategoryRows().has(key);row.classList.toggle('is-category-collapsed',collapsed);
      heading.insertAdjacentHTML('beforeend',`<button type="button" class="category-row-toggle" aria-expanded="${!collapsed}" aria-label="${collapsed?'Mostrar':'Ocultar'} categoria ${escapeHTML(label)}"><span aria-hidden="true">${collapsed?'▸':'▾'}</span></button>`);
    });
  }

    return {
      refreshColorPalettes,
      setupColorPalettes,
      multiSelectValues,
      updateMultiSelect,
      clearMultiSelect,
      setMultiSelectValues,
      closeMultiSelects,
      annualViewForRoot,
      applyAnnualMonthVisibility,
      enhanceAnnualMonthControls,
      enhanceCollapsibleCategoryRows,
    };
  }

  return { createUIUtils };
});
