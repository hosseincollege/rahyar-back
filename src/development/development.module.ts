import { Module } from '@nestjs/common';
import { AuthModule } from '../core/auth/auth.module';
import { BackupsModule } from '../core/backups/backups.module';
import { PrismaModule } from '../core/prisma/prisma.module';
import { DevelopmentController } from './development.controller';
import { DevelopmentService } from './development.service';

@Module({
  imports: [AuthModule, PrismaModule, BackupsModule],
  controllers: [DevelopmentController],
  providers: [DevelopmentService],
})
export class DevelopmentModule {}
