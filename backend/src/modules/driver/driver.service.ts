import { IncidentStatus, IncidentType, ScheduleStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ForbiddenError, NotFoundError } from '../../utils/apiResponse';
import {
  emitTripIncident,
  emitTripLocation,
  emitScheduleStatus,
} from '../../realtime/socket';
import {
  checkGpsDestinationProximity,
  DestinationAlertMode,
  dispatchDestinationAlert,
} from '../notifications/destinationAlert.service';

async function assertDriverAssigned(driverId: string, scheduleId: string) {
  const assignment = await prisma.tripAssignment.findFirst({
    where: { driverId, scheduleId, isActive: true },
  });
  if (!assignment) {
    throw new ForbiddenError('You are not assigned as driver for this schedule');
  }
  return assignment;
}

export async function listDriverTrips(driverId: string) {
  const assignments = await prisma.tripAssignment.findMany({
    where: { driverId, isActive: true },
    include: {
      schedule: {
        include: {
          bus: { include: { operator: true } },
          route: {
            include: {
              originCity: true,
              destinationCity: true,
              stops: { include: { station: true }, orderBy: { stopOrder: 'asc' } },
            },
          },
          inspections: { orderBy: { createdAt: 'desc' }, take: 1 },
          gpsLocations: { orderBy: { recordedAt: 'desc' }, take: 1 },
          incidents: { where: { status: { not: IncidentStatus.RESOLVED } } },
        },
      },
    },
    orderBy: { schedule: { departureTime: 'asc' } },
  });

  return assignments.map((a) => ({
    assignmentId: a.id,
    scheduleId: a.schedule.id,
    departureTime: a.schedule.departureTime,
    arrivalTime: a.schedule.arrivalTime,
    status: a.schedule.status,
    bus: {
      id: a.schedule.bus.id,
      name: a.schedule.bus.name,
      busNumber: a.schedule.bus.busNumber,
      operatorName: a.schedule.bus.operator.name,
    },
    route: {
      originCity: a.schedule.route.originCity.name,
      destinationCity: a.schedule.route.destinationCity.name,
      stops: a.schedule.route.stops,
    },
    latestInspection: a.schedule.inspections[0] ?? null,
    latestGps: a.schedule.gpsLocations[0] ?? null,
    openIncidentsCount: a.schedule.incidents.length,
  }));
}

export async function submitInspection(
  driverId: string,
  scheduleId: string,
  input: {
    odometerKm?: number;
    checklist: Record<string, boolean>;
    photoUrls?: string[];
    notes?: string;
    passed?: boolean;
  }
) {
  await assertDriverAssigned(driverId, scheduleId);
  const allOk = input.passed ?? Object.values(input.checklist).every(Boolean);
  return prisma.vehicleInspection.create({
    data: {
      scheduleId,
      driverUserId: driverId,
      odometerKm: input.odometerKm,
      checklist: input.checklist,
      photoUrls: input.photoUrls ?? [],
      notes: input.notes,
      passed: allOk,
    },
  });
}

export async function updateTripStatus(
  driverId: string,
  scheduleId: string,
  status: ScheduleStatus
) {
  await assertDriverAssigned(driverId, scheduleId);
  const updated = await prisma.busSchedule.update({
    where: { id: scheduleId },
    data: { status },
  });
  emitScheduleStatus(scheduleId, status);
  if (status === ScheduleStatus.COMPLETED) {
    await dispatchDestinationAlert({
      scheduleId,
      mode: 'REACHED',
      deduplicatePerBooking: true,
    });
  }
  return updated;
}

export async function publishGpsPing(
  driverId: string,
  scheduleId: string,
  input: {
    latitude: number;
    longitude: number;
    speedKmh?: number;
    heading?: number;
    stopName?: string;
  }
) {
  await assertDriverAssigned(driverId, scheduleId);
  const ping = await prisma.gpsLocation.create({
    data: {
      scheduleId,
      driverUserId: driverId,
      latitude: input.latitude,
      longitude: input.longitude,
      speedKmh: input.speedKmh,
      heading: input.heading,
      stopName: input.stopName,
    },
  });
  emitTripLocation(scheduleId, {
    scheduleId,
    latitude: ping.latitude,
    longitude: ping.longitude,
    speedKmh: ping.speedKmh,
    heading: ping.heading,
    stopName: ping.stopName,
    recordedAt: ping.recordedAt.toISOString(),
  });
  await checkGpsDestinationProximity({
    scheduleId,
    latitude: ping.latitude,
    longitude: ping.longitude,
    stopName: ping.stopName ?? undefined,
  });
  return ping;
}

export async function sendDestinationAlert(
  driverId: string,
  scheduleId: string,
  input: { mode?: DestinationAlertMode; stopName?: string; message?: string }
) {
  await assertDriverAssigned(driverId, scheduleId);
  return dispatchDestinationAlert({
    scheduleId,
    mode: input.mode ?? 'REACHED',
    stopName: input.stopName,
    customMessage: input.message,
  });
}

export async function reportTripIncident(
  reporterUserId: string,
  scheduleId: string,
  input: {
    type: IncidentType;
    severity?: string;
    description: string;
    delayMinutes?: number;
  },
  skipDriverCheck = false
) {
  if (!skipDriverCheck) {
    await assertDriverAssigned(reporterUserId, scheduleId);
  } else {
    const exists = await prisma.busSchedule.findUnique({ where: { id: scheduleId } });
    if (!exists) throw new NotFoundError('Bus schedule not found');
  }

  const incident = await prisma.tripIncident.create({
    data: {
      scheduleId,
      reportedByUserId: reporterUserId,
      type: input.type,
      severity: input.severity ?? (input.type === IncidentType.ACCIDENT ? 'CRITICAL' : 'HIGH'),
      description: input.description.trim(),
      delayMinutes: input.delayMinutes,
      status: IncidentStatus.OPEN,
    },
  });

  emitTripIncident(scheduleId, incident);
  return incident;
}
