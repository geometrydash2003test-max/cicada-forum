import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile
} from "https://https://gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  doc,
  setDoc,
  serverTimestamp
} from "https://https://gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { auth, db } from "./config.js";
import { FOUNDER_EMAIL } from "./founder.js";

export function isFounderEmail(email) {
  return String(email || "").trim().toLowerCase() === FOUNDER_EMAIL;
}

export async function registerMember({ email, password, nickname }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanNick = String(nickname || "").trim();

  if (!cleanEmail || !cleanNick || String(password || "").length < 6) {
    throw new Error("Укажи почту, игровой ник и пароль от 6 символов.");
  }

  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  await updateProfile(cred.user, { displayName: cleanNick });

  const initialRoles = isFounderEmail(cleanEmail)
    ? ["founder", "leader", "user"]
    : ["user"];

  const profile = {
    uid: cred.user.uid,
    email: cleanEmail,
    nickname: cleanNick,
    avatarUrl: "",
    signature: "",
    roles: initialRoles,
    banned: false,
    postsCount: 0,
    createdAt: serverTimestamp()
  };

  await setDoc(doc(db, "users", cred.user.uid), profile);
  return profile;
}

export async function loginMember({ email, password }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || !password) {
    throw new Error("Введи почту и пароль.");
  }
  const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
  return cred.user;
}

export async function logoutMember() {
  await signOut(auth);
}

export async function resetMemberPassword(email) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error("Сначала введи почту, на которую зарегистрирован аккаунт.");
  }
  await sendPasswordResetEmail(auth, cleanEmail);
}
