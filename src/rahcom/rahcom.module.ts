import { Module } from '@nestjs/common';
import { BackupsModule } from '../core/backups/backups.module';
import { PrismaModule } from '../core/prisma/prisma.module';
import { RahcomController } from './rahcom.controller';
import { RahcomService } from './rahcom.service';

@Module({
  imports: [PrismaModule, BackupsModule],
  controllers: [RahcomController],
  providers: [RahcomService],
  exports: [RahcomService],
})
export class RahcomModule {}
