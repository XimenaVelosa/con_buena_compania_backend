import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';

@Injectable()
export class CompanionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request & { adminUser?: { id: string; role: string; displayName: string } }>();
    const authenticated = await this.auth.requireUser(request);
    if (authenticated.role !== 'companion') throw new ForbiddenException('Acceso reservado a acompañantes.');
    request.adminUser = authenticated;
    return true;
  }
}
