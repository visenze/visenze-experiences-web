import { expect, test } from '../../../fixtures/test';
import {
  cssOf, ENTRY_ATTRS, startChat,
} from '../../chat-helpers';

test.use({ widget: 'ai-assistant' });

/** Config helper: only `customizations` change. */
const customizations = (value: Record<string, unknown>): { customizations: Record<string, unknown> } => ({ customizations: value });

test.describe('ai-assistant / chat / links', () => {
  const LINKS_REPLY = 'See [the cart](https://shop.test/cart), [call us](tel:+123456), [mail us](mailto:help@shop.test), '
    + '[run it](javascript:void0), [plain http](http://shop.test/plain) or [go there](/cart).';

  test('TC-AA-183 links in a reply are clickable by default: new tab, underlined, javascript: and tel: not allowed', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: LINKS_REPLY });
    await loadWidget({ attrs: ENTRY_ATTRS.basic });

    const chat = await startChat(page, 'basic');

    const cart = chat.getByRole('link', { name: 'the cart' }).first();
    await expect(cart).toHaveAttribute('href', 'https://shop.test/cart');
    await expect(cart).toHaveAttribute('target', '_blank');
    await expect(cart).toHaveAttribute('rel', 'noopener noreferrer');
    expect(await cssOf(cart, 'text-decoration-line')).toBe('underline');
    // http, https, mailto and relative paths are allowed by default.
    await expect(chat.getByRole('link', { name: 'mail us' }).first()).toHaveAttribute('href', 'mailto:help@shop.test');
    await expect(chat.getByRole('link', { name: 'plain http' }).first()).toBeVisible();
    await expect(chat.getByRole('link', { name: 'go there' }).first()).toHaveAttribute('href', '/cart');
    // tel: is not in the default list and javascript: is never allowed: both stay as plain text.
    await expect(chat.getByRole('link', { name: 'call us' })).toHaveCount(0);
    await expect(chat.getByRole('link', { name: 'run it' })).toHaveCount(0);
    await expect(chat.getByText('[run it](javascript:void0)').first()).toBeVisible();
  });

  test('TC-AA-184 chatbot.links.enabled false shows links as plain text', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: LINKS_REPLY });
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ chatbot: { links: { enabled: false } } }) });

    const chat = await startChat(page, 'basic');

    await expect(chat.getByText('[the cart](https://shop.test/cart)').first()).toBeVisible();
    await expect(chat.getByRole('link')).toHaveCount(0);
  });

  test('TC-AA-185 chatbot.links.openInNewTab false opens links in the same tab', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: LINKS_REPLY });
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ chatbot: { links: { openInNewTab: false } } }) });

    const chat = await startChat(page, 'basic');

    const cart = chat.getByRole('link', { name: 'the cart' }).first();
    await expect(cart).toBeVisible();
    await expect(cart).not.toHaveAttribute('target', /.*/);
  });

  test('TC-AA-186 chatbot.links.allowedProtocols decides which link types become clickable', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: LINKS_REPLY });
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ chatbot: { links: { allowedProtocols: ['https', 'tel'] } } }) });

    const chat = await startChat(page, 'basic');

    await expect(chat.getByRole('link', { name: 'call us' }).first()).toHaveAttribute('href', 'tel:+123456');
    await expect(chat.getByRole('link', { name: 'the cart' }).first()).toBeVisible();
    // Not listed any more: mailto and plain http stay as text.
    await expect(chat.getByRole('link', { name: 'mail us' })).toHaveCount(0);
    await expect(chat.getByRole('link', { name: 'plain http' })).toHaveCount(0);
  });

  test('TC-AA-187 chatbot.links allowRelative false, underline false and fontColor', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: LINKS_REPLY });
    await loadWidget({
      attrs: ENTRY_ATTRS.basic,
      config: customizations({ chatbot: { links: { allowRelative: false, underline: false, fontColor: '#123456' } } }),
    });

    const chat = await startChat(page, 'basic');

    const cart = chat.getByRole('link', { name: 'the cart' }).first();
    await expect(cart).toBeVisible();
    expect(await cssOf(cart, 'text-decoration-line')).toBe('none');
    expect(await cssOf(cart, 'color')).toBe('rgb(18, 52, 86)');
    await expect(chat.getByRole('link', { name: 'go there' })).toHaveCount(0);
    await expect(chat.getByText('[go there](/cart)').first()).toBeVisible();
  });
});
