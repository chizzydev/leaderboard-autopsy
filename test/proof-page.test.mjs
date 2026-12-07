import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

// Exercise the actual proof controller with shipped, integrity-checked payloads.
// A minimal DOM keeps this a credential-free delivery test, not a layout test.
class Element {
  textContent = '';
  children = [];
  value = '';
  classes = new Set();
  classList = {toggle: (name, on) => on ? this.classes.add(name) : this.classes.delete(name)};
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; this.textContent = ''; }
  removeAttribute(name) { delete this[name]; }
  addEventListener(name, action) { this[name] = action; }
}

test('exact-launch proof preserves observation warnings and clears them on failed switching', async t => {
  const ids = new Map();
  const element = id => { if (!ids.has(id)) ids.set(id, new Element()); return ids.get(id); };
  const audit = JSON.parse(await fs.readFile(new URL('../public/audits/audit-2026-12-06.json', import.meta.url)));
  const pool = audit.leaderboards.market_top20.find(p => audit.rows.find(r => r.pool_address === p).observation_divergent);
  const location = new URL('https://example.invalid/proof.html?audit='+audit.audit_id+'&pool='+pool);
  let fail = false;
  const globals = {document: {getElementById: element, createElement: () => new Element()}, location, history: {replaceState() {}}};
  for (const [name,value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {value, configurable:true});
    t.after(() => previous ? Object.defineProperty(globalThis,name,previous) : delete globalThis[name]);
  }
  t.mock.method(globalThis, 'fetch', async url => {
    if (fail) return new Response('Unavailable', {status:503});
    return new Response(await fs.readFile(new URL('../public/'+url.replace(/^\.\//,''), import.meta.url)));
  });
  await import('../public/assets/proof.js?observation-regression');
  assert.ok(element('identity').textContent.includes(pool));
  assert.match(element('observation').textContent, /observation flag/);
  assert.ok(element('observation').classes.has('observation-warning'));
  assert.match(element('result').textContent, /20 of 20/);
  fail = true;
  element('audit').value = 'latest-audit-2026-12-03';
  element('audit').change();
  for (let i=0; i<50 && element('status').textContent.startsWith('Loading'); i++) await new Promise(resolve => setImmediate(resolve));
  for (const id of ['identity','state','claim','observation','result','normalized-state']) {
    assert.equal(element(id).textContent, '');
    assert.equal(element(id).children.length, 0);
  }
  assert.equal(element('json').href, undefined);
  assert.equal(element('normalized-csv').href, undefined);
  assert.match(element('status').textContent, /could not be loaded or verified/);
});
