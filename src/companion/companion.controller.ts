import { BadRequestException, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { CompanionGuard } from '../auth/companion.guard.js';
import { CompanionService } from './companion.service.js';

@Controller('companion/orders')
@UseGuards(CompanionGuard)
export class CompanionController {
  constructor(private readonly companion: CompanionService) {}

  @Get()
  findForDate(@Query('date') date: string, @Req() request: Request & { adminUser: { id: string } }) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new BadRequestException('Indica una fecha válida.');
    return this.companion.ordersForDate(request.adminUser.id, date);
  }

  @Post(':id/start')
  start(@Param('id', ParseUUIDPipe) id: string, @Req() request: Request & { adminUser: { id: string } }) {
    return this.companion.startOrder(request.adminUser.id, id);
  }
}
