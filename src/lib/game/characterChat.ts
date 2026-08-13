import { httpsCallable } from "firebase/functions";
import { getFirebaseFunctions } from "@/lib/firebase/client";

export interface CharacterChatState {
  affinity: number;
  mood: string;
  turnCount: number;
}

export interface CharacterChatResponse {
  reply: string;
  state: CharacterChatState;
}

// functions/src/index.ts의 chatWithCharacter 콜러블을 감싼 얇은 래퍼.
// 인증(uid)은 서버가 request.auth에서 직접 검증하므로 여기서 넘기지 않는다.
export async function chatWithCharacter(
  saveId: string,
  characterId: string,
  message: string
): Promise<CharacterChatResponse> {
  const callable = httpsCallable<
    { saveId: string; characterId: string; message: string },
    CharacterChatResponse
  >(getFirebaseFunctions(), "chatWithCharacter");

  const result = await callable({ saveId, characterId, message });
  return result.data;
}
