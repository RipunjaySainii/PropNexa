import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles, type AuthenticatedUser } from '../../common/auth.decorators';
import { JwtAuthGuard } from '../../common/jwt-auth.guard';
import { MfaGuard } from '../../common/mfa.guard';
import { RolesGuard } from '../../common/roles.guard';

@ApiTags('admin')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard, MfaGuard)
@Roles('OPS_ADMIN', 'SUPER_ADMIN')
export class AdminController {
  @Get('ping')
  ping(@CurrentUser() user: AuthenticatedUser) {
    return {
      ok: true,
      role: user.role,
      mfaVerified: user.mfa_verified,
      timestamp: new Date().toISOString(),
    };
  }
}
