import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { getPrivacyNotice } from './privacy-notice.js';
import { getActivityCatalog } from './activities-catalog.js';
import { AdminGuard } from '../auth/admin.guard.js';
import { ClientsService } from './clients.service.js';
import { CreateClientDto } from './dto/create-client.dto.js';
import { CreateServiceOrderDto } from './dto/create-service-order.dto.js';

@Controller('clients')
@UseGuards(AdminGuard)
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Get()
  findAll() {
    return this.clientsService.findAll();
  }

  @Get('privacy-notice')
  privacyNotice() {
    return getPrivacyNotice();
  }

  @Get('activity-options')
  activityOptions() {
    return getActivityCatalog();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.clientsService.findOne(id);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.clientsService.remove(id);
  }

  @Post()
  create(@Body() data: CreateClientDto, @Req() request: Request & { adminUser: { id: string } }) {
    return this.clientsService.create(data, request.adminUser.id);
  }

  @Post(':id/service-orders')
  createServiceOrder(@Param('id', ParseUUIDPipe) id: string, @Body() data: CreateServiceOrderDto, @Req() request: Request & { adminUser: { id: string } }) {
    return this.clientsService.createServiceOrder(id, data, request.adminUser.id);
  }
}
