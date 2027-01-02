import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { PartsCostQueryDto } from './dto/parts-cost-query.dto';
import { TopProductsQueryDto } from './dto/top-products-query.dto';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('claims-by-status')
  @ApiOperation({ summary: 'Number of claims in each status (Admin)' })
  claimsByStatus() {
    return this.reportsService.claimsByStatus();
  }

  @Get('claims-by-month')
  @ApiOperation({
    summary: 'Number of claims in each of the last 12 months (Admin)',
  })
  claimsByMonth() {
    return this.reportsService.claimsByMonth();
  }

  @Get('repair-time')
  @ApiOperation({ summary: 'Average repair days by month (Admin)' })
  repairTime() {
    return this.reportsService.repairTime();
  }

  @Get('top-products')
  @ApiOperation({ summary: 'Products with the most claims (Admin)' })
  topProducts(@Query() query: TopProductsQueryDto) {
    return this.reportsService.topProducts(query.limit);
  }

  @Get('parts-cost')
  @ApiOperation({
    summary: 'Cost of parts used in completed repairs, by date (Admin)',
  })
  partsCost(@Query() query: PartsCostQueryDto) {
    return this.reportsService.partsCost(query);
  }
}
