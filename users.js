import {
  doc,
  getDoc,
  getDocs,
  collection
} from "https://https://gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { db, ROLES } from "./config.js";

const usersCache = new Map();

export function normalizeRoles(rawRoles) {
  const list = Array.isArray(rawRoles) ? rawRoles : [];
  const valid = [...new Set(list.filter((id) => Boolean(ROLES[id])))];
  if (!valid.includes("user")) {
    valid.push("user");
  }
  return valid.sort((a, b) => ROLES[b].rank - ROLES[a].rank);
}

export function normalizeProfile(uid, data = {}) {
  return {
    uid,
    email: String(data.email || "").toLowerCase(),
    nickname: String(data.nickname || "Участник").trim() || "Участник",
    avatarUrl: String(data.avatarUrl || "").trim(),
    signature: String(data.signature || "").trim(),
    roles: normalizeRoles(data.roles),
    banned: Boolean(data.banned),
    postsCount: Number(data.postsCount || 0),
    createdAt: data.createdAt || null
  };
}

export async function fetchUserProfile(uid, { force = false } = {}) {
  if (!uid) return null;
  if (!force && usersCache.has(uid)) {
    return usersCache.get(uid);
  }
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  const profile = normalizeProfile(snap.id, snap.data());
  usersCache.set(uid, profile);
  return profile;
}

export async function fetchAllUsers() {
  const snap = await getDocs(collection(db, "users"));
  const result = [];
  snap.forEach((item) => {
    const profile = normalizeProfile(item.id, item.data());
    usersCache.set(item.id, profile);
    result.push(profile);
  });
  return result;
}

export function clearUsersCache() {
  usersCache.clear();
}

import { setDoc, updateDoc, serverTimestamp } from "https://https://gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { isFounderEmail } from "./auth.js";

export async function ensureCurrentUserProfile(firebaseUser) {
  if (!firebaseUser || !firebaseUser.uid) return null;

  const ref = doc(db, "users", firebaseUser.uid);
  const snap = await getDoc(ref);
  const founder = isFounderEmail(firebaseUser.email);

  if (!snap.exists()) {
    const fresh = {
      uid: firebaseUser.uid,
      email: String(firebaseUser.email || "").trim().toLowerCase(),
      nickname: String(firebaseUser.displayName || "Участник").trim() || "Участник",
      avatarUrl: "",
      signature: "",
      roles: founder ? ["founder", "leader", "user"] : ["user"],
      banned: false,
      postsCount: 0,
      createdAt: serverTimestamp()
    };
    await setDoc(ref, fresh);
    const normalized = normalizeProfile(firebaseUser.uid, fresh);
    usersCache.set(firebaseUser.uid, normalized);
    return normalized;
  }

  const existing = normalizeProfile(firebaseUser.uid, snap.data());

  if (founder && (!existing.roles.includes("founder") || !existing.roles.includes("leader") || existing.banned)) {
    const fixedRoles = normalizeRoles([...existing.roles, "founder", "leader", "user"]);
    await updateDoc(ref, { roles: fixedRoles, banned: false });
    existing.roles = fixedRoles;
    existing.banned = false;
  }

  usersCache.set(firebaseUser.uid, existing);
  return existing;
}
