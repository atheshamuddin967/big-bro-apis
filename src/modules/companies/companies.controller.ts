import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiQuery,
  ApiBody,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { CompaniesService } from './companies.service';
import { CompanySignupDto } from './dto/company-signup.dto';
import { UpsertPricingDto } from './dto/upsert-pricing.dto';

@ApiTags('companies')
@Controller('v1/companies')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List public companies' })
  @ApiQuery({
    name: 'regionCode',
    required: false,
    description: 'Filter by region',
  })
  @ApiQuery({
    name: 'featured',
    required: false,
    description: 'Filter only featured companies',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Max results (capped at 100)',
    type: Number,
  })
  @ApiResponse({ status: 200, description: 'List of public companies' })
  list(
    @Query('regionCode') regionCode?: string,
    @Query('featured') featured?: string,
    @Query('limit') limit?: string,
  ) {
    return this.companiesService.listPublic({
      regionCode,
      featured: featured === 'true',
      limit: limit ? Math.min(Number(limit), 100) : undefined,
    });
  }

  @Public()
  @Get('home')
  @ApiOperation({ summary: 'Get homepage stats and featured companies' })
  @ApiResponse({
    status: 200,
    description: 'Homepage data with stats and insights',
  })
  home() {
    return this.companiesService.getPublicHome();
  }

  @Public()
  @Get(':companyId')
  @ApiOperation({ summary: 'Get public company details' })
  @ApiParam({ name: 'companyId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Company details' })
  details(@Param('companyId', ParseUUIDPipe) companyId: string) {
    return this.companiesService.getPublicDetails(companyId);
  }

  @Public()
  @Post('signup')
  @ApiOperation({ summary: 'Register a new security company' })
  @ApiBody({ type: CompanySignupDto })
  @ApiResponse({ status: 201, description: 'Company registered successfully' })
  signup(@Body() dto: CompanySignupDto) {
    return this.companiesService.signup(dto);
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Get(':companyId/pricing')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List pricing tiers for a company' })
  @ApiParam({ name: 'companyId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Pricing table for the company' })
  listPricing(
    @CurrentUser() user: UserContext,
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ) {
    return this.companiesService.listPricing(
      { id: user.id, role: user.role },
      companyId,
    );
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Patch(':companyId/pricing')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upsert pricing rows for a company' })
  @ApiParam({ name: 'companyId', type: 'string', format: 'uuid' })
  @ApiBody({ type: UpsertPricingDto })
  @ApiResponse({ status: 200, description: 'Pricing updated successfully' })
  upsertPricing(
    @CurrentUser() user: UserContext,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: UpsertPricingDto,
  ) {
    return this.companiesService.upsertPricing(
      { id: user.id, role: user.role },
      companyId,
      dto,
    );
  }
}
