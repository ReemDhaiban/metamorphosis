import type { LanguageModelCreateOptions } from 'firebase/ai';

/** English text in, English text out, on Gemini Nano. */
export const ON_DEVICE_CREATE_OPTIONS: LanguageModelCreateOptions = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};
