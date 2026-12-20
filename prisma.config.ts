import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // generate는 DB 없이도 돌아야 해서(CI·postinstall) env() 대신 그대로 넘긴다.
    // 마이그레이션은 풀러를 거치지 않는 연결로 한다. Neon 통합이 DATABASE_URL_UNPOOLED를 넣는다(D81).
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
  },
});
