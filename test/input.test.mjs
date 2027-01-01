import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// Use the host workspace's browser test tools installed by npm run setup.
const tools = createRequire(new URL('../../../site/package.json', import.meta.url));
const { build } = tools('esbuild');
const { chromium } = tools('playwright');
let browser, bundle;

before(async () => {
  const result = await build({
    stdin: {
      contents: `export * from './input.js'; export { Element, useRenderNode } from 'motmot/core';`,
      resolveDir: fileURLToPath(new URL('../dist/', import.meta.url)),
    },
    bundle: true,
    globalName: 'UI',
    write: false,
  });
  bundle = result.outputFiles[0].text;
  browser = await chromium.launch();
});
after(() => browser?.close());

async function mount(t, kind = 'Textarea', initial = {}) {
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  const errors = [];
  page.setDefaultTimeout(3000);
  page.on('pageerror', (error) => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.setContent('<!doctype html><canvas></canvas>');
  await page.addScriptTag({ content: bundle });
  await page.evaluate(
    ({ kind, initial }) => {
      window.field = new UI[kind]({ canvas: document.querySelector('canvas'), width: 250, height: 84 });
      window.events = [];
      window.update = (patch) => field.init(patch);
      update({
        value: '',
        ...initial,
        onChange: (value) => update({ value }),
        onSubmit: (value) => events.push(['send', value]),
        onKeyDown: (event) => {
          if (event.key === 'Enter') events.push(['key', event.shiftKey]);
        },
        onCompositionStart: () => events.push(['start']),
        onCompositionEnd: (event) => events.push(['end', event.data]),
      });
      field.focus();
    },
    { kind, initial }
  );
  return page;
}

test('IME conversion and Safari 229 do not submit. Shift+Enter inserts a newline and Enter submits once', async (t) => {
  const page = await mount(t, 'Textarea', { submitOnEnter: true });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'zhong', selectionStart: 5, selectionEnd: 5 });
  await page.evaluate(() => {
    const editor = document.activeElement;
    editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    update({ label: 'Draft' });
  });
  assert.equal(await page.locator('textarea').inputValue(), 'zhong');
  await cdp.send('Input.insertText', { text: '中' });
  await page.evaluate(() => {
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229 }));
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true }));
  });
  assert.deepEqual(await page.evaluate(() => events), [['start'], ['end', '中']]);
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.insertText('文');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  assert.equal(await page.locator('textarea').inputValue(), '中\n文');
  assert.deepEqual(await page.evaluate(() => events.filter(([kind]) => kind === 'send')), [
    ['send', '中\n文'],
  ]);
});

test('inputs in cached layers bind to the DOM canvas and keep their editor across overlay updates', async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent('<canvas style="display:block"></canvas>');
  await page.addScriptTag({ content: bundle });
  await page.evaluate(() => {
    class Form extends UI.Element {
      render() {
        return [
          () => UI.useRenderNode(UI.Input, { key: 'q', width: 160, height: 40 })({
            value: this.state.value ?? '',
            onChange: (value) => this.setState({ value }),
          }).paste({ x: 15, y: 10 }),
          () => this.context.fillRect(this.state.x ?? 0, 60, 10, 5),
        ];
      }
    }
    window.form = new Form({ canvas: document.querySelector('canvas'), width: 200, height: 80 });
    form.init({});
  });
  await page.mouse.click(45, 30);
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'TEXTAREA');
  await page.keyboard.insertText('春');
  await page.evaluate(async () => {
    window.editor = document.activeElement;
    await form.setState({ x: 25 });
  });
  await page.keyboard.insertText('日');
  assert.deepEqual(await page.evaluate(() => [editor === document.activeElement, form.state.value]), [true, '春日']);
  await page.evaluate(() => form.destroy());
  assert.equal(await page.locator('textarea').count(), 0);
});

test('selection and controlled attributes synchronize without replacing the editor', async (t) => {
  const page = await mount(t, 'Textarea', { value: 'a👩‍💻b' });
  await page.evaluate(() => {
    field.select(1, 6);
    window.editor = document.activeElement;
    update({ maxLength: 3, label: 'Message' });
  });
  assert.deepEqual(
    await page.evaluate(() => [
      editor.selectionStart,
      editor.selectionEnd,
      editor.maxLength,
      editor.getAttribute('aria-label'),
    ]),
    [1, 6, 3, 'Message']
  );
  await page.keyboard.insertText('Q');
  await page.keyboard.insertText('R');
  assert.equal(await page.locator('textarea').inputValue(), 'aQb');
  await page.evaluate(() => {
    update({ maxLength: undefined, value: 'First' });
    field.select();
  });
  await page.keyboard.insertText('Second');
  await page.keyboard.press('Enter');
  assert.deepEqual(
    await page.evaluate(() => [editor === document.activeElement, field.props.value, events]),
    [true, 'Second\n', [['key', false]]]
  );
});

test('disabled, replaced and unmounted editors cannot receive late events or regain focus', async (t) => {
  const page = await mount(t, 'Input');
  const result = await page.evaluate(() => {
    const previous = document.activeElement;
    const staleEvents = (target) => {
      target.dispatchEvent(new CompositionEvent('compositionstart'));
      target.dispatchEvent(new CompositionEvent('compositionend'));
      target.value = 'stale';
      target.dispatchEvent(new InputEvent('input'));
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      target.dispatchEvent(new FocusEvent('blur'));
    };
    update({ disabled: true });
    field.select();
    const remaining = document.querySelectorAll('textarea').length;
    update({ disabled: false, value: 'safe' });
    field.select();
    const next = document.activeElement;
    staleEvents(previous);
    const focused = document.activeElement === next;
    update({
      onKeyDown() {
        field.destroy();
      },
    });
    next.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    staleEvents(next);
    field.focus();
    return [
      remaining,
      focused,
      previous !== next,
      field.disposed,
      events,
      field.props.value,
      document.querySelectorAll('textarea').length,
    ];
  });
  assert.deepEqual(result, [0, true, true, true, [], 'safe', 0]);
});

test('a changed key handler can intercept Enter and read-only fields do not submit', async (t) => {
  const page = await mount(t, 'Input', { value: 'unchanged' });
  await page.evaluate(() => update({ onKeyDown: (e) => e.preventDefault() }));
  await page.keyboard.press('Enter');
  await page.evaluate(() => update({ onKeyDown: undefined, readOnly: true }));
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('A');
  assert.deepEqual(await page.evaluate(() => [events, field.props.value]), [[], 'unchanged']);
  await page.evaluate(() => update({ readOnly: false }));
  await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate(() => events), [['send', 'unchanged']]);
});

test('disabling mid-composition clears the editor and lets the next focus handle Enter', async (t) => {
  const page = await mount(t, 'Textarea', { submitOnEnter: true });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'ni', selectionStart: 2, selectionEnd: 2 });
  await page.evaluate(() => {
    const previous = document.activeElement;
    update({ disabled: true });
    update({ disabled: false, value: 'new' });
    field.focus();
    previous.dispatchEvent(new CompositionEvent('compositionend', { data: '你' }));
  });
  await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate(() => events), [['start'], ['key', false], ['send', 'new']]);
});
