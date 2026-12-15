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
    url: process.env.DATABASE_URL,
  },
});
