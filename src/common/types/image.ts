export type SearchImage = ImageUrl | ImageFile | ImageDataUrl;

export type SearchImageOrPid = SearchImage | Pid;

/**
 * Product details shown above a user message in the chat (a "reference product" card), for messages that are
 * about a specific product. Purely presentational: it is not sent to the backend.
 */
export interface ProductReference {
  /** Product name shown in the card. */
  title?: string;
  /** Product image shown as a small thumbnail in the card. */
  imageUrl?: string;
  /** Overrides the card's label (default "About:") for this message only. */
  label?: string;
}

export interface Pid {
  pid: string;
  /** Optional details of the product, drawn above the message in the chat. */
  product?: ProductReference;
}

export interface ImageUrl {
  imgUrl: string;
}

export interface ImageFile {
  files: File[];
}

export interface ImageDataUrl {
  file: string;
}

export const isPid = (image: SearchImageOrPid): image is Pid => {
  return !!(image as Pid).pid;
};

export const isImageUrl = (image: SearchImage | SearchImageOrPid): image is ImageUrl => {
  return !!(image as ImageUrl).imgUrl;
};

export const isImageFile = (image: SearchImage | SearchImageOrPid): image is ImageFile => {
  return !!(image as ImageFile).files;
};

export const isImageDataUrl = (image: SearchImage | SearchImageOrPid): image is ImageDataUrl => {
  return !!(image as ImageDataUrl).file;
};

// Keeps only usable string fields. Returns undefined when there is nothing to show (no title and no image), so
// a malformed `product` can never produce an empty card.
export const normalizeProductReference = (product: unknown): ProductReference | undefined => {
  if (!product || typeof product !== 'object') {
    return undefined;
  }
  const pick = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value.trim() : undefined);
  const { title, imageUrl, label } = product as Record<string, unknown>;
  const normalized = { title: pick(title), imageUrl: pick(imageUrl), label: pick(label) };
  if (!normalized.title && !normalized.imageUrl) {
    return undefined;
  }
  return Object.fromEntries(Object.entries(normalized).filter(([, value]) => value !== undefined)) as ProductReference;
};
