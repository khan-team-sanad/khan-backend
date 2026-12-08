import { Get, Query } from '@nestjs/common';
import { AdminController } from '../common/admin-controller.decorator.js';
import { DashboardService } from './dashboard.service.js';
import { DashboardQueryDto } from './dto/dashboard-query.dto.js';

@AdminController('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  getDashboard(@Query() query: DashboardQueryDto) {
    return this.dashboard.getDashboard(query);
  }
}
