import { prisma } from '../../config/prisma';
import { NotFoundError } from '../../utils/apiResponse';

export async function listPassengers(userId: string) {
  return prisma.passenger.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
}

export async function createPassenger(userId: string, data: Record<string, unknown>) {
  return prisma.passenger.create({
    data: {
      userId,
      fullName: String(data.fullName),
      age: Number(data.age),
      gender: data.gender as never,
      passengerType: String(data.passengerType ?? 'ADULT'),
      isDefault: Boolean(data.isDefault ?? false),
    },
  });
}

export async function updatePassenger(
  userId: string,
  passengerId: string,
  data: Record<string, unknown>
) {
  const existing = await prisma.passenger.findFirst({ where: { id: passengerId, userId } });
  if (!existing) throw new NotFoundError('Saved passenger not found');

  return prisma.passenger.update({
    where: { id: passengerId },
    data: {
      ...(data.fullName !== undefined ? { fullName: String(data.fullName) } : {}),
      ...(data.age !== undefined ? { age: Number(data.age) } : {}),
      ...(data.gender !== undefined ? { gender: data.gender as never } : {}),
      ...(data.passengerType !== undefined ? { passengerType: String(data.passengerType) } : {}),
      ...(data.isDefault !== undefined ? { isDefault: Boolean(data.isDefault) } : {}),
    },
  });
}

export async function deletePassenger(userId: string, passengerId: string) {
  const existing = await prisma.passenger.findFirst({ where: { id: passengerId, userId } });
  if (!existing) throw new NotFoundError('Saved passenger not found');

  await prisma.passenger.delete({ where: { id: passengerId } });
  return { deleted: true };
}
