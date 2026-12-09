import * as realInput from '@heroui/input';
import { HeroUIProvider as RealProvider } from '@heroui/system';
import { act, createEvent, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';
import * as liteInput from './input';
import { HeroUIProvider as LiteProvider } from './system';

// The DOM that matters for the look and custom CSS: tags, data-slot / data-* state attributes and the class set.
const describeTree = (element: Element): unknown => ({
  tag: element.tagName,
  attrs: Array.from(element.attributes)
    .filter((attr) => (attr.name.startsWith('data-') || ['aria-label', 'type', 'placeholder'].includes(attr.name)))
    .map((attr) => `${attr.name}=${attr.value}`)
    .sort(),
  classes: (element.getAttribute('class') || '').split(/\s+/).filter(Boolean).sort(),
  children: Array.from(element.children).map(describeTree),
});

const renderTree = (node: JSX.Element): unknown => describeTree(render(node).container.firstElementChild as Element);

const END = <button type='button'>Send</button>;

describe('heroui-lite input matches @heroui/input', () => {
  // The chat composer's Input.
  it('Input size lg with a rounded-full wrapper and end content', () => {
    const props = { 'aria-label': 'Chat', 'placeholder': 'Type', 'size': 'lg' as const, 'classNames': { inputWrapper: 'rounded-full' }, 'endContent': END };
    expect(renderTree(<liteInput.Input value='' onChange={jest.fn()} {...props} />)).toEqual(renderTree(<realInput.Input value='' onChange={jest.fn()} {...props} />));
    expect(renderTree(<liteInput.Input value='hello' onChange={jest.fn()} {...props} />))
      .toEqual(renderTree(<realInput.Input value='hello' onChange={jest.fn()} {...props} />));
  });

  it('Input with default size and no end content', () => {
    expect(renderTree(<liteInput.Input aria-label='Chat' value='' onChange={jest.fn()} />))
      .toEqual(renderTree(<realInput.Input aria-label='Chat' value='' onChange={jest.fn()} />));
  });

  // The mic entry screen's Textarea (classes and attributes; the height is measured in a real browser only).
  it('Textarea with minRows 1 and end content', () => {
    const props = { 'aria-label': 'Chat', 'placeholder': 'Type', 'minRows': 1, 'endContent': END };
    const strip = (tree: any): unknown => JSON.parse(JSON.stringify(tree).replace(/"data-has-multiple-rows=true",?/g, ''));
    expect(strip(renderTree(<liteInput.Textarea value='' onChange={jest.fn()} {...props} />)))
      .toEqual(strip(renderTree(<realInput.Textarea value='' onChange={jest.fn()} {...props} />)));
  });
});

describe('heroui-lite input behaviour', () => {
  const setup = (): { input: HTMLInputElement; wrapper: HTMLElement; base: HTMLElement; onChange: jest.Mock; onKeyDown: jest.Mock } => {
    const onChange = jest.fn();
    const onKeyDown = jest.fn();
    const { container } = render(<liteInput.Input aria-label='Chat' value='' onChange={onChange} onKeyDown={onKeyDown} endContent={END} />);
    return {
      input: container.querySelector('input') as HTMLInputElement,
      wrapper: container.querySelector('[data-slot="input-wrapper"]') as HTMLElement,
      base: container.querySelector('[data-slot="base"]') as HTMLElement,
      onChange,
      onKeyDown,
    };
  };

  it('forwards the ref to the input element', () => {
    const ref = createRef<HTMLInputElement>();
    const { container } = render(<liteInput.Input ref={ref} aria-label='Chat' />);
    expect(ref.current).toBe(container.querySelector('input'));
  });

  it('passes typing and key presses through, with the native event', () => {
    const { input, onChange, onKeyDown } = setup();
    fireEvent.change(input, { target: { value: 'shoes' } });
    expect(onChange).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', shiftKey: true });
    expect(onKeyDown.mock.calls[0][0].nativeEvent.code).toBe('Enter');
    expect(onKeyDown.mock.calls[0][0].nativeEvent.shiftKey).toBe(true);
  });

  // E.g. Escape in the chat input must not reach the dialog around it (which closes on Escape).
  it.each([
    ['lite Input', liteInput.Input], ['real Input', realInput.Input], ['lite Textarea', liteInput.Textarea], ['real Textarea', realInput.Textarea],
  ] as const)('%s: a key event it handles doesn\'t reach the parent; without a handler it does', (_, Field) => {
    const parentKeyDown = jest.fn();
    const parentKeyUp = jest.fn();
    const fieldKeyDown = jest.fn();
    const renderField = (props: object): HTMLElement => render(
      <div onKeyDown={parentKeyDown} onKeyUp={parentKeyUp}><Field aria-label='Chat' {...props} /></div>,
    ).container.querySelector('input, textarea') as HTMLElement;

    const handled = renderField({ onKeyDown: fieldKeyDown, onKeyUp: jest.fn() });
    fireEvent.keyDown(handled, { key: 'Escape' });
    fireEvent.keyUp(handled, { key: 'Escape' });
    expect(fieldKeyDown).toHaveBeenCalledTimes(1);
    expect(parentKeyDown).not.toHaveBeenCalled();
    expect(parentKeyUp).not.toHaveBeenCalled();

    const unhandled = renderField({});
    fireEvent.keyDown(unhandled, { key: 'Escape' });
    expect(parentKeyDown).toHaveBeenCalledTimes(1);
  });

  it('focuses the input on a click on the box around it, but not on the end content', () => {
    const { input, wrapper } = setup();
    fireEvent.click(wrapper);
    expect(document.activeElement).toBe(input);
    act(() => input.blur());
    fireEvent.click(wrapper.querySelector('button') as HTMLElement);
    expect(document.activeElement).not.toBe(input);
  });

  it('shows the focus ring after keyboard use only', () => {
    const { input, base } = setup();
    fireEvent.pointerDown(document.body);
    act(() => input.focus());
    expect(base.getAttribute('data-focus')).toBe('true');
    expect(base.getAttribute('data-focus-visible')).toBeNull();
    act(() => input.blur());
    expect(base.getAttribute('data-focus')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => input.focus());
    expect(base.getAttribute('data-focus-visible')).toBe('true');
  });

  it('sets data-hover for a mouse but not for touch', () => {
    const { wrapper } = setup();
    // jsdom drops `pointerType` from pointer events, so set it on the event React listens to.
    const pointer = (type: 'pointerOver' | 'pointerOut', pointerType: string): void => {
      const event = createEvent[type](wrapper);
      Object.defineProperty(event, 'pointerType', { value: pointerType });
      fireEvent(wrapper, event);
    };
    pointer('pointerOver', 'touch');
    expect(wrapper.getAttribute('data-hover')).toBeNull();
    pointer('pointerOver', 'mouse');
    expect(wrapper.getAttribute('data-hover')).toBe('true');
    pointer('pointerOut', 'mouse');
    expect(wrapper.getAttribute('data-hover')).toBeNull();
  });

  it('tracks the value of an uncontrolled input', () => {
    const { container } = render(<liteInput.Input aria-label='Chat' placeholder='Type' />);
    const input = container.querySelector('input') as HTMLInputElement;
    const base = container.querySelector('[data-slot="base"]') as HTMLElement;
    expect(base.getAttribute('data-has-value')).toBeNull();
    expect(input.getAttribute('data-filled')).toBeNull();
    fireEvent.change(input, { target: { value: 'a' } });
    expect(base.getAttribute('data-has-value')).toBe('true');
    expect(input.getAttribute('data-filled')).toBe('true');
    expect(base.classList.contains('is-filled')).toBe(true);
  });

  it('sizes the textarea between minRows and maxRows', () => {
    // jsdom has no layout: give the hidden measuring textarea 20px per line (and no padding).
    const scrollHeight = jest.spyOn(HTMLTextAreaElement.prototype, 'scrollHeight', 'get')
      .mockImplementation(function measured(this: HTMLTextAreaElement) { return 20 * Math.max(1, this.value.split('\n').length); });
    const { container, rerender } = render(<liteInput.Textarea aria-label='Chat' value='' onChange={jest.fn()} minRows={1} maxRows={3} style={{ padding: 0 }} />);
    const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
    const wrapper = container.querySelector('[data-slot="input-wrapper"]') as HTMLElement;
    expect(textarea.style.height).toBe('20px');
    expect(wrapper.getAttribute('data-has-multiple-rows')).toBeNull();
    expect(textarea.getAttribute('data-hide-scroll')).toBe('true');
    rerender(<liteInput.Textarea aria-label='Chat' value={'a\nb'} onChange={jest.fn()} minRows={1} maxRows={3} style={{ padding: 0 }} />);
    expect(textarea.style.height).toBe('40px');
    expect(wrapper.getAttribute('data-has-multiple-rows')).toBe('true');
    rerender(<liteInput.Textarea aria-label='Chat' value={'a\nb\nc\nd\ne'} onChange={jest.fn()} minRows={1} maxRows={3} style={{ padding: 0 }} />);
    expect(textarea.style.height).toBe('60px');
    expect(textarea.getAttribute('data-hide-scroll')).toBeNull();
    scrollHeight.mockRestore();
  });
});

describe('heroui-lite HeroUIProvider', () => {
  it('renders the same container as the real provider', () => {
    const real = render(<RealProvider><span>child</span></RealProvider>).container.innerHTML;
    const lite = render(<LiteProvider><span>child</span></LiteProvider>).container.innerHTML;
    expect(lite).toBe(real);
  });
});
