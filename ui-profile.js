import { ROLES } from "./config.js";
import { normalizeRoles } from "./users.js";

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function safeImageUrl(url) {
  const clean = String(url || "").trim();
  if (!clean) return "";
  try {
    const parsed = new URL(clean);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    return "";
  }
  return "";
}

export function renderRoleBanners(roles) {
  const sorted = normalizeRoles(roles);
  return sorted
    .map((roleId) => {
      const meta = ROLES[roleId];
      return `<span class="role-banner role-${escapeHtml(meta.theme)}">${escapeHtml(meta.label)}</span>`;
    })
    .join("");
}

export function renderAvatar(profile) {
  const url = safeImageUrl(profile?.avatarUrl);
  const nick = String(profile?.nickname || "У").trim();
  const initial = escapeHtml((nick[0] || "У").toUpperCase());
  const inner = url
    ? `<img class="avatar-img" src="${escapeHtml(url)}" alt="${escapeHtml(nick)}" />`
    : `<div class="avatar-img">${initial}</div>`;
  return `<div class="avatar-wrap">${inner}<span class="status-dot" title="В сети"></span></div>`;
}

export function buildProfileModalHtml(profile, { isSelf = false, extraHtml = "" } = {}) {
  const safeNick = escapeHtml(profile?.nickname || "Участник");
  const safeSig = escapeHtml(profile?.signature || "Подпись не указана");
  const posts = Number(profile?.postsCount || 0);
  const banBadge = profile?.banned
    ? `<span class="topic-flag topic-flag-locked">Заблокирован</span>`
    : "";

  return `
    <div class="modal-head">
      <div class="modal-title">Профиль: ${safeNick}</div>
      <button type="button" class="btn btn-sm" data-close-modal>Закрыть</button>
    </div>
    <div style="display:flex;align-items:center;gap:12px;">
      ${renderAvatar(profile)}
      <div style="min-width:0;flex:1;">
        <div style="font-weight:800;font-size:15px;">${safeNick} ${banBadge}</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">Сообщений: ${posts}</div>
      </div>
    </div>
    <div class="role-stack">${renderRoleBanners(profile?.roles)}</div>
    <div class="notice-box" style="margin-top:0;">${safeSig}</div>
    ${isSelf ? `<button type="button" class="btn btn-primary" data-open-edit-profile>Редактировать профиль</button>` : ""}
    ${extraHtml}
  `;
}

import { doc, updateDoc } from "https://https://gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { updateProfile } from "https://https://gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { auth, db } from "./config.js";
import { fetchUserProfile } from "./users.js";

export function buildEditProfileModalHtml(profile) {
  return `
    <div class="modal-head">
      <div class="modal-title">Редактирование профиля</div>
      <button type="button" class="btn btn-sm" data-close-modal>Закрыть</button>
    </div>
    <form id="edit-profile-form" style="display:flex;flex-direction:column;gap:10px;">
      <label class="field-group">
        <span>Игровой ник</span>
        <input class="field-input" name="nickname" maxlength="32" required value="${escapeHtml(profile?.nickname || "")}" />
      </label>
      <label class="field-group">
        <span>Ссылка на аватар (https://...)</span>
        <input class="field-input" name="avatarUrl" maxlength="300" placeholder="https://example.com" value="${escapeHtml(profile?.avatarUrl || "")}" />
      </label>
      <label class="field-group">
        <span>Подпись под сообщениями</span>
        <input class="field-input" name="signature" maxlength="120" placeholder="Например: Cicada team навсегда" value="${escapeHtml(profile?.signature || "")}" />
      </label>
      <button type="submit" class="btn btn-primary">Сохранить изменения</button>
    </form>
  `;
}

export async function saveOwnProfile(uid, { nickname, avatarUrl, signature }) {
  const cleanNick = String(nickname || "").trim();
  if (cleanNick.length < 2) {
    throw new Error("Ник должен быть не короче 2 символов.");
  }
  const cleanAvatar = safeImageUrl(avatarUrl);
  const cleanSig = String(signature || "").trim().slice(0, 120);

  await updateDoc(doc(db, "users", uid), {
    nickname: cleanNick,
    avatarUrl: cleanAvatar,
    signature: cleanSig
  });

  if (auth.currentUser && auth.currentUser.uid === uid) {
    await updateProfile(auth.currentUser, { displayName: cleanNick });
  }

  return fetchUserProfile(uid, { force: true });
}
