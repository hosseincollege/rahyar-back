import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../core/auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../core/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../core/auth/guards/roles.guard';
import type { AuthenticatedUser } from '../../core/auth/jwt.strategy';
import { CreateWorkflowInstanceDto, WorkflowActionDto } from './workflow.dto';
import { WorkflowsService } from './workflows.service';

@Controller('workflows')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WorkflowsController {
  constructor(private readonly service: WorkflowsService) {}

  @Get('definitions') definitions() { return this.service.definitions(); }
  @Get('assignees') assignees(@CurrentUser() user: AuthenticatedUser, @Query('province') province: string) { return this.service.assignees(user, province); }
  @Get('instances') list(@CurrentUser() user: AuthenticatedUser, @Query('province') province: string, @Query('processKey') processKey?: string) { return this.service.list(user, province, processKey); }
  @Get('mission-statuses') missionStatuses(@CurrentUser() user: AuthenticatedUser, @Query('province') province: string) { return this.service.missionStatuses(user, province); }
  @Post('instances') create(@Body() body: CreateWorkflowInstanceDto, @CurrentUser() user: AuthenticatedUser) { return this.service.create(body, user); }
  @Post('instances/:id/actions') act(@Param('id') id: string, @Body() body: WorkflowActionDto, @CurrentUser() user: AuthenticatedUser) { return this.service.act(id, body, user); }
}
