# Fix: Insecure File Upload

## 🔴 Vulnerable Code (Current State)

**File:** `01-insecure/src/middlewares/upload-middleware.js`

### Vulnerability: No File Type Validation

Saat ini upload middleware **TIDAK ada validasi file type**:

```javascript
// ❌ VULNERABLE - Tidak ada file filter
const fileFilter = (req, file, cb) => {
  // Accept semua file tanpa validasi
  cb(null, true);
};

// ❌ VULNERABLE - Tidak ada size limit
export const uploadAvatar = multer({
  storage: storage,
  fileFilter: fileFilter,
  // limits: { fileSize: ... } // ❌ TIDAK ada!
}).single('avatar');
```

**Masalah:**
1. ❌ Accept semua jenis file (exe, php, jsp, aspx, dll)
2. ❌ Tidak ada size limit → DoS attack
3. ❌ Filename dari user (path traversal vulnerability)
4. ❌ Tidak ada validation file content/signature

---

## ⚠️ Exploit Scenario

### Scenario 1: Upload PHP Web Shell

```bash
# 1. Attacker buat file shell.php dengan webshell
cat > shell.php << 'EOF'
<?php
  system($_GET['cmd']);
?>
EOF

# 2. Upload shell.php sebagai "avatar"
curl -X POST http://localhost:3000/profile/avatar \
  -H "Authorization: Bearer TOKEN" \
  -F "avatar=@shell.php"

# Response: 200 OK
{
  "success": true,
  "data": {
    "avatar": "/uploads/1234567890-shell.php"  // ❌ PHP file uploaded!
  }
}

# 3. Akses webshell untuk execute commands
curl "http://localhost:3000/uploads/1234567890-shell.php?cmd=cat%20/etc/passwd"

# Result: Remote Code Execution (RCE)!
```

### Scenario 2: Bypass dengan Rename Extension

Attacker coba bypass simple validation dengan rename file:

```bash
# 1. Buat webshell
cat > shell.php << 'EOF'
<?php system($_GET['cmd']); ?>
EOF

# 2. Rename ke .jpg (tapi content tetap PHP)
cp shell.php shell.jpg

# 3. Upload dengan fake extension
curl -X POST http://localhost:3000/profile/avatar \
  -H "Authorization: Bearer TOKEN" \
  -F "avatar=@shell.jpg"

# 4. Jika server execute .jpg sebagai PHP (misconfiguration), RCE!
# Atau jika server punya directory traversal, attacker bisa akses file
```

### Scenario 3: Bypass MIME Type Validation (If Implemented)

```bash
# 1. Buat malicious file
cat > exploit.php << 'EOF'
<?php system($_GET['cmd']); ?>
EOF

# 2. Upload dengan fake MIME type menggunakan curl
curl -X POST http://localhost:3000/profile/avatar \
  -H "Authorization: Bearer TOKEN" \
  -F "avatar=@exploit.php;type=image/jpeg"  # ← Fake MIME type!

# MIME type di HTTP header: image/jpeg
# Actual file content: PHP code

# 3. Jika hanya check MIME type (bukan file signature), file akan diterima!
```

### Scenario 4: DoS via Large File Upload

```bash
# Upload file 1GB untuk exhaust disk space
dd if=/dev/zero of=large.jpg bs=1M count=1024  # 1GB file

curl -X POST http://localhost:3000/profile/avatar \
  -H "Authorization: Bearer TOKEN" \
  -F "avatar=@large.jpg"

# Server kehabisan disk space → Denial of Service!
```

---

## 🎯 Impact

| Impact | Severity | Description |
|--------|----------|-------------|
| **Remote Code Execution** | 🔴 CRITICAL | Upload webshell → RCE |
| **Server Takeover** | 🔴 CRITICAL | RCE dapat digunakan untuk full server control |
| **Data Breach** | 🔴 CRITICAL | Akses ke database, files, credentials |
| **Denial of Service** | 🔴 HIGH | Upload large files → disk space exhaustion |
| **Defacement** | 🟡 MEDIUM | Upload malicious HTML/JS files |
| **Malware Distribution** | 🟡 MEDIUM | Server dipakai untuk host malware |

**OWASP Classification:**
- **A01:2021 - Broken Access Control** (Unrestricted File Upload)
- **A03:2021 - Injection** (RCE via uploaded files)
- **CWE-434**: Unrestricted Upload of File with Dangerous Type

---

## 🎯 Fix Strategy: 2 Approaches

### **Approach 1: MIME Type Validation (NOT RECOMMENDED)**

Hanya validate MIME type dari HTTP header.

**⚠️ WEAKNESS:**
- MIME type bisa di-fake dengan mudah
- Attacker tinggal set `Content-Type: image/jpeg` saat upload
- Tidak validate actual file content
- **TIDAK AMAN untuk production!**

**Use Case:**
- Pembelajaran/training (untuk show vulnerability)
- Temporary/quick fix (NOT recommended)

---

### **Approach 2: File Signature Validation (RECOMMENDED)**

Validate file menggunakan **magic numbers/file signature**.

**✅ SECURITY:**
- File signature = bytes pertama di file yang identify file type
- Tidak bisa di-fake dengan rename extension atau fake MIME type
- Validate actual file content, bukan metadata
- **SECURE untuk production!**

**Library:** `file-type` (https://www.npmjs.com/package/file-type)
- Detect file type dari file signature
- Support 100+ file types
- Regularly updated dengan signature baru

---

## 📋 Implementation

### **Approach 1: MIME Type Validation (NOT RECOMMENDED)**

**File:** `05-file-upload-fix/middlewares/upload-middleware-mimetype.js`

```javascript
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];

const fileFilter = (req, file, cb) => {
  // ⚠️ Check MIME type - bisa di-fake!
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    return cb(new Error('File MIME type not allowed'), false);
  }
  cb(null, true);
};

export const uploadAvatar = multer({
  storage: storage,
  fileFilter: fileFilter,  // ⚠️ Hanya check MIME type
  limits: {
    fileSize: 5 * 1024 * 1024  // 5MB
  }
}).single('avatar');
```

**Testing Bypass:**

```bash
# Attacker bisa bypass dengan fake MIME type
curl -X POST http://localhost:3000/profile/avatar \
  -H "Authorization: Bearer TOKEN" \
  -F "avatar=@shell.php;type=image/jpeg"  # ← Fake MIME!

# File shell.php akan diterima! ❌
```

---

### **Approach 2: File Signature Validation (RECOMMENDED)**

**File:** `05-file-upload-fix/middlewares/upload-middleware-signature.js`

#### **Step 1: Install file-type library**

```bash
npm install file-type
```

#### **Step 2: Import file-type**

```javascript
import { fileTypeFromFile } from 'file-type';
```

#### **Step 3: Create validation middleware**

```javascript
/**
 * ✅ Validate file signature using 'file-type' library
 * Reads magic numbers dari file untuk detect actual file type
 */
export const validateFileSignature = async (req, res, next) => {
  try {
    if (!req.file) {
      return next();
    }

    const filePath = req.file.path;

    // ✅ Detect file type dari file signature (magic numbers)
    const fileType = await fileTypeFromFile(filePath);

    // Check 1: File type harus terdeteksi
    if (!fileType) {
      await fs.unlink(filePath);  // Delete file
      return res.status(400).json({
        success: false,
        message: 'File type not recognized'
      });
    }

    // Check 2: MIME type harus dalam whitelist
    const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!ALLOWED_MIME_TYPES.includes(fileType.mime)) {
      await fs.unlink(filePath);  // Delete file
      return res.status(400).json({
        success: false,
        message: 'File type not allowed',
        details: `Detected: ${fileType.mime}`
      });
    }

    // Check 3: Extension harus match dengan file signature
    const uploadedExt = path.extname(req.file.originalname).toLowerCase();
    const detectedExt = `.${fileType.ext}`;

    if (uploadedExt !== detectedExt &&
        !(uploadedExt === '.jpg' && detectedExt === '.jpeg')) {
      await fs.unlink(filePath);  // Delete file
      return res.status(400).json({
        success: false,
        message: 'File extension mismatch',
        details: `File: ${uploadedExt}, Actual: ${detectedExt}`
      });
    }

    // ✅ All checks passed
    next();

  } catch (error) {
    if (req.file && req.file.path) {
      await fs.unlink(req.file.path);
    }
    return res.status(500).json({
      success: false,
      message: 'File validation error'
    });
  }
};
```

#### **Step 4: Use in router**

```javascript
import { uploadAvatar, validateFileSignature } from '../middlewares/upload-middleware-signature.js';

router.post(
  "/profile/avatar",
  uploadAvatar,              // Basic checks (MIME, extension, size)
  validateFileSignature,     // File signature validation (SECURE)
  profileController.uploadAvatar
);
```

---

## 🧪 Testing

### **Test 1: Upload Valid Image (Both Approaches)**

```bash
# Create test image
curl -o test.jpg https://via.placeholder.com/150

# Upload
curl -X POST http://localhost:3000/profile/avatar \
  -H "Authorization: Bearer TOKEN" \
  -F "avatar=@test.jpg"

# Expected: 200 OK (both approaches)
```

### **Test 2: Upload PHP with Fake MIME (MIME Type Approach)**

```bash
# Create PHP file
echo '<?php system($_GET["cmd"]); ?>' > shell.php

# Upload dengan fake MIME type
curl -X POST http://localhost:3000/profile/avatar \
  -H "Authorization: Bearer TOKEN" \
  -F "avatar=@shell.php;type=image/jpeg"

# MIME Type Approach: ✅ ACCEPTED (VULNERABLE!)
# File Signature Approach: ❌ REJECTED (SECURE!)
```

### **Test 3: Upload Renamed PHP File (Both Approaches)**

```bash
# Create PHP file
echo '<?php system($_GET["cmd"]); ?>' > shell.php

# Rename to .jpg
mv shell.php shell.jpg

# Upload
curl -X POST http://localhost:3000/profile/avatar \
  -H "Authorization: Bearer TOKEN" \
  -F "avatar=@shell.jpg"

# MIME Type Approach: ⚠️ Depends (might accept if extension check only)
# File Signature Approach: ❌ REJECTED (file content is not image!)
```

### **Test 4: Upload Large File (Both Approaches)**

```bash
# Create 10MB file
dd if=/dev/zero of=large.jpg bs=1M count=10

# Upload
curl -X POST http://localhost:3000/profile/avatar \
  -H "Authorization: Bearer TOKEN" \
  -F "avatar=@large.jpg"

# Both approaches: ❌ REJECTED (exceeds 5MB limit)
```

---

## 📊 Comparison: MIME Type vs File Signature

| Aspect | MIME Type Validation | File Signature Validation |
|--------|---------------------|---------------------------|
| **Security** | ⚠️ WEAK (dapat di-bypass) | ✅ STRONG (tidak dapat di-bypass) |
| **Validation Method** | Check HTTP header | Check file magic numbers |
| **Can be faked?** | ✅ YES (trivial) | ❌ NO |
| **Implementation** | 🟢 Simple | 🟢 Simple (with library) |
| **Performance** | 🟢 Fast | 🟢 Fast (read first bytes only) |
| **External Dependency** | ❌ No | ✅ Yes (`file-type` library) |
| **Production Ready** | ❌ NO | ✅ YES |
| **OWASP Recommended** | ❌ NO | ✅ YES |

### **Security Comparison:**

#### **MIME Type Validation:**

```bash
# Attacker upload PHP file
curl -F "avatar=@shell.php;type=image/jpeg" ...
# Result: ✅ ACCEPTED (VULNERABLE!)
```

#### **File Signature Validation:**

```bash
# Same attack
curl -F "avatar=@shell.php;type=image/jpeg" ...
# file-type library reads file content:
# Detected: application/x-php (based on file signature)
# Result: ❌ REJECTED (SECURE!)
```

---

## 📚 File Signatures Examples

Understanding file signatures (magic numbers):

| File Type | Extension | Magic Bytes (Hex) | Example |
|-----------|-----------|-------------------|---------|
| JPEG | .jpg, .jpeg | `FF D8 FF E0` | `ÿØÿà` |
| PNG | .png | `89 50 4E 47 0D 0A 1A 0A` | `‰PNG␍␊␚␊` |
| GIF | .gif | `47 49 46 38` | `GIF8` |
| WebP | .webp | `52 49 46 46 ... 57 45 42 50` | `RIFF...WEBP` |
| PHP | .php | `3C 3F 70 68 70` | `<?php` |
| EXE | .exe | `4D 5A` | `MZ` |

**Cara kerja file signature validation:**

```javascript
// Read first bytes dari file
const buffer = await fs.readFile('upload.jpg', { start: 0, end: 12 });

// Check signature
if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
  // File adalah JPEG (berdasarkan signature, bukan extension!)
}
```

Library `file-type` melakukan ini secara otomatis untuk 100+ file types.

---

## 🎓 Additional Security Best Practices

### 1. **Secure Filename Generation**

```javascript
import crypto from 'crypto';

const generateSecureFilename = (ext) => {
  const randomName = crypto.randomBytes(16).toString('hex');
  const timestamp = Date.now();
  return `${timestamp}-${randomName}${ext}`;
};

// Result: 1234567890-a3f2c8d9e4b1f6a2c8d9e4b1f6a2c8d9.jpg
// Prevents: Path traversal, file overwrite, guessing filenames
```

### 2. **File Size Limits**

```javascript
export const uploadAvatar = multer({
  limits: {
    fileSize: 5 * 1024 * 1024,  // 5MB max
    files: 1                      // Only 1 file per request
  }
});
```

### 3. **Store Uploads Outside Web Root**

```javascript
// ❌ BAD: Inside public web directory
destination: './public/uploads'  // Accessible via /uploads/file.php

// ✅ GOOD: Outside web root
destination: '../uploads'  // Not directly accessible
// Serve via controlled endpoint dengan auth check
```

### 4. **Content Security Policy (CSP)**

```javascript
// Prevent uploaded HTML/JS dari execute
app.use('/uploads', (req, res, next) => {
  res.setHeader('Content-Security-Policy', "default-src 'none'");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
```

### 5. **Separate Upload Domain**

```javascript
// ✅ BEST PRACTICE: Serve uploads dari separate subdomain
// Main app: https://app.example.com
// Uploads: https://uploads.example.com

// Prevent: XSS, CSRF, session hijacking via malicious uploads
```

### 6. **Virus Scanning** (Optional, for high-security apps)

```javascript
import clamav from 'clamscan';

const scanner = new clamav();

export const scanUploadedFile = async (req, res, next) => {
  if (!req.file) return next();

  const { is_infected } = await scanner.is_infected(req.file.path);

  if (is_infected) {
    await fs.unlink(req.file.path);
    return res.status(400).json({
      success: false,
      message: 'Malware detected in uploaded file'
    });
  }

  next();
};
```

---

## ✅ Summary

1. **Vulnerability:**
   - ❌ Tidak ada file type validation
   - ❌ Accept semua jenis file (exe, php, dll)
   - ❌ Tidak ada size limit
   - ❌ Filename dari user (path traversal)

2. **Fix - Approach 1 (MIME Type):**
   - ⚠️ Validate MIME type dari HTTP header
   - ⚠️ Dapat di-bypass dengan fake MIME type
   - ⚠️ **NOT RECOMMENDED** untuk production

3. **Fix - Approach 2 (File Signature):**
   - ✅ Validate file signature/magic numbers
   - ✅ Tidak dapat di-bypass
   - ✅ **RECOMMENDED** untuk production
   - ✅ Menggunakan library `file-type`

4. **Implementation:**
   - Install: `npm install file-type`
   - Middleware: `validateFileSignature`
   - Router: `uploadAvatar → validateFileSignature → controller`

5. **Security Layers:**
   - Layer 1: MIME type check (basic, bisa di-fake)
   - Layer 2: Extension check (basic, bisa di-bypass)
   - Layer 3: **File signature check (SECURE)** ← MOST IMPORTANT
   - Layer 4: Size limit (prevent DoS)
   - Layer 5: Secure filename generation (prevent path traversal)

**Recommendation:** Always use **File Signature Validation** untuk production apps!

---

## 📖 References

- **OWASP File Upload Cheat Sheet:** https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- **CWE-434:** Unrestricted Upload of File with Dangerous Type
- **OWASP Top 10 2021:** A01:2021 - Broken Access Control
- **file-type library:** https://www.npmjs.com/package/file-type
- **File Signatures Database:** https://www.garykessler.net/library/file_sigs.html
