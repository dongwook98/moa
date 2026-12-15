import type { EmailMessage } from ".";

function layout(title: string, body: string, actionLabel: string, url: string) {
  // 메일 클라이언트는 CSS 변수를 지원하지 않아 라이트 UI 토큰 값(canvas, paper, text, text-muted, action)을 인라인으로 쓴다.
  return `<!doctype html>
<html lang="ko"><body style="margin:0;padding:32px 16px;background:#FBF8F2;font-family:'Pretendard',-apple-system,sans-serif;color:#493F36">
<div style="max-width:480px;margin:0 auto;background:#FFFEFB;border-radius:20px;padding:32px">
<h1 style="margin:0 0 16px;font-size:20px">${title}</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:1.6">${body}</p>
<a href="${url}" style="display:inline-block;background:#6B795E;color:#FFFFFF;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:14px">${actionLabel}</a>
<p style="margin:24px 0 0;font-size:13px;color:#746A5F">버튼이 열리지 않으면 이 주소를 붙여 넣어 주세요.<br>${url}</p>
</div></body></html>`;
}

export function resetPasswordEmail(to: string, url: string): EmailMessage {
  const title = "비밀번호를 다시 설정해 주세요";
  const body =
    "아래 버튼을 눌러 새 비밀번호를 정해 주세요. 링크는 1시간 동안 쓸 수 있어요. 요청하지 않았다면 이 메일은 무시해도 괜찮아요.";
  return {
    to,
    subject: "[moa] 비밀번호 재설정",
    text: `${title}\n\n${body}\n\n${url}`,
    html: layout(title, body, "새 비밀번호 정하기", url),
  };
}

export function verifyEmailEmail(to: string, url: string): EmailMessage {
  const title = "이메일 주소를 확인해 주세요";
  const body =
    "moa에 가입해 주셔서 고마워요. 아래 버튼을 눌러 이메일 주소를 확인해 주세요.";
  return {
    to,
    subject: "[moa] 이메일 주소 확인",
    text: `${title}\n\n${body}\n\n${url}`,
    html: layout(title, body, "이메일 확인하기", url),
  };
}
