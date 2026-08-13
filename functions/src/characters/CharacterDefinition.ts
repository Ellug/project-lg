export type Mood = "cold" | "neutral" | "warm" | "affectionate";

// 유니티의 ScriptableObject에 대응하는 정적 설정값. 로직을 전혀 갖지 않는 순수 데이터이며,
// 캐릭터를 늘릴 땐 이 인터페이스를 구현하는 데이터 파일을 하나 더 만들고 registry.ts에 등록하면 된다.
export interface CharacterDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly persona: string;
  readonly speechStyle: string;
  readonly initialMood: Mood;
  readonly moodTone: Record<Mood, string>;
}
