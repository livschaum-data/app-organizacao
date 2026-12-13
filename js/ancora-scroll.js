/*
 * Rolagem: barra superior das tabelas e memória de rolagem horizontal.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraScroll = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createScrollUtils(deps) {
    const { $, $$, document, Element, ResizeObserver, MutationObserver, requestAnimationFrame } = deps;

    const TOP_SCROLL_SELECTOR = '.weekly-scroll, .action-month-board';
    const topScrollRegistry = new WeakMap();

    function releaseTopScroll(scroller) {
      if (!scroller) return;
      const state = topScrollRegistry.get(scroller);
      if (state) { state.observer?.disconnect(); state.mutation?.disconnect(); state.bar.remove(); topScrollRegistry.delete(scroller); }
      scroller.classList.remove('has-top-scroll');
    }

    function releaseTopScrolls(root) { if (root) $$(TOP_SCROLL_SELECTOR, root).forEach(releaseTopScroll); }

    function setupTopScroll(scroller) {
      if (!scroller) return;
      let state = topScrollRegistry.get(scroller);
      if (!state) {
        const bar = document.createElement('div');
        bar.className = 'top-scroll';
        bar.setAttribute('aria-hidden', 'true');
        const inner = document.createElement('div');
        inner.className = 'top-scroll-inner';
        bar.appendChild(inner);
        scroller.parentNode.insertBefore(bar, scroller);
        scroller.classList.add('has-top-scroll');
        state = { bar, inner, observer: null, mutation: null, barAt: 0 };
        topScrollRegistry.set(scroller, state);
        bar.addEventListener('scroll', () => { state.barAt = Date.now(); if (scroller.scrollLeft !== bar.scrollLeft) scroller.scrollLeft = bar.scrollLeft; }, { passive: true });
        scroller.addEventListener('scroll', () => { if (bar.scrollLeft !== scroller.scrollLeft) bar.scrollLeft = scroller.scrollLeft; }, { passive: true });
        bar.addEventListener('wheel', event => { if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return; scroller.scrollLeft += event.deltaY; event.preventDefault(); }, { passive: false });
      }
      const update = () => {
        if (!scroller.isConnected) { releaseTopScroll(scroller); return; }
        state.inner.style.width = `${scroller.scrollWidth}px`;
        const overflowing = scroller.scrollWidth - scroller.clientWidth > 1;
        state.bar.classList.toggle('is-empty', !overflowing);
        if (state.bar.scrollLeft !== scroller.scrollLeft) {
          if (Date.now() - state.barAt < 400) scroller.scrollLeft = state.bar.scrollLeft;
          else state.bar.scrollLeft = scroller.scrollLeft;
        }
      };
      state.observer?.disconnect(); state.mutation?.disconnect();
      if (typeof ResizeObserver === 'function') {
        state.observer = new ResizeObserver(update);
        state.observer.observe(scroller);
        if (scroller.firstElementChild) state.observer.observe(scroller.firstElementChild);
      }
      state.mutation = new MutationObserver(update);
      state.mutation.observe(scroller, { childList: true, subtree: true, characterData: true });
      update();
      requestAnimationFrame(update);
    }

    const HSCROLL_SELECTOR = '.weekly-scroll,.action-month-board,.action-calendar-scroll,.action-list-scroll,.action-list-list-scroll,.occurrence-list-scroll,.habit-screen-scroll,.recurring-board,.recurring-history-wrap,.project-history-matrix-wrap,.record-type-table-wrap';
    const hScrollMemory = new Map();

    function hScrollKey(el) {
      if (el.id) return `#${el.id}`;
      const parent = el.parentElement, base = el.classList[0] || el.tagName.toLowerCase();
      const matches = parent ? [...parent.children].filter(child => (child.classList[0] || child.tagName.toLowerCase()) === base) : [el];
      return `${parent?.id || 'root'}|${base}|${matches.indexOf(el)}`;
    }

    function hScrollOverflow(el) { return el.scrollWidth - el.clientWidth > 1; }

    document.addEventListener('scroll', event => {
      const el = event.target;
      if (!(el instanceof Element) || !el.matches(HSCROLL_SELECTOR) || !hScrollOverflow(el)) return;
      hScrollMemory.set(hScrollKey(el), el.scrollLeft);
    }, { passive: true, capture: true });

    function restoreHorizontalScroll() {
      for (const el of $$(HSCROLL_SELECTOR)) {
        const left = hScrollMemory.get(hScrollKey(el));
        if (left > 0 && el.scrollLeft === 0 && hScrollOverflow(el)) el.scrollLeft = left;
      }
    }

    let scrollRestoreFrame = 0;
    const scrollRestoreObserver = new MutationObserver(() => {
      if (scrollRestoreFrame) return;
      scrollRestoreFrame = requestAnimationFrame(() => { scrollRestoreFrame = 0; restoreHorizontalScroll(); });
    });
    scrollRestoreObserver.observe(document.querySelector('main') || document.body, { childList: true, subtree: true });

    return { setupTopScroll, releaseTopScroll, releaseTopScrolls, restoreHorizontalScroll, hScrollKey, hScrollOverflow };
  }

  return { createScrollUtils };
});
