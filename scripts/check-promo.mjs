import process from 'node:process';
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { runInNewContext } from 'node:vm';
const html = readFileSync('dist/lp/podmyshki/index.html', 'utf8');
assert(
  !/<link[^>]+rel="stylesheet"|<script[^>]+src="\/_astro/.test(html),
  'CSS or form requires another network request'
);
assert(
  html.includes('.lp-hero') && html.includes('--color-bg') && html.includes('tel:+73832997677')
);
/** @typedef {{ preventDefault(): void }} SubmitEventStub */
/** @typedef {(event: SubmitEventStub) => Promise<void>} OnSubmit */
/** @typedef {{ value: string, invalid?: boolean, hidden?: boolean, disabled?: boolean, submit?: OnSubmit }} Field */
/** @type {Record<string, Field>} */
const fields = {};
/** @type {Array<[string, {attribution: {utm_source:string}, submission_id:string}]>} */
const posts = [];
/** @type {unknown[][]} */
const goals = [];
/** @param {string} id */
function el(id) {
  if (!fields[id]) {
    const field = {
      value: '',
      dataset: { ym: '52399276' },
      /** @param {string} name @param {OnSubmit} fn */
      addEventListener(name, fn) {
        if (name === 'submit') fields[id].submit = fn;
      },
      querySelector() {
        return Object.values(fields).find((f) => f.invalid);
      },
      setAttribute() {
        fields[id].invalid = true;
      },
      removeAttribute() {
        fields[id].invalid = false;
      },
      focus() {},
    };
    fields[id] = field;
  }
  return fields[id];
}
const ctx = {
  URL,
  document: { getElementById: el, addEventListener() {}, querySelectorAll: () => [] },
  window: {
    location: { href: 'https://laserplusnsk.ru/lp/podmyshki/?utm_source=instagram' },
    addEventListener() {},
    ym: (...a) => goals.push(a),
  },
  /** @param {string} url @param {{body:string}} opts */
  fetch: (url, opts) => {
    posts.push([
      url,
      /** @type {{attribution:{utm_source:string},submission_id:string}} */ (JSON.parse(opts.body)),
    ]);
    return Promise.resolve({ ok: posts.length > 1 });
  },
  crypto: { randomUUID: () => 'test' },
};
for (const [, code] of html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g))
  runInNewContext('(()=>{' + code + '})()', ctx);
const submit = () => {
  const handler = el('leadForm').submit;
  assert(handler);
  return handler({ preventDefault() {} });
};
await submit();
assert.equal(posts.length, 0);
el('name').value = 'Test';
el('phone').value = '70000000000';
await submit();
assert.equal(el('errorMsg').hidden, false);
assert.equal(el('submitBtn').disabled, false);
await submit();
assert.equal(posts.length, 2);
assert.equal(posts[1][0], 'https://laser-plus-app.vercel.app/api/lead');
assert.equal(posts[1][1].attribution.utm_source, 'instagram');
assert.equal(posts[1][1].submission_id, 'test');
assert.deepEqual(posts[0], posts[1]);
assert.equal(el('successState').hidden, false);
assert.deepEqual(goals, [[52399276, 'reachGoal', 'lead_form_sent']]);
process.stdout.write(
  'PASS inline styles and form, invalid input, failure, retry, attribution, goal\n'
);
