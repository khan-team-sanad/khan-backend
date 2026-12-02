import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { InspectionService } from './inspection.service.js';
import { CreateInspectionDto } from './dto/create-inspection.dto.js';
import { UpdateInspectionDto } from './dto/update-inspection.dto.js';

@Controller('inspection')
export class InspectionController {
  constructor(private readonly inspectionService: InspectionService) {}

  // HANDOVER INSPECTION (create)
  @Post('handover')
  createHandover(@Body() createInspectionDto: CreateInspectionDto) {
    return this.inspectionService.createHandover(createInspectionDto);
  }

  // RETURN INSPECTION (update existing)
  @Patch(':id/return')
  createReturn(@Param('id') id: string, @Body() updateInspectionDto: UpdateInspectionDto) {
    return this.inspectionService.createReturn(+id, updateInspectionDto);
  }

  @Get()
  findAll() {
    return this.inspectionService.findAll();
  }

  @Get('handover')
  findHandoverInspections() {
    return this.inspectionService.findHandoverInspections();
  }

  @Get('return')
  findReturnInspections() {
    return this.inspectionService.findReturnInspections();
  }

  @Get('booking-item/:bookingItemId')
  findByBookingItem(@Param('bookingItemId') bookingItemId: string) {
    return this.inspectionService.findByBookingItem(+bookingItemId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.inspectionService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateInspectionDto: UpdateInspectionDto) {
    return this.inspectionService.update(+id, updateInspectionDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.inspectionService.remove(+id);
  }
}