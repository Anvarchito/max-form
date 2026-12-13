// MaxServis — мини-приложение: выбор услуги, форма заявки, отправка через API бота.
// Заявка уходит POST-запросом на API (работает при любом способе открытия окна).
// Telegram.WebApp.sendData — только запасной путь: API недоступен И окно открыто кнопкой под полем ввода.
(() => {
  "use strict";
  const CFG = window.MAX_CONFIG || {};
  const API = (CFG.API_BASE || "").replace(/\/+$/, "");
  const BOT_LINK = CFG.BOT_LINK || "https://t.me/MAxServise_Bot";
  const BUILD = document.documentElement.dataset.build || "";
  const tg = window.Telegram && window.Telegram.WebApp;
  // В Telegram ли окно: по платформе, а не по initData — у формы, открытой кнопкой под полем ввода, initData пустой
  const inTelegram = !!(tg && tg.platform && tg.platform !== "unknown");
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);   // отладка на компьютере
  // Окно открыто кнопкой под полем ввода (KeyboardButton): у такого запуска нет query_id.
  // Только в этом случае работает tg.sendData.
  const fromKeyboard = inTelegram && !(tg.initDataUnsafe && tg.initDataUnsafe.query_id);
  const can = (v) => !!(tg && tg.isVersionAtLeast && tg.isVersionAtLeast(v));
  const haptic = (kind, arg) => {
    try {
      if (!can("6.1") || !tg.HapticFeedback) return;
      if (kind === "select") tg.HapticFeedback.selectionChanged();
      else if (kind === "impact") tg.HapticFeedback.impactOccurred(arg || "light");
      else tg.HapticFeedback.notificationOccurred(kind);
    } catch (e) { /* старый клиент */ }
  };

  const C = { bg: "#0B1220", gold: "#D4A853", sea: "#0B1220" };
  const MAX_FIELD = 300, MAX_LONG = 1000;
  const CITIES = [["kaspiysk", "Каспийск"], ["makhachkala", "Махачкала"]];
  let catalog = null, current = null, sending = false;
  let values = {}, contact = {}, clientId = "";

  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  // ---------- объёмные иллюстрации услуг (вектор: градиенты, блики, тени) ----------
  const G = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const shadow = (cx, w) => `<ellipse cx="${cx}" cy="87" rx="${w}" ry="4.5" fill="#000" opacity=".28"/>`;
  const ART = {
    restaurant: (p) => `
      <defs>${G(p+"d","#E6FFFB","#2EC4B6")}${G(p+"p","#F4E3CB","#B98C5A")}${G(p+"k","#FFE9C7","#C9965C")}
        <radialGradient id="${p}h" cx=".35" cy=".3" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
      ${shadow(48,34)}
      <ellipse cx="48" cy="76" rx="38" ry="9" fill="url(#${p}p)"/>
      <ellipse cx="48" cy="73" rx="30" ry="6" fill="#F7EBDA" opacity=".55"/>
      <path d="M16 72 C16 46 30 32 48 32 C66 32 80 46 80 72 Z" fill="url(#${p}d)"/>
      <path d="M16 72 C16 46 30 32 48 32 C66 32 80 46 80 72 Z" fill="url(#${p}h)"/>
      <path d="M26 64 C26 50 34 40 44 38" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>
      <rect x="14" y="70" width="68" height="5" rx="2.5" fill="#178F86"/>
      <circle cx="48" cy="29" r="6" fill="url(#${p}k)"/><circle cx="46" cy="27" r="2" fill="#fff" opacity=".8"/>`,
    repair: (p) => `
      <defs>${G(p+"w","#E9FFFC","#26A89C",1,1)}${G(p+"h","#FFE3B8","#D08E45")}${G(p+"b","#2EC4B6","#11655E")}</defs>
      ${shadow(50,30)}
      <g transform="rotate(-40 48 50)">
        <rect x="42" y="30" width="12" height="52" rx="6" fill="url(#${p}h)"/>
        <rect x="44" y="34" width="3" height="42" rx="1.5" fill="#fff" opacity=".45"/>
        <path d="M34 12 h28 a6 6 0 0 1 6 6 v6 a14 14 0 0 1 -14 14 h-12 a14 14 0 0 1 -14 -14 v-6 a6 6 0 0 1 6 -6z" fill="url(#${p}w)"/>
        <rect x="42" y="6" width="12" height="16" rx="3" fill="${C.sea}"/>
        <path d="M33 22 a14 14 0 0 0 9 12" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>
      </g>
      <g transform="translate(64 60)"><path d="M0 -12 l10.4 6 v12 l-10.4 6 l-10.4 -6 v-12z" fill="url(#${p}b)"/>
        <circle r="4.5" fill="${C.sea}"/><path d="M-8 -6 l8 -4.6" stroke="#8BE9DD" stroke-width="2" stroke-linecap="round"/></g>`,
    special_equipment: (p) => `
      <defs>${G(p+"y","#FFE7BF","#D59043")}${G(p+"c","#E6FFFB","#2EC4B6")}${G(p+"t","#24474F","#0C2328")}</defs>
      ${shadow(46,38)}
      <rect x="10" y="70" width="58" height="14" rx="7" fill="url(#${p}t)"/>
      <circle cx="18" cy="77" r="4" fill="#3E6A72"/><circle cx="39" cy="77" r="4" fill="#3E6A72"/><circle cx="60" cy="77" r="4" fill="#3E6A72"/>
      <path d="M12 70 v-18 a6 6 0 0 1 6 -6 h14 l8 -12 h12 a4 4 0 0 1 4 4 v32z" fill="url(#${p}y)"/>
      <path d="M41 38 h10 v14 h-16z" fill="url(#${p}c)"/>
      <path d="M15 52 h20" stroke="#fff" stroke-opacity=".6" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M56 50 L76 26 L88 50" fill="none" stroke="url(#${p}y)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M80 50 h14 l-4 14 h-12z" fill="url(#${p}c)"/>
      <path d="M82 56 h9" stroke="${C.sea}" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>`,
    medical: (p) => `
      <defs>${G(p+"s","#EFFFFD","#2EC4B6",1,1)}${G(p+"r","#FFE6C2","#D8924A")}
        <radialGradient id="${p}h" cx=".3" cy=".25" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
      ${shadow(48,30)}
      <path d="M48 10 l30 10 v22 c0 22 -14 36 -30 42 c-16 -6 -30 -20 -30 -42 v-22z" fill="url(#${p}s)"/>
      <path d="M48 10 l30 10 v22 c0 22 -14 36 -30 42 c-16 -6 -30 -20 -30 -42 v-22z" fill="url(#${p}h)"/>
      <path d="M48 14 l26 8.6" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>
      <rect x="42" y="30" width="12" height="34" rx="4" fill="url(#${p}r)"/>
      <rect x="31" y="41" width="34" height="12" rx="4" fill="url(#${p}r)"/>
      <rect x="44" y="32" width="3" height="14" rx="1.5" fill="#fff" opacity=".6"/>`,
    real_estate: (p) => `
      <defs>${G(p+"w","#F1FFFD","#7FD9CE")}${G(p+"r","#2EC4B6","#11655E")}${G(p+"k","#FFE6C2","#D08E45",1,1)}</defs>
      ${shadow(46,34)}
      <path d="M18 46 v34 a4 4 0 0 0 4 4 h48 a4 4 0 0 0 4 -4 v-34 l-28 -22z" fill="url(#${p}w)"/>
      <path d="M10 48 l36 -30 l36 30" fill="none" stroke="url(#${p}r)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M14 45 l32 -26" stroke="#fff" stroke-opacity=".55" stroke-width="2.5" stroke-linecap="round"/>
      <rect x="38" y="58" width="16" height="26" rx="3" fill="#0F3A40"/>
      <rect x="24" y="52" width="10" height="10" rx="2" fill="#E9C9A0"/><rect x="58" y="52" width="10" height="10" rx="2" fill="#E9C9A0" opacity=".7"/>
      <g transform="translate(70 70) rotate(-30)"><circle r="8" fill="url(#${p}k)"/><circle r="3" fill="${C.sea}"/>
        <rect x="6" y="-2.5" width="18" height="5" rx="2" fill="url(#${p}k)"/><rect x="17" y="2" width="3" height="5" fill="#D08E45"/><rect x="21" y="2" width="3" height="4" fill="#D08E45"/></g>`,
    other: (p) => `
      <defs>${G(p+"a","#F2FFFD","#2EC4B6",1,1)}${G(p+"b","#FFEBCB","#D59043",1,1)}</defs>
      ${shadow(46,24)}
      <path d="M46 8 C49 32 56 39 80 42 C56 45 49 52 46 76 C43 52 36 45 12 42 C36 39 43 32 46 8Z" fill="url(#${p}a)"/>
      <path d="M46 14 C47.5 30 51 36 62 39" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>
      <path d="M78 10 C79 17 81 19 88 20 C81 21 79 23 78 30 C77 23 75 21 68 20 C75 19 77 17 78 10Z" fill="url(#${p}b)"/>
      <path d="M20 66 C20.8 70 22 71 26 72 C22 73 20.8 74 20 78 C19.2 74 18 73 14 72 C18 71 19.2 70 20 66Z" fill="url(#${p}b)" opacity=".85"/>`,
  };
  const art = (key, uid) => {
    const draw = ART[key] || ART.other;
    return `<svg viewBox="0 0 96 96" aria-hidden="true">${draw("a" + uid + key.slice(0, 3))}</svg>`;
  };
  const SUB = { restaurant: "Столик в любимом месте", repair: "Мастер или бригада", special_equipment: "Манипулятор, самосвал, экскаватор",
    medical: "Врач и удобное время", real_estate: "Купить, продать, снять", other: "Любая другая задача" };


  // ---------- Telegram: цвета окна и главная кнопка (с проверкой версии клиента) ----------
  if (tg) {
    try { tg.ready(); tg.expand(); } catch (e) {}
    try {
      if (can("6.1")) { tg.setHeaderColor(C.bg); tg.setBackgroundColor(C.bg); }
      if (can("7.10") && tg.setBottomBarColor) tg.setBottomBarColor(C.bg);
    } catch (e) {}
    try { tg.MainButton.setParams({ color: C.gold, text_color: C.bg }); } catch (e) {}
  }
  const backButton = {
    show() { if (inTelegram && can("6.1")) tg.BackButton.show(); },
    hide() { if (inTelegram && can("6.1")) tg.BackButton.hide(); },
  };
  const mainButton = {
    show(text) { if (!inTelegram) return; tg.MainButton.setText(text); tg.MainButton.enable(); tg.MainButton.show(); },
    hide() { if (inTelegram) { tg.MainButton.hideProgress(); tg.MainButton.hide(); } },
    busy(on) {
      if (inTelegram) { on ? (tg.MainButton.showProgress(false), tg.MainButton.disable()) : (tg.MainButton.hideProgress(), tg.MainButton.enable()); }
      const b = $("send"); if (b) { b.disabled = on; b.textContent = on ? "Отправляю…" : "Отправить заявку"; }
    },
  };
  // Своя кнопка на странице — только при отладке на компьютере; в Telegram — только MainButton
  const debugButton = (show) => { $("fallback").classList.toggle("hidden", !(show && isLocal && !inTelegram)); };

  // ---------- приветствие: имя из initDataUnsafe только для показа ----------
  (function greet() {
    const h = new Date().getHours();
    const t = h >= 5 && h < 12 ? "Доброе утро" : h >= 12 && h < 17 ? "Добрый день" : h >= 17 && h < 23 ? "Добрый вечер" : "Доброй ночи";
    const u = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
    const name = u && u.first_name ? u.first_name.trim().slice(0, 40) : "";
    $("greet-time").textContent = name ? t + "," : t;
    $("greet-name").textContent = name;
  })();

  // ---------- даты: всегда ISO (2026-12-14); «Сегодня»/«Завтра» тоже превращаем в дату ----------
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  function dateOption(text) {
    const t = text.trim().toLowerCase(), d = new Date();
    if (t === "сегодня") return iso(d);
    if (t === "завтра") { d.setDate(d.getDate() + 1); return iso(d); }
    return null;
  }

  // ---------- вход: initData → токен сессии; токен в каждом запросе, обновление при истечении ----------
  const session = { token: null, user: null, expiresAt: 0 };
  let loginPromise = null;
  function showGate(title, text, linkText) {
    $("gate-title").textContent = title;
    $("gate-text").textContent = text;
    $("gate-link").textContent = linkText;
    $("gate-link").href = BOT_LINK;
    Call.stop();
    ["home", "form", "done", "call"].forEach((id) => $(id).classList.add("hidden"));
    $("gate").classList.remove("hidden");
    mainButton.hide(); backButton.hide(); debugButton(false);
  }
  async function request(path, opts = {}, timeoutMs = 15000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try { return await fetch(API + path, { ...opts, signal: ctrl.signal }); }
    finally { clearTimeout(timer); }
  }
  function login(force) {
    if (!API || !inTelegram || !tg.initData) return Promise.resolve(false);
    if (!force && session.token && Date.now() < session.expiresAt) return Promise.resolve(true);
    if (loginPromise) return loginPromise;
    loginPromise = (async () => {
      try {
        const r = await request("/api/auth/telegram", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ init_data: tg.initData }),
        });
        if (r.status === 401) {
          showGate("Откройте приложение через бота MaxServis",
            "Не получилось подтвердить, что окно открыто из Telegram. Закройте его и откройте снова кнопкой в боте.",
            "Перейти к боту");
          return false;
        }
        if (!r.ok) return false;
        const data = await r.json();
        session.token = data.token; session.user = data.user || null;
        session.expiresAt = Date.now() + Math.max(60, (data.expires_in || 3600) - 60) * 1000;
        if (current) renderContact();
        $("call-cta").classList.toggle("hidden", !(session.user && session.user.can_call && navigator.mediaDevices));
        return true;
      } catch (e) {
        return false;   // сеть или API недоступны
      } finally { loginPromise = null; }
    })();
    return loginPromise;
  }
  const authHeader = () => session.token && Date.now() < session.expiresAt ? "Bearer " + session.token : "tma " + tg.initData;

  // ---------- черновик: заполненные поля не теряются при ошибке или случайном закрытии ----------
  const draftKey = (key) => "max-draft-" + key;
  function saveDraft() {
    if (!current) return;
    try { sessionStorage.setItem(draftKey(current.key), JSON.stringify({ values, contact, clientId })); } catch (e) {}
  }
  function loadDraft(key) {
    try { return JSON.parse(sessionStorage.getItem(draftKey(key)) || "null"); } catch (e) { return null; }
  }
  function clearDraft(key) { try { sessionStorage.removeItem(draftKey(key)); } catch (e) {} }
  const newClientId = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);

  // ---------- экраны ----------
  function showHome() {
    if (sending) return;
    Call.stop();
    current = null;
    ["form", "done", "call"].forEach((id) => $(id).classList.add("hidden"));
    $("home").classList.remove("hidden");
    backButton.hide(); mainButton.hide(); debugButton(false);
    window.scrollTo(0, 0);
  }

  function showForm(cat) {
    current = cat;
    const draft = loadDraft(cat.key);
    values = (draft && draft.values) || {};
    contact = (draft && draft.contact) || {};
    clientId = (draft && draft.clientId) || newClientId();
    hideAlert();
    $("title").textContent = cat.label;
    $("form-art").innerHTML = art(cat.key, "f");
    $("next-text").textContent = cat.next || "";
    $("next").classList.toggle("hidden", !cat.next);
    const box = $("fields"); box.replaceChildren();
    for (const f of cat.fields) box.appendChild(fieldBlock(f, values, saveDraft));
    renderContact();
    $("home").classList.add("hidden"); $("form").classList.remove("hidden");
    backButton.show(); mainButton.show("Отправить заявку"); debugButton(true);
    haptic("impact", "light");
    window.scrollTo(0, 0);
  }

  // Контакты: спрашиваем только то, чего бот ещё не знает (после входа это видно из профиля)
  function renderContact() {
    const box = $("contact"); box.replaceChildren();
    const u = session.user;
    if (!u) { box.classList.add("hidden"); return; }
    const need = [];
    if (!u.name) need.push({ key: "name", question: "Как к вам обращаться?", type: "text", required: true, options: [], max: 64 });
    if (!u.city) need.push({ key: "city", question: "Ваш город", type: "choice", required: true, options: CITIES });
    if (!u.has_phone) need.push({ key: "phone", question: "Телефон для связи с диспетчером", type: "tel", required: true, options: [], max: 32 });
    if (!need.length) { box.classList.add("hidden"); return; }
    box.appendChild(el("h2", "panel-title", "Ваши контакты"));
    for (const f of need) box.appendChild(fieldBlock(f, contact, saveDraft));
    box.classList.remove("hidden");
  }

  function fieldBlock(f, store, onChange) {
    const box = el("div", "field"); box.dataset.key = f.key;
    const q = el("div", "q", f.question);
    if (f.required) { q.append(" "); q.appendChild(el("span", "req-dot", "●")); }
    else q.appendChild(el("span", "opt", "необязательно"));
    box.appendChild(q);

    let input = null;
    const chips = el("div", "chips");
    const choice = f.type === "choice";
    if (!choice) {
      input = f.type === "textarea" ? el("textarea") : el("input");
      if (input.tagName === "INPUT") input.type = ["date", "time", "tel"].includes(f.type) ? f.type : "text";
      if (f.type === "tel") input.autocomplete = "tel";
      input.maxLength = f.max || (f.type === "textarea" ? MAX_LONG : MAX_FIELD);
      input.setAttribute("aria-label", f.question);
      if (f.type === "text" || f.type === "textarea") input.placeholder = f.options.length ? "Или напишите свой вариант" : "Ваш ответ";
      if (f.type === "tel") input.placeholder = "+7 928 123-45-67";
    }
    const opts = choice ? f.options : f.options.map((o) => [o, o]);
    for (const [val, label] of opts) {
      const c = el("button", "chip", label); c.type = "button"; c.dataset.value = val;
      c.addEventListener("click", () => {
        const on = !c.classList.contains("on");
        chips.querySelectorAll(".chip").forEach((x) => x.classList.remove("on"));
        if (on) {
          c.classList.add("on");
          store[f.key] = f.type === "date" ? (dateOption(val) || val) : val;
          if (input) input.value = f.type === "date" && dateOption(val) ? dateOption(val) : "";
        } else { delete store[f.key]; if (input) input.value = ""; }
        haptic("select");
        refresh(); onChange();
      });
      chips.appendChild(c);
    }
    if (opts.length) box.appendChild(chips);

    if (input) {
      input.addEventListener("input", () => {
        chips.querySelectorAll(".chip").forEach((x) => x.classList.remove("on"));
        const v = input.value.trim();
        if (!v) delete store[f.key]; else store[f.key] = v;
        refresh(); onChange();
      });
      box.appendChild(input);
    }
    // восстановление черновика
    const saved = store[f.key];
    if (saved) {
      const chip = [...chips.children].find((c) => c.dataset.value === saved || (f.type === "date" && dateOption(c.dataset.value) === saved));
      if (chip) chip.classList.add("on");
      if (input && (!chip || f.type === "date")) input.value = saved;
    }
    box.appendChild(el("div", "err", "Заполните это поле"));
    return box;
  }

  function missingKeys() {
    const out = [];
    if (current) current.fields.forEach((f) => { if (f.required && !(values[f.key] || "").trim()) out.push(f.key); });
    $("contact").querySelectorAll(".field").forEach((b) => { if (!(contact[b.dataset.key] || "").trim()) out.push(b.dataset.key); });
    return out;
  }
  function refresh() {
    document.querySelectorAll(".field.bad").forEach((c) => {
      const k = c.dataset.key;
      if ((values[k] || contact[k] || "").trim()) c.classList.remove("bad");
    });
  }

  function showAlert(text, withRetry) {
    $("alert-text").textContent = text;
    $("alert-retry").classList.toggle("hidden", !withRetry);
    $("alert").classList.remove("hidden");
    $("alert").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function hideAlert() { $("alert").classList.add("hidden"); }

  function showDone(orderId) {
    const key = current && current.key;
    if (key) clearDraft(key);
    $("done-title").textContent = orderId ? `Заявка №${orderId} отправлена` : "Заявка отправлена";
    ["home", "form", "call"].forEach((id) => $(id).classList.add("hidden"));
    $("done").classList.remove("hidden");
    mainButton.hide(); backButton.hide(); debugButton(false);
    haptic("success");
    window.scrollTo(0, 0);
    if (inTelegram) setTimeout(() => { try { tg.close(); } catch (e) {} }, 1500);
  }

  // ---------- отправка ----------
  async function submit() {
    if (sending || !current) return;
    const miss = missingKeys();
    if (miss.length) {
      miss.forEach((k) => { const b = document.querySelector(`.field[data-key="${k}"]`); if (b) b.classList.add("bad"); });
      const first = document.querySelector(".field.bad"); if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
      haptic("error");
      return;
    }
    hideAlert();
    sending = true; mainButton.busy(true);
    try {
      const result = await sendToApi();
      if (result.ok) { showDone(result.orderId); return; }
      if (result.kind === "network" && fromKeyboard) {   // API недоступен или не задан — заявка уходит через чат с ботом
        tg.sendData(JSON.stringify({ v: 1, c: current.key, f: values }));
        return;
      }
      if (result.kind === "network" && !API) {
        haptic("error");
        showAlert("Отсюда заявку отправить не получится. Закройте окно и откройте форму кнопкой «📲 Быстрый заказ» под полем ввода в чате с ботом.", false);
        return;
      }
      haptic("error");
      if (result.kind === "invalid") showAlert(result.message, false);
      else showAlert(result.message || "Не получилось отправить, попробуйте ещё раз.", true);
    } finally {
      sending = false; mainButton.busy(false);
    }
  }

  async function sendToApi() {
    if (!API) return { ok: false, kind: "network" };
    if (!inTelegram) return { ok: false, kind: "invalid", message: "Отладка: окно открыто не из Telegram, заявка не отправляется." };
    if (!tg.initData) return { ok: false, kind: "network" };   // открыто кнопкой под полем ввода — отправка через чат
    const body = JSON.stringify({ category: current.key, fields: values, client_id: clientId,
      name: contact.name || "", city: contact.city || "", phone: contact.phone || "" });
    await login();
    for (let attempt = 0; attempt < 2; attempt++) {
      let r;
      try {
        r = await request("/api/orders", { method: "POST", headers: { "Content-Type": "application/json", Authorization: authHeader() }, body });
      } catch (e) {
        return { ok: false, kind: "network", message: "Не получилось отправить: нет связи. Попробуйте ещё раз." };
      }
      if (r.status === 401 && attempt === 0) { session.token = null; await login(true); continue; }   // токен истёк — новый вход
      let data = {};
      try { data = await r.json(); } catch (e) {}
      if (r.ok) return { ok: true, orderId: data.order_id };
      if (r.status === 422) return { ok: false, kind: "invalid", message: data.message || "Проверьте поля формы." };
      if (r.status === 401) { showGate("Откройте приложение через бота MaxServis", "Сессия не подтвердилась. Закройте окно и откройте его снова кнопкой в боте.", "Перейти к боту"); return { ok: false, kind: "auth" }; }
      if (r.status === 429) return { ok: false, kind: "retry", message: data.message || "Слишком часто. Подождите минуту." };
      if (r.status >= 500 || r.status === 0) return { ok: false, kind: fromKeyboard && r.status >= 502 ? "network" : "retry", message: "Не получилось отправить, попробуйте ещё раз." };
      return { ok: false, kind: "retry", message: data.message || "Не получилось отправить, попробуйте ещё раз." };
    }
    return { ok: false, kind: "retry", message: "Не получилось отправить, попробуйте ещё раз." };
  }

  // ---------- звонок: клиент говорит — Максим Владимирович отвечает голосом ----------
  // Полудуплекс, как рация с автоматикой: пока он говорит, микрофон не слушаем. Конец фразы — 0,9 с тишины.
  // Звук уходит на сервер (LPCM 16 кГц), там распознавание, ответ и озвучка; ключи — только на сервере.
  const Call = (() => {
    const RATE = 16000, SILENCE_MS = 900, MAX_MS = 25000, MIN_MS = 350, PRE_CHUNKS = 4;
    let ctx = null, stream = null, src = null, proc = null, playing = null, timer = null;
    let active = false, muted = false, mode = "", started = 0;
    let chunks = [], pre = [], speaking = false, voiceMs = 0, silentMs = 0, noise = 0.01;

    const level = (v) => $("call-medal").style.setProperty("--lvl", Math.max(0, Math.min(1, v)).toFixed(3));
    function setState(m, text) {
      mode = m;
      const box = $("call"); box.classList.remove("listening", "thinking", "speaking");
      if (m) box.classList.add(m);
      $("call-state").textContent = text;
    }
    function tick() {
      const sec = Math.floor((Date.now() - started) / 1000);
      $("call-timer").textContent = String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
    }
    function toPcm16(buf, inRate) {   // Float32 любой частоты → Int16 16 кГц (усреднение по окну)
      const ratio = inRate / RATE, n = Math.floor(buf.length / ratio), out = new Int16Array(n);
      for (let i = 0; i < n; i++) {
        const a = Math.floor(i * ratio), b = Math.min(buf.length, Math.floor((i + 1) * ratio));
        let sum = 0; for (let j = a; j < b; j++) sum += buf[j];
        const v = Math.max(-1, Math.min(1, sum / Math.max(1, b - a)));
        out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
      }
      return out;
    }
    function b64(bytes) {
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return btoa(bin);
    }
    function onAudio(e) {
      if (!active || mode !== "listening" || muted) { if (mode === "listening") level(0); return; }
      const data = e.inputBuffer.getChannelData(0);
      let sum = 0; for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
      const rms = Math.sqrt(sum / data.length), ms = data.length / ctx.sampleRate * 1000;
      const loud = rms > Math.max(0.012, noise * 3);
      const pcm = toPcm16(data, ctx.sampleRate);
      level(rms * 12);
      if (!speaking) {
        if (!loud) noise = noise * 0.95 + rms * 0.05;   // фон комнаты подстраивается сам
        pre.push(pcm); if (pre.length > PRE_CHUNKS) pre.shift();
        if (loud) { speaking = true; chunks = pre; pre = []; voiceMs = 0; silentMs = 0; }
        return;
      }
      chunks.push(pcm); voiceMs += ms;
      silentMs = loud ? 0 : silentMs + ms;
      if (silentMs >= SILENCE_MS || voiceMs >= MAX_MS) {
        const phrase = chunks; chunks = []; speaking = false;
        if (voiceMs - silentMs >= MIN_MS) send(phrase);
      }
    }
    function send(phrase) {
      setState("thinking", "Думает…"); level(0);
      const total = phrase.reduce((a, c) => a + c.length, 0), pcm = new Int16Array(total);
      let off = 0; for (const c of phrase) { pcm.set(c, off); off += c.length; }
      return talk({ audio: b64(new Uint8Array(pcm.buffer)) });
    }
    async function post(payload) {
      const opts = () => ({ method: "POST", headers: { "Content-Type": "application/json", Authorization: authHeader() }, body: JSON.stringify(payload) });
      let r = await request("/api/voice/turn", opts(), 45000);
      if (r.status === 401) { session.token = null; await login(true); r = await request("/api/voice/turn", opts(), 45000); }
      let data = {}; try { data = await r.json(); } catch (e) {}
      return { r, data };
    }
    async function talk(payload) {
      let res;
      try { await login(); res = await post(payload); }
      catch (e) { return fail("Нет связи. Проверьте интернет и скажите ещё раз.", false); }
      if (!active) return;
      const { r, data } = res;
      if (!r.ok) return fail(data.message || "Связь прервалась. Скажите ещё раз.", [401, 503].includes(r.status));
      if (data.heard) $("call-you").textContent = data.heard;
      $("call-him").textContent = data.reply || "";
      await play(data.audio);
      if (!active) return;
      if (data.done) { finish(data.order_id); return; }
      listen();
    }
    function play(audio) {
      return new Promise((resolve) => {
        if (!audio || !ctx) return resolve();
        setState("speaking", "Говорит");
        const bin = atob(audio), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        ctx.decodeAudioData(bytes.buffer, (buf) => {
          if (!active || !ctx) return resolve();
          const s = ctx.createBufferSource(), an = ctx.createAnalyser(), arr = new Uint8Array(512);
          an.fftSize = 512; s.buffer = buf; s.connect(an); an.connect(ctx.destination);
          let raf = 0;
          const draw = () => { an.getByteTimeDomainData(arr); let m = 0; for (const v of arr) m = Math.max(m, Math.abs(v - 128)); level(m / 80); raf = requestAnimationFrame(draw); };
          s.onended = () => { cancelAnimationFrame(raf); level(0); playing = null; resolve(); };
          playing = s; s.start(); draw();
        }, () => resolve());
      });
    }
    function listen() {
      speaking = false; chunks = []; pre = [];
      setState("listening", muted ? "Микрофон выключен" : "Слушаю");
    }
    function fail(message, fatal) {
      $("call-him").textContent = message;
      haptic("error");
      if (fatal) { stop(true); setState("", "Звонок завершён"); return; }
      setState("thinking", "Связь прервалась");
      setTimeout(() => { if (active) listen(); }, 1500);
    }
    function finish(orderId) {
      stop(true);
      showDone(orderId);
    }
    async function start() {
      if (active || sending) return;
      ["home", "form", "done"].forEach((id) => $(id).classList.add("hidden"));
      $("call").classList.remove("hidden");
      mainButton.hide(); debugButton(false); backButton.show();
      window.scrollTo(0, 0);
      active = true; muted = false; started = Date.now(); tick(); timer = setInterval(tick, 1000);
      $("call-mute").setAttribute("aria-pressed", "false");
      $("call-you").textContent = ""; $("call-him").textContent = "";
      setState("thinking", "Соединяю…");
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();   // создаём в обработчике нажатия — иначе iOS не даст звук
        if (ctx.state === "suspended") ctx.resume();
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      } catch (e) {
        return fail("Нет доступа к микрофону. Разрешите микрофон для Telegram в настройках телефона и позвоните снова.", true);
      }
      if (!active) return stop(true);
      src = ctx.createMediaStreamSource(stream);
      proc = ctx.createScriptProcessor(4096, 1, 1);
      const mute = ctx.createGain(); mute.gain.value = 0;   // обработчику нужен выход, но слышать себя не нужно
      proc.onaudioprocess = onAudio; src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
      haptic("impact", "medium");
      await talk({ start: true });
    }
    function stop(silent) {
      if (!active && !ctx) return;
      const wasActive = active;
      active = false; clearInterval(timer); level(0);
      try { if (playing) playing.stop(); } catch (e) {}
      try { if (proc) { proc.onaudioprocess = null; proc.disconnect(); } if (src) src.disconnect(); } catch (e) {}
      if (stream) stream.getTracks().forEach((tr) => tr.stop());
      if (ctx) ctx.close().catch(() => {});
      ctx = stream = src = proc = playing = null;
      if (wasActive && !silent) request("/api/voice/hangup", { method: "POST", headers: { Authorization: authHeader() } }).catch(() => {});
    }
    function toggleMute() {
      muted = !muted;
      $("call-mute").setAttribute("aria-pressed", String(muted));
      $("call-mute").setAttribute("aria-label", muted ? "Включить микрофон" : "Выключить микрофон");
      if (mode === "listening") listen();
    }
    return { start, stop: () => stop(false), toggleMute };
  })();

  // ---------- список услуг: пустой/битый catalog.json, нет сети, медленный интернет ----------
  function validCatalog(d) {
    return d && Array.isArray(d.categories) && d.categories.length > 0 &&
      d.categories.every((c) => c && typeof c.key === "string" && typeof c.label === "string" && Array.isArray(c.fields) &&
        c.fields.every((f) => f && typeof f.key === "string" && typeof f.question === "string" && Array.isArray(f.options || (f.options = []))));
  }
  async function loadCatalog() {
    const tiles = $("tiles");
    tiles.classList.remove("rise");
    tiles.replaceChildren(el("p", "loading", "Загружаю услуги…"));
    let data = null;
    try {
      const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 12000);
      const r = await fetch("catalog.json" + (BUILD ? "?v=" + encodeURIComponent(BUILD) : ""), { cache: "no-cache", signal: ctrl.signal });
      clearTimeout(timer);
      if (r.ok) data = await r.json();
    } catch (e) { data = null; }
    if (!validCatalog(data)) {
      const n = el("div", "notice"); n.style.gridColumn = "1 / -1";
      n.appendChild(el("p", null, "Не удалось загрузить список услуг. Проверьте интернет и попробуйте ещё раз — или просто напишите задачу боту."));
      const again = el("button", "btn", "Повторить"); again.type = "button"; again.addEventListener("click", loadCatalog);
      n.appendChild(again);
      tiles.replaceChildren(n);
      return;
    }
    catalog = data;
    tiles.replaceChildren();
    catalog.categories.forEach((cat, i) => {
      const b = el("button", "tile"); b.type = "button";
      if (cat.key === "other" && catalog.categories.length % 2 === 1) b.classList.add("wide");
      b.innerHTML = art(cat.key, i);
      b.append(el("span", "l", cat.label));
      if (SUB[cat.key]) b.append(el("span", "s", SUB[cat.key]));
      b.addEventListener("click", () => showForm(cat));
      tiles.appendChild(b);
    });
    tiles.classList.add("rise");
  }

  // ---------- старт ----------
  $("back").addEventListener("click", showHome);
  $("call-cta").addEventListener("click", Call.start);
  $("call-end").addEventListener("click", showHome);
  $("call-mute").addEventListener("click", Call.toggleMute);
  $("send").addEventListener("click", submit);
  $("alert-retry").addEventListener("click", submit);
  if (tg) {
    if (can("6.1")) tg.BackButton.onClick(showHome);
    tg.MainButton.onClick(submit);
  }
  if (!inTelegram && !isLocal) {
    showGate("Откройте приложение в Telegram",
      "Заявки принимает Максим Владимирович в Telegram. Откройте бота MaxServis и нажмите «📲 Быстрый заказ».",
      "Открыть в Telegram");
    return;
  }
  login();
  loadCatalog();
})();
