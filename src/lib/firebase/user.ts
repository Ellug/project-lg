import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import type { User } from "firebase/auth";
import { getFirebaseDb } from "./client";

// 로그인(회원가입 포함) 시 호출. users/{uid} 문서가 없으면 새로 만든다.
// saveData 서브컬렉션은 별도 생성이 필요 없고, 첫 세이브 슬롯을 쓸 때 자동으로 생긴다.
export async function ensureUserDocument(user: User): Promise<void> {
  const ref = doc(getFirebaseDb(), "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return;

  await setDoc(ref, {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    createdAt: serverTimestamp(),
  });
}
