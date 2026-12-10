import { Mascot } from "@/components/mascot/mascot";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <Mascot size="lg" preload />
      <div className="flex flex-col gap-3">
        <h1 className="text-[36px] leading-[1.3] font-bold tracking-tight">
          moa
        </h1>
        <p className="text-text-muted">작은 배움이 모여 나만의 성장이 돼요</p>
      </div>
    </main>
  );
}
