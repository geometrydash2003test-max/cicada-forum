import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  serverTimestamp
} from "https://https://gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { db, INITIAL_TOPICS } from "./config.js";

export async function seedInitialTopicsIfNeeded() {
  for (const item of INITIAL_TOPICS) {
    const ref = doc(db, "topics", item.id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        order: item.order,
        prefix: item.prefix,
        title: item.title,
        pinned: Boolean(item.pinned),
        closed: Boolean(item.closed),
        toggleable: Boolean(item.toggleable),
        repliesCount: 0,
        viewsCount: 0,
        authorUid: "system",
        authorName: "Cicada team",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
  }
}

export async function fetchAllTopics() {
  const snap = await getDocs(collection(db, "topics"));
  const items = [];
  snap.forEach((docSnap) => {
    items.push({ id: docSnap.id, ...docSnap.data() });
  });
  return items.sort((a, b) => {
    if (Boolean(b.pinned) !== Boolean(a.pinned)) {
      return Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    }
    return Number(a.order ?? 999) - Number(b.order ?? 999);
  });
}

import { canCreateOrDeleteTopic } from "./moderation.js";

export async function createForumTopic(actor, { title, prefix = "ОТКРЫТО", pinned = false, closed = false }) {
  if (!canCreateOrDeleteTopic(actor)) {
    throw new Error("Создавать темы могут только Основатель и Лидер.");
  }
  const cleanTitle = String(title || "").trim();
  if (cleanTitle.length < 3) {
    throw new Error("Название темы должно быть не короче 3 символов.");
  }
  const allowedPrefixes = ["ИНФОРМАЦИЯ", "ОТКРЫТО", "ЗАКРЫТО", "ВАЖНО"];
  const safePrefix = allowedPrefixes.includes(prefix) ? prefix : "ОТКРЫТО";
  const topicId = `topic-${Date.now()}`;

  const payload = {
    order: 500,
    prefix: closed && safePrefix === "ОТКРЫТО" ? "ЗАКРЫТО" : safePrefix,
    title: cleanTitle,
    pinned: Boolean(pinned),
    closed: Boolean(closed),
    toggleable: true,
    repliesCount: 0,
    viewsCount: 0,
    authorUid: actor.uid,
    authorName: actor.nickname || "Лидер",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  await setDoc(doc(db, "topics", topicId), payload);
  return { id: topicId, ...payload };
}

import { deleteDoc } from "https://https://gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

export async function deleteForumTopic(actor, topicId) {
  if (!canCreateOrDeleteTopic(actor)) {
    throw new Error("Удалять темы могут только Основатель и Лидер.");
  }
  const cleanId = String(topicId || "").trim();
  if (!cleanId) {
    throw new Error("Не указан ID темы.");
  }
  const postsSnap = await getDocs(collection(db, "topics", cleanId, "posts"));
  for (const postDoc of postsSnap.docs) {
    await deleteDoc(postDoc.ref);
  }
  await deleteDoc(doc(db, "topics", cleanId));
}

import { updateDoc } from "https://https://gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { canToggleTopicStatus } from "./moderation.js";

export async function toggleForumTopicStatus(actor, topicId) {
  if (!canToggleTopicStatus(actor)) {
    throw new Error("Менять статус темы могут только Основатель и Лидер.");
  }
  const ref = doc(db, "topics", topicId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error("Тема не найдена.");
  }
  const current = snap.data();
  const nextClosed = !Boolean(current.closed);
  let nextPrefix = current.prefix || "ОТКРЫТО";
  if (nextPrefix === "ОТКРЫТО" || nextPrefix === "ЗАКРЫТО") {
    nextPrefix = nextClosed ? "ЗАКРЫТО" : "ОТКРЫТО";
  }
  await updateDoc(ref, {
    closed: nextClosed,
    prefix: nextPrefix,
    updatedAt: serverTimestamp()
  });
  return { id: topicId, ...current, closed: nextClosed, prefix: nextPrefix };
}

import { increment, orderBy, query } from "https://https://gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { canReplyToTopic } from "./moderation.js";

export async function fetchTopicPosts(topicId) {
  const q = query(collection(db, "topics", topicId, "posts"), orderBy("postNumber", "asc"));
  const snap = await getDocs(q);
  const posts = [];
  snap.forEach((docSnap) => {
    posts.push({ id: docSnap.id, ...docSnap.data() });
  });
  return posts;
}

export async function createTopicPost(actor, topicId, { text, quote = null }) {
  const topicRef = doc(db, "topics", topicId);
  const topicSnap = await getDoc(topicRef);
  if (!topicSnap.exists()) {
    throw new Error("Тема не найдена.");
  }
  const topic = { id: topicId, ...topicSnap.data() };
  if (!canReplyToTopic(actor, topic)) {
    throw new Error("Тема закрыта: писать сюда могут только Основатель, Лидер и Админ.");
  }
  const cleanText = String(text || "").trim();
  if (!cleanText) {
    throw new Error("Напиши текст сообщения.");
  }

  const existing = await fetchTopicPosts(topicId);
  const nextNumber = existing.length ? Math.max(...existing.map((p) => Number(p.postNumber || 0))) + 1 : 1;
  const postId = `post-${Date.now()}`;

  const payload = {
    postNumber: nextNumber,
    authorUid: actor.uid,
    authorName: actor.nickname || "Участник",
    text: cleanText,
    quote: quote && quote.text ? { authorName: String(quote.authorName || ""), text: String(quote.text || "").slice(0, 280) } : null,
    likes: [],
    editedAt: null,
    createdAt: serverTimestamp()
  };

  await setDoc(doc(db, "topics", topicId, "posts", postId), payload);
  await updateDoc(topicRef, {
    repliesCount: increment(1),
    updatedAt: serverTimestamp()
  });
  await updateDoc(doc(db, "users", actor.uid), {
    postsCount: increment(1)
  });

  return { id: postId, ...payload };
}

export function buildQuoteFromPost(post) {
  if (!post) return null;
  const raw = String(post.text || "").replace(/\s+/g, " ").trim();
  const shortText = raw.length > 220 ? `${raw.slice(0, 220)}…` : raw;
  return {
    authorName: String(post.authorName || "Участник"),
    text: shortText
  };
}

export function formatForumDate(value) {
  if (!value) return "только что";
  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return "только что";
  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export async function editTopicPost(actor, topicId, postId, newText) {
  if (!actor || actor.banned) {
    throw new Error("Недостаточно прав для редактирования сообщения.");
  }
  const cleanText = String(newText || "").trim();
  if (!cleanText) {
    throw new Error("Текст сообщения не может быть пустым.");
  }
  const ref = doc(db, "topics", topicId, "posts", postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error("Сообщение не найдено.");
  }
  const current = snap.data();
  if (current.authorUid !== actor.uid) {
    throw new Error("Редактировать можно только собственные сообщения.");
  }
  await updateDoc(ref, {
    text: cleanText,
    editedAt: serverTimestamp()
  });
  return { id: postId, ...current, text: cleanText, editedAt: new Date() };
}

import { canDeleteMessage } from "./moderation.js";

export async function deleteTopicPost(actor, topicId, postId) {
  const ref = doc(db, "topics", topicId, "posts", postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error("Сообщение не найдено.");
  }
  const message = { id: postId, ...snap.data() };
  if (!canDeleteMessage(actor, message)) {
    throw new Error("Удалять это сообщение может только его автор или Основатель, Лидер, Админ и Заместитель.");
  }
  await deleteDoc(ref);
  await updateDoc(doc(db, "topics", topicId), {
    repliesCount: increment(-1),
    updatedAt: serverTimestamp()
  });
}

import { arrayUnion, arrayRemove } from "https://https://gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

export async function togglePostLike(actor, topicId, postId) {
  if (!actor || actor.banned) {
    throw new Error("Войдите в активный аккаунт, чтобы ставить реакции.");
  }
  const ref = doc(db, "topics", topicId, "posts", postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error("Сообщение не найдено.");
  }
  const currentLikes = Array.isArray(snap.data().likes) ? snap.data().likes : [];
  const alreadyLiked = currentLikes.includes(actor.uid);

  await updateDoc(ref, {
    likes: alreadyLiked ? arrayRemove(actor.uid) : arrayUnion(actor.uid)
  });

  return {
    liked: !alreadyLiked,
    count: alreadyLiked ? Math.max(0, currentLikes.length - 1) : currentLikes.length + 1
  };
}
