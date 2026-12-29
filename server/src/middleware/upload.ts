import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import { UPLOAD_DIR } from '../config.js';

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// L'estensione la decide il server in base al tipo ammesso, mai il nome inviato dal browser
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp',
  'video/mp4': '.mp4', 'video/quicktime': '.mov', 'video/x-msvideo': '.avi', 'video/webm': '.webm',
};

export const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, crypto.randomUUID() + EXTENSIONS[file.mimetype]),
  }),
  fileFilter: (_req, file, cb) => {
    if (Object.hasOwn(EXTENSIONS, file.mimetype)) cb(null, true);
    else cb(new Error('Tipo di file non supportato. Sono ammessi solo immagini e video.'));
  },
  limits: { fileSize: 100 * 1024 * 1024, files: 10 },
});
