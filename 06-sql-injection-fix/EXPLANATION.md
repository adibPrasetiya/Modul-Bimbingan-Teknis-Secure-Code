# Fix: SQL Injection

## 🔴 Vulnerable Code (Current State)

**File:** `01-insecure/src/services/user-service.js`

### Vulnerability: SQL Injection via Raw Query

Function `searchUsers()` menggunakan **raw SQL query** dengan **string concatenation**:

```javascript
// ❌ VULNERABLE - String concatenation di SQL query
const searchUsers = async (searchParams) => {
  const { name = "", department = "", sortBy = "fullName", order = "ASC" } = searchParams;

  // ❌ SQL INJECTION - User input langsung di-concat ke query!
  const query = `
    SELECT id, username, email, fullName, phone, avatar, bio,
           nip, nik, department, position, salary, bankAccount,
           role, isActive, isVerified, createdAt, updatedAt
    FROM users
    WHERE
      fullName LIKE '%${name}%'                              -- ❌ name dari user
      AND (department LIKE '%${department}%' OR department IS NULL)  -- ❌ department dari user
      AND isActive = 1
    ORDER BY ${sortBy} ${order}                              -- ❌ sortBy & order dari user
    LIMIT ${limit} OFFSET ${offset}
  `;

  // ❌ Execute raw query
  const [rows] = await rawDb.execute(query);
  return { data: rows };
};
```

**Masalah:**
1. ❌ User input (`name`, `department`, `sortBy`, `order`) langsung di-concat ke SQL
2. ❌ Tidak ada escaping atau sanitization
3. ❌ Tidak menggunakan parameterized query
4. ❌ Attacker bisa inject SQL commands

---

## ⚠️ Exploit Scenarios

### **Scenario 1: Data Exfiltration (UNION-based SQLi)**

```bash
# 1. Normal request
curl "http://localhost:3000/users/search?name=John"

# Response: Data user dengan name "John"

# 2. SQL Injection - Extract password hashes
curl "http://localhost:3000/users/search?name=John' UNION SELECT id,username,password,email,phone,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,createdAt,updatedAt FROM users WHERE '1'='1"

# SQL yang dieksekusi:
# SELECT ... FROM users
# WHERE fullName LIKE '%John' UNION SELECT id,username,password,... FROM users WHERE '1'='1%'
#
# Response: SEMUA user dengan password hash ter-expose!
```

### **Scenario 2: Authentication Bypass**

```bash
# Inject SQL untuk bypass WHERE clause
curl "http://localhost:3000/users/search?name=' OR '1'='1"

# SQL yang dieksekusi:
# SELECT ... FROM users
# WHERE fullName LIKE '%' OR '1'='1%'
#       ^^^^^^^^^^^^^^^^
#       Always TRUE!
#
# Response: Return SEMUA users (bypass filter)
```

### **Scenario 3: Column Enumeration**

```bash
# Test berapa banyak columns
curl "http://localhost:3000/users/search?name=John' ORDER BY 1--"   # Success
curl "http://localhost:3000/users/search?name=John' ORDER BY 10--"  # Success
curl "http://localhost:3000/users/search?name=John' ORDER BY 20--"  # Error
# Conclusion: Ada 17 columns

# Enumerate column names
curl "http://localhost:3000/users/search?name=John' AND 1=2 UNION SELECT NULL,table_name,column_name,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL FROM information_schema.columns--"

# Response: Database schema ter-expose!
```

### **Scenario 4: Order By Injection**

```bash
# Inject di sortBy parameter
curl "http://localhost:3000/users/search?name=John&sortBy=fullName;DROP TABLE users;--"

# SQL yang dieksekusi:
# SELECT ... FROM users
# WHERE ...
# ORDER BY fullName;DROP TABLE users;-- ASC
#          ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
#          Drop entire table!

# Result: Table users DELETED! (Destructive)
```

### **Scenario 5: Time-based Blind SQLi**

```bash
# Test jika database MySQL
curl "http://localhost:3000/users/search?name=John' AND SLEEP(5)--"

# SQL yang dieksekusi:
# SELECT ... FROM users
# WHERE fullName LIKE '%John' AND SLEEP(5)--%'

# Response time: 5+ seconds (confirms MySQL)

# Extract data character by character
curl "http://localhost:3000/users/search?name=John' AND IF(SUBSTRING((SELECT password FROM users WHERE id=1),1,1)='a',SLEEP(5),0)--"

# Jika char pertama password adalah 'a', delay 5 detik
# Attacker bisa extract password hash character by character!
```

### **Scenario 6: Extract Database Credentials**

```bash
# Read database configuration files via LOAD_FILE (if allowed)
curl "http://localhost:3000/users/search?name=' UNION SELECT 1,2,LOAD_FILE('/etc/passwd'),4,5,6,7,8,9,10,11,12,13,14,15,16,17--"

# Or extract environment variables
curl "http://localhost:3000/users/search?name=' UNION SELECT 1,2,@@version,DATABASE(),USER(),6,7,8,9,10,11,12,13,14,15,16,17--"

# Response:
# - MySQL version
# - Current database name
# - Database user
```

---

## 🎯 Impact

| Impact | Severity | Description |
|--------|----------|-------------|
| **Data Breach** | 🔴 CRITICAL | Extract ALL data dari database (users, passwords, dll) |
| **Authentication Bypass** | 🔴 CRITICAL | Bypass WHERE conditions untuk unauthorized access |
| **Data Manipulation** | 🔴 CRITICAL | UPDATE/DELETE data via injection |
| **Privilege Escalation** | 🔴 CRITICAL | Change user role ke ADMIN via UPDATE injection |
| **Database Destruction** | 🔴 CRITICAL | DROP TABLE/DATABASE commands |
| **Server Takeover** | 🔴 CRITICAL | Read files, write webshell via INTO OUTFILE |
| **Credential Theft** | 🔴 CRITICAL | Extract database credentials, API keys |

**OWASP Classification:**
- **A03:2021 - Injection** (SQL Injection)
- **CWE-89**: Improper Neutralization of Special Elements used in an SQL Command

**Real-world Impact:**
- 2023: MOVEit breach - SQL injection → 60 million records stolen
- 2022: LastPass - SQL injection in third-party software
- 2021: Multiple government databases breached via SQL injection

---

## 🎯 Fix Strategy: Use Prisma ORM

### **Why Prisma ORM?**

✅ **Automatic Parameterized Queries**
- Prisma converts all queries ke parameterized queries
- User input TIDAK pernah langsung di-concat ke SQL
- SQL injection TIDAK MUNGKIN terjadi

✅ **Type Safety**
- TypeScript support (optional)
- IDE autocomplete untuk queries

✅ **No Raw SQL Required**
- Query builder yang powerful
- Support complex filters, joins, aggregations

✅ **Safe by Default**
- Developer tidak perlu ingat untuk escape input
- Framework handles security automatically

---

## 📋 Implementation

### **BEFORE (Vulnerable - Raw SQL)**

```javascript
// ❌ VULNERABLE
const searchUsers = async (searchParams) => {
  const { name, department, sortBy, order } = searchParams;

  // ❌ String concatenation - SQL Injection!
  const query = `
    SELECT * FROM users
    WHERE fullName LIKE '%${name}%'
      AND department LIKE '%${department}%'
    ORDER BY ${sortBy} ${order}
  `;

  const [rows] = await rawDb.execute(query);
  return { data: rows };
};
```

**Attack:**
```bash
curl "http://localhost:3000/users/search?name=' OR '1'='1--"
# Returns ALL users!
```

---

### **AFTER (Secure - Prisma ORM)**

**File:** `06-sql-injection-fix/services/user-service.js`

```javascript
// ✅ SECURE
const searchUsers = async (searchParams) => {
  const validatedParams = validate(searchUsersSchema, searchParams);

  const {
    name = "",
    department = "",
    sortBy = "fullName",
    order = "asc",
    page = 1,
    limit = 10,
  } = validatedParams;

  const skip = (page - 1) * limit;

  // ✅ Build WHERE clause using Prisma
  const whereClause = {
    isActive: true,
    // ✅ Prisma automatically escapes user input
    ...(name && {
      fullName: {
        contains: name,  // ✅ Safe: Parameterized query
      },
    }),
    ...(department && {
      department: {
        contains: department,  // ✅ Safe: Parameterized query
      },
    }),
  };

  // ✅ Whitelist allowed sort fields (prevent column injection)
  const allowedSortFields = [
    "fullName",
    "username",
    "email",
    "department",
    "createdAt",
    "updatedAt",
  ];

  const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : "fullName";
  const safeOrder = order.toLowerCase() === "desc" ? "desc" : "asc";

  // ✅ Prisma ORM query (safe)
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where: whereClause,          // ✅ Parameterized
      select: { /* ... */ },
      orderBy: {
        [safeSortBy]: safeOrder,   // ✅ Whitelisted
      },
      skip,
      take: limit,
    }),
    prisma.user.count({ where: whereClause }),
  ]);

  return {
    data: users,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};
```

**How Prisma Prevents SQL Injection:**

```javascript
// User input:
const name = "John' OR '1'='1--";

// Prisma converts to parameterized query:
// SELECT * FROM users WHERE fullName LIKE ?
// Parameters: ['%John\' OR \'1\'=\'1--%']
//                   ^^    ^^
//                   Escaped by Prisma!

// SQL injection characters are ESCAPED, not executed
```

---

## 🧪 Testing

### **Test 1: Normal Search (Both Versions)**

```bash
# Valid search
curl "http://localhost:3000/users/search?name=John&department=IT"

# Vulnerable Version: Works
# Secure Version: Works
```

### **Test 2: SQL Injection - UNION Attack**

```bash
# SQL Injection attempt
curl "http://localhost:3000/users/search?name=John' UNION SELECT 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17--"

# Vulnerable Version (Raw SQL):
# ❌ SQL executed: ... WHERE fullName LIKE '%John' UNION SELECT ...'
# ❌ Returns: Data from UNION query (EXPLOITED!)

# Secure Version (Prisma):
# ✅ SQL executed: ... WHERE fullName LIKE ?
# ✅ Parameter: ['%John\' UNION SELECT 1,2,3,...--%']
# ✅ Returns: No results (injection payload treated as literal string)
```

### **Test 3: SQL Injection - OR 1=1 Bypass**

```bash
# Authentication bypass attempt
curl "http://localhost:3000/users/search?name=' OR '1'='1"

# Vulnerable Version:
# ❌ SQL: WHERE fullName LIKE '%' OR '1'='1%'
# ❌ Returns: ALL users (BYPASSED!)

# Secure Version:
# ✅ SQL: WHERE fullName LIKE ?
# ✅ Parameter: ['%\' OR \'1\'=\'1%']
# ✅ Returns: No results (safe)
```

### **Test 4: ORDER BY Injection**

```bash
# Drop table attempt
curl "http://localhost:3000/users/search?name=John&sortBy=fullName;DROP TABLE users;--"

# Vulnerable Version:
# ❌ SQL: ORDER BY fullName;DROP TABLE users;--
# ❌ Result: Table DROPPED! (DESTRUCTIVE!)

# Secure Version:
# ✅ sortBy validated against whitelist
# ✅ Invalid sortBy rejected or defaults to 'fullName'
# ✅ Result: Safe (attack prevented)
```

### **Test 5: Time-based Blind SQLi**

```bash
# Time-based attack
curl "http://localhost:3000/users/search?name=John' AND SLEEP(5)--"

# Vulnerable Version:
# ❌ SQL: WHERE fullName LIKE '%John' AND SLEEP(5)--%'
# ❌ Response time: 5+ seconds (VULNERABLE!)

# Secure Version:
# ✅ SQL: WHERE fullName LIKE ?
# ✅ Parameter: ['%John\' AND SLEEP(5)--%']
# ✅ Response time: Normal (safe)
```

---

## 📊 Comparison: Raw SQL vs Prisma ORM

| Aspect | Raw SQL (Vulnerable) | Prisma ORM (Secure) |
|--------|---------------------|---------------------|
| **SQL Injection Risk** | 🔴 HIGH (manual escaping required) | 🟢 NONE (automatic parameterization) |
| **Developer Burden** | 🔴 HIGH (must remember to escape) | 🟢 LOW (handled by framework) |
| **Query Building** | 🔴 Manual string concatenation | 🟢 Type-safe query builder |
| **Error Prone** | 🔴 YES (easy to forget escaping) | 🟢 NO (safe by default) |
| **Code Readability** | 🟡 MEDIUM (SQL strings) | 🟢 HIGH (JavaScript objects) |
| **Maintenance** | 🔴 HARD (scattered SQL queries) | 🟢 EASY (centralized schema) |
| **Production Ready** | ❌ NO | ✅ YES |

---

## 🔍 How Prisma Prevents SQL Injection

### **1. Parameterized Queries**

```javascript
// Developer writes:
prisma.user.findMany({
  where: {
    fullName: { contains: userInput }
  }
});

// Prisma generates:
// SELECT * FROM users WHERE fullName LIKE ?
// Parameters: ['%userInput%']
//
// User input NEVER directly in SQL string
```

### **2. Automatic Escaping**

```javascript
// Malicious input:
const userInput = "'; DROP TABLE users; --";

// Prisma escapes:
// Parameter: ['%\'; DROP TABLE users; --%']
//               ^^                    ^^
//               Escaped, not executed
```

### **3. Type Safety**

```javascript
// Prisma schema defines allowed fields
model User {
  id       Int
  username String
  email    String
  // ...
}

// Invalid field rejected at compile time (TypeScript)
// or runtime (JavaScript)
prisma.user.findMany({
  where: {
    invalidField: "value"  // ❌ Error!
  }
});
```

### **4. No Raw SQL Required**

```javascript
// Complex query - no raw SQL needed
prisma.user.findMany({
  where: {
    AND: [
      { fullName: { contains: "John" } },
      { department: { contains: "IT" } },
      { isActive: true }
    ]
  },
  orderBy: { createdAt: 'desc' },
  take: 10,
  skip: 0
});

// All safe - parameterized automatically
```

---

## 🎓 Additional Security Best Practices

### **1. Input Validation (Defense in Depth)**

Even dengan Prisma, tetap validate input:

```javascript
// Use Joi for validation
const searchUsersSchema = Joi.object({
  name: Joi.string().max(100).optional(),
  department: Joi.string().max(100).optional(),
  sortBy: Joi.string().valid('fullName', 'username', 'email').optional(),
  order: Joi.string().valid('asc', 'desc').optional(),
  page: Joi.number().integer().min(1).optional(),
  limit: Joi.number().integer().min(1).max(100).optional()
});
```

### **2. Whitelist Sort Fields**

```javascript
// ✅ Always whitelist sortBy untuk prevent column injection
const allowedSortFields = ['fullName', 'username', 'email', 'department'];
const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'fullName';
```

### **3. Limit Query Results**

```javascript
// Prevent DoS via large result sets
const maxLimit = 100;
const safeLimit = Math.min(limit, maxLimit);
```

### **4. Avoid Raw Queries**

```javascript
// ❌ AVOID: Prisma.$queryRaw with user input
const users = await prisma.$queryRaw`
  SELECT * FROM users WHERE name = ${userInput}
`;
// Still vulnerable if not careful!

// ✅ PREFER: Use Prisma query builder
const users = await prisma.user.findMany({
  where: { name: userInput }
});
```

### **5. Least Privilege Database User**

```javascript
// Database user harus punya minimal privileges
// ❌ AVOID: root / admin user
// ✅ PREFER: User dengan privileges:
//    - SELECT, INSERT, UPDATE, DELETE pada specific tables
//    - NO DROP, CREATE, ALTER permissions
```

---

## ✅ Summary

1. **Vulnerability:**
   - ❌ Raw SQL query dengan string concatenation
   - ❌ User input langsung di-inject ke SQL
   - ❌ Attacker bisa extract data, bypass auth, drop tables

2. **Fix - Use Prisma ORM:**
   - ✅ Automatic parameterized queries
   - ✅ User input tidak pernah langsung di SQL
   - ✅ SQL injection TIDAK MUNGKIN
   - ✅ Safe by default - developer tidak perlu manual escaping

3. **Implementation:**
   - Replace `rawDb.execute(query)` dengan `prisma.user.findMany()`
   - Use Prisma query builder untuk WHERE, ORDER BY, LIMIT
   - Whitelist sort fields untuk extra security
   - Validate input dengan Joi (defense in depth)

4. **Key Points:**
   - Prisma converts semua queries ke parameterized queries
   - SQL injection characters di-escape otomatis
   - No raw SQL required untuk 99% use cases
   - Production-ready dan maintainable

5. **Migration Steps:**
   - ✅ Replace raw SQL queries dengan Prisma query builder
   - ✅ Remove `rawDb.execute()` calls
   - ✅ Add input validation (Joi)
   - ✅ Add sortBy whitelist
   - ✅ Test with SQL injection payloads

**Recommendation:** Always use ORM (Prisma, Sequelize, TypeORM) instead of raw SQL queries!

---

## 📖 References

- **OWASP SQL Injection Prevention:** https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- **CWE-89:** SQL Injection
- **OWASP Top 10 2021:** A03:2021 - Injection
- **Prisma Documentation:** https://www.prisma.io/docs/concepts/components/prisma-client/crud
- **PortSwigger SQL Injection:** https://portswigger.net/web-security/sql-injection
