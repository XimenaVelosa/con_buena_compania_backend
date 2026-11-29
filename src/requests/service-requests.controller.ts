import {
  BadRequestException, Controller, Get, Post, Body, Query, UseGuards,
  DefaultValuePipe, ParseIntPipe,
} from '@nestjs/common';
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
        'hoursPerDay', 'days', 'activities', 'createdAt')
      .orderBy([(request) => request.createdAt.desc(), (request) => request.id.desc()])
      .offset((page - 1) * pageSize)
      .limit(pageSize + 1)
      .all();
    return {
      items: items.slice(0, pageSize).map((item) => {
        const stored = item.activities.map((activity) => readStoredActivity(activity, item.hoursPerDay, item.days));
        return {
          ...item,
          activities: stored.map((activity) => activity.title),
          activityAvailability: stored.map((activity) => ({
            activityId: activity.activityId,
            title: activity.title,
            hoursPerDay: activity.hoursPerDay,
            days: activity.days,
          })),
        };
      }),
      hasNext: items.length > pageSize,
    };
  }
}
