import { Global, Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AdminGuard } from './admin.guard.js';
import { CompanionGuard } from './companion.guard.js';

@Global()
@Module({ controllers: [AuthController], providers: [AuthService, AdminGuard, CompanionGuard], exports: [AuthService, AdminGuard, CompanionGuard] })
export class AuthModule {}
