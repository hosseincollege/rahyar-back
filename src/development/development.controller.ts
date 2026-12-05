import { Body, Controller, Get, Header, Param, Post, Put, Query, StreamableFile } from '@nestjs/common';
import { CurrentUser } from '../core/auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../core/auth/jwt.strategy';
import { DevelopmentService } from './development.service';
import { UpdateBackupModeDto } from './update-backup-mode.dto';
import { UpdateVisitorDeviceLabelDto } from './update-visitor-device-label.dto';

@Controller('development')
export class DevelopmentController {
  constructor(private readonly developmentService: DevelopmentService) {}

  @Get('site-visits')
  getSiteVisits(
    @CurrentUser() user: AuthenticatedUser,
    @Query('range') range = '7d',
    @Query('page') page = '1',
    @Query('search') search = '',
  ) {
    return this.developmentService.getSiteVisits(user, range, page, search);
  }

  @Get('site-visits/:visitorKey')
  getSiteVisitorDetails(
    @CurrentUser() user: AuthenticatedUser,
    @Param('visitorKey') visitorKey: string,
    @Query('range') range = '7d',
  ) {
    return this.developmentService.getSiteVisitorDetails(
      user,
      visitorKey,
      range,
    );
  }

  @Put('site-visits/devices/:visitorId/label')
  updateSiteVisitorDeviceLabel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('visitorId') visitorId: string,
    @Body() dto: UpdateVisitorDeviceLabelDto,
  ) {
    return this.developmentService.updateSiteVisitorDeviceLabel(
      user,
      visitorId,
      dto.label,
    );
  }

  @Get('accounts')
  listAccounts(@CurrentUser() user: AuthenticatedUser) {
    return this.developmentService.listAccounts(user);
  }

  @Post('accounts/:userId/switch')
  switchAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId') targetUserId: string,
  ) {
    return this.developmentService.switchAccount(user, targetUserId);
  }

  @Get('impersonation')
  getImpersonationContext(@CurrentUser() user: AuthenticatedUser) {
    return this.developmentService.getImpersonationContext(user);
  }

  @Post('impersonation/stop')
  stopImpersonation(@CurrentUser() user: AuthenticatedUser) {
    return this.developmentService.stopImpersonation(user);
  }

  @Get('test-data/status')
  getTestDataStatus(@CurrentUser() user: AuthenticatedUser) {
    return this.developmentService.getTestDataStatus(user);
  }

  @Post('test-data/:moduleKey/apply')
  applyTestData(
    @CurrentUser() user: AuthenticatedUser,
    @Param('moduleKey') moduleKey: string,
  ) {
    return this.developmentService.applyTestData(user, moduleKey);
  }

  @Get('backups')
  getBackups(@CurrentUser() user: AuthenticatedUser) {
    return this.developmentService.getBackups(user);
  }

  @Put('backups/mode')
  updateBackupMode(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateBackupModeDto) {
    return this.developmentService.updateBackupMode(user, dto.mode);
  }

  @Post('backups/create')
  createBackup(@CurrentUser() user: AuthenticatedUser) {
    return this.developmentService.createBackup(user);
  }

  @Post('backups/:moduleKey/create')
  createModuleBackup(@CurrentUser() user: AuthenticatedUser, @Param('moduleKey') moduleKey: string) {
    return this.developmentService.createModuleBackup(user, moduleKey);
  }

  @Get('backups/:moduleKey/download')
  @Header('Content-Type', 'application/gzip')
  @Header('Content-Disposition', 'attachment; filename="rahyar-backup.json.gz"')
  async downloadBackup(@CurrentUser() user: AuthenticatedUser, @Param('moduleKey') moduleKey: string) {
    return new StreamableFile(await this.developmentService.downloadBackup(user, moduleKey));
  }
}
