/*
 * Registro de esmaltes: legado, calendário, diálogo e persistência.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraEsmaltes = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createEsmaltes(deps) {
    const {
      getState, getSelectedEsmaltesMonth, setSelectedEsmaltesMonth, getLegacyData,
      $, isoToday, stamp, uid, fmtDate, escapeHTML, confirm, toast, saveLocal,
    } = deps;

  function esmaltesRecords(){
    const records=[];
    const legacy=Array.isArray(getLegacyData())?getLegacyData():[];
    for(const day of legacy){
      const date=String(day.date||'');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date))continue;
      (Array.isArray(day.entries)?day.entries:[]).forEach((entry,index)=>records.push({...entry,id:`esmalte-legado-${date}-${index}`,legacy:true,startDate:date,endDate:date}));
    }
    for(const entry of (getState().esmalteEntries||[])){
      if(entry.deleted)continue;
      const hasStart=!!entry.startDate;
      const start=entry.startDate||entry.date||'';
      if(!/^\d{4}-\d{2}-\d{2}$/.test(start))continue;
      const end=entry.endDate||(hasStart?'':start);
      records.push({...entry,legacy:false,startDate:start,endDate:end&&end>=start?end:''});
    }
    return records.sort((a,b)=>a.startDate.localeCompare(b.startDate));
  }
  function esmalteEnd(record){return record.endDate||isoToday();}
  function esmalteActiveOn(record,date){return record.startDate<=date&&date<=esmalteEnd(record);}
  function esmaltesLatestMonth(){const dates=esmaltesRecords().map(record=>esmalteEnd(record)).filter(date=>/^\d{4}-\d{2}-\d{2}$/.test(date)).sort();return dates.length?dates[dates.length-1].slice(0,7):isoToday().slice(0,7);}
  function esmalteTextColor(color){const hex=String(color||'').replace('#','');if(!/^[0-9a-f]{6}$/i.test(hex))return '#1f2a2a';const r=parseInt(hex.slice(0,2),16),g=parseInt(hex.slice(2,4),16),b=parseInt(hex.slice(4,6),16);return (r*299+g*587+b*114)/1000>150?'#1f2a2a':'#ffffff';}
  function esmalteChip(entry){
    const color=`#${String(entry.color||'D9D9D9').replace('#','')}`,style=`--esmalte-color:${escapeHTML(color)};--esmalte-text:${esmalteTextColor(color)}`;
    const start=entry.startDate||entry.date,end=entry.endDate||'';
    const period=!end?`desde ${fmtDate(start,{day:'2-digit',month:'short'})} (em uso)`:start===end?fmtDate(start,{day:'2-digit',month:'short'}):`${fmtDate(start,{day:'2-digit',month:'short'})} a ${fmtDate(end,{day:'2-digit',month:'short'})}`;
    const title=`${entry.part} · ${entry.name} · ${period}${entry.legacy?' (legado)':' — clique para editar'}`;
    const inner=`<span class="esmalte-chip-name">${escapeHTML(entry.name)}</span>`;
    return entry.legacy
      ?`<span class="esmalte-chip" style="${style}" title="${escapeHTML(title)}">${inner}</span>`
      :`<button type="button" class="esmalte-chip is-editable" style="${style}" title="${escapeHTML(title)}" data-edit-esmalte="${escapeHTML(entry.id)}">${inner}</button>`;
  }
  function renderEsmaltes(){
    if(!getSelectedEsmaltesMonth())setSelectedEsmaltesMonth(esmaltesLatestMonth());
    const records=esmaltesRecords(),[year,month]=getSelectedEsmaltesMonth().split('-').map(Number),first=new Date(year,month-1,1),start=new Date(year,month-1,1-(first.getDay()+6)%7),last=new Date(year,month,0),weeks=Math.ceil(((first.getDay()+6)%7+last.getDate())/7),dateKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    const monthStart=`${getSelectedEsmaltesMonth()}-01`,monthEnd=`${getSelectedEsmaltesMonth()}-${String(last.getDate()).padStart(2,'0')}`,monthRecords=records.filter(record=>record.startDate<=monthEnd&&esmalteEnd(record)>=monthStart),monthDayKeys=new Set();
    const heads=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'].map(label=>`<div class="action-calendar-heading">${label}</div>`).join('');
    const cells=[];
    for(let week=0;week<weeks;week++){
      for(let dayIndex=0;dayIndex<7;dayIndex++){
        const date=new Date(start);date.setDate(start.getDate()+week*7+dayIndex);
        const key=dateKey(date),inside=date.getMonth()===month-1,entries=inside?monthRecords.filter(record=>esmalteActiveOn(record,key)):[];
        if(entries.length)monthDayKeys.add(key);
        const groups=['Mãos','Pés'].map(part=>{const partEntries=entries.filter(entry=>entry.part===part);if(!partEntries.length)return'';return `<div class="esmalte-day-group"><span class="esmalte-part">${escapeHTML(part)}</span><div class="esmalte-chips">${partEntries.map(esmalteChip).join('')}</div></div>`;}).join('');
        cells.push(`<div class="action-calendar-day esmaltes-calendar-day${inside?'':' is-outside'}${key===isoToday()?' is-today':''}"><div class="action-calendar-day-head"><span>${date.getDate()}</span>${entries.length?`<small>${entries.length}</small>`:''}</div><div class="action-calendar-items esmaltes-calendar-items">${groups}</div></div>`);
      }
    }
    const navigator=`<div class="date-navigator occurrence-calendar-navigator esmaltes-calendar-navigator"><button type="button" class="round-button" data-esmalte-month-shift="-1" aria-label="Mês anterior">‹</button><input type="month" value="${escapeHTML(getSelectedEsmaltesMonth())}" data-esmalte-month aria-label="Escolher mês do registro de esmaltes"><button type="button" class="round-button" data-esmalte-month-shift="1" aria-label="Próximo mês">›</button><button type="button" class="today-button${getSelectedEsmaltesMonth()===isoToday().slice(0,7)?' hidden':''}" data-esmalte-month-today>Atual</button><button type="button" class="text-button" data-esmalte-month-latest>Último registro</button></div>`;
    const addButton=`<button type="button" class="primary-button esmaltes-add-button" data-add-esmalte>＋ Novo esmalte</button>`;
    $('#esmaltes-content').innerHTML=`<div class="occurrence-calendar-heading esmaltes-calendar-heading"><div><h3 class="action-period-title">${escapeHTML(fmtDate(`${getSelectedEsmaltesMonth()}-01`,{month:'long',year:'numeric'}))}</h3><span>${monthDayKeys.size} ${monthDayKeys.size===1?'dia com registro':'dias com registro'} · ${monthRecords.length} ${monthRecords.length===1?'esmalte':'esmaltes'}</span></div><div class="esmaltes-calendar-actions">${navigator}${addButton}</div></div>${monthRecords.length?'':'<p class="esmaltes-empty">Nenhum registro de esmalte neste mês.</p>'}<div class="action-calendar-scroll"><div class="action-calendar esmaltes-calendar">${heads}${cells.join('')}</div></div>`;
  }
  function openEsmalteDialog(id=''){
    const form=$('#esmalte-form'),item=id?getState().esmalteEntries.find(entry=>entry.id===id&&!entry.deleted):null;
    form.reset();
    $('#esmalte-id').value=item?.id||'';
    $('#esmalte-start').value=item?.startDate||isoToday();
    $('#esmalte-end').value=item?.endDate||'';
    $('#esmalte-part').value=item?.part||'Mãos';
    $('#esmalte-name').value=item?.name||'';
    $('#esmalte-color').value=`#${item?.color||'A21E34'}`;
    $('#esmalte-dialog-title').textContent=item?'Editar esmalte':'Novo esmalte';
    $('#delete-esmalte').classList.toggle('hidden',!item);
    $('#esmalte-dialog').showModal();
  }
  function saveEsmalte(event){
    event.preventDefault();
    const id=$('#esmalte-id').value,start=$('#esmalte-start').value,end=$('#esmalte-end').value,name=$('#esmalte-name').value.trim().slice(0,80),part=$('#esmalte-part').value==='Pés'?'Pés':'Mãos',color=String($('#esmalte-color').value||'').replace('#','').toUpperCase();
    if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||start>isoToday()){toast('Informe uma data de início válida, até hoje.');return;}
    if(end&&(!/^\d{4}-\d{2}-\d{2}$/.test(end)||end>isoToday())){toast('Informe uma data de fim válida, até hoje.');return;}
    if(end&&end<start){toast('A data de fim não pode ser anterior à de início.');return;}
    if(!name){toast('Informe o nome do esmalte.');return;}
    if(!/^[0-9A-F]{6}$/.test(color)){toast('Escolha uma cor válida.');return;}
    const target=id?getState().esmalteEntries.find(entry=>entry.id===id&&!entry.deleted):null;
    if(target){
      target.startDate=start;target.endDate=end;target.date=start;target.part=part;target.name=name;target.color=color;target.updatedAt=stamp();target.deleted=false;
    }else{
      getState().esmalteEntries.push({id:uid(),startDate:start,endDate:end,date:start,part,name,color,createdAt:stamp(),updatedAt:stamp(),deleted:false});
    }
    const activeToday=start<=isoToday()&&(!end||end>=isoToday());
    setSelectedEsmaltesMonth((activeToday?isoToday():start).slice(0,7));
    saveLocal();
    $('#esmalte-dialog').close();
    renderEsmaltes();
    toast(id?'Esmalte atualizado.':'Esmalte registrado.');
  }
  function deleteEsmalte(id){
    const item=getState().esmalteEntries.find(entry=>entry.id===id&&!entry.deleted);
    if(!item)return;
    const start=item.startDate||item.date,end=item.endDate||'';
    const period=end?`${fmtDate(start,{day:'2-digit',month:'short'})} a ${fmtDate(end,{day:'2-digit',month:'short'})}`:`desde ${fmtDate(start,{day:'2-digit',month:'short'})}`;
    if(!confirm(`Excluir o esmalte "${item.name}" (${period})?`))return;
    item.deleted=true;item.updatedAt=stamp();saveLocal();
    if($('#esmalte-dialog').open)$('#esmalte-dialog').close();
    renderEsmaltes();
    toast('Esmalte excluído.');
  }

    return {
      esmaltesRecords,
      esmalteEnd,
      esmalteActiveOn,
      esmaltesLatestMonth,
      esmalteTextColor,
      esmalteChip,
      renderEsmaltes,
      openEsmalteDialog,
      saveEsmalte,
      deleteEsmalte,
    };
  }

  return { createEsmaltes };
});
