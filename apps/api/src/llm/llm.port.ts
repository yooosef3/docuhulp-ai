export type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type LlmOptions = { signal?: AbortSignal };

export interface LlmPort {
  /** Streams the reply token by token. */
  stream(messages: ChatMessage[], options?: LlmOptions): AsyncGenerator<string>;
}

// Injection token: the rest of the app depends on LlmPort, never on Ollama
export const LLM = Symbol('LLM');
