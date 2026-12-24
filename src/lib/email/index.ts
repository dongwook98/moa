import { createTransport, type Transporter } from "nodemailer";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

// 테스트에서 보낸 메일을 확인하기 위한 보관함. NODE_ENV=test에서만 채워진다.
export const testOutbox: EmailMessage[] = [];

let transporter: Transporter | null = null;

/**
 * 메일을 보낸다.
 * - SMTP_USER·SMTP_PASSWORD(Gmail 앱 비밀번호)가 모두 있으면 Gmail SMTP로 보낸다.
 * - 없으면 production에서는 오류, test에서는 testOutbox에 담고,
 *   development에서는 서버 콘솔에 링크가 담긴 본문을 출력한다(학습 기록 데이터는 메일에 없다). D42
 */
export async function sendEmail(message: EmailMessage): Promise<void> {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;

  if (!user || !pass) {
    if (process.env.NODE_ENV === "test") {
      testOutbox.push(message);
      return;
    }
    if (process.env.NODE_ENV === "production") {
      throw new Error("SMTP_USER or SMTP_PASSWORD is not set");
    }
    console.info(
      `[email:dev] to=${message.to} subject=${message.subject}\n${message.text}`,
    );
    return;
  }

  transporter ??= createTransport({ service: "gmail", auth: { user, pass } });
  // Gmail은 발신자를 인증한 계정 주소로 바꾸므로, 따로 없으면 계정 주소를 쓴다.
  const from = process.env.EMAIL_FROM || user;
  try {
    await transporter.sendMail({ from, ...message });
  } catch (error) {
    // SMTP 응답에는 수신 주소가 들어갈 수 있어 오류 코드만 남긴다.
    const code =
      error instanceof Error && "code" in error
        ? String(error.code)
        : "UNKNOWN";
    throw new Error(`SMTP send failed: ${code}`);
  }
}
