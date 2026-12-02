import { readFileSync } from 'fs';
import { join } from 'path';

// The pre-script in docs/docked-mode.md is code merchants paste into their <head>, so it is run here exactly as documented.
const docs = readFileSync(join(__dirname, '../../../../docs/docked-mode.md'), 'utf8');
const snippet = (docs.match(/<script>\n([\s\S]*?)<\/script>/) ?? [])[1] ?? '';

const run = (placementId = '1234'): void => {
  // eslint-disable-next-line no-new-func
  new Function(snippet.replace('PLACEMENT_ID', placementId))();
};

describe('docs/docked-mode.md head pre-script', () => {
  afterEach(() => {
    sessionStorage.clear();
    document.body.removeAttribute('style');
    document.body.removeAttribute('data-wigmix-prepush');
    document.body.innerHTML = '';
  });

  it('is present in the docs', () => {
    expect(snippet).toContain('visenze_docked_state_PLACEMENT_ID');
  });

  it('offsets the body on the saved side and marks it for the widget to take over', () => {
    sessionStorage.setItem('visenze_docked_state_1234', JSON.stringify({ open: true, side: 'right', width: 420, layout: 'pushed' }));
    run();
    expect(document.body.style.marginRight).toBe('420px');
    expect(document.body.hasAttribute('data-wigmix-prepush')).toBe(true);
  });

  it('offsets the saved selector instead of the body', () => {
    document.body.innerHTML = '<div id="page"></div>';
    sessionStorage.setItem('visenze_docked_state_1234', JSON.stringify({ open: true, side: 'left', width: 300, layout: 'pushed', selector: '#page' }));
    run();
    expect((document.getElementById('page') as HTMLElement).style.marginLeft).toBe('300px');
    expect(document.body.style.marginLeft).toBe('');
  });

  it.each([
    ['nothing saved', undefined],
    ['the panel was closed', { open: false, side: 'left', width: 300, layout: 'pushed' }],
    ['the panel was an overlay', { open: true, side: 'left', width: 300, layout: 'overlay' }],
  ])('does nothing when %s', (_name, state) => {
    if (state) {
      sessionStorage.setItem('visenze_docked_state_1234', JSON.stringify(state));
    }
    run();
    expect(document.body.getAttribute('style')).toBeNull();
  });

  it('does nothing, and does not throw, when the saved value is malformed', () => {
    sessionStorage.setItem('visenze_docked_state_1234', '{broken');
    expect(() => run()).not.toThrow();
    expect(document.body.getAttribute('style')).toBeNull();
  });

  it('waits for the element to be parsed when it is not there yet', async () => {
    sessionStorage.setItem('visenze_docked_state_1234', JSON.stringify({ open: true, side: 'left', width: 300, layout: 'pushed', selector: '#late' }));
    run();
    const late = document.createElement('div');
    late.id = 'late';
    document.body.appendChild(late);
    await Promise.resolve();
    expect(late.style.marginLeft).toBe('300px');
  });
});
