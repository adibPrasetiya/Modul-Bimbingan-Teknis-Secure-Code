# Panduan Instalasi - API Manajemen Profile

Panduan lengkap setup environment untuk bimbingan teknis secure coding.

---

## 📋 Prerequisites

### Software Requirements

1. **Node.js** (v18 atau lebih baru)

   ```bash
   # Check versi
   node --version
   # Output: v18.x.x atau lebih baru
   ```

2. **MySQL** (v8 atau lebih baru)

   ```bash
   # Check versi
   mysql --version
   # Output: mysql Ver 8.x.x
   ```

3. **Git**

   ```bash
   git --version
   ```

4. **Text Editor/IDE**

   - VS Code (recommended)
   - WebStorm
   - Sublime Text

5. **API Testing Tool**
   - Postman (recommended)
   - Insomnia
   - Thunder Client (VS Code extension)
   - curl (command line)

---

## 🚀 Step-by-Step Installation

### **Step 1: Clone Repository**

```bash
# Clone project
git clone <repository-url>
cd dev-profile-manajemen-api

# Atau extract dari ZIP file
unzip dev-profile-manajemen-api.zip
cd dev-profile-manajemen-api
```

---

### **Step 2: Install Dependencies**

```bash
# Install Node.js packages
npm install

# Tunggu sampai selesai...
# Total packages: ~50-60 packages
```

**Jika ada error:**

```bash
# Clear npm cache
npm cache clean --force

# Hapus node_modules dan install ulang
rm -rf node_modules package-lock.json
npm install
```

---

### **Step 3: Setup Database MySQL**

#### **A. Create Database**

```bash
# Login ke MySQL
mysql -u root -p

# Atau dengan password langsung
mysql -u root -p"your_password"
```

```sql
-- Buat database
CREATE DATABASE db_profile_bimtek CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Buat user khusus (optional, recommended)
CREATE USER 'bimtek_user'@'localhost' IDENTIFIED BY 'bimtek_password';
GRANT ALL PRIVILEGES ON db_profile_bimtek.* TO 'bimtek_user'@'localhost';
FLUSH PRIVILEGES;

-- Keluar
EXIT;
```

#### **B. Verify Database**

```bash
# Login dengan user baru
mysql -u bimtek_user -p

# Check database
SHOW DATABASES;

# Should see: db_profile_bimtek
```

---

### **Step 4: Configure Environment Variables**

```bash
# Copy .env.example
cp 01-insecure/.env.example 01-insecure/.env

# Edit .env
nano 01-insecure/.env
# atau
code 01-insecure/.env
```

**Edit file `.env`:**

```bash
# Application
NODE_ENV=development
PORT=3000
APP_URL=http://localhost:3000

# Database (MySQL)
# Format: mysql://username:password@host:port/database
DATABASE_URL="mysql://bimtek_user:bimtek_password@localhost:3306/db_profile_bimtek"

# Atau gunakan root
DATABASE_URL="mysql://root:your_root_password@localhost:3306/db_profile_bimtek"

# JWT
JWT_SECRET=my-super-secret-key-change-this-in-production-12345
JWT_EXPIRES_IN=24h

# Logging
LOG_LEVEL=debug
```

**⚠️ PENTING:**

- Ganti `bimtek_password` dengan password MySQL Anda
- Ganti `JWT_SECRET` dengan random string
- Jangan commit file `.env` ke Git!

---

### **Step 5: Generate Prisma Client**

```bash
# Generate Prisma Client
npm run prisma:generate

# Output:
# ✔ Generated Prisma Client
```

---

### **Step 6: Run Database Migrations**

```bash
# Run migrations (create tables)
npm run prisma:migrate

# Prisma akan tanya nama migration, ketik:
# "init"

# Output:
# ✔ Database migrations applied
```

**Verify tables created:**

```bash
mysql -u bimtek_user -p db_profile_bimtek

# Check tables
SHOW TABLES;

# Should see:
# - users
# - sessions
# - activity_logs
# - _prisma_migrations
```

---

### **Step 7: Seed Database**

```bash
# Populate database dengan sample data
npm run prisma:seed

# Output:
# 🌱 Starting database seeding...
# ✅ Admin user created: admin
# ✅ User created: user1
# ✅ User created: user2
# ...
# 📊 Seeding Summary:
# 👤 Total users created: 7
```

**Sample Accounts Created:**

| Username | Email           | Password    | Role  |
| -------- | --------------- | ----------- | ----- |
| admin    | admin@gov.go.id | password123 | ADMIN |
| user1    | user1@gov.go.id | password123 | USER  |
| user2    | user2@gov.go.id | password123 | USER  |
| user3    | user3@gov.go.id | password123 | USER  |
| user4    | user4@gov.go.id | password123 | USER  |
| user5    | user5@gov.go.id | password123 | USER  |
| guest    | guest@gov.go.id | password123 | GUEST |

---

### **Step 8: Run Development Server**

```bash
# Start server dengan nodemon (auto-reload)
npm run dev

# Output:
# ==================================================
# 🚀 Server running on port 3000
# 📝 Environment: development
# 🔗 API URL: http://localhost:3000/api
# ❤️  Health check: http://localhost:3000/health
# ==================================================
```

---

### **Step 9: Test API**

#### **A. Health Check**

```bash
# Test dengan curl
curl http://localhost:3000/health

# Output:
{
  "status": "OK",
  "timestamp": "2025-12-06T10:30:00.000Z",
  "uptime": 5.123
}
```

#### **B. Login Test**

```bash
# Login dengan admin
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "password123"
  }'

# Output:
{
  "success": true,
  "message": "Login berhasil",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "username": "admin",
      "email": "admin@gov.go.id",
      ...
    }
  }
}
```

#### **C. Test dengan Postman**

1. **Import Collection** (jika ada)
2. **Create New Request:**

   - Method: POST
   - URL: `http://localhost:3000/api/auth/login`
   - Headers: `Content-Type: application/json`
   - Body (raw JSON):
     ```json
     {
       "username": "admin",
       "password": "password123"
     }
     ```
   - Click **Send**

3. **Copy JWT Token** dari response
4. **Test Protected Endpoint:**
   - Method: GET
   - URL: `http://localhost:3000/api/auth/me`
   - Headers:
     - `Content-Type: application/json`
     - `Authorization: Bearer <paste_token_here>`

---

## 🛠️ Troubleshooting

### **Problem: `Cannot find module '@prisma/client'`**

```bash
# Solution: Generate Prisma Client
npm run prisma:generate
```

### **Problem: Database connection failed**

```bash
# Check MySQL service running
sudo systemctl status mysql  # Linux
brew services list           # macOS
net start MySQL              # Windows

# Check DATABASE_URL di .env
cat 01-insecure/.env

# Test connection
mysql -u bimtek_user -p db_profile_bimtek
```

### **Problem: Port 3000 already in use**

```bash
# Cari process yang pakai port 3000
lsof -i :3000        # macOS/Linux
netstat -ano | findstr :3000  # Windows

# Kill process atau ganti port di .env
PORT=3001
```

### **Problem: ECONNREFUSED saat seed**

Pastikan MySQL running dan DATABASE_URL benar:

```bash
# Test MySQL connection
mysql -u bimtek_user -p

# Jika berhasil, coba seed lagi
npm run prisma:seed
```

### **Problem: Migration failed**

```bash
# Reset database
npm run prisma:migrate reset

# Ini akan:
# 1. Drop all tables
# 2. Re-run migrations
# 3. Run seed (jika configured)
```

---

## 🔧 Useful Commands

```bash
# Development
npm run dev              # Run server dengan nodemon
npm start                # Run server tanpa auto-reload

# Prisma
npm run prisma:generate  # Generate Prisma Client
npm run prisma:migrate   # Run migrations
npm run prisma:studio    # Open Prisma Studio (DB GUI)
npm run prisma:seed      # Seed database

# Database
mysql -u bimtek_user -p db_profile_bimtek  # Login to MySQL
```

---

## 📊 Prisma Studio (Database GUI)

```bash
# Open Prisma Studio
npm run prisma:studio

# Browser akan open: http://localhost:5555
# Bisa lihat & edit data via GUI
```

**Features:**

- Browse tables
- View data
- Edit records
- Run queries

---

## 🎯 Next Steps

Setelah instalasi berhasil:

1. ✅ Baca `README.md` di root folder
2. ✅ Baca `FIXES_SUMMARY.md` untuk overview fixes
3. ✅ Eksplorasi codebase di `01-insecure/`
4. ✅ Test semua API endpoints
5. ✅ Identify vulnerabilities
6. ✅ Implement fixes dari folder `02-08`

---

## 📞 Support

Jika ada masalah saat instalasi:

1. Check error message dengan teliti
2. Baca section Troubleshooting di atas
3. Google error message

**Selamat! Setup environment sudah complete.** 🎉
