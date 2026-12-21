import { lastChatParams } from '../../../fixtures/api-mocks';
import { expect, test } from '../../../fixtures/test';
import {
  ENTRY_ATTRS, startChat,
} from '../../chat-helpers';
import { openChat, sendInChat } from '../../helpers';

test.use({ widget: 'ai-assistant' });

/** Config helper: only `customizations` change. */
const customizations = (value: Record<string, unknown>): { customizations: Record<string, unknown> } => ({ customizations: value });

test.describe('ai-assistant / chat / what is sent with a message', () => {
  test('TC-AA-194 chatbot.attrsToUse is sent as attrs_to_use (trimmed, blanks dropped); the default agent is used', async ({ page, api, loadWidget }) => {
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ chatbot: { attrsToUse: ['description', ' tags ', ''] } }) });

    await openChat(page);
    await sendInChat(page, 'hello');

    await expect.poll(() => lastChatParams(api)?.get('q')).toBe('hello');
    expect(lastChatParams(api)?.get('attrs_to_use')).toBe('description,tags');
    expect(lastChatParams(api)?.get('chat_agent')).toBe('shopping_closer_voice_v2');
  });

  test('TC-AA-195 chatbot.chatAgent is sent as chat_agent; attrs_to_use is left out when attrsToUse is not set', async ({ page, api, loadWidget }) => {
    await loadWidget({ attrs: ENTRY_ATTRS.launcher, config: customizations({ chatbot: { chatAgent: 'my_custom_agent' } }) });

    await startChat(page, 'launcher');

    await expect.poll(() => lastChatParams(api)?.get('q')).toBe('hello');
    expect(lastChatParams(api)?.get('chat_agent')).toBe('my_custom_agent');
    expect(lastChatParams(api)?.has('attrs_to_use')).toBe(false);
  });
});
