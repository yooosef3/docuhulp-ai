import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module';
import { LlmModule } from '../llm/llm.module';
import { QaController } from './qa.controller';
import { QaService } from './qa.service';

@Module({
  imports: [DocumentsModule, LlmModule],
  controllers: [QaController],
  providers: [QaService],
})
export class QaModule {}
