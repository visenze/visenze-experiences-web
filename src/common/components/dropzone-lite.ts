/**
 * A small stand-in for the part of `react-dropzone` that FileDropzone uses: `useDropzone({ accept, onDrop, disabled })`
 * with `getRootProps` / `getInputProps`. The chatbot widgets are built with it instead of react-dropzone (webpack alias,
 * see webpack.lite.js), which drops react-dropzone and file-selector and saves ~15 KB gzip per bundle. FileDropzone keeps
 * importing `react-dropzone`.
 *
 * Mirrors react-dropzone 14's behaviour for its default options (multiple files, no size limits,
 * preventDropOnDocument): a click on the root (or Space / Enter on the focused root) opens the file picker; the hidden
 * input's own click doesn't bubble back to the root; drag over / drop are accepted; files are split into accepted and
 * rejected by the same type check as react-dropzone (`attr-accept`); while `disabled`, the root and input get no
 * handlers; dropping a file anywhere else on the page is prevented, so the browser doesn't navigate to it.
 * Not supported: folders in a drop (only the dropped files are read), `noClick` / `noDrag` / size / count options.
 */
import type { ChangeEvent, DragEvent, KeyboardEvent, MouseEvent } from 'react';
import { useEffect, useRef } from 'react';

export interface FileError {
  code: string;
  message: string;
}

export interface FileRejection {
  file: File;
  errors: FileError[];
}

type DropEvent = DragEvent<HTMLElement> | ChangeEvent<HTMLInputElement>;

export interface DropzoneOptions {
  accept?: Record<string, string[]>;
  onDrop?: (acceptedFiles: File[], fileRejections: FileRejection[], event: DropEvent) => void;
  disabled?: boolean;
}

type Handler<E> = ((event: E) => void) | undefined;
type Props = Record<string, any>;

const INPUT_STYLE = {
  border: 0,
  clip: 'rect(0, 0, 0, 0)',
  clipPath: 'inset(50%)',
  height: '1px',
  margin: '0 -1px -1px 0',
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  width: '1px',
  whiteSpace: 'nowrap',
};

const MIME_TYPE = /^[^/]+\/[^/]+$|^[^/]+\/\*$/;

// `accept` as an `<input accept>` value, as react-dropzone builds it.
export const toAcceptAttribute = (accept?: Record<string, string[]>): string | undefined => {
  if (!accept) {
    return undefined;
  }
  return Object.entries(accept)
    .flatMap(([mimeType, extensions]) => [mimeType, ...extensions])
    .filter((value) => MIME_TYPE.test(value) || value.startsWith('.'))
    .join(',');
};

// react-dropzone's type check (the `attr-accept` package).
export const isFileAccepted = (file: File, acceptAttribute?: string): boolean => {
  if (!acceptAttribute) {
    return true;
  }
  const fileName = (file.name || '').toLowerCase();
  const mimeType = (file.type || '').toLowerCase();
  const baseMimeType = mimeType.replace(/\/.*$/, '');
  return acceptAttribute.split(',').some((type) => {
    const validType = type.trim().toLowerCase();
    if (validType.startsWith('.')) {
      return fileName.endsWith(validType);
    }
    if (validType.endsWith('/*')) {
      return baseMimeType === validType.replace(/\/.*$/, '');
    }
    return mimeType === validType;
  });
};

const hasFiles = (event: DropEvent): boolean => {
  const { dataTransfer } = event as DragEvent<HTMLElement>;
  if (dataTransfer) {
    return Array.from(dataTransfer.types || []).some((type) => type === 'Files' || type === 'application/x-moz-file');
  }
  return !!(event.target as HTMLInputElement).files;
};

const getFiles = (event: DropEvent): File[] => {
  const { dataTransfer } = event as DragEvent<HTMLElement>;
  return Array.from((dataTransfer ? dataTransfer.files : (event.target as HTMLInputElement).files) || []);
};

const isPropagationStopped = (event: any): boolean => (typeof event.isPropagationStopped === 'function' ? event.isPropagationStopped() : !!event.cancelBubble);

// Calls the caller's handler first, then ours unless the caller stopped propagation (like react-dropzone).
const compose = <E>(own: (event: E) => void, theirs: Handler<E>) => (event: E): void => {
  theirs?.(event);
  if (!isPropagationStopped(event)) {
    own(event);
  }
};

export const useDropzone = ({ accept, onDrop, disabled = false }: DropzoneOptions = {}): {
  getRootProps: (props?: Props) => Props;
  getInputProps: (props?: Props) => Props;
  rootRef: { current: HTMLElement | null };
  inputRef: { current: HTMLInputElement | null };
  open: () => void;
} => {
  const rootRef = useRef<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const acceptAttribute = toAcceptAttribute(accept);

  // Stop the browser from opening a file dropped outside the dropzone.
  useEffect(() => {
    const onDocumentDragOver = (event: Event): void => event.preventDefault();
    const onDocumentDrop = (event: Event): void => {
      if (rootRef.current && rootRef.current.contains(event.target as Node)) {
        return;
      }
      event.preventDefault();
    };
    document.addEventListener('dragover', onDocumentDragOver, false);
    document.addEventListener('drop', onDocumentDrop, false);
    return (): void => {
      document.removeEventListener('dragover', onDocumentDragOver);
      document.removeEventListener('drop', onDocumentDrop);
    };
  }, []);

  const open = (): void => {
    if (inputRef.current) {
      // Cleared so that picking the same file again still fires `change`.
      (inputRef.current as { value: string | null }).value = null;
      inputRef.current.click();
    }
  };

  const handleFiles = (event: DropEvent): void => {
    if (!hasFiles(event)) {
      return;
    }
    const accepted: File[] = [];
    const rejected: FileRejection[] = [];
    getFiles(event).forEach((file) => {
      if (isFileAccepted(file, acceptAttribute)) {
        accepted.push(file);
      } else {
        rejected.push({ file, errors: [{ code: 'file-invalid-type', message: `File type must be one of ${acceptAttribute}` }] });
      }
    });
    onDrop?.(accepted, rejected, event);
  };

  const onRootKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (!rootRef.current || event.target !== rootRef.current) {
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      open();
    }
  };

  const onRootDragOver = (event: DragEvent<HTMLElement>): void => {
    event.preventDefault();
    if (hasFiles(event) && event.dataTransfer) {
      try {
        event.dataTransfer.dropEffect = 'copy';
      } catch {
        // Some browsers make dropEffect read-only during the event.
      }
    }
  };

  const onRootDrop = (event: DragEvent<HTMLElement>): void => {
    event.preventDefault();
    handleFiles(event);
  };

  const getRootProps = ({ onClick, onKeyDown, onDragEnter, onDragOver, onDrop: onRootDropProp, ...rest }: Props = {}): Props => ({
    role: 'presentation',
    ...(disabled ? {} : { tabIndex: 0 }),
    ...rest,
    ref: rootRef,
    onClick: disabled ? undefined : compose<MouseEvent<HTMLElement>>(open, onClick),
    onKeyDown: disabled ? undefined : compose(onRootKeyDown, onKeyDown),
    onDragEnter: disabled ? undefined : compose<DragEvent<HTMLElement>>((event) => event.preventDefault(), onDragEnter),
    onDragOver: disabled ? undefined : compose(onRootDragOver, onDragOver),
    onDrop: disabled ? undefined : compose(onRootDrop, onRootDropProp),
  });

  const getInputProps = ({ onChange, onClick, ...rest }: Props = {}): Props => ({
    accept: acceptAttribute,
    multiple: true,
    type: 'file',
    style: INPUT_STYLE,
    tabIndex: -1,
    ...rest,
    ref: inputRef,
    onChange: disabled ? undefined : compose<ChangeEvent<HTMLInputElement>>(handleFiles, onChange),
    onClick: disabled ? undefined : compose<MouseEvent<HTMLInputElement>>((event) => event.stopPropagation(), onClick),
  });

  return { getRootProps, getInputProps, rootRef, inputRef, open };
};
