import { onAuthStateChanged } from "https://https://gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { auth } from "./config.js";
import { registerMember, loginMember, logoutMember, resetMemberPassword } from "./auth.js";
import { ensureCurrentUserProfile, fetchUserProfile, clearUsersCache } from "./users.js";
import {
  escapeHtml,
  renderRoleBanners,
  renderAvatar,
  buildProfileModalHtml,
  buildEditProfileModalHtml,
  saveOwnProfile
} from "./ui-profile.js";
import {
  canCreateOrDeleteTopic,
  canToggleTopicStatus,
  canReplyToTopic,
  canDeleteMessage,
  buildRolesManagerHtml,
  toggleMemberRole,
  buildBanControlHtml,
  toggleMemberBan,
  buildBannedBannerHtml
} from "./moderation.js";
import {
  seedInitialTopicsIfNeeded,
  fetchAllTopics,
  createForumTopic,
  deleteForumTopic,
  toggleForumTopicStatus,
  fetchTopicPosts,
  createTopicPost,
  buildQuoteFromPost,
  formatForumDate,
  editTopicPost,
  deleteTopicPost,
  togglePostLike
} from "./forum-api.js";

const state = {
  user: null,
  topics: [],
  filter: "all",
  search: "",
  activeTopicId: null,
  activePosts: [],
  pendingQuote: null
};

const topbarEl = document.getElementById("topbar");
const breadcrumbsEl = document.getElementById("breadcrumbs");
const appViewEl = document.getElementById("app-view");
const modalRootEl = document.getElementById("modal-root");
const toastRootEl = document.getElementById("toast-root");

export function showToast(message) {
  const item = document.createElement("div");
  item.className = "toast";
  item.textContent = String(message || "");
  toastRootEl.appendChild(item);
  setTimeout(() => item.remove(), 3400);
}

export function openModal(html) {
  modalRootEl.innerHTML = `<div class="modal-card">${html}</div>`;
  modalRootEl.hidden = false;
}

export function closeModal() {
  modalRootEl.hidden = true;
  modalRootEl.innerHTML = "";
}

export function renderTopbar() {
  const authControls = state.user
    ? `
      <button type="button" class="btn" data-open-self-profile>${escapeHtml(state.user.nickname)}</button>
      <button type="button" class="btn" data-logout>Выйти</button>
    `
    : `
      <button type="button" class="btn" data-open-login>Вход</button>
      <button type="button" class="btn btn-primary" data-open-register>Регистрация</button>
    `;

  topbarEl.innerHTML = `
    <div class="container topbar-inner">
      <a href="#home" class="brand" data-go-home>
        <span class="brand-dot"></span>
        <span>Cicada team</span>
      </a>
      <div class="nav-actions">${authControls}</div>
    </div>
  `;
}

function prefixClass(prefix) {
  if (prefix === "ИНФОРМАЦИЯ") return "prefix-info";
  if (prefix === "ЗАКРЫТО") return "prefix-closed";
  if (prefix === "ВАЖНО") return "prefix-important";
  return "prefix-open";
}

function getFilteredTopics() {
  const q = state.search.trim().toLowerCase();
  return state.topics.filter((topic) => {
    if (state.filter === "open" && topic.closed) return false;
    if (state.filter === "closed" && !topic.closed) return false;
    if (state.filter === "pinned" && !topic.pinned) return false;
    if (q && !String(topic.title || "").toLowerCase().includes(q)) return false;
    return true;
  });
}

function renderBreadcrumbs(activeTopic = null) {
  if (!activeTopic) {
    breadcrumbsEl.innerHTML = `<span>Главная</span><span>/</span><span>Cicada team</span>`;
    return;
  }
  breadcrumbsEl.innerHTML = `
    <button type="button" data-go-home>Главная</button>
    <span>/</span>
    <button type="button" data-go-home>Cicada team</button>
    <span>/</span>
    <span>${escapeHtml(activeTopic.title)}</span>
  `;
}

function renderHomeView() {
  renderBreadcrumbs(null);
  const filtered = getFilteredTopics();
  const canCreate = canCreateOrDeleteTopic(state.user);

  const rowsHtml = filtered.length
    ? filtered
        .map(
          (topic) => `
          <div class="topic-row" data-open-topic="${escapeHtml(topic.id)}">
            <div class="topic-main">
              <div class="topic-title-line">
                <span class="prefix ${prefixClass(topic.prefix)}">${escapeHtml(topic.prefix || "ОТКРЫТО")}</span>
                <span>${escapeHtml(topic.title)}</span>
              </div>
              <div class="topic-meta">
                <span>Автор: ${escapeHtml(topic.authorName || "Cicada team")}</span>
                ${topic.pinned ? `<span class="topic-flag">Закреплено</span>` : ""}
                ${topic.closed ? `<span class="topic-flag topic-flag-locked">Закрыта</span>` : ""}
              </div>
            </div>
            <div class="topic-stats">
              <div>Ответы: <strong>${Number(topic.repliesCount || 0)}</strong></div>
            </div>
          </div>
        `
        )
        .join("")
    : `<div class="notice-box" style="margin:0;border:none;border-radius:0;">Темы по выбранному фильтру не найдены.</div>`;

  appViewEl.innerHTML = `
    ${buildBannedBannerHtml(state.user)}
    <div class="forum-header">
      <h1 class="forum-title">Cicada team</h1>
      ${canCreate ? `<button type="button" class="btn btn-primary" data-open-new-topic>+ Создать тему</button>` : ""}
    </div>
    <div class="toolbar">
      <div class="filter-pills">
        <button type="button" class="pill ${state.filter === "all" ? "active" : ""}" data-filter="all">Все (${state.topics.length})</button>
        <button type="button" class="pill ${state.filter === "open" ? "active" : ""}" data-filter="open">Открытые</button>
        <button type="button" class="pill ${state.filter === "closed" ? "active" : ""}" data-filter="closed">Закрытые</button>
        <button type="button" class="pill ${state.filter === "pinned" ? "active" : ""}" data-filter="pinned">Закреплённые</button>
      </div>
      <input type="search" class="search-input" id="topic-search" placeholder="Поиск по темам..." value="${escapeHtml(state.search)}" />
    </div>
    <div class="topic-list">${rowsHtml}</div>
  `;
}

async function renderTopicView(topicId) {
  const topic = state.topics.find((item) => item.id === topicId);
  if (!topic) {
    state.activeTopicId = null;
    renderHomeView();
    return;
  }

  renderBreadcrumbs(topic);
  appViewEl.innerHTML = `<div class="notice-box">Загрузка сообщений...</div>`;

  const posts = await fetchTopicPosts(topicId);
  state.activePosts = posts;

  const uniqueUids = [...new Set(posts.map((p) => p.authorUid).filter(Boolean))];
  const profileEntries = await Promise.all(
    uniqueUids.map(async (uid) => [uid, await fetchUserProfile(uid)])
  );
  const profileMap = Object.fromEntries(profileEntries);

  const canToggle = canToggleTopicStatus(state.user);
  const canDeleteTopic = canCreateOrDeleteTopic(state.user);
  const canReply = canReplyToTopic(state.user, topic);

  const postsHtml = posts.length
    ? posts
        .map((post, idx) => {
          const author = profileMap[post.authorUid] || {
            uid: post.authorUid,
            nickname: post.authorName || "Участник",
            avatarUrl: "",
            signature: "",
            roles: ["user"]
          };
          const likes = Array.isArray(post.likes) ? post.likes : [];
          const isLiked = Boolean(state.user && likes.includes(state.user.uid));
          const canEdit = Boolean(state.user && !state.user.banned && post.authorUid === state.user.uid);
          const canDel = canDeleteMessage(state.user, post);
          const quoteHtml = post.quote?.text
            ? `<div class="post-quote"><strong>${escapeHtml(post.quote.authorName || "Участник")} написал(а):</strong><br>${escapeHtml(post.quote.text)}</div>`
            : "";
          const sigHtml = author.signature
            ? `<div class="post-signature">${escapeHtml(author.signature)}</div>`
            : "";
          const editedHtml = post.editedAt
            ? `<div class="post-edited">Последнее редактирование: ${escapeHtml(formatForumDate(post.editedAt))}</div>`
            : "";

          return `
            <article class="post-card" data-post-id="${escapeHtml(post.id)}">
              <aside class="post-author">
                ${renderAvatar(author)}
                <div class="author-name" data-open-profile="${escapeHtml(author.uid)}">${escapeHtml(author.nickname)}</div>
                <div class="role-stack">${renderRoleBanners(author.roles)}</div>
              </aside>
              <div class="post-body-col">
                <div class="post-meta-bar">
                  <span>${escapeHtml(formatForumDate(post.createdAt))}</span>
                  <span>#${Number(post.postNumber || idx + 1)}</span>
                </div>
                <div class="post-content">${quoteHtml}${escapeHtml(post.text)}</div>
                ${editedHtml}
                ${sigHtml}
                <div class="post-footer">
                  <div class="post-actions">
                    <button type="button" class="btn btn-sm ${isLiked ? "btn-liked" : ""}" data-like-post="${escapeHtml(post.id)}">Нравится (${likes.length})</button>
                    ${canReply ? `<button type="button" class="btn btn-sm" data-reply-post="${escapeHtml(post.id)}">Ответить</button>` : ""}
                  </div>
                  <div class="post-actions">
                    ${canEdit ? `<button type="button" class="btn btn-sm" data-edit-post="${escapeHtml(post.id)}">Изменить</button>` : ""}
                    ${canDel ? `<button type="button" class="btn btn-sm btn-danger" data-delete-post="${escapeHtml(post.id)}">Удалить</button>` : ""}
                  </div>
                </div>
              </div>
            </article>
          `;
        })
        .join("")
    : `<div class="notice-box" style="margin-top:0;">В этой теме пока нет сообщений.</div>`;

  const quotePreview = state.pendingQuote
    ? `
      <div class="post-quote" style="margin-bottom:0;display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
        <div><strong>Ответ для ${escapeHtml(state.pendingQuote.authorName)}:</strong> ${escapeHtml(state.pendingQuote.text)}</div>
        <button type="button" class="btn btn-sm" data-clear-quote>Убрать</button>
      </div>
    `
    : "";

  const replyBlock = canReply
    ? `
      <form class="reply-box" id="reply-form">
        ${quotePreview}
        <textarea class="reply-textarea" id="reply-text" placeholder="Напишите ответ в тему..." required></textarea>
        <div style="display:flex;justify-content:flex-end;">
          <button type="submit" class="btn btn-primary">Отправить ответ</button>
        </div>
      </form>
    `
    : `<div class="notice-box">${
        !state.user
          ? "Войдите или зарегистрируйтесь, чтобы отвечать в темах."
          : state.user.banned
          ? "Ваш аккаунт заблокирован — отправка ответов отключена."
          : "Тема закрыта: писать сюда могут только Основатель, Лидер и Админ."
      }</div>`;

  appViewEl.innerHTML = `
    ${buildBannedBannerHtml(state.user)}
    <div class="topic-head">
      <div class="topic-head-top">
        <button type="button" class="btn btn-sm" data-go-home>← Назад к списку</button>
        <div class="topic-controls">
          ${canToggle ? `<button type="button" class="btn btn-sm" data-toggle-topic="${escapeHtml(topic.id)}">${topic.closed ? "Открыть тему" : "Закрыть тему"}</button>` : ""}
          ${canDeleteTopic ? `<button type="button" class="btn btn-sm btn-danger" data-delete-topic="${escapeHtml(topic.id)}">Удалить тему</button>` : ""}
        </div>
      </div>
      <div class="topic-head-title">
        <span class="prefix ${prefixClass(topic.prefix)}">${escapeHtml(topic.prefix || "ОТКРЫТО")}</span>
        <span>${escapeHtml(topic.title)}</span>
        ${topic.pinned ? `<span class="topic-flag">Закреплено</span>` : ""}
        ${topic.closed ? `<span class="topic-flag topic-flag-locked">Закрыта</span>` : ""}
      </div>
    </div>
    <div class="posts-stack">${postsHtml}</div>
    ${replyBlock}
  `;
}

function showLoginModal() {
  openModal(`
    <div class="modal-head">
      <div class="modal-title">Вход в Cicada team</div>
      <button type="button" class="btn btn-sm" data-close-modal>Закрыть</button>
    </div>
    <form id="login-form" style="display:flex;flex-direction:column;gap:10px;">
      <label class="field-group">
        <span>Электронная почта</span>
        <input class="field-input" id="login-email" name="email" type="email" required placeholder="you@gmail.com" />
      </label>
      <label class="field-group">
        <span>Пароль</span>
        <input class="field-input" name="password" type="password" required placeholder="Ваш пароль" />
      </label>
      <button type="submit" class="btn btn-primary">Войти</button>
      <button type="button" class="btn btn-sm" data-reset-password>Забыл пароль — отправить письмо</button>
    </form>
  `);
}

function showRegisterModal() {
  openModal(`
    <div class="modal-head">
      <div class="modal-title">Регистрация в Cicada team</div>
      <button type="button" class="btn btn-sm" data-close-modal>Закрыть</button>
    </div>
    <form id="register-form" style="display:flex;flex-direction:column;gap:10px;">
      <label class="field-group">
        <span>Игровой ник</span>
        <input class="field-input" name="nickname" maxlength="32" required placeholder="Например: Ivan_Cicada" />
      </label>
      <label class="field-group">
        <span>Электронная почта</span>
        <input class="field-input" name="email" type="email" required placeholder="you@gmail.com" />
      </label>
      <label class="field-group">
        <span>Пароль (от 6 символов)</span>
        <input class="field-input" name="password" type="password" minlength="6" required placeholder="Минимум 6 символов" />
      </label>
      <button type="submit" class="btn btn-primary">Создать аккаунт</button>
    </form>
  `);
}

function showNewTopicModal() {
  openModal(`
    <div class="modal-head">
      <div class="modal-title">Новая тема</div>
      <button type="button" class="btn btn-sm" data-close-modal>Закрыть</button>
    </div>
    <form id="new-topic-form" style="display:flex;flex-direction:column;gap:10px;">
      <label class="field-group">
        <span>Название темы</span>
        <input class="field-input" name="title" maxlength="140" required placeholder="Cicada team || Название темы" />
      </label>
      <label class="field-group">
        <span>Префикс</span>
        <select class="field-input" name="prefix">
          <option value="ОТКРЫТО">ОТКРЫТО</option>
          <option value="ЗАКРЫТО">ЗАКРЫТО</option>
          <option value="ИНФОРМАЦИЯ">ИНФОРМАЦИЯ</option>
          <option value="ВАЖНО">ВАЖНО</option>
        </select>
      </label>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;">
        <input type="checkbox" name="pinned" />
        <span>Закрепить тему вверху списка</span>
      </label>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;">
        <input type="checkbox" name="closed" />
        <span>Сразу закрыть для обычных участников</span>
      </label>
      <button type="submit" class="btn btn-primary">Создать тему</button>
    </form>
  `);
}

function showEditPostModal(post) {
  openModal(`
    <div class="modal-head">
      <div class="modal-title">Редактирование сообщения #${Number(post.postNumber || 1)}</div>
      <button type="button" class="btn btn-sm" data-close-modal>Закрыть</button>
    </div>
    <form id="edit-post-form" data-post-id="${escapeHtml(post.id)}" style="display:flex;flex-direction:column;gap:10px;">
      <textarea class="reply-textarea" name="text" required>${escapeHtml(post.text)}</textarea>
      <button type="submit" class="btn btn-primary">Сохранить текст</button>
    </form>
  `);
}

async function openMemberProfileModal(targetUid) {
  const target = await fetchUserProfile(targetUid, { force: true });
  if (!target) {
    showToast("Профиль пользователя не найден.");
    return;
  }
  const isSelf = Boolean(state.user && state.user.uid === target.uid);
  const extraHtml = `${buildRolesManagerHtml(state.user, target)}${buildBanControlHtml(state.user, target)}`;
  openModal(buildProfileModalHtml(target, { isSelf, extraHtml }));
}

async function refreshTopicsAndRender() {
  state.topics = await fetchAllTopics();
  renderTopbar();
  if (state.activeTopicId) {
    await renderTopicView(state.activeTopicId);
  } else {
    renderHomeView();
  }
}

document.addEventListener("click", async (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;

  if (target === modalRootEl || target.closest("[data-close-modal]")) {
    closeModal();
    return;
  }

  if (target.closest("[data-go-home]")) {
    event.preventDefault();
    state.activeTopicId = null;
    state.pendingQuote = null;
    renderHomeView();
    return;
  }

  if (target.closest("[data-open-login]")) {
    showLoginModal();
    return;
  }

  if (target.closest("[data-open-register]")) {
    showRegisterModal();
    return;
  }

  if (target.closest("[data-logout]")) {
    await logoutMember();
    clearUsersCache();
    showToast("Вы вышли из аккаунта.");
    return;
  }

  if (target.closest("[data-reset-password]")) {
    const emailInput = document.getElementById("login-email");
    try {
      await resetMemberPassword(emailInput ? emailInput.value : "");
      showToast("Письмо для сброса пароля отправлено на почту.");
    } catch (err) {
      showToast(err.message || "Не удалось отправить письмо.");
    }
    return;
  }

  if (target.closest("[data-open-self-profile]") && state.user) {
    await openMemberProfileModal(state.user.uid);
    return;
  }

  if (target.closest("[data-open-edit-profile]") && state.user) {
    openModal(buildEditProfileModalHtml(state.user));
    return;
  }

  const profileTrigger = target.closest("[data-open-profile]");
  if (profileTrigger) {
    try {
      await openMemberProfileModal(profileTrigger.dataset.openProfile);
    } catch (err) {
      showToast(err.message || "Ошибка загрузки профиля.");
    }
    return;
  }

  const roleBtn = target.closest("[data-toggle-role]");
  if (roleBtn && state.user) {
    try {
      const uid = roleBtn.dataset.targetUid;
      const roleId = roleBtn.dataset.toggleRole;
      await toggleMemberRole(state.user, uid, roleId);
      if (uid === state.user.uid) {
        state.user = await fetchUserProfile(uid, { force: true });
      }
      await openMemberProfileModal(uid);
      if (state.activeTopicId) {
        await renderTopicView(state.activeTopicId);
      }
      showToast("Баннеры ролей обновлены.");
    } catch (err) {
      showToast(err.message || "Не удалось изменить роль.");
    }
    return;
  }

  const banBtn = target.closest("[data-toggle-ban]");
  if (banBtn && state.user) {
    try {
      const uid = banBtn.dataset.toggleBan;
      const updated = await toggleMemberBan(state.user, uid);
      await openMemberProfileModal(uid);
      showToast(updated.banned ? "Пользователь заблокирован." : "Блокировка снята.");
    } catch (err) {
      showToast(err.message || "Не удалось изменить статус блокировки.");
    }
    return;
  }

  const filterBtn = target.closest("[data-filter]");
  if (filterBtn) {
    state.filter = filterBtn.dataset.filter || "all";
    renderHomeView();
    return;
  }

  if (target.closest("[data-open-new-topic]")) {
    showNewTopicModal();
    return;
  }

  const topicRow = target.closest("[data-open-topic]");
  if (topicRow) {
    state.activeTopicId = topicRow.dataset.openTopic;
    state.pendingQuote = null;
    try {
      await renderTopicView(state.activeTopicId);
    } catch (err) {
      showToast(err.message || "Не удалось открыть тему.");
    }
    return;
  }

  const toggleTopicBtn = target.closest("[data-toggle-topic]");
  if (toggleTopicBtn && state.user) {
    try {
      const updated = await toggleForumTopicStatus(state.user, toggleTopicBtn.dataset.toggleTopic);
      await refreshTopicsAndRender();
      showToast(updated.closed ? "Тема закрыта." : "Тема открыта.");
    } catch (err) {
      showToast(err.message || "Не удалось изменить статус темы.");
    }
    return;
  }

  const deleteTopicBtn = target.closest("[data-delete-topic]");
  if (deleteTopicBtn && state.user) {
    try {
      await deleteForumTopic(state.user, deleteTopicBtn.dataset.deleteTopic);
      state.activeTopicId = null;
      await refreshTopicsAndRender();
      showToast("Тема удалена.");
    } catch (err) {
      showToast(err.message || "Не удалось удалить тему.");
    }
    return;
  }

  const likeBtn = target.closest("[data-like-post]");
  if (likeBtn && state.activeTopicId) {
    try {
      await togglePostLike(state.user, state.activeTopicId, likeBtn.dataset.likePost);
      await renderTopicView(state.activeTopicId);
    } catch (err) {
      showToast(err.message || "Не удалось поставить реакцию.");
    }
    return;
  }

  const replyBtn = target.closest("[data-reply-post]");
  if (replyBtn) {
    const post = state.activePosts.find((p) => p.id === replyBtn.dataset.replyPost);
    state.pendingQuote = buildQuoteFromPost(post);
    await renderTopicView(state.activeTopicId);
    const area = document.getElementById("reply-text");
    if (area) area.focus();
    return;
  }

  if (target.closest("[data-clear-quote]")) {
    state.pendingQuote = null;
    await renderTopicView(state.activeTopicId);
    return;
  }

  const editPostBtn = target.closest("[data-edit-post]");
  if (editPostBtn) {
    const post = state.activePosts.find((p) => p.id === editPostBtn.dataset.editPost);
    if (post) showEditPostModal(post);
    return;
  }

  const delPostBtn = target.closest("[data-delete-post]");
  if (delPostBtn && state.user && state.activeTopicId) {
    try {
      await deleteTopicPost(state.user, state.activeTopicId, delPostBtn.dataset.deletePost);
      await refreshTopicsAndRender();
      showToast("Сообщение удалено.");
    } catch (err) {
      showToast(err.message || "Не удалось удалить сообщение.");
    }
  }
});

document.addEventListener("input", (event) => {
  const input = event.target;
  if (input && input.id === "topic-search") {
    state.search = input.value;
    const pos = input.selectionStart || state.search.length;
    renderHomeView();
    const nextInput = document.getElementById("topic-search");
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(pos, pos);
    }
  }
});

document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  const data = new FormData(form);

  try {
    if (form.id === "login-form") {
      await loginMember({
        email: data.get("email"),
        password: data.get("password")
      });
      closeModal();
      showToast("С возвращением в Cicada team!");
      return;
    }

    if (form.id === "register-form") {
      await registerMember({
        nickname: data.get("nickname"),
        email: data.get("email"),
        password: data.get("password")
      });
      closeModal();
      showToast("Аккаунт создан!");
      return;
    }

    if (form.id === "edit-profile-form" && state.user) {
      state.user = await saveOwnProfile(state.user.uid, {
        nickname: data.get("nickname"),
        avatarUrl: data.get("avatarUrl"),
        signature: data.get("signature")
      });
      closeModal();
      await refreshTopicsAndRender();
      showToast("Профиль сохранён.");
      return;
    }

    if (form.id === "new-topic-form" && state.user) {
      const created = await createForumTopic(state.user, {
        title: data.get("title"),
        prefix: data.get("prefix"),
        pinned: Boolean(data.get("pinned")),
        closed: Boolean(data.get("closed"))
      });
      closeModal();
      state.activeTopicId = created.id;
      await refreshTopicsAndRender();
      showToast("Тема создана.");
      return;
    }

    if (form.id === "reply-form" && state.user && state.activeTopicId) {
      const area = document.getElementById("reply-text");
      await createTopicPost(state.user, state.activeTopicId, {
        text: area ? area.value : "",
        quote: state.pendingQuote
      });
      state.pendingQuote = null;
      await refreshTopicsAndRender();
      showToast("Ответ опубликован.");
      return;
    }

    if (form.id === "edit-post-form" && state.user && state.activeTopicId) {
      await editTopicPost(
        state.user,
        state.activeTopicId,
        form.dataset.postId,
        data.get("text")
      );
      closeModal();
      await renderTopicView(state.activeTopicId);
      showToast("Сообщение обновлено.");
    }
  } catch (err) {
    showToast(err.message || "Произошла ошибка.");
  }
});

onAuthStateChanged(auth, async (firebaseUser) => {
  try {
    if (firebaseUser) {
      state.user = await ensureCurrentUserProfile(firebaseUser);
      await seedInitialTopicsIfNeeded();
    } else {
      state.user = null;
    }
  } catch (err) {
    showToast(err.message || "Ошибка синхронизации с Firebase.");
  }
  try {
    await refreshTopicsAndRender();
  } catch (err) {
    showToast(err.message || "Не удалось загрузить список тем.");
  }
});
