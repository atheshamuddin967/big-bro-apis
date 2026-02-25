import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../users/prisma.service';
import {
  CreateReportDto,
  UpdateReportDto,
  QueryReportsDto,
  ReportStatus,
  ReportType,
} from './dto/reports.dto';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Create a new report
   * POST /v1/reports
   */
  async create(
    userId: string,
    userName: string,
    userEmail: string,
    userRole: string,
    dto: CreateReportDto,
  ) {
    // Determine company context if reporting a guard
    let companyId: string | null = null;
    let companyName: string | null = null;

    if (
      dto.type === 'USER_AGAINST_GUARD' ||
      dto.reportedEntityType === 'GUARD'
    ) {
      // Get the guard's company
      const guard = await this.prisma.guard.findUnique({
        where: { id: dto.reportedEntityId },
        include: { company: true },
      });

      if (guard) {
        companyId = guard.companyId;
        companyName = guard.company.name;
      }
    } else if (
      dto.type === 'USER_AGAINST_COMPANY' ||
      dto.reportedEntityType === 'COMPANY'
    ) {
      // Get company info
      const company = await this.prisma.company.findUnique({
        where: { id: dto.reportedEntityId },
      });

      if (company) {
        companyId = company.id;
        companyName = company.name;
      }
    }

    const report = await this.prisma.report.create({
      data: {
        type: dto.type,
        severity: dto.severity,
        title: dto.title,
        description: dto.description,
        category: dto.category,
        incidentDate: new Date(dto.incidentDate),
        reporterId: userId,
        reporterType: userRole === 'COMPANY_ADMIN' ? 'COMPANY' : userRole,
        reportedEntityId: dto.reportedEntityId,
        reportedEntityType: dto.reportedEntityType,
        companyId,
        companyName,
      },
    });

    return report;
  }

  /**
   * Get all reports (with filters)
   * GET /v1/reports - Super Admin sees all
   * GET /v1/reports?companyId=xxx - Company Admin sees their company's reports
   */
  async findAll(
    userRole: string,
    userId: string,
    userCompanyId?: string,
    query?: QueryReportsDto,
  ) {
    const where: any = {};

    // Companies can only see reports related to their guards
    if (userRole === 'COMPANY_ADMIN' && userCompanyId) {
      where.companyId = userCompanyId;
    }

    // Filters
    if (query?.type) {
      where.type = query.type;
    }
    if (query?.status) {
      where.status = query.status;
    }
    if (query?.severity) {
      where.severity = query.severity;
    }
    if (query?.companyId && userRole === 'ADMIN') {
      where.companyId = query.companyId;
    }

    // Search
    if (query?.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { category: { contains: query.search, mode: 'insensitive' } },
        { reporterId: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const reports = await this.prisma.report.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    // Enrich with reporter and reported entity details
    const enrichedReports = await Promise.all(
      reports.map(async (report) => {
        // Get reporter details
        let reporterName = 'Unknown';
        let reporterEmail = '';

        if (report.reporterType === 'USER' || report.reporterType === 'GUARD') {
          const reporter = await this.prisma.user.findUnique({
            where: { id: report.reporterId },
          });
          if (reporter) {
            reporterName = reporter.fullName;
            reporterEmail = reporter.email;
          }
        } else if (report.reporterType === 'COMPANY') {
          const company = await this.prisma.company.findUnique({
            where: { id: report.reporterId },
            include: { user: true },
          });
          if (company) {
            reporterName = company.name;
            reporterEmail = company.user.email;
          }
        }

        // Get reported entity name
        let reportedEntityName = 'Unknown';
        if (report.reportedEntityType === 'COMPANY') {
          const company = await this.prisma.company.findUnique({
            where: { id: report.reportedEntityId },
          });
          if (company) reportedEntityName = company.name;
        } else if (report.reportedEntityType === 'GUARD') {
          const guard = await this.prisma.guard.findUnique({
            where: { id: report.reportedEntityId },
          });
          if (guard) reportedEntityName = guard.fullName;
        } else if (report.reportedEntityType === 'USER') {
          const user = await this.prisma.user.findUnique({
            where: { id: report.reportedEntityId },
          });
          if (user) reportedEntityName = user.fullName;
        }

        return {
          ...report,
          reporterName,
          reporterEmail,
          reportedEntityName,
        };
      }),
    );

    return enrichedReports;
  }

  /**
   * Get a single report by ID
   * GET /v1/reports/:id
   */
  async findOne(id: string, userRole: string, userCompanyId?: string) {
    const report = await this.prisma.report.findUnique({
      where: { id },
    });

    if (!report) {
      throw new NotFoundException('Report not found');
    }

    // Company admins can only view their own company's reports
    if (userRole === 'COMPANY_ADMIN' && report.companyId !== userCompanyId) {
      throw new ForbiddenException(
        'You do not have permission to view this report',
      );
    }

    // Enrich with details
    let reporterName = 'Unknown';
    let reporterEmail = '';
    let reportedEntityName = 'Unknown';

    if (report.reporterType === 'USER' || report.reporterType === 'GUARD') {
      const reporter = await this.prisma.user.findUnique({
        where: { id: report.reporterId },
      });
      if (reporter) {
        reporterName = reporter.fullName;
        reporterEmail = reporter.email;
      }
    } else if (report.reporterType === 'COMPANY') {
      const company = await this.prisma.company.findUnique({
        where: { id: report.reporterId },
        include: { user: true },
      });
      if (company) {
        reporterName = company.name;
        reporterEmail = company.user.email;
      }
    }

    if (report.reportedEntityType === 'COMPANY') {
      const company = await this.prisma.company.findUnique({
        where: { id: report.reportedEntityId },
      });
      if (company) reportedEntityName = company.name;
    } else if (report.reportedEntityType === 'GUARD') {
      const guard = await this.prisma.guard.findUnique({
        where: { id: report.reportedEntityId },
      });
      if (guard) reportedEntityName = guard.fullName;
    } else if (report.reportedEntityType === 'USER') {
      const user = await this.prisma.user.findUnique({
        where: { id: report.reportedEntityId },
      });
      if (user) reportedEntityName = user.fullName;
    }

    return {
      ...report,
      reporterName,
      reporterEmail,
      reportedEntityName,
    };
  }

  /**
   * Update report status (resolve/reject/start review)
   * PATCH /v1/reports/:id
   */
  async update(
    id: string,
    dto: UpdateReportDto,
    adminName: string,
    userRole: string,
    userCompanyId?: string,
  ) {
    const report = await this.prisma.report.findUnique({
      where: { id },
    });

    if (!report) {
      throw new NotFoundException('Report not found');
    }

    // Company admins can only update their own company's reports
    if (userRole === 'COMPANY_ADMIN' && report.companyId !== userCompanyId) {
      throw new ForbiddenException(
        'You do not have permission to update this report',
      );
    }

    const updatedReport = await this.prisma.report.update({
      where: { id },
      data: {
        status: dto.status,
        resolvedBy: adminName,
        resolvedAt:
          dto.status === ReportStatus.RESOLVED ||
          dto.status === ReportStatus.REJECTED
            ? new Date()
            : null,
        resolutionNotes: dto.resolutionNotes,
      },
    });

    return updatedReport;
  }

  /**
   * Get report statistics
   * GET /v1/reports/stats
   */
  async getStats(userRole: string, userCompanyId?: string) {
    const where: any = {};

    if (userRole === 'COMPANY_ADMIN' && userCompanyId) {
      where.companyId = userCompanyId;
    }

    const [total, pending, underReview, resolved, rejected, critical] =
      await Promise.all([
        this.prisma.report.count({ where }),
        this.prisma.report.count({
          where: { ...where, status: ReportStatus.PENDING },
        }),
        this.prisma.report.count({
          where: { ...where, status: ReportStatus.UNDER_REVIEW },
        }),
        this.prisma.report.count({
          where: { ...where, status: ReportStatus.RESOLVED },
        }),
        this.prisma.report.count({
          where: { ...where, status: ReportStatus.REJECTED },
        }),
        this.prisma.report.count({ where: { ...where, severity: 'CRITICAL' } }),
      ]);

    return {
      total,
      pending,
      underReview,
      resolved,
      rejected,
      critical,
    };
  }
}
