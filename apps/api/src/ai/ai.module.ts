import { Module } from '@nestjs/common';
import { config } from '../config.js';
import { AI_PROVIDER, GroqProvider } from './ai-provider.js';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';

@Module({
  controllers: [AiController],
  providers: [
    AiService,
    { provide: AI_PROVIDER, useValue: config.GROQ_API_KEY ? new GroqProvider(config.GROQ_API_KEY, config.AI_MODEL) : null },
  ],
  exports: [AiService],
})
export class AiModule {}
