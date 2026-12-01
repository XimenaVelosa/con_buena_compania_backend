import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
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

  async resetPassword(id: string, password: string) {
    const user = await db.orm.public.AdminUser.first({ id });
    if (!user) throw new NotFoundException('No se encontró el usuario.');
    const passwordHash = await hashPassword(password);
    await db.transaction(async (tx) => {
      await tx.orm.public.AdminUser.where({ id }).update({ passwordHash, mustChangePassword: false, failedLoginAttempts: 0, lockedUntil: null });
      await tx.orm.public.AdminSession.where({ userId: id }).delete();
    });
    return { ok: true };
  }

  async remove(id: string, currentUserId: string) {
    const user = await db.orm.public.AdminUser.first({ id });
    if (!user) throw new NotFoundException('No se encontró el usuario.');
    if (id === currentUserId) throw new BadRequestException('No puedes eliminar la cuenta con la que tienes la sesión abierta.');
    if (user.role === 'admin') {
      const administrators = await db.orm.public.AdminUser.where({ role: 'admin' }).all();
      if (administrators.length <= 1) throw new BadRequestException('Debe permanecer al menos una cuenta administradora.');
    }
    await db.orm.public.AdminUser.where({ id }).delete();
    return { deleted: true };
  }
}
