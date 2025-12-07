# Fix: JWT Session Invalidation

## 🔴 Vulnerable Code (Current State)

**Files:**
- `01-insecure/src/services/auth-service.js`
- `01-insecure/src/middlewares/auth-middleware.js`

### Vulnerability: Session Not Invalidated on Logout

JWT token tetap valid setelah logout karena **session tidak di-invalidate**.

#### **Problem 1: Logout Function**

```javascript
// ❌ VULNERABLE - Session TIDAK di-invalidate
const logout = async (userId, sessionId, ipAddress, userAgent) => {
  // Create activity log
  await prisma.activityLog.create({
    data: {
      userId,
      action: 'LOGOUT',
      description: 'User logged out',
      ipAddress,
      userAgent
    }
  });

  // ❌ TIDAK ada invalidation!
  // Session tetap aktif di database
  // Token tetap bisa dipakai untuk akses API!

  return {
    message: 'Logout berhasil'
  };
};
```

#### **Problem 2: Auth Middleware**

```javascript
// ❌ VULNERABLE - Session validation TIDAK dilakukan
export const authMiddleware = async (req, res, next) => {
  try {
    const token = authHeader.substring(7);
    const decoded = verifyToken(token); // ✅ JWT valid

    // ❌ TIDAK ada session check!
    // Seharusnya:
    // - Check session.isActive
    // - Check session.expiresAt
    // - Check session exists
    //
    // Tapi TIDAK dilakukan!

    req.user = {
      userId: decoded.userId,
      username: decoded.username,
      role: decoded.role,
      sessionId: decoded.sessionId
    };

    next(); // ✅ Request allowed even if logged out!
  } catch (error) {
    return errorResponse(res, 'Unauthorized', 401);
  }
};
```

---

## ⚠️ Exploit Scenario

### **Scenario 1: Token Reuse After Logout**

```bash
# 1. User login
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"user1","password":"password123"}'

# Response:
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 2,
      "username": "user1",
      "role": "USER"
    }
  }
}

# 2. User logout
curl -X DELETE http://localhost:3000/auth/logout \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."

# Response: 200 OK - Logout berhasil

# 3. ❌ VULNERABILITY: Use same token after logout
curl http://localhost:3000/auth/me \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."

# Expected: 401 Unauthorized (session sudah logout)
# Actual: 200 OK - MASIH BISA AKSES! ❌

# Response:
{
  "success": true,
  "data": {
    "id": 2,
    "username": "user1",
    "email": "user1@example.com",
    ...
  }
}

# Token tetap valid sampai expire time!
```

### **Scenario 2: Stolen Token Exploitation**

```bash
# Timeline:
# 10:00 - User login di laptop kantor
# 10:30 - Attacker steal token (XSS, network sniffing, dll)
# 11:00 - User logout dari laptop kantor
# 11:30 - Attacker uses stolen token

# Attacker request:
curl http://localhost:3000/profile/2 \
  -H "Authorization: Bearer <STOLEN_TOKEN>"

# Expected: 401 Unauthorized (user sudah logout)
# Actual: 200 OK - ATTACKER MASIH BISA AKSES! ❌

# Attacker bisa:
# - Lihat profile user
# - Update profile
# - Upload avatar
# - Akses semua protected endpoints!
#
# Token tetap valid selama 24 jam (sampai JWT expire)!
```

### **Scenario 3: Device Theft**

```bash
# 1. User login di mobile phone
# 2. Phone dicuri/hilang
# 3. User logout dari web browser (device lain)
#
# Expected behavior:
# - Token di stolen phone TIDAK VALID lagi
#
# Actual behavior (VULNERABLE):
# - Token di stolen phone MASIH VALID! ❌
# - Thief bisa akses account user selama 24 jam!
#
# User tidak bisa invalidate session dari device yang hilang!
```

### **Scenario 4: Forgot to Logout**

```bash
# 1. User login di public computer
# 2. User lupa logout
# 3. Next person uses same computer
#
# Expected: Session auto-logout after timeout
#
# Actual (VULNERABLE):
# - Token masih valid selama 24 jam
# - Next person bisa:
#   - Check browser history
#   - Find API requests with token
#   - Reuse token untuk akses account! ❌
```

---

## 🎯 Impact

| Impact | Severity | Description |
|--------|----------|-------------|
| **Session Hijacking** | 🔴 CRITICAL | Stolen token tetap valid setelah logout |
| **Unauthorized Access** | 🔴 CRITICAL | Attacker bisa akses account setelah user logout |
| **Account Takeover** | 🔴 CRITICAL | Token tidak bisa di-revoke, account vulnerable |
| **Data Breach** | 🔴 HIGH | Stolen token bisa dipakai untuk extract data |
| **Privacy Violation** | 🔴 HIGH | User tidak bisa invalidate sessions dari stolen devices |
| **Compliance Violation** | 🟡 MEDIUM | Melanggar security best practices (OWASP) |

**OWASP Classification:**
- **A01:2021 - Broken Access Control** (Session not properly invalidated)
- **A07:2021 - Identification and Authentication Failures** (Weak session management)
- **CWE-613**: Insufficient Session Expiration

**Real-world Impact:**
- User logout tapi token masih bisa dipakai
- Stolen device/token tetap valid setelah logout
- Tidak ada "logout from all devices" functionality
- Session tidak bisa di-revoke/invalidate

---

## 🎯 Fix Strategy: Session Validation

### **Solution: Validate Session on Every Request**

1. **Logout:** Set `session.isActive = false` di database
2. **Auth Middleware:** Check `session.isActive` sebelum allow request
3. **Bonus:** Add "logout from all devices" feature

**Flow:**

```
Login → Create session (isActive=true) → Generate JWT with sessionId
         ↓
Every request → Verify JWT → Check session.isActive in DB
                              ↓
                              If isActive=true → Allow
                              If isActive=false → Reject (401)
         ↓
Logout → Set session.isActive=false
         ↓
Next request → JWT valid but session.isActive=false → Reject (401)
```

---

## 📋 Implementation

### **BEFORE (Vulnerable)**

#### **Logout Function:**

```javascript
// ❌ VULNERABLE
const logout = async (userId, sessionId) => {
  await prisma.activityLog.create({ /* ... */ });

  // ❌ Session NOT invalidated!

  return { message: 'Logout berhasil' };
};
```

#### **Auth Middleware:**

```javascript
// ❌ VULNERABLE
export const authMiddleware = async (req, res, next) => {
  const token = authHeader.substring(7);
  const decoded = verifyToken(token);

  // ❌ NO session validation!

  req.user = { userId: decoded.userId, ... };
  next(); // ✅ Allowed even if logged out!
};
```

---

### **AFTER (Secure)**

#### **Step 1: Fix Logout Function**

**File:** `04-jwt-invalidation-fix/services/auth-service.js`

```javascript
// ✅ SECURE
const logout = async (userId, sessionId, ipAddress, userAgent) => {
  // ✅ FIX: Invalidate session in database
  await prisma.session.updateMany({
    where: {
      id: sessionId,
      userId: userId,
      isActive: true
    },
    data: {
      isActive: false,          // ✅ Mark as inactive
      loggedOutAt: new Date()   // ✅ Record logout time
    }
  });

  // Create activity log
  await prisma.activityLog.create({
    data: {
      userId,
      action: 'LOGOUT',
      description: 'User logged out',
      ipAddress,
      userAgent
    }
  });

  logger.info('User logged out - session invalidated', {
    userId,
    sessionId
  });

  return { message: 'Logout berhasil' };
};
```

**Alternative: Hard Delete Session**

```javascript
// Option 2: Delete session completely (hard delete)
await prisma.session.deleteMany({
  where: {
    id: sessionId,
    userId: userId
  }
});
```

**Soft delete (isActive=false) vs Hard delete:**
- **Soft delete:** Keep audit trail, can analyze logout patterns
- **Hard delete:** No trace, cleaner database, GDPR compliance

**Recommendation:** Use soft delete untuk audit purposes.

#### **Step 2: Add Session Validation in Auth Middleware**

**File:** `04-jwt-invalidation-fix/middlewares/auth-middleware.js`

```javascript
// ✅ SECURE
export const authMiddleware = async (req, res, next) => {
  try {
    const token = authHeader.substring(7);

    // Verify JWT
    const decoded = verifyToken(token);

    // ✅✅✅ FIX: Validate session in database
    const session = await prisma.session.findUnique({
      where: { id: decoded.sessionId }
    });

    // ✅ Check 1: Session must exist
    if (!session) {
      return errorResponse(res, 'Session tidak ditemukan. Silakan login kembali.', 401);
    }

    // ✅ Check 2: Session must be active (not logged out)
    if (!session.isActive) {
      logger.warn('Session already logged out', {
        userId: decoded.userId,
        sessionId: decoded.sessionId,
        loggedOutAt: session.loggedOutAt
      });
      return errorResponse(res, 'Session sudah tidak aktif. Silakan login kembali.', 401);
    }

    // ✅ Check 3: Session must not be expired
    if (new Date() > session.expiresAt) {
      // Auto-invalidate expired session
      await prisma.session.update({
        where: { id: session.id },
        data: {
          isActive: false,
          loggedOutAt: new Date()
        }
      });

      return errorResponse(res, 'Session sudah kadaluarsa. Silakan login kembali.', 401);
    }

    // ✅ Check 4: User ID must match
    if (session.userId !== decoded.userId) {
      logger.error('Session user mismatch - possible token tampering', {
        tokenUserId: decoded.userId,
        sessionUserId: session.userId
      });
      return errorResponse(res, 'Token tidak valid', 401);
    }

    // ✅ All checks passed
    req.user = {
      userId: decoded.userId,
      username: decoded.username,
      role: decoded.role,
      sessionId: decoded.sessionId
    };

    next();

  } catch (error) {
    return errorResponse(res, 'Unauthorized', 401);
  }
};
```

#### **Step 3: Add "Logout from All Devices" Feature**

**File:** `04-jwt-invalidation-fix/services/auth-service.js`

```javascript
/**
 * ✅ BONUS FEATURE: Logout from all devices
 * Invalidate all active sessions for this user
 */
const logoutAll = async (userId, ipAddress, userAgent) => {
  // ✅ Invalidate ALL active sessions
  const result = await prisma.session.updateMany({
    where: {
      userId: userId,
      isActive: true
    },
    data: {
      isActive: false,
      loggedOutAt: new Date()
    }
  });

  // Create activity log
  await prisma.activityLog.create({
    data: {
      userId,
      action: 'LOGOUT_ALL',
      description: `User logged out from all devices (${result.count} sessions)`,
      ipAddress,
      userAgent
    }
  });

  logger.info('User logged out from all devices', {
    userId,
    sessionsInvalidated: result.count
  });

  return {
    message: 'Logout dari semua device berhasil',
    sessionsInvalidated: result.count
  };
};
```

**Usage:**

```bash
# Logout from all devices
curl -X DELETE http://localhost:3000/auth/logout-all \
  -H "Authorization: Bearer TOKEN"

# Response:
{
  "success": true,
  "data": {
    "message": "Logout dari semua device berhasil",
    "sessionsInvalidated": 5
  }
}

# All 5 sessions now invalid - all tokens rejected
```

---

## 🧪 Testing

### **Test 1: Normal Logout (Secure Version)**

```bash
# 1. Login
TOKEN=$(curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"user1","password":"password123"}' \
  | jq -r '.data.token')

# 2. Access protected endpoint
curl http://localhost:3000/auth/me \
  -H "Authorization: Bearer $TOKEN"
# Result: 200 OK ✅

# 3. Logout
curl -X DELETE http://localhost:3000/auth/logout \
  -H "Authorization: Bearer $TOKEN"
# Result: 200 OK - Session invalidated ✅

# 4. Try to access again with same token
curl http://localhost:3000/auth/me \
  -H "Authorization: Bearer $TOKEN"

# Vulnerable Version: 200 OK ❌
# Secure Version: 401 Unauthorized ✅
# Message: "Session sudah tidak aktif. Silakan login kembali."
```

### **Test 2: Token Reuse After Logout**

```bash
# Vulnerable version:
# - Logout → Token MASIH BISA dipakai ❌

# Secure version:
# - Logout → Token TIDAK BISA dipakai ✅
# - session.isActive = false
# - Auth middleware rejects request
```

### **Test 3: Logout from All Devices**

```bash
# 1. Login dari 3 devices
TOKEN1=$(curl -s -X POST http://localhost:3000/auth/login ...)
TOKEN2=$(curl -s -X POST http://localhost:3000/auth/login ...)
TOKEN3=$(curl -s -X POST http://localhost:3000/auth/login ...)

# 2. Verify all tokens work
curl http://localhost:3000/auth/me -H "Authorization: Bearer $TOKEN1"  # ✅
curl http://localhost:3000/auth/me -H "Authorization: Bearer $TOKEN2"  # ✅
curl http://localhost:3000/auth/me -H "Authorization: Bearer $TOKEN3"  # ✅

# 3. Logout from all devices using TOKEN1
curl -X DELETE http://localhost:3000/auth/logout-all \
  -H "Authorization: Bearer $TOKEN1"

# Response:
{
  "success": true,
  "data": {
    "message": "Logout dari semua device berhasil",
    "sessionsInvalidated": 3
  }
}

# 4. Try all tokens
curl http://localhost:3000/auth/me -H "Authorization: Bearer $TOKEN1"  # ❌ 401
curl http://localhost:3000/auth/me -H "Authorization: Bearer $TOKEN2"  # ❌ 401
curl http://localhost:3000/auth/me -H "Authorization: Bearer $TOKEN3"  # ❌ 401

# ALL tokens invalidated ✅
```

### **Test 4: Session Expiration**

```bash
# 1. Login with short expiration (for testing)
# Set expiresAt: new Date(Date.now() + 5000) // 5 seconds

# 2. Use token immediately
curl http://localhost:3000/auth/me -H "Authorization: Bearer $TOKEN"
# Result: 200 OK ✅

# 3. Wait 6 seconds
sleep 6

# 4. Try again
curl http://localhost:3000/auth/me -H "Authorization: Bearer $TOKEN"

# Result: 401 Unauthorized ✅
# Message: "Session sudah kadaluarsa. Silakan login kembali."
# Session auto-invalidated (isActive set to false)
```

---

## 📊 Comparison: Before vs After

| Scenario | Vulnerable Version | Secure Version |
|----------|-------------------|----------------|
| **Use token after logout** | ✅ ALLOWED (24h) | ❌ REJECTED (401) |
| **Stolen token after logout** | ✅ WORKS (exploitable) | ❌ INVALID (secure) |
| **Logout from all devices** | ❌ NOT SUPPORTED | ✅ SUPPORTED |
| **Session expiration check** | ❌ NO CHECK | ✅ AUTO-INVALIDATE |
| **Audit trail** | ⚠️ PARTIAL | ✅ FULL (loggedOutAt) |
| **Database queries per request** | 0 | 1 (session check) |
| **Security** | 🔴 WEAK | 🟢 STRONG |
| **Compliance** | ❌ NO | ✅ YES |

---

## 🎓 Additional Security Best Practices

### **1. Session Cleanup Job**

```javascript
// Cron job untuk cleanup expired sessions
import cron from 'node-cron';

// Run every day at 2 AM
cron.schedule('0 2 * * *', async () => {
  const result = await prisma.session.deleteMany({
    where: {
      OR: [
        { expiresAt: { lt: new Date() } },      // Expired
        {
          isActive: false,
          loggedOutAt: {
            lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Logged out > 30 days
          }
        }
      ]
    }
  });

  console.log(`Cleaned up ${result.count} expired sessions`);
});
```

### **2. Session Limit per User**

```javascript
// Limit: Max 5 concurrent sessions per user
const login = async (credentials, ipAddress, userAgent) => {
  // ... existing code ...

  // Check active sessions count
  const activeSessions = await prisma.session.count({
    where: {
      userId: user.id,
      isActive: true
    }
  });

  if (activeSessions >= 5) {
    // Invalidate oldest session
    const oldestSession = await prisma.session.findFirst({
      where: {
        userId: user.id,
        isActive: true
      },
      orderBy: { createdAt: 'asc' }
    });

    await prisma.session.update({
      where: { id: oldestSession.id },
      data: { isActive: false, loggedOutAt: new Date() }
    });
  }

  // Create new session
  // ...
};
```

### **3. Device Fingerprinting**

```javascript
// Track device info untuk detect suspicious activity
const login = async (credentials, ipAddress, userAgent) => {
  const deviceFingerprint = crypto
    .createHash('sha256')
    .update(ipAddress + userAgent)
    .digest('hex');

  const session = await prisma.session.create({
    data: {
      userId: user.id,
      token: '',
      ipAddress,
      userAgent,
      deviceFingerprint, // ✅ Track device
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
    }
  });

  // ...
};

// Detect suspicious activity
const authMiddleware = async (req, res, next) => {
  // ... existing checks ...

  const currentFingerprint = crypto
    .createHash('sha256')
    .update(req.ip + req.headers['user-agent'])
    .digest('hex');

  if (session.deviceFingerprint !== currentFingerprint) {
    logger.warn('Device fingerprint mismatch - possible session hijacking', {
      userId: decoded.userId,
      sessionId: decoded.sessionId,
      expectedFingerprint: session.deviceFingerprint,
      actualFingerprint: currentFingerprint
    });

    // Option 1: Reject
    // return errorResponse(res, 'Session tidak valid', 401);

    // Option 2: Alert user + allow (for non-critical apps)
    // Send email notification about suspicious activity
  }

  // ...
};
```

### **4. Refresh Token Pattern** (Advanced)

```javascript
// Use short-lived access token + long-lived refresh token
// Access token: 15 minutes
// Refresh token: 30 days

// Login returns both tokens
const login = async (credentials) => {
  // ...

  const accessToken = generateToken({ ... }, '15m');
  const refreshToken = generateToken({ ... }, '30d');

  await prisma.session.create({
    data: {
      userId: user.id,
      accessToken,
      refreshToken,
      // ...
    }
  });

  return {
    accessToken,
    refreshToken,
    user
  };
};

// Refresh endpoint
const refresh = async (refreshToken) => {
  const decoded = verifyToken(refreshToken);

  const session = await prisma.session.findFirst({
    where: {
      userId: decoded.userId,
      refreshToken,
      isActive: true
    }
  });

  if (!session) {
    throw new ResponseError(401, 'Refresh token tidak valid');
  }

  // Generate new access token
  const newAccessToken = generateToken({ ... }, '15m');

  await prisma.session.update({
    where: { id: session.id },
    data: { accessToken: newAccessToken }
  });

  return { accessToken: newAccessToken };
};
```

---

## ✅ Summary

1. **Vulnerability:**
   - ❌ Session tidak di-invalidate saat logout
   - ❌ Auth middleware tidak check session status
   - ❌ Token tetap valid setelah logout (24 hours)
   - ❌ Stolen token tidak bisa di-revoke

2. **Fix:**
   - ✅ Set `session.isActive = false` saat logout
   - ✅ Check `session.isActive` di auth middleware
   - ✅ Validate session expiration
   - ✅ Add "logout from all devices" feature

3. **Implementation:**
   - Update `logout()` function → invalidate session
   - Update `authMiddleware` → add 4 checks:
     1. Session exists
     2. Session is active
     3. Session not expired
     4. User ID matches
   - Add `logoutAll()` function → invalidate all sessions

4. **Security Improvements:**
   - ✅ Token tidak bisa dipakai setelah logout
   - ✅ Stolen token bisa di-revoke via logout
   - ✅ User bisa logout dari semua device
   - ✅ Session auto-invalidate saat expired
   - ✅ Full audit trail (loggedOutAt timestamp)

5. **Trade-offs:**
   - **Performance:** +1 DB query per request (session lookup)
   - **Security:** Significantly improved
   - **Recommendation:** Performance impact minimal, security gain significant → **WORTH IT**

**Best Practice:** Always validate session in database, don't rely on JWT expiration alone!

---

## 📖 References

- **OWASP Session Management:** https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- **CWE-613:** Insufficient Session Expiration
- **OWASP Top 10 2021:** A07:2021 - Identification and Authentication Failures
- **JWT Best Practices:** https://datatracker.ietf.org/doc/html/rfc8725
