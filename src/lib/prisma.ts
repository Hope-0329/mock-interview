import { PrismaClient } from "@prisma/client";

/**
 * Prisma 全局单例 — 避免 Next.js dev 热重载创建多个数据库连接
 * @see https://www.prisma.io/docs/guides/database/troubleshooting#avoid-multiple-instances
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  return new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
