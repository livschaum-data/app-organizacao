/*
 * Registro de medidas: cálculos, gráficos, histórico, diálogo e importação.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraMedidas = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createMedidas(deps) {
    const {
      getState, getSelectedMedidasPeriod, setSelectedMedidasPeriod, getSelectedMedidasMode,
      setSelectedMedidasMode, getSelectedMedidaKey, setSelectedMedidaKey,
      getSelectedMedidasView, setSelectedMedidasView, getMedidasSearch, setMedidasSearch,
      getMedidasAutoPullAt, setMedidasAutoPullAt, getSession, getSaving, getSyncKind,
      getLocationSearch, getActiveElement, $, $$, isoToday, isoDateKey, safeDate, stamp, uid,
      fmtDate, escapeHTML, weekDates, MEDIDA_FIELDS, MEDIDA_FIELD_BY_KEY,
      MEDIDA_CIRCUMFERENCE_FIELDS, MEDIDA_BMI_FMT, MEDIDA_HEIGHT_CM, normalizeMeasurement,
      csvCell, toast, confirm, saveLocal, writeMeasurementsBackup, pullSync, weekRegistryLabel,
    } = deps;

    const medidaFormatters = new Map();

  function medidasAtivas(){
    return (getState().measurements||[]).filter(item=>item&&!item.deleted&&item.date).slice().sort((a,b)=>a.date.localeCompare(b.date));
  }
  function medidaPeso(item){
    const weight=Number(item?.weightKg);
    return Number.isFinite(weight)&&weight>0?weight:null;
  }
  function medidaTemCorpo(item){
    return MEDIDA_CIRCUMFERENCE_FIELDS.some(field=>Number.isFinite(Number(item?.measures?.[field.key])));
  }
  function medidasComPeso(){return medidasAtivas().filter(item=>medidaPeso(item)!==null);}
  function medidasComCorpo(){return medidasAtivas().filter(medidaTemCorpo);}
  function medidaBmi(item){
    const weight=medidaPeso(item);
    return weight?weight/Math.pow(MEDIDA_HEIGHT_CM/100,2):null;
  }
  function fmtMedida(value,digits=1){
    const number=Number(value);
    if(!Number.isFinite(number))return '—';
    const key=Math.max(0,Math.min(3,Number(digits)||0));
    if(!medidaFormatters.has(key))medidaFormatters.set(key,new Intl.NumberFormat('pt-BR',{maximumFractionDigits:key}));
    return medidaFormatters.get(key).format(number);
  }
  function medidaDiferenca(de,para,digits,unit){
    const delta=Number(para)-Number(de);
    if(!Number.isFinite(delta))return '—';
    return `${delta>0?'+':''}${fmtMedida(delta,digits)} ${unit}`;
  }
  function medidaDataLabel(item,short=false){
    const monthRef=!medidaPeso(item)&&String(item?.date||'').endsWith('-01')&&String(item?.source||'').startsWith('legacy');
    if(monthRef)return fmtDate(item.date,{month:'short',year:'numeric'});
    return short?fmtDate(item.date,{day:'2-digit',month:'short'}):fmtDate(item.date,{day:'2-digit',month:'short',year:'numeric'});
  }
  function medidasPeriodoInicio(period){
    if(period!=='5y'&&period!=='1y')return '';
    const list=medidasAtivas(),anchor=list.length?list[list.length-1].date:isoToday(),date=safeDate(anchor);
    date.setFullYear(date.getFullYear()-Number(period[0]));
    return isoDateKey(date);
  }
  function medidasPesoPontos(){
    const start=medidasPeriodoInicio(getSelectedMedidasPeriod());
    const list=medidasComPeso().filter(item=>!start||item.date>=start);
    if(getSelectedMedidasMode()==='monthly'){
      const groups=new Map();
      for(const item of list){
        const month=item.date.slice(0,7);
        if(!groups.has(month))groups.set(month,[]);
        groups.get(month).push(item);
      }
      return [...groups].map(([month,items])=>{
        const values=items.map(medidaPeso);
        return {date:`${month}-15`,value:values.reduce((sum,value)=>sum+value,0)/values.length,count:items.length,month};
      });
    }
    return list.map(item=>({date:item.date,value:medidaPeso(item),item}));
  }
  function medidasCorpoPontos(){
    const start=medidasPeriodoInicio(getSelectedMedidasPeriod());
    return medidasAtivas()
      .filter(item=>!start||item.date>=start)
      .map(item=>({date:item.date,value:Number(item.measures?.[getSelectedMedidaKey()]),item}))
      .filter(point=>Number.isFinite(point.value)&&point.value>0);
  }
  function medidasChartMarkup(points,options={}){
    if(!points.length)return '<p class="medidas-empty">Sem dados neste período.</p>';
    const unit=options.unit||'kg',digits=options.digits??1,label=options.label||'Peso';
    const W=640,H=230,L=48,R=18,T=18,B=38;
    const times=points.map(point=>safeDate(point.date).getTime()),values=points.map(point=>Number(point.value));
    let minX=Math.min(...times),maxX=Math.max(...times);
    if(minX===maxX){minX-=86400000;maxX+=86400000;}
    const minValue=Math.min(...values),maxValue=Math.max(...values),pad=Math.max((maxValue-minValue)*.12,unit==='kg'?1:2);
    let minY=minValue-pad,maxY=maxValue+pad;
    if(minY===maxY){minY-=1;maxY+=1;}
    const x=value=>L+(value-minX)/(maxX-minX)*(W-L-R);
    const y=value=>T+(maxY-value)/(maxY-minY)*(H-T-B);
    const yMarkup=[0,1,2,3].map(index=>{
      const value=maxY-(maxY-minY)*index/3,yy=y(value);
      return `<line class="medidas-chart-grid" x1="${L}" y1="${yy.toFixed(1)}" x2="${W-R}" y2="${yy.toFixed(1)}"></line><text class="medidas-chart-axis" x="${L-8}" y="${(yy+3).toFixed(1)}" text-anchor="end">${fmtMedida(value,0)}</text>`;
    }).join('');
    const first=new Date(minX),last=new Date(maxX);
    let ticksX=[];
    if(last.getFullYear()-first.getFullYear()>=2){
      for(let year=first.getFullYear();year<=last.getFullYear();year++){
        const time=new Date(year,0,1,12).getTime();
        if(time>=minX&&time<=maxX)ticksX.push({x:x(time),label:String(year)});
      }
      if(ticksX.length>6){const step=Math.ceil(ticksX.length/5);ticksX=ticksX.filter((tick,index)=>index%step===0||index===ticksX.length-1);}
    }else{
      for(let index=0;index<3;index++){
        const time=minX+(maxX-minX)*index/2,date=new Date(time);
        ticksX.push({x:x(time),label:`${String(date.getMonth()+1).padStart(2,'0')}/${String(date.getFullYear()).slice(2)}`});
      }
    }
    const xMarkup=ticksX.map(tick=>`<line class="medidas-chart-tick" x1="${tick.x.toFixed(1)}" y1="${H-B}" x2="${tick.x.toFixed(1)}" y2="${H-B+4}"></line><text class="medidas-chart-axis" x="${tick.x.toFixed(1)}" y="${H-B+18}" text-anchor="middle">${escapeHTML(tick.label)}</text>`).join('');
    const path=points.map((point,index)=>{
      const gap=index>0&&times[index]-times[index-1]>1000*60*60*24*(options.gapDays||120);
      return `${index===0||gap?'M':'L'}${x(times[index]).toFixed(1)} ${y(values[index]).toFixed(1)}`;
    }).join(' ');
    const focusable=points.length<=160,radius=points.length>300?2:2.6;
    const circles=points.map((point,index)=>{
      const labelDate=point.item?medidaDataLabel(point.item):point.month?fmtDate(`${point.month}-01`,{month:'long',year:'numeric'}):fmtDate(point.date);
      const parts=[labelDate,`${label}: ${fmtMedida(point.value,digits)} ${unit}`];
      if(point.count)parts.push(`${point.count} ${point.count===1?'registro':'registros'} no mês`);
      if(options.deltas){
        const previous=points[index-1],latest=options.deltas.latest,previousLabel=options.deltas.previousLabel||'registro anterior';
        if(previous)parts.push(`vs. ${previousLabel}: ${medidaDiferenca(previous.value,point.value,digits,unit)}`);
        const latestValue=latest?medidaPeso(latest):null;
        if(latestValue!==null&&!(point.item&&point.item.id===latest.id))parts.push(`vs. registro mais recente (${medidaDataLabel(latest,true)}): ${medidaDiferenca(latestValue,point.value,digits,unit)}`);
      }
      if(point.item){
        const bmi=medidaBmi(point.item);
        if(bmi)parts.push(`IMC: ${fmtMedida(bmi,1)}`);
        if(point.item.note)parts.push(point.item.note);
      }
      const lastPoint=index===points.length-1;
      return `<circle class="medidas-chart-point${lastPoint?' is-last':''}" cx="${x(times[index]).toFixed(1)}" cy="${y(values[index]).toFixed(1)}" r="${lastPoint?3.8:radius}" data-medida-tip="${escapeHTML(parts.join('\n'))}"${focusable?' tabindex="0"':''} aria-label="${escapeHTML(`${parts[0]} · ${parts[1]}`)}"></circle>`;
    }).join('');
    return `<div class="medidas-chart-canvas"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHTML(options.ariaLabel||`${label}: de ${fmtDate(points[0].date)} a ${fmtDate(points[points.length-1].date)}`)}">${yMarkup}${xMarkup}<path class="medidas-chart-line" d="${path}"></path>${circles}</svg><div class="medidas-chart-tooltip" hidden></div><span class="medidas-chart-range">${escapeHTML(`${fmtMedida(minValue,digits)} ${unit} — ${fmtMedida(maxValue,digits)} ${unit}`)}</span></div>`;
  }
  function medidasVariacao12(){
    const list=medidasComPeso();
    if(list.length<2)return null;
    const last=list[list.length-1],target=safeDate(last.date);
    target.setFullYear(target.getFullYear()-1);
    const previous=list.filter(item=>safeDate(item.date)<=target);
    if(!previous.length)return null;
    const base=previous[previous.length-1];
    return {delta:medidaPeso(last)-medidaPeso(base),base,last};
  }
  function medidasHistoricoMarkup(records){
    if(!records.length)return '<p class="medidas-empty">Nenhuma medida registrada ainda. Importe o histórico da planilha ou use “Nova medida” para começar.</p>';
    const years=new Map();
    for(const item of records){const year=item.date.slice(0,4);if(!years.has(year))years.set(year,[]);years.get(year).push(item);}
    return [...years].sort((a,b)=>b[0].localeCompare(a[0])).map(([year,items],index)=>`<details class="medidas-year"${index===0?' open':''}><summary><span>${year}</span><strong>${items.length} ${items.length===1?'registro':'registros'}</strong></summary><div class="medidas-list">${items.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(item=>{
      const weight=medidaPeso(item),bodyFat=Number(item.measures?.bodyFatPct);
      const values=MEDIDA_CIRCUMFERENCE_FIELDS.map(field=>({field,value:Number(item.measures?.[field.key])})).filter(entry=>Number.isFinite(entry.value)).slice(0,4);
      const searchText=[item.date,item.note,weight?String(weight):'',...values.map(entry=>`${entry.field.label} ${entry.value}`)].join(' ').toLowerCase();
      return `<article class="medidas-item" data-medidas-text="${escapeHTML(searchText)}"><button type="button" class="medidas-item-main" data-edit-measurement="${escapeHTML(item.id)}" aria-label="Editar registro de ${escapeHTML(medidaDataLabel(item))}"><span class="medidas-item-date">${escapeHTML(medidaDataLabel(item))}</span><strong class="medidas-item-weight">${weight?`${fmtMedida(weight,1)} kg`:'Sem peso'}</strong><span class="medidas-item-values">${values.length?values.map(entry=>`${escapeHTML(entry.field.label)} <b>${fmtMedida(entry.value,1)}</b>`).join(' · '):''}${Number.isFinite(bodyFat)?`${values.length?' · ':''}Gordura <b>${fmtMedida(bodyFat,1)}%</b>`:''}</span>${item.note?`<span class="medidas-item-note">${escapeHTML(item.note)}</span>`:''}</button><button type="button" class="medidas-item-delete" data-delete-measurement="${escapeHTML(item.id)}" aria-label="Excluir registro de ${escapeHTML(medidaDataLabel(item))}">×</button></article>`;
    }).join('')}</div></details>`).join('');
  }
  function medidasCapitalize(text){return text.charAt(0).toLocaleUpperCase('pt-BR')+text.slice(1);}
  function medidasPesoBadge(peso,exact=false){
    if(!peso)return '';
    return `<span class="medidas-weight-badge">${fmtMedida(peso.value,1)} kg${exact?'':` · ${escapeHTML(fmtDate(peso.date,{day:'2-digit',month:'short'}))}`}</span>`;
  }
  function medidasNotasPainel(){
    const notes=medidasAtivas().filter(item=>String(item.note||'').trim());
    if(!notes.length)return '<p class="medidas-empty">Nenhuma nota registrada junto das medidas. Use o campo “Observação” ao cadastrar ou editar uma medida.</p>';
    const years=new Map();
    const ensureYear=year=>{if(!years.has(year))years.set(year,{year,count:0,months:new Map()});return years.get(year);};
    const ensureMonth=(year,monthKey)=>{const item=ensureYear(year);if(!item.months.has(monthKey))item.months.set(monthKey,{key:monthKey,count:0,weeks:new Map()});return item.months.get(monthKey);};
    const ensureWeek=(year,monthKey,monday)=>{const month=ensureMonth(year,monthKey);if(!month.weeks.has(monday))month.weeks.set(monday,{key:monday,count:0,days:[]});return month.weeks.get(monday);};
    for(const item of notes){
      const dates=weekDates(item.date),monday=dates[0],thursday=dates[3],monthKey=thursday.slice(0,7),year=thursday.slice(0,4);
      const week=ensureWeek(year,monthKey,monday);week.days.push(item);week.count++;
      ensureMonth(year,monthKey).count++;
      ensureYear(year).count++;
    }
    const plural=count=>`${count} ${count===1?'nota':'notas'}`;
    return [...years.values()].sort((a,b)=>b.year.localeCompare(a.year)).map((year,index)=>`<details class="medidas-notes-year" data-note-year="${escapeHTML(year.year)}"${index===0?' open':''}><summary><span class="medidas-notes-year-label">${escapeHTML(year.year)}</span><span class="medidas-note-count">${plural(year.count)}</span></summary>${[...year.months.values()].sort((a,b)=>a.key.localeCompare(b.key)).map(month=>{
      const monthLabel=fmtDate(`${month.key}-01`,{month:'long'}),title=medidasCapitalize(monthLabel);
      return `<details class="medidas-notes-month" data-note-month="${escapeHTML(month.key)}" open><summary><span>${escapeHTML(title)}</span><span class="medidas-note-count">${plural(month.count)}</span></summary>${[...month.weeks.values()].sort((a,b)=>a.key.localeCompare(b.key)).map(week=>`<section class="medidas-notes-week"><header><strong>${escapeHTML(weekRegistryLabel(week.key))}</strong><span class="medidas-note-count">${plural(week.count)}</span></header><div class="medidas-notes-days">${week.days.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(item=>{
        const weight=medidaPeso(item);
        return `<article class="medidas-note-day"><div class="medidas-note-day-head"><strong>${escapeHTML(medidasCapitalize(fmtDate(item.date,{weekday:'short',day:'2-digit',month:'short'})))}</strong>${medidasPesoBadge(weight?{value:weight,date:item.date}:null,true)}</div><p class="medidas-note-text">${escapeHTML(item.note)}</p></article>`;
      }).join('')}</div></section>`).join('')}</details>`;
    }).join('')}</details>`).join('');
  }
  function medidasImportMarkup(){
    const forced=new URLSearchParams(getLocationSearch()).get('importar-medidas')==='1';
    if(!forced&&medidasAtivas().length)return '';
    const importedAt=getState().measurementsImportedAt,account=getSession()?.user?.email?`Conta conectada: ${escapeHTML(getSession().user.email)}.`:'Nenhuma conta conectada neste aparelho.';
    return `<details class="medidas-import" open><summary>Importar histórico da planilha (uma vez)</summary><p>O histórico fica em um arquivo privado <code>tools/legado-medidas.json</code>, que não é publicado com o site. Você pode importar automaticamente quando estiver rodando o projeto localmente ou selecionar o arquivo manualmente.</p>${importedAt?`<p class="medidas-import-status">Legado importado em ${escapeHTML(fmtDate(importedAt.slice(0,10)))}.</p>`:''}<p class="medidas-import-hint">Já importou em outro aparelho? ${account} As medidas sincronizam automaticamente quando a mesma conta está conectada.</p><div class="medidas-import-actions"><button type="button" class="primary-button" data-medida-import-auto>Importar automaticamente</button><label class="secondary-button medidas-import-file-label">Selecionar arquivo<input type="file" id="medidas-import-file" accept="application/json,.json"></label></div><p class="medidas-import-hint">A importação exige o registro de medidas vazio.</p><p id="medidas-import-status" class="medidas-import-status"></p></details>`;
  }
  function renderMedidas(){
    const root=$('#medidas-content');
    if(!root)return;
    if(!['graficos','peso-notas','historico'].includes(getSelectedMedidasView()))setSelectedMedidasView('graficos');
    const active=getActiveElement(),activeSearch=active?.id==='medidas-search',activeSelection=active&&typeof active.selectionStart==='number'?{start:active.selectionStart,end:active.selectionEnd}:null;
    const notesRoot=$('#medidas-notes'),hadNotes=Boolean(notesRoot),openNoteYears=hadNotes?new Set($$('#medidas-notes .medidas-notes-year[open]').map(element=>element.dataset.noteYear)):new Set(),openNoteMonths=hadNotes?new Set($$('#medidas-notes .medidas-notes-month[open]').map(element=>element.dataset.noteMonth)):new Set(),previousYears=hadNotes?new Set($$('#medidas-notes .medidas-notes-year').map(element=>element.dataset.noteYear)):new Set(),previousMonths=hadNotes?new Set($$('#medidas-notes .medidas-notes-month').map(element=>element.dataset.noteMonth)):new Set();
    const all=medidasAtivas(),weights=medidasComPeso(),body=medidasComCorpo();
    if(!all.length&&!(getState().measurements||[]).length&&getSession()?.user&&!getSaving()&&getSyncKind()!=='syncing'&&Date.now()-getMedidasAutoPullAt()>30000){
      setMedidasAutoPullAt(Date.now());
      pullSync().finally(()=>{if($('#summary-medidas')&&!$('#summary-medidas').classList.contains('hidden'))renderMedidas();});
    }
    const lastWeight=weights[weights.length-1]||null,lastBody=body[body.length-1]||null,variation=medidasVariacao12(),bmi=lastWeight?medidaBmi(lastWeight):null;
    const lastBodyValues=lastBody?MEDIDA_CIRCUMFERENCE_FIELDS.filter(field=>Number.isFinite(Number(lastBody.measures?.[field.key]))).slice(0,2):[];
    const periodButtons=[['all','Tudo'],['5y','5 anos'],['1y','1 ano']].map(([value,label])=>`<button type="button" class="${getSelectedMedidasPeriod()===value?'is-active':''}" data-medida-period="${value}" aria-pressed="${getSelectedMedidasPeriod()===value}">${label}</button>`).join('');
    const modeButtons=[['daily','Peso'],['monthly','Média mensal']].map(([value,label])=>`<button type="button" class="${getSelectedMedidasMode()===value?'is-active':''}" data-medida-mode="${value}" aria-pressed="${getSelectedMedidasMode()===value}">${label}</button>`).join('');
    const viewTabs=[['graficos','Gráficos'],['peso-notas','Peso e notas'],['historico','Histórico']].map(([value,label])=>`<button type="button" class="tab medidas-tab${getSelectedMedidasView()===value?' active':''}" role="tab" aria-selected="${getSelectedMedidasView()===value}" data-medidas-view="${value}">${label}</button>`).join('');
    const medidaOptions=MEDIDA_CIRCUMFERENCE_FIELDS.map(field=>`<option value="${field.key}"${getSelectedMedidaKey()===field.key?' selected':''}>${escapeHTML(field.label)}</option>`).join('');
    const medidaLabel=MEDIDA_FIELD_BY_KEY.get(getSelectedMedidaKey())?.label||'Medida';
    const cards=`<div class="medidas-cards"><article class="medidas-card"><span>PESO ATUAL</span><strong>${lastWeight?`${fmtMedida(medidaPeso(lastWeight),1)} <small>kg</small>`:'—'}</strong><p>${lastWeight?escapeHTML(medidaDataLabel(lastWeight)):'Nenhum peso registrado'}</p></article><article class="medidas-card"><span>IMC</span><strong>${bmi?MEDIDA_BMI_FMT.format(bmi):'—'}</strong><p>altura ${fmtMedida(MEDIDA_HEIGHT_CM/100,2)} m</p></article><article class="medidas-card"><span>VARIAÇÃO 12 MESES</span><strong class="${variation&&variation.delta?variation.delta>0?'is-up':'is-down':''}">${variation?`${variation.delta>0?'+':''}${fmtMedida(variation.delta,1)} <small>kg</small>`:'—'}</strong><p>${variation?`desde ${escapeHTML(medidaDataLabel(variation.base))}`:'Sem comparação'}</p></article><article class="medidas-card"><span>ÚLTIMA PESAGEM</span><strong>${lastWeight?escapeHTML(medidaDataLabel(lastWeight)):'—'}</strong><p>${lastWeight?`${fmtMedida(medidaPeso(lastWeight),1)} kg`:'Nenhuma pesagem registrada'}</p></article><article class="medidas-card"><span>ÚLTIMA MEDIÇÃO</span><strong>${lastBody?escapeHTML(medidaDataLabel(lastBody)):'—'}</strong><p>${lastBody?lastBodyValues.map(field=>`${escapeHTML(field.label)} ${fmtMedida(lastBody.measures[field.key],1)}`).join(' · '):'Nenhuma medida corporal'}</p></article></div>`;
    const history=medidasHistoricoMarkup(all);
    root.innerHTML=`<div class="medidas-toolbar"><div><div class="eyebrow">MEDIDAS</div><h2>Seu histórico corporal</h2><p>Peso, circunferências e observações. Dados editáveis e sincronizados.</p></div><div class="medidas-toolbar-actions">${all.length?'<button type="button" class="secondary-button" data-medida-export>Exportar CSV</button>':'<button type="button" class="secondary-button" data-medida-import-auto>Importar histórico</button>'}<button type="button" class="primary-button" data-medida-open>＋ Nova medida</button></div></div>${cards}${medidasImportMarkup()}<div class="tabs medidas-view-tabs" role="tablist" aria-label="Seções de registro de medidas">${viewTabs}</div><div id="medidas-view-graficos" class="${getSelectedMedidasView()==='graficos'?'':'hidden'}"><section class="medidas-chart-block"><div class="medidas-block-head"><div><h3>Peso</h3><p>${getSelectedMedidasMode()==='monthly'?'Média de cada mês.':'Cada pesagem registrada.'} ${weights.length} ${weights.length===1?'registro':'registros'} no total.</p></div><div class="medidas-controls"><div class="medidas-segmented" role="group" aria-label="Período">${periodButtons}</div><div class="medidas-segmented" role="group" aria-label="Forma de exibição">${modeButtons}</div></div></div>${medidasChartMarkup(medidasPesoPontos(),{unit:'kg',digits:1,label:'Peso',ariaLabel:'Evolução do peso',gapDays:getSelectedMedidasMode()==='monthly'?62:120,deltas:{latest:lastWeight,previousLabel:getSelectedMedidasMode()==='monthly'?'média do mês anterior':'registro anterior'}})}</section><section class="medidas-chart-block"><div class="medidas-block-head"><div><h3>Medidas corporais</h3><p>Use o seletor para acompanhar uma circunferência por vez.</p></div><label class="medidas-select"><span>Medida</span><select id="medidas-medida-select" class="text-input">${medidaOptions}</select></label></div>${medidasChartMarkup(medidasCorpoPontos(),{unit:'cm',digits:1,label:medidaLabel,ariaLabel:`Evolução de ${medidaLabel}`,gapDays:200})}</section></div><div id="medidas-view-peso-notas" class="${getSelectedMedidasView()==='peso-notas'?'':'hidden'}"><section class="medidas-notes-block"><div class="medidas-block-head"><div><h3>Notas das medidas</h3><p>Observações registradas em cada medida, agrupadas por ano, mês, semana e dia. O peso aparece ao lado quando registrado.</p></div></div><div id="medidas-notes">${medidasNotasPainel()}</div></section></div><div id="medidas-view-historico" class="${getSelectedMedidasView()==='historico'?'':'hidden'}"><section class="medidas-history-block"><div class="medidas-block-head"><div><h3>Histórico</h3><p>Clique em um registro para editar.</p></div><label class="medidas-search">Buscar<input id="medidas-search" type="search" class="text-input" placeholder="Data, medida ou observação" value="${escapeHTML(getMedidasSearch())}"></label></div><div id="medidas-history">${history}</div><p id="medidas-search-empty" class="medidas-empty hidden">Nenhum registro encontrado.</p></section></div>`;
    filtrarMedidasHistorico();
    if(hadNotes){
      $$('#medidas-notes .medidas-notes-year').forEach(element=>{if(previousYears.has(element.dataset.noteYear))element.open=openNoteYears.has(element.dataset.noteYear);});
      $$('#medidas-notes .medidas-notes-month').forEach(element=>{if(previousMonths.has(element.dataset.noteMonth))element.open=openNoteMonths.has(element.dataset.noteMonth);});
    }
    if(activeSearch){
      const input=$('#medidas-search');
      if(input){input.focus();if(activeSelection)input.setSelectionRange(activeSelection.start,activeSelection.end);}
    }
  }
  function filtrarMedidasHistorico(){
    const term=getMedidasSearch().trim().toLowerCase();
    let visibleItems=0;
    $$('#medidas-history .medidas-year').forEach(year=>{
      let visible=0;
      $$('.medidas-item',year).forEach(item=>{
        const match=!term||(item.dataset.medidasText||'').includes(term);
        item.classList.toggle('hidden',!match);
        if(match)visible++;
      });
      year.classList.toggle('hidden',!visible);
      visibleItems+=visible;
    });
    const empty=$('#medidas-search-empty');
    if(empty)empty.classList.toggle('hidden',Boolean(visibleItems)||!term);
  }
  function parseMedidaNumber(value){
    const text=String(value??'').trim().replace(/\s/g,'').replace(',','.');
    if(!text)return null;
    const number=Number(text);
    return Number.isFinite(number)?number:null;
  }
  function openMeasurementDialog(id=''){
    const form=$('#measurement-form'),item=id?getState().measurements.find(entry=>entry.id===id&&!entry.deleted):null;
    form.reset();
    $('#measurement-id').value=item?.id||'';
    $('#measurement-date').value=item?.date||isoToday();
    $('#measurement-weight').value=item&&medidaPeso(item)!==null?medidaPeso(item):'';
    for(const field of MEDIDA_FIELDS){
      const input=$(`#measurement-${field.key}`);
      if(input)input.value=item&&Number.isFinite(Number(item.measures?.[field.key]))?item.measures[field.key]:'';
    }
    $('#measurement-note').value=item?.note||'';
    $('#measurement-dialog-title').textContent=item?'Editar medida':'Nova medida';
    $('#delete-measurement').classList.toggle('hidden',!item);
    const noWeight=Boolean(item)&&medidaPeso(item)===null;
    $('#measurement-weight-hint').classList.toggle('hidden',!noWeight);
    $('#measurement-weight-hint').textContent=noWeight?'Sem pesagem nesta data. Preencher aqui cria um peso real.':'';
    $('#measurement-dialog').showModal();
  }
  function saveMeasurement(event){
    event.preventDefault();
    const id=$('#measurement-id').value;
    const date=$('#measurement-date').value;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>isoToday()){toast('Informe uma data válida, até hoje.');return;}
    const weight=parseMedidaNumber($('#measurement-weight').value);
    if(weight!==null&&(weight<30||weight>300)){toast('O peso deve ficar entre 30 e 300 kg.');return;}
    const measures={};
    for(const field of MEDIDA_FIELDS){
      const input=$(`#measurement-${field.key}`),raw=input?input.value:'';
      const value=parseMedidaNumber(raw);
      if(String(raw).trim()&&value===null){toast(`Valor inválido em ${field.label}.`);return;}
      if(value!==null){
        if(value<field.min||value>field.max){toast(`${field.label} deve ficar entre ${field.min} e ${field.max}.`);return;}
        measures[field.key]=value;
      }
    }
    if(weight===null&&!Object.keys(measures).length){toast('Informe o peso ou pelo menos uma medida.');return;}
    const note=$('#measurement-note').value.trim().slice(0,2000);
    let target=id?getState().measurements.find(entry=>entry.id===id&&!entry.deleted):null;
    const sameDate=getState().measurements.find(entry=>entry.id!==id&&!entry.deleted&&entry.date===date);
    if(id&&sameDate){toast('Já existe um registro nessa data. Edite o registro existente.');return;}
    if(!id&&sameDate){
      if(!confirm(`Já existe um registro em ${fmtDate(date)}. Completar esse registro?`))return;
      if(weight!==null)sameDate.weightKg=weight;
      sameDate.measures={...(sameDate.measures||{}),...measures};
      if(note)sameDate.note=sameDate.note?`${sameDate.note} · ${note}`:note;
      sameDate.updatedAt=stamp();
      sameDate.deleted=false;
      target=sameDate;
    }else if(target){
      target.date=date;
      target.weightKg=weight;
      target.measures=measures;
      target.note=note;
      target.updatedAt=stamp();
      target.deleted=false;
    }else{
      target={id:uid(),date,weightKg:weight,measures,note,source:'manual',createdAt:stamp(),updatedAt:stamp(),deleted:false};
      getState().measurements.push(target);
    }
    saveLocal();
    writeMeasurementsBackup();
    $('#measurement-dialog').close();
    renderMedidas();
    toast(id?'Medida atualizada.':sameDate?'Registro completado.':'Medida salva.');
  }
  function deleteMeasurement(id){
    const item=getState().measurements.find(entry=>entry.id===id&&!entry.deleted);
    if(!item)return;
    if(!confirm(`Excluir o registro de ${fmtDate(item.date)}?`))return;
    item.deleted=true;item.updatedAt=stamp();saveLocal();writeMeasurementsBackup();
    if($('#measurement-dialog').open)$('#measurement-dialog').close();
    renderMedidas();
    toast('Medida excluída.');
  }
  function exportMeasurementsCSV(){
    const records=medidasAtivas();
    if(!records.length){toast('Ainda não há medidas para exportar.');return;}
    const rows=[['Data','Peso (kg)','IMC',...MEDIDA_FIELDS.map(field=>field.unit?`${field.label} (${field.unit})`:field.label),'Observação']];
    for(const item of records)rows.push([item.date,medidaPeso(item)??'',medidaBmi(item)??'',...MEDIDA_FIELDS.map(field=>Number.isFinite(Number(item.measures?.[field.key]))?item.measures[field.key]:''),item.note||'']);
    const csv='\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');
    link.href=url;link.download=`ancora-medidas-${isoToday()}.csv`;link.click();URL.revokeObjectURL(url);
    toast('Medidas exportadas em CSV.');
  }
  async function importarLegadoMedidas(source){
    let text='';
    if(typeof source==='string')text=source;
    else{
      const file=source instanceof File?source:$('#medidas-import-file')?.files?.[0];
      if(!file){toast('Escolha o arquivo JSON do legado.');return;}
      text=await file.text();
    }
    if(medidasAtivas().length){toast('A importação única exige o registro de medidas vazio.');return;}
    try{
      const payload=JSON.parse(text);
      if(payload?.schema!==1||!Array.isArray(payload.records))throw new Error('Arquivo inválido.');
      const records=payload.records.map((item,index)=>normalizeMeasurement(structuredClone(item),index)).filter(item=>item.date&&!item.deleted);
      if(!records.length)throw new Error('Nenhum registro encontrado.');
      getState().measurements=records;
      getState().measurementsImportedAt=stamp();
      saveLocal();
      writeMeasurementsBackup();
      renderMedidas();
      const refreshedStatus=$('#medidas-import-status');
      if(refreshedStatus)refreshedStatus.textContent=`${records.length} registros importados.`;
      toast(getSession()?.user?`Legado importado: ${records.length} registros.`:`Legado importado neste aparelho. Conecte a conta para sincronizar.`);
    }catch(error){
      console.error('Falha ao importar o legado de medidas:',error);
      toast(`Não foi possível importar: ${error.message}`);
    }
  }
  async function importarLegadoAutomatico(){
    try{
      const response=await fetch('tools/legado-medidas.json',{cache:'no-store'});
      if(!response.ok)throw new Error('Arquivo privado não encontrado');
      await importarLegadoMedidas(await response.text());
    }catch(error){
      console.warn('Importação automática do legado indisponível:',error);
      toast('Arquivo privado não encontrado. Selecione o JSON manualmente.');
      $('#medidas-import-file')?.click();
    }
  }
  function showMedidasTip(event){
    const point=event.target.closest?.('[data-medida-tip]');
    if(!point)return;
    const canvas=point.closest('.medidas-chart-canvas'),tip=canvas?.querySelector('.medidas-chart-tooltip');
    if(!tip)return;
    const canvasRect=canvas.getBoundingClientRect(),pointRect=point.getBoundingClientRect();
    tip.textContent=point.dataset.medidaTip||'';
    tip.hidden=false;
    tip.style.left=`${Math.min(Math.max(pointRect.left-canvasRect.left+12,8),Math.max(canvasRect.width-235,8))}px`;
    tip.style.top=`${Math.max(pointRect.top-canvasRect.top+12,8)}px`;
  }
  function hideMedidasTip(event){
    const point=event.target.closest?.('[data-medida-tip]');
    if(!point)return;
    const tip=point.closest('.medidas-chart-canvas')?.querySelector('.medidas-chart-tooltip');
    if(tip)tip.hidden=true;
  }

    return {
      medidasAtivas,
      medidaPeso,
      medidaTemCorpo,
      medidasComPeso,
      medidasComCorpo,
      medidaBmi,
      fmtMedida,
      medidaDataLabel,
      medidasPeriodoInicio,
      medidasPesoPontos,
      medidasCorpoPontos,
      medidasChartMarkup,
      medidasVariacao12,
      medidasHistoricoMarkup,
      medidasCapitalize,
      medidasPesoBadge,
      medidasNotasPainel,
      medidasImportMarkup,
      renderMedidas,
      filtrarMedidasHistorico,
      parseMedidaNumber,
      openMeasurementDialog,
      saveMeasurement,
      deleteMeasurement,
      exportMeasurementsCSV,
      importarLegadoMedidas,
      importarLegadoAutomatico,
      showMedidasTip,
      hideMedidasTip,
    };
  }

  return { createMedidas };
});
