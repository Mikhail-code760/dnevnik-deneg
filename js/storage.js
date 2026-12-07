// Постоянное хранилище (navigator.storage.persist) и напоминание о резервной копии.
import { daysBetween, formatDateRu } from './dates.js';

export const BACKUP_EVERY_DAYS = 30;

/** 'persisted' — браузер обещал не чистить данные; 'denied' — отказал; 'unsupported' — API нет */
export async function resolvePersist(storage) {
  if (!storage || typeof storage.persist !== 'function') return 'unsupported';
  try {
    if (typeof storage.persisted === 'function' && (await storage.persisted())) return 'persisted';
    return (await storage.persist()) ? 'persisted' : 'denied';
  } catch {
    return 'denied';
  }
}

export const needsStorageWarning = (state) => state !== 'persisted';

/** Пора напомнить: есть записи и с последней копии (или «Позже») прошло ≥ 30 дней; копий не было — сразу */
export function backupReminderDue({ hasData, lastBackupAt, dismissedAt, today }) {
  if (!hasData) return false;
  const ref = [lastBackupAt, dismissedAt].filter(Boolean).sort().at(-1);
  if (!ref) return true;
  return daysBetween(ref, today) >= BACKUP_EVERY_DAYS;
}

export function lastBackupLabel(lastBackupAt) {
  return lastBackupAt ? { key: 'backup.last', vars: { date: formatDateRu(lastBackupAt) } } : { key: 'backup.never', vars: {} };
}
