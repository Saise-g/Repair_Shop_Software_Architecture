import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

// Chiave che firma sessioni e link ai file. Se JWT_SECRET manca o è troppo debole
// ne viene generata una casuale, salvata in data/ così resta valida dopo i riavvii.
function loadSecret(): string {
  const fromEnv = process.env.JWT_SECRET ?? '';
  if (fromEnv.length >= 32 && !fromEnv.startsWith('your-super-secret')) return fromEnv;

  const file = path.join(process.cwd(), 'data', 'jwt-secret');
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, crypto.randomBytes(48).toString('base64url'), { mode: 0o600 });
  }
  return fs.readFileSync(file, 'utf8').trim();
}

export const SECRET = loadSecret();
export const UPLOAD_DIR = path.join(process.cwd(), 'uploads');
