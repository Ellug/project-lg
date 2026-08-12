import { getApps, initializeApp, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getFunctions, type Functions } from "firebase/functions";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
import { firebaseConfig } from "./config";

// Firebase 서비스는 실제로 사용되는 시점(브라우저, 클라이언트 이벤트/이펙트 안)에만
// 생성한다. 모듈 로드 시점에 즉시 생성하면 Next.js가 "use client" 컴포넌트를
// 서버에서 한 번 렌더링할 때도 실행되어, .env가 아직 설정되지 않은 빌드/SSR
// 환경에서 auth/invalid-api-key 에러로 죽는다.
function getFirebaseApp(): FirebaseApp {
  return getApps().length ? getApp() : initializeApp(firebaseConfig);
}

let authInstance: Auth | undefined;
export function getFirebaseAuth(): Auth {
  if (!authInstance) authInstance = getAuth(getFirebaseApp());
  return authInstance;
}

let dbInstance: Firestore | undefined;
export function getFirebaseDb(): Firestore {
  if (!dbInstance) dbInstance = getFirestore(getFirebaseApp());
  return dbInstance;
}

let functionsInstance: Functions | undefined;
export function getFirebaseFunctions(): Functions {
  if (!functionsInstance) functionsInstance = getFunctions(getFirebaseApp());
  return functionsInstance;
}

let analyticsInstance: Analytics | undefined;
export async function getFirebaseAnalytics(): Promise<Analytics | undefined> {
  if (typeof window === "undefined") return undefined;
  if (analyticsInstance) return analyticsInstance;
  if (!(await isSupported())) return undefined;
  analyticsInstance = getAnalytics(getFirebaseApp());
  return analyticsInstance;
}
