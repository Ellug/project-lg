import type { CharacterState } from "./CharacterState.js";
import { getCharacterDefinition } from "./registry.js";
import { loadCharacterState, loadRecentMessages, persistTurn } from "./characterRepository.js";
import { buildSystemPrompt, toClaudeMessages } from "./promptBuilder.js";
import { requestCharacterReply } from "./claudeClient.js";

export interface ChatTurnResult {
  reply: string;
  state: CharacterState;
}

// 캐릭터 정의(정적 데이터) + 상태/대화 내역(DB) + Claude 호출을 한데 묶는 조립 지점.
// 이 함수 자체는 상태를 갖지 않고, 인자로 받은 조각들을 순서대로 조합해 결과를 만든다.
export async function runChatTurn(
  uid: string,
  saveId: string,
  characterId: string,
  playerMessage: string
): Promise<ChatTurnResult> {
  const character = getCharacterDefinition(characterId);
  if (!character) {
    throw new Error(`알 수 없는 캐릭터: ${characterId}`);
  }

  const [state, history] = await Promise.all([
    loadCharacterState(uid, saveId, characterId, character.initialMood),
    loadRecentMessages(uid, saveId, characterId),
  ]);

  const systemPrompt = buildSystemPrompt(character, state);
  const claudeMessages = toClaudeMessages(history, playerMessage);
  const reply = await requestCharacterReply(systemPrompt, claudeMessages);

  const nextState: Omit<CharacterState, "updatedAt"> = {
    affinity: Math.max(0, Math.min(100, state.affinity + reply.affinityDelta)),
    mood: reply.mood,
    turnCount: state.turnCount + 1,
  };

  await persistTurn(uid, saveId, characterId, nextState, playerMessage, reply.text);

  return { reply: reply.text, state: { ...nextState, updatedAt: null } };
}
