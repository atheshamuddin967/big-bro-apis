import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ReportsService } from './reports.service';
import {
  CreateReportDto,
  UpdateReportDto,
  QueryReportsDto,
} from './dto/reports.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { User } from '@prisma/client';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  /**
   * POST /v1/reports
   * Create a new report (User, Company Admin, or Guard can report)
   */
  @Post()
  @UseGuards(JwtAuthGuard)
  async createReport(@CurrentUser() user: User, @Body() dto: CreateReportDto) {
    const userRole =
      user.role === UserRole.COMPANY_ADMIN ? 'COMPANY_ADMIN' : 'USER';
    return this.reportsService.create(
      user.id,
      user.fullName,
      user.email,
      userRole,
      dto,
    );
  }

  /**
   * GET /v1/reports
   * Get all reports
   * - Super Admin sees all reports
   * - Company Admin sees only their company's guard reports
   */
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.COMPANY_ADMIN)
  async getAllReports(
    @CurrentUser() user: User,
    @Query() query: QueryReportsDto,
  ) {
    // Get company ID for company admin
    let userCompanyId;
    if (user.role === UserRole.COMPANY_ADMIN) {
      const company = await this.reportsService['prisma'].company.findFirst({
        where: { userId: user.id },
      });
      userCompanyId = company?.id;
    }

    return this.reportsService.findAll(
      user.role,
      user.id,
      userCompanyId,
      query,
    );
  }

  /**
   * GET /v1/reports/stats
   * Get report statistics
   */
  @Get('stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.COMPANY_ADMIN)
  async getReportStats(@CurrentUser() user: User) {
    // Get company ID for company admin
    let userCompanyId;
    if (user.role === UserRole.COMPANY_ADMIN) {
      const company = await this.reportsService['prisma'].company.findFirst({
        where: { userId: user.id },
      });
      userCompanyId = company?.id;
    }

    return this.reportsService.getStats(user.role, userCompanyId);
  }

  /**
   * GET /v1/reports/:id
   * Get a single report by ID
   */
  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.COMPANY_ADMIN)
  async getReportById(@Param('id') id: string, @CurrentUser() user: User) {
    // Get company ID for company admin
    let userCompanyId;
    if (user.role === UserRole.COMPANY_ADMIN) {
      const company = await this.reportsService['prisma'].company.findFirst({
        where: { userId: user.id },
      });
      userCompanyId = company?.id;
    }

    return this.reportsService.findOne(id, user.role, userCompanyId);
  }

  /**
   * PATCH /v1/reports/:id
   * Update report status (resolve, reject, start review)
   * Only Admin and Company Admin can update reports
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.COMPANY_ADMIN)
  async updateReport(
    @Param('id') id: string,
    @Body() dto: UpdateReportDto,
    @CurrentUser() user: User,
  ) {
    // Get company ID for company admin
    let userCompanyId;
    if (user.role === UserRole.COMPANY_ADMIN) {
      const company = await this.reportsService['prisma'].company.findFirst({
        where: { userId: user.id },
      });
      userCompanyId = company?.id;
    }

    const adminName = user.fullName;
    return this.reportsService.update(
      id,
      dto,
      adminName,
      user.role,
      userCompanyId,
    );
  }
}
