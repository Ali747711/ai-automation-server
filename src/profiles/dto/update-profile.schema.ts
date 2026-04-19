import { z } from 'zod';

export const UpdateProfileSchema = z
  .object({
    full_name: z.string().trim().min(1).max(200).nullable().optional(),
    avatar_url: z.url().max(2048).nullable().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, {
    message: 'At least one field must be provided',
  });

export type UpdateProfileDto = z.infer<typeof UpdateProfileSchema>;
