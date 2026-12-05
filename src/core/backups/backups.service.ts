import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { gzip, gunzipSync } from 'node:zlib';
import { PrismaService } from '../prisma/prisma.service';
import { getRahyarBackupDirectory } from '../storage/runtime-paths';

const gzipAsync = promisify(gzip);
export const BACKUP_MODULE_KEYS = ['electricity', 'inventory', 'invoices', 'sites', 'missions', 'systems'] as const;
export type BackupModuleKey = (typeof BACKUP_MODULE_KEYS)[number];
export const isBackupModuleKey = (value: string): value is BackupModuleKey =>
  (BACKUP_MODULE_KEYS as readonly string[]).includes(value);
export type BackupMode = 'automatic' | 'manual';

const moduleNames: Partial<Record<BackupModuleKey, string>> = {
  electricity: 'برق',
  inventory: 'انبار',
  invoices: 'فاکتورها',
};

type BackupSummary = {
  moduleKey: BackupModuleKey;
  title: string;
  savedAt: string | null;
  sizeBytes: number | null;
  recordCounts: Record<string, number> | null;
  lastError: string | null;
};

@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);
  private readonly pendingSnapshots = new Map<string, Promise<unknown>>();

  constructor(private readonly prisma: PrismaService) {}

  private root() {
    return getRahyarBackupDirectory();
  }

  private organizationDirectory(organizationId: string) {
    const safeId = organizationId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeId || safeId !== organizationId) throw new Error('Invalid organization id for backup storage.');
    return path.join(this.root(), safeId);
  }

  private async atomicWrite(filePath: string, content: Buffer | string) {
    await mkdir(path.dirname(filePath), { recursive: true });
    const temporaryPath = `${filePath}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporaryPath, content, { flag: 'wx' });
      await rename(temporaryPath, filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => undefined);
      throw error;
    }
  }

  private settingsPath(organizationId: string) {
    return path.join(this.organizationDirectory(organizationId), 'settings.json');
  }

  private latestPath(organizationId: string, moduleKey: BackupModuleKey) {
    return path.join(this.organizationDirectory(organizationId), moduleKey, 'latest.json.gz');
  }

  private statusPath(organizationId: string, moduleKey: BackupModuleKey) {
    return path.join(this.organizationDirectory(organizationId), moduleKey, 'status.json');
  }

  private async readMode(organizationId: string): Promise<BackupMode> {
    try {
      const settings = JSON.parse(await readFile(this.settingsPath(organizationId), 'utf8')) as { mode?: unknown };
      return settings.mode === 'automatic' ? 'automatic' : 'manual';
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return 'manual';
      throw error;
    }
  }

  async getOverview(organizationId: string) {
    const mode = await this.readMode(organizationId);
    const modules = await Promise.all(BACKUP_MODULE_KEYS.map(async (moduleKey): Promise<BackupSummary> => {
      try {
        const filePath = this.latestPath(organizationId, moduleKey);
        const [metadata, file, status] = await Promise.all([
          readFile(filePath).then((bytes) => JSON.parse(gunzipSync(bytes).toString('utf8')) as { createdAt?: string; recordCounts?: Record<string, number> }),
          stat(filePath),
          readFile(this.statusPath(organizationId, moduleKey), 'utf8').then((text) => JSON.parse(text) as { lastError?: string | null }).catch((): { lastError?: string | null } => ({})),
        ]);
        return { moduleKey, title: moduleNames[moduleKey] ?? moduleKey, savedAt: metadata.createdAt ?? file.mtime.toISOString(), sizeBytes: file.size, recordCounts: metadata.recordCounts ?? null, lastError: status.lastError ?? null };
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          let lastError: string | null = null;
          try { lastError = (JSON.parse(await readFile(this.statusPath(organizationId, moduleKey), 'utf8')) as { lastError?: string | null }).lastError ?? null; } catch { /* No prior backup status. */ }
          return { moduleKey, title: moduleNames[moduleKey] ?? moduleKey, savedAt: null, sizeBytes: null, recordCounts: null, lastError };
        }
        throw error;
      }
    }));
    return { mode, modules };
  }

  async setMode(organizationId: string, mode: BackupMode) {
    if (mode === 'automatic') {
      await this.snapshotAll(organizationId, false);
    }
    await this.atomicWrite(this.settingsPath(organizationId), JSON.stringify({ mode, updatedAt: new Date().toISOString() }));
    return this.getOverview(organizationId);
  }

  async createManualBackup(organizationId: string) {
    for (const moduleKey of BACKUP_MODULE_KEYS) await this.snapshot(organizationId, moduleKey, true);
    return this.getOverview(organizationId);
  }

  async createModuleBackup(organizationId: string, moduleKey: BackupModuleKey) {
    return this.snapshot(organizationId, moduleKey, true);
  }

  async downloadLatest(organizationId: string, moduleKey: BackupModuleKey) {
    try {
      return await readFile(this.latestPath(organizationId, moduleKey));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new NotFoundException('No backup exists for this module yet.');
      throw error;
    }
  }

  async syncAutomatically(organizationId: string, moduleKey: BackupModuleKey) {
    if (await this.readMode(organizationId) !== 'automatic') return;
    const key = `${organizationId}:${moduleKey}`;
    const previous = this.pendingSnapshots.get(key) ?? Promise.resolve();
    const next = previous.catch(() => undefined).then(() => this.snapshot(organizationId, moduleKey, false));
    this.pendingSnapshots.set(key, next);
    try {
      await next;
    } catch (error) {
      this.logger.error(`Automatic ${moduleKey} backup failed for organization ${organizationId}.`, error instanceof Error ? error.stack : String(error));
      await this.atomicWrite(this.statusPath(organizationId, moduleKey), JSON.stringify({ lastError: 'Automatic backup failed. Review server storage and retry a manual backup.', errorAt: new Date().toISOString() })).catch(() => undefined);
    } finally {
      if (this.pendingSnapshots.get(key) === next) this.pendingSnapshots.delete(key);
    }
  }

  private async snapshotAll(organizationId: string, keepHistory: boolean) {
    for (const moduleKey of BACKUP_MODULE_KEYS) await this.snapshot(organizationId, moduleKey, keepHistory);
  }

  private async snapshot(organizationId: string, moduleKey: BackupModuleKey, keepHistory: boolean) {
    const data = await this.readModuleData(organizationId, moduleKey);
    const recordCounts = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, Array.isArray(value) ? value.length : 0]));
    const createdAt = new Date().toISOString();
    const archive = await gzipAsync(Buffer.from(JSON.stringify({ version: 1, organizationId, moduleKey, createdAt, recordCounts, data }), 'utf8'));
    const latestPath = this.latestPath(organizationId, moduleKey);
    await this.atomicWrite(latestPath, archive);
    if (keepHistory) {
      const stamp = createdAt.replace(/[:.]/g, '-');
      await this.atomicWrite(path.join(this.organizationDirectory(organizationId), moduleKey, `${stamp}.json.gz`), archive);
    }
    await this.atomicWrite(this.statusPath(organizationId, moduleKey), JSON.stringify({ lastError: null, createdAt, recordCounts, sizeBytes: archive.byteLength }));
    return { moduleKey, createdAt, recordCounts, sizeBytes: archive.byteLength };
  }

  private async readModuleData(organizationId: string, moduleKey: BackupModuleKey): Promise<Record<string, unknown[]>> {
    if (moduleKey === 'electricity') {
      const [billIdentifierLists, systemAssignments] = await Promise.all([
        this.prisma.rahcomBillIdentifierList.findMany({ where: { organizationId }, orderBy: { province: 'asc' } }),
        this.prisma.rahcomSystem.findMany({ where: { organizationId, electricityBillId: { not: null } }, select: { id: true, province: true, systemName: true, systemCode: true, electricityBillId: true, updatedAt: true }, orderBy: [{ province: 'asc' }, { systemCode: 'asc' }] }),
      ]);
      return { billIdentifierLists, systemAssignments };
    }

    if (moduleKey === 'inventory') {
      const [entries, requests] = await Promise.all([
        this.prisma.rahcomInventoryEntry.findMany({ where: { organizationId }, orderBy: [{ province: 'asc' }, { usageDate: 'asc' }] }),
        this.prisma.rahcomInventoryRequest.findMany({ where: { organizationId }, orderBy: [{ province: 'asc' }, { referenceNumber: 'asc' }] }),
      ]);
      return { entries, requests };
    }

    if (moduleKey === 'sites') {
      const sites = await this.prisma.rahcomSitesList.findMany({ where: { organizationId }, orderBy: { province: 'asc' } });
      return { sites };
    }

    if (moduleKey === 'missions') {
      const [missions, defaults] = await Promise.all([
        this.prisma.rahcomMissionList.findMany({ where: { organizationId }, orderBy: { province: 'asc' } }),
        this.prisma.rahcomMissionDefaults.findMany({ where: { organizationId }, orderBy: { province: 'asc' } }),
      ]);
      return { missions, defaults };
    }

    if (moduleKey === 'systems') {
      const systems = await this.prisma.rahcomSystem.findMany({ where: { organizationId }, orderBy: [{ province: 'asc' }, { systemCode: 'asc' }] });
      return { systems };
    }

    const [invoiceLists, attachments] = await Promise.all([
      this.prisma.rahcomInvoiceList.findMany({ where: { organizationId }, orderBy: { province: 'asc' } }),
      this.prisma.rahcomInvoiceAttachment.findMany({ where: { organizationId }, orderBy: [{ province: 'asc' }, { invoiceNumber: 'asc' }, { createdAt: 'asc' }] }),
    ]);
    const storageRoot = path.resolve(process.env.RAHYAR_STORAGE_ROOT || path.resolve(process.cwd(), '..', 'Rahyar Storage'));
    const attachmentFiles = await Promise.all(attachments.map(async (attachment) => {
      let bytes = attachment.content ? Buffer.from(attachment.content) : null;
      if (attachment.storagePath) {
        const filePath = path.resolve(storageRoot, ...attachment.storagePath.split(/[\\/]/));
        const relative = path.relative(storageRoot, filePath);
        if (!relative.startsWith('..') && !path.isAbsolute(relative)) {
          try { bytes = await readFile(filePath); } catch { /* Preserve metadata when a legacy attachment file is unavailable. */ }
        }
      }
      const { content: _content, ...metadata } = attachment;
      return { ...metadata, contentBase64: bytes?.toString('base64') ?? null };
    }));
    return { invoiceLists, attachments: attachmentFiles };
  }
}
