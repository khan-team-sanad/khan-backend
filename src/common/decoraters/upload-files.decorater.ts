import { applyDecorators, BadRequestException, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomUUID } from 'crypto';
import { extname } from 'path';

interface UploadFilesOptions {
  fieldName: string;
  folder: string;
  allowedTypes: string[];
  maxSizeMB: number;
  maxCount?: number;
}

export function UploadFiles(options: UploadFilesOptions) {
  return applyDecorators(
    UseInterceptors(
      FilesInterceptor(options.fieldName, options.maxCount ?? 5, {
        storage: diskStorage({
          destination: `./uploads/${options.folder}`,
          filename: (req, file, cb) => {
            const uniqueName = randomUUID() + extname(file.originalname);
            cb(null, uniqueName);
          },
        }),
        limits: { fileSize: options.maxSizeMB * 1024 * 1024 },
        fileFilter: (req, file, cb) => {
          if (!options.allowedTypes.includes(file.mimetype)) {
            return cb(new BadRequestException('Invalid file type'), false);
          }

          cb(null, true);
        },
      }),
    ),
  );
}