import type { CharacterDefinition } from "./CharacterDefinition.js";
import { LIBRARIAN } from "./librarian.js";

// 캐릭터 ScriptableObject들을 모아두는 조회 테이블 (유니티의 에셋 데이터베이스에 대응).
// 새 캐릭터를 추가할 땐 데이터 파일을 하나 만들고 여기 한 줄만 등록하면 된다.
const REGISTRY: Record<string, CharacterDefinition> = {
  [LIBRARIAN.id]: LIBRARIAN,
};

export function getCharacterDefinition(characterId: string): CharacterDefinition | null {
  return REGISTRY[characterId] ?? null;
}
