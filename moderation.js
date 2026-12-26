import { doc, updateDoc } from "https://https://gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { db, ROLES } from "./config.js";
import { normalizeRoles, fetchUserProfile } from "./users.js";
import { isFounderEmail } from "./auth.js";

const ORDERED_ROLE_IDS = Object.keys(ROLES).sort((a, b) => ROLES[b].rank - ROLES[a].rank);

export function hasRole(profile, roleId) {
  return Array.isArray(profile?.roles) && profile.roles.includes(roleId);
}

export function isTargetFounder(target) {
  return hasRole(target, "founder") || isFounderEmail(target?.email);
}

export function canManageRoles(actor, target) {
  if (!actor || !target || actor.banned) return false;
  const actorIsFounder = isTargetFounder(actor);
  const actorIsLeader = hasRole(actor, "leader");
  if (!actorIsFounder && !actorIsLeader) return false;
  if (isTargetFounder(target) && !actorIsFounder) return false;
  return true;
}

export function buildRolesManagerHtml(actor, target) {
  if (!canManageRoles(actor, target)) return "";
  const targetRoles = normalizeRoles(target?.roles);
  const actorIsFounder = isTargetFounder(actor);

  const buttons = ORDERED_ROLE_IDS.map((roleId) => {
    const meta = ROLES[roleId];
    const active = targetRoles.includes(roleId);
    const locked =
      roleId === "user" ||
      (roleId === "founder" && !actorIsFounder) ||
      (isTargetFounder(target) && (roleId === "founder" || roleId === "leader"));

    return `
      <button
        type="button"
        class="btn btn-sm ${active ? "btn-primary" : ""}"
        data-toggle-role="${roleId}"
        data-target-uid="${target.uid}"
        ${locked ? "disabled" : ""}
      >${active ? "✓ " : "+ "}${meta.label}</button>
    `;
  }).join("");

  return `
    <div style="border-top:1px solid var(--border);padding-top:10px;display:flex;flex-direction:column;gap:8px;">
      <div style="font-size:12px;font-weight:700;color:var(--text-muted);">Управление баннерами ролей</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">${buttons}</div>
    </div>
  `;
}

export async function toggleMemberRole(actor, targetUid, roleId) {
  if (!ROLES[roleId] || roleId === "user") {
    throw new Error("Эту роль нельзя снять.");
  }
  const target = await fetchUserProfile(targetUid, { force: true });
  if (!target) {
    throw new Error("Пользователь не найден.");
  }
  if (!canManageRoles(actor, target)) {
    throw new Error("Недостаточно прав для изменения ролей этого пользователя.");
  }
  if (roleId === "founder" && !isTargetFounder(actor)) {
    throw new Error("Выдавать или снимать роль Основателя может только сам Основатель.");
  }
  if (isTargetFounder(target) && (roleId === "founder" || roleId === "leader")) {
    throw new Error("Нельзя снять ключевые роли с аккаунта Основателя.");
  }

  const current = new Set(normalizeRoles(target.roles));
  if (current.has(roleId)) {
    current.delete(roleId);
  } else {
    current.add(roleId);
  }
  const nextRoles = normalizeRoles([...current]);
  await updateDoc(doc(db, "users", target.uid), { roles: nextRoles });
  return fetchUserProfile(target.uid, { force: true });
}

export function isFounderOrLeader(actor) {
  if (!actor || actor.banned) return false;
  return isTargetFounder(actor) || hasRole(actor, "leader");
}

export function canCreateOrDeleteTopic(actor) {
  return isFounderOrLeader(actor);
}

export function canToggleTopicStatus(actor) {
  return isFounderOrLeader(actor);
}

export function canReplyToTopic(actor, topic) {
  if (!actor || actor.banned || !topic) return false;
  if (!topic.closed) return true;
  return isTargetFounder(actor) || hasRole(actor, "leader") || hasRole(actor, "admin");
}

export function canDeleteMessage(actor, message) {
  if (!actor || actor.banned || !message) return false;
  if (message.authorUid === actor.uid) return true;
  return (
    isTargetFounder(actor) ||
    hasRole(actor, "leader") ||
    hasRole(actor, "admin") ||
    hasRole(actor, "deputy")
  );
}

export function canBanUser(actor, target) {
  if (!actor || !target || actor.banned) return false;
  if (actor.uid === target.uid) return false;
  if (isTargetFounder(target)) return false;
  return isTargetFounder(actor) || hasRole(actor, "leader") || hasRole(actor, "admin");
}

export function buildBanControlHtml(actor, target) {
  if (!canBanUser(actor, target)) return "";
  const label = target.banned ? "Разблокировать пользователя" : "Заблокировать пользователя";
  const cls = target.banned ? "btn btn-sm" : "btn btn-sm btn-danger";
  return `
    <div style="border-top:1px solid var(--border);padding-top:10px;display:flex;justify-content:flex-end;">
      <button type="button" class="${cls}" data-toggle-ban="${target.uid}">${label}</button>
    </div>
  `;
}

export async function toggleMemberBan(actor, targetUid) {
  const target = await fetchUserProfile(targetUid, { force: true });
  if (!target) {
    throw new Error("Пользователь не найден.");
  }
  if (!canBanUser(actor, target)) {
    throw new Error("Недостаточно прав для блокировки этого пользователя.");
  }
  const nextBanned = !target.banned;
  await updateDoc(doc(db, "users", target.uid), { banned: nextBanned });
  return fetchUserProfile(target.uid, { force: true });
}

export function buildBannedBannerHtml(profile) {
  if (!profile?.banned) return "";
  return `
    <div class="notice-box" style="border-color:rgba(220,38,38,0.6);color:#fca5a5;">
      <strong>Аккаунт заблокирован.</strong> Вы можете читать открытые разделы форума, но отправка сообщений и управление темами отключены.
    </div>
  `;
}
