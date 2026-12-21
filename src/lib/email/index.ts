import { Resend } from "resend";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

// 테스트에서 보낸 메일을 확인하기 위한 보관함. NODE_ENV=test에서만 채워진다.
export const testOutbox: EmailMessage[] = [];

let resend: Resend | null = null;

/**
 * 메일을 보낸다.
 * - RESEND_API_KEY가 있으면 Resend로 보낸다.
 * - 없으면 production에서는 오류, test에서는 testOutbox에 담고,
 *   development에서는 서버 콘솔에 링크가 담긴 본문을 출력한다(학습 기록 데이터는 메일에 없다).
 */
export async function sendEmail(message: EmailMessage): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    if (process.env.NODE_ENV === "test") {
      testOutbox.push(message);
      return;
    }
    if (process.env.NODE_ENV === "production") {
      throw new Error("RESEND_API_KEY is not set");
    }
    console.info(
      `[email:dev] to=${message.to} subject=${message.subject}\n${message.text}`,
    );
    return;
  }

  resend ??= new Resend(apiKey);
  const from = process.env.EMAIL_FROM;
  if (!from) {
    throw new Error("EMAIL_FROM is not set");
  }
  const { error } = await resend.emails.send({ from, ...message });
  if (error) {
    // 수신 주소·본문은 남기지 않는다.
    throw new Error(`Resend failed: ${error.name}`);
  }
}
