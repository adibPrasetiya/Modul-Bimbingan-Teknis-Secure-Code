// Database Seeder
// Populate database dengan sample data untuk testing

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Clear existing data
  console.log('🗑️  Clearing existing data...');
  await prisma.activityLog.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();

  // Hash password
  const passwordHash = await bcrypt.hash('password123', 10);

  // Create Admin User
  const admin = await prisma.user.create({
    data: {
      username: 'admin',
      email: 'admin@gov.go.id',
      password: passwordHash,
      fullName: 'Administrator',
      phone: '081234567890',
      nip: '199001012015031001',
      nik: '3273010101900001',
      department: 'IT',
      position: 'System Administrator',
      salary: 15000000,
      bankAccount: '1234567890',
      role: 'ADMIN',
      isActive: true,
      isVerified: true
    }
  });

  console.log('✅ Admin user created:', admin.username);

  // Create Regular Users
  const users = [];

  // Generate unique NIP & NIK untuk setiap user
  const userData = [
    { username: 'user1', nip: '199101012015031002', nik: '3273010101910002', dept: 'HR', pos: 'Officer' },
    { username: 'user2', nip: '199202022016031003', nik: '3273020202920003', dept: 'Finance', pos: 'Staff' },
    { username: 'user3', nip: '199303032017031004', nik: '3273030303930004', dept: 'HR', pos: 'Officer' },
    { username: 'user4', nip: '199404042018031005', nik: '3273040404940005', dept: 'Finance', pos: 'Staff' },
    { username: 'user5', nip: '199505052019031006', nik: '3273050505950006', dept: 'HR', pos: 'Officer' }
  ];

  for (let i = 0; i < userData.length; i++) {
    const data = userData[i];
    const userNum = i + 1;

    const user = await prisma.user.create({
      data: {
        username: data.username,
        email: `${data.username}@gov.go.id`,
        password: passwordHash,
        fullName: `User ${userNum}`,
        phone: `0812345678${userNum}${userNum}`,
        nip: data.nip,
        nik: data.nik,
        department: data.dept,
        position: data.pos,
        salary: 8000000 + (userNum * 500000),
        bankAccount: `987654321${userNum}`,
        role: 'USER',
        isActive: true,
        isVerified: userNum % 2 === 0
      }
    });

    users.push(user);
    console.log(`✅ User created: ${user.username}`);
  }

  // Create Guest User
  const guest = await prisma.user.create({
    data: {
      username: 'guest',
      email: 'guest@gov.go.id',
      password: passwordHash,
      fullName: 'Guest User',
      role: 'GUEST',
      isActive: true,
      isVerified: false
    }
  });

  console.log('✅ Guest user created:', guest.username);

  console.log('\n📊 Seeding Summary:');
  console.log('='.repeat(50));
  console.log(`👤 Total users created: ${users.length + 2}`);
  console.log(`👑 Admin: admin@gov.go.id`);
  console.log(`👥 Regular users: user1-user5@gov.go.id`);
  console.log(`👻 Guest: guest@gov.go.id`);
  console.log(`🔑 Default password: password123`);
  console.log('='.repeat(50));
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
