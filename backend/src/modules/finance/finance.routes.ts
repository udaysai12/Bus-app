import { Router, NextFunction, Request, Response } from 'express';
import { LedgerEntryType, OperatorKycStatus, SettlementStatus } from '@prisma/client';
import { z } from 'zod';
import {
  getScopedOperatorId,
  requireAdmin,
  requireAuth,
  requireSuperAdmin,
} from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import { ForbiddenError, sendSuccess } from '../../utils/apiResponse';
import * as financeService from './finance.service';

const router = Router();
router.use(requireAuth, requireAdmin);

const createOperatorSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().optional(),
  contactPhone: z.string().optional(),
  commissionRate: z.number().min(0).max(50).optional(),
  subscriptionPlan: z.string().optional(),
  gstNumber: z.string().optional(),
  panNumber: z.string().optional(),
  kycStatus: z.nativeEnum(OperatorKycStatus).optional(),
  adminAccount: z
    .object({
      fullName: z.string().min(2),
      email: z.string().email().optional(),
      phone: z.string().optional(),
      password: z.string().min(6),
    })
    .optional(),
});

router.get('/operators', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await financeService.listOperators(getScopedOperatorId(req.user));
    sendSuccess(res, data, 'Operators retrieved');
  } catch (err) {
    next(err);
  }
});

router.post(
  '/operators',
  requireSuperAdmin,
  validateRequest({ body: createOperatorSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await financeService.createOperatorWithAdmin(req.body);
      sendSuccess(res, data, 'Operator onboarded', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.patch('/operators/:operatorId', requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await financeService.updateOperator(String(req.params.operatorId), req.body);
    sendSuccess(res, data, 'Operator updated');
  } catch (err) {
    next(err);
  }
});

router.post('/operators/:operatorId/documents', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scoped = getScopedOperatorId(req.user);
    const operatorId = String(req.params.operatorId);
    if (scoped && scoped !== operatorId) throw new ForbiddenError('Operator scope mismatch');
    const data = await financeService.addOperatorDocument(operatorId, req.body);
    sendSuccess(res, data, 'Operator KYC document uploaded', 201);
  } catch (err) {
    next(err);
  }
});

router.patch('/operator-documents/:docId', requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await financeService.reviewOperatorDocument(String(req.params.docId), req.body);
    sendSuccess(res, data, 'KYC document reviewed');
  } catch (err) {
    next(err);
  }
});

router.get('/ledger', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scoped = getScopedOperatorId(req.user);
    const operatorId = scoped ?? (req.query.operatorId ? String(req.query.operatorId) : null);
    const type = req.query.type ? (String(req.query.type) as LedgerEntryType) : undefined;
    const data = await financeService.listLedgerEntries({ operatorId, type });
    sendSuccess(res, data, 'Financial ledger retrieved');
  } catch (err) {
    next(err);
  }
});

router.get('/settlements', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scoped = getScopedOperatorId(req.user);
    const operatorId = scoped ?? (req.query.operatorId ? String(req.query.operatorId) : null);
    const data = await financeService.listSettlements(operatorId);
    sendSuccess(res, data, 'Operator settlements retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/settlements/generate', requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await financeService.generateSettlement(req.body);
    sendSuccess(res, data, 'Settlement batch generated', 201);
  } catch (err) {
    next(err);
  }
});

router.patch('/settlements/:settlementId/status', requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await financeService.updateSettlementStatus(String(req.params.settlementId), {
      status: req.body.status as SettlementStatus,
      payoutRef: req.body.payoutRef,
    });
    sendSuccess(res, data, 'Settlement updated');
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await financeService.listAuditLogs();
    sendSuccess(res, data, 'Audit logs retrieved');
  } catch (err) {
    next(err);
  }
});

router.get('/branches', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await financeService.listBranches(getScopedOperatorId(req.user));
    sendSuccess(res, data, 'Branches & counters retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/branches', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scoped = getScopedOperatorId(req.user);
    const data = await financeService.createBranch({
      ...req.body,
      operatorId: scoped ?? req.body.operatorId,
    });
    sendSuccess(res, data, 'Branch created', 201);
  } catch (err) {
    next(err);
  }
});

router.post('/counters', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scoped = getScopedOperatorId(req.user);
    const data = await financeService.createCounter({
      ...req.body,
      operatorId: scoped ?? req.body.operatorId,
    });
    sendSuccess(res, data, 'Counter created', 201);
  } catch (err) {
    next(err);
  }
});

export default router;
