import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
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
}
