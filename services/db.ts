import * as SQLite from 'expo-sqlite';

import type { PlantIdentification, SavedPlant, WateringLog } from '@/types/plant';
import { cleanCommonNameBn, cleanNickname, cleanScientificName } from '@/utils/plantNames';

const DB_NAME = 'gachpala.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS plants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nickname TEXT NOT NULL,
      commonNameBn TEXT NOT NULL,
      scientificName TEXT NOT NULL,
      confidence TEXT NOT NULL,
      descriptionBn TEXT NOT NULL,
      sunlightBn TEXT NOT NULL,
      wateringBn TEXT NOT NULL,
      wateringIntervalDays INTEGER NOT NULL,
      soilBn TEXT NOT NULL,
      toxicityBn TEXT NOT NULL,
      imageUri TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      lastWateredAt INTEGER,
      reminderEnabled INTEGER NOT NULL DEFAULT 0,
      notificationId TEXT
    );
    CREATE TABLE IF NOT EXISTS watering_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plantId INTEGER NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
      wateredAt INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_logs_plant ON watering_logs(plantId, wateredAt DESC);
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT
    );
  `);

  // v2: কাটা ফুল (ভাসে রাখা) নাকি টব/বাগানের গাছ
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(plants)');
  if (!columns.some((c) => c.name === 'isCutFlower')) {
    await db.execAsync('ALTER TABLE plants ADD COLUMN isCutFlower INTEGER NOT NULL DEFAULT 0');
  }
}

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await migrate(db);
      return db;
    })().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

type PlantRow = Omit<SavedPlant, 'reminderEnabled' | 'isCutFlower'> & {
  reminderEnabled: number;
  isCutFlower: number | null;
};

function mapPlant(row: PlantRow): SavedPlant {
  return { ...row, reminderEnabled: row.reminderEnabled === 1, isCutFlower: row.isCutFlower === 1 };
}

/**
 * সংরক্ষণের আগে এআই-এর নাম পরিষ্কার করা: বাংলা সাধারণ নাম শিরোনাম,
 * ডাকনাম আলাদা ও ব্যবহারযোগ্য হলে তবেই রাখা হয়।
 */
export function sanitizeForSave(data: PlantIdentification, nickname: string) {
  const scientificName = cleanScientificName(data.scientificName) || data.scientificName.trim();
  const commonNameBn = cleanCommonNameBn(data.commonNameBn) || cleanNickname(nickname) || scientificName;
  const nick = cleanNickname(nickname) || commonNameBn;
  return { commonNameBn, scientificName, nickname: nick };
}

export async function getAllPlants(): Promise<SavedPlant[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<PlantRow>('SELECT * FROM plants ORDER BY createdAt DESC');
  return rows.map(mapPlant);
}

export async function getPlant(id: number): Promise<SavedPlant | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<PlantRow>('SELECT * FROM plants WHERE id = ?', id);
  return row ? mapPlant(row) : null;
}

export async function insertPlant(
  data: PlantIdentification,
  nickname: string,
  imageUri: string,
): Promise<number> {
  const db = await getDb();
  const now = Date.now();
  const names = sanitizeForSave(data, nickname);
  const result = await db.runAsync(
    `INSERT INTO plants (nickname, commonNameBn, scientificName, confidence, descriptionBn,
      sunlightBn, wateringBn, wateringIntervalDays, soilBn, toxicityBn, imageUri, createdAt, lastWateredAt,
      isCutFlower)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    names.nickname,
    names.commonNameBn,
    names.scientificName,
    data.confidence,
    data.descriptionBn,
    data.careGuide.sunlightBn,
    data.careGuide.wateringBn,
    data.careGuide.wateringIntervalDays,
    data.careGuide.soilBn,
    data.careGuide.toxicityBn,
    imageUri,
    now,
    null,
    data.isCutFlower ? 1 : 0,
  );
  return result.lastInsertRowId;
}

export async function deletePlant(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM watering_logs WHERE plantId = ?', id);
  await db.runAsync('DELETE FROM plants WHERE id = ?', id);
}

export async function logWatering(plantId: number, at: number = Date.now()): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT INTO watering_logs (plantId, wateredAt) VALUES (?, ?)', plantId, at);
    await db.runAsync('UPDATE plants SET lastWateredAt = ? WHERE id = ?', at, plantId);
  });
}

export async function getWateringLogs(plantId: number, limit = 50): Promise<WateringLog[]> {
  const db = await getDb();
  return db.getAllAsync<WateringLog>(
    'SELECT * FROM watering_logs WHERE plantId = ? ORDER BY wateredAt DESC LIMIT ?',
    plantId,
    limit,
  );
}

export async function setReminder(
  plantId: number,
  enabled: boolean,
  notificationId: string | null,
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE plants SET reminderEnabled = ?, notificationId = ? WHERE id = ?',
    enabled ? 1 : 0,
    notificationId,
    plantId,
  );
}

export async function setCutFlower(plantId: number, isCutFlower: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE plants SET isCutFlower = ? WHERE id = ?', isCutFlower ? 1 : 0, plantId);
}

export async function updateNickname(plantId: number, nickname: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE plants SET nickname = ? WHERE id = ?', nickname, plantId);
}

// ---------- সেটিংস ----------

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string | null }>('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string | null): Promise<void> {
  const db = await getDb();
  if (value === null) {
    await db.runAsync('DELETE FROM settings WHERE key = ?', key);
  } else {
    await db.runAsync(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key,
      value,
    );
  }
}
