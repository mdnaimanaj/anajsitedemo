import fs from 'fs';
import path from 'path';
import { BACKUP_DIR, sqlite } from './index.ts';

export interface BackupEntry {
  filename: string;
  sizeBytes: number;
  createdAt: string;
}

const MAX_BACKUPS_TO_KEEP = 14;

export async function createDatabaseBackup(reason = 'manual'): Promise<BackupEntry> {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const safeReason = reason.replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `app-backup-${stamp}-${safeReason}.db`;
  const targetPath = path.resolve(BACKUP_DIR, filename);

  if (!targetPath.startsWith(path.resolve(BACKUP_DIR) + path.sep)) {
    throw new Error('Invalid backup path');
  }

  await sqlite.backup(targetPath);
  pruneOldBackups();

  const stat = fs.statSync(targetPath);
  return {
    filename,
    sizeBytes: stat.size,
    createdAt: stat.mtime.toISOString(),
  };
}

export function listDatabaseBackups(): BackupEntry[] {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  const files = fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.db'))
    .map((filename) => {
      const fullPath = path.join(BACKUP_DIR, filename);
      const stat = fs.statSync(fullPath);
      return {
        filename,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return files;
}

function pruneOldBackups() {
  const backups = listDatabaseBackups();
  if (backups.length <= MAX_BACKUPS_TO_KEEP) return;
  for (const old of backups.slice(MAX_BACKUPS_TO_KEEP)) {
    const fullPath = path.resolve(BACKUP_DIR, old.filename);
    if (fullPath.startsWith(path.resolve(BACKUP_DIR) + path.sep) && fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  }
}

export function startScheduledBackups() {
  // Run an initial startup backup safely (non-blocking)
  createDatabaseBackup('startup').catch((err) => {
    console.error('Startup SQLite backup failed:', err);
  });

  // Schedule daily automatic backup every 24 hours
  const timer = setInterval(() => {
    createDatabaseBackup('scheduled').catch((err) => {
      console.error('Scheduled SQLite backup failed:', err);
    });
  }, 24 * 60 * 60 * 1000);

  timer.unref();
}
