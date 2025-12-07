# Security Fixes Summary - 02 sampai 08

Dokumen ini menjelaskan struktur dan approach untuk fix setiap vulnerability di folder 02-08.

---

## 📁 **02-IDOR-FIX** ✅ COMPLETE

### Files:
- `middlewares/authorization-middleware.js` - Check ownership & admin role
- `services/profile-service.js` - Updated service (authorization via middleware)
- `EXPLANATION.md` - Dokumentasi lengkap + testing

### Key Fix:
```javascript
// Middleware check ownership
export const checkOwnership = (paramName = 'userId') => {
  return (req, res, next) => {
    if (req.user.role === 'ADMIN') return next();
    if (req.user.userId !== parseInt(req.params[paramName])) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
};

// Apply di router
router.get('/profile/:userId', authMiddleware, checkOwnership(), controller.get);
```

---

## 📁 **03-MASS-ASSIGNMENT-FIX**

### Vulnerability:
User bisa set field sensitif (`role`, `salary`, `isActive`) via request body karena validator accept semua field.

### Files Yang Perlu Dibuat:
```
03-mass-assignment-fix/
├── validators/
│   └── profile-validator.js     # Whitelist HANYA field yang boleh di-update
├── services/
│   └── profile-service.js       # Field filtering sebelum update
├── dto/
│   └── update-profile.dto.js    # Data Transfer Object dengan whitelist
└── EXPLANATION.md
```

### Key Fix:

**Approach 1: Validator Whitelist (RECOMMENDED)**
```javascript
// ✅ HANYA allow field yang boleh di-update user biasa
export const updateProfileSchema = Joi.object({
  fullName: Joi.string().max(100).optional(),
  phone: Joi.string().pattern(/^0[0-9]{9,12}$/).optional(),
  bio: Joi.string().max(500).optional(),
  department: Joi.string().max(100).optional(),
  position: Joi.string().max(100).optional()

  // ❌ REMOVE: role, salary, isActive, isVerified, nip, nik, bankAccount
  // Field sensitif TIDAK ada di schema, jadi otomatis di-reject
});
```

**Approach 2: DTO Pattern**
```javascript
// dto/update-profile.dto.js
export class UpdateProfileDTO {
  constructor(data) {
    // ✅ Explicit whitelist
    this.fullName = data.fullName;
    this.phone = data.phone;
    this.bio = data.bio;
    this.department = data.department;
    this.position = data.position;

    // Field lain diabaikan
  }
}

// Usage:
const dto = new UpdateProfileDTO(req.body);
await prisma.user.update({ where: { id }, data: dto });
```

**Approach 3: Manual Filtering**
```javascript
// Service layer
const ALLOWED_FIELDS = ['fullName', 'phone', 'bio', 'department', 'position'];

const updateProfile = async (userId, profileData) => {
  // ✅ Filter hanya field yang diizinkan
  const filteredData = {};
  ALLOWED_FIELDS.forEach(field => {
    if (profileData[field] !== undefined) {
      filteredData[field] = profileData[field];
    }
  });

  return await prisma.user.update({ where: { id: userId }, data: filteredData });
};
```

---

## 📁 **04-JWT-INVALIDATION-FIX**

### Vulnerability:
Token JWT tidak di-invalidate saat logout. Session di database tidak di-check di auth middleware.

### Files Yang Perlu Dibuat:
```
04-jwt-invalidation-fix/
├── middlewares/
│   └── auth-middleware.js       # Check session validity di database
├── services/
│   └── auth-service.js          # Invalidate session saat logout
├── controllers/
│   └── auth-controller.js       # Updated logout handler
└── EXPLANATION.md
```

### Key Fix:

**auth-middleware.js:**
```javascript
export const authMiddleware = async (req, res, next) => {
  const token = extractTokenFromHeader(req);
  const decoded = verifyToken(token);

  // ✅ CHECK SESSION VALIDITY
  const session = await prisma.session.findUnique({
    where: { id: decoded.sessionId }
  });

  if (!session || !session.isValid) {
    return res.status(401).json({ error: 'Session tidak valid atau sudah logout' });
  }

  if (new Date() > session.expiresAt) {
    return res.status(401).json({ error: 'Session sudah kadaluarsa' });
  }

  req.user = decoded;
  next();
};
```

**auth-service.js (logout):**
```javascript
const logout = async (userId, sessionId) => {
  // ✅ INVALIDATE SESSION
  await prisma.session.update({
    where: { id: sessionId },
    data: { isValid: false }
  });

  // Atau delete session:
  // await prisma.session.delete({ where: { id: sessionId } });

  return { message: 'Logout berhasil' };
};
```

---

## 📁 **05-FILE-UPLOAD-FIX**

### Vulnerability:
Upload file tanpa validasi type, size, content. Bisa upload webshell (.php), file besar (DoS), path traversal.

### Files Yang Perlu Dibuat:
```
05-file-upload-fix/
├── middlewares/
│   └── upload-middleware.js     # Multer dengan validasi proper
├── utils/
│   ├── file-validator.js        # Magic number check
│   └── file-storage.js          # Secure file naming & path
└── EXPLANATION.md
```

### Key Fix:

**upload-middleware.js:**
```javascript
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { validateFileType } from '../utils/file-validator.js';

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, './uploads'); // Isolated folder
  },
  filename: (req, file, cb) => {
    // ✅ Generate random filename (prevent path traversal & overwrite)
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});

const fileFilter = async (req, file, cb) => {
  // ✅ Whitelist MIME type
  const allowedMimes = ['image/jpeg', 'image/png', 'image/jpg'];
  if (!allowedMimes.includes(file.mimetype)) {
    return cb(new Error('File type not allowed'), false);
  }

  cb(null, true);
};

export const uploadAvatar = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024  // ✅ 5MB limit
  }
}).single('avatar');
```

**file-validator.js (Magic Number Check):**
```javascript
import { fromBuffer } from 'file-type';
import fs from 'fs/promises';

export async function validateFileType(filePath) {
  // ✅ Check magic number (file signature), bukan hanya extension
  const buffer = await fs.readFile(filePath);
  const fileType = await fromBuffer(buffer);

  const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg'];

  if (!fileType || !allowedTypes.includes(fileType.mime)) {
    throw new Error('Invalid file type');
  }

  return fileType;
}
```

---

## 📁 **06-SQL-INJECTION-FIX**

### Vulnerability:
Raw SQL query dengan string concatenation. User input langsung di-concat ke query string.

### Files Yang Perlu Dibuat:
```
06-sql-injection-fix/
├── services/
│   └── user-service.js          # Prisma query builder (NO raw query)
├── validators/
│   └── search-validator.js      # Whitelist sortBy & order
└── EXPLANATION.md
```

### Key Fix:

**Approach 1: Prisma Query Builder (RECOMMENDED)**
```javascript
// ✅ SECURE - Menggunakan Prisma (parameterized query otomatis)
const searchUsers = async (searchParams) => {
  const { name, department, sortBy, order, page, limit } = searchParams;

  // ✅ Whitelist sortable columns
  const ALLOWED_SORT_FIELDS = ['fullName', 'createdAt', 'email', 'username'];
  const safeSortBy = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'fullName';
  const safeOrder = ['asc', 'desc'].includes(order?.toLowerCase()) ? order : 'asc';

  // ✅ Prisma query builder (auto-parameterized)
  const users = await prisma.user.findMany({
    where: {
      AND: [
        { isActive: true },
        name ? { fullName: { contains: name } } : {},
        department ? { department: { contains: department } } : {}
      ]
    },
    orderBy: { [safeSortBy]: safeOrder },
    skip: (page - 1) * limit,
    take: limit
  });

  return users;
};
```

**Approach 2: Parameterized Query (Jika HARUS raw SQL)**
```javascript
// ✅ SECURE - Menggunakan parameter placeholders
const safeSortBy = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'fullName';
const safeOrder = ['ASC', 'DESC'].includes(order.toUpperCase()) ? order : 'ASC';

const query = `
  SELECT id, username, email, fullName
  FROM users
  WHERE fullName LIKE ?
    AND department LIKE ?
    AND isActive = 1
  ORDER BY ${safeSortBy} ${safeOrder}
  LIMIT ? OFFSET ?
`;

const [rows] = await rawDb.execute(query, [
  `%${name}%`,        // ✅ Parameter (auto-escaped)
  `%${department}%`,  // ✅ Parameter
  limit,              // ✅ Parameter
  offset              // ✅ Parameter
]);
```

---

## 📁 **07-DATA-EXPOSURE-FIX**

### Vulnerability:
API response return semua field termasuk `password` hash, `NIK`, `salary`, `bankAccount`.

### Files Yang Perlu Dibuat:
```
07-data-exposure-fix/
├── serializers/
│   ├── user-serializer.js       # Transform data sebelum return
│   └── profile-serializer.js
├── services/
│   └── user-service.js          # Select hanya field yang safe
├── dto/
│   ├── user-response.dto.js     # Response DTO
│   └── public-user.dto.js       # Public view (minimal fields)
└── EXPLANATION.md
```

### Key Fix:

**Approach 1: Explicit Select (RECOMMENDED)**
```javascript
// ✅ SECURE - Select hanya field yang safe untuk di-expose
const getAllUsers = async () => {
  return await prisma.user.findMany({
    select: {
      id: true,
      username: true,
      email: true,
      fullName: true,
      avatar: true,
      role: true,
      createdAt: true

      // ❌ EXCLUDE: password, nip, nik, salary, bankAccount
    }
  });
};
```

**Approach 2: Serializer/Transformer**
```javascript
// serializers/user-serializer.js
export class UserSerializer {
  static toPublic(user) {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      avatar: user.avatar,
      role: user.role,
      createdAt: user.createdAt
      // Exclude sensitive fields
    };
  }

  static toPrivate(user) {
    // For owner/admin only
    return {
      ...this.toPublic(user),
      phone: user.phone,
      department: user.department,
      position: user.position
      // Still exclude: password, nip, nik, salary, bankAccount
    };
  }
}

// Usage:
const users = await prisma.user.findMany();
return users.map(user => UserSerializer.toPublic(user));
```

**Approach 3: Response DTO**
```javascript
// dto/user-response.dto.js
export class UserResponseDTO {
  constructor(user) {
    this.id = user.id;
    this.username = user.username;
    this.email = user.email;
    this.fullName = user.fullName;
    this.avatar = user.avatar;
    this.role = user.role;
    this.createdAt = user.createdAt;
    // Auto exclude other fields
  }
}
```

---

## 📁 **08-SENSITIVE-LOGGING-FIX**

### Vulnerability:
Logger mencatat `password`, `token`, `NIK`, request body, headers tanpa filtering.

### Files Yang Perlu Dibuat:
```
08-sensitive-logging-fix/
├── config/
│   └── logger.js                # Winston dengan sanitization
├── middlewares/
│   ├── request-logger.middleware.js  # Sanitize request log
│   └── error-logger.middleware.js    # Sanitize error log
├── utils/
│   ├── log-sanitizer.js         # Remove sensitive fields
│   └── sensitive-patterns.js    # Regex patterns untuk detect sensitive data
└── EXPLANATION.md
```

### Key Fix:

**log-sanitizer.js:**
```javascript
const SENSITIVE_FIELDS = [
  'password', 'newPassword', 'oldPassword',
  'token', 'accessToken', 'refreshToken',
  'authorization', 'cookie',
  'nik', 'ktp', 'bankAccount', 'cvv', 'pin', 'otp'
];

export function sanitizeLogData(data) {
  if (!data || typeof data !== 'object') return data;

  const sanitized = { ...data };

  for (const key in sanitized) {
    const lowerKey = key.toLowerCase();

    // ✅ Redact sensitive fields
    if (SENSITIVE_FIELDS.some(field => lowerKey.includes(field))) {
      sanitized[key] = '[REDACTED]';
      continue;
    }

    // ✅ Recursive untuk nested objects
    if (typeof sanitized[key] === 'object') {
      sanitized[key] = sanitizeLogData(sanitized[key]);
    }
  }

  return sanitized;
}
```

**logger.js:**
```javascript
import winston from 'winston';
import { sanitizeLogData } from '../utils/log-sanitizer.js';

const sanitizeFormat = winston.format((info) => {
  if (info.data) info.data = sanitizeLogData(info.data);
  if (info.body) info.body = sanitizeLogData(info.body);
  return info;
})();

const logger = winston.createLogger({
  format: winston.format.combine(
    winston.format.timestamp(),
    sanitizeFormat,  // ✅ Sanitize before logging
    winston.format.json()
  ),
  transports: [...]
});
```

**request-logger.middleware.js:**
```javascript
import logger from '../config/logger.js';
import { sanitizeLogData } from '../utils/log-sanitizer.js';

export const requestLoggerMiddleware = (req, res, next) => {
  logger.info('Incoming request', {
    method: req.method,
    path: req.path,
    body: sanitizeLogData(req.body),     // ✅ Sanitized
    query: sanitizeLogData(req.query),   // ✅ Sanitized
    // ❌ JANGAN log headers (ada Authorization token!)
  });
  next();
};
```

---

## 🎯 Implementation Order

Untuk peserta bimtek, urutan implementasi yang disarankan:

1. **02-IDOR** - Paling mudah dipahami, konsep ownership clear
2. **03-Mass Assignment** - Lanjutan dari IDOR, field filtering
3. **07-Data Exposure** - Simple, tinggal filter response
4. **04-JWT Invalidation** - Session management
5. **05-File Upload** - Perlu pemahaman magic number
6. **08-Sensitive Logging** - Regex pattern matching
7. **06-SQL Injection** - Paling complex, perlu pemahaman SQL

---

## 📝 Notes

- Setiap folder `02-08` berisi **HANYA file yang diperbaiki**
- Tidak perlu copy seluruh codebase, cukup file yang relevan
- `EXPLANATION.md` wajib ada di setiap folder untuk dokumentasi
- Peserta bisa copy-paste file fix ini ke `01-insecure` untuk testing
