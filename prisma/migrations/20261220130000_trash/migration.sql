-- AlterTable
ALTER TABLE "journals" ADD COLUMN     "deleted_at" TIMESTAMPTZ(3);

-- CreateIndex
CREATE INDEX "journals_user_id_deleted_at_idx" ON "journals"("user_id", "deleted_at");
