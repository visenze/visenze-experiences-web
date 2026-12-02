import { cn } from '@heroui/theme';
import { type FC, type ReactElement, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import NewChatIcon from './icons/NewChatIcon';
import ChatComposer from '../../common/components/chat/ChatComposer';
import ChatWindow from '../../common/components/chat/ChatWindow';
import useChat, { type UseChatResult } from '../../common/components/chat/use-chat';
import { getWelcomeSpokenGreeting, isWelcomeEnabled } from '../../common/components/chat/WelcomeBlock';
import DockedPanel from '../../common/components/docked-panel/docked-panel';
import { DEFAULT_DOCKED_MIN_WINDOW_WIDTH, resolveDockedWidth, resolvePreferredDockedWidth } from '../../common/components/docked-panel/docked-sizing';
import useBreakpoint from '../../common/components/hooks/use-breakpoint';
import useDockedPagePush from '../../common/components/hooks/use-docked-page-push';
import useViewportWidth from '../../common/components/hooks/use-viewport-width';
import ViSenzeModal from '../../common/components/modal/visenze-modal';
import PopupTriggerButton from '../../common/components/popup-trigger-button/PopupTriggerButton';
import { RootContext } from '../../common/components/shadow-wrapper';
import { FOCUS_VISIBLE_CLASSES } from '../../common/constants';
import CloseIcon from '../../common/icons/CloseIcon';
import PlusCircleIcon from '../../common/icons/PlusCircleIcon';
import SpeakerIcon from '../../common/icons/SpeakerIcon';
import { WidgetBreakpoint } from '../../common/types/constants';
import { WidgetDataContext } from '../../common/types/contexts';
import type { SearchImageOrPid } from '../../common/types/image';

const DEFAULT_DOCKED_WIDTH = 380;

const positiveNumberOr = (value: unknown, fallback: number): number => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback);

interface ShoppingAssistantProps {
  renderModalWithoutPortal?: boolean;
}

const ShoppingAssistant: FC<ShoppingAssistantProps> = ({ renderModalWithoutPortal }) => {
  const { widgetConfig, widgetClient, darkMode } = useContext(WidgetDataContext);
  const { appSettings, customizations } = widgetConfig;
  const [dialogVisible, setDialogVisible] = useState(false);
  const root = useContext(RootContext);
  const breakpoint = useBreakpoint();
  const viewportWidth = useViewportWidth();
  const [widgetOpenTrigger, setWidgetOpenTrigger] = useState(0);
  const [sendChatTrigger, setSendChatTrigger] = useState<[string, SearchImageOrPid | undefined]>();
  const [openWithMessageTrigger, setOpenWithMessageTrigger] = useState<[string, string[] | undefined, { newChat?: boolean } | undefined]>();
  const triggerButtonRef = useRef<HTMLButtonElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);
  const intl = useIntl();
  const dialogTitleId = `wigmix-shopping-assistant-title-${appSettings.placementId}`;
  const openingMessages = [
    intl.formatMessage({ id: 'openingMessage1' }),
    intl.formatMessage({ id: 'openingMessage2' }),
  ];

  const chat = useChat();

  // Docked mode (opt-in, customizations.popup.displayMode): a side column with the page resized beside it instead of a
  // modal. The one rule for when it applies is the window width (dockedMinWindowWidth); the panel keeps its configured
  // width and the page gets the rest. Narrower than that, the regular modal below is used, driven by the same open/close state.
  const { popup } = customizations;
  const dockedConfigured = popup?.displayMode === 'docked';
  const wasDocked = useRef(false);
  const dockedWidth = dockedConfigured
    ? resolveDockedWidth(
      viewportWidth,
      resolvePreferredDockedWidth(popup?.dockedPanelWidth, breakpoint, viewportWidth, DEFAULT_DOCKED_WIDTH),
      positiveNumberOr(popup?.dockedMinWindowWidth, DEFAULT_DOCKED_MIN_WINDOW_WIDTH),
      wasDocked.current,
    )
    : null;
  // A push that fails on a tablet-sized window falls back to the modal rather than the overlay: over a narrow page an
  // overlay would cover most of it. Kept until the popup closes, so it does not flip back while the page is restored.
  const [modalFallback, setModalFallback] = useState(false);
  const isDocked = dockedWidth !== null && !modalFallback;
  // Updated after commit, not during render, so a render that never commits cannot skew the hysteresis.
  // Only while the popup is open: the hysteresis is for a panel that is already docked, not for the decision to open one.
  useEffect(() => {
    wasDocked.current = isDocked && dialogVisible;
  }, [isDocked, dialogVisible]);
  // The docked panel (a portal plus a copy of the styles) is only created the first time it is needed.
  const [dockedOpened, setDockedOpened] = useState(false);
  // Kept mounted while closing, so it can slide out. Dropped at once when the modal takes over from it while open:
  // two copies of the screen would share the chat input ref and the dialog title id.
  const showDockedPanel = dockedConfigured && dockedOpened && (isDocked || !dialogVisible);
  useEffect(() => {
    if (dialogVisible && isDocked) {
      setDockedOpened(true);
    }
  }, [dialogVisible, isDocked]);
  // The modal's own default side is 'left'; docked treats 'center' and 'bottom' as 'right'.
  const dockedSide = (popup?.position || 'left') === 'left' ? 'left' : 'right';
  // `overlay` when the page could not be pushed aside cleanly: the panel then sits over the page's edge.
  const dockLayout = useDockedPagePush({
    open: dialogVisible && isDocked,
    side: dockedSide,
    width: dockedWidth ?? 0,
    selector: popup?.pushSelector,
    placementId: `${appSettings.placementId}`,
  });
  useEffect(() => {
    if (!dialogVisible) {
      setModalFallback(false);
    } else if (isDocked && dockLayout === 'overlay' && breakpoint !== WidgetBreakpoint.DESKTOP) {
      setModalFallback(true);
    }
  }, [dialogVisible, isDocked, dockLayout, breakpoint]);

  // Preserves this widget's scripted two-part opening (openingMessage1 shown at ~2s,
  // openingMessage2 at ~4s, input disabled throughout) on top of useChat's open()/newChat(),
  // which reset chat state (including allowUserInput) synchronously and have no staggered-reveal
  // concept of their own — only a single-string playGreeting.
  const [isOpening, setIsOpening] = useState(false);
  // The pending step of the scripted opening. Cancelled whenever the chat is reset again (e.g. the new-chat button
  // clicked twice within ~4s), so an earlier opening's greetings aren't added on top of the new one.
  const openingTimerRef = useRef<number>();
  const cancelOpeningSequence = (): void => {
    window.clearTimeout(openingTimerRef.current);
    openingTimerRef.current = undefined;
    setIsOpening(false);
  };
  useEffect(() => (): void => window.clearTimeout(openingTimerRef.current), []);

  const playOpeningSequence = (): void => {
    cancelOpeningSequence();
    // The structured welcome (customizations.chatbot.welcomeScreen) replaces this scripted opening;
    // only its own optional message is narrated (never added to chat history; speakText ignores '').
    const welcome = customizations.chatbot?.welcomeScreen;
    if (isWelcomeEnabled(welcome)) {
      chat.speakText(getWelcomeSpokenGreeting(welcome));
      return;
    }
    setIsOpening(true);
    openingTimerRef.current = window.setTimeout(() => {
      chat.playGreeting(openingMessages[0]);
      openingTimerRef.current = window.setTimeout(() => {
        openingTimerRef.current = undefined;
        chat.playGreeting(openingMessages[1]);
        setIsOpening(false);
      }, 2000);
    }, 2000);
  };

  // A local override on top of the live chat instance, disabling ChatComposer's input for the
  // duration of the scripted opening sequence above — chat.allowUserInput alone already flips
  // true as soon as open()/newChat() resets state, well before the opening messages finish.
  const composerChat: UseChatResult = { ...chat, allowUserInput: chat.allowUserInput && !isOpening };

  // Mirrors dialogVisible for closeDialog, which is memoized once and so can't read the state directly.
  const dialogVisibleRef = useRef(false);
  dialogVisibleRef.current = dialogVisible;

  const closeDialog = useCallback((): void => {
    const wasOpen = dialogVisibleRef.current;
    setDialogVisible(false);
    chat.close();
    // Only hand focus back when this popup was actually open: a host page calling closeWidget() on every
    // other chatbot placement (e.g. from onWidgetOpen) must not pull focus/scroll to their trigger buttons.
    if (wasOpen) {
      triggerButtonRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openDialog = (): void => {
    if (dialogVisible) {
      return;
    }
    setDialogVisible(true);
    // A truthy chatId means there's a session to resume (from earlier this instance, or restored
    // from localStorage on mount) — reuse it instead of minting a fresh one and replaying the
    // opening greeting.
    if (chat.getChatId()) {
      chat.reopen();
      return;
    }
    chat.open();
    playOpeningSequence();
  };

  const newChat = (): void => {
    chat.newChat();
    playOpeningSequence();
  };

  const onChatButtonClick = useCallback((): void => {
    setWidgetOpenTrigger(Math.random());
  }, []);

  const getScreen = (): ReactElement => (
      <div aria-label={intl.formatMessage({ id: 'widgetTitle' })} className='flex h-full flex-col bg-white dark:bg-neutral-700 border-x border-neutral-300 dark:border-neutral-800'>
        <div className='flex w-full py-4 justify-between shadow'>
          <h2 id={dialogTitleId}
            className='wigmix-widget-title flex items-center gap-2 px-4 m-0'
            style={{ color: darkMode ? customizations.generalLayout?.fontColorDark : customizations.generalLayout?.fontColor }}
          >
            {intl.formatMessage({ id: 'widgetTitle' })}
          </h2>

          <div className='flex items-center gap-2 pe-4'>
            {chat.speechOutputEnabled && (
              <button
                type='button'
                aria-label={intl.formatMessage({
                  id: chat.isVoiceReadingEnabled ? 'a11yDisableVoiceReading' : 'a11yEnableVoiceReading',
                })}
                aria-pressed={chat.isVoiceReadingEnabled}
                className={cn(
                  'p-0 bg-transparent border-0',
                  FOCUS_VISIBLE_CLASSES,
                )}
                onClick={chat.toggleVoiceReading}
              >
                <SpeakerIcon
                  muted={!chat.isVoiceReadingEnabled}
                  className='size-6 cursor-pointer'
                  color={darkMode
                    ? (customizations.generalLayout?.fontColorDark || '')
                    : (customizations.generalLayout?.fontColor || '')}
                />
              </button>
            )}
            <button
              type='button'
              aria-label={intl.formatMessage({ id: 'a11yStartNewChat' })}
              title={intl.formatMessage({ id: 'a11yStartNewChat' })}
              className={cn('p-0 bg-transparent border-0', FOCUS_VISIBLE_CLASSES)}
              onClick={() => newChat()}>
              <PlusCircleIcon className='size-6 cursor-pointer'
                color={darkMode
                  ? (customizations.generalLayout?.fontColorDark || '')
                  : (customizations.generalLayout?.fontColor || '')} />
            </button>
            <button
              type='button'
              aria-label={intl.formatMessage({ id: 'a11yCloseShoppingAssistant' })}
              title={intl.formatMessage({ id: 'a11yCloseShoppingAssistant' })}
              className={cn('p-0 bg-transparent border-0', FOCUS_VISIBLE_CLASSES)}
              onClick={closeDialog}>
              <CloseIcon className='size-6 cursor-pointer'
                color={darkMode
                  ? (customizations.generalLayout?.fontColorDark || '')
                  : (customizations.generalLayout?.fontColor || '')} />
            </button>
          </div>
        </div>
        <ChatWindow isWaiting={isOpening || chat.isWaiting}
                    chats={chat.chats}
                    latestMessage={chat.typewriterText}
                    suggestions={chat.suggestions}
                    streamingProducts={chat.streamingProducts}
                    streamingRequestId={chat.streamingRequestId}
                    focusedProductId={chat.focusedProductId}
                    showAllSuggestions={chat.showAllSuggestions}
                    setShowAllSuggestions={chat.setShowAllSuggestions}
                    sendMessage={chat.sendMessage}
                    wishlistPids={chat.wishlistPids}
                    setIsInWishlist={chat.setIsInWishlist}
                    pwPrefix='sa'
                    capProductImageHeight={false} />
        <ChatComposer
          chat={composerChat}
          chatInputRef={chatInputRef}
          chatCameraEnabled
        />
      </div>
  );

  // Only where the primary pointer is a mouse/trackpad. On touch devices a script-driven focus() fired while the
  // dialog is still animating in left iOS Safari unable to scroll the conversation until the input was focused and
  // blurred again by hand.
  const focusChatInput = useCallback((): void => {
    if (window.matchMedia?.('(pointer: fine)').matches) {
      chatInputRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!dialogVisible) {
      return undefined;
    }
    // react-modal grabs focus onto its own content wrapper right after mount (based on
    // document.activeElement, which can't see into the widget's Shadow DOM so it always thinks
    // nothing is focused yet). A same-tick focus call here loses that race. Deferring to a
    // macrotask runs after react-modal's own focus handling has settled, so this call wins.
    const timeoutId = window.setTimeout(focusChatInput, 0);
    return (): void => window.clearTimeout(timeoutId);
  }, [dialogVisible]);

  // Notify the host page each time the popup goes from closed to open (any path: trigger button,
  // openWidget, sendChatMessage, openWithMessage), e.g. so it can close other chatbot placements.
  useEffect(() => {
    if (dialogVisible) {
      widgetConfig.callbacks?.onWidgetOpen?.(appSettings.placementId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialogVisible]);

  useEffect(() => {
    if (widgetOpenTrigger) {
      openDialog();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [widgetOpenTrigger]);

  useEffect(() => {
    if (sendChatTrigger) {
      setDialogVisible(true);
      chat.reopen();
      chat.sendMessage(sendChatTrigger[0], sendChatTrigger[1]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendChatTrigger]);

  useEffect(() => {
    if (!openWithMessageTrigger) {
      return;
    }
    const [message, nextSteps, options] = openWithMessageTrigger;
    // Only the caller's message should show: drop an opening greeting that is still on its way.
    cancelOpeningSequence();
    if (options?.newChat) {
      chat.newChat();
    } else if (!chat.chatId) {
      // No session yet: mint one via open() directly (skipping openDialog()'s
      // playOpeningSequence) so only the caller's own message shows, per the client's requirement.
      chat.open();
    } else {
      chat.reopen();
    }
    setDialogVisible(true);
    chat.pushAssistantMessage(message, nextSteps);
  }, [openWithMessageTrigger]);

  useEffect(() => {
    widgetClient.registerWidgetOpener(() => {
      setWidgetOpenTrigger(Math.random());
    });
    widgetClient.registerWidgetCloser(() => {
      closeDialog();
    });
    widgetClient.sendChatMessage = ((msg, img): void => {
      setSendChatTrigger([msg, img]);
    });
    widgetClient.openWithMessage = (message, nextSteps, options): void => {
      setOpenWithMessageTrigger([message, nextSteps, options]);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Voice narration starts muted when customizations.chatbot.startMuted is set — mirrors
  // ai-search-launcher.tsx's own startMuted mount effect. From here, the header speaker button
  // (chat.toggleVoiceReading) is a normal toggle.
  useEffect(() => {
    if (customizations.chatbot?.startMuted) {
      chat.toggleVoiceReading();
    }
    // Mount-only: a one-time initial-mute preference, not something to re-apply whenever
    // chat.toggleVoiceReading is recreated (it isn't memoized upstream).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!root) {
    return <></>;
  }

  return (
      <>
        <PopupTriggerButton ref={triggerButtonRef}
                            config={customizations.popup}
                            text={intl.formatMessage({ id: 'triggerCTA' })}
                            darkMode={darkMode}
                            onClick={onChatButtonClick}
                            brandLogo
                            defaultIcon={
                              <NewChatIcon
                                  color={darkMode
                                      ? customizations.popup?.triggerIcon?.colorDark || ''
                                      : customizations.popup?.triggerIcon?.color || ''}
                                  className='wigmix-popup-trigger-icon default size-6'
                              />
                            } />
        {showDockedPanel && (
          <DockedPanel
              open={dialogVisible && isDocked}
              onClose={closeDialog}
              side={dockedSide}
              width={dockedWidth ?? 0}
              overlay={dockLayout === 'overlay'}
              zIndex={positiveNumberOr(popup?.dockedZIndex, 13000)}
              darkMode={darkMode}
              fontFamily={customizations.generalLayout?.fontFamily}
              placementId={`${appSettings.placementId}`}
              ariaLabelledBy={dialogTitleId}
              onContentMounted={focusChatInput}
              renderWithoutPortal={!!renderModalWithoutPortal}>
            {getScreen()}
          </DockedPanel>
        )}
        <ViSenzeModal
            open={dialogVisible && !isDocked}
            layout={breakpoint}
            onClose={closeDialog}
            position={customizations.popup?.position || 'left'}
            darkMode={darkMode}
            fontFamily={customizations.generalLayout?.fontFamily}
            placementId={`${appSettings.placementId}`}
            ariaLabelledBy={dialogTitleId}
            renderWithoutPortal={!!renderModalWithoutPortal}>
          {getScreen()}
        </ViSenzeModal>
      </>
  );
};

export default ShoppingAssistant;
