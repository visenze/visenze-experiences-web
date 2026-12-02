import { Skeleton } from '@heroui/skeleton';
import { cn } from '@heroui/theme';
import { type CSSProperties, type FC, useContext, useEffect, useMemo, useState } from 'react';
import { useIntl } from 'react-intl';
import AddToCartButton from './AddToCartButton';
import { isPlainPrimaryClick, runOnNavigate } from '../../client/navigation';
import ResultLogicImpl from '../../client/result-logic';
import { DEFAULT_CURRENCY, DEFAULT_LOCALE } from '../../default-configs';
import CartIcon from '../../icons/CartIcon';
import CustomizableIcon from '../../icons/CustomizableIcon';
import EllipsisHorizontalIcon from '../../icons/EllipsisHorizontalIcon';
import HeartFilledIcon from '../../icons/HeartFilledIcon';
import HeartIcon from '../../icons/HeartIcon';
import MagnifyingGlassIcon from '../../icons/MagnifyingGlassIcon';
import { getCurrencyFormatter } from '../../locales/locale';
import { WidgetDataContext } from '../../types/contexts';
import type { SearchImageOrPid } from '../../types/image';
import type { ProcessedProduct } from '../../types/product';
import { Actions } from '../../types/tracking-constants';
import type { WidgetConfig } from '../../wigmix-core';
import {
  getOptionsProductTitle, resolveOptionFields,
} from '../add-to-cart-options/add-to-cart-options';
import AddToCartOptionsModal from '../add-to-cart-options/AddToCartOptionsModal';
import AddToCartOptionsPanel from '../add-to-cart-options/AddToCartOptionsPanel';
import useAddToCart from '../add-to-cart-options/use-add-to-cart';
import { useDockedNavigationMode } from '../docked-panel/docked-navigation';

interface ProductCardProps {
  result: ProcessedProduct;
  index: number;
  isRecommendation: boolean;
  onFindSimilar?: (data: SearchImageOrPid) => void;
  hasFindSimilar: boolean;
  pwPrefix: string;
  imageClasses?: string;
  metadata: Record<string, any>;
  isInWishlist: boolean;
  setIsInWishlist: (pid: string, isInWishlist: boolean) => void;
  skipViewTracking?: boolean;
  /** Set to `lazy` to defer loading of the product image until it is near the viewport. */
  imageLoading?: 'lazy';
  onProductViewed?: (productId: string) => void;
}

const currencyFormatterFactory = (
    languageSettings: WidgetConfig['languageSettings'],
    customizations: WidgetConfig['customizations'],
    hideDecimal: boolean,
    currencyFromProduct?: string,
): Intl.NumberFormat => getCurrencyFormatter(
    languageSettings?.locale || customizations.localization?.defaultLocale || DEFAULT_LOCALE,
    currencyFromProduct || languageSettings?.currency || customizations.localization?.defaultCurrency || DEFAULT_CURRENCY,
    hideDecimal,
);

const getProductTitle = (
    customizations: WidgetConfig['customizations'],
    productDetails: WidgetConfig['displaySettings']['productDetails'],
    result: ProcessedProduct,
): string => {
  if (!customizations.productCard?.title || !customizations.productCard.title.show) {
    return '';
  }
  const titleField = productDetails[customizations.productCard.title.fieldSource || 'title'];
  return result[titleField] || '';
};

const getProductSecondaryTitle = (
    customizations: WidgetConfig['customizations'],
    productDetails: WidgetConfig['displaySettings']['productDetails'],
    result: ProcessedProduct,
): string => {
  if (!customizations.productCard?.secondaryTitle || !customizations.productCard.secondaryTitle.show) {
    return '';
  }
  const secondaryTitleField = productDetails[customizations.productCard.secondaryTitle.fieldSource || 'brand'];
  return result[secondaryTitleField] || '';
};

const getPrice = (
    customizations: WidgetConfig['customizations'],
    languageSettings: WidgetConfig['languageSettings'],
    productDetails: WidgetConfig['displaySettings']['productDetails'],
    result: ProcessedProduct,
): string => {
  if (result[productDetails['price']]) {
    const priceNumber = +result[productDetails['price']].value;
    const currencyFormatter = currencyFormatterFactory(
        languageSettings,
        customizations,
        !!customizations.productCard?.price.hideDecimal,
        result[productDetails['price']].currency,
    );
    return currencyFormatter.format(priceNumber);
  }
  return '';
};

const getOriginalPrice = (
    customizations: WidgetConfig['customizations'],
    languageSettings: WidgetConfig['languageSettings'],
    productDetails: WidgetConfig['displaySettings']['productDetails'],
    result: ProcessedProduct,
): string => {
  if (result[productDetails['original_price']]) {
    const priceNumber = +result[productDetails['original_price']].value;
    if (priceNumber === 0) {
      return '';
    }
    const currencyFormatter = currencyFormatterFactory(
        languageSettings,
        customizations,
        !!customizations.productCard?.originalPrice.hideDecimal,
        result[productDetails['original_price']].currency,
    );
    return currencyFormatter.format(priceNumber);
  }
  return '';
};

const getDiscount = (
    customizations: WidgetConfig['customizations'],
    languageSettings: WidgetConfig['languageSettings'],
    productDetails: WidgetConfig['displaySettings']['productDetails'],
    result: ProcessedProduct,
): string => {
  const priceValue = result[productDetails['price']] ? +result[productDetails['price']].value : 0;
  const originalPriceValue = result[productDetails['original_price']] ? +result[productDetails['original_price']].value : 0;
  if (!priceValue || !originalPriceValue || priceValue >= originalPriceValue) {
    return '';
  }
  const rounding = customizations.productCard?.discount?.rounding || 1;
  if (customizations.productCard?.discount?.showPercentage) {
    return `${Math.round((100 * (originalPriceValue - priceValue)) / originalPriceValue / rounding) * rounding}%`;
  }
  const currencyFormatter = currencyFormatterFactory(
      languageSettings,
      customizations,
      false,
      result[productDetails['original_price']].currency,
  );
  return currencyFormatter.format(Math.round((originalPriceValue - priceValue) / rounding) * rounding);
};

const getProductUrlWithTrackingParams = (
    productUrl: string | null | undefined,
    trackingMeta: Record<string, any>,
    isRecommendation: boolean,
): string => {
  if (!productUrl) {
    return '';
  }
  const url = new URL(String(productUrl));
  // For recommendation widgets, we set the query ID, product ID, and position in the URL.
  // This allows other recommendation widgets on the page to use these values as the source for their tracking events.
  if (isRecommendation) {
    url.searchParams.set('vsFromReqId', trackingMeta['queryId']);
    url.searchParams.set('vsFromPid', trackingMeta['pid']);
    url.searchParams.set('vsFromPos', trackingMeta['pos']);
  }
  return url.toString();
};

const ProductCard: FC<ProductCardProps> = ({
  result,
  index,
  isRecommendation,
  onFindSimilar,
  hasFindSimilar,
  pwPrefix,
  imageClasses,
  metadata,
  isInWishlist,
  setIsInWishlist,
  skipViewTracking = false,
  imageLoading,
  onProductViewed = (): void => {},
}) => {
  const { widgetClient, widgetConfig, darkMode } = useContext(WidgetDataContext);
  const { displaySettings, callbacks, customizations, languageSettings } = widgetConfig;
  const { productDetails } = displaySettings;
  const { onProductClick, onNavigate, onAddToWishlistToggle, onAddToCartToggle } = callbacks;
  const navigationMode = useDockedNavigationMode();
  const [isLoading, setIsLoading] = useState(true);
  const [isAddingToWishlist, setIsAddingToWishlist] = useState(false);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [isAddToCartOptionsOpen, setIsAddToCartOptionsOpen] = useState(false);
  const addToCart = useAddToCart();
  const addToCartOptions = customizations.productCard?.addToCart?.options;
  const addToCartOptionFields = useMemo(
    () => resolveOptionFields(result, productDetails, addToCartOptions),
    [result, productDetails, addToCartOptions],
  );
  const openLinksInNewTab = customizations.productCard?.openLinksInNewTab || navigationMode === 'newtab';
  const [targetRef, setTargetRef] = useState<HTMLAnchorElement | null>(null);
  const intl = useIntl();
  const { productTrackingMeta, onClick } = ResultLogicImpl({
    displaySettings,
    widgetClient,
    trackingMeta: metadata,
    index,
    onProductClick,
    // Cards set to open in a new tab are left to the browser: handing them to a router would navigate this tab instead.
    navigate: navigationMode === 'callback' && onNavigate && !customizations.productCard?.openLinksInNewTab
      ? (event, url, product, trackingMeta): boolean => isPlainPrimaryClick(event)
        && runOnNavigate(onNavigate, { url, source: 'product-card', product, trackingMeta, event })
      : undefined,
    result,
  });

  // Send Product View tracking event when the product is in view
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          if (productTrackingMeta && !skipViewTracking) {
            widgetClient.sendEvent(Actions.PRODUCT_VIEW, productTrackingMeta);
            onProductViewed(result.product_id);
          }
        }
      });
    }, {
      root: null,
      threshold: 0.8,
    });

    if (targetRef) {
      observer.observe(targetRef);
    }

    // Clean up observer when the component unmounts
    return (): void => {
      observer.disconnect();
    };
  }, [targetRef, skipViewTracking]);

  const createFindSimilarPositionClasses = (): string => {
    const position = customizations.productCard?.findSimilar?.position || 'bottom_right';
    switch (position) {
      case 'bottom_left':
        return 'bottom-3 left-3';
      case 'bottom_right':
        return 'bottom-3 right-3';
      case 'top_left':
        return 'top-3 left-3';
      case 'top_right':
        return 'top-3 right-3';
      default:
        return '';
    }
  };

  const createWishListPositionClasses = (): string => {
    const position = customizations.productCard?.addToWishlist?.position || 'bottom_right';
    switch (position) {
      case 'bottom_left':
        return 'bottom-3 left-3';
      case 'bottom_right':
        return 'bottom-3 right-3';
      case 'top_left':
        return 'top-3 left-3';
      case 'top_right':
        return 'top-3 right-3';
      default:
        return '';
    }
  };

  const getProductPriceColorStyle = (): CSSProperties => {
    const cssConfig = {} as CSSProperties;
    if (!darkMode && customizations.productCard?.price?.fontColor) {
      cssConfig.color = customizations.productCard.price.fontColor;
    } else if (darkMode && customizations.productCard?.price?.fontColorDark) {
      cssConfig.color = customizations.productCard.price.fontColorDark;
    }
    return cssConfig;
  };

  const getProductOriginalPriceColorStyle = (): CSSProperties => {
    const cssConfig = {} as CSSProperties;
    if (!darkMode && customizations.productCard?.originalPrice?.fontColor) {
      cssConfig.color = customizations.productCard.originalPrice.fontColor;
    } else if (darkMode && customizations.productCard?.originalPrice?.fontColorDark) {
      cssConfig.color = customizations.productCard.originalPrice.fontColorDark;
    }
    return cssConfig;
  };

  const getProductDiscountColorStyle = (): CSSProperties => {
    const cssConfig = {} as CSSProperties;
    if (!darkMode && customizations.productCard?.discount?.fontColor) {
      cssConfig.color = customizations.productCard.discount.fontColor;
    } else if (darkMode && customizations.productCard?.discount?.fontColorDark) {
      cssConfig.color = customizations.productCard.discount.fontColorDark;
    }
    return cssConfig;
  };

  const getMainImageToDisplay = (): string => {
    const imageSrc = customizations.productCard?.images?.mainImage || 'main';
    const mainImageUrl = result.im_url;
    switch (imageSrc) {
      case 'main':
        return mainImageUrl;
      case 'best_product': {
        const bestProductImage = result.best_images?.find((bestImage) => bestImage.type === 'product')?.url;
        return bestProductImage || mainImageUrl;
      }
      case 'best_outfit': {
        const bestOutfitImage = result.best_images?.find((bestImage) => bestImage.type === 'outfit')?.url;
        return bestOutfitImage || mainImageUrl;
      }
      default: // should not be reachable
        return mainImageUrl;
    }
  };

  const getHoverImageToDisplay = (mainImageUrl: string): string => {
    const imageSrc = customizations.productCard?.images?.hoverImage || 'none';
    if (imageSrc === 'none') {
      return mainImageUrl;
    }
    const addImageUrl = result['additional_image_url']?.length
        ? result['additional_image_url'][0]
        : mainImageUrl;
    switch (imageSrc) {
      case 'best_product': {
        const bestProductImage = result.best_images?.find((bestImage) => bestImage.type === 'product')?.url;
        if (bestProductImage && bestProductImage !== mainImageUrl) {
          return bestProductImage;
        }
        return addImageUrl;
      }
      case 'best_outfit': {
        const bestOutfitImage = result.best_images?.find((bestImage) => bestImage.type === 'outfit')?.url;
        if (bestOutfitImage && bestOutfitImage !== mainImageUrl) {
          return bestOutfitImage;
        }
        return addImageUrl;
      }
      case 'additional':
        return addImageUrl;
      default: // should not be reachable
        return addImageUrl;
    }
  };

  const originalPrice = getOriginalPrice(customizations, languageSettings, productDetails, result);
  const price = getPrice(customizations, languageSettings, productDetails, result);
  const discount = getDiscount(customizations, languageSettings, productDetails, result);
  const productTitle = getProductTitle(customizations, productDetails, result);
  const productSecondaryTitle = getProductSecondaryTitle(customizations, productDetails, result);
  const showPrice = !!customizations.productCard?.price?.show;
  const showOriginalPrice = showPrice && !!customizations.productCard?.originalPrice?.show;
  const showDiscount = showPrice && !!customizations.productCard?.discount?.show;
  // Describe the image for screen readers; falls back to the secondary title when the primary title is hidden.
  const productImageAlt = productTitle || productSecondaryTitle;
  const hasVisibleLinkText = !!(
    productTitle
      || productSecondaryTitle
      || (showPrice && price)
      || (showOriginalPrice && originalPrice)
      || (showDiscount && discount)
  );
  // Guarantee the product link always has an accessible name. When it already exposes rendered text
  // let the link name derive from that content; otherwise supply a fallback.
  const productLinkAriaLabel = hasVisibleLinkText
      ? undefined
      : intl.formatMessage({ id: 'a11yViewProduct', defaultMessage: 'View product' });
  const productUrl = getProductUrlWithTrackingParams(result[productDetails['product_url']], productTrackingMeta, isRecommendation);
  const mainImageUrl = getMainImageToDisplay();
  const hoverImageUrl = getHoverImageToDisplay(mainImageUrl);
  const cardLayout = customizations.productCard?.layout;
  const isInlineDetails = cardLayout?.details === 'inline';
  // Cards that configure a layout don't render an empty secondary title line; the default card keeps its markup.
  const showSecondaryTitle = !cardLayout || !!productSecondaryTitle;
  const wishlistIconConfig = isInWishlist
      ? customizations.productCard?.addToWishlist?.iconActive
      : customizations.productCard?.addToWishlist?.iconInactive;

  const titleNode = (
    <span className={isInlineDetails ? 'wigmix-product-card-title line-clamp-2' : 'wigmix-product-card-title line-clamp-1'}>
      {productTitle}
    </span>
  );
  const secondaryTitleNode = (
    <span className='wigmix-product-card-secondary-title line-clamp-1'>
      {productSecondaryTitle}
    </span>
  );
  const priceRowNode = (
  <div className={cn('wigmix-product-card-price-row flex flex-wrap items-center gap-1', isInlineDetails && 'md:shrink-0 md:justify-end')}>
            {
              originalPrice && originalPrice !== price
                ? (
                  <>
                    {showPrice && customizations.productCard?.originalPrice?.position === 'AFTER' && (
                      <span className='wigmix-product-card-price' style={getProductPriceColorStyle()}>
                        {intl.formatMessage({ id: 'price' }).replace('{price}', price)}
                      </span>
                    )}
                    {showOriginalPrice && (
                      <span className={cn(
                          'wigmix-product-card-original-price',
                          customizations.productCard?.originalPrice?.strikethrough ? 'line-through' : '',
                      )}
                            style={getProductOriginalPriceColorStyle()}>
                        {intl.formatMessage({ id: 'originalPrice' }).replace('{originalPrice}', originalPrice)}
                      </span>
                    )}
                    {showPrice && customizations.productCard?.originalPrice?.position === 'BEFORE' && (
                      <span className='wigmix-product-card-price' style={getProductPriceColorStyle()}>
                        {intl.formatMessage({ id: 'price' }).replace('{price}', price)}
                      </span>
                    )}
                    {showDiscount && (
                      <span className='wigmix-product-card-discount' style={getProductDiscountColorStyle()}>
                        {intl.formatMessage({ id: 'discount' }).replace('{discount}', discount)}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    {showPrice && (
                      <span className='wigmix-product-card-price'>
                        {intl.formatMessage({ id: 'price' }).replace('{price}', price)}
                      </span>
                    )}
                  </>
                )
            }
          </div>
  );

  return (
    <div className='wigmix-product-card'>
      <a className='cursor-pointer'
         aria-label={productLinkAriaLabel}
         ref={(r) => {
           if (r) {
             setTargetRef(r);
           }
         }}
         href={productUrl}
         target={openLinksInNewTab ? '_blank' : ''}
         rel={openLinksInNewTab ? 'noopener noreferrer' : ''}
         onClick={(event) => onClick(event, productUrl)}
         data-pw={`${pwPrefix}-product-result-card-${index + 1}`}
         data-testid='wigmix-product-card-anchor'>
        <div className='wigmix-product-card-image-container'>
          <div className='relative flex justify-center'>
            {isLoading && (
                <Skeleton className={cn(
                            `wigmix-product-card-image size-full ${imageClasses || ''}`,
                            customizations.productCard?.imageAspectRatio ? '' : 'aspect-square',
                          )}
                          style={{ aspectRatio: customizations.productCard?.imageAspectRatio || '' }}/>
            )}
            <img className={cn(
                   `wigmix-product-card-image object-cover ${imageClasses || ''}`,
                   customizations.productCard?.imageAspectRatio ? '' : 'aspect-square',
                 )}
                 src={mainImageUrl} alt={productImageAlt}
                 loading={imageLoading}
                 style={{ aspectRatio: customizations.productCard?.imageAspectRatio || '' }}
                 onLoad={() => {
                   setIsLoading(false);
                 }}
                 data-pw={`${pwPrefix}-product-result-card-image-${index + 1}`}
                 data-testid='wigmix-product-card-image'
                 onPointerEnter={(event) => {
                   event.currentTarget.src = hoverImageUrl;
                 }}
                 onPointerOut={(event) => {
                   event.currentTarget.src = mainImageUrl;
                 }}
            />
            {!isLoading && customizations.productCard?.addToWishlist?.enable && (
              <button
                className={`wigmix-wishlist-button absolute ${createWishListPositionClasses()} z-5 rounded-full bg-white p-1 hover:opacity-90`}
                onClick={async (event) => {
                  event.preventDefault();
                  event.stopPropagation();

                  if (onAddToWishlistToggle) {
                    setIsAddingToWishlist(true);
                    const isToggleSuccess = await onAddToWishlistToggle(!isInWishlist, result.product_id, result);
                    if (isToggleSuccess) {
                      setIsInWishlist(result.product_id, !isInWishlist);
                    }
                    setIsAddingToWishlist(false);
                  }
                }}
                style={{
                  backgroundColor: darkMode
                    ? (wishlistIconConfig?.backgroundColorDark || '')
                    : (wishlistIconConfig?.backgroundColor || ''),
                }}
                aria-label={intl.formatMessage({
                  id: isInWishlist ? 'a11yRemoveFromWishlist' : 'a11yAddToWishlist',
                  defaultMessage: isInWishlist ? 'Remove from wishlist' : 'Add to wishlist',
                })}
                data-pw={`${pwPrefix}-wishlist-button`}
                data-testid='wigmix-wishlist-button'
              >
                {isAddingToWishlist ? (
                  <EllipsisHorizontalIcon />
                ) : (
                  <>
                    {wishlistIconConfig?.url ? (
                      <CustomizableIcon
                        height={20}
                        width={20}
                        className='wigmix-wishlist-icon custom'
                        url={wishlistIconConfig?.url}
                        color={darkMode
                          ? (wishlistIconConfig?.colorDark || '')
                          : (wishlistIconConfig?.color || '')}
                      />
                    ) : (
                      <>
                        {isInWishlist ? (
                          <HeartFilledIcon
                              className='wigmix-wishlist-icon default size-5'
                              color={darkMode
                                  ? (customizations.productCard?.addToWishlist?.iconActive?.colorDark || '')
                                  : (customizations.productCard?.addToWishlist?.iconActive?.color || '')}
                          />
                        ) : (
                          <HeartIcon
                              className='wigmix-wishlist-icon default size-5'
                              color={darkMode
                                  ? (customizations.productCard?.addToWishlist?.iconInactive?.colorDark || '')
                                  : (customizations.productCard?.addToWishlist?.iconInactive?.color || '')}
                          />
                        )}
                      </>
                    )}
                  </>
                )}
              </button>
            )}
            {hasFindSimilar && !isLoading && customizations.productCard?.findSimilar?.enable && (
                <button
                    className={`wigmix-find-similar-button absolute ${createFindSimilarPositionClasses()} z-5 rounded-full bg-white p-1 hover:opacity-90`}
                    onClick={(event) => {
                      if (onFindSimilar) {
                        event.preventDefault();
                        event.stopPropagation();
                        onFindSimilar({ imgUrl: result.im_url, pid: result.product_id });
                      }
                    }}
                    style={{
                      backgroundColor: darkMode
                          ? (customizations.productCard?.findSimilar?.icon?.backgroundColorDark || '')
                          : (customizations.productCard?.findSimilar?.icon?.backgroundColor || ''),
                    }}
                    aria-label={intl.formatMessage({ id: 'a11yFindSimilarProducts', defaultMessage: 'Find similar products' })}
                    data-pw={`${pwPrefix}-find-similar-button`}
                    data-testid='wigmix-find-similar-button'
                >
                  {customizations.productCard?.findSimilar?.icon?.url ? (
                      <CustomizableIcon
                          height={20}
                          width={20}
                          className='wigmix-find-similar-icon custom'
                          url={customizations.productCard.findSimilar.icon.url}
                          color={darkMode
                              ? (customizations.productCard.findSimilar.icon.colorDark || '')
                              : (customizations.productCard.findSimilar.icon.color || '')}
                      />
                  ) : (
                      <MagnifyingGlassIcon
                          className='wigmix-find-similar-icon default size-5'
                          color={darkMode
                              ? (customizations.productCard?.findSimilar?.icon?.colorDark || '')
                              : (customizations.productCard?.findSimilar?.icon?.color || '')}
                      />
                  )}
                </button>
            )}
          </div>
        </div>
        <div className={cn(
          'wigmix-product-card-details pt-2',
          isInlineDetails && 'flex flex-col gap-1 pt-3 md:flex-row md:items-start md:justify-between md:gap-2',
          cardLayout?.uppercase && 'uppercase',
        )}>
          {isInlineDetails ? (
            <>
              <div className='min-w-0'>
                {titleNode}
                {showSecondaryTitle && secondaryTitleNode}
              </div>
              {priceRowNode}
            </>
          ) : (
            <>
              {titleNode}
              {showSecondaryTitle && secondaryTitleNode}
              {priceRowNode}
            </>
          )}
        </div>
      </a>
      {customizations.productCard?.addToCart?.enable && (
          <AddToCartButton config={customizations.productCard}
                           text={intl.formatMessage({ id: 'addToCart' })}
                           darkMode={darkMode}
                           onClick={async () => {
                             if (!onAddToCartToggle) {
                               return;
                             }
                             // The product has add-to-cart options: choose them in the pop-up.
                             if (addToCartOptionFields.length > 0) {
                               setIsAddToCartOptionsOpen(true);
                               return;
                             }
                             setIsAddingToCart(true);
                             try {
                               await addToCart(result);
                             } finally {
                               setIsAddingToCart(false);
                             }
                           }}
                           isAddingToCart={isAddingToCart}
                           defaultIcon={
                             <CartIcon
                                 color={darkMode
                                     ? customizations.productCard?.addToCart?.colorDark || ''
                                     : customizations.productCard?.addToCart?.color || ''}
                                 className='wigmix-add-to-cart-icon default size-6'
                             />
                           } />
      )}
      {isAddToCartOptionsOpen && (
        <AddToCartOptionsModal anchor={targetRef} onClose={() => setIsAddToCartOptionsOpen(false)}>
          <AddToCartOptionsPanel
            productTitle={productTitle || getOptionsProductTitle(result, productDetails)}
            fields={addToCartOptionFields}
            onClose={() => setIsAddToCartOptionsOpen(false)}
            onConfirm={async (selectedOptions) => {
              await addToCart(result, selectedOptions);
              setIsAddToCartOptionsOpen(false);
            }}
          />
        </AddToCartOptionsModal>
      )}
    </div>
  );
};

export default ProductCard;
