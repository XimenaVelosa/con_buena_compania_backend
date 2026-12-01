import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { db } from '../prisma/db.js';

@Injectable()
export class CompanionService {
  async ordersForDate(companionId: string, serviceDate: string) {
    const clients = await db.orm.public.Client.select('id', 'fullName', 'phone', 'nextContact').all();
    const results: any[] = [];
    for (const client of clients) {
      try {
        const stored = client.nextContact ? JSON.parse(client.nextContact) : null;
        if (stored?.format !== 'cbc-service-orders-v1' || !Array.isArray(stored.items)) continue;
        for (const order of stored.items) {
          if (order?.assignedCompanionId === companionId && order.serviceDate === serviceDate) {
            results.push({ ...order, clientId: client.id, clientName: client.fullName, clientPhone: client.phone || '' });
          }
        }
      } catch { /* Ignore older unstructured follow-up notes. */ }
    }
    return results.sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));
  }

  async startOrder(companionId: string, orderId: string) {
    const clients = await db.orm.public.Client.select('id', 'nextContact').all();
    for (const client of clients) {
      let stored: any;
      try { stored = client.nextContact ? JSON.parse(client.nextContact) : null; } catch { continue; }
      if (stored?.format !== 'cbc-service-orders-v1' || !Array.isArray(stored.items)) continue;
      const index = stored.items.findIndex((order: any) => order?.id === orderId);
      if (index < 0) continue;
      const order = stored.items[index];
      if (order.assignedCompanionId !== companionId) throw new ForbiddenException('Esta orden no está asignada a tu cuenta.');
      if (order.status === 'in_progress' && order.startedAt) return { started: true, startedAt: order.startedAt };
      const startedAt = new Date().toISOString();
      stored.items[index] = { ...order, status: 'in_progress', startedAt };
      await db.orm.public.Client.where({ id: client.id }).update({ nextContact: JSON.stringify(stored) });
      return { started: true, startedAt };
    }
    throw new NotFoundException('No se encontró la orden de servicio.');
  }
}
