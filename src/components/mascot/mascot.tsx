import Image from "next/image";
import { cn } from "@/lib/utils";

/** docs/DESIGN.md §6.4의 표정 8종 */
export type MascotExpression =
  | "default"
  | "studying"
  | "resting"
  | "celebrating"
  | "happy"
  | "proud"
  | "surprised"
  | "idea";

/** 실제 에셋이 있는 표정. 나머지는 default로 대체한다(D30). */
const AVAILABLE_EXPRESSIONS: ReadonlySet<MascotExpression> = new Set([
  "default",
]);

const SIZES = { sm: 64, md: 96, lg: 128 } as const;

type MascotProps = {
  expression?: MascotExpression;
  size?: keyof typeof SIZES;
  /** 장식이면 비워둔다. 의미가 있을 때(오류 화면 등)만 설명을 넣는다. */
  alt?: string;
  className?: string;
  preload?: boolean;
};

export function Mascot({
  expression = "default",
  size = "md",
  alt = "",
  className,
  preload,
}: MascotProps) {
  const file = AVAILABLE_EXPRESSIONS.has(expression) ? expression : "default";
  const px = SIZES[size];
  return (
    <Image
      src={`/mascot/${file}.png`}
      width={px}
      height={px}
      alt={alt}
      preload={preload}
      className={cn("object-contain select-none", className)}
    />
  );
}
