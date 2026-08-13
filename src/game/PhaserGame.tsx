"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Phaser from "phaser";
import { createGameConfig } from "./config";
import { chatWithCharacter } from "@/lib/game/characterChat";

export function PhaserGame({ saveId, showIntro }: { saveId: string | null; showIntro: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const router = useRouter();
  const routerRef = useRef(router);
  const saveIdRef = useRef(saveId);

  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  useEffect(() => {
    saveIdRef.current = saveId;
  }, [saveId]);

  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    gameRef.current = new Phaser.Game(
      createGameConfig(containerRef.current, {
        onExitToTitle: () => routerRef.current.push("/title"),
        showIntro,
        sendChatMessage: async (characterId, message) => {
          const currentSaveId = saveIdRef.current;
          if (!currentSaveId) {
            throw new Error("저장 슬롯 정보가 없어 대화할 수 없습니다.");
          }
          const result = await chatWithCharacter(currentSaveId, characterId, message);
          return { text: result.reply, mood: result.state.mood, affinity: result.state.affinity };
        },
      })
    );

    return () => {
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
    // showIntro는 GameManager.start()가 씬 시작 시점에 딱 한 번만 읽으므로(마운트 시점 값이면
    // 충분), saveId/router처럼 ref로 최신값을 추적할 필요가 없다 - 의도적으로 마운트 1회만 실행.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={containerRef} className="h-full w-full" />;
}
