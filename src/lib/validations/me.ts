import { z } from "zod";

/** 계정 입력 검증. 클라이언트 폼과 Route Handler가 같은 스키마를 쓴다(docs/API.md §10). */

export const NAME_MAX_LENGTH = 30;

export const nameInputSchema = z.object({
  name: z
    .string({ error: "이름을 입력해 주세요." })
    .trim()
    .min(1, "이름을 입력해 주세요.")
    .max(NAME_MAX_LENGTH, `이름은 ${NAME_MAX_LENGTH}자 이하로 입력해 주세요.`),
});

export type NameInput = z.infer<typeof nameInputSchema>;

export const deleteAccountInputSchema = z.object({
  confirmEmail: z.string({ error: "이메일을 입력해 주세요." }),
});

export type DeleteAccountInput = z.infer<typeof deleteAccountInputSchema>;

/** 확인용 이메일 비교. 가입 이메일은 소문자로 저장되므로 공백·대소문자를 무시한다. */
export function isSameEmail(input: string, email: string) {
  return input.trim().toLowerCase() === email.toLowerCase();
}
