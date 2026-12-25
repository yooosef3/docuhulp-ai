import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { DB } from '../db/db.module';
import type { Database } from '../db/db.module';
import { alerts, chunks } from '../db/schema';
import { DocumentsService } from '../documents/documents.service';
import { LLM } from '../llm/llm.port';
import type { ChatMessage, LlmPort } from '../llm/llm.port';
import type { Facts } from '../rules/facts';
import { buildOverview } from './overview';
import {
  buildMessages,
  extractCitations,
  isNotFoundAnswer,
  isOverviewQuestion,
  selectClauses,
} from './qa.logic';

export type QaSource = { position: number; heading: string | null };

export type QaEvent =
  | { type: 'sources'; sources: QaSource[] }
  | { type: 'token'; text: string }
  | { type: 'done'; cited: number[]; notFound: boolean }
  | { type: 'error'; message: string };

export type PreparedQuestion = {
  messages: ChatMessage[];
  sources: QaSource[];
  // Overview questions are answered from the extracted facts, without the model
  direct?: { text: string; cited: number[] };
};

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

    if (isOverviewQuestion(question)) {
      const alertRows = await this.db
        .select({ severity: alerts.severity })
        .from(alerts)
        .where(eq(alerts.documentId, documentId));
      const alertCounts = { high: 0, medium: 0, low: 0 };
      for (const a of alertRows) {
        if (a.severity in alertCounts)
          alertCounts[a.severity as keyof typeof alertCounts]++;
      }

      const overview = buildOverview({
        docType: doc.docType,
        pageCount: doc.pageCount,
        facts: doc.facts as Facts | null,
        alertCounts,
      });
      if (overview) {
        return {
          messages: [],
          sources: overview.cited.map((position) => ({
            position,
            heading: rows.find((r) => r.position === position)?.heading ?? null,
          })),
          direct: overview,
        };
      }
    }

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

    if (prepared.direct) {
      for (const word of prepared.direct.text.split(' ')) {
        yield { type: 'token', text: word + ' ' };
      }
      yield { type: 'done', cited: prepared.direct.cited, notFound: false };
      return;
    }

    let answer = '';
    for await (const token of this.llm.stream(prepared.messages, { signal })) {
      answer += token;
      yield { type: 'token', text: token };
    }

    const notFound = isNotFoundAnswer(answer);
    yield {
      type: 'done',
      cited: notFound
        ? []
        : extractCitations(
            answer,
            prepared.sources.map((s) => s.position),
          ),
      notFound,
    };
  }
}
