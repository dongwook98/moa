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

const SIZES = { sm: 64, md: 96, lg: 128 } as const;

type MascotProps = {
  expression?: MascotExpression;
  size?: keyof typeof SIZES;
  /** 장식이면 비워둔다. 의미가 있을 때(오류 화면 등)만 설명을 넣는다. */
  alt?: string;
  className?: string;
  preload?: boolean;
  /** 화면 폭에 따라 보이거나 숨는 마스코트는 preload 대신 eager로 바로 불러온다. */
  loading?: "lazy" | "eager";
  /** "low"면 React가 서버 렌더링 중 preload를 자동으로 붙이지 않는다. 숨겨질 수 있는 eager 마스코트에 쓴다. */
  fetchPriority?: "high" | "low" | "auto";
};

export function Mascot({
  expression = "default",
  size = "md",
  alt = "",
  className,
  preload,
  loading,
  fetchPriority,
}: MascotProps) {
  const px = SIZES[size];
  return (
    <Image
      src={`/mascot/${expression}.webp`}
      width={px}
      height={px}
      alt={alt}
      preload={preload}
      loading={loading}
      fetchPriority={fetchPriority}
      className={cn("object-contain select-none", className)}
    />
  );
}
