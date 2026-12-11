/*
 * Seção Estudos do Âncora.
 * Recebe estado e utilitários por injeção para manter o módulo independente do app.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraStudies = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createStudies(deps) {
    const {
      getState, getView, isoToday, weekDates, fmtDate, escapeHTML,
      monthWeekLabel, MONTH_WEEK_OPTIONS, actionIsScheduled, actionMonth,
      actionWeek, actionParent, renderCatalogSchedule, $, $$,
    } = deps;

    function studyActions() {
      return getState().actions.filter(action => !action.deleted && action.study);
    }

    function studyCard(action, options = {}) {
      const drag = options.drag === true ? ` draggable="true" data-drag-study="${escapeHTML(action.id)}"` : '';
      return `<div class="weekly-action study-item${action.completed ? ' is-complete' : ''}${action.parentId ? ' is-subaction' : ''}"${drag} style="--action-color:${escapeHTML(action.color || '#8e7cae')}"><button type="button" data-toggle-action="${escapeHTML(action.id)}" aria-label="${action.completed ? 'Reabrir' : 'Concluir'} ${escapeHTML(action.title)}">${action.completed ? '✓' : '○'}</button><button type="button" data-edit-study="${escapeHTML(action.id)}">${action.icon ? `${escapeHTML(action.icon)} ` : ''}${escapeHTML(action.title)}${action.parentId ? `<small>↳ ${escapeHTML(actionParent(action)?.title || 'Matéria')}</small>` : ''}${action.schedule === 'month' && action.week ? `<small>${escapeHTML(monthWeekLabel(action.week))}</small>` : ''}</button></div>`;
    }

    function renderStudies() {
      const { view: studyView, hideCompleted: hideCompletedStudies, month: selectedStudyMonth, week: selectedStudyWeekDate } = getView();
      const studies = studyActions(), subjects = studies.filter(item => !item.parentId), children = studies.filter(item => item.parentId);
      const completedToggle = $('#study-toggle-completed'), supportsCompletedToggle = studyView !== 'list';
      completedToggle.classList.toggle('hidden', !supportsCompletedToggle);
      completedToggle.setAttribute('aria-pressed', String(hideCompletedStudies));
      $('#study-toggle-completed-label').textContent = hideCompletedStudies ? 'Mostrar concluídas' : 'Ocultar concluídas';
      const viewStudies = supportsCompletedToggle && hideCompletedStudies ? studies.filter(item => !item.completed) : studies;
      $$('.study-tab').forEach(button => { const active = button.dataset.studyView === studyView; button.classList.toggle('active', active); button.setAttribute('aria-selected', String(active)); });
      $('.study-month-navigator').classList.toggle('hidden', studyView === 'list' || studyView === 'week');
      $('.study-week-navigator').classList.toggle('hidden', studyView !== 'week');
      $('#study-month').value = selectedStudyMonth;
      $('#study-week-date').value = selectedStudyWeekDate;
      $('#study-current-month').classList.toggle('hidden', selectedStudyMonth === isoToday().slice(0, 7));
      $('#study-week-today').classList.toggle('hidden', weekDates(selectedStudyWeekDate).includes(isoToday()));
      if (studyView !== 'list') {
        renderCatalogSchedule(viewStudies, '#studies-content', 'Estudos', 'data-edit-study', { annualNavigation: true, unscheduledColumn: true });
        return;
      }
      const body = studyView === 'list' ? subjects.map(subject => `<article class="study-subject-card"><div class="study-subject-head"><span class="project-icon">${escapeHTML(subject.icon || '✎')}</span><div><strong>${escapeHTML(subject.title)}</strong><small>${children.filter(item => item.parentId === subject.id).length} tópicos</small></div><button type="button" class="small-edit" data-edit-study="${escapeHTML(subject.id)}">Editar</button></div><div class="study-topic-list">${children.filter(item => item.parentId === subject.id).map(studyCard).join('') || '<p class="planner-empty">Nenhum tópico cadastrado.</p>'}</div><button type="button" class="secondary-button study-add-topic" data-add-study-topic="${escapeHTML(subject.id)}">＋ Novo tópico</button></article>`).join('') || '<div class="empty-state"><h3>Seus estudos começam aqui</h3><p>Cadastre uma matéria e distribua seus tópicos ao longo do tempo.</p></div>' : studyView === 'week' ? `<h3 class="action-period-title">${escapeHTML(fmtDate(weekDates(selectedStudyWeekDate)[0], { day: 'numeric', month: 'short' }))} a ${escapeHTML(fmtDate(weekDates(selectedStudyWeekDate)[6], { day: 'numeric', month: 'short', year: 'numeric' }))}</h3><div class="study-week-list">${weekDates(selectedStudyWeekDate).map(date => { const entries = studies.filter(item => actionIsScheduled(item, date)); return `<section><h4>${escapeHTML(fmtDate(date, { weekday: 'long', day: 'numeric', month: 'short' }))}</h4>${entries.map(studyCard).join('') || '<p class="planner-empty">Nenhum tópico planejado.</p>'}</section>`; }).join('')}</div>` : studyView === 'monthly' ? `<h3 class="action-period-title">${escapeHTML(fmtDate(`${selectedStudyMonth}-01`, { month: 'long', year: 'numeric' }))}</h3><div class="study-month-grid">${MONTH_WEEK_OPTIONS.map(week => `<section><h4>${escapeHTML(monthWeekLabel(week))}</h4>${studies.filter(item => actionMonth(item) === selectedStudyMonth && actionWeek(item) === week).map(studyCard).join('') || '<p class="planner-empty">Nenhum tópico.</p>'}</section>`).join('')}</div>` : `<h3 class="action-period-title">${selectedStudyMonth.slice(0, 4)}</h3><div class="action-month-board study-annual-board">${Array.from({ length: 12 }, (_, index) => { const month = `${selectedStudyMonth.slice(0, 4)}-${String(index + 1).padStart(2, '0')}`, entries = studies.filter(item => actionMonth(item) === month); return `<section class="action-month-column"><header><span class="annual-month-label">${escapeHTML(fmtDate(`${month}-01`, { month: 'short' }))}</span><b>${entries.length}</b></header><div class="action-card-list">${entries.map(studyCard).join('') || '<p class="planner-empty">—</p>'}</div></section>`; }).join('')}</div>`;
      $('#studies-content').innerHTML = body;
    }

    return { studyActions, studyCard, renderStudies };
  }

  return { createStudies };
});
