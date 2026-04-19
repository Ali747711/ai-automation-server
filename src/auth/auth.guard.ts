import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import {
  createRemoteJWKSet,
  decodeProtectedHeader,
  jwtVerify,
  type JWTVerifyGetKey,
} from 'jose';
import { EnvService } from '../config/env.service';
import { UnauthorizedError } from '../common/errors';
import { IS_PUBLIC_KEY } from './public.decorator';
import type { AuthenticatedUser } from './types';

const ASYMMETRIC_ALGS = ['ES256', 'RS256'] as const;

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly secret: Uint8Array;
  private readonly jwks: JWTVerifyGetKey;
  private readonly issuer: string;

  constructor(
    private readonly env: EnvService,
    private readonly reflector: Reflector,
  ) {
    this.secret = new TextEncoder().encode(this.env.supabaseJwtSecret);
    const base = this.env.supabaseUrl.replace(/\/$/, '');
    this.issuer = `${base}/auth/v1`;
    this.jwks = createRemoteJWKSet(
      new URL(`${this.issuer}/.well-known/jwks.json`),
    );
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const token = extractBearer(request.headers.authorization);
    if (!token) {
      throw new UnauthorizedError('Missing bearer token');
    }

    const payload = await this.verify(token);
    request.user = payload;
    return true;
  }

  private async verify(token: string): Promise<AuthenticatedUser> {
    try {
      const header = decodeProtectedHeader(token);
      const alg = header.alg ?? '';
      const common = {
        issuer: this.issuer,
        audience: 'authenticated',
      };

      const { payload } = alg.startsWith('HS')
        ? await jwtVerify(token, this.secret, {
            ...common,
            algorithms: ['HS256'],
          })
        : await jwtVerify(token, this.jwks, {
            ...common,
            algorithms: [...ASYMMETRIC_ALGS],
          });

      const sub = payload.sub;
      const email = payload.email;
      if (typeof sub !== 'string' || sub.length === 0) {
        throw new UnauthorizedError('Token missing sub claim');
      }
      if (typeof email !== 'string' || email.length === 0) {
        throw new UnauthorizedError('Token missing email claim');
      }
      return { id: sub, email };
    } catch (err) {
      if (err instanceof UnauthorizedError) throw err;
      throw new UnauthorizedError('Invalid or expired token');
    }
  }
}

function extractBearer(header: string | undefined): string | null {
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}
