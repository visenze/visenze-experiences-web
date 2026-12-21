/**
 * A small stand-in for the part of `@heroui/input` that the chat widgets use: `Input` and `Textarea` with `value`,
 * `placeholder`, `onChange`, `onKeyDown`, `startContent` / `endContent`, `size` ('md' | 'lg'), `classNames` and, for
 * `Textarea`, auto-growing between `minRows` and `maxRows`. The chatbot widgets are built with it instead of
 * `@heroui/input` (webpack alias, see webpack.lite.js), which drops React Aria from their bundles. Code keeps importing
 * `@heroui/input`.
 *
 * Renders the same elements, `data-slot`s, `data-*` state attributes and classes as HeroUI (default `variant`, `color`
 * and label placement), so the look and any custom CSS stay the same; `input.spec.tsx` compares both. Like HeroUI, the
 * focus ring only shows after keyboard use, and a click on the box around the field focuses the field. Like HeroUI (React
 * Aria), a key event handled by `onKeyDown` / `onKeyUp` doesn't reach the elements around the field (e.g. Escape in the
 * chat input doesn't close the dialog it is in).
 * Not supported: `label`, `description`, `errorMessage`, `isClearable`, `isInvalid` / validation, other variants, colors
 * and sizes. Plain `disabled` / `readOnly` are passed to the element.
 */
import { cn } from '@heroui/theme';
import type { ChangeEvent, FocusEvent, ForwardedRef, InputHTMLAttributes, PointerEvent, KeyboardEvent as ReactKeyboardEvent, ReactNode, TextareaHTMLAttributes } from 'react';
import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

type Slot = 'base' | 'mainWrapper' | 'inputWrapper' | 'innerWrapper' | 'input';

interface SharedProps {
  size?: 'md' | 'lg';
  classNames?: Partial<Record<Slot, string>>;
  startContent?: ReactNode;
  endContent?: ReactNode;
}

export type InputProps = SharedProps & Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>;
export type TextAreaProps = SharedProps & TextareaHTMLAttributes<HTMLTextAreaElement> & { minRows?: number; maxRows?: number };

// HeroUI's classes for the default variant ('flat'), color ('default') and label placement.
const BASE = 'group flex flex-col data-[hidden=true]:hidden w-full';
const BASE_SINGLE_LINE = {
  md: 'relative justify-end data-[has-label=true]:mt-[calc(theme(fontSize.small)_+_10px)]',
  lg: 'relative justify-end data-[has-label=true]:mt-[calc(theme(fontSize.small)_+_12px)]',
};
const MAIN_WRAPPER = 'h-full flex flex-col';
const INPUT_WRAPPER = 'relative w-full inline-flex tap-highlight-transparent flex-row items-center shadow-sm px-3 gap-3 bg-default-100 '
  + 'data-[hover=true]:bg-default-200 group-data-[focus=true]:bg-default-100 transition-background motion-reduce:transition-none !duration-150 '
  + 'outline-none group-data-[focus-visible=true]:z-10 group-data-[focus-visible=true]:ring-2 group-data-[focus-visible=true]:ring-focus '
  + 'group-data-[focus-visible=true]:ring-offset-2 group-data-[focus-visible=true]:ring-offset-background';
const INPUT_WRAPPER_SIZE = { md: 'h-10 min-h-10 rounded-medium', lg: 'h-12 min-h-12 rounded-large' };
const INPUT_WRAPPER_MULTILINE = '!h-auto py-2';
const INNER_WRAPPER = 'inline-flex w-full h-full box-border';
const INNER_WRAPPER_SINGLE_LINE = 'items-center';
const INNER_WRAPPER_MULTILINE = 'items-start group-data-[has-label=true]:items-start';
const INPUT = 'w-full font-normal bg-transparent !outline-none placeholder:text-foreground-500 focus-visible:outline-none '
  + 'data-[has-start-content=true]:ps-1.5 data-[has-end-content=true]:pe-1.5 file:cursor-pointer file:bg-transparent file:border-0 '
  + 'autofill:bg-transparent bg-clip-text group-data-[has-value=true]:text-default-foreground';
const INPUT_SIZE = { md: 'text-small', lg: 'text-medium' };
const INPUT_MULTILINE = 'resize-none data-[hide-scroll=true]:scrollbar-hide transition-height !duration-100 motion-reduce:transition-none pe-0';

const dataAttr = (condition: boolean): 'true' | undefined => (condition ? 'true' : undefined);

// Like React Aria: the focus ring shows unless the last interaction was a pointer (mouse / touch / pen).
let lastInteractionWasPointer = false;
let modalityListening = false;
const listenForModality = (): void => {
  if (modalityListening || typeof document === 'undefined') {
    return;
  }
  modalityListening = true;
  const onKey = (event: KeyboardEvent): void => {
    if (!event.metaKey && !event.altKey && !event.ctrlKey && !['Control', 'Shift', 'Meta'].includes(event.key)) {
      lastInteractionWasPointer = false;
    }
  };
  const onPointer = (): void => {
    lastInteractionWasPointer = true;
  };
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('keyup', onKey, true);
  document.addEventListener('pointerdown', onPointer, true);
  document.addEventListener('mousedown', onPointer, true);
};

function setRef<T>(ref: ForwardedRef<T>, value: T | null): void {
  if (typeof ref === 'function') {
    ref(value);
  } else if (ref) {
    ref.current = value;
  }
}

type FieldElement = HTMLInputElement | HTMLTextAreaElement;

// React Aria's `createEventHandler`: once the field's own handler has run, the event stops there (HeroUI widget code never
// calls its `continuePropagation`). No handler: the event isn't touched.
const stopAfter = <E extends FieldElement>(handler?: (event: ReactKeyboardEvent<E>) => void): ((event: ReactKeyboardEvent<E>) => void) | undefined => (
  handler && ((event): void => {
    handler(event);
    event.stopPropagation();
  })
);

interface FieldState<E extends FieldElement> {
  currentValue: string;
  fieldRef: { current: E | null };
  setFieldRef: (element: E | null) => void;
  baseProps: Record<string, unknown>;
  inputWrapperProps: Record<string, unknown>;
  innerWrapperProps: Record<string, unknown>;
  fieldProps: Record<string, unknown>;
}

// The state and props both components share (HeroUI's `useInput`).
const useField = <E extends FieldElement>(
  ref: ForwardedRef<E>,
  { size = 'md', classNames, startContent, endContent, value, defaultValue, placeholder, className, onFocus, onBlur, onChange, onKeyDown, onKeyUp }: SharedProps & {
    value?: unknown; defaultValue?: unknown; placeholder?: string; className?: string;
    onFocus?: (event: FocusEvent<E>) => void; onBlur?: (event: FocusEvent<E>) => void; onChange?: (event: ChangeEvent<E>) => void;
    onKeyDown?: (event: ReactKeyboardEvent<E>) => void; onKeyUp?: (event: ReactKeyboardEvent<E>) => void;
  },
  multiline: boolean,
): FieldState<E> => {
  const fieldRef = useRef<E | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [isFocusVisible, setIsFocusVisible] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [uncontrolledValue, setUncontrolledValue] = useState(String(defaultValue ?? ''));

  useEffect(listenForModality, []);

  const setFieldRef = useCallback((element: E | null): void => {
    fieldRef.current = element;
    setRef(ref, element);
  }, [ref]);

  const currentValue = value === undefined || value === null ? uncontrolledValue : String(value);
  const hasValue = currentValue !== '';
  const hasPlaceholder = !!placeholder;

  const focusField = (event: { currentTarget: EventTarget; target: EventTarget }): void => {
    if (event.currentTarget === event.target) {
      fieldRef.current?.focus();
    }
  };
  const onPointerEnter = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') {
      setIsHovered(true);
    }
  };

  return {
    currentValue,
    fieldRef,
    setFieldRef,
    baseProps: {
      'data-slot': 'base',
      'data-filled': dataAttr(hasValue || hasPlaceholder),
      'data-filled-within': dataAttr(hasValue || hasPlaceholder || isFocused),
      'data-focus-within': dataAttr(isFocused),
      'data-focus-visible': dataAttr(isFocusVisible),
      'data-focus': dataAttr(isFocused),
      'data-hover': dataAttr(isHovered),
      // HeroUI's rule: only an empty field showing its placeholder has no value.
      'data-has-value': dataAttr(hasValue || !hasPlaceholder),
      'className': cn(BASE, !multiline && BASE_SINGLE_LINE[size], classNames?.base, className, hasValue && 'is-filled'),
    },
    inputWrapperProps: {
      'data-slot': 'input-wrapper',
      'data-hover': dataAttr(isHovered),
      'data-focus-visible': dataAttr(isFocusVisible),
      'data-focus': dataAttr(isFocused),
      'className': cn(INPUT_WRAPPER, INPUT_WRAPPER_SIZE[size], multiline && INPUT_WRAPPER_MULTILINE, classNames?.inputWrapper, hasValue && 'is-filled'),
      'style': { cursor: 'text' },
      'onClick': focusField,
      'onPointerEnter': onPointerEnter,
      'onPointerLeave': (): void => setIsHovered(false),
    },
    innerWrapperProps: {
      'data-slot': 'inner-wrapper',
      'className': cn(INNER_WRAPPER, multiline ? INNER_WRAPPER_MULTILINE : INNER_WRAPPER_SINGLE_LINE, classNames?.innerWrapper),
      'onClick': focusField,
    },
    fieldProps: {
      'data-slot': 'input',
      'data-filled': dataAttr(hasValue),
      'data-filled-within': dataAttr(hasValue || isFocused),
      'data-has-start-content': dataAttr(!!startContent),
      'data-has-end-content': dataAttr(!!endContent),
      'className': cn(INPUT, INPUT_SIZE[size], multiline && INPUT_MULTILINE, classNames?.input, hasValue && 'is-filled'),
      placeholder,
      'onFocus': (event: FocusEvent<E>): void => {
        setIsFocused(true);
        setIsFocusVisible(!lastInteractionWasPointer);
        onFocus?.(event);
      },
      'onBlur': (event: FocusEvent<E>): void => {
        setIsFocused(false);
        setIsFocusVisible(false);
        onBlur?.(event);
      },
      'onChange': (event: ChangeEvent<E>): void => {
        if (value === undefined) {
          setUncontrolledValue(event.target.value);
        }
        onChange?.(event);
      },
      'onKeyDown': stopAfter(onKeyDown),
      'onKeyUp': stopAfter(onKeyUp),
    },
  };
};

export const Input = forwardRef<HTMLInputElement, InputProps>(({ size, classNames, startContent, endContent, className, type = 'text', ...rest }, ref) => {
  const { setFieldRef, baseProps, inputWrapperProps, innerWrapperProps, fieldProps } = useField<HTMLInputElement>(
    ref,
    { size, classNames, startContent, endContent, className, ...rest },
    false,
  );
  return (
    <div {...baseProps}>
      <div data-slot='main-wrapper' className={cn(MAIN_WRAPPER, classNames?.mainWrapper)}>
        <div {...inputWrapperProps}>
          <div {...innerWrapperProps}>
            {startContent}
            <input {...rest} {...fieldProps} type={type} ref={setFieldRef} />
            {endContent}
          </div>
        </div>
      </div>
    </div>
  );
});
Input.displayName = 'HeroUI.Input';

// Height of `value` in a hidden copy of the textarea (like react-textarea-autosize), so the visible one never shrinks
// to measure and its `transition-height` doesn't flicker.
let measuringTextarea: HTMLTextAreaElement | null = null;
const COPIED_STYLES = ['boxSizing', 'width', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'textTransform', 'textIndent',
  'wordBreak', 'overflowWrap', 'whiteSpace', 'tabSize', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'] as const;

const measureRows = (textarea: HTMLTextAreaElement, minRows: number, maxRows: number): { height: number; rowHeight: number } | undefined => {
  if (!measuringTextarea) {
    measuringTextarea = document.createElement('textarea');
    measuringTextarea.setAttribute('tabindex', '-1');
    measuringTextarea.setAttribute('aria-hidden', 'true');
  }
  if (!measuringTextarea.isConnected) {
    document.body.appendChild(measuringTextarea);
  }
  const computed = window.getComputedStyle(textarea);
  const copy = measuringTextarea;
  COPIED_STYLES.forEach((name) => {
    copy.style[name] = computed[name];
  });
  Object.assign(copy.style, {
    position: 'absolute', top: '0', right: '0', height: '0', minHeight: '0', maxHeight: 'none', overflow: 'hidden', visibility: 'hidden', zIndex: '-1000',
  });

  const isBorderBox = computed.boxSizing === 'border-box';
  const px = (value: string): number => parseFloat(value) || 0;
  const padding = px(computed.paddingTop) + px(computed.paddingBottom);
  const border = px(computed.borderTopWidth) + px(computed.borderBottomWidth);
  const extra = isBorderBox ? padding + border : 0;
  const inner = isBorderBox ? 0 : -padding;

  copy.value = textarea.value || textarea.placeholder || 'x';
  const contentHeight = copy.scrollHeight + inner;
  copy.value = 'x';
  const rowHeight = copy.scrollHeight + inner - (isBorderBox ? padding : 0);
  if (rowHeight <= 0) {
    // No layout (hidden, or not in a browser): keep the current height.
    return undefined;
  }
  const rowsHeight = Math.min(Math.max(contentHeight - (isBorderBox ? padding : 0), minRows * rowHeight), maxRows * rowHeight);
  return { height: rowsHeight + extra, rowHeight };
};

export const Textarea = forwardRef<HTMLTextAreaElement, TextAreaProps>(({
  size, classNames, startContent, endContent, className, minRows = 3, maxRows = 8, style, ...rest
}, ref) => {
  const { currentValue, fieldRef, setFieldRef, baseProps, inputWrapperProps, innerWrapperProps, fieldProps } = useField<HTMLTextAreaElement>(
    ref,
    { size, classNames, startContent, endContent, className, ...rest },
    true,
  );
  const [height, setHeight] = useState<number>();
  const [hasMultipleRows, setHasMultipleRows] = useState(minRows > 1);
  const [isLimitReached, setIsLimitReached] = useState(false);

  const resize = useCallback((): void => {
    const textarea = fieldRef.current;
    if (!textarea || typeof window === 'undefined') {
      return;
    }
    const measured = measureRows(textarea, minRows, maxRows);
    if (!measured) {
      return;
    }
    setHeight(measured.height);
    setHasMultipleRows(minRows > 1 || measured.height >= measured.rowHeight * 2);
    setIsLimitReached(maxRows > minRows && measured.height >= maxRows * measured.rowHeight);
  }, [fieldRef, minRows, maxRows]);

  useLayoutEffect(resize, [resize, currentValue]);

  useEffect(() => {
    window.addEventListener('resize', resize);
    return (): void => window.removeEventListener('resize', resize);
  }, [resize]);

  return (
    <div {...baseProps}>
      <div {...inputWrapperProps} data-has-multiple-rows={dataAttr(hasMultipleRows)}>
        <div {...innerWrapperProps}>
          {startContent}
          <textarea
            {...rest}
            {...fieldProps}
            data-hide-scroll={dataAttr(!isLimitReached)}
            style={{ ...style, ...(height === undefined ? {} : { height }) }}
            ref={setFieldRef}
          />
          {endContent}
        </div>
      </div>
    </div>
  );
});
Textarea.displayName = 'HeroUI.Textarea';
