import { cn } from '@heroui/theme';
import { type CSSProperties, type FC, memo, useState } from 'react';
import { useIntl } from 'react-intl';
import BotIcon from './BotIcon';
import { type LinkOptions, processMessageForDisplay } from './message-formatting';
import ProductGrid from './ProductGrid';
import type { Chat } from './use-chat';
import useChatLinkClick from './use-chat-link-click';
import { FOCUS_VISIBLE_CLASSES } from '../../constants';
import UserIcon from '../../icons/UserIcon';
import { isImageDataUrl, isImageUrl, type ProductReference, type SearchImageOrPid } from '../../types/image';
import type { ProductScrollerConfig } from '../../utils';
import ChatAddToCartOptions from '../add-to-cart-options/ChatAddToCartOptions';

interface ChatRowProps {
  chat: Chat;
  focusedProductId: string | null;
  streamingRequestId: string;
  wishlistPids: string[];
  setIsInWishlist: (pid: string, isInWishlist: boolean) => void;
  pwPrefix: string;
  productDisplayMode: 'grid' | 'hint';
  activeRequestId: string | null;
  onSelectTurn?: (requestId: string) => void;
  productGridClasses: string;
  productGridCssConfig: CSSProperties;
  imageClasses?: string;
  productScroller?: ProductScrollerConfig;
  linkOptions: LinkOptions;
  // Applied to a failed-reply message's bubble (chat.error), on top of the normal bubble style.
  errorBubbleStyle?: CSSProperties;
  // Appearance of the reference-product card (customizations.chatbot.productReference). Unset means defaults.
  productReferenceDisplay?: ProductReferenceDisplay;
}

export interface ProductReferenceDisplay {
  show: boolean;
  label?: string;
  style?: CSSProperties;
}

const getFile = (image: SearchImageOrPid | undefined): string => {
  if (!image) {
    return '';
  }
  if (isImageDataUrl(image)) {
    return image.file;
  }
  if (isImageUrl(image)) {
    return image.imgUrl;
  }
  return '';
};

// The reference-product card above a user message (see `Pid.product`). A product image that fails to load (broken or
// expired URL) is dropped instead of showing the browser's broken-image icon; without a title the card goes with it.
const ProductReferenceCard: FC<{ reference: ProductReference; display?: ProductReferenceDisplay }> = ({ reference, display }) => {
  const intl = useIntl();
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = imageFailed ? undefined : reference.imageUrl;
  if (!imageUrl && !reference.title) {
    return null;
  }
  return (
    <div
      className='mb-2 flex min-w-0 items-center gap-2 rounded-md bg-white/15 p-1.5 dark:bg-black/10'
      style={display?.style}
      data-testid='wigmix-product-reference'
    >
      {imageUrl && (
        <img
          src={imageUrl}
          // The title is read next to it; an image-only card has nothing else to describe the product.
          alt={reference.title ? '' : intl.formatMessage({ id: 'productReferenceImageAlt', defaultMessage: 'Product image' })}
          loading='lazy'
          className='size-10 shrink-0 rounded object-cover'
          onError={() => setImageFailed(true)}
        />
      )}
      <span className='min-w-0 text-xs leading-snug'>
        <span className='font-semibold'>
          {reference.label || display?.label || intl.formatMessage({ id: 'productReferenceLabel', defaultMessage: 'About:' })}
        </span>
        {reference.title && <span className='line-clamp-2 break-words'> {reference.title}</span>}
      </span>
    </div>
  );
};

// One turn of the conversation (a user message, bot reply, or product results). Split out of
// ChatWindow and memoized so historical turns skip re-rendering while an in-progress reply
// streams in — without this, every past turn (including re-running processMessageForDisplay's
// regex chain on unchanged text) redid its work on every single streamed token, since ChatWindow
// itself must re-render each token as `latestMessage` changes.
const ChatRow: FC<ChatRowProps> = ({
  chat, focusedProductId, streamingRequestId, wishlistPids, setIsInWishlist, pwPrefix,
  productDisplayMode, activeRequestId, onSelectTurn, productGridClasses, productGridCssConfig,
  imageClasses, productScroller, linkOptions, errorBubbleStyle, productReferenceDisplay,
}) => {
  const intl = useIntl();
  const onChatLinkClick = useChatLinkClick();

  return (
    <div className={cn(
        'w-full flex flex-col',
        chat.author === 'user' ? 'items-end' : '',
    )}>
      {chat.author === 'user' && chat.image && (
        <div className='flex gap-1 max-w-9/10'>
          <div className='mb-2 w-fit rounded-lg'>
            <img
              alt={intl.formatMessage({ id: 'a11yUploadedImage' })}
              className='max-w-full h-auto rounded-lg shadow-sm border border-neutral-200 dark:border-neutral-700'
              style={{ maxHeight: '200px' }}
              src={getFile(chat.image)}
            />
          </div>
          <div className='size-8 rounded-full flex items-center justify-center flex-shrink-0
            bg-gray-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100'>
            <UserIcon className='size-6' />
          </div>
        </div>
      )}
      {chat.author === 'user' && chat.messages.map((message, cidx) => (
        <div
          className='flex min-w-0 gap-1 max-w-9/10'
          key={`chat-user-message-${cidx}`}>
          <div
            className='mb-2 min-w-0 break-words bg-sky-900 dark:bg-sky-100 p-2 text-sm text-white dark:text-neutral-800
              rounded-lg border border-neutral-100 dark:border-neutral-800'
          >
            {cidx === 0 && chat.productReference && productReferenceDisplay?.show !== false && (
              <ProductReferenceCard reference={chat.productReference} display={productReferenceDisplay} />
            )}
            {message}
          </div>
          <div className='size-8 rounded-full flex items-center justify-center flex-shrink-0
            bg-gray-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100'>
            <UserIcon className='size-6' />
          </div>
        </div>
      ))}
      {chat.author === 'bot' && chat.messages.map((message, cidx) => (
        <div
          className='flex min-w-0 gap-1 max-w-9/10'
          key={`chat-bot-message-${cidx}`}>
          <BotIcon />
          <div
            className='mb-2 min-w-0 break-words bg-gray-100 dark:bg-neutral-800 p-2 text-sm
              text-neutral-900 dark:text-neutral-100 rounded-lg border border-neutral-100 dark:border-neutral-800'
            style={chat.error ? errorBubbleStyle : undefined}
            onClick={onChatLinkClick}
            dangerouslySetInnerHTML={{
              __html: processMessageForDisplay(message, linkOptions),
            }}
          />
        </div>
      ))}
      {chat.author === 'products' && (
        productDisplayMode === 'hint' ? (
          <button
            type='button'
            onClick={() => onSelectTurn?.(chat.requestId)}
            className={cn(
                'w-fit text-left text-sm underline decoration-dotted cursor-pointer bg-transparent border-0 p-0',
                chat.requestId === activeRequestId ? 'font-semibold text-blue-900 dark:text-blue-50' : 'text-neutral-600 dark:text-neutral-400',
                FOCUS_VISIBLE_CLASSES,
            )}
          >
            {intl.formatMessage({ id: 'hintResultsShown' }, { count: (chat.products || []).length })}
          </button>
        ) : (
          <ProductGrid
            products={chat.products || []}
            requestId={chat.requestId}
            focusedProductId={focusedProductId}
            focusedRequestId={streamingRequestId}
            wishlistPids={wishlistPids}
            setIsInWishlist={setIsInWishlist}
            pwPrefix={pwPrefix}
            imageClasses={imageClasses}
            className={productScroller ? 'w-full' : cn('grid', productGridClasses)}
            scroller={productScroller}
            style={productGridCssConfig}
          />
        )
      )}
      {chat.author === 'options' && (
        <ChatAddToCartOptions entry={chat} />
      )}
    </div>
  );
};

export default memo(ChatRow);
