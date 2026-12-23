import multer from 'multer';
import type { RequestHandler } from 'express';
import path from 'path';
import fs from 'fs';
import os from 'node:os';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

// Ensure upload directories exist
const uploadDir = env.UPLOAD_DIR;
const audioDir = (process.env.VERCEL || env.GOOGLE_DRIVE_CLIENT_ID)
  ? path.join(os.tmpdir(), 'deutschwelt-audio-uploads')
  : path.join(uploadDir, 'audio');
const videoDir = path.join(uploadDir, 'videos');
const materialsDir = path.join(uploadDir, 'materials');
const certificatesDir = path.join(uploadDir, 'certificates');

[audioDir, videoDir, materialsDir, certificatesDir].forEach(dir => {
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } catch (e) {
    console.warn(`[Upload Directory Warning] Could not create directory ${dir}:`, e);
  }
});

// Audio storage (Speaking lab & audio recordings)
const audioStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    try {
      fs.mkdirSync(audioDir, { recursive: true });
      cb(null, audioDir);
    } catch (err) {
      cb(err as Error, audioDir);
    }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.webm';
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `speaking-${uniqueSuffix}${ext}`);
  }
});

const allowedAudioMimeTypes = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/opus',
  'audio/flac',
  'audio/3gpp',
  'video/webm', // Chrome MediaRecorder often labels webm audio as video/webm
  'video/mp4'
]);

const allowedAudioExtensions = new Set(['.webm', '.ogg', '.wav', '.mp3', '.mp4', '.m4a', '.aac', '.opus', '.flac', '.3gp']);

export const uploadAudio = multer({
  storage: audioStorage,
  limits: {
    fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024 // 10MB default
  },
  fileFilter: (req, file, cb) => {
    const baseMime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (allowedAudioMimeTypes.has(baseMime) || (baseMime === 'application/octet-stream' && allowedAudioExtensions.has(ext))) {
      cb(null, true);
    } else {
      cb(new AppError(`Invalid file format (${file.mimetype}). Only audio files (.webm, .ogg, .wav, .mp3, .mp4, .m4a) are permitted.`, 400));
    }
  }
});

// Video storage (Teacher recorded lectures & video lessons)
const videoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, videoDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.mp4';
    const safeBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 40);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `video-${safeBase}-${uniqueSuffix}${ext}`);
  }
});

const allowedVideoMimeTypes = [
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
  'video/x-matroska',
  'video/x-msvideo',
  'video/mpeg',
  'video/3gpp'
];

export const uploadVideo = multer({
  storage: videoStorage,
  limits: {
    fileSize: 4 * 1024 * 1024 // Keep multipart requests below the hosted function payload limit.
  },
  fileFilter: (req, file, cb) => {
    if (allowedVideoMimeTypes.includes(file.mimetype) || file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new AppError(`Invalid video format (${file.mimetype}). Please upload an MP4, WebM, MOV, or MKV file.`, 400));
    }
  }
});

// Study Materials & Worksheets storage
const materialStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, materialsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.pdf';
    const safeBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 40);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `doc-${safeBase}-${uniqueSuffix}${ext}`);
  }
});

const allowedMaterialExtensions = [
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.txt', '.rtf', '.csv', '.zip', '.jpg', '.jpeg', '.png', '.webp', '.mp3'
];

const disallowedMaterialExtensions = [
  '.exe', '.bat', '.cmd', '.sh', '.php', '.phtml', '.html', '.htm',
  '.js', '.mjs', '.vbs', '.py', '.rb', '.pl', '.cgi', '.jar', '.msi', '.svg'
];

export const uploadMaterial = multer({
  storage: materialStorage,
  limits: {
    fileSize: 4 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (disallowedMaterialExtensions.includes(ext)) {
      return cb(new AppError(`File type blocked for security (${ext}). Executables and scripts are strictly prohibited.`, 400));
    }
    if (allowedMaterialExtensions.includes(ext)) {
      return cb(null, true);
    }
    if (
      file.mimetype === 'application/pdf' ||
      file.mimetype.startsWith('image/') ||
      file.mimetype.includes('officedocument') ||
      file.mimetype.includes('msword')
    ) {
      return cb(null, true);
    }
    cb(new AppError(`File format (${ext || file.mimetype}) is not permitted. Please upload a PDF, Word, PowerPoint, Excel, or Text document.`, 400));
  }
});

// Candidate CVs/certificates are written to a private temporary directory and
// immediately moved to Drive after submission; this directory is never served
// by the public /uploads static route.
const applicationTempDir = path.join(os.tmpdir(), 'deutschwelt-teacher-applications');
try { fs.mkdirSync(applicationTempDir, { recursive: true }); } catch (error) {
  console.warn('[Application Upload] Could not prepare temporary directory:', error);
}
const applicationStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, applicationTempDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `application-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  }
});
const applicationExtensions = new Set(['.pdf', '.doc', '.docx', '.odt', '.jpg', '.jpeg', '.png']);
export function isAllowedApplicationDocument(fileName: string, mimeType: string) {
  const ext = path.extname(fileName).toLowerCase();
  return applicationExtensions.has(ext) && (
    mimeType === 'application/pdf' ||
    mimeType === 'application/msword' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mimeType === 'application/vnd.oasis.opendocument.text' ||
    mimeType === 'image/jpeg' || mimeType === 'image/png'
  );
}
export const uploadApplicationDocuments: RequestHandler = multer({
  storage: applicationStorage,
  // Text-only multipart fields avoid the hosting firewall's rejection of file
  // parts. A 5 MB document needs up to 6.7 MB when base64 encoded.
  limits: { fileSize: 5 * 1024 * 1024, fieldSize: 7 * 1024 * 1024, files: 4, fields: 5, parts: 9 },
  fileFilter: (_req, file, cb) => {
    if (isAllowedApplicationDocument(file.originalname, file.mimetype)) return cb(null, true);
    cb(new AppError('Upload a PDF, Word document, ODT, JPG, or PNG file.', 400));
  }
}).fields([{ name: 'cv', maxCount: 1 }, { name: 'certificates', maxCount: 3 }]);
