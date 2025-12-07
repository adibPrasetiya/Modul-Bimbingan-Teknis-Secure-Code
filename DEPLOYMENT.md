# Deployment Guide - Profile Management API

Panduan lengkap untuk deployment aplikasi ke production server menggunakan Nginx sebagai reverse proxy.

---

## 📋 Table of Contents

1. [Git Workflow](#git-workflow)
2. [Server Setup](#server-setup)
3. [Nginx Configuration](#nginx-configuration)
4. [PM2 Process Manager](#pm2-process-manager)
5. [SSL/HTTPS Setup](#sslhttps-setup)
6. [Deployment Steps](#deployment-steps)
7. [Monitoring & Maintenance](#monitoring--maintenance)
8. [Troubleshooting](#troubleshooting)

---

## 🌿 Git Workflow

### **Branch Strategy**

```
main (production)
  ↑
staging (pre-production testing)
  ↑
develop (development)
  ↑
feature/* (feature branches)
```

### **1. Create Feature Branch**

```bash
# Clone repository
git clone https://github.com/username/dev-profile-manajemen-api.git
cd dev-profile-manajemen-api

# Create feature branch from develop
git checkout develop
git pull origin develop
git checkout -b feature/nama-fitur

# Work on your feature
# ... edit files ...

# Commit changes
git add .
git commit -m "feat: add new feature description"
```

### **2. Push Feature Branch**

```bash
# Push feature branch to remote
git push origin feature/nama-fitur

# Create Pull Request (PR) via GitHub/GitLab
# Request code review
# Wait for approval
```

### **3. Merge to Develop**

```bash
# After PR approved, merge to develop
git checkout develop
git pull origin develop
git merge feature/nama-fitur
git push origin develop

# Delete feature branch (optional)
git branch -d feature/nama-fitur
git push origin --delete feature/nama-fitur
```

### **4. Merge to Staging (Testing)**

```bash
# Merge develop to staging for pre-production testing
git checkout staging
git pull origin staging
git merge develop
git push origin staging

# Deploy to staging server
# Test thoroughly
```

### **5. Merge to Main (Production)**

```bash
# After staging tests pass, merge to main
git checkout main
git pull origin main
git merge staging

# Tag version
git tag -a v1.0.0 -m "Release version 1.0.0"
git push origin main --tags

# Deploy to production server
```

### **Commit Message Convention**

```bash
# Format: <type>: <description>

# Types:
feat:     # New feature
fix:      # Bug fix
docs:     # Documentation only
style:    # Code style (formatting, semicolons, etc)
refactor: # Code refactoring
test:     # Add/update tests
chore:    # Build process, dependencies

# Examples:
git commit -m "feat: add user authentication"
git commit -m "fix: resolve IDOR vulnerability in profile endpoint"
git commit -m "docs: update API documentation"
git commit -m "refactor: improve validation schema structure"
```

---

## 🖥️ Server Setup

### **Prerequisites**

```bash
# Ubuntu 22.04 LTS (recommended)

# 1. Update system
sudo apt update
sudo apt upgrade -y

# 2. Install Node.js (v18.x LTS)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version  # v18.x.x
npm --version   # 9.x.x

# 3. Install Nginx
sudo apt install -y nginx

# Verify Nginx
sudo systemctl status nginx

# 4. Install MySQL 8.x
sudo apt install -y mysql-server

# Secure MySQL installation
sudo mysql_secure_installation

# 5. Install PM2 (Process Manager)
sudo npm install -g pm2

# 6. Install Git
sudo apt install -y git
```

### **Create Application User**

```bash
# Create dedicated user for running app
sudo adduser appuser --disabled-password --gecos ""

# Add to sudo group (optional)
sudo usermod -aG sudo appuser

# Switch to app user
sudo su - appuser
```

### **Setup Application Directory**

```bash
# As appuser
cd /home/appuser

# Clone repository
git clone https://github.com/username/dev-profile-manajemen-api.git
cd dev-profile-manajemen-api

# Install dependencies
npm install --production

# Setup environment
cp .env.example .env
nano .env
```

### **Environment Variables (.env)**

```bash
# Database
DATABASE_URL="mysql://username:password@localhost:3306/profile_db"

# JWT
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"
JWT_EXPIRES_IN="24h"

# Server
NODE_ENV="production"
PORT=3000

# Logging
LOG_LEVEL="info"

# CORS (optional)
ALLOWED_ORIGINS="https://yourdomain.com,https://www.yourdomain.com"
```

### **Database Setup**

```bash
# Login to MySQL
sudo mysql -u root -p

# Create database
CREATE DATABASE profile_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# Create user
CREATE USER 'appuser'@'localhost' IDENTIFIED BY 'strong_password_here';

# Grant privileges
GRANT ALL PRIVILEGES ON profile_db.* TO 'appuser'@'localhost';
FLUSH PRIVILEGES;
EXIT;

# Run Prisma migrations
npx prisma migrate deploy

# Seed database (optional)
npx prisma db seed
```

---

## 🔧 Nginx Configuration

### **1. Create Nginx Config File**

```bash
sudo nano /etc/nginx/sites-available/profile-api
```

**Basic Configuration (HTTP):**

```nginx
# /etc/nginx/sites-available/profile-api

server {
    listen 80;
    listen [::]:80;

    server_name api.yourdomain.com;

    # Logging
    access_log /var/log/nginx/profile-api-access.log;
    error_log /var/log/nginx/profile-api-error.log;

    # Reverse proxy to Node.js app
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;

        # Proxy headers
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Disable cache for API
        proxy_cache_bypass $http_upgrade;

        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Health check endpoint (optional)
    location /health {
        proxy_pass http://localhost:3000/health;
        access_log off;
    }

    # Rate limiting (optional)
    limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;
    limit_req zone=api_limit burst=20 nodelay;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
}
```

### **2. Enable Site**

```bash
# Create symbolic link
sudo ln -s /etc/nginx/sites-available/profile-api /etc/nginx/sites-enabled/

# Test configuration
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx
```

### **3. Advanced Configuration (with Rate Limiting & Security)**

```nginx
# /etc/nginx/sites-available/profile-api

# Rate limiting zones
limit_req_zone $binary_remote_addr zone=login_limit:10m rate=5r/m;
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=100r/m;

# Upstream configuration (for load balancing)
upstream nodejs_backend {
    least_conn;
    server localhost:3000 weight=1 max_fails=3 fail_timeout=30s;
    # server localhost:3001 weight=1 max_fails=3 fail_timeout=30s;  # Multiple instances
    keepalive 64;
}

server {
    listen 80;
    listen [::]:80;
    server_name api.yourdomain.com;

    # Force HTTPS redirect
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name api.yourdomain.com;

    # SSL certificates (akan di-setup dengan Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.yourdomain.com/privkey.pem;

    # SSL configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;

    # Logging
    access_log /var/log/nginx/profile-api-access.log;
    error_log /var/log/nginx/profile-api-error.log;

    # Max body size (for file uploads)
    client_max_body_size 10M;

    # API endpoints
    location / {
        # General API rate limit
        limit_req zone=api_limit burst=20 nodelay;

        proxy_pass http://nodejs_backend;
        proxy_http_version 1.1;

        # Proxy headers
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_cache_bypass $http_upgrade;

        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Login endpoint - stricter rate limit
    location /auth/login {
        limit_req zone=login_limit burst=3 nodelay;

        proxy_pass http://nodejs_backend;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Static files (uploads)
    location /uploads {
        alias /home/appuser/dev-profile-manajemen-api/uploads;

        # Security headers for uploads
        add_header X-Content-Type-Options "nosniff" always;
        add_header Content-Security-Policy "default-src 'none'" always;

        # Cache uploaded files
        expires 7d;
        add_header Cache-Control "public, immutable";
    }

    # Health check (no rate limit)
    location /health {
        proxy_pass http://nodejs_backend/health;
        access_log off;
    }

    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Disable Nginx version in headers
    server_tokens off;
}
```

---

## 🔄 PM2 Process Manager

### **1. Create PM2 Ecosystem File**

```bash
nano ecosystem.config.js
```

```javascript
// ecosystem.config.js

module.exports = {
  apps: [{
    name: 'profile-api',
    script: './01-insecure/src/index.js',  // Main entry point
    instances: 'max',  // Use all CPU cores
    exec_mode: 'cluster',

    // Environment variables
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },

    // Logging
    error_file: './logs/pm2-error.log',
    out_file: './logs/pm2-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',

    // Auto restart
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',

    // Graceful shutdown
    kill_timeout: 5000,
    wait_ready: true,
    listen_timeout: 10000
  }]
};
```

### **2. Start Application with PM2**

```bash
# Start app
pm2 start ecosystem.config.js

# View status
pm2 status

# View logs
pm2 logs profile-api

# Monitor
pm2 monit
```

### **3. PM2 Startup Script**

```bash
# Generate startup script
pm2 startup

# Follow the command output, usually:
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u appuser --hp /home/appuser

# Save PM2 process list
pm2 save

# Now PM2 will auto-start on server reboot
```

### **4. PM2 Useful Commands**

```bash
# Restart app
pm2 restart profile-api

# Stop app
pm2 stop profile-api

# Delete app from PM2
pm2 delete profile-api

# Reload app (zero-downtime)
pm2 reload profile-api

# View logs
pm2 logs profile-api --lines 100

# Clear logs
pm2 flush

# List all processes
pm2 list

# Monitor CPU/Memory
pm2 monit
```

---

## 🔐 SSL/HTTPS Setup

### **Install Certbot (Let's Encrypt)**

```bash
# Install Certbot
sudo apt install -y certbot python3-certbot-nginx

# Obtain SSL certificate
sudo certbot --nginx -d api.yourdomain.com

# Follow prompts:
# - Enter email
# - Agree to terms
# - Choose redirect option (2 - redirect HTTP to HTTPS)

# Test auto-renewal
sudo certbot renew --dry-run

# Certbot will auto-renew certificates before expiry
```

### **Manual SSL Certificate Renewal**

```bash
# Renew certificates
sudo certbot renew

# Reload Nginx
sudo systemctl reload nginx
```

---

## 🚀 Deployment Steps

### **Full Deployment Workflow**

#### **1. Development → Staging**

```bash
# On local machine
git checkout develop
git pull origin develop

# Make changes
# ... edit files ...

# Commit and push
git add .
git commit -m "feat: new feature"
git push origin develop

# Merge to staging
git checkout staging
git pull origin staging
git merge develop
git push origin staging
```

#### **2. Deploy to Staging Server**

```bash
# SSH to staging server
ssh appuser@staging.yourdomain.com

# Navigate to app directory
cd /home/appuser/dev-profile-manajemen-api

# Pull latest code
git fetch origin
git checkout staging
git pull origin staging

# Install dependencies (if package.json changed)
npm install --production

# Run database migrations (if schema changed)
npx prisma migrate deploy

# Restart application
pm2 reload profile-api

# Check logs
pm2 logs profile-api --lines 50

# Test
curl http://localhost:3000/health
```

#### **3. Staging → Production**

```bash
# On local machine, after staging tests pass
git checkout main
git pull origin main
git merge staging

# Tag release
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin main --tags
```

#### **4. Deploy to Production Server**

```bash
# SSH to production server
ssh appuser@api.yourdomain.com

# Navigate to app directory
cd /home/appuser/dev-profile-manajemen-api

# Backup database (IMPORTANT!)
mysqldump -u appuser -p profile_db > backup-$(date +%Y%m%d-%H%M%S).sql

# Pull latest code
git fetch origin
git checkout main
git pull origin main

# Install dependencies
npm install --production

# Run database migrations
npx prisma migrate deploy

# Restart application with zero-downtime
pm2 reload profile-api

# Monitor logs
pm2 logs profile-api --lines 100

# Test health endpoint
curl https://api.yourdomain.com/health

# Test API
curl https://api.yourdomain.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"password"}'
```

### **Rollback Procedure**

```bash
# If deployment fails, rollback

# 1. Rollback code to previous tag
git tag  # List tags
git checkout v0.9.9  # Previous version

# 2. Restore database backup
mysql -u appuser -p profile_db < backup-20240115-120000.sql

# 3. Restart application
pm2 reload profile-api

# 4. Verify
curl https://api.yourdomain.com/health
```

---

## 📊 Monitoring & Maintenance

### **1. Log Management**

```bash
# PM2 logs
pm2 logs profile-api

# Nginx access logs
sudo tail -f /var/log/nginx/profile-api-access.log

# Nginx error logs
sudo tail -f /var/log/nginx/profile-api-error.log

# Application logs (if using file logger)
tail -f /home/appuser/dev-profile-manajemen-api/logs/app.log
```

### **2. Performance Monitoring**

```bash
# PM2 monitoring
pm2 monit

# System resources
htop

# Disk usage
df -h

# Database connections
mysql -u root -p -e "SHOW PROCESSLIST;"
```

### **3. Automated Monitoring (Optional)**

**Install PM2 monitoring tools:**

```bash
# PM2 Plus (free tier available)
pm2 link <secret> <public>

# Or use external monitoring:
# - New Relic
# - DataDog
# - Sentry (for error tracking)
```

### **4. Database Backup Automation**

Create backup script:

```bash
nano /home/appuser/backup-db.sh
```

```bash
#!/bin/bash

# Database backup script

BACKUP_DIR="/home/appuser/backups"
DATE=$(date +%Y%m%d-%H%M%S)
DB_NAME="profile_db"
DB_USER="appuser"

# Create backup directory
mkdir -p $BACKUP_DIR

# Backup database
mysqldump -u $DB_USER -p${DB_PASSWORD} $DB_NAME | gzip > $BACKUP_DIR/backup-$DATE.sql.gz

# Keep only last 7 days of backups
find $BACKUP_DIR -name "backup-*.sql.gz" -mtime +7 -delete

echo "Backup completed: backup-$DATE.sql.gz"
```

Setup cron job:

```bash
# Make script executable
chmod +x /home/appuser/backup-db.sh

# Add to crontab
crontab -e

# Add line (backup daily at 2 AM)
0 2 * * * /home/appuser/backup-db.sh >> /home/appuser/backup.log 2>&1
```

---

## 🔧 Troubleshooting

### **Application Not Starting**

```bash
# Check PM2 logs
pm2 logs profile-api --err --lines 50

# Check if port is already in use
sudo netstat -tlnp | grep :3000

# Kill process on port 3000
sudo kill -9 $(sudo lsof -t -i:3000)

# Check environment variables
pm2 show profile-api

# Restart with fresh logs
pm2 delete profile-api
pm2 start ecosystem.config.js
```

### **502 Bad Gateway (Nginx)**

```bash
# Check if Node.js app is running
pm2 status

# Check Nginx error logs
sudo tail -f /var/log/nginx/error.log

# Test Nginx configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx

# Check if app is listening on correct port
curl http://localhost:3000/health
```

### **Database Connection Issues**

```bash
# Test database connection
mysql -u appuser -p profile_db

# Check if MySQL is running
sudo systemctl status mysql

# Check DATABASE_URL in .env
cat .env | grep DATABASE_URL

# Test connection with Prisma
npx prisma studio
```

### **High CPU/Memory Usage**

```bash
# Monitor processes
pm2 monit

# Check which process is consuming resources
htop

# Restart app
pm2 reload profile-api

# Reduce PM2 instances if needed
pm2 scale profile-api 2  # Run only 2 instances
```

### **SSL Certificate Issues**

```bash
# Check certificate expiry
sudo certbot certificates

# Renew certificate manually
sudo certbot renew

# Test HTTPS
curl -I https://api.yourdomain.com
```

---

## 📝 Checklist Deployment

### **Pre-Deployment**

- [ ] Code reviewed and approved
- [ ] All tests passing
- [ ] Database migrations tested
- [ ] Environment variables configured
- [ ] SSL certificate valid
- [ ] Backup database
- [ ] Notify team about deployment

### **Deployment**

- [ ] Pull latest code
- [ ] Install dependencies
- [ ] Run database migrations
- [ ] Reload application (PM2)
- [ ] Check application logs
- [ ] Test health endpoint
- [ ] Test critical API endpoints

### **Post-Deployment**

- [ ] Monitor logs for errors
- [ ] Monitor server resources
- [ ] Test all major features
- [ ] Verify database integrity
- [ ] Update documentation
- [ ] Notify team deployment complete

---

## 🆘 Emergency Contacts

```
Server Issues: sysadmin@yourdomain.com
Database Issues: dba@yourdomain.com
Application Issues: dev-team@yourdomain.com

On-call rotation: See Pagerduty/Opsgenie
```

---

## 📚 Additional Resources

- **PM2 Documentation:** https://pm2.keymetrics.io/docs/
- **Nginx Documentation:** https://nginx.org/en/docs/
- **Let's Encrypt:** https://letsencrypt.org/
- **Prisma Deployment:** https://www.prisma.io/docs/guides/deployment
- **Node.js Best Practices:** https://github.com/goldbergyoni/nodebestpractices
