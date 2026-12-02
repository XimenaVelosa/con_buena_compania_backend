import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { getPrivacyNotice } from './privacy-notice.js';
import { getActivityCatalog } from './activities-catalog.js';
import { AdminGuard } from '../auth/admin.guard.js';
import { ClientsService } from './clients.service.js';
import { CreateClientDto } from './dto/create-client.dto.js';
import { CreateServiceOrderDto } from './dto/create-service-order.dto.js';
import { SavePbaDto } from './dto/save-pba.dto.js';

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

  @Put(':id/pba')
  savePba(@Param('id', ParseUUIDPipe) id: string, @Body() data: SavePbaDto, @Req() request: Request & { adminUser: { id: string } }) {
    return this.clientsService.savePba(id, data.document, request.adminUser.id);
  }

  @Put(':id/service-orders/:orderId')
  updateServiceOrder(@Param('id', ParseUUIDPipe) id: string, @Param('orderId', ParseUUIDPipe) orderId: string, @Body() data: CreateServiceOrderDto, @Req() request: Request & { adminUser: { id: string } }) {
    return this.clientsService.updateServiceOrder(id, orderId, data, request.adminUser.id);
  }

  @Delete(':id/service-orders/:orderId')
  deleteServiceOrder(@Param('id', ParseUUIDPipe) id: string, @Param('orderId', ParseUUIDPipe) orderId: string) {
    return this.clientsService.deleteServiceOrder(id, orderId);
  }
}
