import { AdminRole, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { ConflictError, NotFoundError } from '../../core/errors.js';
import { emailSchema, sanitizedString } from '../../core/input-sanitizers.js';
import { prisma } from '../../core/prisma.js';
import { requireAdminAuth, requireAdminRole } from '../../middlewares/authAdmin.js';
import { validate } from '../../middlewares/validate.js';
import { recordAuditLog } from '../audit/audit.service.js';

const adminUserSelect = {
  id: true,
  name: true,
  username: true,
  email: true,
  role: true,
  isActive: true,
  defaultCommissionBps: true,
  cashFundAmount: true,
  createdAt: true,
  updatedAt: true,
} as const;

const adminUserIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

const createAdminUserSchema = z.object({
  name: sanitizedString(2, 100, 'Ingresá el nombre completo'),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{3,40}$/, 'Usuario inválido (3-40 caracteres alfanuméricos, . _ -)')
    .optional()
    .nullable(),
  email: emailSchema,
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(128),
  role: z
    .enum([AdminRole.OPERATOR, AdminRole.SUPER_ADMIN, AdminRole.SELLER])
    .default(AdminRole.OPERATOR),
  defaultCommissionBps: z.coerce.number().int().min(0).max(10000).optional().default(0),
  cashFundAmount: z.coerce.number().int().min(0).max(100_000_000).optional().default(0),
});

const updateAdminUserSchema = z
  .object({
    name: sanitizedString(2, 100).optional(),
    username: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9._-]{3,40}$/, 'Usuario inválido (3-40 caracteres alfanuméricos, . _ -)')
      .optional()
      .nullable(),
    role: z.enum([AdminRole.OPERATOR, AdminRole.SUPER_ADMIN, AdminRole.SELLER]).optional(),
    isActive: z.boolean().optional(),
    defaultCommissionBps: z.coerce.number().int().min(0).max(10000).optional(),
    cashFundAmount: z.coerce.number().int().min(0).max(100_000_000).optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.username !== undefined ||
      data.role !== undefined ||
      data.isActive !== undefined ||
      data.defaultCommissionBps !== undefined ||
      data.cashFundAmount !== undefined,
    { message: 'Debés enviar al menos un campo para actualizar' },
  );

const resetAdminPasswordSchema = z.object({
  newPassword: z.string().min(8, 'La nueva contraseña debe tener al menos 8 caracteres').max(128),
});

export const adminUsersRouter = Router();
adminUsersRouter.use(requireAdminAuth, requireAdminRole(AdminRole.SUPER_ADMIN));

adminUsersRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const users = await prisma.adminUser.findMany({
      orderBy: [{ createdAt: 'asc' }],
      select: adminUserSelect,
    });
    res.status(200).json({ success: true, data: { users } });
  } catch (error) {
    next(error);
  }
});

adminUsersRouter.post(
  '/',
  validate({ body: createAdminUserSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof createAdminUserSchema>;
      const normalizedEmail = body.email.toLowerCase();
      const normalizedUsername = body.username ? body.username.toLowerCase() : null;
      const passwordHash = await bcrypt.hash(body.password, 12);

      const user = await prisma.$transaction(async (tx) => {
        const created = await tx.adminUser.create({
          data: {
            name: body.name,
            email: normalizedEmail,
            username: normalizedUsername,
            passwordHash,
            role: body.role,
            isActive: true,
            defaultCommissionBps: body.defaultCommissionBps,
            cashFundAmount: body.cashFundAmount,
          },
          select: adminUserSelect,
        });

        if (body.role === AdminRole.SELLER && body.cashFundAmount > 0) {
          await tx.sellerAccountMovement.create({
            data: {
              sellerId: created.id,
              type: 'OPENING_FUND',
              amount: body.cashFundAmount,
              balanceAfter: body.cashFundAmount,
              notes: 'Fondo de caja inicial al crear vendedor',
              createdById: req.admin!.id,
            },
          });
        }

        return created;
      });

      await recordAuditLog({
        actorId: req.admin!.id,
        action: 'ADMIN_USER_CREATED',
        entityType: 'AdminUser',
        entityId: user.id,
        metadata: {
          email: user.email,
          username: user.username,
          role: user.role,
        },
      });

      res.status(201).json({ success: true, data: { user } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        next(new ConflictError('Ya existe un usuario administrativo con ese correo o usuario'));
        return;
      }
      next(error);
    }
  },
);

adminUsersRouter.patch(
  '/:id',
  validate({ params: adminUserIdParamSchema, body: updateAdminUserSchema }),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const targetId = req.params.id;
      const actorId = req.admin!.id;
      const body = req.body as z.infer<typeof updateAdminUserSchema>;

      if (targetId === actorId && body.isActive === false) {
        throw new ConflictError('No podés desactivar tu propia cuenta');
      }
      if (targetId === actorId && body.role && body.role !== AdminRole.SUPER_ADMIN) {
        throw new ConflictError('No podés cambiar tu propio rol de SUPER_ADMIN');
      }

      const updated = await prisma.$transaction(async (tx) => {
        const existing = await tx.adminUser.findUnique({
          where: { id: targetId },
          select: adminUserSelect,
        });
        if (!existing) {
          throw new NotFoundError('Usuario administrativo no encontrado');
        }

        const nextRole = body.role ?? existing.role;
        const nextActive = body.isActive ?? existing.isActive;
        const losesSuperAdmin =
          existing.role === AdminRole.SUPER_ADMIN &&
          existing.isActive &&
          (nextRole !== AdminRole.SUPER_ADMIN || !nextActive);

        if (losesSuperAdmin) {
          const otherActiveSuperAdmins = await tx.adminUser.count({
            where: {
              id: { not: targetId },
              role: AdminRole.SUPER_ADMIN,
              isActive: true,
            },
          });
          if (otherActiveSuperAdmins === 0) {
            throw new ConflictError('Debe existir al menos un SUPER_ADMIN activo en el sistema');
          }
        }

        const user = await tx.adminUser.update({
          where: { id: targetId },
          data: {
            ...(body.name !== undefined ? { name: body.name } : {}),
            ...(body.username !== undefined
              ? { username: body.username ? body.username.toLowerCase() : null }
              : {}),
            ...(body.role !== undefined ? { role: body.role } : {}),
            ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
            ...(body.defaultCommissionBps !== undefined
              ? { defaultCommissionBps: body.defaultCommissionBps }
              : {}),
            ...(body.cashFundAmount !== undefined ? { cashFundAmount: body.cashFundAmount } : {}),
          },
          select: adminUserSelect,
        });

        await recordAuditLog(
          {
            actorId,
            action: 'ADMIN_USER_UPDATED',
            entityType: 'AdminUser',
            entityId: user.id,
            metadata: {
              role: user.role,
              isActive: user.isActive,
            },
          },
          tx,
        );

        return user;
      });

      res.status(200).json({ success: true, data: { user: updated } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        next(new ConflictError('Ya existe otro usuario administrativo con ese nombre de usuario'));
        return;
      }
      next(error);
    }
  },
);

adminUsersRouter.post(
  '/:id/reset-password',
  validate({ params: adminUserIdParamSchema, body: resetAdminPasswordSchema }),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const targetId = req.params.id;
      const { newPassword } = req.body as z.infer<typeof resetAdminPasswordSchema>;

      const existing = await prisma.adminUser.findUnique({
        where: { id: targetId },
        select: { id: true, email: true },
      });
      if (!existing) {
        throw new NotFoundError('Usuario administrativo no encontrado');
      }

      const passwordHash = await bcrypt.hash(newPassword, 12);
      await prisma.adminUser.update({
        where: { id: targetId },
        data: { passwordHash },
      });

      await recordAuditLog({
        actorId: req.admin!.id,
        action: 'ADMIN_USER_PASSWORD_RESET',
        entityType: 'AdminUser',
        entityId: targetId,
        metadata: { email: existing.email },
      });

      res.status(200).json({
        success: true,
        data: { message: 'Contraseña restablecida correctamente.' },
      });
    } catch (error) {
      next(error);
    }
  },
);
