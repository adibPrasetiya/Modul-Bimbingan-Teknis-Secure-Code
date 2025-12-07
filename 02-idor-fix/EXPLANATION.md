# Fix: IDOR (Insecure Direct Object Reference)

## 🔴 Vulnerable Code (Current State)

**File:** `01-insecure/src/services/profile-service.js`

Saat ini hanya **1 endpoint yang vulnerable**:

```javascript
// ❌ VULNERABLE - GET /api/profile/:userId
const getProfile = async (userId, requestUserId) => {
  // requestUserId tidak dipakai untuk authorization check!
  const user = await prisma.user.findUnique({ where: { id: userId } });
  return user; // User bisa lihat profile siapapun!
};
```

**Endpoint yang sudah diperbaiki:**
- ✅ `PUT /api/profile/:userId` - sudah ada ownership check
- ✅ `POST /api/profile/avatar` - sudah restricted ke diri sendiri

**Endpoint vulnerable:**
- ❌ `GET /api/profile/:userId` - IDOR, bisa lihat profile siapapun

---

## ⚠️ Exploit Scenario

```bash
# 1. Login sebagai user1 (userId=2)
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"user1","password":"password123"}'

# Response:
{
  "success": true,
  "data": {
    "token": "eyJhbGc...",
    "user": {
      "id": 2,
      "username": "user1"
    }
  }
}

# 2. Lihat profile admin (userId=1) - BERHASIL! ❌
curl http://localhost:3000/api/profile/1 \
  -H "Authorization: Bearer eyJhbGc..."

# Response: 200 OK
{
  "success": true,
  "data": {
    "id": 1,
    "username": "admin",
    "email": "admin@gov.go.id",
    "fullName": "Administrator",
    "nip": "199001012015031001",
    "nik": "3273010101900001",
    "salary": 15000000,      // ❌ Data sensitif admin ter-expose!
    "bankAccount": "1234567890"
  }
}

# 3. User1 bisa enumerate semua user dengan increment userId
curl http://localhost:3000/api/profile/2 -H "Authorization: Bearer ..."  # user1
curl http://localhost:3000/api/profile/3 -H "Authorization: Bearer ..."  # user2
curl http://localhost:3000/api/profile/4 -H "Authorization: Bearer ..."  # user3
# ... dst
```

---

## 🎯 Fix Strategy: 2 Approach

### **Approach 1: UUID (Prevention by Obscurity)**

Ganti auto-increment ID dengan UUID agar tidak mudah di-enumerate.

**Keuntungan:**
- Tidak bisa guess/enumerate resource ID
- UUID random: `550e8400-e29b-41d4-a716-446655440000`

**Kekurangan:**
- **Bukan security fix yang sebenarnya!**
- Kalau UUID leaked (dari response lain, logs, dll), masih bisa diakses
- Tetap perlu authorization check

**Implementation:** Lihat file `prisma/schema.prisma` untuk migrasi UUID.

---

### **Approach 2: Ownership Check (RECOMMENDED - Real Security Fix)**

Tambah authorization check di middleware atau service.

**Keuntungan:**
- Real security fix
- Mudah di-test dan maintain
- Flexible (bisa add role-based access)

**Implementation:**

#### **Option A: Middleware (RECOMMENDED)**

**File:** `middlewares/authorization-middleware.js`

```javascript
import { ResponseError } from '../errors/response-error.js';

/**
 * Middleware untuk check ownership
 * User hanya bisa akses resource miliknya sendiri, kecuali ADMIN
 */
export const checkOwnership = (paramName = 'userId') => {
  return (req, res, next) => {
    const requestUserId = req.user.userId;    // Dari JWT
    const requestUserRole = req.user.role;    // Dari JWT
    const targetUserId = parseInt(req.params[paramName]);

    // ✅ ADMIN bisa akses semua resource
    if (requestUserRole === 'ADMIN') {
      return next();
    }

    // ✅ User biasa hanya bisa akses miliknya sendiri
    if (requestUserId !== targetUserId) {
      throw new ResponseError(
        403,
        'Anda tidak memiliki akses ke resource ini'
      );
    }

    next();
  };
};

/**
 * Middleware untuk check apakah user adalah ADMIN
 */
export const checkAdmin = (req, res, next) => {
  if (req.user.role !== 'ADMIN') {
    throw new ResponseError(
      403,
      'Akses ditolak. Hanya admin yang bisa mengakses endpoint ini'
    );
  }
  next();
};
```

**File:** `routers/protected-routes.js`

```javascript
import { checkOwnership } from '../middlewares/authorization-middleware.js';

// ✅ Apply checkOwnership middleware
router.get('/api/profile/:userId', checkOwnership(), profileController.getProfile);
router.put('/api/profile/:userId', checkOwnership(), profileController.updateProfile);
```

**File:** `services/profile-service.js`

```javascript
// Service tidak perlu check lagi, karena sudah di-check di middleware
const getProfile = async (userId) => {
  // Authorization sudah di-handle oleh middleware
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      email: true,
      fullName: true,
      phone: true,
      avatar: true,
      bio: true,
      nip: true,
      nik: true,
      department: true,
      position: true,
      // ✅ Tidak expose salary & bankAccount (fixed di cleanup)
      role: true,
      isActive: true,
      isVerified: true,
      createdAt: true,
      updatedAt: true,
      lastLoginAt: true
    }
  });

  if (!user) {
    throw new ResponseError(404, 'User tidak ditemukan');
  }

  return user;
};
```

---

#### **Option B: Service Level Check**

```javascript
const getProfile = async (userId, requestUserId, requestUserRole) => {
  // ✅ Check ownership di service
  if (requestUserRole !== 'ADMIN' && requestUserId !== userId) {
    throw new ResponseError(
      403,
      'Anda tidak memiliki akses ke resource ini'
    );
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  // ...
  return user;
};
```

---

## 📋 Implementation Steps

### **Step 1: Buat Authorization Middleware**

Copy file `02-idor-fix/middlewares/authorization-middleware.js` ke:
```
01-insecure/src/middlewares/authorization-middleware.js
```

### **Step 2: Update Protected Routes**

Edit `01-insecure/src/routers/protected-routes.js`:

```javascript
import { checkOwnership, checkAdmin } from '../middlewares/authorization-middleware.js';

// Profile endpoints - add ownership check
router.get('/api/profile/:userId', checkOwnership(), profileController.getProfile);

// User management endpoints - add admin check
router.put('/api/users/:userId/role', checkAdmin, userController.updateUserRole);
router.delete('/api/users/:userId', checkAdmin, userController.deleteUser);
```

### **Step 3: Update Profile Service**

Edit `01-insecure/src/services/profile-service.js`:

```javascript
// Signature tidak perlu requestUserId lagi (sudah di-check di middleware)
const getProfile = async (userId) => {
  // Authorization check sudah di middleware
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      // ... field selection
    }
  });

  if (!user) {
    throw new ResponseError(404, 'User tidak ditemukan');
  }

  return user;
};
```

### **Step 4: Update Profile Controller**

Edit `01-insecure/src/controllers/profile-controller.js`:

```javascript
const getProfile = async (req, res, next) => {
  try {
    const userId = parseInt(req.params.userId);
    // Tidak perlu pass requestUserId lagi
    const user = await profileService.getProfile(userId);
    return successResponse(res, user, 'Profile berhasil diambil');
  } catch (error) {
    next(error);
  }
};
```

---

## 🧪 Testing

### **Test 1: User biasa akses profile sendiri (ALLOWED)**

```bash
# Login user1
TOKEN="..."

# Akses profile sendiri (userId=2)
curl http://localhost:3000/api/profile/2 \
  -H "Authorization: Bearer $TOKEN"

# Expected: 200 OK
{
  "success": true,
  "data": {
    "id": 2,
    "username": "user1",
    ...
  }
}
```

### **Test 2: User biasa akses profile orang lain (BLOCKED)**

```bash
# Login user1 (userId=2)
TOKEN="..."

# Coba akses profile admin (userId=1)
curl http://localhost:3000/api/profile/1 \
  -H "Authorization: Bearer $TOKEN"

# Expected: 403 Forbidden
{
  "success": false,
  "message": "Anda tidak memiliki akses ke resource ini"
}
```

### **Test 3: Admin akses profile siapapun (ALLOWED)**

```bash
# Login admin
ADMIN_TOKEN="..."

# Akses profile user lain
curl http://localhost:3000/api/profile/2 \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# Expected: 200 OK (admin allowed)
```

---

## 📊 Comparison: UUID vs Ownership Check

| Aspect | UUID | Ownership Check |
|--------|------|-----------------|
| **Security** | ⚠️ Obscurity, bukan real fix | ✅ Real security fix |
| **Complexity** | 🔴 High (DB migration) | 🟢 Low (add middleware) |
| **Performance** | 🟢 Same | 🟢 Same |
| **Maintainability** | 🔴 Complex (UUID everywhere) | 🟢 Simple (1 middleware) |
| **Testability** | 🔴 Sulit test | 🟢 Mudah test |
| **Best Practice** | ❌ Not recommended | ✅ Recommended |

**Recommendation:** Gunakan **Ownership Check** (Approach 2, Option A - Middleware).

UUID bisa dipakai **sebagai layer tambahan**, tapi **bukan pengganti** authorization check!

---

## ✅ Summary

1. **Current State:**
   - Hanya `GET /api/profile/:userId` yang vulnerable
   - `PUT` dan `POST avatar` sudah fixed

2. **Fix Approach:**
   - ✅ **Recommended:** Ownership check via middleware
   - ⚠️ **Optional:** UUID (tapi tetap perlu ownership check!)

3. **Files to Copy:**
   - `middlewares/authorization-middleware.js`
   - Update `routers/protected-routes.js`
   - Update `services/profile-service.js`
   - Update `controllers/profile-controller.js`

4. **Benefits:**
   - Simple & maintainable
   - Real security fix
   - Easy to test
   - Reusable middleware

---

## 📖 References

- **OWASP IDOR Prevention:** https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html
- **CWE-639:** Authorization Bypass Through User-Controlled Key
- **OWASP Top 10 2021:** A01:2021 - Broken Access Control
