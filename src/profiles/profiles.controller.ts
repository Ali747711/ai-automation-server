import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ProfilesService, type Profile } from './profiles.service';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { UpdateProfileSchema } from './dto/update-profile.schema';
import type { UpdateProfileDto } from './dto/update-profile.schema';

@Controller('profile')
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Get()
  get(@CurrentUser() user: AuthenticatedUser): Promise<Profile> {
    return this.profiles.getByUserId(user.id);
  }

  @Patch()
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(UpdateProfileSchema)) body: UpdateProfileDto,
  ): Promise<Profile> {
    return this.profiles.update(user.id, body);
  }
}
