import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { auditLogQuerySchema } from './audit.schema.js';
import { auditService } from './audit.service.js';

export const auditController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const query = auditLogQuerySchema.parse(req.query);
      if (query.format === 'csv') {
        const csv = await auditService.exportCsv(query);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="audit-logs.csv"');
        return res.status(200).send(csv);
      }

      const result = await auditService.list(query);
      return sendSuccess(res, 200, 'Audit logs retrieved', result);
    } catch (err) {
      next(err);
    }
  },
};
