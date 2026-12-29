import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { CustomerDashboardService } from './customer-dashboard.service';

// Route /dashboard/customer, kintu code ta Member 3 er claims folder e thake
@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('dashboard')
export class CustomerDashboardController {
  constructor(private readonly dashboardService: CustomerDashboardService) {}

  @Get('customer')
  @Roles(Role.CUSTOMER)
  @ApiOperation({
    summary:
      'Your warranties and claims: active, expiring in 30 days, open claims, latest 5 (Customer)',
  })
  customer(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.customer(user.id);
  }
}
