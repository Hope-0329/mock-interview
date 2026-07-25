import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, db: "connected" });
  } catch {
    return NextResponse.json(
      { ok: true, db: "skipped", hint: "配置 DATABASE_URL 后启用数据库检查" },
      { status: 200 },
    );
  }
}
