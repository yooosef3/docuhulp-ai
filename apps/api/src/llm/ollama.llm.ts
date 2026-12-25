import type { ChatMessage, LlmOptions, LlmPort } from './llm.port';

type OllamaChunk = {
  message?: { content?: string };
  done?: boolean;
  error?: string;
};

export class OllamaLlm implements LlmPort {
  constructor(
    private readonly baseUrl: string,
    private readonly model: string,
  ) {}

  async *stream(
    messages: ChatMessage[],
    options: LlmOptions = {},
  ): AsyncGenerator<string> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: options.signal,
        body: JSON.stringify({
          model: this.model,
          messages,
          stream: true,
          keep_alive: '10m', // keep the model in memory between questions
          options: {
            num_ctx: 4096,
            num_predict: 300,
            temperature: 0,
            seed: 42,
          },
        }),
      });
    } catch {
      if (options.signal?.aborted) return;
      throw new Error(
        'The language model is not reachable. Is Ollama running?',
      );
    }

    if (!res.ok || !res.body) {
      if (res.status === 404) {
        throw new Error(
          `Model "${this.model}" was not found. Check "ollama list".`,
        );
      }
      throw new Error(`The language model returned an error (${res.status}).`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let newline: number;
        while ((newline = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, newline).trim();
          buffer = buffer.slice(newline + 1);
          if (!line) continue;

          const chunk = JSON.parse(line) as OllamaChunk;
          if (chunk.error) throw new Error(chunk.error);
          const text = chunk.message?.content;
          if (text) yield text;
          if (chunk.done) return;
        }
      }
    } catch (e) {
      if (options.signal?.aborted) return;
      throw e;
    } finally {
      await reader.cancel().catch(() => undefined);
    }
  }
}
