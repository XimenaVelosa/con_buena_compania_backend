import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/admin.guard.js';
import { CreateUserDto } from './users.dto.js';
import { UsersService } from './users.service.js';

@Controller('users')
@UseGuards(AdminGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}
  @Get() findAll() { return this.users.findAll(); }
  @Post() create(@Body() data: CreateUserDto) { return this.users.create(data); }
}
