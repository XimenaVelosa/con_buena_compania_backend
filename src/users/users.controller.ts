import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AdminGuard } from '../auth/admin.guard.js';
import { CreateUserDto, ResetUserPasswordDto } from './users.dto.js';
import { UsersService } from './users.service.js';

@Controller('users')
@UseGuards(AdminGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}
  @Get() findAll() { return this.users.findAll(); }
  @Post() create(@Body() data: CreateUserDto) { return this.users.create(data); }
  @Patch(':id/password') resetPassword(@Param('id', ParseUUIDPipe) id: string, @Body() data: ResetUserPasswordDto) { return this.users.resetPassword(id, data.password); }
  @Delete(':id') remove(@Param('id', ParseUUIDPipe) id: string, @Req() request: Request & { adminUser: { id: string } }) { return this.users.remove(id, request.adminUser.id); }
}
