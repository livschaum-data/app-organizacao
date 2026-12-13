const test = require('node:test');
const assert = require('node:assert/strict');
const scrollModule = require('../../js/ancora-scroll.js');

function setup() {
  return scrollModule.createScrollUtils({
    $: () => null,
    $$: () => [],
    document: { addEventListener() {}, querySelector: () => null, body: {} },
    Element: class Element {},
    ResizeObserver: undefined,
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 0,
  });
}

test('hScrollOverflow detecta excesso horizontal', () => {
  const { hScrollOverflow } = setup();
  assert.equal(hScrollOverflow({ scrollWidth: 200, clientWidth: 100 }), true);
  assert.equal(hScrollOverflow({ scrollWidth: 100, clientWidth: 100 }), false);
});

test('hScrollKey usa id quando existe', () => {
  const { hScrollKey } = setup();
  assert.equal(hScrollKey({ id: 'tabela' }), '#tabela');
});

test('hScrollKey gera chave estável para elementos sem id', () => {
  const child = { classList: ['scroll'], tagName: 'DIV', parentElement: { id: 'pai', children: [] } };
  child.parentElement.children = [child];
  const { hScrollKey } = setup();
  assert.equal(hScrollKey(child), 'pai|scroll|0');
});
