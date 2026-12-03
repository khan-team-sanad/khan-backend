import { Controller, Get, Query } from '@nestjs/common';
import { PaymentService } from './payment.service.js';
import { FilterPaymentsDto } from './dto/filter-payments.dto.js';
import { PaymentsSummaryDto } from './dto/payments-summary.dto.js';
import { Roles } from '../common/decoraters/roles.decorater.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';

@Roles(EnumRoles.ADMIN)
@Controller('payments')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Get()
  findAll(@Query() query: FilterPaymentsDto) {
    return this.paymentService.findAll(query);
  }

  @Get('summary')
  summary(@Query() query: PaymentsSummaryDto) {
    return this.paymentService.summary(query);
  }
}