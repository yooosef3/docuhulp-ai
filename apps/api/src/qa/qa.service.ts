import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { DB } from '../db/db.module';
import type { Database } from '../db/db.module';
import { chunks } from '../db/schema';
import { DocumentsService } from '../documents/documents.service';
import { LLM } from '../llm/llm.port';
import type { ChatMessage, LlmPort } from '../llm/llm.port';
import { buildMessages, extractCitations, selectClauses } from './qa.logic';

export type QaSource = { position: number; heading: string | null };

export type QaEvent =
  | { type: 'sources'; sources: QaSource[] }
  | { type: 'token'; text: string }
  | { type: 'done'; cited: number[] }
  | { type: 'error'; message: string };

export type PreparedQuestion = { messages: ChatMessage[]; sources: QaSource[] };

@Injectable()
export class QaService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(LLM) private readonly llm: LlmPort,
    private readonly documents: DocumentsService,
  ) {}

  // Runs before streaming starts, so problems become normal HTTP errors
  async prepare(
    userId: string,
    documentId: string,
    question: string,
  ): Promise<PreparedQuestion> {
    const doc = await this.documents.get(userId, documentId); // 404 if it isn't yours
    if (doc.status !== 'ready') {
      throw new BadRequestException('The document is not ready yet');
    }

    const rows = await this.db
      .select({
        position: chunks.position,
        heading: chunks.heading,
        content: chunks.content,
      })
      .from(chunks)
      .where(eq(chunks.documentId, documentId))
      .orderBy(asc(chunks.position));

    const { clauses } = selectClauses(question, rows);
    return {
      messages: buildMessages(question, clauses),
      sources: clauses.map((c) => ({
        position: c.position,
        heading: c.heading,
      })),
    };
  }

  async *run(
    prepared: PreparedQuestion,
    signal: AbortSignal,
  ): AsyncGenerator<QaEvent> {
    yield { type: 'sources', sources: prepared.sources };

    let answer = '';
    for await (const token of this.llm.stream(prepared.messages, { signal })) {
      answer += token;
      yield { type: 'token', text: token };
    }

    yield {
      type: 'done',
      cited: extractCitations(
        answer,
        prepared.sources.map((s) => s.position),
      ),
    };
  }
}
