import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBody,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { BranchesService } from './branches.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';

@ApiTags('branches')
@ApiBearerAuth()
@Controller('v1/companies/:companyId/branches')
export class BranchesController {
  constructor(private readonly branchesService: BranchesService) {}

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Get()
  @ApiOperation({ summary: 'List branches for a company' })
  @ApiParam({ name: 'companyId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'List of branches' })
  list(
    @CurrentUser() user: UserContext,
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ) {
    return this.branchesService.list(
      { id: user.id, role: user.role },
      companyId,
    );
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a new branch' })
  @ApiParam({ name: 'companyId', type: 'string', format: 'uuid' })
  @ApiBody({ type: CreateBranchDto })
  @ApiResponse({ status: 201, description: 'Branch created' })
  create(
    @CurrentUser() user: UserContext,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: CreateBranchDto,
  ) {
    return this.branchesService.create(
      { id: user.id, role: user.role },
      companyId,
      dto,
    );
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Patch(':branchId')
  @ApiOperation({ summary: 'Update a branch' })
  @ApiParam({ name: 'companyId', type: 'string', format: 'uuid' })
  @ApiParam({ name: 'branchId', type: 'string', format: 'uuid' })
  @ApiBody({ type: UpdateBranchDto })
  @ApiResponse({ status: 200, description: 'Branch updated' })
  update(
    @CurrentUser() user: UserContext,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Body() dto: UpdateBranchDto,
  ) {
    return this.branchesService.update(
      { id: user.id, role: user.role },
      companyId,
      branchId,
      dto,
    );
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Delete(':branchId')
  @ApiOperation({ summary: 'Remove a branch' })
  @ApiParam({ name: 'companyId', type: 'string', format: 'uuid' })
  @ApiParam({ name: 'branchId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Branch removed' })
  remove(
    @CurrentUser() user: UserContext,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('branchId', ParseUUIDPipe) branchId: string,
  ) {
    return this.branchesService.remove(
      { id: user.id, role: user.role },
      companyId,
      branchId,
    );
  }
}
