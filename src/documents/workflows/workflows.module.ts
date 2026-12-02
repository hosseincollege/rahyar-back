import { Module } from '@nestjs/common';
import { PrismaModule } from '../../core/prisma/prisma.module';
import { RahcomModule } from '../../rahcom/rahcom.module';
import { WorkflowsController } from './workflows.controller';
import { WorkflowsService } from './workflows.service';

@Module({ imports: [PrismaModule, RahcomModule], controllers: [WorkflowsController], providers: [WorkflowsService] })
export class WorkflowsModule {}
