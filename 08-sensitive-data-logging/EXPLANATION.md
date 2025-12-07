# Fix: Sensitive Data in Logging

## 🔴 Vulnerable Code (Current State)

**File:** `01-insecure/src/config/logger.js` & `01-insecure/src/services/auth-service.js`

### Vulnerability: Logging Sensitive Data

Saat ini logger **TIDAK ada filtering/redaction** untuk sensitive data:

**File:** `01-insecure/src/config/logger.js`

```javascript
// ❌ VULNERABLE - Log semua data as-is
const logger = winston.createLogger({
  level: "debug", // ❌ Too verbose
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json() // ❌ Log semua field tanpa filtering
  ),
  // ...
});
```

**File:** `01-insecure/src/services/auth-service.js`

```javascript
// ❌ VULNERABLE - Log password saat register
logger.info('Register attempt', {
  username,
  email,
  password, // ❌ Password dalam plaintext di-log!
  fullName
});

// ❌ VULNERABLE - Log password saat login
logger.info('Login attempt', {
  username,
  password, // ❌ Password di-log!
  ipAddress,
  userAgent
});
```

---

## ⚠️ Exploit Scenario

### Scenario 1: Attacker Dapat Akses ke Log Files

```bash
# 1. Attacker berhasil akses server (via RCE, SSRF, atau misconfigured access)
# 2. Read log file
cat /var/log/app/app.log

# Output:
{
  "level": "info",
  "message": "Register attempt",
  "timestamp": "2024-01-15 10:30:45",
  "username": "admin",
  "email": "admin@gov.go.id",
  "password": "SuperSecret123!", // ❌ Password ter-expose!
  "fullName": "Administrator"
}

{
  "level": "info",
  "message": "Login attempt",
  "timestamp": "2024-01-15 10:31:12",
  "username": "user1",
  "password": "password123", // ❌ Password ter-expose!
  "ipAddress": "192.168.1.100"
}

# 3. Attacker punya credential semua user!
# 4. Attacker bisa login sebagai admin atau user manapun
```

### Scenario 2: Log Aggregation Service Breach

Banyak organisasi menggunakan log aggregation services (ELK Stack, Splunk, Datadog, dll).

Jika sensitive data di-log:
- **Internal breach**: Engineer dengan akses ke logging system bisa lihat password
- **Third-party breach**: Jika logging service kena hack, semua credential ter-expose
- **Compliance violation**: GDPR, PDP, ISO 27001 melarang logging PII tanpa encryption

### Scenario 3: Developer Accidentally Share Logs

```bash
# Developer debugging issue, copy log untuk share ke team
# Lupa bahwa log contains sensitive data
# Share via Slack, Email, atau GitHub issue
# Sensitive data ter-expose ke audience yang lebih luas
```

---

## 🎯 Impact

| Impact | Severity | Description |
|--------|----------|-------------|
| **Credential Theft** | 🔴 CRITICAL | Password plaintext tersimpan di log, bisa di-steal |
| **PII Exposure** | 🔴 CRITICAL | NIK, NIP, salary, bank account ter-log |
| **Compliance Violation** | 🔴 HIGH | Melanggar GDPR, PDP, ISO 27001 |
| **Session Hijacking** | 🔴 HIGH | Token/session ID di-log, bisa dipakai attacker |
| **Account Takeover** | 🔴 CRITICAL | Attacker bisa login dengan stolen credentials |

**OWASP Classification:**
- **A09:2021 - Security Logging and Monitoring Failures**
- **CWE-532**: Insertion of Sensitive Information into Log File

---

## 🎯 Fix Strategy: Sensitive Data Redaction

### **Approach: Whitelist-Based Redaction**

Gunakan **whitelist** untuk define field mana yang HARUS di-redact/mask.

**Keuntungan:**
- ✅ Centralized security - redaction logic di satu tempat (logger)
- ✅ Automatic - developer tidak perlu ingat untuk manual filtering
- ✅ Konsisten - semua log di-redact dengan cara yang sama
- ✅ Maintainable - mudah update whitelist kalau ada field baru
- ✅ Defense in depth - even if developer accidentally logs sensitive data, will be redacted

**Implementation:**

---

## 📋 Implementation

### **Step 1: Create Sensitive Fields Whitelist**

**File:** `08-sensitive-data-logging/config/logger.js`

```javascript
// ✅ WHITELIST: Field-field yang HARUS di-redact/mask
const SENSITIVE_FIELDS = [
  // Authentication & Security
  'password',
  'oldPassword',
  'newPassword',
  'confirmPassword',
  'token',
  'accessToken',
  'refreshToken',
  'apiKey',
  'secret',
  'privateKey',

  // Personal Identifiable Information (PII)
  'nik',              // Nomor Induk Kependudukan
  'nip',              // Nomor Induk Pegawai
  'npwp',             // Nomor Pokok Wajib Pajak
  'salary',           // Gaji
  'bankAccount',      // Nomor rekening
  'creditCard',       // Nomor kartu kredit
  'phone',            // Nomor telepon (optional)

  // Session & Cookies
  'sessionId',
  'cookie',
  'authorization',

  // Other sensitive data
  'ssn',              // Social Security Number
  'passport',         // Nomor paspor
  'driverLicense',    // SIM
];
```

### **Step 2: Create Redaction Function**

**File:** `08-sensitive-data-logging/config/logger.js`

```javascript
/**
 * Redact sensitive data dari object
 * Recursive function untuk handle nested objects
 *
 * @param {any} data - Data yang mau di-redact
 * @returns {any} Data yang sudah di-redact
 */
const redactSensitiveData = (data) => {
  // Handle null/undefined
  if (data === null || data === undefined) {
    return data;
  }

  // Handle primitive types
  if (typeof data !== 'object') {
    return data;
  }

  // Handle arrays
  if (Array.isArray(data)) {
    return data.map(item => redactSensitiveData(item));
  }

  // Handle objects
  const redacted = {};

  for (const [key, value] of Object.entries(data)) {
    // Check if key is in sensitive fields (case-insensitive)
    const isSensitive = SENSITIVE_FIELDS.some(
      field => field.toLowerCase() === key.toLowerCase()
    );

    if (isSensitive) {
      // Redact based on value type
      if (typeof value === 'string') {
        // Show first 2 chars + ***
        redacted[key] = value.length > 2
          ? `${value.substring(0, 2)}***[REDACTED]`
          : '***[REDACTED]';
      } else if (typeof value === 'number') {
        redacted[key] = '***[REDACTED]';
      } else {
        redacted[key] = '***[REDACTED]';
      }
    } else {
      // Recursively redact nested objects
      redacted[key] = redactSensitiveData(value);
    }
  }

  return redacted;
};
```

**Redaction Examples:**

| Original Value | Redacted Value | Explanation |
|---------------|----------------|-------------|
| `password: "SuperSecret123!"` | `password: "Su***[REDACTED]"` | Show first 2 chars |
| `token: "eyJhbGc..."` | `token: "ey***[REDACTED]"` | Show first 2 chars |
| `nik: "3273010101900001"` | `nik: "32***[REDACTED]"` | Show first 2 chars |
| `salary: 15000000` | `salary: "***[REDACTED]"` | Full redaction for numbers |

### **Step 3: Integrate Redaction to Logger**

**File:** `08-sensitive-data-logging/config/logger.js`

```javascript
/**
 * Custom format untuk redact sensitive data
 */
const redactFormat = winston.format((info) => {
  // Redact semua metadata
  const redactedInfo = redactSensitiveData(info);
  return redactedInfo;
});

// ✅ SECURE: Logger dengan redaction
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info", // ✅ Default info, bukan debug
  format: winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    winston.format.errors({ stack: true }),
    redactFormat(), // ✅ Redact sensitive data
    winston.format.json()
  ),

  transports: [
    new winston.transports.File({
      filename: path.join(__dirname, "../../logs/error.log"),
      level: "error",
    }),
    new winston.transports.File({
      filename: path.join(__dirname, "../../logs/app.log"),
    }),
  ],
});
```

### **Step 4: Update Service - Best Practice**

**File:** `08-sensitive-data-logging/services/auth-service.js`

Even though logger akan auto-redact, **best practice** adalah JANGAN log sensitive data sama sekali:

```javascript
// ✅ BEST PRACTICE: Jangan include sensitive fields di log
logger.info('Register attempt', {
  username,
  email,
  fullName
  // ✅ password TIDAK di-log sama sekali
});

// ✅ BEST PRACTICE: Jangan log password
logger.info('Login attempt', {
  username,
  ipAddress,
  userAgent
  // ✅ password TIDAK di-log sama sekali
});

// ✅ Log success tanpa token
logger.info('Login successful', {
  userId: user.id,
  username: user.username,
  sessionId: session.id,
  ipAddress
  // ✅ token TIDAK di-log
});
```

**Defense in Depth:**
- Layer 1: Developer tidak log sensitive data (manual)
- Layer 2: Logger auto-redact kalau accidentally logged (automatic)

---

## 🧪 Testing

### **Test 1: Verify Redaction Works**

```javascript
import logger, { redactSensitiveData } from './config/logger.js';

// Test redaction function
const testData = {
  username: 'user1',
  email: 'user1@example.com',
  password: 'SuperSecret123!',
  nik: '3273010101900001',
  salary: 15000000,
  token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  nested: {
    apiKey: 'sk_live_123456789',
    publicData: 'this is safe'
  }
};

const redacted = redactSensitiveData(testData);
console.log(redacted);

// Expected output:
// {
//   username: 'user1',                              ✅ Safe field - tidak di-redact
//   email: 'user1@example.com',                     ✅ Safe field - tidak di-redact
//   password: 'Su***[REDACTED]',                    ✅ Redacted
//   nik: '32***[REDACTED]',                         ✅ Redacted
//   salary: '***[REDACTED]',                        ✅ Redacted
//   token: 'ey***[REDACTED]',                       ✅ Redacted
//   nested: {
//     apiKey: 'sk***[REDACTED]',                    ✅ Redacted (nested)
//     publicData: 'this is safe'                    ✅ Safe field - tidak di-redact
//   }
// }
```

### **Test 2: Log During Register**

```javascript
// Code:
logger.info('Register attempt', {
  username: 'testuser',
  email: 'test@example.com',
  password: 'MyPassword123', // ❌ Accidentally logged
  fullName: 'Test User'
});

// Log output (auto-redacted):
{
  "level": "info",
  "message": "Register attempt",
  "timestamp": "2024-01-15 10:30:45",
  "username": "testuser",
  "email": "test@example.com",
  "password": "My***[REDACTED]",  // ✅ Automatically redacted!
  "fullName": "Test User"
}
```

### **Test 3: Check Log Files**

```bash
# Start app
npm start

# Register user
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "email": "test@example.com",
    "password": "TestPassword123",
    "fullName": "Test User"
  }'

# Check log file
cat logs/app.log

# Expected: Password harus ter-redact, bukan plaintext
```

---

## 📊 Before vs After Comparison

### **BEFORE (Vulnerable):**

```json
{
  "level": "info",
  "message": "Login attempt",
  "username": "admin",
  "password": "SuperSecret123!",       // ❌ EXPOSED!
  "ipAddress": "192.168.1.100"
}
```

### **AFTER (Secure):**

```json
{
  "level": "info",
  "message": "Login attempt",
  "username": "admin",
  "password": "Su***[REDACTED]",       // ✅ REDACTED
  "ipAddress": "192.168.1.100"
}
```

---

## 🎓 Additional Best Practices

### 1. **Log Level Management**

```javascript
// ✅ Production: info atau higher
// ❌ Production: debug (too verbose)
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info", // ✅ Default info
});
```

### 2. **Separate PII Logs** (Advanced)

Untuk compliance (GDPR, PDP), bisa pisahkan PII ke separate log dengan encryption:

```javascript
// Regular logs (app.log)
logger.info('User action', { userId: 123, action: 'update_profile' });

// PII logs (pii.log) - encrypted
piiLogger.info('PII data', encrypt({
  userId: 123,
  nik: '3273010101900001',
  salary: 15000000
}));
```

### 3. **Add Whitelist Helper**

```javascript
/**
 * Check if field is sensitive
 * @param {string} fieldName
 * @returns {boolean}
 */
export const isSensitiveField = (fieldName) => {
  return SENSITIVE_FIELDS.some(
    field => field.toLowerCase() === fieldName.toLowerCase()
  );
};

// Usage di code:
if (!isSensitiveField('password')) {
  logger.info('Field value', { password }); // Won't execute
}
```

### 4. **Update Whitelist for New Sensitive Fields**

Setiap kali ada field baru yang sensitive, tambahkan ke `SENSITIVE_FIELDS`:

```javascript
const SENSITIVE_FIELDS = [
  // ... existing fields
  'taxId',          // ← New field
  'medicalRecord',  // ← New field
];
```

---

## ✅ Summary

1. **Vulnerability:**
   - Logger log semua data tanpa filtering
   - Password, token, PII di-log dalam plaintext
   - Attacker dengan akses ke log bisa steal credentials

2. **Fix:**
   - ✅ Whitelist-based redaction di logger
   - ✅ Automatic redaction untuk SEMUA log output
   - ✅ Best practice: jangan log sensitive data sama sekali
   - ✅ Defense in depth: manual filtering + auto redaction

3. **Files Modified:**
   - `config/logger.js` - Add redaction logic
   - `services/auth-service.js` - Remove sensitive data from logs

4. **Benefits:**
   - 🔒 Credentials tidak ter-expose di logs
   - ✅ Compliance dengan GDPR, PDP, ISO 27001
   - ✅ Centralized security logic
   - ✅ Easy to maintain dan update whitelist
   - ✅ Defense in depth approach

---

## 📖 References

- **OWASP Logging Cheat Sheet:** https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
- **CWE-532:** Insertion of Sensitive Information into Log File
- **OWASP Top 10 2021:** A09:2021 - Security Logging and Monitoring Failures
- **GDPR Article 32:** Security of processing (no logging PII without encryption)
- **Winston Redaction:** Custom format untuk filtering sensitive data
