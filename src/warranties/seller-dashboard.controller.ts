import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { SellerDashboardService } from './seller-dashboard.service';

// The route is /dashboard/seller, but the code stays in the warranties folder,
// the same way /dashboard/customer lives in the claims folder.
@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('dashboard')
export class SellerDashboardController {
  constructor(private readonly dashboardService: SellerDashboardService) {}

  @Get('seller')
  @Roles(Role.SELLER)
  @ApiOperation({
    summary:
      'Your products and warranties: active, waiting for verification, expiring in 30 days, open claims, latest 5 (Seller)',
  })
  seller(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.seller(user.id);
  }
}
