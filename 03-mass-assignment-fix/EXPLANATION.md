# Fix: Mass Assignment

## 🔴 Vulnerable Code (Current State)

**File:** `01-insecure/src/validators/profile-validator.js`

### Vulnerability: Mass Assignment via Overly Permissive Validation Schema

Validation schema **allow semua field** termasuk field sensitif yang tidak seharusnya bisa di-update oleh user biasa.

```javascript
// ❌ VULNERABLE - Schema accept SEMUA field
export const updateProfileSchema = Joi.object({
  // ✅ Field yang SEHARUSNYA boleh di-update
  fullName: Joi.string().min(3).max(100).optional(),
  phone: Joi.string().pattern(/^(\+62|62|0)[0-9]{8,13}$/).optional(),
  bio: Joi.string().max(500).optional(),
  department: Joi.string().max(100).optional(),
  position: Joi.string().max(100).optional(),

  // ❌❌❌ VULNERABILITY: Field SENSITIF yang TIDAK SEHARUSNYA bisa di-update!
  role: Joi.string().valid('ADMIN', 'USER', 'GUEST').optional(),  // ❌ Privilege escalation!
  salary: Joi.number().optional(),                                 // ❌ Financial data!
  isActive: Joi.boolean().optional(),                             // ❌ Account status!
  isVerified: Joi.boolean().optional(),                           // ❌ Verification status!
  nip: Joi.string().max(18).optional(),                           // ❌ PII!
  nik: Joi.string().max(16).optional(),                           // ❌ PII!
  bankAccount: Joi.string().max(50).optional()                    // ❌ Financial data!
});
```

**Masalah:**
1. ❌ Schema include field `role` → User bisa promote diri jadi ADMIN
2. ❌ Schema include field `salary` → User bisa set gaji sendiri
3. ❌ Schema include field `isActive` → User bisa enable/disable account
4. ❌ Schema include field `isVerified` → User bisa mark account as verified
5. ❌ Field sensitif lainnya (nip, nik, bankAccount) bisa di-update

**Service Layer:**
```javascript
// ❌ VULNERABLE - Langsung pass validated data ke Prisma
const updateProfile = async (userId, profileData) => {
  const validatedData = validate(updateProfileSchema, profileData);

  // ❌ Semua field di validatedData (termasuk role, salary, dll) di-update!
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: validatedData  // ❌ Mass assignment!
  });

  return updatedUser;
};
```

---

## ⚠️ Exploit Scenarios

### **Scenario 1: Privilege Escalation (User → Admin)**

```bash
# 1. Login sebagai user biasa (userId=2, role=USER)
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"user1","password":"password123"}'

# Response:
{
  "success": true,
  "data": {
    "token": "eyJhbGc...",
    "user": {
      "id": 2,
      "username": "user1",
      "role": "USER"  // ← Currently USER
    }
  }
}

# 2. ❌ EXPLOIT: Update profile dengan role=ADMIN
curl -X PUT http://localhost:3000/profile/2 \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "User One",
    "role": "ADMIN"
  }'

# Expected: 403 Forbidden (tidak boleh update role)
# Actual (VULNERABLE): 200 OK - ROLE BERHASIL DI-UPDATE! ❌

# Response:
{
  "success": true,
  "data": {
    "id": 2,
    "username": "user1",
    "role": "ADMIN",  // ❌ User sekarang ADMIN!
    "fullName": "User One"
  }
}

# 3. User sekarang punya admin privileges!
# Bisa:
# - Delete user lain
# - Update role user lain
# - Akses semua data sensitif
# - Full system takeover!
```

### **Scenario 2: Financial Fraud (Set Salary)**

```bash
# User biasa set salary sendiri
curl -X PUT http://localhost:3000/profile/2 \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "User One",
    "salary": 999999999,
    "bankAccount": "1234567890"
  }'

# Vulnerable Version: 200 OK ❌
# Response:
{
  "success": true,
  "data": {
    "id": 2,
    "username": "user1",
    "salary": 999999999,        // ❌ Salary di-set!
    "bankAccount": "1234567890" // ❌ Bank account di-set!
  }
}

# Impact:
# - User bisa manipulasi financial data
# - Accounting/payroll data jadi tidak akurat
# - Fraud/embezzlement potential
```

### **Scenario 3: Account Status Manipulation**

```bash
# User disable/enable account sendiri atau orang lain
curl -X PUT http://localhost:3000/profile/3 \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "isActive": false,
    "isVerified": false
  }'

# Jika ada IDOR (dari vulnerability #1), user bisa:
# - Disable account user lain
# - Unverify account user lain
# - Cause DoS untuk user lain
```

### **Scenario 4: PII Manipulation**

```bash
# User update NIP/NIK yang seharusnya hanya bisa di-set admin
curl -X PUT http://localhost:3000/profile/2 \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "nip": "199001012015031001",
    "nik": "3273010101900001"
  }'

# Vulnerable Version: 200 OK ❌
# Impact:
# - Data integrity issues
# - Compliance violations (PII should be admin-only)
# - Identity fraud potential
```

### **Scenario 5: Combined Attack (All Fields)**

```bash
# Attacker kirim semua field sekaligus
curl -X PUT http://localhost:3000/profile/2 \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Hacker",
    "role": "ADMIN",
    "salary": 999999999,
    "bankAccount": "9999999999",
    "isActive": true,
    "isVerified": true,
    "nip": "999999999999999999",
    "nik": "9999999999999999"
  }'

# Vulnerable Version: SEMUA field di-update! ❌
# User sekarang:
# - Admin (privilege escalation)
# - Salary 999M (financial fraud)
# - Fake PII (identity fraud)
# - Full system compromise!
```

---

## 🎯 Impact

| Impact | Severity | Description |
|--------|----------|-------------|
| **Privilege Escalation** | 🔴 CRITICAL | User biasa → ADMIN (full system access) |
| **Financial Fraud** | 🔴 CRITICAL | Manipulasi salary, bank account |
| **Account Takeover** | 🔴 CRITICAL | Manipulasi account status (isActive, isVerified) |
| **Data Integrity** | 🔴 HIGH | Manipulasi PII (NIP, NIK) |
| **Compliance Violation** | 🔴 HIGH | Unauthorized PII modification |
| **Audit Trail Corruption** | 🟡 MEDIUM | False data in database |

**OWASP Classification:**
- **A03:2021 - Injection** (Mass Assignment)
- **CWE-915**: Improperly Controlled Modification of Dynamically-Determined Object Attributes

**Real-world Examples:**
- GitHub (2012): Mass assignment vulnerability → private repo access
- Ruby on Rails apps: Common mass assignment vulnerabilities
- Many APIs with overly permissive input validation

---

## 🎯 Fix Strategy: Strict Validation Schema

### **Solution: Whitelist Only Safe Fields**

1. **Remove sensitive fields dari validation schema**
2. **Create separate schema untuk admin** (jika diperlukan)
3. **Use different schema based on user role**

**Principle:** Defense in Depth
- Layer 1: Strict validation schema (whitelist safe fields)
- Layer 2: `allowUnknown: false` (reject unknown fields)
- Layer 3: Role-based schema selection

---

## 📋 Implementation

### **BEFORE (Vulnerable)**

```javascript
// ❌ VULNERABLE - Schema accept semua field
export const updateProfileSchema = Joi.object({
  fullName: Joi.string().min(3).max(100).optional(),
  phone: Joi.string().pattern(/.../).optional(),
  bio: Joi.string().max(500).optional(),
  department: Joi.string().max(100).optional(),
  position: Joi.string().max(100).optional(),

  // ❌ Sensitive fields
  role: Joi.string().valid('ADMIN', 'USER', 'GUEST').optional(),
  salary: Joi.number().optional(),
  isActive: Joi.boolean().optional(),
  isVerified: Joi.boolean().optional(),
  nip: Joi.string().max(18).optional(),
  nik: Joi.string().max(16).optional(),
  bankAccount: Joi.string().max(50).optional()
});
```

---

### **AFTER (Secure)**

#### **Step 1: Create Restricted Schema for Regular Users**

**File:** `03-mass-assignment-fix/validators/profile-validator.js`

```javascript
// ✅ SECURE - Hanya allow field yang AMAN untuk user biasa
export const updateProfileSchema = Joi.object({
  // ✅ ALLOWED: Safe fields only
  fullName: Joi.string()
    .min(3)
    .max(100)
    .optional(),

  phone: Joi.string()
    .pattern(/^(\+62|62|0)[0-9]{8,13}$/)
    .optional(),

  bio: Joi.string()
    .max(500)
    .optional()
    .allow(''),

  department: Joi.string()
    .max(100)
    .optional()
    .allow(''),

  position: Joi.string()
    .max(100)
    .optional()
    .allow('')

  // ✅ FIXED: Sensitive fields DIHAPUS
  // User TIDAK BISA update:
  // - role (privilege escalation)
  // - salary (financial data)
  // - bankAccount (financial data)
  // - isActive (account status)
  // - isVerified (verification status)
  // - nip (PII)
  // - nik (PII)
});
```

**How it works:**

```javascript
// User coba kirim field sensitif
const requestBody = {
  fullName: "User One",
  role: "ADMIN",        // ← Attacker tries to escalate
  salary: 999999999     // ← Attacker tries to set salary
};

// Validation
const validatedData = validate(updateProfileSchema, requestBody);
// ❌ ERROR: "role" is not allowed
// ❌ ERROR: "salary" is not allowed

// Karena allowUnknown: false, field yang TIDAK ada di schema akan di-REJECT
```

#### **Step 2: Create Admin Schema (Optional)**

```javascript
// ✅ Admin schema: Allow more fields
export const adminUpdateUserSchema = Joi.object({
  // Basic fields (sama seperti user)
  fullName: Joi.string().min(3).max(100).optional(),
  phone: Joi.string().pattern(/.../).optional(),
  bio: Joi.string().max(500).optional(),
  department: Joi.string().max(100).optional(),
  position: Joi.string().max(100).optional(),

  // ✅ Admin-only fields
  nip: Joi.string().max(18).optional(),
  nik: Joi.string().max(16).optional(),
  salary: Joi.number().integer().min(0).optional(),
  bankAccount: Joi.string().max(50).optional(),
  isActive: Joi.boolean().optional(),
  isVerified: Joi.boolean().optional()

  // NOTE: role TIDAK di-include
  // Role update harus via dedicated endpoint dengan security checks
});
```

#### **Step 3: Use Different Schema Based on Role**

**File:** `03-mass-assignment-fix/services/profile-service.js`

```javascript
const updateProfile = async (userId, profileData, requestUserId, requestUserRole) => {
  // Validate userId
  const validatedParam = validate(userIdParamSchema, { userId });

  // Check ownership
  if (requestUserRole !== 'ADMIN' && requestUserId !== validatedParam.userId) {
    throw new ResponseError(403, 'Tidak ada akses');
  }

  // ✅ Use different schema based on role
  let validatedData;

  if (requestUserRole === 'ADMIN') {
    // ✅ Admin: Allow more fields
    validatedData = validate(adminUpdateUserSchema, profileData);
  } else {
    // ✅ Regular user: Restricted fields only
    validatedData = validate(updateProfileSchema, profileData);
  }

  // Update dengan validated data
  const updatedUser = await prisma.user.update({
    where: { id: validatedParam.userId },
    data: validatedData  // ✅ Safe: Hanya contains whitelisted fields
  });

  return updatedUser;
};
```

---

## 🧪 Testing

### **Test 1: Normal Update (Allowed Fields)**

```bash
# User update field yang di-allow
curl -X PUT http://localhost:3000/profile/2 \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Updated Name",
    "phone": "081234567890",
    "bio": "New bio"
  }'

# Vulnerable Version: 200 OK ✅
# Secure Version: 200 OK ✅

# Response: Field di-update successfully
```

### **Test 2: Mass Assignment Attack (Sensitive Fields)**

```bash
# User coba update role (privilege escalation)
curl -X PUT http://localhost:3000/profile/2 \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Hacker",
    "role": "ADMIN"
  }'

# Vulnerable Version: 200 OK - ROLE DI-UPDATE! ❌
# Secure Version: 400 Bad Request ✅

# Response (Secure):
{
  "success": false,
  "message": "Validation failed",
  "details": [
    {
      "path": "role",
      "message": "\"role\" is not allowed"
    }
  ]
}
```

### **Test 3: Financial Fraud Attempt**

```bash
# User coba set salary
curl -X PUT http://localhost:3000/profile/2 \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "User",
    "salary": 999999999,
    "bankAccount": "1234567890"
  }'

# Vulnerable Version: 200 OK - SALARY & BANK ACCOUNT DI-SET! ❌
# Secure Version: 400 Bad Request ✅

# Response (Secure):
{
  "success": false,
  "message": "Validation failed",
  "details": [
    {
      "path": "salary",
      "message": "\"salary\" is not allowed"
    },
    {
      "path": "bankAccount",
      "message": "\"bankAccount\" is not allowed"
    }
  ]
}
```

### **Test 4: Account Status Manipulation**

```bash
# User coba disable account
curl -X PUT http://localhost:3000/profile/2 \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "isActive": false,
    "isVerified": false
  }'

# Vulnerable Version: 200 OK - ACCOUNT DISABLED! ❌
# Secure Version: 400 Bad Request ✅

# Response (Secure):
{
  "success": false,
  "message": "Validation failed",
  "details": [
    {
      "path": "isActive",
      "message": "\"isActive\" is not allowed"
    },
    {
      "path": "isVerified",
      "message": "\"isVerified\" is not allowed"
    }
  ]
}
```

### **Test 5: Admin Update (More Fields Allowed)**

```bash
# Admin update user dengan field tambahan
curl -X PUT http://localhost:3000/profile/2 \
  -H "Authorization: Bearer ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "User Two",
    "nip": "199001012015031001",
    "salary": 15000000,
    "isVerified": true
  }'

# Secure Version: 200 OK ✅
# Response: Admin bisa update field tambahan (nip, salary, isVerified)

# Tapi tetap TIDAK bisa update role via endpoint ini
# Role update harus via dedicated endpoint PUT /api/users/:userId/role
```

---

## 📊 Comparison: Before vs After

| Attack | Vulnerable Schema | Secure Schema |
|--------|------------------|---------------|
| **Update role=ADMIN** | ✅ ALLOWED (exploited) | ❌ REJECTED (400 error) |
| **Update salary** | ✅ ALLOWED (fraud) | ❌ REJECTED (400 error) |
| **Update isActive** | ✅ ALLOWED (DoS) | ❌ REJECTED (400 error) |
| **Update isVerified** | ✅ ALLOWED (bypass) | ❌ REJECTED (400 error) |
| **Update nip/nik** | ✅ ALLOWED (PII fraud) | ❌ REJECTED (400 error) |
| **Update bankAccount** | ✅ ALLOWED (fraud) | ❌ REJECTED (400 error) |
| **Update safe fields** | ✅ ALLOWED | ✅ ALLOWED |
| **Admin update PII** | ✅ ALLOWED | ✅ ALLOWED (via admin schema) |

---

## 📋 Field Categories

### **✅ SAFE Fields (User Can Update):**
- `fullName` - Nama lengkap
- `phone` - Nomor telepon
- `bio` - Bio/deskripsi
- `department` - Department (non-sensitive)
- `position` - Position/jabatan (non-sensitive)

### **❌ SENSITIVE Fields (Admin Only):**
- `role` - User role (privilege escalation risk)
- `salary` - Gaji (financial data)
- `bankAccount` - Nomor rekening (financial data)
- `isActive` - Status aktif (account control)
- `isVerified` - Status verifikasi (account control)
- `nip` - Nomor Induk Pegawai (PII)
- `nik` - Nomor Induk Kependudukan (PII)

### **🔒 PROTECTED Fields (Never Updateable via API):**
- `id` - Primary key
- `username` - Username (should be immutable)
- `email` - Email (should have separate change email flow)
- `password` - Password (should have separate change password flow)
- `createdAt` - Timestamp
- `updatedAt` - Auto-managed by Prisma

---

## 🎓 Additional Security Best Practices

### **1. Explicit Whitelisting in Service Layer (Double Protection)**

```javascript
// Even if validation fails, add explicit whitelist in service
const ALLOWED_USER_FIELDS = ['fullName', 'phone', 'bio', 'department', 'position'];

const updateProfile = async (userId, profileData, requestUserRole) => {
  const validatedData = validate(updateProfileSchema, profileData);

  // ✅ Extra protection: Only extract whitelisted fields
  const safeData = {};
  for (const field of ALLOWED_USER_FIELDS) {
    if (validatedData[field] !== undefined) {
      safeData[field] = validatedData[field];
    }
  }

  // Update dengan safeData (double-checked)
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: safeData
  });

  return updatedUser;
};
```

### **2. Use TypeScript for Type Safety** (Optional)

```typescript
// Type definition untuk updateable fields
interface UserUpdateableFields {
  fullName?: string;
  phone?: string;
  bio?: string;
  department?: string;
  position?: string;
  // role, salary, etc TIDAK included
}

const updateProfile = async (
  userId: number,
  profileData: UserUpdateableFields
): Promise<User> => {
  // TypeScript ensures only allowed fields can be passed
  // ...
};
```

### **3. Audit Log for Sensitive Field Changes**

```javascript
// Log when admin updates sensitive fields
if (requestUserRole === 'ADMIN') {
  const sensitiveFields = ['nip', 'nik', 'salary', 'bankAccount', 'isActive', 'isVerified'];
  const changedSensitiveFields = Object.keys(validatedData)
    .filter(field => sensitiveFields.includes(field));

  if (changedSensitiveFields.length > 0) {
    await prisma.auditLog.create({
      data: {
        adminId: requestUserId,
        action: 'UPDATE_SENSITIVE_FIELDS',
        targetUserId: userId,
        fields: changedSensitiveFields,
        oldValues: { /* fetch from existingUser */ },
        newValues: validatedData
      }
    });
  }
}
```

### **4. Separate Endpoints for Sensitive Operations**

```javascript
// ❌ BAD: All updates via single endpoint
PUT /api/profile/:userId  (with role, salary, etc in schema)

// ✅ GOOD: Separate endpoints for different operations
PUT  /api/profile/:userId          → Update basic profile (user)
PUT  /api/users/:userId/role       → Update role (admin only)
PUT  /api/users/:userId/salary     → Update salary (admin only)
POST /api/users/:userId/deactivate → Deactivate account (admin only)
```

---

## ✅ Summary

1. **Vulnerability:**
   - ❌ Validation schema accept semua field termasuk sensitif
   - ❌ User bisa update role → privilege escalation
   - ❌ User bisa update salary → financial fraud
   - ❌ User bisa update account status → DoS/bypass

2. **Fix Strategy:**
   - ✅ Strict validation schema (whitelist safe fields only)
   - ✅ Remove sensitive fields dari user schema
   - ✅ Create separate admin schema (optional)
   - ✅ Use different schema based on role

3. **Implementation:**
   - Remove `role`, `salary`, `bankAccount`, `isActive`, `isVerified`, `nip`, `nik` dari `updateProfileSchema`
   - Create `adminUpdateUserSchema` dengan field tambahan
   - Use role-based schema selection di service layer
   - `allowUnknown: false` reject unknown fields

4. **Security Improvements:**
   - ✅ Privilege escalation PREVENTED (role field rejected)
   - ✅ Financial fraud PREVENTED (salary/bankAccount rejected)
   - ✅ Account manipulation PREVENTED (isActive/isVerified rejected)
   - ✅ PII integrity PROTECTED (nip/nik admin-only)

5. **Best Practices:**
   - Whitelist, don't blacklist
   - Separate schemas for different roles
   - Explicit field selection
   - Audit sensitive changes
   - Separate endpoints for critical operations

**Principle:** Least Privilege - Users should only be able to modify fields they need to modify.

---

## 📖 References

- **OWASP Mass Assignment:** https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html
- **CWE-915:** Improperly Controlled Modification of Dynamically-Determined Object Attributes
- **OWASP Top 10 2021:** A03:2021 - Injection
- **GitHub Mass Assignment (2012):** https://blog.conviso.com.br/en/github-publics-repositories-and-mass-assignment/
