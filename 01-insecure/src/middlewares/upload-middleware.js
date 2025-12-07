// Upload Middleware - Multer Configuration
// ⚠️⚠️⚠️ VULNERABILITY #4: INSECURE FILE UPLOAD ⚠️⚠️⚠️

import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ❌ VULNERABILITY #4: Storage configuration tanpa validasi proper
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // ❌ Upload ke folder public yang bisa diakses langsung
    cb(null, path.join(__dirname, '../../uploads'));
  },
  filename: (req, file, cb) => {
    // ❌ VULNERABILITY: Pakai originalname dari user!
    // Bisa path traversal: ../../etc/passwd
    // Bisa overwrite file existing
    const filename = file.originalname;
    cb(null, `${Date.now()}-${filename}`);
  }
});

// ❌ VULNERABILITY #4: Tidak ada file filter!
// Accept semua jenis file (exe, php, jsp, dll)
const fileFilter = (req, file, cb) => {
  // ❌ Tidak ada validasi file type
  // ❌ Hanya check MIME type dari client (bisa di-fake!)

  // Accept semua file
  cb(null, true);

  // Seharusnya ada check seperti:
  // const allowedMimes = ['image/jpeg', 'image/png', 'image/jpg'];
  // if (!allowedMimes.includes(file.mimetype)) {
  //   return cb(new Error('File type not allowed'), false);
  // }
  //
  // Dan juga check magic number (file signature), bukan hanya extension/MIME
};

// ❌ VULNERABILITY #4: Tidak ada size limit
// User bisa upload file berapa pun besarnya → DoS
export const uploadAvatar = multer({
  storage: storage,
  fileFilter: fileFilter,
  // ❌ Tidak ada limits!
  // limits: {
  //   fileSize: 5 * 1024 * 1024 // 5MB
  // }
}).single('avatar');

// Export untuk dipakai di controller
export default {
  uploadAvatar
};
