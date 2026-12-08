import { Router, NextFunction, Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { NotFoundError, sendSuccess } from '../../utils/apiResponse';

const router = Router();

router.get(
  '/schedules/:scheduleId/boarding-points',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schedule = await prisma.busSchedule.findUnique({
        where: { id: String(req.params.scheduleId) },
        include: {
          route: {
            include: {
              boardingPoints: {
                include: { station: true },
                orderBy: { offsetMinutes: 'asc' },
              },
            },
          },
        },
      });
      if (!schedule) throw new NotFoundError('Schedule not found');

      const points = schedule.route.boardingPoints.map((bp) => {
        const departureTime = new Date(schedule.departureTime.getTime() + bp.offsetMinutes * 60000);
        const reportingTime = new Date(departureTime.getTime() - bp.reportingMinutes * 60000);
        return {
          ...bp,
          departureTime,
          reportingTime,
        };
      });
      sendSuccess(res, points, 'Boarding points retrieved');
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/schedules/:scheduleId/dropping-points',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schedule = await prisma.busSchedule.findUnique({
        where: { id: String(req.params.scheduleId) },
        include: {
          route: {
            include: {
              droppingPoints: {
                include: { station: true },
                orderBy: { offsetMinutes: 'asc' },
              },
            },
          },
        },
      });
      if (!schedule) throw new NotFoundError('Schedule not found');

      const points = schedule.route.droppingPoints.map((dp) => {
        const arrivalTime = new Date(schedule.arrivalTime.getTime() + dp.offsetMinutes * 60000);
        return {
          ...dp,
          arrivalTime,
        };
      });
      sendSuccess(res, points, 'Dropping points retrieved');
    } catch (err) {
      next(err);
    }
  }
);

export default router;
