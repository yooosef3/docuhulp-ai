import type { ChatMessage, LlmPort } from './llm.port';

// For tests and for trying the UI without a model (LLM_PROVIDER=mock)
export class MockLlm implements LlmPort {
  async *stream(messages: ChatMessage[]): AsyncGenerator<string> {
    const user =
      messages.filter((m) => m.role === 'user').at(-1)?.content ?? '';
    const first = /\[(\d+)\]/.exec(user)?.[1];
    const reply = `This is a mock answer for testing. The most relevant text is in clause ${
      first ? `[${first}]` : 'unknown'
    }.`;
    for (const word of reply.split(' ')) {
      await new Promise((resolve) => setTimeout(resolve, 40));
      yield word + ' ';
    }
  }
}
