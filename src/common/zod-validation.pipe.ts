import { Injectable, PipeTransform } from '@nestjs/common';
import { ZodType } from 'zod';
import { ValidationError } from './errors';

/**
 * Per-route zod validation pipe.
 *
 * Usage:
 *   @Post()
 *   create(@Body(new ZodValidationPipe(MySchema)) dto: MyDto) { ... }
 */
@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        path: i.path.join('.') || '(root)',
        message: i.message,
      }));
      throw new ValidationError('Invalid request payload', details);
    }
    return result.data;
  }
}
