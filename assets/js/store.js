/* 키즈월드 데이터 저장소
 * ─ Supabase 모드 (data/config.js 에 URL·키 입력 시)
 *     콘텐츠: site_content 테이블 / Q&A: qna 테이블 + RPC / 관리자: Supabase Auth
 * ─ 브라우저 저장 모드 (설정이 비어 있을 때 · 시험용)
 *     콘텐츠·Q&A 모두 이 브라우저 localStorage
 * 공통 우선순위: default.js < data/content.json < (Supabase 또는 브라우저 수정본)
 */
window.KW = (function () {
  const CONTENT_KEY = "kw_content_v1";
  const QNA_KEY = "kw_qna_v1";
  const PW_KEY = "kw_admin_pw";
  const DEFAULT_PW = "kidsworld";

  const cfg = window.KW_CONFIG || {};
  const sb =
    cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase
      ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey)
      : null;
  const mode = sb ? "supabase" : "local";
  const configMissingLib = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && !window.supabase);

  const clone = (o) => JSON.parse(JSON.stringify(o));
  function merge(base, over) {
    if (Array.isArray(over)) return over;
    if (over && typeof over === "object") {
      const out = base && typeof base === "object" && !Array.isArray(base) ? { ...base } : {};
      for (const k of Object.keys(over)) out[k] = merge(out[k], over[k]);
      return out;
    }
    return over === undefined ? base : over;
  }
  const NET_MSG = "서버에 연결할 수 없어요. 인터넷 연결 또는 Supabase 설정을 확인해주세요.";
  const isNetErr = (msg) => /Failed to fetch|NetworkError|network|Load failed|timeout/i.test(msg || "");
  const fail = (error, fallback) => {
    if (!error) return;
    const msg = error.message || String(error);
    if (isNetErr(msg)) throw new Error(NET_MSG);
    throw new Error(/JWT|permission|row-level|policy/i.test(msg) ? "권한이 없어요. 관리자로 다시 로그인해주세요." : msg || fallback);
  };
  // supabase 호출 공통 처리: 던진 오류·반환된 오류 모두 한국어 메시지로
  async function call(promise, fallback) {
    let res;
    try { res = await withTimeout(promise, 10000); }
    catch (e) { fail(e, fallback); }
    fail(res.error, fallback);
    return res.data;
  }
  const withTimeout = (p, ms) =>
    Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
  const CACHE_KEY = "kw_content_cache_v1";

  /* 예전에 저장된 데이터를 새 기본값에 맞춤
   * - v3 전: 메인·소개 문구만 새 기본 문구로 교체 (시즌·요금·주차·FAQ 등 운영 정보는 유지)
   * - v5 전: 27~28 부산 그림 지도로 교체, 예시 기구 목록은 이번 시즌 도면 기구로 바꾸고 핀 위치를 새 지도에 맞춤 */
  const OLD_MAPS = ["", "assets/img/map-kidsworld.webp", "assets/img/map-sample.svg"];
  const OLD_WHERE = { "매점": "5E 표시 바로 아래", "오락존": "피키포키 옆", "컬링비즈체험": "페달보트 앞" };
  function migrate(o) {
    if (!o || typeof o !== "object") return o;
    // 공지 사진: 한 장(image) → 여러 장(images)
    if (Array.isArray(o.notices) && o.notices.some((n) => n && n.image)) {
      o = { ...o, notices: o.notices.map((n) => {
        if (!n || !n.image) return n;
        const { image, ...r } = n;
        return { ...r, images: [{ image }, ...(r.images || [])] };
      }) };
    }
    const v = o.contentVersion || 1;
    if (v >= 5) return o;
    o = { ...o };
    if (v < 3) {
      delete o.home;
      delete o.about;
      if (o.contact) { o.contact = { ...o.contact }; delete o.contact.personalDesc; delete o.contact.groupDesc; }
      if (o.season) {
        o.season = { ...o.season };
        if (["티켓 예매", "예매하기"].includes(o.season.ticketLabel)) delete o.season.ticketLabel;
        if (["종료일은 변동될 수 있습니다.", "종료일은 상황에 따라 바뀔 수 있어요."].includes(o.season.endNote)) delete o.season.endNote;
      }
    }
    // 직접 올린 지도가 아니면 새 그림 지도(기본값)로
    const mapChanged = !o.map || OLD_MAPS.includes(o.map.image || "");
    if (o.map && mapChanged) { o.map = { ...o.map }; delete o.map.image; }
    const MP = window.KW_MAP_POS;
    const D0 = window.KW_DEFAULT;
    const pos = (tbl, name) => (tbl[name] ? { x: tbl[name][0], y: tbl[name][1] } : null);
    // 기구: 비어 있거나 지난 시즌 예시 그대로면 이번 시즌 도면 기구로, 직접 만든 목록이면 이름이 같은 것만 새 위치로
    const lastNames = new Set((window.KW_LAST_SEASON_ATTRACTIONS || []).map((a) => a.name));
    const list = o.attractions || [];
    if (!list.length || list.every((a) => lastNames.has(a.name))) delete o.attractions;
    else if (mapChanged) o.attractions = list.map((a) => ({ ...a, pos: pos(MP.rides, a.name) || (lastNames.has(a.name) ? null : a.pos) }));
    // 편의시설·휴게공간: 이번 지도 기준 위치로 (지도에 없는 곳은 핀 없음)
    const rePlace = (arr, base) => (arr || []).map((x) => {
      if (!mapChanged || !(x.name in MP.places)) return x;
      const y = { ...x, pos: pos(MP.places, x.name) };
      const d = (base || []).find((b) => b.name === x.name);
      if (d && OLD_WHERE[x.name] && x.where === OLD_WHERE[x.name]) y.where = d.where;
      return y;
    });
    if (o.amenities) o.amenities = rePlace(o.amenities, D0.amenities);
    if (o.rest && o.rest.zones) o.rest = { ...o.rest, zones: rePlace(o.rest.zones, D0.rest.zones) };
    o.contentVersion = 5;
    return o;
  }

  /* 시즌 목록이 비어 있으면 예전 단일 시즌 값으로 하나 만들어 둠 */
  const SEASON_KEYS = ["name", "start", "end", "open", "close", "lastEntry", "closedDates", "days", "periods", "openDates", "dayHours"];
  function normalize(c) {
    if (!Array.isArray(c.seasons) || !c.seasons.length) {
      const s = c.season || {};
      c.seasons = [{ id: "s1", name: s.name || "새 시즌", start: s.start || "", end: s.end || "",
        open: s.open || "10:30", close: s.close || "18:00", lastEntry: s.lastEntry || "17:00",
        closedDates: s.closedDates || [], memo: "" }];
    }
    // 기구 휴식 시간: 예전 형식("14:45 - 15:00, 16:45 - 17:00")을 1차/2차 점검으로 나눔
    const rb = (c.rideBreaks = c.rideBreaks || {});
    const tidy = (t) => String(t || "").replace(/\s*[-~]\s*/, "-").trim();
    if (!rb.check1 && !rb.check2) {
      const parts = String(rb.check || "14:45-15:00, 16:45-17:00").split(",");
      rb.check1 = tidy(parts[0]);
      rb.check2 = tidy(parts[1]);
    }
    rb.lunch = tidy(rb.lunch);
    delete rb.check;
    rb.groups = breakGroups(rb);
    // 분류는 '기구'와 '체험' 두 가지만 써요. 예전 분류는 여기서 바꿔 줘요
    const CAT_MOVE = { "에어바운스": "기구", "놀이기구": "기구", "놀이시설": "기구", "RC": "기구", "게임": "체험" };
    if (!Array.isArray(c.categories) || c.categories.some((k) => CAT_MOVE[k])) c.categories = ["기구", "체험"];
    (c.attractions || []).forEach((a) => { if (CAT_MOVE[a.category]) a.category = CAT_MOVE[a.category]; });
    // 공지: 주소에 쓰는 id가 없으면 제목·날짜로 만들어 둠
    // 예전 예시 공지(기구 쉬는 시간)는 빼요
    c.notices = (Array.isArray(c.notices) ? c.notices : []).filter((n) => !(n.id === "n2" && n.title === "기구 쉬는 시간은 기구마다 달라요"));
    c.notices.forEach((n) => {
      if (!n.id) n.id = "n" + Math.abs([...String(n.title) + n.date].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7)).toString(36);
    });
    if (!rb.note || rb.note === "기구마다 휴식 시간이 조금씩 달라요. 각 기구 안내를 확인해 주세요.") rb.note = window.KW_DEFAULT.rideBreaks.note;
    // 조가 정해지지 않은 기구는 A·B·C조 순서로 나눠 둠 (관리자 > 놀이시설에서 바꿀 수 있어요)
    (c.attractions || []).forEach((a, i) => {
      if (a.breakGroup === undefined || a.breakGroup === null || a.breakGroup === "") a.breakGroup = String((i % 3) + 1);
    });
    // 예전에 저장된 편의시설·휴게공간에 지도 위치가 없으면 기본 위치를 이름으로 채움
    const D0 = window.KW_DEFAULT;
    const fill = (list, base) => (list || []).forEach((x) => {
      if (!x.pos) { const m = (base || []).find((b) => b.name === x.name); if (m && m.pos) x.pos = { ...m.pos }; }
    });
    fill(c.amenities, D0.amenities);
    fill(c.rest && c.rest.zones, D0.rest.zones);
    c.map = c.map || {};
    return c;
  }

  /* 휴식 시간 선택지 */
  const BREAK_PRESETS = {
    lunch: ["11:30-12:00", "12:00-12:30", "12:30-13:00"],
    check1: ["14:30-14:45", "14:45-15:00", "15:00-15:15"],
    check2: ["16:30-16:45", "16:45-17:00", "17:00-17:15"]
  };
  /* 기구 하나의 휴식 시간: 기구 값("" = 기본값, "-" = 없음) → 표시용 문자열 또는 null */
  /* 기구 쉬는 시간은 3교대(A·B·C조)로 돌아가요. 기구마다 조를 정하면 그 조의 시간을 따라요. */
  const DEFAULT_GROUPS = [0, 1, 2].map((i) => ({
    name: "ABC"[i] + "조", lunch: BREAK_PRESETS.lunch[i], check1: BREAK_PRESETS.check1[i], check2: BREAK_PRESETS.check2[i]
  }));
  const breakGroups = (rb) => [0, 1, 2].map((i) => ({ ...DEFAULT_GROUPS[i], ...(((rb && rb.groups) || [])[i] || {}) }));
  function rideGroup(ride, rb) {
    const g = ride && ride.breakGroup;
    if (!g || g === "-") return null;
    return breakGroups(rb)[Number(g) - 1] || null;
  }
  // 시설 위치 목록: 첫 위치는 pos, 더 있으면 more 에 (텐트존처럼 여러 곳인 시설)
  const posList = (o) => [o && o.pos, ...((o && Array.isArray(o.more) && o.more) || [])].filter((p) => p && p.x != null);
  // 오늘(또는 그날) 운휴하는 기구인가요? ride.offDates: ["YYYY-MM-DD", ...]
  const rideOff = (ride, ds = todayStr()) => !!ride && Array.isArray(ride.offDates) && ride.offDates.includes(ds);
  function rideBreaks(ride, rb) {
    const none = ride && ride.breakGroup === "-";
    const own = ride && ride.breakGroup === "own";
    const g = rideGroup(ride, rb);
    const pick = (own, def) => {
      const v = own === undefined || own === null || own === "" ? def : own;
      return none || !v || v === "-" ? null : String(v).replace("-", " - ");
    };
    return {
      group: g ? g.name : "",
      lunch: pick(ride && ride.breakLunch, own ? "" : g ? g.lunch : rb.lunch),
      check1: pick(ride && ride.breakCheck1, own ? "" : g ? g.check1 : rb.check1),
      check2: pick(ride && ride.breakCheck2, own ? "" : g ? g.check2 : rb.check2)
    };
  }
  // 디자인 폴더(v1/ 등)에서 열 때 공용 파일 경로 앞에 붙는 값
  const BASE = window.KW_BASE || "";
  // 보호자도 이용 가능한 기구: 직접 표시(guardianOk) 우선, 없으면 '24개월 미만 보호자 동반' 기구
  const guardianOk = (a) => (a && typeof a.guardianOk === "boolean" ? a.guardianOk : !!a && a.target === "infant");
  // 상대 경로(assets/...)는 디자인 폴더 위치를 붙여서
  const withBase = (u) => (!u || /^(data:|https?:|blob:|\/)/.test(u) ? u : BASE + u);
  const mapImage = (c) => withBase((c.map && c.map.image) || "assets/img/map-sample.svg");
  /* 사진이 없을 때: 지도에서 그 시설 자리를 확대해 잘라 보여주는 이미지 */
  const mapCrop = (c, pos, zoom = 4.2, alt = "") =>
    pos && pos.x != null
      ? `<img class="mapcrop" src="${mapImage(c)}" alt="${String(alt).replace(/"/g, "&quot;")}" loading="lazy" data-x="${pos.x}" data-y="${pos.y}" data-z="${zoom}" onload="KW.fitCrop(this)" style="width:${zoom * 100}%;transform:translate(-${pos.x}%,-${pos.y}%)">`
      : "";
  /* 잘라낸 그림이 칸을 벗어나 빈 곳이 보이지 않도록 위치를 맞춤 (시설을 최대한 가운데에) */
  function fitCrop(img) {
    const box = img.parentElement;
    if (!box || !img.naturalWidth) return;
    const W = box.clientWidth, H = box.clientHeight;
    if (!W || !H) return;
    const x = +img.dataset.x / 100, y = +img.dataset.y / 100;
    let iw = +img.dataset.z * W, ih = iw * (img.naturalHeight / img.naturalWidth);
    if (ih < H) { iw *= H / ih; ih = H; }
    const ox = Math.min(0, Math.max(W - iw, W / 2 - x * iw));
    const oy = Math.min(0, Math.max(H - ih, H / 2 - y * ih));
    Object.assign(img.style, { left: "0", top: "0", width: iw + "px", height: ih + "px", transform: `translate(${ox}px, ${oy}px)` });
  }
  const fitCrops = (root = document) => root.querySelectorAll("img.mapcrop").forEach((i) => i.complete && fitCrop(i));
  if (typeof window !== "undefined" && window.addEventListener) {
    let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => fitCrops(), 120); });
  }

  /* 오늘 기준으로 보여줄 시즌 고르기: 진행 중 → 다가오는 시즌 → 가장 최근 시즌
   * 반환값은 공통 설정(season) + 고른 시즌을 합친 객체 (+ upcoming: 이후 시즌들) */
  function resolveSeason(c, now = new Date()) {
    const today = todayStr(now);
    const list = (c.seasons || []).slice().sort((a, b) => (a.start || "9999").localeCompare(b.start || "9999"));
    const dated = list.filter((s) => s.start);
    const current = dated.find((s) => s.start <= today && (!s.end || s.end >= today));
    const next = dated.find((s) => s.start > today);
    const past = dated.filter((s) => s.end && s.end < today).pop();
    const picked = current || next || past || list[0] || {};
    const shared = { ...(c.season || {}) };
    SEASON_KEYS.forEach((k) => delete shared[k]);
    const out = {
      ...shared,
      ...picked,
      closedDates: picked.closedDates || [],
      upcoming: dated.filter((s) => s.start > today && s !== picked),
      all: list
    };
    // 평소 운영시간은 regular 에 두고, 오늘만 다른 시간이 있으면 open/close/lastEntry 를 오늘 값으로
    out.regular = { open: out.open, close: out.close, lastEntry: out.lastEntry };
    const h = hoursOn(out, today);
    if (h.special) Object.assign(out, { open: h.open, close: h.close, lastEntry: h.lastEntry, todaySpecial: true });
    return out;
  }

  /* ======================= 콘텐츠 ======================= */
  let published = null;
  async function loadPublished() {
    if (published !== null) return published;
    try {
      const r = await fetch((window.KW_BASE || "") + "data/content.json", { cache: "no-store" });
      published = r.ok ? await r.json() : {};
    } catch (e) {
      published = {};
    }
    return published;
  }

  async function getContent() {
    return normalize(await getRawContent());
  }
  async function getRawContent() {
    const base = merge(clone(window.KW_DEFAULT), migrate(await loadPublished()));
    if (sb) {
      try {
        const { data, error } = await withTimeout(sb.from("site_content").select("data").eq("id", 1).maybeSingle(), 3500);
        if (error) throw error;
        const remote = data && data.data ? data.data : {};
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(remote)); } catch (e) {}
        return merge(base, migrate(remote));
      } catch (e) {
        // 서버에 닿지 않으면 마지막으로 받아온 내용 → 없으면 기본값
        console.warn("[KW] Supabase 콘텐츠를 불러오지 못했습니다.", e);
        try {
          const cached = localStorage.getItem(CACHE_KEY);
          if (cached) return merge(base, migrate(JSON.parse(cached)));
        } catch (err) {}
        return base;
      }
    }
    try {
      const draft = localStorage.getItem(CONTENT_KEY);
      if (draft) return merge(base, migrate(JSON.parse(draft)));
    } catch (e) {}
    return base;
  }

  async function saveContent(data) {
    if (sb) {
      await call(sb.from("site_content").upsert({ id: 1, data, updated_at: new Date().toISOString() }), "저장하지 못했어요");
      return;
    }
    localStorage.setItem(CONTENT_KEY, JSON.stringify(data)); // 용량 초과 시 throw
  }
  async function resetContent() {
    if (sb) {
      await call(sb.from("site_content").delete().eq("id", 1));
      return;
    }
    localStorage.removeItem(CONTENT_KEY);
  }
  function hasDraft() {
    return !sb && !!localStorage.getItem(CONTENT_KEY);
  }

  /* ======================= 간단 해시 (브라우저 모드 전용, 보안용 아님) ======================= */
  function hash(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761);
      h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16);
  }

  /* ======================= 관리자 로그인 ======================= */
  async function login(email, pw) {
    if (sb) {
      let error;
      try {
        ({ error } = await sb.auth.signInWithPassword({ email, password: pw }));
      } catch (e) {
        error = e;
      }
      if (error) return { ok: false, msg: isNetErr(error.message) || error.status === 0 ? NET_MSG : "이메일 또는 비밀번호가 올바르지 않아요." };
      if (!(await isAdmin())) {
        await sb.auth.signOut();
        return { ok: false, msg: "관리자로 등록되지 않은 계정이에요. (admins 테이블 등록 필요)" };
      }
      return { ok: true };
    }
    const saved = localStorage.getItem(PW_KEY) || hash(DEFAULT_PW);
    if (hash(pw) !== saved) return { ok: false, msg: "비밀번호가 올바르지 않아요." };
    sessionStorage.setItem("kw_admin", "1");
    return { ok: true };
  }
  async function isAdmin() {
    if (sb) {
      const { data: s } = await sb.auth.getSession();
      if (!s.session) return false;
      const { data, error } = await sb.rpc("is_admin");
      return !error && data === true;
    }
    return sessionStorage.getItem("kw_admin") === "1";
  }
  async function logout() {
    if (sb) await sb.auth.signOut();
    sessionStorage.removeItem("kw_admin");
  }
  async function currentEmail() {
    if (!sb) return "";
    const { data } = await sb.auth.getUser();
    return data.user ? data.user.email : "";
  }
  /* 비밀번호 변경: Supabase 모드는 로그인한 계정의 비밀번호를 변경 */
  async function changePassword(cur, next) {
    if (sb) {
      const email = await currentEmail();
      const { error: e1 } = await sb.auth.signInWithPassword({ email, password: cur });
      if (e1) return { ok: false, msg: "현재 비밀번호가 맞지 않아요." };
      const { error } = await sb.auth.updateUser({ password: next });
      return error ? { ok: false, msg: error.message } : { ok: true };
    }
    const saved = localStorage.getItem(PW_KEY) || hash(DEFAULT_PW);
    if (hash(cur) !== saved) return { ok: false, msg: "현재 비밀번호가 맞지 않아요." };
    localStorage.setItem(PW_KEY, hash(next));
    return { ok: true };
  }

  /* ======================= Q&A ======================= */
  // 공통 형태: { id, name, category, title, body, secret, answered, answer, answeredAt, createdAt, hidden }
  const fromRow = (r) => ({
    id: r.id, name: r.name, category: r.category, title: r.title, body: r.body,
    secret: !!r.secret, answered: r.answered ?? !!r.answer, answer: r.answer || "",
    answeredAt: r.answered_at ? Date.parse(r.answered_at) : null,
    createdAt: Date.parse(r.created_at), hidden: !!r.hidden
  });

  const maskName = (n) => {
    n = String(n || "익명");
    if (n.length <= 1) return n;
    if (n.length === 2) return n[0] + "*";
    return n[0] + "*".repeat(n.length - 2) + n.at(-1);
  };
  function readQna() {
    try { return JSON.parse(localStorage.getItem(QNA_KEY)) || []; } catch (e) { return []; }
  }
  const writeQna = (list) => localStorage.setItem(QNA_KEY, JSON.stringify(list));
  const localView = (q, full) => ({
    id: q.id, name: maskName(q.name), category: q.category,
    title: q.secret && !full ? "비밀글입니다" : q.title,
    body: q.secret && !full ? "" : q.body,
    secret: q.secret, answered: !!q.answer,
    answer: q.secret && !full ? "" : q.answer,
    answeredAt: q.answeredAt, createdAt: q.createdAt, hidden: q.hidden
  });

  /* 방문자용 목록 (비밀글 가림, 숨김 제외) */
  async function qnaPublicList() {
    if (sb) {
      return (await call(sb.rpc("qna_list"), "목록을 불러오지 못했어요")).map(fromRow);
    }
    return readQna().filter((q) => !q.hidden).sort((a, b) => b.createdAt - a.createdAt).map((q) => localView(q, false));
  }
  /* 방문자용 글 보기 — 비밀글은 비밀번호 필요. 실패 시 null */
  async function qnaGet(id, password) {
    if (sb) {
      const data = await call(sb.rpc("qna_get", { p_id: id, p_password: password || null }));
      return data && data[0] ? fromRow(data[0]) : null;
    }
    const q = readQna().find((x) => x.id === id && !x.hidden);
    if (!q) return null;
    if (q.secret && !(password && q.pw === hash(password))) return null;
    return localView(q, true);
  }
  /* 방문자용 존재 여부 (비밀글 여부 확인용) */
  async function qnaPeek(id) {
    return (await qnaPublicList()).find((q) => q.id === id) || null;
  }
  async function qnaAdd({ name, title, body, secret, password, category }) {
    if (sb) {
      const data = await call(sb.rpc("qna_create", {
        p_name: name, p_category: category || "일반", p_title: title, p_body: body,
        p_secret: !!secret, p_password: password
      }), "등록하지 못했어요");
      return { id: data };
    }
    const list = readQna();
    const item = {
      id: "q" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name, title, body, category: category || "일반", secret: !!secret,
      pw: hash(password), createdAt: Date.now(), answer: "", answeredAt: null, hidden: false
    };
    list.push(item);
    writeQna(list);
    return { id: item.id };
  }

  /* 관리자용 */
  async function qnaAdminList() {
    if (sb) {
      const data = await call(
        sb.from("qna")
          .select("id,name,category,title,body,secret,answer,answered_at,hidden,created_at")
          .order("created_at", { ascending: false })
          .limit(500),
        "목록을 불러오지 못했어요"
      );
      return data.map(fromRow);
    }
    return readQna().sort((a, b) => b.createdAt - a.createdAt).map((q) => ({ ...q, answered: !!q.answer }));
  }
  async function qnaUpdate(id, patch) {
    if (sb) {
      const row = {};
      if ("answer" in patch) row.answer = patch.answer;
      if ("answeredAt" in patch) row.answered_at = patch.answeredAt ? new Date(patch.answeredAt).toISOString() : null;
      if ("hidden" in patch) row.hidden = patch.hidden;
      await call(sb.from("qna").update(row).eq("id", id), "저장하지 못했어요");
      return;
    }
    const list = readQna();
    const i = list.findIndex((q) => q.id === id);
    if (i >= 0) { list[i] = { ...list[i], ...patch }; writeQna(list); }
  }
  async function qnaRemove(id) {
    if (sb) {
      await call(sb.from("qna").delete().eq("id", id), "삭제하지 못했어요");
      return;
    }
    writeQna(readQna().filter((q) => q.id !== id));
  }

  /* ======================= 공용 유틸 ======================= */
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nl2br = (s) => esc(s).replace(/\n/g, "<br>");

  function parseDate(s) {
    if (!s) return null;
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  function fmtDate(s, sep = ".") {
    const d = parseDate(s);
    if (!d) return "";
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join(sep);
  }
  function todayStr(now = new Date()) {
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  }
  const toMin = (t) => {
    if (!t) return null;
    const [h, m] = t.split(":").map(Number);
    return h * 60 + (m || 0);
  };

  /* ---------- 운영 요일 ----------
   * 시즌마다 days(운영 요일, 0=일 ~ 6=토. 비어 있으면 매일)
   * periods: [{ name, start, end, days }] — 그 기간에는 이 요일로 운영 (예: 성수기 매일)
   * openDates: 요일과 상관없이 여는 날 (공휴일 등) / closedDates: 쉬는 날 */
  const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
  const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
  const normDays = (d) => (Array.isArray(d) && d.length ? d.map(Number) : ALL_DAYS);
  function daysText(days) {
    const d = normDays(days);
    const set = new Set(d);
    if (set.size === 7) return "매일";
    if (set.size === 5 && [1, 2, 3, 4, 5].every((x) => set.has(x))) return "평일";
    if (set.size === 2 && set.has(0) && set.has(6)) return "토·일";
    return [1, 2, 3, 4, 5, 6, 0].filter((x) => set.has(x)).map((x) => WEEK[x]).join("·");
  }
  const shortDate = (s) => { const d = parseDate(s); return d ? `${d.getMonth() + 1}.${d.getDate()}` : ""; };
  const dayLabel = (s) => { const d = parseDate(s); return d ? `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})` : ""; };
  // 그날 운영하나요? → { open, why: "closed"|"extra"|"period"|"days"|"out", period }
  function dayInfo(season, ds) {
    if (!season.start || ds < season.start || (season.end && ds > season.end)) return { open: false, why: "out" };
    if ((season.closedDates || []).includes(ds)) return { open: false, why: "closed" };
    if ((season.openDates || []).includes(ds)) return { open: true, why: "extra" };
    const dow = parseDate(ds).getDay();
    const per = (season.periods || []).find((p) => p.start && p.start <= ds && (!p.end || p.end >= ds));
    if (per) return { open: normDays(per.days).includes(dow), why: "period", period: per };
    return { open: normDays(season.days).includes(dow), why: "days" };
  }
  const isOpenDay = (season, ds) => dayInfo(season, ds).open;
  // 그날만 다른 운영시간 (예: 12시 오픈) — season.dayHours: [{ date, open, close }]
  const specialHours = (season, ds) => (season.dayHours || []).find((h) => h && h.date === ds && (h.open || h.close)) || null;
  function hoursOn(season, ds) {
    const r = season.regular || season;
    const h = specialHours(season, ds);
    if (!h) return { open: r.open, close: r.close, lastEntry: r.lastEntry, special: false };
    const open = h.open || r.open, close = h.close || r.close;
    // 입장 마감: 마감 시간이 바뀌면 평소와 같은 간격만큼 앞당겨요
    let lastEntry = r.lastEntry;
    const c0 = toMin(r.close), l0 = toMin(r.lastEntry), c1 = toMin(close);
    if (c1 != null && c0 != null && l0 != null && c1 !== c0) {
      const m = Math.max(0, c1 - (c0 - l0));
      lastEntry = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    }
    return { open, close, lastEntry, special: true };
  }
  // 평소 요일만으로 여는 날인가요? (직접 수정한 날 빼고)
  const baseOpenDay = (season, ds) => dayInfo({ ...season, openDates: [], closedDates: [] }, ds).open;
  function addDays(ds, n) { const d = parseDate(ds); d.setDate(d.getDate() + n); return todayStr(d); }
  // from(포함) 이후 첫 운영일
  function nextOpenDay(season, from) {
    if (!season.start) return null;
    let ds = from < season.start ? season.start : from;
    for (let i = 0; i < 400; i++, ds = addDays(ds, 1)) {
      if (season.end && ds > season.end) return null;
      if (isOpenDay(season, ds)) return ds;
    }
    return null;
  }
  // 사이트에 보여줄 운영 요일 설명: 기본 요일 + 기간별 요일
  function scheduleText(season) {
    const base = `${daysText(season.days)} 운영`;
    const pers = (season.periods || []).filter((p) => p.start).map((p) => `${p.name || "특별 기간"}(${shortDate(p.start)}${p.end ? ` - ${shortDate(p.end)}` : " -"}) ${daysText(p.days)}`);
    // 사이트용: 기간 이름(성수기 등) 없이 날짜만
    const dated = (season.periods || []).filter((p) => p.start).map((p) => `${shortDate(p.start)}${p.end ? ` - ${shortDate(p.end)}` : " -"} ${daysText(p.days)} 운영`);
    return { base, periods: pers, dated, text: [base, ...pers].join(" · ") };
  }

  /* 시즌 상태: key = tbd | upcoming | open | before | after | closedDay | offDay | ended */
  function seasonStatus(season, now = new Date()) {
    const start = parseDate(season.start);
    const end = parseDate(season.end);
    const ts = todayStr(now);
    const today = parseDate(ts);
    const period = start ? `${fmtDate(season.start)} - ${end ? fmtDate(season.end) : "미정"}` : "일정 공개 예정";
    if (!start) return { key: "tbd", label: "새 시즌 준비중", short: "준비중", period };
    if (today < start) {
      const dday = Math.round((start - today) / 86400000);
      return { key: "upcoming", label: `오픈까지 D-${dday}`, short: "오픈 예정", period, dday, next: nextOpenDay(season, ts) };
    }
    if (end && today > end) return { key: "ended", label: "시즌 종료", short: "시즌 종료", period };
    const info = dayInfo(season, ts);
    if (!info.open) {
      const next = nextOpenDay(season, addDays(ts, 1));
      const nx = next ? ` · 다음 운영 ${dayLabel(next)}` : "";
      return info.why === "closed"
        ? { key: "closedDay", label: "오늘 휴관", day: "오늘 휴관", short: "오늘 휴관", period, next, sub: nx.slice(3) }
        : { key: "offDay", label: "오늘 휴무", day: "오늘 휴무", short: "오늘 휴무", period, next, sub: nx.slice(3) };
    }
    // '운영중'은 시즌 중인지 오늘 여는지 헷갈려서, 오늘 날짜 기준 짧은 표시로 보여요
    const cur = now.getHours() * 60 + now.getMinutes();
    const c = toMin(season.close);
    if (c != null && cur >= c) {
      const next = nextOpenDay(season, addDays(ts, 1));
      return { key: "after", label: "오늘 운영 마감", day: "오늘 운영 마감", short: "운영 마감", period, next, sub: next ? `다음 운영 ${dayLabel(next)}` : "" };
    }
    return { key: "open", label: "오늘 운영", day: "오늘 운영", short: "오늘 운영", period };
  }

  /* 스크롤 등장 효과 (통통 튀어오르기)
   * .rv 블록은 통째로, 카드 묶음(POP_GROUPS)은 안의 카드가 하나씩 차례로 나타나요 */
  const POP_GROUPS = ".spot-grid, .ride-grid, .rule-grid, .park-grid, .photo-grid, .news-list, .info-cards, .price-boards, .values, .stats, .steps, .support, .conv, .season-list, .map-list, .prep-row, .duo, .d-two, .disc, .h-quick, .h-rules, .help-cards, .h-faq";
  let popIO = null;
  function pop(root = document) {
    const all = root.querySelectorAll(".rv:not(.in)");
    if (!("IntersectionObserver" in window)) { all.forEach((el) => el.classList.add("in")); return; }
    popIO = popIO || new IntersectionObserver((es) => {
      let n = 0;
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        popIO.unobserve(el);
        if (el.classList.contains("rv-c")) {
          // 같이 보인 카드끼리 0.08초씩 차례로
          el.style.setProperty("--d", `${Math.min(n++, 8) * 0.08}s`);
          const done = () => el.classList.add("done"); // 끝나면 효과를 걷어내서 카드 hover 가 다시 동작
          el.addEventListener("animationend", (ev) => { if (ev.target === el) done(); });
          setTimeout(done, 1700);
        }
        el.classList.add("in");
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    all.forEach((el) => {
      if (el.matches(POP_GROUPS) && el.children.length > 1) {
        el.classList.add("rv-g", "in");
        [...el.children].forEach((c) => { c.classList.add("rv-c"); popIO.observe(c); });
      } else popIO.observe(el);
    });
  }

  const TARGETS = {
    all: "전체 이용 가능",
    toddler: "유아 전용 (5세 이하)",
    kids: "어린이 전용",
    infant: "24개월 미만 보호자 동반 가능"
  };
  const heightLabel = (h) => (h ? `${h}cm 이상` : "별도 키 제한 없음");

  return {
    mode, configMissingLib, resolveSeason, BREAK_PRESETS, rideBreaks, breakGroups, rideGroup, withBase, mapImage, mapCrop, fitCrop, fitCrops, guardianOk,
    getContent, saveContent, resetContent, hasDraft, clone,
    login, logout, isAdmin, currentEmail, changePassword,
    qnaPublicList, qnaGet, qnaPeek, qnaAdd, qnaAdminList, qnaUpdate, qnaRemove,
    esc, nl2br, fmtDate, todayStr, seasonStatus, TARGETS, heightLabel, maskName,
    WEEK, daysText, dayInfo, isOpenDay, nextOpenDay, scheduleText, dayLabel, shortDate, addDays, specialHours, hoursOn, baseOpenDay, pop, rideOff, posList
  };
})();
