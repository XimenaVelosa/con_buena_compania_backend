import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { getPrivacyNotice, SENSITIVE_FIELDS } from './privacy-notice.js';
import { createActivityPreferences } from './activity-preferences.js';
import { db } from '../prisma/db.js';
import type { CreateClientDto } from './dto/create-client.dto.js';
import type { CreateServiceOrderDto } from './dto/create-service-order.dto.js';
import { randomUUID } from 'node:crypto';

@Injectable()
export class ClientsService {
  async findAll() {
    return await db.orm.public.Client.select('id', 'fullName', 'phone', 'address', 'visitDate', 'visitTime', 'visitLocation', 'visitAgentName', 'createdAt')
      .orderBy((client) => client.createdAt.desc()).all();
  }

  async findOne(id: string) {
    const client = await db.orm.public.Client.first({ id });
    if (!client) throw new NotFoundException('No se encontró el registro.');
    let serviceOrders: unknown[] = [];
    let pba: unknown = null;
    try {
      const storedOrders = client.nextContact ? JSON.parse(client.nextContact) : null;
      if (storedOrders?.format === 'cbc-service-orders-v1' && Array.isArray(storedOrders.items)) { serviceOrders = storedOrders.items; pba = storedOrders.pba || null; }
    } catch { /* Older records may contain plain follow-up notes. */ }
    try {
      const stored = client.preferences ? JSON.parse(client.preferences) : null;
      if (stored?.format === 'cbc-vision-hearing-v1') return { ...client, preferences: stored.general || null, visionHearingNeeds: stored.visionHearingNeeds || null, visionHearingNotes: stored.visionHearingNotes || null, serviceOrders, pba };
    } catch { /* Older records store preferences as plain text. */ }
    return { ...client, visionHearingNeeds: null, visionHearingNotes: null, serviceOrders, pba };
  }

  async savePba(id: string, document: string, recordedBy: string) {
    const client = await db.orm.public.Client.first({ id });
    if (!client) throw new NotFoundException('No se encontró el cliente.');
    let fields: unknown;
    try { fields = JSON.parse(document); } catch { throw new BadRequestException('El contenido del PBA no es válido.'); }
    if (!fields || typeof fields !== 'object' || Array.isArray(fields) || Object.entries(fields).length > 150 || Object.entries(fields).some(([key, value]) => !/^[a-zA-Z][a-zA-Z0-9_]{0,60}$/.test(key) || typeof value !== 'string' || value.length > 5000)) throw new BadRequestException('Revisa los campos del PBA.');
    let stored: any;
    try { stored = client.nextContact ? JSON.parse(client.nextContact) : null; } catch { /* Preserve older free-text follow-up notes. */ }
    if (stored?.format !== 'cbc-service-orders-v1' || !Array.isArray(stored.items)) stored = { format: 'cbc-service-orders-v1', items: [], previousNextContact: client.nextContact || null };
    stored.pba = { fields, updatedAt: new Date().toISOString(), updatedBy: recordedBy };
    await db.orm.public.Client.where({ id }).update({ nextContact: JSON.stringify(stored) });
    return { saved: true, pba: stored.pba };
  }

  async remove(id: string) {
    const client = await db.orm.public.Client.first({ id });
    if (!client) throw new NotFoundException('No se encontró el cliente.');
    await db.orm.public.Client.where({ id }).delete();
    return { deleted: true };
  }

  async createServiceOrder(id: string, data: CreateServiceOrderDto, recordedBy: string) {
    const client = await db.orm.public.Client.first({ id });
    if (!client) throw new NotFoundException('No se encontró el cliente.');
    const companion = await db.orm.public.AdminUser.first({ id: data.companionUserId });
    if (!companion || companion.role !== 'companion') throw new BadRequestException('Selecciona un acompañante válido.');
    let stored: any;
    try {
      stored = client.nextContact ? JSON.parse(client.nextContact) : null;
    } catch { /* Start a new structured order history. */ }
    if (stored?.format !== 'cbc-service-orders-v1' || !Array.isArray(stored.items)) stored = { format: 'cbc-service-orders-v1', items: [], previousNextContact: client.nextContact || null };
    const order = {
      id: randomUUID(), activity: data.activity.trim(), serviceDate: data.serviceDate,
      startTime: data.startTime, hours: data.hours, address: data.address.trim(),
      notes: data.notes?.trim() || '', status: 'scheduled', assignedCompanionId: companion.id,
      assignedCompanionName: companion.displayName, createdAt: new Date().toISOString(), recordedBy,
    };
    stored.items.push(order);
    await db.orm.public.Client.where({ id }).update({ nextContact: JSON.stringify(stored) });
    return { created: true, order };
  }

  async updateServiceOrder(id: string, orderId: string, data: CreateServiceOrderDto, updatedBy: string) {
    const client = await db.orm.public.Client.first({ id });
    if (!client) throw new NotFoundException('No se encontró el cliente.');
    const companion = await db.orm.public.AdminUser.first({ id: data.companionUserId });
    if (!companion || companion.role !== 'companion') throw new BadRequestException('Selecciona un acompañante válido.');
    let stored: any;
    try { stored = client.nextContact ? JSON.parse(client.nextContact) : null; } catch { /* No structured orders. */ }
    const index = stored?.format === 'cbc-service-orders-v1' && Array.isArray(stored.items) ? stored.items.findIndex((item: any) => item?.id === orderId) : -1;
    if (index < 0) throw new NotFoundException('No se encontró la orden de servicio.');
    const order = { ...stored.items[index], activity: data.activity.trim(), serviceDate: data.serviceDate, startTime: data.startTime, hours: data.hours, address: data.address.trim(), notes: data.notes?.trim() || '', assignedCompanionId: companion.id, assignedCompanionName: companion.displayName, updatedAt: new Date().toISOString(), updatedBy };
    stored.items[index] = order;
    await db.orm.public.Client.where({ id }).update({ nextContact: JSON.stringify(stored) });
    return { updated: true, order };
  }

  async deleteServiceOrder(id: string, orderId: string) {
    const client = await db.orm.public.Client.first({ id });
    if (!client) throw new NotFoundException('No se encontró el cliente.');
    let stored: any;
    try { stored = client.nextContact ? JSON.parse(client.nextContact) : null; } catch { /* No structured orders. */ }
    const index = stored?.format === 'cbc-service-orders-v1' && Array.isArray(stored.items) ? stored.items.findIndex((item: any) => item?.id === orderId) : -1;
    if (index < 0) throw new NotFoundException('No se encontró la orden de servicio.');
    stored.items.splice(index, 1);
    await db.orm.public.Client.where({ id }).update({ nextContact: JSON.stringify(stored) });
    return { deleted: true };
  }

  async create(data: CreateClientDto, recordedBy: string) {
    const notice = getPrivacyNotice();
    if (!data.authorization || data.authorization.personalData !== true || data.authorization.truthfulness !== true) throw new BadRequestException('Se requiere la autorización de datos personales y la declaración de veracidad.');
    if (data.authorization.version !== notice.version || data.authorization.noticeHash !== notice.hash) throw new BadRequestException('El aviso cambió. Revisa nuevamente la autorización antes de guardar.');
    if (!data.authorization.signerName.trim()) throw new BadRequestException('Indica quién manifestó la autorización.');
    if (data.authorization.signerRole === 'representante' && !data.authorization.representativeBasis?.trim()) throw new BadRequestException('Indica el fundamento de la representación.');
    if (!data.authorization.sensitiveData && SENSITIVE_FIELDS.some((field) => data[field]?.trim() && data[field]?.trim() !== '[]')) throw new BadRequestException('No incluyas datos de salud o cuidado sin autorización explícita para datos sensibles.');
    const activityPreferences = data.activitySelection ? createActivityPreferences(data.activitySelection, recordedBy) : undefined;
    const dataAuthorization = JSON.stringify({
      ...data.authorization,
      signerName: data.authorization.signerName.trim(),
      representativeBasis: data.authorization.signerRole === 'representante' ? data.authorization.representativeBasis?.trim() : undefined,
      recordedAt: new Date().toISOString(), recordedBy,
      noticeText: notice.text, controller: notice.controller, email: notice.email, phone: notice.phone, policyUrl: notice.policyUrl,
      contactDetailsComplete: notice.configured,
      captureMethod: 'declaracion-electronica-en-visita',
    });
    let sourceRequest: any = null;
    let sourceAuthorization: Record<string, any> = {};
    if (data.serviceRequestId) {
      sourceRequest = await db.orm.public.ServiceRequest.first({ id: data.serviceRequestId });
      if (!sourceRequest) throw new BadRequestException('No se encontró la solicitud asociada a esta visita.');
      try { sourceAuthorization = JSON.parse(sourceRequest.authorization); } catch {}
      if (!sourceAuthorization.scheduledVisit) throw new BadRequestException('La solicitud no tiene una visita agendada.');
    }
    const client = await db.orm.public.Client.create({
      dataAuthorization,
      visitDate: data.visitDate,
      visitTime: data.visitTime,
      visitLocation: data.visitLocation,
      visitLatitude: data.visitLatitude,
      visitLongitude: data.visitLongitude,
      visitAgentName: data.visitAgentName,
      fullName: data.fullName,
      approximateAge: data.approximateAge,
      phone: data.phone,
      address: data.address,
      requesterName: data.requesterName,
      requesterRelationship: data.requesterRelationship,
      payerName: data.payerName,
      guardianIdNumber: data.guardianIdNumber,
      guardianAddress: data.guardianAddress,
      guardianPhone: data.guardianPhone,
      knowsVisit: data.knowsVisit ?? false,
      mobilityNeeds: data.mobilityNeeds,
      mobilityNotes: data.mobilityNotes,
      independentActivities: activityPreferences ? JSON.stringify(activityPreferences.selectedActivities.map((activity) => activity.title)) : data.independentActivities,
      activityPreferences: activityPreferences ? JSON.stringify(activityPreferences) : undefined,
      independenceNotes: data.independenceNotes,
      homeAccessConditions: data.homeAccessConditions,
      homeSafetyNotes: data.homeSafetyNotes,
      medicationSupport: data.medicationSupport,
      personalCareSupport: data.personalCareSupport,
      outingConditions: data.outingConditions,
      transportPlan: data.transportPlan,
      homeSafetyConditions: data.homeSafetyConditions,
      emergencyContacts: data.emergencyContacts,
      preferences: data.visionHearingNeeds || data.visionHearingNotes
        ? JSON.stringify({ format: 'cbc-vision-hearing-v1', general: data.preferences || '', visionHearingNeeds: data.visionHearingNeeds || '', visionHearingNotes: data.visionHearingNotes || '' })
        : data.preferences,
      visitConclusion: data.visitConclusion,
      recommendedServices: data.recommendedServices,
      nextContact: data.nextContact,
      finalNotes: data.finalNotes,
    });
    if (sourceRequest) {
      const scheduledVisit = { ...sourceAuthorization.scheduledVisit, status: 'completed', clientId: client.id, completedAt: new Date().toISOString(), completedBy: recordedBy };
      await db.orm.public.ServiceRequest.where({ id: sourceRequest.id }).update({ authorization: JSON.stringify({ ...sourceAuthorization, scheduledVisit }) });
    }
    return client;
  }
}
