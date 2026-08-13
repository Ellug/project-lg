import type { Timestamp } from "firebase-admin/firestore";

export type ChatRole = "player" | "character";

// 대화 내역 한 줄. 이것도 순수 데이터 - Firestore 서브컬렉션 문서와 1:1로 대응한다.
export interface ChatMessage {
  role: ChatRole;
  text: string;
  createdAt: Timestamp | null;
}
