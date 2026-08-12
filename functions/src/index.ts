import { setGlobalOptions } from "firebase-functions/v2";
import { onCall } from "firebase-functions/v2/https";
import { initializeApp } from "firebase-admin/app";

initializeApp();

setGlobalOptions({ maxInstances: 10 });

export const ping = onCall((request) => {
  return { ok: true, uid: request.auth?.uid ?? null };
});
