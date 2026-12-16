import { createCn } from "cn/config";

/**
 * globals.css의 글자·폭 토큰을 알려 줘야 `cn("text-body text-text-muted")`에서
 * 글자 크기(text-body)가 글자 색(text-text-muted)과 겹친다고 보고 지워지지 않는다.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "hero",
            "title",
            "section",
            "card-title",
            "body",
            "caption",
            "micro",
            "editor",
          ],
        },
      ],
      "max-w": [{ "max-w": ["narrow", "default", "wide"] }],
    },
  },
});
