import { Reflector } from '@nestjs/core';
import { ExecutionContext } from '@nestjs/common';
import { SignJWT } from 'jose';
import { AuthGuard } from './auth.guard';
import { UnauthorizedError } from '../common/errors';
import { EnvService } from '../config/env.service';
import { IS_PUBLIC_KEY } from './public.decorator';
import type { Request } from 'express';

const SECRET = 'test-jwt-secret-please-rotate';
const SUPABASE_URL = 'https://example.supabase.co';
const ISSUER = `${SUPABASE_URL}/auth/v1`;

const envStub: Partial<EnvService> = {
  supabaseJwtSecret: SECRET,
  supabaseUrl: SUPABASE_URL,
};

async function signToken(
  claims: Record<string, unknown>,
  options: { expiresIn?: string; secret?: string; audience?: string } = {},
): Promise<string> {
  const secret = new TextEncoder().encode(options.secret ?? SECRET);
  const jwt = new SignJWT(claims)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(options.audience ?? 'authenticated');
  if (options.expiresIn !== undefined) {
    jwt.setExpirationTime(options.expiresIn);
  }
  return jwt.sign(secret);
}

function mockContext(
  request: Partial<Request>,
  reflectorReturn: boolean = false,
): { context: ExecutionContext; reflector: Reflector } {
  const reflector = new Reflector();
  jest
    .spyOn(reflector, 'getAllAndOverride')
    .mockImplementation((key) =>
      key === IS_PUBLIC_KEY ? reflectorReturn : undefined,
    );

  const context = {
    switchToHttp: () => ({ getRequest: <T>() => request as T }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;

  return { context, reflector };
}

function buildGuard(reflector: Reflector): AuthGuard {
  return new AuthGuard(envStub as EnvService, reflector);
}

describe('AuthGuard', () => {
  it('allows requests to handlers marked @Public()', async () => {
    const { context, reflector } = mockContext({}, true);
    const guard = buildGuard(reflector);
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('rejects when the Authorization header is missing', async () => {
    const { context, reflector } = mockContext({ headers: {} });
    const guard = buildGuard(reflector);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });

  it('rejects when the scheme is not Bearer', async () => {
    const { context, reflector } = mockContext({
      headers: { authorization: 'Basic abc.def.ghi' },
    });
    const guard = buildGuard(reflector);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });

  it('rejects a token signed with the wrong secret', async () => {
    const token = await signToken(
      { sub: 'user-1', email: 'user@example.com' },
      { expiresIn: '1h', secret: 'different-secret' },
    );
    const { context, reflector } = mockContext({
      headers: { authorization: `Bearer ${token}` },
    });
    const guard = buildGuard(reflector);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });

  it('rejects an expired token', async () => {
    // `exp` in the past — jose will reject as expired.
    const secret = new TextEncoder().encode(SECRET);
    const token = await new SignJWT({
      sub: 'user-1',
      email: 'user@example.com',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt(Math.floor(Date.now() / 1000) - 3600)
      .setIssuer(ISSUER)
      .setAudience('authenticated')
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(secret);

    const { context, reflector } = mockContext({
      headers: { authorization: `Bearer ${token}` },
    });
    const guard = buildGuard(reflector);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });

  it('rejects a token missing the email claim', async () => {
    const token = await signToken({ sub: 'user-1' }, { expiresIn: '1h' });
    const { context, reflector } = mockContext({
      headers: { authorization: `Bearer ${token}` },
    });
    const guard = buildGuard(reflector);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });

  it('attaches the user to the request on a valid token', async () => {
    const token = await signToken(
      { sub: 'user-123', email: 'alice@example.com' },
      { expiresIn: '1h' },
    );
    const request = {
      headers: { authorization: `Bearer ${token}` },
    } as Partial<Request>;
    const { context, reflector } = mockContext(request);
    const guard = buildGuard(reflector);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({
      id: 'user-123',
      email: 'alice@example.com',
    });
  });
});
