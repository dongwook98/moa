import { Prisma } from "@/generated/prisma/client";

/**
 * DB 고유 제약 위반(Prisma P2002)인지. 같은 이름 중복은 미리 조회하지 않고
 * 이 오류를 잡아 409 DUPLICATE_NAME으로 바꾼다(docs/CONVENTIONS.md §1.4).
 */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}
