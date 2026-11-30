import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request & { adminUser?: { id: string; role: string } }>();
    const authenticated = await this.auth.requireUser(request);
    if (authenticated.role !== 'admin') throw new ForbiddenException('Acceso reservado a usuarios administradores.');
    request.adminUser = authenticated;
    return true;
  }
}
