"use client";

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { RequireAuth } from "@/components/RequireAuth";

const PhaserGame = dynamic(
  () => import("@/game/PhaserGame").then((mod) => mod.PhaserGame),
  { ssr: false }
);

function GameCanvas() {
  const searchParams = useSearchParams();
  const saveId = searchParams.get("save");
  // "새 게임"에서만 붙는 쿼리 파라미터 - 프롤로그를 재생할지 여부를 결정한다.
  const showIntro = searchParams.get("intro") === "1";

  return (
    <div className="h-screen w-screen overflow-hidden bg-black">
      <PhaserGame saveId={saveId} showIntro={showIntro} />
    </div>
  );
}

export default function GamePage() {
  return (
    <RequireAuth>
      <Suspense fallback={null}>
        <GameCanvas />
      </Suspense>
    </RequireAuth>
  );
}
