-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- AlterTable
ALTER TABLE "journals" ADD COLUMN     "content_text" TEXT NOT NULL DEFAULT '';

-- CreateIndex
CREATE INDEX "journals_title_idx" ON "journals" USING GIN ("title" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "journals_content_text_idx" ON "journals" USING GIN ("content_text" gin_trgm_ops);
