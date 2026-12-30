import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../auth/auth.decorators.js';
import type { User } from '../generated/prisma/client.js';
import { idSchema } from '../common/schemas.js';
import { type ListIncidentsInput, listIncidentsSchema, type NoteInput, noteSchema } from './incidents.schemas.js';
import { IncidentsService } from './incidents.service.js';

@Controller('incidents')
export class IncidentsController {
  constructor(private readonly incidents: IncidentsService) {}

  @Get()
  list(@CurrentUser() user: User, @Query({ schema: listIncidentsSchema }) filters: ListIncidentsInput) {
    return this.incidents.list(user.id, filters);
  }

  @Get(':id')
  get(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string) {
    return this.incidents.get(user.id, id);
  }

  @Post(':id/events')
  addNote(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: noteSchema }) input: NoteInput,
  ) {
    return this.incidents.addNote(user.id, id, input.message);
  }
}
