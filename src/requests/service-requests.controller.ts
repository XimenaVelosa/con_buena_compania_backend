import {
  BadRequestException, Controller, Delete, Get, Post, Body, Query, UseGuards,
  DefaultValuePipe, ParseIntPipe, Param, ParseUUIDPipe, Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { IsArray, IsBoolean, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { AdminGuard } from '../auth/admin.guard.js';
import { getActivityCatalog, TRANSPORT_EXCLUSION } from '../clients/activities-catalog.js';
import { getPrivacyNotice } from '../clients/privacy-notice.js';
import { db } from '../prisma/db.js';
import { CreateServiceRequestDto, REQUEST_DAYS, REQUEST_NOTICE_VERSION } from './create-service-request.dto.js';
import divipola from './divipola.json' with { type: 'json' };

const departments: Record<string, { name: string; municipalities: Record<string, string> }> = divipola.departments;
const catalog = getActivityCatalog();
const storedActivityPrefix = 'CBC_ACTIVITY_V1:';
const transportCostNote = 'Si se necesita transporte de un tercero, el cliente asume el costo del traslado.';
const activitiesWithOutings = new Set([
  'medical-appointments', 'shopping-support', 'personal-errands', 'pharmacy-pickup',
  'institutional-procedures', 'wellbeing-outside',
]);
const groups = [
  { title: 'Salud y farmacia', ids: ['medical-appointments', 'pharmacy-pickup'] },
  { title: 'Compras y diligencias', ids: ['shopping-support', 'personal-errands', 'institutional-procedures'] },
  { title: 'Tecnología y compañía', ids: ['digital-support', 'wellbeing-home', 'wellbeing-outside'] },
  { title: 'Otras actividades', ids: ['family-album'] },
].map(({ title, ids }) => ({
  title,
  activities: catalog.activities.filter((activity) => ids.includes(activity.id)).map((activity) => {
    const exclusions: string[] = activity.exclusions.filter((exclusion) =>
      exclusion !== TRANSPORT_EXCLUSION,
    );
    if (activitiesWithOutings.has(activity.id)) exclusions.push(`${TRANSPORT_EXCLUSION} ${transportCostNote}`);
    return { ...activity, exclusions };
  }),
}));

function requestNotice() {
  const privacy = getPrivacyNotice();
  const rightsEmails = 'comercial@conbuenacompania.com o novedades@conbuenacompania.com';
  return {
    version: REQUEST_NOTICE_VERSION,
    text: `Autorizo a ${privacy.controller} a usar los datos que suministre para responder mi solicitud, preparar una cotización y contactarme sobre el acompañamiento. Si indico un número alternativo de otra persona, cuento con su autorización para compartirlo. Puedo consultar, actualizar o rectificar mis datos, o solicitar su supresión, en ${rightsEmails}.`,
    policyUrl: privacy.policyUrl,
  };
}

function storedActivity(title: string, activityId: string, hoursPerDay: number, days: string[]) {
  return `${storedActivityPrefix}${JSON.stringify({ activityId, title, hoursPerDay, days })}`;
}

function readStoredActivity(value: string, hoursPerDay: number, days: readonly string[]) {
  if (value.startsWith(storedActivityPrefix)) {
    try {
      const parsed = JSON.parse(value.slice(storedActivityPrefix.length));
      if (typeof parsed?.title === 'string' && typeof parsed?.activityId === 'string'
        && typeof parsed?.hoursPerDay === 'number' && Array.isArray(parsed?.days)) return parsed;
    } catch {}
  }
  return { title: value, hoursPerDay, days: [...days] };
}

class ScheduleServiceRequestDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) visitDate!: string;
  @Matches(/^\d{2}:\d{2}$/) visitTime!: string;
  @IsString() @MinLength(3) @MaxLength(300) visitLocation!: string;
  @IsOptional() @IsString() @MaxLength(300) visitAddressDetails?: string;
  @IsString() @MinLength(2) @MaxLength(160) visitAgentName!: string;
  @IsIn(['Llamada', 'WhatsApp', 'Correo electrónico']) confirmationMethod!: string;
}

class SaveQuotationDto {
  @IsOptional() @IsUUID() clientId?: string;
  @IsArray() items!: Array<{ title: string; hours: number; frequency: number; hourlyRate: number; total: number }>;
  @IsOptional() @IsBoolean() approved?: boolean;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) approvalDate?: string;
  @IsOptional() @IsString() @MaxLength(160) approvedBy?: string;
  @IsOptional() @IsIn(['Llamada', 'WhatsApp', 'Correo electrónico', 'Firma presencial']) approvalMethod?: string;
}

function scheduleFromAuthorization(value: string) {
  try { return JSON.parse(value)?.scheduledVisit || null; } catch { return null; }
}

function quotationFromAuthorization(value: string) {
  try { return JSON.parse(value)?.quotation || null; } catch { return null; }
}

function presentRequest(item: any) {
  const stored = item.activities.map((activity: string) => readStoredActivity(activity, item.hoursPerDay, item.days));
  return {
    ...item,
    authorization: undefined,
    activities: stored.map((activity: any) => activity.title),
    activityAvailability: stored.map((activity: any) => ({ activityId: activity.activityId, title: activity.title, hoursPerDay: activity.hoursPerDay, days: activity.days })),
    scheduledVisit: scheduleFromAuthorization(item.authorization),
    quotation: quotationFromAuthorization(item.authorization),
  };
}

@Controller('service-requests')
export class ServiceRequestsController {
  @Get('options')
  options() {
    return { groups, days: REQUEST_DAYS, departments, notice: requestNotice(), scope: catalog.scopeNotice };
  }

  @Post()
  async create(@Body() input: CreateServiceRequestDto) {
    const department = departments[input.departmentCode];
    const municipality = department?.municipalities[input.municipalityCode];
    if (!municipality) throw new BadRequestException('Selecciona una ciudad o municipio del departamento indicado.');

    const availability = input.activityAvailability
      || input.activities.map((activityId) => ({ activityId, hoursPerDay: input.hoursPerDay, days: input.days }));
    const availabilityIds = availability.map((entry) => entry.activityId);
    if (new Set(availabilityIds).size !== availabilityIds.length
      || input.activities.some((activityId) => !availabilityIds.includes(activityId))
      || availabilityIds.some((activityId) => !input.activities.includes(activityId))) {
      throw new BadRequestException('Indica los días y las horas para cada actividad seleccionada.');
    }
    const data = {
      id: input.id,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      alternatePhone: input.alternatePhone,
      department: department.name,
      municipality,
      hoursPerDay: input.hoursPerDay,
      days: input.days,
      activities: catalog.activities.filter((activity) => input.activities.includes(activity.id)).map((activity) => {
        const schedule = availability.find((entry) => entry.activityId === activity.id)!;
        return storedActivity(activity.title, activity.id, schedule.hoursPerDay, schedule.days);
      }),
      authorization: JSON.stringify(requestNotice()),
    };
    const requests = db.orm.public.ServiceRequest;
    try {
      await requests.select('id').create(data);
    } catch (error) {
      // A retry with the same client-generated ID must not create a second request.
      if (!await requests.select('id').first({ id: input.id })) throw error;
    }
    return { received: true };
  }

  @Get()
  @UseGuards(AdminGuard)
  async list(@Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number) {
    if (!Number.isSafeInteger(page) || page < 1 || page > 100000) {
      throw new BadRequestException('Página inválida.');
    }
    const pageSize = 30;
    const items = await db.orm.public.ServiceRequest
      .select('id', 'fullName', 'email', 'phone', 'alternatePhone', 'department', 'municipality',
        'hoursPerDay', 'days', 'activities', 'authorization', 'createdAt')
      .orderBy([(request) => request.createdAt.desc(), (request) => request.id.desc()])
      .offset((page - 1) * pageSize)
      .limit(pageSize + 1)
      .all();
    return {
      items: items.slice(0, pageSize).map(presentRequest),
      hasNext: items.length > pageSize,
    };
  }

  @Get('scheduled')
  @UseGuards(AdminGuard)
  async scheduled() {
    const items = await db.orm.public.ServiceRequest
      .select('id', 'fullName', 'email', 'phone', 'alternatePhone', 'department', 'municipality',
        'hoursPerDay', 'days', 'activities', 'authorization', 'createdAt')
      .orderBy((request) => request.createdAt.desc()).all();
    return items.map(presentRequest).filter((item) => item.scheduledVisit);
  }

  @Post(':id/schedule')
  @UseGuards(AdminGuard)
  async schedule(@Param('id', ParseUUIDPipe) id: string, @Body() input: ScheduleServiceRequestDto, @Req() request: Request & { adminUser: { id: string } }) {
    const serviceRequest = await db.orm.public.ServiceRequest.first({ id });
    if (!serviceRequest) throw new BadRequestException('No se encontró la solicitud.');
    let authorization: Record<string, unknown> = {};
    try { authorization = JSON.parse(serviceRequest.authorization); } catch {}
    if (!(authorization.quotation as { approved?: boolean } | undefined)?.approved) throw new BadRequestException('La cotización debe estar aprobada antes de agendar la visita.');
    const scheduledVisit = { visitDate: input.visitDate, visitTime: input.visitTime, visitLocation: input.visitLocation.trim(), visitAddressDetails: input.visitAddressDetails?.trim() || '', visitAgentName: input.visitAgentName.trim(), confirmationMethod: input.confirmationMethod, status: 'pending', scheduledAt: new Date().toISOString(), scheduledBy: request.adminUser.id };
    await db.orm.public.ServiceRequest.where({ id }).update({ authorization: JSON.stringify({ ...authorization, scheduledVisit }) });
    return { scheduled: true, scheduledVisit };
  }

  @Post(':id/quotation')
  @UseGuards(AdminGuard)
  async saveQuotation(@Param('id', ParseUUIDPipe) id: string, @Body() input: SaveQuotationDto, @Req() request: Request & { adminUser: { id: string } }) {
    const serviceRequest = await db.orm.public.ServiceRequest.first({ id });
    if (!serviceRequest) throw new BadRequestException('No se encontró la solicitud.');
    if (!input.items.length || input.items.some((item) => typeof item?.title !== 'string' || !item.title.trim()
      || !Number.isFinite(item.hours) || item.hours <= 0 || !Number.isFinite(item.frequency) || item.frequency <= 0
      || !Number.isFinite(item.hourlyRate) || item.hourlyRate <= 0 || !Number.isFinite(item.total) || item.total <= 0)) {
      throw new BadRequestException('Registra un valor válido para cada servicio de la cotización.');
    }
    let authorization: Record<string, unknown> = {};
    try { authorization = JSON.parse(serviceRequest.authorization); } catch {}
    const approved = input.approved === true;
    if (approved && (!input.approvalDate || !input.approvedBy?.trim() || !input.approvalMethod)) {
      throw new BadRequestException('Completa la fecha, la persona y el medio de aprobación.');
    }
    const items = input.items.map((item) => ({ title: item.title.trim(), hours: item.hours, frequency: item.frequency, hourlyRate: item.hourlyRate, total: item.total }));
    const quotation = { version: 1, clientId: input.clientId || null, items, total: items.reduce((sum, item) => sum + item.total, 0), approved, approvalDate: approved ? input.approvalDate : null, approvedBy: approved ? input.approvedBy!.trim() : null, approvalMethod: approved ? input.approvalMethod : null, savedAt: new Date().toISOString(), savedBy: request.adminUser.id };
    await db.orm.public.ServiceRequest.where({ id }).update({ authorization: JSON.stringify({ ...authorization, quotation }) });
    return { saved: true, quotation };
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    const serviceRequest = await db.orm.public.ServiceRequest.first({ id });
    if (!serviceRequest) throw new BadRequestException('No se encontró la solicitud.');
    await db.orm.public.ServiceRequest.where({ id }).delete();
    return { deleted: true };
  }
}
