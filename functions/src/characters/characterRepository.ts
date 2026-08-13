import { FieldValue, getFirestore } from "firebase-admin/firestore";
import type { Mood } from "./CharacterDefinition.js";
import type { CharacterState } from "./CharacterState.js";
import { defaultCharacterState } from "./CharacterState.js";
import type { ChatMessage } from "./ChatMessage.js";

// Firestore 접근만 담당하는 저장소. 대화/호감도 판단 로직은 여기 없다 - 순수 CRUD.
// 세이브 슬롯(saveData/{saveId}) 밑에 캐릭터별 상태를 두는 이유: 다른 세이브를 불러오면
// 그 세이브 시점의 관계가 복원돼야 하므로, 호감도가 세이브와 무관한 전역 값이면 안 된다.
//   users/{uid}/saveData/{saveId}/characters/{characterId}            <- 상태
//   users/{uid}/saveData/{saveId}/characters/{characterId}/messages   <- 대화 내역

function characterDocRef(uid: string, saveId: string, characterId: string) {
  return getFirestore()
    .collection("users")
    .doc(uid)
    .collection("saveData")
    .doc(saveId)
    .collection("characters")
    .doc(characterId);
}

function messagesCollectionRef(uid: string, saveId: string, characterId: string) {
  return characterDocRef(uid, saveId, characterId).collection("messages");
}

export async function loadCharacterState(
  uid: string,
  saveId: string,
  characterId: string,
  initialMood: Mood
): Promise<CharacterState> {
  const snap = await characterDocRef(uid, saveId, characterId).get();
  if (!snap.exists) return defaultCharacterState(initialMood);
  return snap.data() as CharacterState;
}

export async function loadRecentMessages(
  uid: string,
  saveId: string,
  characterId: string,
  limit = 12
): Promise<ChatMessage[]> {
  const snap = await messagesCollectionRef(uid, saveId, characterId)
    .orderBy("createdAt", "desc")
    .limit(limit)
    .get();
  return snap.docs.map((doc) => doc.data() as ChatMessage).reverse();
}

export async function persistTurn(
  uid: string,
  saveId: string,
  characterId: string,
  nextState: Omit<CharacterState, "updatedAt">,
  playerMessage: string,
  characterReply: string
): Promise<void> {
  const db = getFirestore();
  const batch = db.batch();

  batch.set(
    characterDocRef(uid, saveId, characterId),
    { ...nextState, updatedAt: FieldValue.serverTimestamp() },
    { merge: true }
  );

  const messages = messagesCollectionRef(uid, saveId, characterId);
  batch.set(messages.doc(), {
    role: "player",
    text: playerMessage,
    createdAt: FieldValue.serverTimestamp(),
  });
  batch.set(messages.doc(), {
    role: "character",
    text: characterReply,
    createdAt: FieldValue.serverTimestamp(),
  });

  await batch.commit();
}
