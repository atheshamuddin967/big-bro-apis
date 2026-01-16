import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { CompaniesService } from './companies.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { CreateCompanyDto, UpdateCompanyDto } from './dto/company.dto';

@ApiTags('companies')
@Controller('v1/companies')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Post()
  @Roles('ADMIN', 'COMPANY_ADMIN')
  @ApiOperation({ summary: 'Register new company' })
  @ApiBody({ type: CreateCompanyDto })
  @ApiResponse({ status: 201, description: 'Company created' })
  async create(
    @Body() createData: CreateCompanyDto,
    @CurrentUser() user: UserContext,
  ) {
    return this.companiesService.create({
      ...createData,
      user: { connect: { id: user.userId } },
    });
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'List companies' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'List of companies' })
  async findAll(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.companiesService.findAll({ skip, take });
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Get company details' })
  @ApiResponse({ status: 200, description: 'Company details' })
  @ApiResponse({ status: 404, description: 'Company not found' })
  async findById(@Param('id') id: string) {
    return this.companiesService.findById(id);
  }

  @Patch(':id')
  @Roles('ADMIN', 'COMPANY_ADMIN')
  @ApiOperation({ summary: 'Update company' })
  @ApiBody({ type: UpdateCompanyDto })
  @ApiResponse({ status: 200, description: 'Company updated' })
  async update(
    @Param('id') id: string,
    @Body() updateData: UpdateCompanyDto,
  ) {
    return this.companiesService.update(id, updateData);
  }

  @Post(':id/admins')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Add company admin' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        userId: {
          type: 'string',
          description: 'User ID to add as company admin',
        },
      },
      required: ['userId'],
    },
  })
  @ApiResponse({ status: 200, description: 'Admin added' })
  async addAdmin(@Param('id') id: string, @Body('userId') userId: string) {
    return this.companiesService.addAdmin(id, userId);
  }

  @Get(':id/guards')
  @Public()
  @ApiOperation({ summary: 'List company guards' })
  @ApiResponse({ status: 200, description: 'List of guards' })
  async getGuards(@Param('id') id: string) {
    return this.companiesService.getGuards(id);
  }
}
