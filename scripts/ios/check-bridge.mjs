import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const source = (await readFile(new URL('../../native/ios/Resources/bridge.js', import.meta.url), 'utf8'))
  .replace('__QARD_ORIGIN_JSON__', JSON.stringify('https://qard.test'));
function install({ push = false, origin = 'https://qard.test', child = false, active = true, visible = true, reply = async () => ({ status: 'shared' }) } = {}) {
  const calls = [];
  const window = { webkit: { messageHandlers: { qard: { postMessage: (body) => { calls.push(body); return reply(body); } } } } };
  window.top = child ? {} : window;
  const navigator = { userActivation: { isActive: active, hasBeenActive: active } };
  class FileReader {
    async readAsDataURL(blob) { this.result = `data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`; this.onload(); }
  }
  vm.runInNewContext(source.replace('__QARD_PUSH_ENABLED__', String(push)), { window, navigator, location: { origin }, URL, Blob, FileReader, DOMException, document: { visibilityState: visible ? 'visible' : 'hidden' }, performance });
  return { navigator, calls, window };
}
test('sign in only forwards a visible top-level Qard gesture', async () => {
  for (const opts of [{active:false},{visible:false}]) {
    const {window,calls} = install(opts);
    await assert.rejects(window.qardSignIn('test'), {name:'NotAllowedError'});
    assert.equal(calls.length, 0);
  }
  assert.equal(install({child:true}).window.qardSignIn, undefined);
  assert.equal(install({origin:'https://example.com'}).window.qardSignIn, undefined);
  const {window,calls} = install({reply: async () => 'cancelled'});
  assert.equal(await window.qardSignIn('test'), 'cancelled');
  assert.equal(calls[0].action, 'signIn');
  assert.equal(calls[0].url, 'test');
});
test('native bridge stays absent on another origin and in subframes', () => {
  assert.equal(install({ origin: 'https://qard.test.evil.example' }).navigator.share, undefined);
  assert.equal(install({ child: true }).navigator.share, undefined);
});
test('share requires a user gesture and rejects executable URLs', async () => {
  const inactive = install({ active: false });
  await assert.rejects(inactive.navigator.share({ url: 'https://qard.test/u/demo' }), { name: 'NotAllowedError' });
  assert.equal(inactive.calls.length, 0);
  const { navigator } = install();
  for (const url of ['javascript:alert(1)', 'file:///private', 'https://user:pass@example.com']) {
    assert.equal(navigator.canShare({ url }), false);
  }
});
test('cancel is AbortError; a second share works after cancellation', async () => {
  let count = 0;
  const { navigator, calls } = install({ reply: async () => ({ status: count++ ? 'shared' : 'cancelled' }) });
  await assert.rejects(navigator.share({ url: '/u/demo' }), { name: 'AbortError' });
  await navigator.share({ url: '/u/demo' });
  assert.equal(calls[1].url, 'https://qard.test/u/demo');
});
test('only one native share can be open at a time', async () => {
  let finish;
  const { navigator } = install({ reply: () => new Promise(resolve => { finish = resolve; }) });
  const first = navigator.share({ text: 'Qard' });
  await Promise.resolve();
  await assert.rejects(navigator.share({ text: 'Qard' }), { name: 'InvalidStateError' });
  finish({ status: 'shared' });
  await first;
});
test('QR files preserve their data and sharing is bounded', async () => {
  const { navigator, calls } = install();
  const file = new Blob(['synthetic QR bytes'], { type: 'image/png' });
  await navigator.share({ files: [file] });
  assert.equal(Buffer.from(calls[0].files[0].data, 'base64').toString(), 'synthetic QR bytes');
  assert.equal(navigator.canShare({ files: [new Blob(['html'], { type: 'text/html' })] }), false);
  assert.equal(navigator.canShare({ files: [new Blob([new Uint8Array(8 * 1024 * 1024 + 1)], { type: 'image/png' })] }), false);
  assert.equal(navigator.canShare({ files: [file, file, file, file] }), false);
});

test('haptics are bounded, quiet before interaction and absent outside the app origin', () => {
  assert.equal(install({ child: true }).window.qardHaptics, undefined);
  assert.equal(install({ origin: 'https://other.test' }).window.qardHaptics, undefined);
  for (const options of [{ active: false }, { visible: false }]) {
    const env = install(options);
    env.window.qardHaptics('soft');
    assert.equal(env.calls.length, 0);
  }
  const env = install();
  env.window.qardHaptics('heavy');
  assert.equal(env.calls.length, 0);
  env.window.qardHaptics('selection');
  env.window.qardHaptics('soft');
  assert.equal(env.calls.length, 1);
  assert.equal(env.calls[0].kind, 'selection');
});
test('only explicit card impacts carry the card context, never a custom intensity', () => {
  for (const kind of ['light', 'soft']) {
    const card = install();
    card.window.qardHaptics(kind, 'card');
    card.window.qardHaptics(kind, 'card');
    assert.equal(card.calls.length, 1);
    assert.equal(card.calls[0].context, 'card');
    const normal = install();
    normal.window.qardHaptics(kind);
    assert.equal(normal.calls[0].context, undefined);
  }
  for (const [kind, context] of [['selection', 'card'], ['success', 'card'], ['soft', 1]]) {
    const env = install();
    env.window.qardHaptics(kind, context);
    assert.deepEqual({ ...env.calls[0] }, { action: 'haptic', kind });
  }
});
test('a rejected native haptic does not reject the user action', async () => {
  const env = install({ reply: async () => { throw new Error('unavailable'); } });
  assert.doesNotThrow(() => env.window.qardHaptics('success'));
  await new Promise(resolve => setImmediate(resolve));
});

test('invitation alerts require the signed capability, main origin and an explicit gesture', async () => {
  assert.equal(install().window.qardFriendPush, undefined);
  assert.equal(install({push:true, child:true}).window.qardFriendPush, undefined);
  const inactive = install({push:true,active:false});
  assert.equal((await inactive.window.qardFriendPush(true)).status, 'unavailable');
  assert.equal(inactive.calls.length, 0);
  await inactive.window.qardFriendPush(false);
  assert.deepEqual({...inactive.calls[0]}, {action:'friendPush',ask:false});
  const active = install({push:true});
  await active.window.qardFriendPush(true);
  assert.deepEqual({...active.calls[0]}, {action:'friendPush',ask:true});
});
