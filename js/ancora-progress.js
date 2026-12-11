/*
 * Primitivas puras de progresso do Âncora.
 * Não leem estado global nem DOM: recebem o item e devolvem valores/selos.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraProgress = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PROGRESS_ORIGIN_META = {
    manual: { label: 'Manual', short: 'manual', tone: 'manual', automatic: false, detail: 'Progresso informado manualmente.' },
    recorded: { label: 'Valor do mês', short: 'mês', tone: 'manual', automatic: false, detail: 'Valor registrado manualmente para este mês.' },
    snapshot: { label: 'Snapshot', short: 'snapshot', tone: 'closed', automatic: false, detail: 'Valor salvo quando o mês foi fechado.' },
    final: { label: 'Status final', short: 'final', tone: 'auto', automatic: true, detail: 'Status final: o progresso é replicado do mês de encerramento.' },
    standby: { label: 'Stand-by', short: 'herdado', tone: 'standby', automatic: true, detail: 'Stand-by: o progresso é herdado do mês anterior.' },
    habit: { label: 'Hábito', short: 'hábito', tone: 'auto', automatic: true, detail: 'Aderência do mês: marcações ÷ esperado até hoje (ou do mês fechado).' },
    'habit-consistency': { label: 'Consistência', short: '3m', tone: 'auto', automatic: true, detail: 'Média ponderada dos últimos 3 meses (pesos 3/2/1).' },
    forecast: { label: 'Previsão', short: 'previsão', tone: 'forecast', automatic: true, detail: 'Mês futuro: previsão baseada no progresso global atual. Não é salvo no histórico.' },
    'recurring-global': { label: 'Global', short: 'global', tone: 'auto', automatic: true, detail: 'Média ponderada das ocorrências medidas (pesos 3, 2 e 1 nas 12 mais recentes).' },
    'recurring-month': { label: 'Mês', short: 'mês', tone: 'auto', automatic: true, detail: 'Mês ponderado: ocorrências até o mês, com pesos 3/2/1; ocorrências posteriores não entram.' },
    average: { label: 'Média', short: 'média', tone: 'auto', automatic: true, detail: 'Média simples das atividades com medição.' },
    empty: { label: 'Sem medição', short: '—', tone: 'empty', automatic: false, detail: 'Não há valor registrado ou calculável para este mês.' },
  };

  const PROJECT_FINAL_STATUSES = new Set(['Concluída', 'Remodelada', 'Descartada']);

  function projectValue(value) {
    return value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Math.max(0, Math.min(100, Number(value)));
  }

  function progressAverage(values) {
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  }

  function progressLabel(value) {
    return value === null ? 'Sem medição' : `${Math.round(value)}%`;
  }

  function progressResult(value, origin, scope, options = {}) {
    const meta = PROGRESS_ORIGIN_META[origin] || PROGRESS_ORIGIN_META.empty;
    const normalized = value === null || value === undefined || value === '' ? null : projectValue(value);
    return {
      value: normalized,
      origin,
      scope: scope || options.scope || 'month',
      monthKey: options.monthKey || '',
      label: options.label || meta.label,
      detail: options.detail || meta.detail,
      automatic: meta.automatic,
      globalValue: options.globalValue ?? null,
    };
  }

  function projectStatusClass(status) {
    return String(status || 'Em andamento').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '-');
  }

  function statusIsFinal(status) {
    return PROJECT_FINAL_STATUSES.has(status);
  }

  function progressMonthKeyValue(value) {
    const raw = String(value || '');
    return /^\d{6}$/.test(raw) ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw.slice(0, 7);
  }

  function shiftProgressMonth(monthKey, delta) {
    const parts = String(monthKey || '').split('-').map(Number);
    if (parts.length !== 2 || !parts[0] || !parts[1]) return '';
    const date = new Date(parts[0], parts[1] - 1 + delta, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  function recurringWeightedValues(task, monthKey = '') {
    const limit = monthKey ? progressMonthKeyValue(monthKey) : '';
    return (task.occurrences || [])
      .filter(item => item.result !== 'skipped' && item.result !== 'scheduled' && item.date)
      .filter(item => !limit || String(item.date).slice(0, 7) <= limit)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .map((item, index) => ({ value: projectValue(item.progress), weight: index < 3 ? 3 : index < 6 ? 2 : index < 12 ? 1 : 0 }))
      .filter(item => item.value !== null);
  }

  function recurringTaskProgress(task, monthKey = '') {
    const values = recurringWeightedValues(task, monthKey);
    if (!values.length) return monthKey ? null : projectValue(task.progress);
    const totalWeight = values.reduce((sum, item) => sum + item.weight, 0);
    return totalWeight ? values.reduce((sum, item) => sum + item.value * item.weight, 0) / totalWeight : projectValue(task.progress);
  }

  function recurringMonthValues(task, monthKey) {
    const period = String(monthKey || '').replace('-', '');
    return (task.occurrences || [])
      .filter(item => String(item.period || String(item.date || '').slice(0, 7).replace('-', '')) === period && item.result !== 'skipped' && item.result !== 'scheduled')
      .map(item => projectValue(item.progress))
      .filter(value => value !== null);
  }

  return {
    PROGRESS_ORIGIN_META,
    PROJECT_FINAL_STATUSES,
    projectValue,
    progressAverage,
    progressLabel,
    progressResult,
    projectStatusClass,
    statusIsFinal,
    progressMonthKeyValue,
    shiftProgressMonth,
    recurringWeightedValues,
    recurringTaskProgress,
    recurringMonthValues,
  };
});
