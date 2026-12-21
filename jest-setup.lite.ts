// Setup for jest.lite.config.js (specs run with Preact, `react` -> `preact/compat`). It only makes the test tools behave
// under Preact as they do under React and in a browser; the widget code under test is unchanged.
/* eslint-disable @typescript-eslint/no-var-requires, global-require */

// 1. `act`: Testing Library uses `React.act` when there is one, else `react-dom/test-utils` (Preact's). React's async
//    `act` also lets pending promise chains settle (e.g. fetch -> blob -> send after a camera capture) before it
//    returns; Preact's returns after one tick. Give preact/compat an `act` that does the same. Must run before
//    Testing Library is loaded, as it picks `act` when loaded.
const compat = require('preact/compat');
const { options } = require('preact');
const { act: preactAct } = require('preact/test-utils');

// Outside `act`, Preact runs effects after the next frame (requestAnimationFrame), which never comes in specs that use
// fake timers; React's test mode runs them before `act` returns. Run them on the next microtask instead (Preact's
// own `act` still swaps in its scheduler while it runs).
options.requestAnimationFrame = (callback: () => void): void => {
  Promise.resolve().then(callback);
};

const settlePromises = async (): Promise<void> => {
  for (let i = 0; i < 20; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await Promise.resolve();
  }
};

compat.act = (callback: () => unknown): unknown => {
  const result = preactAct(callback);
  if (result && typeof (result as Promise<unknown>).then === 'function') {
    // Settle outside Preact's act (an open act defers every other act's rendering), then render what changed.
    return (result as Promise<unknown>).then(settlePromises).then(() => preactAct(() => undefined));
  }
  return result;
};

const { fireEvent } = require('@testing-library/react');

type Target = Document | Node | Element | Window;

// 2. Clicks: a browser never delivers a click to a disabled button / field (or to what is inside one); React's event
//    system skips it too, but jsdom dispatches it and Preact uses the DOM's own events. Skip it, as a browser does.
const fireClick = fireEvent.click;
fireEvent.click = (element: Target, init?: object): boolean => {
  const control = element instanceof Element ? element.closest('button, input, select, textarea') : null;
  if (control && (control as HTMLButtonElement).disabled) {
    return false;
  }
  return fireClick(element, init);
};

// 3. Typing: a browser fires `input` events as you type (and `change` only on blur). React's `onChange` on a text field
//    listens to both, so specs simulate typing with `fireEvent.change`; Preact's `onChange` listens to `input` only.
//    Fire `input` first, as a browser does.
const isTextField = (element: unknown): boolean => element instanceof HTMLTextAreaElement
  || (element instanceof HTMLInputElement && !['checkbox', 'radio', 'file'].includes(element.type));

const fireChange = fireEvent.change;
fireEvent.change = (element: Target, init?: object): boolean => {
  if (isTextField(element)) {
    fireEvent.input(element, init);
  }
  return fireChange(element, init);
};
