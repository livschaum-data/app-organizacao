/*
 * Datas de recorrência de atividades do Âncora.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraRecurrence = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createRecurrence(deps) {
    const { safeDate, isoToday, monthWeekRange, TASK_FREQUENCY_MONTHS, MONTHLY_TASK_FREQUENCIES, taskIsHabit } = deps;

    function projectTaskScheduleDates(task, fromDate, toDate) {
      if (!task || !fromDate || !toDate || toDate < fromDate) return [];
      const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const from = safeDate(fromDate);
      let to = safeDate(toDate);
      if (task.endDate && toDate > task.endDate) to = safeDate(task.endDate);
      if (to < from) return [];
      const frequency = task.frequency || (taskIsHabit(task) ? 'daily' : 'monthly');
      const anchorSource = task.startDate || task.createdAt?.slice(0, 10) || (task.occurrences || []).map(item => item.date).filter(Boolean).sort()[0] || fromDate;
      const anchor = safeDate(anchorSource);
      if (anchor > to) return [];
      const dates = [];
      if (frequency === 'daily' || frequency === 'weekly' || frequency === 'biweekly') {
        if (frequency !== 'daily' && Array.isArray(task.weekdays) && task.weekdays.length) {
          const mondayUTC = value => { const day = safeDate(value); day.setDate(day.getDate() - (day.getDay() + 6) % 7); return Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()); };
          const anchorWeek = mondayUTC(anchor), startDate = anchor > from ? anchor : from, cursor = new Date(startDate);
          while (cursor <= to && dates.length < 800) {
            const key = dateKey(cursor);
            if (key >= dateKey(anchor) && task.weekdays.includes(cursor.getDay())) {
              const weeks = Math.round((mondayUTC(cursor) - anchorWeek) / 604800000);
              if (frequency === 'weekly' || weeks % 2 === 0) dates.push(key);
            }
            cursor.setDate(cursor.getDate() + 1);
          }
          return dates;
        }
        const step = frequency === 'daily' ? 1 : frequency === 'weekly' ? 7 : 14, cursor = new Date(anchor);
        if (cursor < from) {
          const diff = Math.floor((from - cursor) / 86400000), jump = Math.floor(diff / step) * step;
          cursor.setDate(cursor.getDate() + jump);
          while (cursor < from) cursor.setDate(cursor.getDate() + step);
        }
        while (cursor <= to && dates.length < 800) { dates.push(dateKey(cursor)); cursor.setDate(cursor.getDate() + step); }
        return dates;
      }
      const stepMonths = TASK_FREQUENCY_MONTHS[frequency] || 1;
      for (let index = 0; index < 800; index++) {
        const monthDate = new Date(anchor.getFullYear(), anchor.getMonth() + index * stepMonths, 1);
        const monthKey = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`;
        let expected;
        if (task.monthWeek) {
          const [start, end] = monthWeekRange(monthKey, Number(task.monthWeek)), candidate = new Date(start);
          while (candidate <= end && candidate.getDay() !== anchor.getDay()) candidate.setDate(candidate.getDate() + 1);
          expected = candidate > end ? new Date(start) : candidate;
        } else {
          const lastDay = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate(), day = Math.min(anchor.getDate(), lastDay);
          expected = new Date(monthDate.getFullYear(), monthDate.getMonth(), day);
        }
        expected.setHours(12, 0, 0, 0);
        if (expected > to) break;
        if (expected >= anchor && expected >= from) dates.push(dateKey(expected));
      }
      return dates;
    }

    function projectTaskNextDate(task, fromDate = isoToday()) {
      if (!task) return '';
      const frequency = task.frequency || (taskIsHabit(task) ? 'daily' : 'monthly');
      const occurrences = (task.occurrences || []).filter(item => item.date).sort((a, b) => String(a.date).localeCompare(String(b.date)));
      const latest = occurrences[occurrences.length - 1], monthly = MONTHLY_TASK_FREQUENCIES.includes(frequency);
      if (monthly && latest) {
        const anchor = latest.expectedDate || latest.date, step = TASK_FREQUENCY_MONTHS[frequency] || 1;
        const day = Number(String(anchor).slice(8, 10)) || 1, anchorDate = safeDate(anchor);
        let cursor = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
        for (let guard = 0; guard < 240; guard++) {
          cursor = new Date(cursor.getFullYear(), cursor.getMonth() + step, 1);
          const lastDay = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
          cursor.setDate(Math.min(day, lastDay));
          const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
          if (task.endDate && key > task.endDate) return '';
          if (key <= latest.date || key < fromDate) continue;
          if (!occurrences.some(item => (item.expectedDate || item.date) === key)) return key;
        }
        return '';
      }
      const toDate = task.endDate && task.endDate >= fromDate ? task.endDate : `${Number(fromDate.slice(0, 4)) + 2}-12-31`;
      const covered = new Set(occurrences.map(item => item.expectedDate || item.date));
      return projectTaskScheduleDates(task, fromDate, toDate).find(date => !covered.has(date)) || '';
    }

    return { projectTaskScheduleDates, projectTaskNextDate };
  }

  return { createRecurrence };
});
