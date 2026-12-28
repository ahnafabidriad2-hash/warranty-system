import { BadRequestException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import { resolve } from 'path';


export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_FILE_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'application/pdf': '.pdf',
};
export function getUploadDir(): string {
  return resolve(process.env.UPLOAD_DIR ?? 'uploads');
}

export const uploadOptions: MulterOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      const dir = getUploadDir();
      mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    
    filename: (_req, file, cb) => {
      cb(null, randomUUID() + ALLOWED_FILE_TYPES[file.mimetype]);
    },
  }),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_FILE_TYPES[file.mimetype]) {
      cb(new BadRequestException('Only jpg, png and pdf files are allowed'), false);
      return;
    }
    cb(null, true);
  },
};
