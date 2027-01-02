import { PrismaService } from '@nexoops/backend';

export default async function teardown() {
  const { adminUrl, name } = globalThis.__testDatabase;
  const admin = new PrismaService(adminUrl);
  try {
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  } finally {
    await admin.$disconnect();
  }
}
