import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { ApiError } from '../utils/ApiError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PRODUCT_UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'products');
fs.mkdirSync(PRODUCT_UPLOAD_DIR, { recursive: true });

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const upload = multer({
  storage: multer.diskStorage({
    destination: PRODUCT_UPLOAD_DIR,
    // random name + extension from the verified mime type (never trust the original filename)
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${EXT[file.mimetype]}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    EXT[file.mimetype] ? cb(null, true) : cb(new ApiError(400, 'Only JPG, PNG or WebP images are allowed')),
});

export const uploadProductImage = (req, res, next) =>
  upload.single('image')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      return next(new ApiError(400, err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 2 MB or smaller' : err.message));
    }
    next(err);
  });

// Delete an image file given its public path (e.g. /uploads/products/abc.jpg); never throws
export const removeImageFile = (publicPath) => {
  if (!publicPath || !publicPath.startsWith('/uploads/products/')) return;
  fs.unlink(path.join(PRODUCT_UPLOAD_DIR, path.basename(publicPath)), () => {});
};
