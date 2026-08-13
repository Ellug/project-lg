import type { CharacterDefinition } from "./CharacterDefinition.js";
import type { CharacterState } from "./CharacterState.js";
import type { ChatMessage } from "./ChatMessage.js";

// 캐릭터 설정(정적) + 현재 상태(호감도/기분/턴 수) + 최근 대화 내역을 바탕으로
// Claude에게 보낼 system prompt를 만든다. "상태에 따라 대화 흐름이 바뀌는" 부분이 여기 모여있다 -
// 여기 말고 다른 곳(Cloud Function 진입점 등)은 이 프롬프트가 어떻게 구성되는지 몰라도 된다.
export function buildSystemPrompt(character: CharacterDefinition, state: CharacterState): string {
  const tone = character.moodTone[state.mood];
  const stage = describeRelationshipStage(state);

  return [
    `당신은 "${character.displayName}"이라는 캐릭터를 연기합니다.`,
    character.persona,
    `말투: ${character.speechStyle}`,
    `현재 기분: ${state.mood} (${tone})`,
    `현재 호감도: ${state.affinity}/100 - ${stage}`,
    `지금까지 이 플레이어와 나눈 대화 턴 수: ${state.turnCount}`,
    "",
    "플레이어의 마지막 메시지에 위 상태를 반영해 자연스럽게 응답하세요.",
    "응답은 2~3문장 이내로 짧게 하고, 반드시 respond_as_character 도구로만 답하세요.",
  ].join("\n");
}

// 호감도/턴 수를 관계 단계 서술로 변환한다. 이 서술 문장이 프롬프트에 들어가 실제 어투를 바꾼다.
function describeRelationshipStage(state: CharacterState): string {
  if (state.turnCount < 3) return "아직 서로 낯선 사이라 조심스럽게 대한다";
  if (state.affinity >= 80) return "이제 편하게 마음을 터놓는 가까운 사이";
  if (state.affinity >= 50) return "이름을 부를 정도로 친근한 사이";
  if (state.affinity <= 20) return "약간 서먹하고 거리감이 있는 사이";
  return "조금씩 서로를 알아가는 사이";
}

export function toClaudeMessages(
  history: ChatMessage[],
  playerMessage: string
): { role: "user" | "assistant"; content: string }[] {
  return [
    ...history.map((message) => ({
      role: message.role === "player" ? ("user" as const) : ("assistant" as const),
      content: message.text,
    })),
    { role: "user" as const, content: playerMessage },
  ];
}
