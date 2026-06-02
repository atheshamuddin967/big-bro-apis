import {
  Body,
  Controller,
  Delete,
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
  ApiParam,
  ApiQuery,
  ApiBody,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type { UserContext } from '../../common/interfaces/user-context.interface';
import { CreateGuardDocumentDto } from './dto/create-guard-document.dto';
import { CreateGuardDto } from './dto/create-guard.dto';
import { ListGuardsQueryDto } from './dto/list-guards-query.dto';
import { ListPublicGuardsQueryDto } from './dto/list-public-guards-query.dto';
import { UpdateGuardMeDto } from './dto/update-guard-me.dto';
import { UpdateGuardDto } from './dto/update-guard.dto';
import { GuardsService } from './guards.service';

@ApiTags('guards')
@Controller('v1')
export class GuardsController {
  constructor(private readonly guardsService: GuardsService) {}

  @Public()
  @Get('guards')
  @ApiOperation({ summary: 'List public guard profiles' })
  @ApiQuery({
    name: 'companyId',
    required: false,
    description: 'Filter by company',
  })
  @ApiQuery({
    name: 'regionCode',
    required: false,
    description: 'Filter by region',
  })
  @ApiQuery({
    name: 'tier',
    required: false,
    description: 'Filter by guard tier',
  })
  @ApiQuery({
    name: 'take',
    required: false,
    description: 'Results per page (max 50)',
    type: Number,
  })
  @ApiQuery({
    name: 'skip',
    required: false,
    description: 'Results to skip',
    type: Number,
  })
  @ApiResponse({ status: 200, description: 'Paginated public guard list' })
  listPublic(@Query() query: ListPublicGuardsQueryDto) {
    return this.guardsService.listPublic(query);
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Get('companies/:companyId/guards')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List guards for a company (admin)' })
  @ApiParam({ name: 'companyId', type: 'string', format: 'uuid' })
  @ApiQuery({
    name: 'branchId',
    required: false,
    description: 'Filter by branch',
  })
  @ApiQuery({
    name: 'tierCode',
    required: false,
    description: 'Filter by tier',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'Filter by status',
  })
  @ApiQuery({
    name: 'isOnline',
    required: false,
    description: 'Filter by online status',
  })
  @ApiResponse({ status: 200, description: 'Paginated guard list' })
  list(
    @CurrentUser() user: UserContext,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: ListGuardsQueryDto,
  ) {
    return this.guardsService.list(
      { id: user.id, role: user.role },
      companyId,
      query,
    );
  }

  @Roles(UserRole.COMPANY_ADMIN)
  @Post('companies/:companyId/guards')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new guard record (company admin)' })
  @ApiParam({ name: 'companyId', type: 'string', format: 'uuid' })
  @ApiBody({ type: CreateGuardDto })
  @ApiResponse({ status: 201, description: 'Guard created' })
  create(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @CurrentUser() user: UserContext,
    @Body() dto: CreateGuardDto,
  ) {
    return this.guardsService.create(companyId, user.id, dto);
  }

  @Roles(UserRole.COMPANY_ADMIN)
  @Post('guards/:id/documents')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upload a document for a guard (company admin)' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiBody({ type: CreateGuardDocumentDto })
  @ApiResponse({ status: 201, description: 'Document added' })
  addDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: UserContext,
    @Body() dto: CreateGuardDocumentDto,
  ) {
    return this.guardsService.addDocument(id, user.id, dto);
  }

  @Roles(UserRole.GUARD)
  @Get('guards/me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get own guard profile' })
  @ApiResponse({ status: 200, description: 'Guard profile' })
  getMe(@CurrentUser() user: UserContext) {
    return this.guardsService.getMe(user.id);
  }

  @Roles(UserRole.GUARD)
  @Patch('guards/me')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Update own guard profile (online status, location)',
  })
  @ApiBody({ type: UpdateGuardMeDto })
  @ApiResponse({ status: 200, description: 'Profile updated' })
  updateMe(@CurrentUser() user: UserContext, @Body() dto: UpdateGuardMeDto) {
    return this.guardsService.updateMe(user.id, dto);
  }

  @Roles(UserRole.GUARD)
  @Get('guards/me/vehicles')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List own available vehicles' })
  @ApiResponse({ status: 200, description: 'List of vehicles' })
  listMyVehicles(@CurrentUser() user: UserContext) {
    return this.guardsService.listMyVehicles(user.id);
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Get('guards/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get guard by ID (admin)' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Guard details' })
  getById(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.guardsService.getById({ id: user.id, role: user.role }, id);
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Patch('guards/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update guard profile (admin)' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiBody({ type: UpdateGuardDto })
  @ApiResponse({ status: 200, description: 'Guard updated' })
  update(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateGuardDto,
  ) {
    return this.guardsService.update({ id: user.id, role: user.role }, id, dto);
  }

  @Roles(UserRole.COMPANY_ADMIN, UserRole.PLATFORM_ADMIN)
  @Delete('guards/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove a guard record (admin)' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Guard removed' })
  remove(
    @CurrentUser() user: UserContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.guardsService.remove({ id: user.id, role: user.role }, id);
  }
}
