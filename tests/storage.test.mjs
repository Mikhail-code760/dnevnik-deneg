// Постоянное хранилище и напоминание о резервной копии.
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePersist, needsStorageWarning, backupReminderDue, lastBackupLabel } from '../js/storage.js';

test('persist(): уже защищено / разрешили / отказали / нет API / ошибка', async () => {
  assert.equal(await resolvePersist({ persisted: async () => true, persist: async () => { throw new Error('не должен вызываться'); } }), 'persisted');
  assert.equal(await resolvePersist({ persisted: async () => false, persist: async () => true }), 'persisted');
  assert.equal(await resolvePersist({ persisted: async () => false, persist: async () => false }), 'denied');
  assert.equal(await resolvePersist(undefined), 'unsupported');
  assert.equal(await resolvePersist({}), 'unsupported');
  assert.equal(await resolvePersist({ persisted: async () => false, persist: async () => { throw new Error('x'); } }), 'denied');
});
test('предупреждение показываем, если хранилище не постоянное', () => {
  assert.equal(needsStorageWarning('persisted'), false);
  assert.equal(needsStorageWarning('denied'), true);
  assert.equal(needsStorageWarning('unsupported'), true);
  assert.equal(needsStorageWarning(undefined), true);
});
test('пора напомнить о копии: раз в 30 дней и только если есть записи', () => {
  const due = (o) => backupReminderDue({ hasData: true, lastBackupAt: null, dismissedAt: null, today: '2026-12-07', ...o });
  assert.equal(due({ hasData: false }), false);
  assert.equal(due({}), true); // копий ещё не было
  assert.equal(due({ lastBackupAt: '2026-11-08' }), false); // 29 дней
  assert.equal(due({ lastBackupAt: '2026-11-07' }), true); // 30 дней
  assert.equal(due({ lastBackupAt: '2026-11-01', dismissedAt: '2026-12-01' }), false); // «Позже» отложило
  assert.equal(due({ dismissedAt: '2026-11-07' }), true);
});
test('подпись последней копии', () => {
  assert.deepEqual(lastBackupLabel('2026-12-07'), { key: 'backup.last', vars: { date: '07.12.2026' } });
  assert.deepEqual(lastBackupLabel(null), { key: 'backup.never', vars: {} });
});
