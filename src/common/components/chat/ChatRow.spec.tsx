import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import ChatRow from './ChatRow';
import type { Chat } from './use-chat';
import { DEFAULT_CUSTOMIZATIONS } from '../../../official-widgets/shopping-assistant/default-config';
import { createMockWidgetClient, createWidgetConfig } from '../../test-utils';
import { WidgetDataContext } from '../../types/contexts';

const product = { title: 'Brown Winter Coat', imageUrl: 'https://example.com/coat.jpg' };
const userChat = (extra: Partial<Chat> = {}): Chat => ({
  chatId: '', requestId: '', author: 'user', messages: ['Tell me about this coat'], ...extra,
});

const renderRow = (chat: Chat, props: Partial<React.ComponentProps<typeof ChatRow>> = {}): ReturnType<typeof render> => {
  const widgetConfig = createWidgetConfig(DEFAULT_CUSTOMIZATIONS, {});
  const { widgetClient } = createMockWidgetClient(widgetConfig, 'wigmix_shopping_assistant');
  return render(
    <WidgetDataContext.Provider value={{ widgetConfig, widgetClient, darkMode: false, locale: 'en' }}>
      <IntlProvider messages={{}} locale='en' defaultLocale='en' onError={() => {}}>
        <ChatRow
          chat={chat}
          focusedProductId={null}
          streamingRequestId=''
          wishlistPids={[]}
          setIsInWishlist={jest.fn()}
          pwPrefix='t'
          productDisplayMode='grid'
          activeRequestId={null}
          productGridClasses=''
          productGridCssConfig={{}}
          linkOptions={{} as never}
          {...props}
        />
      </IntlProvider>
    </WidgetDataContext.Provider>,
  );
};

describe('ChatRow reference product card', () => {
  it('draws no card for a user message without product details', () => {
    renderRow(userChat());
    expect(screen.queryByTestId('wigmix-product-reference')).toBeNull();
    expect(screen.getByText('Tell me about this coat')).toBeTruthy();
  });

  it('draws the card with the default label, title and image above the message', () => {
    renderRow(userChat({ productReference: product }));
    const card = screen.getByTestId('wigmix-product-reference');
    expect(card.textContent).toContain('About:');
    expect(card.textContent).toContain('Brown Winter Coat');
    expect(card.querySelector('img')?.getAttribute('src')).toBe('https://example.com/coat.jpg');
    // Same bubble as the message, card first.
    expect(card.parentElement?.textContent).toBe('About: Brown Winter CoatTell me about this coat');
  });

  it('uses the configured label, and a per-message label over it', () => {
    const { unmount } = renderRow(userChat({ productReference: product }), { productReferenceDisplay: { show: true, label: 'Regarding:' } });
    expect(screen.getByTestId('wigmix-product-reference').textContent).toContain('Regarding:');
    unmount();
    renderRow(userChat({ productReference: { ...product, label: 'Re:' } }), { productReferenceDisplay: { show: true, label: 'Regarding:' } });
    expect(screen.getByTestId('wigmix-product-reference').textContent).toContain('Re:');
  });

  it('hides the card when show is false, but still shows the message', () => {
    renderRow(userChat({ productReference: product }), { productReferenceDisplay: { show: false } });
    expect(screen.queryByTestId('wigmix-product-reference')).toBeNull();
    expect(screen.getByText('Tell me about this coat')).toBeTruthy();
  });

  it('applies the configured colours', () => {
    renderRow(userChat({ productReference: product }), { productReferenceDisplay: { show: true, style: { backgroundColor: '#112233', color: '#ffffff' } } });
    const card = screen.getByTestId('wigmix-product-reference');
    expect(card.style.backgroundColor).toBe('rgb(17, 34, 51)');
  });

  it('shows just the label and title when there is no image, and only the image when there is no title', () => {
    const { unmount } = renderRow(userChat({ productReference: { title: 'Coat' } }));
    expect(screen.getByTestId('wigmix-product-reference').querySelector('img')).toBeNull();
    unmount();
    renderRow(userChat({ productReference: { imageUrl: 'https://example.com/c.jpg' } }));
    expect(screen.getByTestId('wigmix-product-reference').querySelector('img')).toBeTruthy();
  });

  it('gives an image-only card an alt text, and none to an image next to a title', () => {
    const { unmount } = renderRow(userChat({ productReference: { imageUrl: 'https://example.com/c.jpg' } }));
    expect(screen.getByTestId('wigmix-product-reference').querySelector('img')?.getAttribute('alt')).toBe('Product image');
    unmount();
    renderRow(userChat({ productReference: product }));
    expect(screen.getByTestId('wigmix-product-reference').querySelector('img')?.getAttribute('alt')).toBe('');
  });

  it('drops an image that fails to load, and the whole card when there is no title', () => {
    const { unmount } = renderRow(userChat({ productReference: product }));
    fireEvent.error(screen.getByTestId('wigmix-product-reference').querySelector('img') as HTMLImageElement);
    expect(screen.getByTestId('wigmix-product-reference').querySelector('img')).toBeNull();
    expect(screen.getByTestId('wigmix-product-reference').textContent).toContain('Brown Winter Coat');
    unmount();
    renderRow(userChat({ productReference: { imageUrl: 'https://example.com/c.jpg' } }));
    fireEvent.error(screen.getByTestId('wigmix-product-reference').querySelector('img') as HTMLImageElement);
    expect(screen.queryByTestId('wigmix-product-reference')).toBeNull();
    expect(screen.getByText('Tell me about this coat')).toBeTruthy();
  });
});
