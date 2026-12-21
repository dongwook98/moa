-- CreateTable
CREATE TABLE "journals" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "category_id" UUID,
    "title" VARCHAR(200) NOT NULL DEFAULT '',
    "study_date" DATE NOT NULL,
    "duration_minutes" INTEGER,
    "understanding_level" SMALLINT,
    "content" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "journals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "color" VARCHAR(20) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tags" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_tags" (
    "journal_id" UUID NOT NULL,
    "tag_id" UUID NOT NULL,

    CONSTRAINT "journal_tags_pkey" PRIMARY KEY ("journal_id","tag_id")
);

-- CreateTable
CREATE TABLE "review_schedules" (
    "id" UUID NOT NULL,
    "journal_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "next_review_date" DATE NOT NULL,

    CONSTRAINT "review_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_sessions" (
    "id" UUID NOT NULL,
    "journal_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "reviewed_at" TIMESTAMPTZ(3) NOT NULL,
    "understanding_level" SMALLINT,
    "memo" TEXT,
    "next_review_date" DATE,

    CONSTRAINT "review_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "journals_user_id_study_date_idx" ON "journals"("user_id", "study_date" DESC);

-- CreateIndex
CREATE INDEX "journals_user_id_updated_at_idx" ON "journals"("user_id", "updated_at" DESC);

-- CreateIndex
CREATE INDEX "journals_user_id_category_id_study_date_idx" ON "journals"("user_id", "category_id", "study_date" DESC);

-- CreateIndex
CREATE INDEX "journal_tags_tag_id_idx" ON "journal_tags"("tag_id");

-- CreateIndex
CREATE UNIQUE INDEX "review_schedules_journal_id_key" ON "review_schedules"("journal_id");

-- CreateIndex
CREATE INDEX "review_schedules_user_id_next_review_date_idx" ON "review_schedules"("user_id", "next_review_date");

-- CreateIndex
CREATE INDEX "review_sessions_journal_id_reviewed_at_idx" ON "review_sessions"("journal_id", "reviewed_at" DESC);

-- CreateIndex
CREATE INDEX "review_sessions_user_id_reviewed_at_idx" ON "review_sessions"("user_id", "reviewed_at" DESC);

-- AddForeignKey
ALTER TABLE "journals" ADD CONSTRAINT "journals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journals" ADD CONSTRAINT "journals_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tags" ADD CONSTRAINT "tags_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_tags" ADD CONSTRAINT "journal_tags_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "journals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_tags" ADD CONSTRAINT "journal_tags_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_schedules" ADD CONSTRAINT "review_schedules_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "journals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_schedules" ADD CONSTRAINT "review_schedules_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_sessions" ADD CONSTRAINT "review_sessions_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "journals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_sessions" ADD CONSTRAINT "review_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ── Prisma 스키마로 표현할 수 없는 제약 (TECH_SPEC §3.3·§3.4) ──

-- 분야·태그 이름은 사용자별로 대소문자·앞뒤 공백을 무시하고 중복 불가
CREATE UNIQUE INDEX "categories_user_id_name_key" ON "categories" ("user_id", lower(trim("name")));
CREATE UNIQUE INDEX "tags_user_id_name_key" ON "tags" ("user_id", lower(trim("name")));

ALTER TABLE "journals"
  ADD CONSTRAINT "journals_duration_minutes_check" CHECK ("duration_minutes" IS NULL OR "duration_minutes" >= 0),
  ADD CONSTRAINT "journals_understanding_level_check" CHECK ("understanding_level" IS NULL OR "understanding_level" BETWEEN 1 AND 5);

ALTER TABLE "review_sessions"
  ADD CONSTRAINT "review_sessions_understanding_level_check" CHECK ("understanding_level" IS NULL OR "understanding_level" BETWEEN 1 AND 5);

ALTER TABLE "categories"
  ADD CONSTRAINT "categories_color_check" CHECK ("color" IN ('sage', 'peach', 'honey', 'sky', 'lavender', 'rose', 'teal', 'clay'));
