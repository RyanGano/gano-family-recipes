// Browser APIs that TypeScript's DOM lib doesn't describe yet (or only under a prefix).

interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: { readonly length: number; [index: number]: SpeechRecognitionResultLike };
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

interface Window {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  webkitAudioContext?: typeof AudioContext;
}

// Build-time settings (see .github/workflows/deploy.yml).
interface ImportMetaEnv {
  /** The shared API that keeps recipes sent in through "Share a recipe". Unset: sharing is off. */
  readonly VITE_SHARE_API_URL?: string;
  /** Microsoft sign-in for /admin: the app registration and its tenant. */
  readonly VITE_ADMIN_CLIENT_ID?: string;
  readonly VITE_ADMIN_TENANT_ID?: string;
}

/** This build's id, set in vite.config.ts. 'dev' under the dev server. */
declare const __BUILD_ID__: string;
