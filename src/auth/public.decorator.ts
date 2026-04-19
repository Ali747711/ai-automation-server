import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'auth:isPublic';

/**
 * Marks a route or controller as exempt from the global `AuthGuard`.
 * Use for endpoints that must be reachable without a Supabase JWT,
 * e.g. `GET /api/health` and `POST /api/billing/webhook`.
 */
export const Public = (): MethodDecorator & ClassDecorator =>
  SetMetadata(IS_PUBLIC_KEY, true);
