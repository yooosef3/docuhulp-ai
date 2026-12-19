import {
  Body,
  Controller,
  Logger,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtGuard } from '../auth/jwt.guard';
import { AskDto } from './dto';
import { QaService } from './qa.service';

@UseGuards(JwtGuard)
@Controller('documents/:id/ask')
export class QaController {
  private readonly log = new Logger(QaController.name);

  constructor(private readonly qa: QaService) {}

  @Post()
  async ask(
    @Req() req: { user: { sub: string } },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AskDto,
    @Res() res: Response,
  ) {
    const prepared = await this.qa.prepare(req.user.sub, id, dto.question);

    // One JSON object per line (NDJSON), so the browser can show words as they arrive
    res.status(200);
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.flushHeaders();

    const abort = new AbortController();
    res.on('close', () => abort.abort()); // the user left or pressed "Stop"

    const started = Date.now();
    let tokens = 0;
    try {
      for await (const event of this.qa.run(prepared, abort.signal)) {
        if (event.type === 'token') tokens++;
        res.write(JSON.stringify(event) + '\n');
      }
    } catch (e) {
      if (!abort.signal.aborted) {
        const message = e instanceof Error ? e.message : 'Something went wrong';
        res.write(JSON.stringify({ type: 'error', message }) + '\n');
      }
    } finally {
      // Never log the question or the answer: they can contain personal data
      this.log.log(
        `ask ${id}: ${prepared.sources.length} clauses, ${tokens} tokens, ${Date.now() - started} ms`,
      );
      res.end();
    }
  }
}
