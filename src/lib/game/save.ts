import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  type FieldValue,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";

export type SaveSlot = {
  id: string;
  name: string;
  scene: string;
  progress: Record<string, unknown>;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

export type GameSettings = {
  bgmVolume: number;
  sfxVolume: number;
};

export const DEFAULT_SETTINGS: GameSettings = {
  bgmVolume: 0.7,
  sfxVolume: 0.7,
};

function saveDataCollectionRef(uid: string) {
  return collection(getFirebaseDb(), "users", uid, "saveData");
}

function saveDocRef(uid: string, saveId: string) {
  return doc(getFirebaseDb(), "users", uid, "saveData", saveId);
}

function settingsDocRef(uid: string) {
  return doc(getFirebaseDb(), "users", uid, "meta", "settings");
}

export async function listSaveSlots(uid: string): Promise<SaveSlot[]> {
  const snap = await getDocs(
    query(saveDataCollectionRef(uid), orderBy("updatedAt", "desc"))
  );
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: data.name ?? d.id,
      scene: data.scene ?? "",
      progress: data.progress ?? {},
      createdAt: data.createdAt ?? null,
      updatedAt: data.updatedAt ?? null,
    };
  });
}

export async function createSaveSlot(
  uid: string,
  save: { name: string; scene: string; progress: Record<string, unknown> }
): Promise<string> {
  const docRef = await addDoc(saveDataCollectionRef(uid), {
    ...save,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function writeSaveSlot(
  uid: string,
  saveId: string,
  save: { name: string; scene: string; progress: Record<string, unknown> }
): Promise<void> {
  await setDoc(
    saveDocRef(uid, saveId),
    { ...save, updatedAt: serverTimestamp() as FieldValue },
    { merge: true }
  );
}

export async function deleteSaveSlot(uid: string, saveId: string): Promise<void> {
  await deleteDoc(saveDocRef(uid, saveId));
}

export async function loadSettings(uid: string): Promise<GameSettings> {
  const snap = await getDoc(settingsDocRef(uid));
  return snap.exists()
    ? { ...DEFAULT_SETTINGS, ...(snap.data() as GameSettings) }
    : DEFAULT_SETTINGS;
}

export async function writeSettings(
  uid: string,
  settings: GameSettings
): Promise<void> {
  await setDoc(settingsDocRef(uid), settings);
}
