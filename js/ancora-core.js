/*
 * Utilidades puras do Âncora.
 * Funciona como script global no navegador e como CommonJS nos testes.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MONTH_WEEK_OPTIONS = [1, 2, 3, 4, 5, 6];

  const uid = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`);

  const isoToday = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const isoDateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const stamp = () => new Date().toISOString();
  const safeDate = s => {
    const d = s instanceof Date ? new Date(s.getTime()) : new Date(`${s}T12:00:00`);
    return Number.isNaN(d.getTime()) ? new Date() : d;
  };
  const fmtDate = (s, opts = { weekday: 'long', day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat('pt-BR', opts).format(safeDate(s));
  const escapeHTML = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function monthWeekPeriod(date) {
    const current = safeDate(date), monday = new Date(current);
    monday.setDate(current.getDate() - ((current.getDay() + 6) % 7));
    const thursday = new Date(monday);
    thursday.setDate(monday.getDate() + 3);
    const year = thursday.getFullYear(), month = thursday.getMonth();
    const first = new Date(year, month, 1), last = new Date(year, month + 1, 0);
    const firstMonday = new Date(first);
    firstMonday.setDate(first.getDate() - ((first.getDay() + 6) % 7));
    const firstWeekEnd = new Date(firstMonday);
    firstWeekEnd.setDate(firstWeekEnd.getDate() + 6);
    const overlapStart = first > firstMonday ? first : firstMonday;
    const overlapEnd = last < firstWeekEnd ? last : firstWeekEnd;
    const daysInFirstWeek = Math.round((overlapEnd - overlapStart) / 86400000) + 1;
    if (daysInFirstWeek < 4) firstMonday.setDate(firstMonday.getDate() + 7);
    return {
      week: Math.floor((monday - firstMonday) / 604800000) + 1,
      monthKey: `${year}-${String(month + 1).padStart(2, '0')}`,
    };
  }

  function monthWeekNumber(date) {
    return monthWeekPeriod(date).week;
  }

  function monthWeekMatches(week, date) {
    const value = Number(week), period = monthWeekPeriod(date);
    if (value !== 6) return value === period.week;
    const [year, month] = period.monthKey.split('-').map(Number);
    const last = new Date(year, month, 0), start = new Date(last);
    const key = value => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
    start.setDate(last.getDate() - 6);
    return date >= key(start) && date <= key(last);
  }

  function monthWeekRange(monthKey, week) {
    const [year, month] = monthKey.split('-').map(Number);
    const first = new Date(year, month - 1, 1), last = new Date(year, month, 0);
    if (Number(week) === 6) {
      const start = new Date(last);
      start.setDate(last.getDate() - 6);
      return [start, last];
    }
    const firstMonday = new Date(first);
    firstMonday.setDate(first.getDate() - ((first.getDay() + 6) % 7));
    const firstWeekEnd = new Date(firstMonday);
    firstWeekEnd.setDate(firstWeekEnd.getDate() + 6);
    const overlapStart = first > firstMonday ? first : firstMonday;
    const overlapEnd = last < firstWeekEnd ? last : firstWeekEnd;
    const daysInFirstWeek = Math.round((overlapEnd - overlapStart) / 86400000) + 1;
    if (daysInFirstWeek < 4) firstMonday.setDate(firstMonday.getDate() + 7);
    const start = new Date(firstMonday);
    start.setDate(start.getDate() + (Number(week) - 1) * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return [start, end];
  }

  function monthWeekLabel(week, withPrefix = true) {
    return Number(week) === 6 ? 'Última semana' : `${withPrefix ? 'Semana ' : ''}${Number(week)}`;
  }

  function monthWeekHasFourDays(monthKey, week) {
    if (Number(week) === 6) return true;
    const [start, end] = monthWeekRange(monthKey, week);
    const [year, month] = monthKey.split('-').map(Number);
    const first = new Date(year, month - 1, 1), last = new Date(year, month, 0);
    const overlapStart = start > first ? start : first;
    const overlapEnd = end < last ? end : last;
    return overlapEnd >= overlapStart && Math.round((overlapEnd - overlapStart) / 86400000) + 1 >= 4;
  }

  function monthlyWeeksFor(monthKey) {
    return MONTH_WEEK_OPTIONS.filter(week => Number(week) !== 6 && monthWeekHasFourDays(monthKey, week)).concat(6);
  }

  function weekDates(selectedDate) {
    const start = safeDate(selectedDate);
    start.setDate(start.getDate() - (start.getDay() + 6) % 7);
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    });
  }

  function dateKeyOffset(date, days) {
    const d = safeDate(date);
    d.setDate(d.getDate() + days);
    return isoDateKey(d);
  }

  return {
    MONTH_WEEK_OPTIONS,
    uid,
    isoToday,
    isoDateKey,
    stamp,
    safeDate,
    fmtDate,
    escapeHTML,
    monthWeekPeriod,
    monthWeekNumber,
    monthWeekMatches,
    monthWeekRange,
    monthWeekLabel,
    monthWeekHasFourDays,
    monthlyWeeksFor,
    weekDates,
    dateKeyOffset,
  };
});
