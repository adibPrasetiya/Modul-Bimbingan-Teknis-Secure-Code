# API Manajemen Profile - Bimbingan Teknis Secure Coding

Modul pembelajaran secure coding untuk programmer instansi pemerintahan.
Fokus: **OWASP Top 10** vulnerabilities & best practices untuk mengamankan Node.js API.

**⚠️ PERHATIAN:** Project ini **sengaja dibuat vulnerable** untuk tujuan pembelajaran! Jangan deploy ke production!

---

## 📚 Overview

Project ini berisi:
- **01-insecure**: Source code dengan 7 kerentanan (baseline vulnerable)
- **02-08**: File-file perbaikan untuk masing-masing vulnerability
- **Dokumentasi**: Penjelasan vulnerability + cara mitigasi

### 🎯 Target Peserta
Programmer dari instansi pemerintahan yang ingin belajar:
- Secure coding practices
- OWASP Top 10 vulnerabilities
- Cara identify & fix security issues
- Best practices untuk API development

---

## 🔥 7 Kerentanan Yang Diimplementasikan

**⚠️ PENTING:** Setiap vulnerability hanya ada **1 contoh** untuk pembelajaran yang fokus.

| # | Vulnerability | OWASP | Lokasi Spesifik | Severity |
|---|---------------|-------|-----------------|----------|
| 1 | **IDOR** (Insecure Direct Object Reference) | A01:2021 | `GET /api/profile/:userId` | 🔴 HIGH |
| 2 | **Mass Assignment** | A01:2021 | `PUT /api/profile/:userId` | 🔴 HIGH |
| 3 | **JWT Not Invalidated** | A07:2021 | `POST /api/auth/logout` | 🟡 MEDIUM |
| 4 | **Insecure File Upload** | A05:2021 | `POST /api/profile/avatar` | 🔴 HIGH |
| 5 | **SQL Injection** | A03:2021 | `GET /api/users/search` | 🔴 CRITICAL |
| 6 | **Sensitive Data Exposure** | A02:2021 | `GET /api/users` | 🔴 HIGH |
| 7 | **Sensitive Data in Logging** | A09:2021 | `auth-service.js` login() | 🟡 MEDIUM |

---

## 🗂️ Struktur Project Final

```
dev-profile-manajemen-api/
│
├── 00-panduan-instalasi/          # 📖 Setup guide lengkap
│   └── README.md                  # Instalasi step-by-step
│
├── 01-insecure/                   # ⚠️ VULNERABLE codebase (11 endpoints)
│   ├── prisma/
│   │   ├── schema.prisma          # Database schema (User, Session, ActivityLog)
│   │   └── seed.js                # Sample data (7 users)
│   ├── src/
│   │   ├── config/                # Database, JWT, Logger config
│   │   ├── controllers/           # HTTP request handlers (3 modules)
│   │   │   ├── auth-controller.js         # 4 endpoints
│   │   │   ├── profile-controller.js      # 3 endpoints
│   │   │   └── user-controller.js         # 4 endpoints
│   │   ├── services/              # Business logic layer
│   │   │   ├── auth-service.js            # ⚠️ VUL #3, #7
│   │   │   ├── profile-service.js         # ⚠️ VUL #1, #2, #4
│   │   │   └── user-service.js            # ⚠️ VUL #5, #6
│   │   ├── middlewares/
│   │   │   ├── auth-middleware.js         # JWT verification
│   │   │   ├── upload-middleware.js       # ⚠️ VUL #4 (no validation)
│   │   │   ├── error-middleware.js        # ⚠️ VUL #7 (expose stack)
│   │   │   └── ...
│   │   ├── validators/            # Joi schemas (input validation)
│   │   ├── errors/                # Custom error classes
│   │   ├── utils/                 # Response helpers
│   │   ├── routers/               # Route definitions
│   │   └── server.js              # App entry point
│   ├── uploads/                   # File storage (avatars)
│   ├── logs/                      # Winston logs (⚠️ VUL #7)
│   ├── .env.example               # Environment variables template
│   ├── ERROR_HANDLING.md          # Error handling documentation
│   └── CHANGELOG.md               # Simplifikasi user/profile module
│
├── 02-idor-fix/                   # ✅ Fix VUL #1: Authorization middleware
│   ├── middlewares/
│   │   └── authorization-middleware.js
│   ├── services/
│   │   └── profile-service.js
│   └── EXPLANATION.md             # Full explanation + testing
│
├── 03-mass-assignment-fix/        # ✅ Fix VUL #2: Field whitelist
├── 04-jwt-invalidation-fix/       # ✅ Fix VUL #3: Session check
├── 05-file-upload-fix/            # ✅ Fix VUL #4: File validation
├── 06-sql-injection-fix/          # ✅ Fix VUL #5: Prisma query builder
├── 07-data-exposure-fix/          # ✅ Fix VUL #6: Response serializer
├── 08-sensitive-logging-fix/      # ✅ Fix VUL #7: Log sanitizer
│
├── FIXES_SUMMARY.md               # Summary approach untuk semua fixes
├── package.json                   # Dependencies & npm scripts
└── README.md                      # This file
```

### 📊 Ringkasan Vulnerability per Lokasi

| Vulnerability | File Vulnerable | Endpoint | Sudah Fixed |
|---------------|----------------|----------|-------------|
| #1 IDOR | `profile-service.js` getProfile() | `GET /api/profile/:userId` | ❌ |
| #1 IDOR | `profile-service.js` updateProfile() | `PUT /api/profile/:userId` | ✅ (ownership check) |
| #1 IDOR | `profile-service.js` updateAvatar() | `POST /api/profile/avatar` | ✅ (self only) |
| #2 Mass Assignment | `profile-service.js` updateProfile() | `PUT /api/profile/:userId` | ❌ |
| #3 JWT Invalid | `auth-service.js` logout() | `POST /api/auth/logout` | ❌ |
| #4 File Upload | `upload-middleware.js` | `POST /api/profile/avatar` | ❌ |
| #5 SQL Injection | `user-service.js` searchUsers() | `GET /api/users/search` | ❌ |
| #6 Data Exposure | `user-service.js` getAllUsers() | `GET /api/users` | ❌ |
| #6 Data Exposure | `user-service.js` searchUsers() | `GET /api/users/search` | ✅ (no password) |
| #6 Data Exposure | `profile-service.js` getProfile() | `GET /api/profile/:userId` | ✅ (no salary/bank) |
| #7 Sensitive Log | `auth-service.js` login() | All auth operations | ❌ |
| #7 Sensitive Log | `error-middleware.js` | All error logs | ❌ |

**Catatan:** Setiap vulnerability **hanya 1 contoh vulnerable** untuk pembelajaran fokus. Yang lain sudah diperbaiki.

---

## 🚀 Quick Start

### 1. Installation

```bash
# Clone repository
git clone <repo-url>
cd dev-profile-manajemen-api

# Install dependencies
npm install

# Setup environment
cp 01-insecure/.env.example 01-insecure/.env
# Edit .env sesuaikan database config
```

### 2. Database Setup

```bash
# Generate Prisma Client
npm run prisma:generate

# Run migrations
npm run prisma:migrate

# Seed database dengan sample data
npm run prisma:seed
```

**Sample Accounts:**
- Admin: `admin@gov.go.id` / `password123`
- User1: `user1@gov.go.id` / `password123`
- User2: `user2@gov.go.id` / `password123`

### 3. Run Development Server

```bash
npm run dev
```

Server running on: `http://localhost:3000`

---

## 🔌 API Endpoints

### **Authentication**
```
POST   /api/auth/register          # Register user baru
POST   /api/auth/login             # Login & get JWT token
POST   /api/auth/logout            # Logout (⚠️ VUL #3)
GET    /api/auth/me                # Get current user
```

### **Profile Management**
```
GET    /api/profile/:userId        # ⚠️ VUL #1: IDOR
PUT    /api/profile/:userId        # ⚠️ VUL #2: Mass Assignment
POST   /api/profile/avatar         # ⚠️ VUL #4: Insecure File Upload
```

### **User Management (Admin)**
```
GET    /api/users                  # ⚠️ VUL #6: Data Exposure (password, NIK, salary)
GET    /api/users/search           # ⚠️ VUL #5: SQL Injection
PUT    /api/users/:userId/role     # Update role (no admin check)
DELETE /api/users/:userId          # Delete user (no admin check)
```

**Note:**
- Untuk get user by ID, gunakan `GET /api/profile/:userId`
- Setiap vulnerability hanya ada 1 contoh untuk pembelajaran fokus

---

## 🧪 Testing Vulnerabilities

### Vulnerability #1: IDOR

```bash
# Login sebagai user1
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"user1","password":"password123"}'

# Get token
TOKEN="eyJhbGc..."

# ❌ Akses profile admin (userId=1) - BERHASIL!
curl http://localhost:3000/api/profile/1 \
  -H "Authorization: Bearer $TOKEN"

# ❌ Edit profile admin - BERHASIL!
curl -X PUT http://localhost:3000/api/profile/1 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"fullName":"Hacked Admin"}'
```

### Vulnerability #2: Mass Assignment

```bash
# User promote diri jadi ADMIN
curl -X PUT http://localhost:3000/api/profile/2 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "fullName":"User 2",
    "role":"ADMIN",
    "salary":999999999,
    "isVerified":true
  }'
```

### Vulnerability #5: SQL Injection

```bash
# Union-based injection
curl "http://localhost:3000/api/users/search?name=x' UNION SELECT id,username,password,email,null,null,null,null,null,null,null,null,null,null,null,null,null,null FROM users--" \
  -H "Authorization: Bearer $TOKEN"

# Time-based blind
curl "http://localhost:3000/api/users/search?name=x' OR SLEEP(5)--" \
  -H "Authorization: Bearer $TOKEN"
```

### Vulnerability #6: Data Exposure

```bash
# Response akan berisi password hash, NIK, salary!
curl http://localhost:3000/api/users \
  -H "Authorization: Bearer $TOKEN"
```

---

## 📖 Learning Path

### **Fase 1: Exploration (2 jam)**
1. Baca dokumentasi vulnerability
2. Jalankan aplikasi `01-insecure`
3. Test semua endpoint dengan Postman/curl
4. Identifikasi 7 vulnerability

### **Fase 2: Exploitation (2 jam)**
1. Exploit IDOR - akses profile admin
2. Exploit Mass Assignment - promote ke admin
3. Exploit SQL Injection - extract password hashes
4. Exploit File Upload - upload webshell
5. Dokumentasikan dampak

### **Fase 3: Mitigation (3 jam)**
1. Baca `FIXES_SUMMARY.md`
2. Implementasikan fix untuk setiap vulnerability
3. Copy file dari `02-08` ke `01-insecure`
4. Test ulang - pastikan vulnerability ter-fix
5. Code review

### **Fase 4: Best Practices (1 jam)**
1. Security checklist
2. OWASP Top 10 mapping
3. DevSecOps integration
4. Q&A

---

## 🛠️ Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express 5.x
- **Database**: MySQL 8.x
- **ORM**: Prisma 6.x
- **Authentication**: JWT (jsonwebtoken)
- **Validation**: Joi
- **Logging**: Winston
- **File Upload**: Multer
- **Password**: Bcrypt

---

## 📊 Mapping ke OWASP Top 10 2021

| OWASP | Vulnerability | Folder Fix |
|-------|---------------|------------|
| **A01**: Broken Access Control | IDOR, Mass Assignment | 02, 03 |
| **A02**: Cryptographic Failures | Sensitive Data Exposure | 07 |
| **A03**: Injection | SQL Injection | 06 |
| **A05**: Security Misconfiguration | File Upload | 05 |
| **A07**: Identification & Authentication Failures | JWT Invalidation | 04 |
| **A09**: Security Logging Failures | Sensitive Logging | 08 |

---

## 🔒 Security Checklist

Gunakan checklist ini setelah fix vulnerabilities:

- [ ] **Authentication**
  - [ ] Password di-hash dengan bcrypt
  - [ ] JWT token dengan expiration
  - [ ] Session di-invalidate saat logout
  - [ ] Rate limiting di login endpoint

- [ ] **Authorization**
  - [ ] Ownership check di semua endpoint
  - [ ] Role-based access control (RBAC)
  - [ ] Admin-only endpoints protected

- [ ] **Input Validation**
  - [ ] Semua input di-validate dengan Joi
  - [ ] Field whitelist untuk update operations
  - [ ] Sanitize HTML/XSS

- [ ] **Data Protection**
  - [ ] Sensitive fields tidak di-expose di API response
  - [ ] Use serializers/DTOs
  - [ ] Encrypt data at rest

- [ ] **File Upload**
  - [ ] Validate file type (magic number)
  - [ ] File size limit
  - [ ] Random filename (UUID)
  - [ ] Store di isolated folder

- [ ] **SQL Injection**
  - [ ] Use ORM (Prisma)
  - [ ] Parameterized queries
  - [ ] Whitelist sortable columns

- [ ] **Logging**
  - [ ] Sanitize logs (no password/token)
  - [ ] Log security events
  - [ ] Secure log storage

---

## 📞 Support

Untuk pertanyaan atau issue:
1. Baca `FIXES_SUMMARY.md` untuk penjelasan detail
2. Check `EXPLANATION.md` di setiap folder fix
3. Contact: [Your contact info]

---

## 📄 License

ISC

---

## 👤 Author

Muhammad Adib Prasetiya Aji
Bimbingan Teknis Secure Coding - Instansi Pemerintahan

---

**⚠️ DISCLAIMER**: Project ini dibuat untuk tujuan pembelajaran. Jangan deploy `01-insecure` ke production!

---

## ✨ Rangkuman Final Project

### 📦 Total Implementasi
- **11 API Endpoints** (4 Auth + 3 Profile + 4 User Management)
- **7 Vulnerabilities** - masing-masing 1 contoh fokus
- **3 Modules** - Auth, Profile, User dengan separation of concerns
- **Layered Architecture** - Controller → Service → Database
- **Complete Documentation** - Setup guide, fixes, explanations

### 🎯 Pembelajaran Yang Didapat
1. **Identify** vulnerability dari code review
2. **Exploit** vulnerability dengan real testing
3. **Mitigate** dengan best practices (folder 02-08)
4. **Understand** OWASP Top 10 2021 mapping
5. **Apply** secure coding di project nyata

### 🔑 Key Features
- ✅ Realistic vulnerable code (bukan contoh textbook)
- ✅ Mix secure & insecure endpoints (lebih realistic)
- ✅ Each vulnerability = 1 showcase location
- ✅ Complete fixes dengan explanation
- ✅ Testing examples untuk setiap vulnerability
- ✅ Production-ready architecture (kecuali security)

### 📈 Next Steps Setelah Bimtek
1. Review semua 7 vulnerabilities
2. Implement fixes dari folder 02-08
3. Run security testing tools (OWASP ZAP, Burp Suite)
4. Apply ke project internal Anda
5. Share knowledge ke tim

---

**Ready untuk Bimbingan Teknis Secure Coding!** 🚀
