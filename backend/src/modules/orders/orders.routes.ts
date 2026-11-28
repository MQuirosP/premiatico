import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { validate } from '../../middlewares/validate.js';
import {
  cancelOrderSchema,
  createOrderSchema,
  customerOrderLookupSchema,
  orderLookupParamsSchema,
  orderLookupQuerySchema,
} from './orders.schema.js';
import {
  cancelPendingOrder,
  createOrderFromSession,
  getPublicOrderByReference,
  getStampedPassForPublicOrder,
  lookupPublicOrdersByCustomer,
} from './orders.service.js';

export const publicOrdersRouter = Router();

publicOrdersRouter.post(
  '/',
  validate({ body: createOrderSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req.body as z.infer<typeof createOrderSchema>;
      const result = await createOrderFromSession(data);
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  },
);

publicOrdersRouter.post(
  '/lookup',
  validate({ body: customerOrderLookupSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { identifier } = req.body as z.infer<typeof customerOrderLookupSchema>;
      const orders = await lookupPublicOrdersByCustomer(identifier);
      res.status(200).json({ success: true, data: { orders } });
    } catch (error) {
      next(error);
    }
  },
);

publicOrdersRouter.get(
  '/:publicReference',
  validate({ params: orderLookupParamsSchema, query: orderLookupQuerySchema }),
  async (req: Request<{ publicReference: string }>, res: Response, next: NextFunction) => {
    try {
      const { token } = req.query as z.infer<typeof orderLookupQuerySchema>;
      const order = await getPublicOrderByReference(req.params.publicReference, token);
      res.status(200).json({ success: true, data: { order } });
    } catch (error) {
      next(error);
    }
  },
);

const stampedPassQuerySchema = z.object({
  number: z
    .string()
    .trim()
    .regex(/^\d{1,5}$/)
    .optional(),
  token: z.string().trim().min(16).optional(),
  dl: z.string().trim().min(16).optional(),
});

publicOrdersRouter.get(
  '/:publicReference/stamped-pass',
  validate({ params: orderLookupParamsSchema, query: stampedPassQuerySchema }),
  async (req: Request<{ publicReference: string }>, res: Response, next: NextFunction) => {
    try {
      const { number, token, dl } = req.query as z.infer<typeof stampedPassQuerySchema>;
      const headerToken = req.header('x-order-token')?.trim() || undefined;
      const { buffer, filename } = await getStampedPassForPublicOrder(
        req.params.publicReference,
        number,
        { token: headerToken ?? token, dl },
      );
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.status(200).send(buffer);
    } catch (error) {
      next(error);
    }
  },
);

publicOrdersRouter.post(
  '/:publicReference/cancel',
  validate({ params: orderLookupParamsSchema, body: cancelOrderSchema }),
  async (req: Request<{ publicReference: string }>, res: Response, next: NextFunction) => {
    try {
      const { accessToken } = req.body as z.infer<typeof cancelOrderSchema>;
      const result = await cancelPendingOrder(req.params.publicReference, accessToken);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  },
);
