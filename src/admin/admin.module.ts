import { Module } from '@nestjs/common';
import { OwnerEarningModule } from '../owner-earning/owner-earning.module.js';
import { PaymentModule } from '../payment/payment.module.js';
import { TechnicianAssignmentModule } from '../technician-assignment/technician-assignment.module.js';
import { AdminCategoriesController } from './categories/admin-categories.controller.js';
import { AdminCategoriesService } from './categories/admin-categories.service.js';
import { AdminToolsController } from './tools/admin-tools.controller.js';
import { AdminToolsService } from './tools/admin-tools.service.js';
import { AdminToolUnitsController } from './tool-units/admin-tool-units.controller.js';
import { AdminToolUnitsService } from './tool-units/admin-tool-units.service.js';
import { AdminToolImagesController } from './tool-images/admin-tool-images.controller.js';
import { AdminToolImagesService } from './tool-images/admin-tool-images.service.js';
import { AdminPackagesController } from './packages/admin-packages.controller.js';
import { AdminPackagesService } from './packages/admin-packages.service.js';
import { AdminSettingsController } from './settings/admin-settings.controller.js';
import { AdminSettingsService } from './settings/admin-settings.service.js';
import { AdminUsersController } from './users/admin-users.controller.js';
import { AdminUsersService } from './users/admin-users.service.js';
import { DashboardController } from './dashboard/dashboard.controller.js';
import { DashboardService } from './dashboard/dashboard.service.js';

/**
 * Everything the admin dashboard calls. All routes are under /admin/*
 * and protected by JWT + ADMIN role (see AdminController decorator).
 */
@Module({
  imports: [PaymentModule, TechnicianAssignmentModule, OwnerEarningModule],
  controllers: [
    AdminCategoriesController,
    AdminToolsController,
    AdminToolUnitsController,
    AdminToolImagesController,
    AdminPackagesController,
    AdminSettingsController,
    AdminUsersController,
    DashboardController,
  ],
  providers: [
    AdminCategoriesService,
    AdminToolsService,
    AdminToolUnitsService,
    AdminToolImagesService,
    AdminPackagesService,
    AdminSettingsService,
    AdminUsersService,
    DashboardService,
  ],
})
export class AdminModule {}
