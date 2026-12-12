import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { isDatabaseConnected, prisma } from './prisma.js';
import { driveFileUrl, isGoogleDriveConfigured, uploadDriveFile } from './googleDrive.js';
import { discardTemporaryUpload, StoredUpload } from './uploadStorage.js';

const memoryAudioStore = new Map<string, { data: Buffer; mimeType: string; fileName: string }>();

const EXT_TO_AUDIO_MIME: Record<string, string> = {
  '.webm': 'audio/webm',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.mp4': 'audio/mp4',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.3gp': 'audio/3gpp'
};

export function normalizeAudioMimeType(mimeType?: string | null, fileName?: string | null): string {
  const base = (mimeType || '').split(';')[0].trim().toLowerCase();
  if (base === 'video/webm') return 'audio/webm';
  if (base === 'video/mp4') return 'audio/mp4';
  if (base.startsWith('audio/')) return base;
  const ext = path.extname(fileName || '').toLowerCase();
  return EXT_TO_AUDIO_MIME[ext] || 'audio/webm';
}

export function speakingAudioUrl(audioId: string): string {
  return `/api/v1/speaking/audio/${encodeURIComponent(audioId)}`;
}

let tableEnsured = false;
async function ensureSpeakingAudioTable() {
  if (tableEnsured) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`SpeakingAudioFile\` (
      \`id\` varchar(191) NOT NULL,
      \`mimeType\` varchar(191) NOT NULL,
      \`fileName\` varchar(191) NOT NULL,
      \`data\` longblob NOT NULL,
      \`createdAt\` datetime(3) NOT NULL DEFAULT current_timestamp(3),
      PRIMARY KEY (\`id\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  tableEnsured = true;
}

async function storeLocally(file: Express.Multer.File, normalizedMime: string): Promise<StoredUpload> {
  const audioDir = path.resolve(env.UPLOAD_DIR, 'audio');
  await fs.mkdir(audioDir, { recursive: true });
  const ext = path.extname(file.originalname || file.filename || '') || '.webm';
  const targetName = path.basename(file.filename || `speaking-${Date.now()}${ext}`);
  const targetPath = path.join(audioDir, targetName);

  if (path.resolve(file.path) !== targetPath) {
    try {
      await fs.rename(file.path, targetPath);
    } catch {
      await fs.copyFile(file.path, targetPath);
      await discardTemporaryUpload(file);
    }
  }

  return {
    fileUrl: `/uploads/audio/${encodeURIComponent(targetName)}`,
    driveFileId: null,
    fileName: file.originalname || targetName,
    mimeType: normalizedMime,
    sizeBytes: file.size
  };
}

async function storeInDatabaseOrMemory(file: Express.Multer.File, normalizedMime: string): Promise<StoredUpload> {
  let data: Buffer;
  try {
    data = await fs.readFile(file.path);
  } finally {
    await discardTemporaryUpload(file);
  }

  const audioId = randomUUID();
  const safeFileName = path.basename(file.originalname || `speaking-${audioId}.webm`).slice(0, 180);

  if (isDatabaseConnected) {
    await ensureSpeakingAudioTable();
    await prisma.$executeRawUnsafe(
      'INSERT INTO `SpeakingAudioFile` (`id`, `mimeType`, `fileName`, `data`) VALUES (?, ?, ?, ?)',
      audioId,
      normalizedMime,
      safeFileName,
      data
    );
  } else {
    memoryAudioStore.set(audioId, { data, mimeType: normalizedMime, fileName: safeFileName });
  }

  return {
    fileUrl: speakingAudioUrl(audioId),
    driveFileId: null,
    fileName: safeFileName,
    mimeType: normalizedMime,
    sizeBytes: data.length
  };
}

export async function persistSpeakingAudio(file: Express.Multer.File): Promise<StoredUpload> {
  const normalizedMime = normalizeAudioMimeType(file.mimetype, file.originalname);
  const safeName = file.originalname || 'speaking-submission.webm';

  if (isGoogleDriveConfigured()) {
    try {
      const driveFile = await uploadDriveFile(file.path, safeName, normalizedMime);
      await discardTemporaryUpload(file);
      return {
        fileUrl: driveFileUrl(driveFile.driveFileId),
        driveFileId: driveFile.driveFileId,
        fileName: driveFile.fileName,
        mimeType: normalizeAudioMimeType(driveFile.mimeType, driveFile.fileName),
        sizeBytes: driveFile.sizeBytes
      };
    } catch (error: any) {
      // If Drive is temporarily unavailable, unlinked, or missing folder selection,
      // fall back instead of rejecting the student's speaking submission.
      console.warn('[Speaking Audio] Google Drive upload unavailable, using fallback storage:', error?.message || error);
    }
  }

  if (!process.env.VERCEL) {
    try {
      return await storeLocally(file, normalizedMime);
    } catch (error: any) {
      console.warn('[Speaking Audio] Local disk storage failed, falling back to DB/memory:', error?.message || error);
    }
  }

  return storeInDatabaseOrMemory(file, normalizedMime);
}

export async function loadSpeakingAudio(audioId: string): Promise<{ data: Buffer; mimeType: string; fileName: string } | null> {
  const mem = memoryAudioStore.get(audioId);
  if (mem) return mem;

  if (!isDatabaseConnected) return null;

  try {
    await ensureSpeakingAudioTable();
    const rows = await prisma.$queryRawUnsafe(
      'SELECT `mimeType`, `fileName`, `data` FROM `SpeakingAudioFile` WHERE `id` = ? LIMIT 1',
      audioId
    ) as Array<{ mimeType: string; fileName: string; data: Buffer | Uint8Array }>;
    const row = rows?.[0];
    if (!row || !row.data) return null;
    return {
      mimeType: row.mimeType || 'audio/webm',
      fileName: row.fileName || `speaking-${audioId}.webm`,
      data: Buffer.isBuffer(row.data) ? row.data : Buffer.from(row.data)
    };
  } catch (error: any) {
    console.warn('[Speaking Audio] Failed to load fallback audio from database:', error?.message || error);
    return null;
  }
}
