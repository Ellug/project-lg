"use client";

import dynamic from "next/dynamic";
import { RequireAuth } from "@/components/RequireAuth";

const PhaserGame = dynamic(
  () => import("@/game/PhaserGame").then((mod) => mod.PhaserGame),
  { ssr: false }
);

export default function GamePage() {
  return (
    <RequireAuth>
      <div className="h-screen w-screen overflow-hidden bg-black">
        <PhaserGame />
      </div>
    </RequireAuth>
  );
}
