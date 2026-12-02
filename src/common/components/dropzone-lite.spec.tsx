import { createEvent, fireEvent, render, waitFor } from '@testing-library/react';
import type { FC } from 'react';
import * as realDropzone from 'react-dropzone';
import * as liteDropzone from './dropzone-lite';

// The same options FileDropzone uses.
const ACCEPT = { 'image/png': [], 'image/jpeg': [], 'image/jpg': [], 'image/gif': [] };

const file = (name: string, type: string): File => new File(['x'], name, { type });

const implementations: [string, typeof realDropzone.useDropzone][] = [
  ['react-dropzone', realDropzone.useDropzone],
  ['dropzone-lite', liteDropzone.useDropzone as unknown as typeof realDropzone.useDropzone],
];

describe.each(implementations)('%s', (_, useDropzone) => {
  const Zone: FC<{ onDrop: jest.Mock; disabled?: boolean }> = ({ onDrop, disabled }) => {
    const { getRootProps, getInputProps } = useDropzone({ accept: ACCEPT, onDrop, disabled });
    return (
      <div data-testid='root' {...getRootProps({ tabIndex: -1 })}>
        <input data-testid='input' {...getInputProps({ 'aria-label': 'Upload', 'tabIndex': 0 })} disabled={disabled} />
        <button type='button' data-testid='inner-button'>Browse</button>
      </div>
    );
  };

  const setup = (disabled?: boolean): { onDrop: jest.Mock; root: HTMLElement; input: HTMLInputElement; clickSpy: jest.SpyInstance } => {
    const onDrop = jest.fn();
    const clickSpy = jest.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
    const { getByTestId } = render(<Zone onDrop={onDrop} disabled={disabled} />);
    return { onDrop, root: getByTestId('root'), input: getByTestId('input') as HTMLInputElement, clickSpy };
  };

  afterEach(() => jest.restoreAllMocks());

  it('renders the same root and input attributes', () => {
    const { root, input } = setup();
    expect(root.getAttribute('role')).toBe('presentation');
    expect(root.getAttribute('tabindex')).toBe('-1');
    expect(input.getAttribute('type')).toBe('file');
    expect(input.getAttribute('accept')).toBe('image/png,image/jpeg,image/jpg,image/gif');
    expect(input.multiple).toBe(true);
    expect(input.getAttribute('tabindex')).toBe('0');
    expect(input.getAttribute('aria-label')).toBe('Upload');
    expect(input.style.position).toBe('absolute');
    expect(input.style.width).toBe('1px');
  });

  it('opens the file picker on a click anywhere in the root, e.g. an inner button', () => {
    const { root, clickSpy, input } = setup();
    fireEvent.click(root.querySelector('[data-testid="inner-button"]') as HTMLElement);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy.mock.instances[0]).toBe(input);
  });

  it('does not reopen the picker when the input itself is clicked', () => {
    const { input, clickSpy } = setup();
    fireEvent.click(input);
    expect(clickSpy).not.toHaveBeenCalled();
  });

  it('does not open the picker when a child stops the click (the camera button)', () => {
    const { root, clickSpy } = setup();
    const button = root.querySelector('[data-testid="inner-button"]') as HTMLElement;
    button.addEventListener('click', (event) => event.stopPropagation());
    fireEvent.click(button);
    expect(clickSpy).not.toHaveBeenCalled();
  });

  it('opens the picker on Enter or Space on the focused root', () => {
    const { root, clickSpy } = setup();
    fireEvent.keyDown(root, { key: 'Enter' });
    fireEvent.keyDown(root, { key: ' ' });
    expect(clickSpy).toHaveBeenCalledTimes(2);
  });

  it('accepts an allowed image picked in the file dialog', async () => {
    const { input, onDrop } = setup();
    const png = file('a.png', 'image/png');
    fireEvent.change(input, { target: { files: [png] } });
    await waitFor(() => expect(onDrop).toHaveBeenCalledTimes(1));
    expect(onDrop.mock.calls[0][0]).toEqual([png]);
    expect(onDrop.mock.calls[0][1]).toEqual([]);
  });

  it('rejects a file type that is not accepted', async () => {
    const { input, onDrop } = setup();
    const webp = file('a.webp', 'image/webp');
    fireEvent.change(input, { target: { files: [webp] } });
    await waitFor(() => expect(onDrop).toHaveBeenCalledTimes(1));
    expect(onDrop.mock.calls[0][0]).toEqual([]);
    expect(onDrop.mock.calls[0][1]).toHaveLength(1);
    expect(onDrop.mock.calls[0][1][0].file).toBe(webp);
    expect(onDrop.mock.calls[0][1][0].errors[0].code).toBe('file-invalid-type');
  });

  it('splits several files into accepted and rejected', async () => {
    const { input, onDrop } = setup();
    const gif = file('b.gif', 'image/gif');
    const pdf = file('c.pdf', 'application/pdf');
    const jpeg = file('d.jpeg', 'image/jpeg');
    fireEvent.change(input, { target: { files: [gif, pdf, jpeg] } });
    await waitFor(() => expect(onDrop).toHaveBeenCalledTimes(1));
    expect(onDrop.mock.calls[0][0]).toEqual([gif, jpeg]);
    expect(onDrop.mock.calls[0][1].map((r: { file: File }) => r.file)).toEqual([pdf]);
  });

  it('accepts a dropped image and prevents the browser default', async () => {
    const { root, onDrop } = setup();
    const png = file('a.png', 'image/png');
    const dataTransfer = { files: [png], types: ['Files'], items: [{ kind: 'file', type: 'image/png', getAsFile: (): File => png }] };
    fireEvent.dragEnter(root, { dataTransfer });
    const dragOver = createEvent.dragOver(root, { dataTransfer });
    fireEvent(root, dragOver);
    expect(dragOver.defaultPrevented).toBe(true);
    const drop = createEvent.drop(root, { dataTransfer });
    fireEvent(root, drop);
    expect(drop.defaultPrevented).toBe(true);
    await waitFor(() => expect(onDrop).toHaveBeenCalledTimes(1));
    expect(onDrop.mock.calls[0][0]).toEqual([png]);
  });

  it('ignores a drop without files (e.g. dragged text or a link)', async () => {
    const { root, onDrop } = setup();
    fireEvent.drop(root, { dataTransfer: { files: [], types: ['text/plain'], items: [] } });
    await new Promise((resolve) => { setTimeout(resolve, 20); });
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('prevents a file dropped elsewhere on the page from opening in the browser', () => {
    setup();
    const drop = createEvent.drop(document.body, { dataTransfer: { files: [], types: ['Files'] } });
    fireEvent(document.body, drop);
    expect(drop.defaultPrevented).toBe(true);
  });

  it('does nothing while disabled', async () => {
    const { root, input, onDrop, clickSpy } = setup(true);
    fireEvent.click(root.querySelector('[data-testid="inner-button"]') as HTMLElement);
    fireEvent.keyDown(root, { key: 'Enter' });
    fireEvent.change(input, { target: { files: [file('a.png', 'image/png')] } });
    fireEvent.drop(root, { dataTransfer: { files: [file('a.png', 'image/png')], types: ['Files'] } });
    await new Promise((resolve) => { setTimeout(resolve, 20); });
    expect(clickSpy).not.toHaveBeenCalled();
    expect(onDrop).not.toHaveBeenCalled();
    expect(input.disabled).toBe(true);
  });
});

describe('dropzone-lite type check', () => {
  // The package react-dropzone itself uses for the type check.
  type AttrAccept = { default: (f: File, accept: string) => boolean };
  const attrAccept = (jest.requireActual('attr-accept') as AttrAccept).default;

  it('matches react-dropzone for common files and accept values', () => {
    const files = [
      file('a.png', 'image/png'), file('a.PNG', 'IMAGE/PNG'), file('a.jpg', 'image/jpeg'), file('a.gif', 'image/gif'),
      file('a.webp', 'image/webp'), file('a.heic', ''), file('noext', ''), file('a.pdf', 'application/pdf'), file('a.svg', 'image/svg+xml'),
    ];
    const accepts = ['image/png,image/jpeg,image/jpg,image/gif', 'image/*', '.png,.JPG', 'image/png, .gif', ''];
    files.forEach((f) => accepts.forEach((accept) => {
      expect([f.name, f.type, accept, liteDropzone.isFileAccepted(f, accept || undefined)]).toEqual([f.name, f.type, accept, attrAccept(f, accept)]);
    }));
  });
});
