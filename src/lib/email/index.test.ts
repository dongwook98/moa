import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.fn();
const createTransport = vi.fn(() => ({ sendMail }));

vi.mock("nodemailer", () => ({ createTransport }));

const message = {
  to: "someone@example.com",
  subject: "[moa] 비밀번호 재설정",
  text: "secret-link https://moa.test/reset?token=abc",
  html: "<p>secret-link</p>",
};

async function loadEmail() {
  vi.resetModules();
  return import("./index");
}

describe("sendEmail", () => {
  beforeEach(() => {
    sendMail.mockReset();
    createTransport.mockClear();
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("SMTP_PASSWORD", "");
    vi.stubEnv("EMAIL_FROM", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe("SMTP 키가 없을 때 (D42)", () => {
    it("test에서는 보관함에 담고 보내지 않는다", async () => {
      vi.stubEnv("NODE_ENV", "test");
      const { sendEmail, testOutbox } = await loadEmail();

      await sendEmail(message);

      expect(testOutbox).toEqual([message]);
      expect(createTransport).not.toHaveBeenCalled();
    });

    it("development에서는 콘솔에 본문을 출력한다", async () => {
      vi.stubEnv("NODE_ENV", "development");
      const info = vi.spyOn(console, "info").mockImplementation(() => {});
      const { sendEmail } = await loadEmail();

      await sendEmail(message);

      expect(info).toHaveBeenCalledWith(
        expect.stringContaining(message.text),
      );
      expect(createTransport).not.toHaveBeenCalled();
    });

    it("production에서는 발송 시점에 오류를 낸다", async () => {
      vi.stubEnv("NODE_ENV", "production");
      const { sendEmail } = await loadEmail();

      await expect(sendEmail(message)).rejects.toThrow(
        "SMTP_USER or SMTP_PASSWORD is not set",
      );
    });

    it("둘 중 하나만 있으면 키가 없는 것으로 본다", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("SMTP_USER", "moa.app@gmail.com");
      const { sendEmail } = await loadEmail();

      await expect(sendEmail(message)).rejects.toThrow("is not set");
      expect(createTransport).not.toHaveBeenCalled();
    });
  });

  describe("SMTP 키가 있을 때", () => {
    beforeEach(() => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("SMTP_USER", "moa.app@gmail.com");
      vi.stubEnv("SMTP_PASSWORD", "app-password");
    });

    it("Gmail SMTP로 보낸다", async () => {
      vi.stubEnv("EMAIL_FROM", "moa <moa.app@gmail.com>");
      sendMail.mockResolvedValue({});
      const { sendEmail } = await loadEmail();

      await sendEmail(message);

      expect(createTransport).toHaveBeenCalledWith({
        service: "gmail",
        auth: { user: "moa.app@gmail.com", pass: "app-password" },
      });
      expect(sendMail).toHaveBeenCalledWith({
        from: "moa <moa.app@gmail.com>",
        ...message,
      });
    });

    it("EMAIL_FROM이 없으면 SMTP_USER를 발신자로 쓴다", async () => {
      sendMail.mockResolvedValue({});
      const { sendEmail } = await loadEmail();

      await sendEmail(message);

      expect(sendMail).toHaveBeenCalledWith(
        expect.objectContaining({ from: "moa.app@gmail.com" }),
      );
    });

    it("발송 실패 오류에 수신 주소·본문을 남기지 않는다", async () => {
      sendMail.mockRejectedValue(
        Object.assign(
          new Error(`550 Recipient rejected: ${message.to} ${message.text}`),
          { code: "EENVELOPE" },
        ),
      );
      const { sendEmail } = await loadEmail();

      const error = await sendEmail(message).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(Error);
      const text = `${String(error)} ${JSON.stringify(error)} ${String((error as Error).cause)}`;
      expect(text).toContain("EENVELOPE");
      expect(text).not.toContain(message.to);
      expect(text).not.toContain("secret-link");
    });
  });
});
