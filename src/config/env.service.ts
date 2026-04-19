import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './env';

@Injectable()
export class EnvService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  private get<K extends keyof Env>(key: K): Env[K] {
    return this.config.get(key, { infer: true });
  }

  get nodeEnv(): Env['NODE_ENV'] {
    return this.get('NODE_ENV');
  }

  get port(): Env['PORT'] {
    return this.get('PORT');
  }

  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }

  get anthropicApiKey(): Env['ANTHROPIC_API_KEY'] {
    return this.get('ANTHROPIC_API_KEY');
  }

  get openaiApiKey(): Env['OPENAI_API_KEY'] {
    return this.get('OPENAI_API_KEY');
  }

  get supabaseUrl(): Env['SUPABASE_URL'] {
    return this.get('SUPABASE_URL');
  }

  get supabaseServiceRoleKey(): Env['SUPABASE_SERVICE_ROLE_KEY'] {
    return this.get('SUPABASE_SERVICE_ROLE_KEY');
  }

  get supabaseJwtSecret(): Env['SUPABASE_JWT_SECRET'] {
    return this.get('SUPABASE_JWT_SECRET');
  }

  get frontendOrigin(): Env['FRONTEND_ORIGIN'] {
    return this.get('FRONTEND_ORIGIN');
  }

  get stripeSecretKey(): Env['STRIPE_SECRET_KEY'] {
    return this.get('STRIPE_SECRET_KEY');
  }

  get stripeWebhookSecret(): Env['STRIPE_WEBHOOK_SECRET'] {
    return this.get('STRIPE_WEBHOOK_SECRET');
  }
}
