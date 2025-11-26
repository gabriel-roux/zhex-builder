import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import * as multer from 'multer';

//                                                                                                                                          @Injectable()
export class MulterMiddleware implements NestMiddleware {
  private upload: multer.Multer;

  constructor() {
    this.upload = multer({
      storage: multer.memoryStorage(),
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
      },
      fileFilter: (req, file, cb) => {
        // Allow only specific file types
        const allowedMimeTypes = [
          'image/jpeg',
          'image/png',
          'image/gif',
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ];

        if (allowedMimeTypes.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(
            new Error(
              'Tipo de arquivo inválido. Apenas imagens, PDFs e documentos Word são permitidos.',
            ) as any,
            false,
          );
        }
      },
    });
  }

  use(req: Request, res: Response, next: NextFunction) {
    // Skip multer if it's not a multipart request
    if (!req.headers['content-type']?.includes('multipart/form-data')) {
      return next();
    }

    // Use multer for multiple files upload (compatible with single file too)
    this.upload.array('file', 10)(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({
            success: false,
            message: 'Arquivo muito grande. O tamanho máximo é 10MB.',
            error: 'FILE_TOO_LARGE'
          });
        }
        return res.status(400).json({
          success: false,
          message: `Erro no upload: ${err.message}`,
          error: 'UPLOAD_ERROR'
        });
      } else if (err) {
        return res.status(400).json({
          success: false,
          message: err.message,
          error: 'INVALID_FILE'
        });
      }

      next();
    });
  }
}

// Factory function for multiple files
export const createMulterUpload = (fieldName: string, maxCount: number = 1) => {
  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB limit
    },
    fileFilter: (req, file, cb) => {
      const allowedMimeTypes = [
        'image/jpeg',
        'image/png',
        'image/gif',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ];

      if (allowedMimeTypes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(
          new Error(
            'Tipo de arquivo inválido. Apenas imagens, PDFs e documentos Word são permitidos.',
          ) as any,
          false,
        );
      }
    },
  }).array(fieldName, maxCount);
};
