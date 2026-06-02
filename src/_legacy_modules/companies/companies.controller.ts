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
import { CompaniesService } from './companies.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { CreateCompanyDto, UpdateCompanyDto } from './dto/company.dto';

@Controller('v1/companies')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Post()
  @Roles('ADMIN', 'COMPANY_ADMIN')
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
  async findAll(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.companiesService.findAll({ skip, take });
  }

  @Get(':id')
  @Public()
  async findById(@Param('id') id: string) {
    return this.companiesService.findById(id);
  }

  @Patch(':id')
  @Roles('ADMIN', 'COMPANY_ADMIN')
  async update(
    @Param('id') id: string,
    @Body() updateData: UpdateCompanyDto,
  ) {
    return this.companiesService.update(id, updateData);
  }

  @Post(':id/admins')
  @Roles('ADMIN')
  async addAdmin(@Param('id') id: string, @Body('userId') userId: string) {
    return this.companiesService.addAdmin(id, userId);
  }

  @Get(':id/guards')
  @Public()
  async getGuards(@Param('id') id: string) {
    return this.companiesService.getGuards(id);
  }
}
