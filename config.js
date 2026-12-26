import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "AIzaSyA_exFiyoUbK7zVxg4CkZy_2JXFfuXeziE",
  authDomain: "https://firebaseapp.com",
  projectId: "cicada-team-forum-f544e",
  storageBucket: "cicada-team-forum-f544e.firebasestorage.app",
  messagingSenderId: "189380967182",
  appId: "1:189380967182:web:6a690909a08b32624bb55f"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export const ROLES = {
  founder: { id: "founder", label: "ОСНОВАТЕЛЬ", rank: 100, staff: true, theme: "founder" },
  leader: { id: "leader", label: "ЛИДЕР КЛАНА", rank: 90, staff: true, theme: "leader" },
  admin: { id: "admin", label: "АДМИН", rank: 80, staff: true, theme: "admin" },
  deputy: { id: "deputy", label: "ЗАМЕСТИТЕЛЬ", rank: 70, staff: true, theme: "deputy" },
  legend: { id: "legend", label: "ЛЕГЕНДА", rank: 40, staff: false, theme: "legend" },
  local: { id: "local", label: "МЕСТНЫЙ", rank: 30, staff: false, theme: "local" },
  newbie: { id: "newbie", label: "НОВИЧОК", rank: 20, staff: false, theme: "newbie" },
  user: { id: "user", label: "ПОЛЬЗОВАТЕЛЬ", rank: 10, staff: false, theme: "user" }
};

export const INITIAL_TOPICS = [
  { id: "topic-01", order: 1, prefix: "ИНФОРМАЦИЯ", title: "Cicada team || Новости организации", pinned: true, closed: true, toggleable: false },
  { id: "topic-02", order: 2, prefix: "ОТКРЫТО", title: "Cicada team || Заявление на пост главного заместителя [9]", pinned: true, closed: false, toggleable: true },
  { id: "topic-03", order: 3, prefix: "ОТКРЫТО", title: "Cicada team || Жалобы на сотрудников", pinned: true, closed: false, toggleable: true },
  { id: "topic-04", order: 4, prefix: "ОТКРЫТО", title: "Cicada team || Заявление на восстановление в должности", pinned: true, closed: false, toggleable: true },
  { id: "topic-05", order: 5, prefix: "ВАЖНО", title: "Cicada team || Кабинет лидера/заместителей", pinned: true, closed: false, toggleable: false },
  { id: "topic-06", order: 6, prefix: "ОТКРЫТО", title: "Cicada team || Жалобы на Заместителей", pinned: true, closed: false, toggleable: true },
  { id: "topic-07", order: 7, prefix: "ОТКРЫТО", title: "Cicada team || Заявление на повышение в должности", pinned: true, closed: false, toggleable: true },
  { id: "topic-08", order: 8, prefix: "ОТКРЫТО", title: "Cicada team || Заявление на отпуск", pinned: true, closed: false, toggleable: true },
  { id: "topic-09", order: 9, prefix: "ИНФОРМАЦИЯ", title: "Cicada team || Руководящий (8-9) и Старший состав (7)", pinned: true, closed: false, toggleable: false },
  { id: "topic-10", order: 10, prefix: "ОТКРЫТО", title: "Cicada team || Заявление на пост старшего состава (7)", pinned: false, closed: false, toggleable: true },
  { id: "topic-11", order: 11, prefix: "ОТКРЫТО", title: "Cicada team || Заявление на пост Участника[4]", pinned: false, closed: false, toggleable: true },
  { id: "topic-12", order: 12, prefix: "ОТКРЫТО", title: "Cicada team || Заявление на пост опытного[5]", pinned: false, closed: false, toggleable: true },
  { id: "topic-13", order: 13, prefix: "ОТКРЫТО", title: "Cicada team || Заявление на снятия выговора", pinned: false, closed: false, toggleable: true },
  { id: "topic-14", order: 14, prefix: "ОТКРЫТО", title: "Cicada team || Отчетность старших и младших заместителей(9), Старшего состава (7)", pinned: false, closed: false, toggleable: true },
  { id: "topic-15", order: 15, prefix: "ВАЖНО", title: "Cicada team || Предложение по улучшению", pinned: false, closed: false, toggleable: false },
  { id: "topic-16", order: 16, prefix: "ВАЖНО", title: "Cicada team || Забив стрел от других организаций", pinned: false, closed: false, toggleable: false },
  { id: "topic-17", order: 17, prefix: "ВАЖНО", title: "Cicada team || Спец рация", pinned: false, closed: false, toggleable: false }
];
