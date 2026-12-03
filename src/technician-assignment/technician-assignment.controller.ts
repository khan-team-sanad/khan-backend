import { Controller, Get, Param, ParseIntPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { TechnicianAssignmentService } from './technician-assignment.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/guards.roles.js';
import { Roles } from '../common/decoraters/roles.decorater.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';
import { CurrentUser } from '../common/decoraters/user.decorater.js';
import { FilterMyJobsDto, FilterOpenRequestsDto } from './dto/filter-technician-requests.dto.js';

// The technician's own pages (spec 4.2).
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(EnumRoles.TECHNICIAN)
@Controller('technician-requests')
export class TechnicianAssignmentController {
  constructor(private readonly service: TechnicianAssignmentService) {}

  @Get('open')
  getOpenRequests(@CurrentUser('id') technicianId: number, @Query() query: FilterOpenRequestsDto) {
    return this.service.getOpenRequests(technicianId, query);
  }

  @Get('my')
  getMyJobs(@CurrentUser('id') technicianId: number, @Query() query: FilterMyJobsDto) {
    return this.service.getMyJobs(technicianId, query);
  }

  @Get('my/summary')
  getMySummary(@CurrentUser('id') technicianId: number) {
    return this.service.getMySummary(technicianId);
  }

  @Get('my/payouts')
  getMyPayouts(
    @CurrentUser('id') technicianId: number,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.service.getMyPayouts(technicianId, page && +page, limit && +limit);
  }

  @Get('my/:id')
  getMyJob(@CurrentUser('id') technicianId: number, @Param('id', ParseIntPipe) id: number) {
    return this.service.getMyJob(technicianId, id);
  }

  @Patch(':id/accept')
  accept(@CurrentUser('id') technicianId: number, @Param('id', ParseIntPipe) id: number) {
    return this.service.accept(technicianId, id);
  }

  @Patch(':id/complete')
  complete(@CurrentUser('id') technicianId: number, @Param('id', ParseIntPipe) id: number) {
    return this.service.complete(technicianId, id);
  }
}
