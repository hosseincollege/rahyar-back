import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { BackupService } from './backups.service';

@Module({
  imports: [PrismaModule],
  providers: [BackupService],
  exports: [BackupService],
})
export class BackupsModule {}
