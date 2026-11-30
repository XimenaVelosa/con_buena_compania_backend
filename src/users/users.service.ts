import { ConflictException, Injectable } from '@nestjs/common';
import { db } from '../prisma/db.js';
import { hashPassword } from '../auth/password.js';
import type { CreateUserDto } from './users.dto.js';

@Injectable()
export class UsersService {
  async findAll() {
    return await db.orm.public.AdminUser
      .select('id', 'username', 'displayName', 'role', 'createdAt', 'lockedUntil')
      .orderBy((user) => user.createdAt.desc()).all();
  }

  async create(data: CreateUserDto) {
    const username = data.username.trim().toLowerCase();
    if (await db.orm.public.AdminUser.where({ username }).first()) throw new ConflictException('Ya existe un usuario con ese nombre de acceso.');
    const user = await db.orm.public.AdminUser.create({ username, displayName: data.displayName.trim(), passwordHash: await hashPassword(data.password), role: data.role, mustChangePassword: false });
    return { id: user.id, username: user.username, displayName: user.displayName, role: user.role, createdAt: user.createdAt };
  }
}
