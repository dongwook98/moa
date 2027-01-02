import { vi } from "vitest";

/**
 * setup.ts가 nodemailer를 이 함수로 바꾼다. 통합 테스트는 실제 SMTP에 연결하지 않는다.
 * 기본은 성공이고, 테스트가 SMTP_USER·SMTP_PASSWORD를 넣고 동작을 바꿔 발송 실패를 흉내 낸다.
 */
export const smtpSendMail = vi.fn(() => Promise.resolve({}));
