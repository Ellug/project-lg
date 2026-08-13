import Anthropic from "@anthropic-ai/sdk";
import { defineSecret } from "firebase-functions/params";
import type { Mood } from "./CharacterDefinition.js";

// Cloud Functions 시크릿으로 관리 (배포 전 `firebase functions:secrets:set ANTHROPIC_API_KEY` 필요).
export const anthropicApiKey = defineSecret("ANTHROPIC_API_KEY");

export interface CharacterReply {
  text: string;
  affinityDelta: number;
  mood: Mood;
}

// 대사 텍스트 + 호감도 변화량 + 기분을 한 번에 구조화된 형태로 받기 위한 도구.
// tool_choice로 이 도구 호출을 강제해서, 자유 텍스트를 파싱하는 대신 항상 이 스키마로 응답받는다.
const RESPOND_TOOL: Anthropic.Tool = {
  name: "respond_as_character",
  description:
    "캐릭터로서 플레이어에게 응답한다. 대사와 함께, 이번 대화 한 턴이 호감도/기분에 미친 영향을 구조화된 값으로 보고한다.",
  input_schema: {
    type: "object",
    properties: {
      text: { type: "string", description: "캐릭터가 플레이어에게 하는 대사" },
      affinityDelta: {
        type: "integer",
        description: "이번 대화 한 턴으로 인한 호감도 변화량. -5 ~ 5 사이 정수.",
      },
      mood: {
        type: "string",
        enum: ["cold", "neutral", "warm", "affectionate"],
        description: "이번 대화 이후 캐릭터의 기분",
      },
    },
    required: ["text", "affinityDelta", "mood"],
  },
};

export async function requestCharacterReply(
  systemPrompt: string,
  messages: { role: "user" | "assistant"; content: string }[]
): Promise<CharacterReply> {
  const client = new Anthropic({ apiKey: anthropicApiKey.value() });

  const response = await client.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 1024,
    system: systemPrompt,
    messages,
    tools: [RESPOND_TOOL],
    tool_choice: { type: "tool", name: "respond_as_character" },
  });

  const toolUse = response.content.find(
    (block): block is Anthropic.ToolUseBlock => block.type === "tool_use"
  );
  if (!toolUse) {
    throw new Error("Claude 응답에 respond_as_character 도구 호출이 없습니다.");
  }

  const input = toolUse.input as { text: string; affinityDelta: number; mood: Mood };
  const clampedDelta = Math.max(-5, Math.min(5, Math.round(input.affinityDelta)));

  return { text: input.text, affinityDelta: clampedDelta, mood: input.mood };
}
