import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const worker = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
function setup() {
  const handlers = {};
  const cached = [];
  const cache = { add: path => cached.push(path), match: path => path };
  vm.runInNewContext(worker, {
    self: { location: { origin: 'https://school.example' }, addEventListener: (type, handler) => { handlers[type] = handler; } },
    caches: { open: async () => cache }, URL, fetch: async () => { throw Error('offline'); }
  });
  return { handlers, cached };
}
test('installation stores only the public offline message', async () => {
  const { handlers, cached } = setup();
  let work;
  handlers.install({ waitUntil: promise => { work = promise; } });
  await work;
  assert.deepEqual(cached, ['/offline.html']);
});
test('API reads and writes bypass the cache; failed navigation gets the public message', async () => {
  const { handlers, cached } = setup();
  function request(mode, method, path) {
    let response;
    handlers.fetch({ request: { mode, method, url: 'https://school.example' + path }, respondWith: value => { response = value; } });
    return response;
  }
  assert.equal(request('cors', 'GET', '/api/attendance'), undefined);
  assert.equal(request('navigate', 'POST', '/login'), undefined);
  assert.equal(await request('navigate', 'GET', '/student'), '/offline.html');
  assert.deepEqual(cached, []);
});
