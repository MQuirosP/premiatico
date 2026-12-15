import { z } from 'zod';

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(3, 'Ingresá tu usuario o correo').toLowerCase().optional(),
    email: z.string().trim().min(3, 'Ingresá tu usuario o correo').toLowerCase().optional(),
    password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  })
  .refine((data) => Boolean(data.identifier || data.email), {
    message: 'Ingresá tu usuario o correo electrónico',
    path: ['identifier'],
  });

export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(8, 'Ingresá tu contraseña actual').max(128),
    newPassword: z
      .string()
      .min(8, 'La nueva contraseña debe tener al menos 8 caracteres')
      .max(128),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'La nueva contraseña debe ser distinta a la actual',
    path: ['newPassword'],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const updateThemePreferenceSchema = z.object({
  themePreference: z.enum(['light', 'dark', 'system']),
});

export type UpdateThemePreferenceInput = z.infer<typeof updateThemePreferenceSchema>;
