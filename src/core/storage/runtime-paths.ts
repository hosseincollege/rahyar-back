import { resolve } from 'node:path';

const operationsBackend = resolve(process.cwd(), '..', 'rahyar-ops', 'backend');

export function getRahyarUploadDirectory(): string {
  if (process.env.RAHYAR_UPLOAD_DIR?.trim()) return resolve(process.env.RAHYAR_UPLOAD_DIR.trim());
  return process.env.VERCEL ? resolve(process.cwd(), 'uploads') : resolve(operationsBackend, 'uploads');
}

export function getRahyarBackupDirectory(): string {
  if (process.env.RAHYAR_BACKUP_DIR?.trim()) return resolve(process.env.RAHYAR_BACKUP_DIR.trim());
  return process.env.VERCEL ? resolve(process.cwd(), 'data-backups') : resolve(operationsBackend, 'data-backups');
}
