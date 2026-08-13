import type { Timestamp } from "firebase-admin/firestore";
import type { Mood } from "./CharacterDefinition.js";

// 세이브 슬롯별로 저장되는, 캐릭터와의 관계 상태. 아네믹 도메인 모델 - 데이터만 있고
// 동작(메서드)은 없다. 이 값을 읽고 바꾸는 로직은 characterService.ts에 모여있다.
export interface CharacterState {
  affinity: number; // 0~100
  mood: Mood;
  turnCount: number;
  updatedAt: Timestamp | null;
}

export function defaultCharacterState(initialMood: Mood): CharacterState {
  return { affinity: 50, mood: initialMood, turnCount: 0, updatedAt: null };
}
