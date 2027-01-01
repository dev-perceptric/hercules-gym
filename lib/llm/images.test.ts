import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const create = vi.hoisted(() => vi.fn());
vi.mock('@anthropic-ai/sdk', () => {
  class Anthropic {
    static APIError = class extends Error {};
    messages = { create };
  }
  return { default: Anthropic };
});

import { AnthropicProvider } from './anthropic';
import { CodexLbProvider } from './codex-lb';
import { OpenRouterProvider } from './openrouter';
import type { LlmCompletionRequest } from './types';

// How a picture travels on each wire format.
const withImage: LlmCompletionRequest = {
  system: 's',
  messages: [
    { role: 'user', content: 'Read it', images: [{ mimeType: 'image/jpeg', base64: 'QUJD' }] },
  ],
};
const textOnly: LlmCompletionRequest = {
  system: 's',
  messages: [{ role: 'user', content: 'Hi' }],
};
const fetchMock = vi.fn();
const sentBody = () => JSON.parse(fetchMock.mock.calls[0]![1].body as string);

beforeEach(() => {
  vi.stubEnv('ANTHROPIC_API_KEY', 'test');
  vi.stubEnv('OPENROUTER_API_KEY', 'test');
  vi.stubEnv('CODEX_LB_API_KEY', 'test');
  vi.stubEnv('CODEX_LB_BASE_URL', 'http://127.0.0.1:1/v1');
  vi.stubGlobal('fetch', fetchMock);
  create.mockReset().mockResolvedValue({ model: 'm', content: [{ type: 'text', text: 'ok' }] });
  // The answer does not matter here, only what was sent.
  fetchMock.mockReset().mockRejectedValue(new Error('stop'));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('images in a request', () => {
  it('sends Anthropic a base64 image block before the text', async () => {
    await new AnthropicProvider().complete(withImage);
    expect(create.mock.calls[0]![0].messages[0].content).toEqual([
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'QUJD' } },
      { type: 'text', text: 'Read it' },
    ]);
  });
  it('sends Chat Completions an image_url data URL', async () => {
    await new OpenRouterProvider().complete(withImage).catch(() => {});
    expect(sentBody().messages[1].content).toEqual([
      { type: 'text', text: 'Read it' },
      { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,QUJD' } },
    ]);
  });
  it('sends the Responses API an input_image', async () => {
    await new CodexLbProvider().complete(withImage).catch(() => {});
    expect(sentBody().input[0].content).toEqual([
      { type: 'input_text', text: 'Read it' },
      { type: 'input_image', image_url: 'data:image/jpeg;base64,QUJD' },
    ]);
  });
  it('keeps plain text a plain string', async () => {
    await new AnthropicProvider().complete(textOnly);
    expect(create.mock.calls[0]![0].messages[0].content).toBe('Hi');
    await new OpenRouterProvider().complete(textOnly).catch(() => {});
    expect(sentBody().messages[1].content).toBe('Hi');
  });
});
