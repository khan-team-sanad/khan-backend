// owner-earning.controller.ts  (the owner's own page)
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { OwnerEarningService } from './owner-earning.service.js';
import { FilterMyEarningsDto } from './dto/filter-my-earnings.dto.js';
import { Roles } from '../common/decoraters/roles.decorater.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';
import { CurrentUser } from '../common/decoraters/user.decorater.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/guards.roles.js';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(EnumRoles.OWNER)
@Controller('owner-earnings')
export class OwnerEarningController {
  constructor(private readonly service: OwnerEarningService) {}

  @Get('my')
  getMyEarnings(@CurrentUser('id') ownerId: number, @Query() query: FilterMyEarningsDto) {
    return this.service.getMyEarnings(ownerId, query);
  }

  @Get('my/summary')
  getMySummary(@CurrentUser('id') ownerId: number) {
    return this.service.getMySummary(ownerId);
  }

  @Get('my/payouts')
  getMyPayouts(
    @CurrentUser('id') ownerId: number,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.service.getMyPayouts(ownerId, page && +page, limit && +limit);
  }
}
