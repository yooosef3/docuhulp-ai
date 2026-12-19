import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LLM, type LlmPort } from './llm.port';
import { MockLlm } from './mock.llm';
import { OllamaLlm } from './ollama.llm';

@Module({
  providers: [
    {
      provide: LLM,
      inject: [ConfigService],
      useFactory: (config: ConfigService): LlmPort => {
        if (config.get<string>('LLM_PROVIDER') === 'mock') return new MockLlm();
        return new OllamaLlm(
          config.get<string>('OLLAMA_URL') ?? 'http://127.0.0.1:11434',
          config.get<string>('OLLAMA_MODEL') ?? 'qwen2.5:1.5b',
        );
      },
    },
  ],
  exports: [LLM],
})
export class LlmModule {}
