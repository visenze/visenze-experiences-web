import type { Page, Request } from '@playwright/test';

// Fakes for everything voice needs from the browser and the backend, so voice tests are deterministic:
//  - SpeechRecognition (voice input) is replaced by a controllable fake: the test "speaks" with `say(...)`.
//  - Audio playback is replaced: play() succeeds at once and the clip "ends" after a short time.
//  - The voice/TTS proxy (POST /v1/voice/synthesize/<voiceId>) is mocked and every request is recorded.

export interface SynthesisRequest {
  url: URL;
  voiceId: string;
  body: { text: string; model_id: string; voice_settings: { stability: number; similarity_boost: number } };
}

export interface VoiceFakes {
  /** Every text-to-speech request the widget sent, in order. */
  synthesis: SynthesisRequest[];
  /** Number of audio clips the widget started playing. */
  played: () => Promise<number>;
  /** Number of times the widget started the speech recognizer (a recording). */
  recordings: () => Promise<number>;
  /** The "user" says something: sets the recognizer's result (final by default; `final: false` = still talking). */
  say: (text: string, final?: boolean) => Promise<void>;
  /** The recognizer fails (e.g. 'not-allowed' when the microphone is denied). The widget logs it with console.error. */
  failRecognition: (code?: string) => Promise<void>;
}

interface FakeOptions {
  /** `false` = the browser has no SpeechRecognition at all (voice input unsupported). Default true. */
  recognitionSupported?: boolean;
  /** HTTP status the voice proxy answers with (default 200 = an audio clip). */
  synthesisStatus?: number;
}

declare global {
  interface Window {
    __e2eVoice: {
      played: number;
      instances: { started: boolean; onresult?: (e: unknown) => void; onerror?: (e: unknown) => void }[];
    };
  }
}

/** Installs the fakes. Call before `loadWidget`. */
export const installVoiceFakes = async (page: Page, options: FakeOptions = {}): Promise<VoiceFakes> => {
  const recognitionSupported = options.recognitionSupported !== false;
  await page.addInitScript((supported: boolean) => {
    const state = { played: 0, instances: [] as { started: boolean; onresult?: (e: unknown) => void; onerror?: (e: unknown) => void }[] };
    window.__e2eVoice = state;
    class FakeRecognition {
      continuous = false;
      interimResults = false;
      started = false;
      onresult?: (e: unknown) => void;
      onerror?: (e: unknown) => void;
      onend?: () => void;
      constructor() { state.instances.push(this); }
      start(): void { this.started = true; }
      stop(): void { /* the transcript was already delivered by say() */ }
      abort(): void { /* nothing to cancel */ }
    }
    const w = window as unknown as Record<string, unknown>;
    w['SpeechRecognition'] = supported ? FakeRecognition : undefined;
    w['webkitSpeechRecognition'] = supported ? FakeRecognition : undefined;
    // A clip "plays" for 150 ms, then ends, like a short sentence.
    HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement): Promise<void> {
      state.played += 1;
      setTimeout(() => { this.onended?.(new Event('ended')); }, 150);
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function pause(): void { /* no real audio */ };
  }, recognitionSupported);

  const synthesis: SynthesisRequest[] = [];
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  // Registered after the `api` fixture's catch-all, so it answers first (the last route wins).
  await page.route(/\/v1\/voice\/synthesize\//, (route) => {
    const request: Request = route.request();
    if (request.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: cors });
    }
    const url = new URL(request.url());
    synthesis.push({ url, voiceId: decodeURIComponent(url.pathname.split('/').pop() ?? ''), body: request.postDataJSON() as SynthesisRequest['body'] });
    if (options.synthesisStatus && options.synthesisStatus >= 400) {
      return route.fulfill({ status: options.synthesisStatus, headers: cors, json: { status: 'fail', error: { code: options.synthesisStatus, message: 'mocked voice failure' } } });
    }
    // Not decodable audio, but the fake player never decodes it.
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'audio/mpeg' }, body: Buffer.from('ID3-e2e-fake-audio') });
  });

  return {
    synthesis,
    played: () => page.evaluate(() => window.__e2eVoice.played),
    recordings: () => page.evaluate(() => window.__e2eVoice.instances.filter((i) => i.started).length),
    say: (text, final = true) => page.evaluate(([t, f]) => {
      const last = window.__e2eVoice.instances.at(-1);
      last?.onresult?.({ results: [{ isFinal: f, length: 1, 0: { transcript: t } }] });
    }, [text, final] as [string, boolean]),
    failRecognition: (code = 'not-allowed') => page.evaluate((c) => {
      window.__e2eVoice.instances.at(-1)?.onerror?.({ error: c });
    }, code),
  };
};

/** Presses the mouse on a button and keeps it down (the in-chat mic records while it is held). */
export const holdButton = async (page: Page, button: ReturnType<Page['locator']>): Promise<void> => {
  await button.hover(); // waits until the button stops moving (the drawer slides in)
  await page.mouse.down();
};

export const releaseMouse = async (page: Page): Promise<void> => { await page.mouse.up(); };

/** A chat reply long enough to produce a spoken sentence. */
export const SPOKEN_REPLY = 'Here is a great option for you. It comes in three colors.';
