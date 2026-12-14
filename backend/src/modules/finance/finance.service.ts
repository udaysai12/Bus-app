import bcrypt from 'bcryptjs';
import {
  LedgerEntryType,
  OperatorKycStatus,
  SettlementStatus,
  UserRole,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../utils/apiResponse';

export async function listOperators(scopedOperatorId?: string | null) {
  return prisma.busOperator.findMany({
    where: scopedOperatorId ? { id: scopedOperatorId } : {},
    include: {
      documents: { orderBy: { createdAt: 'desc' } },
      branches: { include: { counters: true } },
      _count: { select: { buses: true, staffProfiles: true, settlements: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function createOperatorWithAdmin(input: {
  name: string;
  description?: string;
  contactPhone?: string;
  commissionRate?: number;
  subscriptionPlan?: string;
  gstNumber?: string;
  panNumber?: string;
  kycStatus?: OperatorKycStatus;
  adminAccount?: {
    fullName: string;
    email?: string;
    phone?: string;
    password: string;
  };
}) {
  const exists = await prisma.busOperator.findUnique({ where: { name: input.name.trim() } });
  if (exists) {
    throw new ConflictError('An operator with this name already exists');
  }

  return prisma.$transaction(async (tx) => {
    const operator = await tx.busOperator.create({
      data: {
        name: input.name.trim(),
        description: input.description,
        contactPhone: input.contactPhone,
        commissionRate: input.commissionRate ?? 10,
        subscriptionPlan: input.subscriptionPlan ?? 'PRO',
        gstNumber: input.gstNumber,
        panNumber: input.panNumber,
        kycStatus: input.kycStatus ?? OperatorKycStatus.PENDING,
      },
    });

    let adminUser = null;
    if (input.adminAccount) {
      const passwordHash = await bcrypt.hash(input.adminAccount.password, 10);
      adminUser = await tx.user.create({
        data: {
          email: input.adminAccount.email?.toLowerCase(),
          phone: input.adminAccount.phone,
          passwordHash,
          role: UserRole.OPERATOR_ADMIN,
          operatorId: operator.id,
          isVerified: true,
          profile: { create: { fullName: input.adminAccount.fullName.trim() } },
          notificationPref: { create: {} },
        },
        select: { id: true, email: true, phone: true, role: true, operatorId: true },
      });
    }

    return { operator, adminUser };
  });
}

export async function updateOperator(
  operatorId: string,
  input: {
    commissionRate?: number;
    kycStatus?: OperatorKycStatus;
    subscriptionPlan?: string;
    isActive?: boolean;
    gstNumber?: string;
    panNumber?: string;
  }
) {
  const existing = await prisma.busOperator.findUnique({ where: { id: operatorId } });
  if (!existing) throw new NotFoundError('Operator not found');

  return prisma.busOperator.update({
    where: { id: operatorId },
    data: {
      ...(input.commissionRate !== undefined ? { commissionRate: input.commissionRate } : {}),
      ...(input.kycStatus !== undefined ? { kycStatus: input.kycStatus } : {}),
      ...(input.subscriptionPlan !== undefined
        ? { subscriptionPlan: input.subscriptionPlan }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.gstNumber !== undefined ? { gstNumber: input.gstNumber } : {}),
      ...(input.panNumber !== undefined ? { panNumber: input.panNumber } : {}),
    },
  });
}

export async function addOperatorDocument(
  operatorId: string,
  input: { docType: string; docUrl: string; notes?: string }
) {
  const op = await prisma.busOperator.findUnique({ where: { id: operatorId } });
  if (!op) throw new NotFoundError('Operator not found');
  return prisma.operatorDocument.create({
    data: {
      operatorId,
      docType: input.docType,
      docUrl: input.docUrl,
      notes: input.notes,
      status: OperatorKycStatus.PENDING,
    },
  });
}

export async function reviewOperatorDocument(
  documentId: string,
  input: { status: OperatorKycStatus; notes?: string }
) {
  const doc = await prisma.operatorDocument.findUnique({ where: { id: documentId } });
  if (!doc) throw new NotFoundError('KYC document not found');

  return prisma.operatorDocument.update({
    where: { id: documentId },
    data: {
      status: input.status,
      notes: input.notes ?? doc.notes,
      reviewedAt: new Date(),
    },
  });
}

export async function listLedgerEntries(params: {
  operatorId?: string | null;
  type?: LedgerEntryType;
  limit?: number;
}) {
  const entries = await prisma.ledgerEntry.findMany({
    where: {
      ...(params.operatorId ? { operatorId: params.operatorId } : {}),
      ...(params.type ? { type: params.type } : {}),
    },
    include: {
      operator: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: params.limit ?? 100,
  });

  const totals = entries.reduce(
    (acc, e) => {
      if (e.type === LedgerEntryType.BOOKING_CREDIT) acc.grossBookings += e.amount;
      if (e.type === LedgerEntryType.COMMISSION_DEBIT) acc.commissionTotal += e.amount;
      if (e.type === LedgerEntryType.REFUND_DEBIT) acc.refundTotal += e.amount;
      if (e.type === LedgerEntryType.COUNTER_CASH_IN) acc.counterCashTotal += e.amount;
      return acc;
    },
    { grossBookings: 0, commissionTotal: 0, refundTotal: 0, counterCashTotal: 0 }
  );

  return { entries, totals };
}

export async function listSettlements(operatorId?: string | null) {
  return prisma.operatorSettlement.findMany({
    where: operatorId ? { operatorId } : {},
    include: { operator: { select: { id: true, name: true, commissionRate: true } } },
    orderBy: { createdAt: 'desc' },
  });
}

export async function generateSettlement(input: {
  operatorId: string;
  periodStart: string;
  periodEnd: string;
}) {
  const start = new Date(input.periodStart);
  const end = new Date(input.periodEnd);
  if (end <= start) throw new BadRequestError('periodEnd must be after periodStart');

  const entries = await prisma.ledgerEntry.findMany({
    where: {
      operatorId: input.operatorId,
      createdAt: { gte: start, lte: end },
    },
  });

  const grossBookings = entries
    .filter((e) => e.type === LedgerEntryType.BOOKING_CREDIT)
    .reduce((sum, e) => sum + e.amount, 0);
  const commissionAmount = entries
    .filter((e) => e.type === LedgerEntryType.COMMISSION_DEBIT)
    .reduce((sum, e) => sum + e.amount, 0);
  const refundsAmount = entries
    .filter((e) => e.type === LedgerEntryType.REFUND_DEBIT)
    .reduce((sum, e) => sum + e.amount, 0);
  const netPayable =
    Math.round((grossBookings - commissionAmount - refundsAmount) * 100) / 100;

  return prisma.operatorSettlement.create({
    data: {
      operatorId: input.operatorId,
      periodStart: start,
      periodEnd: end,
      grossBookings,
      commissionAmount,
      refundsAmount,
      netPayable,
      status: SettlementStatus.PENDING,
    },
    include: { operator: { select: { id: true, name: true } } },
  });
}

export async function updateSettlementStatus(
  settlementId: string,
  input: { status: SettlementStatus; payoutRef?: string }
) {
  const s = await prisma.operatorSettlement.findUnique({ where: { id: settlementId } });
  if (!s) throw new NotFoundError('Settlement not found');

  return prisma.$transaction(async (tx) => {
    const updated = await tx.operatorSettlement.update({
      where: { id: settlementId },
      data: {
        status: input.status,
        payoutRef: input.payoutRef ?? s.payoutRef,
        paidAt: input.status === SettlementStatus.PAID ? new Date() : s.paidAt,
      },
    });
    if (input.status === SettlementStatus.PAID && s.status !== SettlementStatus.PAID) {
      await tx.ledgerEntry.create({
        data: {
          operatorId: s.operatorId,
          type: LedgerEntryType.OPERATOR_SETTLEMENT,
          amount: Math.max(0, s.netPayable),
          direction: 'DEBIT',
          description: `Operator settlement payout (${s.id.slice(0, 8)})`,
          reference: input.payoutRef ?? s.id,
        },
      });
    }
    return updated;
  });
}

export async function listAuditLogs(limit = 100) {
  return prisma.auditLog.findMany({
    take: limit,
    orderBy: { createdAt: 'desc' },
    include: {
      adminUser: {
        include: {
          user: { select: { email: true, profile: { select: { fullName: true } } } },
        },
      },
    },
  });
}

export async function listBranches(operatorId?: string | null) {
  return prisma.branch.findMany({
    where: operatorId ? { operatorId } : {},
    include: { operator: { select: { id: true, name: true } }, counters: true },
    orderBy: { createdAt: 'desc' },
  });
}

export async function createBranch(input: {
  operatorId: string;
  name: string;
  city: string;
  address: string;
}) {
  return prisma.branch.create({
    data: {
      operatorId: input.operatorId,
      name: input.name.trim(),
      city: input.city.trim(),
      address: input.address.trim(),
    },
  });
}

export async function createCounter(input: {
  operatorId: string;
  branchId?: string;
  name: string;
  code: string;
}) {
  return prisma.counter.create({
    data: {
      operatorId: input.operatorId,
      branchId: input.branchId || null,
      name: input.name.trim(),
      code: input.code.trim().toUpperCase(),
    },
  });
}
