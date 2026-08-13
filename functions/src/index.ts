import { setGlobalOptions } from "firebase-functions/v2";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { initializeApp } from "firebase-admin/app";
import { anthropicApiKey } from "./characters/claudeClient.js";
import { runChatTurn } from "./characters/characterService.js";

initializeApp();

setGlobalOptions({ maxInstances: 10 });

export const ping = onCall((request) => {
  return { ok: true, uid: request.auth?.uid ?? null };
});

interface ChatWithCharacterRequest {
  saveId?: string;
  characterId?: string;
  message?: string;
}

// 클라이언트(Phaser ChatDialog)가 부르는 진입점. 캐릭터 설정값/DB 조회/Claude 호출/DB 반영을
// 전부 characterService에 위임하고, 여기는 인증 확인과 입력 검증만 담당한다.
export const chatWithCharacter = onCall(
  { secrets: [anthropicApiKey] },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "로그인이 필요합니다.");
    }

    const { saveId, characterId, message } = request.data as ChatWithCharacterRequest;
    if (!saveId || !characterId || !message?.trim()) {
      throw new HttpsError("invalid-argument", "saveId, characterId, message가 필요합니다.");
    }

    try {
      return await runChatTurn(request.auth.uid, saveId, characterId, message.trim());
    } catch (error) {
      console.error("chatWithCharacter failed", error);
      throw new HttpsError("internal", "캐릭터 응답을 가져오지 못했습니다.");
    }
  }
);
