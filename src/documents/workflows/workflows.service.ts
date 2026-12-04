import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../core/auth/jwt.strategy';
import { PrismaService } from '../../core/prisma/prisma.service';
import { RahcomService } from '../../rahcom/rahcom.service';
import { workflowProcesses } from './mission.workflow';
import { CreateWorkflowInstanceDto, WorkflowActionDto } from './workflow.dto';

const workflowProcess = (key: string) => workflowProcesses.find((item) => item.key === key);

@Injectable()
export class WorkflowsService {
  constructor(private readonly prisma: PrismaService, private readonly rahcom: RahcomService) {}

  definitions() {
    return workflowProcesses.map(({ key, title, description, initialStep, assignments, steps, payloadFields, actions }) => ({ key, title, description, initialStep, assignments, steps, payloadFields, actions }));
  }

  async assignees(user: AuthenticatedUser, province: string) {
    const scope = await this.rahcom.workflowScope(user, province);
    const members = await this.prisma.organizationMember.findMany({
      where: { organizationId: scope.organizationId, status: 'ACTIVE', rahcomProvince: scope.province },
      select: { user: { select: { id: true, username: true, firstName: true, lastName: true } } },
      orderBy: [{ user: { firstName: 'asc' } }, { user: { lastName: 'asc' } }],
    });
    return members.map(({ user: member }) => ({ id: member.id, username: member.username, name: `${member.firstName} ${member.lastName}`.trim() }));
  }

  async list(user: AuthenticatedUser, province: string, processKey?: string) {
    const scope = await this.rahcom.workflowScope(user, province);
    const allowedProcesses = processKey ? [workflowProcess(processKey)] : workflowProcesses;
    if (allowedProcesses.some((process) => !process)) throw new BadRequestException('Unknown workflow process.');
    const records = await this.prisma.workflowInstance.findMany({
      where: {
        organizationId: scope.organizationId,
        province: scope.province,
        processKey: { in: allowedProcesses.map((process) => process!.key) },
        ...(scope.isAdmin ? {} : { OR: [{ createdById: user.id }, { assignedUserIds: { has: user.id } }] }),
      },
      include: { events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    });
    return records.map((record) => ({ ...record, allowedActions: this.allowedActions(record, user.id, scope.isAdmin, workflowProcess(record.processKey)!) }));
  }

  async missionStatuses(user: AuthenticatedUser, province: string) {
    const scope = await this.rahcom.workflowScope(user, province);
    const records = await this.prisma.workflowInstance.findMany({
      where: { organizationId: scope.organizationId, province: scope.province, processKey: 'mission' },
      select: { id: true, status: true, currentStep: true, updatedAt: true, payload: true, assignments: true },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    });
    const ownerIds = [...new Set(records.map((record) => (record.assignments as Record<string, string>).owner).filter(Boolean))];
    const owners = ownerIds.length ? await this.prisma.user.findMany({ where: { id: { in: ownerIds } }, select: { id: true, firstName: true, lastName: true } }) : [];
    const ownerNames = new Map(owners.map((owner) => [owner.id, `${owner.firstName} ${owner.lastName}`.trim()]));
    return records.map(({ id, status, currentStep, updatedAt, payload, assignments }) => ({
      id, status, currentStep, updatedAt, payload: payload as Record<string, unknown>,
      ownerName: ownerNames.get((assignments as Record<string, string>).owner) ?? '',
    }));
  }

  async create(dto: CreateWorkflowInstanceDto, user: AuthenticatedUser) {
    const process = workflowProcess(dto.processKey);
    if (!process) throw new BadRequestException('Unknown workflow process.');
    const scope = await this.rahcom.workflowScope(user, dto.province, true);
    const requiredAssignments = [...new Set([...process.steps, ...process.actions].map(({ assignee }) => assignee).filter((role) => role !== 'administrator'))];
    const assignments = await this.assertAssignedMembers(scope.organizationId, scope.province, requiredAssignments, dto.assignments);
    const payload = this.sanitizePayload(process, dto.payload);
    const actorName = `${user.firstName} ${user.lastName}`.trim() || user.username;
    return this.prisma.workflowInstance.create({
      data: {
        organizationId: scope.organizationId,
        province: scope.province,
        processKey: process.key,
        title: dto.title.trim(),
        status: 'IN_PROGRESS',
        currentStep: process.initialStep,
        payload: payload as Prisma.InputJsonValue,
        createdById: user.id,
        assignments: assignments as Prisma.InputJsonValue,
        assignedUserIds: [...new Set(Object.values(assignments))],
        events: { create: { actorId: user.id, actorName, action: 'registered', toStep: process.initialStep, note: `درخواست ${process.title} ثبت شد.` } },
      },
      include: { events: true },
    });
  }

  async act(id: string, dto: WorkflowActionDto, user: AuthenticatedUser) {
    const current = await this.prisma.workflowInstance.findFirst({ where: { id } });
    if (!current) throw new NotFoundException('Workflow request not found.');
    const process = workflowProcess(current.processKey);
    if (!process) throw new BadRequestException('This workflow process is no longer available.');
    const action = process.actions.find((item) => item.key === dto.action);
    if (!action || action.from !== current.currentStep) throw new BadRequestException('This action is not available at the current step.');
    const scope = await this.rahcom.workflowScope(user, current.province, action.assignee !== 'administrator');
    if (scope.organizationId !== current.organizationId) throw new NotFoundException('Workflow request not found.');
    const assignments = current.assignments as Record<string, string>;
    const permitted = action.assignee === 'administrator' ? scope.isAdmin : scope.isAdmin || assignments[action.assignee] === user.id;
    if (!permitted) throw new ForbiddenException('You are not assigned to this workflow step.');
    if (action.needsTransferReference && !dto.transferReference?.trim()) throw new BadRequestException('Enter the accounting transfer reference.');
    if (action.requiresNote && !dto.note?.trim()) throw new BadRequestException('A note is required for this workflow action.');

    const patch: Prisma.WorkflowInstanceUpdateInput = { currentStep: action.to, status: action.terminal ? action.to.toUpperCase() : 'IN_PROGRESS' };
    if (dto.payload) patch.payload = this.sanitizePayload(process, dto.payload) as Prisma.InputJsonValue;
    let number: string | undefined;
    await this.prisma.$transaction(async (tx) => {
      if (action.assignNumber) {
        const counter = await tx.workflowCounter.upsert({
          where: { organizationId_province_processKey: { organizationId: current.organizationId, province: current.province, processKey: process.key } },
          create: { organizationId: current.organizationId, province: current.province, processKey: process.key, value: 1 },
          update: { value: { increment: 1 } },
        });
        number = `${current.province.slice(0, 3).toUpperCase()}-${process.key.slice(0, 3).toUpperCase()}-${String(counter.value).padStart(5, '0')}`;
        patch.workflowNumber = number;
      }
      const changed = await tx.workflowInstance.updateMany({ where: { id: current.id, currentStep: action.from }, data: patch });
      if (changed.count !== 1) throw new BadRequestException('The workflow was already updated. Refresh the page and try again.');
      await tx.workflowEvent.create({
        data: {
          instanceId: current.id,
          actorId: user.id,
          actorName: `${user.firstName} ${user.lastName}`.trim() || user.username,
          action: action.key,
          fromStep: action.from,
          toStep: action.to,
          note: dto.note?.trim() || (action.needsTransferReference ? `حواله ${dto.transferReference!.trim()} ثبت شد.` : null),
          metadata: { ...(dto.transferReference ? { transferReference: dto.transferReference.trim() } : {}), ...(number ? { workflowNumber: number } : {}) },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return this.prisma.workflowInstance.findUniqueOrThrow({ where: { id: current.id }, include: { events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } } });
  }

  private sanitizePayload(process: (typeof workflowProcesses)[number], input: Record<string, unknown>) {
    const payload: Record<string, string> = {};
    for (const field of process.payloadFields) {
      const value = input[field.key];
      if (value !== undefined && typeof value !== 'string') throw new BadRequestException(`Invalid workflow field: ${field.key}.`);
      payload[field.key] = typeof value === 'string' ? value.trim().slice(0, field.maxLength ?? 500) : '';
      if (field.required && !payload[field.key]) throw new BadRequestException(`Enter the ${field.key} workflow field.`);
    }
    return payload;
  }

  private async assertAssignedMembers(organizationId: string, province: string, requiredRoles: string[], requested: Record<string, string>) {
    const unknownRoles = Object.keys(requested).filter((key) => !requiredRoles.includes(key));
    if (unknownRoles.length) throw new BadRequestException(`Unknown workflow assignment key: ${unknownRoles.join(', ')}.`);
    const assignments: Record<string, string> = {};
    for (const role of requiredRoles) {
      const id = requested[role];
      if (typeof id !== 'string' || !id.trim()) throw new BadRequestException(`Assign a user to the ${role} workflow role.`);
      const member = await this.prisma.organizationMember.findFirst({ where: { organizationId, userId: id, status: 'ACTIVE', rahcomProvince: province }, select: { id: true } });
      if (!member) throw new BadRequestException('Select active workflow assignees assigned to the selected province.');
      assignments[role] = id;
    }
    return assignments;
  }

  private allowedActions(record: { currentStep: string; assignments: Prisma.JsonValue }, userId: string, isAdmin: boolean, process: (typeof workflowProcesses)[number]) {
    const assignments = record.assignments as Record<string, string>;
    return process.actions.filter((action) => action.from === record.currentStep && (
      action.assignee === 'administrator' ? isAdmin : isAdmin || assignments[action.assignee] === userId
    )).map(({ key, label }) => ({ key, label }));
  }
}
