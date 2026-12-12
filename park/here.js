/* 상상체험 키즈월드 — 현장 안내 (QR로 여는 휴대폰용 한 장 페이지)
 * 내용은 관리자에서 입력한 값(운영시간·쉬는 시간·지도·편의시설·이용수칙·FAQ·연락처)을 그대로 써요.
 */
(function () {
  const { esc, nl2br, seasonStatus, TARGETS, heightLabel } = KW;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  let C = null, MAPAPI = null, PINS = [], SHEET_ID = null;

  const rides = () => (C.attractions || []).filter((a) => a.visible !== false);
  const toMin = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || "").trim()); return m ? +m[1] * 60 + +m[2] : null; };
  const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
  const CAT_KEY = { "기구": "ride", "에어바운스": "bounce", "놀이기구": "ride", "놀이시설": "play", "체험": "make", "RC": "rc", "게임": "game" };
  const catKey = (c) => CAT_KEY[c] || "etc";

  // 그림 지도(27~28 부산)일 때만 화장실 위치를 핀으로 보여줘요
  const TOILETS = [[8, 16.5], [29.5, 16.5], [66.2, 16.5], [84.9, 16.5]];

  function buildPins() {
    const pins = rides().map((a, i) => ({ id: a.id, x: a.pos?.x, y: a.pos?.y, num: i + 1, label: a.name, sub: a.category, kind: "ride", cls: "c-" + catKey(a.category), cat: a.category }));
    // 쉼터 · 편의시설은 여러 곳일 수 있어요 (위치마다 핀 하나씩)
    const many = (o, key, base) => {
      const list = KW.posList(o);
      if (!list.length) return pins.push({ ...base, id: key });
      list.forEach((pp, n) => pins.push({ ...base, id: n ? `${key}~${n}` : key, x: pp.x, y: pp.y, sub: list.length > 1 ? `${base.sub ? base.sub + " · " : ""}${list.length}곳 중 ${n + 1}` : base.sub }));
    };
    (C.amenities || []).forEach((m, i) => many(m, "am" + i, { label: m.name, kind: "place", cat: "편의", group: /매점|카페|식/.test(m.name) ? "food" : "amen" }));
    (C.rest?.zones || []).forEach((z, i) => many(z, "rz" + i, { label: z.name, sub: "쉼터", kind: "place", cat: "편의", group: "rest" }));
    if (/map-busan-2728\.svg$/.test(KW.mapImage(C))) pins.push({ id: "gate", x: 60.7, y: 93, label: "입구 · 안내", sub: "도움이 필요하면 여기로", kind: "place", cls: "gate", cat: "편의", group: "gate" });
    if (/map-busan-2728\.svg$/.test(KW.mapImage(C))) TOILETS.forEach(([x, y], i) => pins.push({ id: "wc" + i, x, y, label: "화장실", sub: "위쪽 벽", kind: "place", cls: "wc", cat: "편의", group: "wc" }));
    return pins;
  }

  /* ---------- 지금 상태 (쉬는 시간 안내) ---------- */
  function nowInfo() {
    const s = C.season, st = seasonStatus(s);
    if (st.key !== "open") {
      const days = s.start ? `운영 요일 ${KW.scheduleText(s).base}` : "";
      const nx = st.next ? `다음 운영 ${KW.dayLabel(st.next)}` : "";
      const m = {
        tbd: ["새 시즌 준비 중", "일정이 정해지면 홈페이지에 안내해 드려요."],
        upcoming: [st.label, nx || st.period],
        ended: ["이번 시즌 운영 종료", "다음 시즌에 또 만나요!"],
        closedDay: [nx || "오늘 휴관", days],
        offDay: [nx || "오늘 휴무", days],
        after: ["오늘 운영 마감", nx || "오늘도 즐거우셨나요? 또 만나요!"]
      }[st.key] || [st.label, ""];
      return { tone: "grey", big: m[0], text: m[1] };
    }
    const now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
    const close = toMin(s.close), last = toMin(s.lastEntry), open = toMin(s.open);
    if (open != null && cur < open) return { tone: "grass", big: `${s.open}부터 입장해요`, text: `${s.close}까지 운영 · 입장 마감 ${s.lastEntry}` };
    if (close != null && close - cur <= 30) return { tone: "sun", big: `마감 ${close - cur}분 전`, text: "소지품을 꼭 챙겨 주세요." };
    return { tone: "grass", big: `${s.close}까지 운영해요`, text: last != null && cur > last ? "오늘 입장은 마감됐어요." : `입장 마감 ${s.lastEntry}` };
  }
  function drawNow() {
    const n = nowInfo(), el = $("#nowCard");
    if (!el) return;
    el.className = "h-now tone-" + n.tone;
    el.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="34" r="24" fill="#fff"/><path d="M32 20v14l9 6" stroke="currentColor" stroke-width="5" stroke-linecap="round" fill="none"/></svg>
      <div><b>${esc(n.big)}</b><p>${esc(n.text)}</p></div>`;
  }

  /* ---------- 기구 쉬는 시간 (점심시간 · 점검) — 관리자 '기구 쉬는 시간'의 조별 시간을 따라요 ---------- */
  let openId = "";
  const nowMinF = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
  const openToday = () => seasonStatus(C.season).key === "open";
  // 오늘 운휴하는 기구
  const isOff = (a) => KW.rideOff(a);
  const offMsg = (a) => `<p class="brk-msg off"><i aria-hidden="true"></i><span><b>오늘은 운휴예요</b>${esc(a.offNote || "오늘은 이 기구를 이용할 수 없어요.")}</span></p>`;
  const dayOn = () => !["tbd", "upcoming", "ended", "closedDay", "offDay"].includes(seasonStatus(C.season).key);
  function drawOff() {
    const el = $("#offNow");
    if (!el) return;
    const list = dayOn() ? rides().filter(isOff) : [];
    el.hidden = !list.length;
    el.innerHTML = list.length ? `<div class="off-h"><i aria-hidden="true"></i><b>오늘 운휴 ${list.length}개</b><span>오늘은 이용할 수 없어요</span></div>
      <div class="off-chips">${list.map((a) => `<button data-focus="${esc(a.id)}">${esc(a.name)}</button>`).join("")}</div>` : "";
    $$("#hmap .kwpin").forEach((x) => x.classList.toggle("off", !!list.find((a) => String(a.id) === x.dataset.pin)));
  }
  // 기구 하나의 오늘 쉬는 시간 목록
  function slotsOf(a) {
    const b = KW.rideBreaks(a, C.rideBreaks || {});
    return [["점심시간", b.lunch], ["1차 점검", b.check1], ["2차 점검", b.check2]].map(([name, v]) => {
      if (!v) return null;
      const [s, e] = String(v).split("-").map((t) => toMin(t.trim()));
      return s == null || e == null ? null : { name, s, e };
    }).filter(Boolean);
  }
  // 오늘 쉬는 시간 — 점심 · 1차 · 2차 점검 작은 표 (지금 쉬는 칸만 주황)
  function breakTimes(a) {
    const list = slotsOf(a);
    if (!list.length) return `<p class="bk-none">이 기구는 쉬는 시간 없이 운영해요.</p>`;
    const cur = nowMinF(), live = openToday();
    const st = (x) => (!live ? "" : cur >= x.e ? "past" : cur >= x.s ? "now" : "");
    return `<table class="bk-tbl" aria-label="오늘 쉬는 시간"><tr>${list.map((x) => `<th class="${st(x)}">${x.name}</th>`).join("")}</tr><tr>${list.map((x) => `<td class="${st(x)}">${hm(x.s)} - ${hm(x.e)}</td>`).join("")}</tr></table>`;
  }
  function breakState(a) {
    if (!a || !openToday() || isOff(a)) return null;
    const b = KW.rideBreaks(a, C.rideBreaks || {});
    const cur = nowMinF();
    let soon = null;
    for (const [kind, slot] of [["lunch", b.lunch], ["check", b.check1], ["check", b.check2]]) {
      if (!slot) continue;
      const [s, e] = String(slot).split("-").map((t) => toMin(t.trim()));
      if (s == null || e == null) continue;
      if (cur >= s && cur < e) return { now: true, kind, s, e, left: Math.max(1, Math.ceil(e - cur)) };
      if (!soon && s > cur && s - cur <= 20) soon = { now: false, kind, s, e, in: Math.max(1, Math.ceil(s - cur)) };
    }
    return soon;
  }
  const breakMsg = (bs) => !bs ? "" : bs.now
    ? `<p class="brk-msg now"><i aria-hidden="true"></i><span><b>${bs.kind === "lunch" ? "지금 점심시간이라 쉬고 있어요!" : "지금 점검 중이에요!"}</b>${bs.left}분 뒤 ${hm(bs.e)}에 다시 이용할 수 있어요.</span></p>`
    : `<p class="brk-msg soon"><i aria-hidden="true"></i><span><b>${bs.in}분 뒤 ${hm(bs.s)}부터 ${bs.kind === "lunch" ? "점심시간" : "점검"}이에요</b>${hm(bs.e)}에 다시 이용할 수 있어요.</span></p>`;
  // 지금 쉬는 기구 알림 + 지도 핀 표시 (쉬는 시간에만 떠요)
  let ntOpen = false, ntKey = "", ntClosed = "";
  function drawBreaks() {
    const now = rides().map((a) => ({ a, bs: breakState(a) })).filter((x) => x.bs && x.bs.now);
    ntKey = now.map((x) => x.a.id).join(",");
    const el = $("#brkNow");
    if (el) {
      const show = now.length && ntKey !== ntClosed;
      el.hidden = !show;
      el.classList.toggle("open", ntOpen);
      if (show) {
        const byEnd = new Map();
        now.forEach((x) => { if (!byEnd.has(x.bs.e)) byEnd.set(x.bs.e, []); byEnd.get(x.bs.e).push(x); });
        const groups = [...byEnd.entries()].sort((p, q) => p[0] - q[0]);
        const [e0, xs0] = groups[0];
        el.innerHTML = `<div class="nt-bar"><i class="nt-dot" aria-hidden="true"></i>
            <button class="nt-main" data-nt="toggle" aria-expanded="${ntOpen}"><b>지금 쉬는 기구 ${now.length}개</b><span>${groups.length > 1 ? "먼저 " : ""}${hm(e0)}에 다시 열어요 · ${xs0[0].bs.left}분 뒤</span></button>
            <button class="nt-more" data-nt="toggle">${ntOpen ? "접기" : "보기"}</button><button class="nt-x" data-nt="close" aria-label="알림 닫기">×</button></div>
          <div class="nt-list">${groups.map(([e, xs]) => `<p>${hm(e)}에 다시 열어요</p><div>${xs.map(({ a }) => `<button data-focus="${esc(a.id)}">${esc(a.name)}</button>`).join("")}</div>`).join("")}</div>`;
      }
    }
    const ids = new Set(now.map((x) => String(x.a.id)));
    $$("#hmap .kwpin").forEach((x) => x.classList.toggle("brk", ids.has(x.dataset.pin)));
  }
  const rideFacts = (a) => `<ul class="sh-facts"><li><span>키</span>${esc(heightLabel(a.heightMin))}</li><li><span>대상</span>${esc(TARGETS[a.target || "all"])}</li>
          <li><span>보호자</span>${KW.guardianOk(a) ? "함께 이용할 수 있어요" : "어린이만 이용해요"}</li></ul>
        ${isOff(a) ? "" : breakTimes(a)}
        ${(a.cautions || []).length ? `<p class="sh-caution">${esc(a.cautions[0])}</p>` : ""}`;

  /* ---------- 아래 정보 칸 ---------- */
  const shPhoto = (src) => (!src ? `<div class="sh-photo none"><span class="noimg"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/></svg>이미지 준비중입니다</span></div>` : `<div class="sh-photo"><img class="bg" src="${esc(KW.withBase(src))}" alt="" aria-hidden="true"><img src="${esc(KW.withBase(src))}" alt="" loading="lazy"></div>`);
  function sheet(id) {
    const el = $("#sheet");
    SHEET_ID = id;
    const p = PINS.find((x) => String(x.id) === String(id));
    if (!p) { el.innerHTML = `<p class="sh-hint">지도에서 번호나 네모를 눌러보세요.</p>`; return; }
    if (p.kind === "ride") {
      const a = rides().find((x) => x.id === p.id);
      el.innerHTML = `${shPhoto(a.image)}<div class="sh-head"><div><span class="cat c-${catKey(a.category)}">${esc(a.category)}</span><h3>${esc(a.name)}</h3></div></div>
        ${isOff(a) ? offMsg(a) : breakMsg(breakState(a))}
        ${rideFacts(a)}
        <a class="btn line sm" href="index.html#/rides/${encodeURIComponent(a.id)}">자세히 보기</a>`;
    } else if (p.group === "gate") {
      el.innerHTML = `<div class="sh-head"><div><span class="cat c-place">안내</span><h3>입구 안내데스크</h3></div></div><p>도움이 필요하면 언제든 찾아주세요. 분실물도 이곳에서 보관해요.</p>`;
    } else if (p.group === "wc") {
      el.innerHTML = `<div class="sh-head"><div><h3>화장실</h3></div></div><p>행사장 위쪽 벽을 따라 네 곳에 있어요. 가장 가까운 곳을 이용해 주세요.</p>`;
    } else {
      const m = [...(C.amenities || []), ...(C.rest?.zones || [])].find((x) => x.name === p.label) || {};
      const cnt = KW.posList(m).length;
      el.innerHTML = `${shPhoto(m.image)}<div class="sh-head"><div><span class="cat c-place">${p.group === "rest" ? "쉼터" : "편의시설"}</span><h3>${esc(p.label)}</h3></div></div>
        <p>${esc(m.desc || "")}</p>${cnt > 1 ? `<p class="sh-many">행사장에 모두 ${cnt}곳 있어요. 지도에서 가까운 곳을 찾아보세요.</p>` : ""}`;
    }
  }
  function showGroup(group, title) {
    const ids = new Set(PINS.filter((p) => p.group === group && p.x != null).map((p) => String(p.id)));
    $$("#hmap [data-pin]").forEach((x) => x.classList.toggle("dim", ids.size > 0 && !ids.has(x.dataset.pin)));
    $("#mapReset").hidden = false;
    $("#map").scrollIntoView({ behavior: "smooth", block: "start" });
    MAPAPI && MAPAPI.reset();
    if (group === "wc") { sheet("wc0"); if (!ids.size) $("#sheet").innerHTML = `<p>${esc(title)} 위치는 가까운 안전요원에게 물어봐 주세요.</p>`; return; }
    const list = PINS.filter((p) => p.group === group);
    $("#sheet").innerHTML = list.length
      ? `<h3 class="sh-t">${esc(title)}</h3><ul class="sh-list">${list.map((p) => `<li><button data-focus="${esc(p.id)}" ${p.x == null ? "disabled" : ""}><b>${esc(p.label)}</b><small>${esc(p.sub || "")}</small></button></li>`).join("")}</ul>`
      : `<p>${esc(title)} 정보가 아직 없어요.</p>`;
  }
  function focusPin(id) {
    $$("#hmap [data-pin]").forEach((x) => x.classList.remove("dim"));
    $("#map").scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => MAPAPI && MAPAPI.focus(String(id), 2.4, false), 250);
    $$("#hmap .kwpin.on").forEach((x) => x.classList.remove("on"));
    setTimeout(() => $(`#hmap .kwpin[data-pin="${CSS.escape(String(id))}"]`)?.classList.add("on"), 520);
    sheet(id);
  }

  /* ---------- 기구 찾기: 이름을 넣은 것만 보여주고, 누르면 바로 아래로 펼쳐요 ---------- */
  function drawFind() {
    const q = ($("#q")?.value || "").trim().replace(/\s/g, "");
    const box = $("#findList");
    if (!q) { box.innerHTML = ""; return; }
    const list = PINS.filter((p) => p.kind === "ride").filter((p) => {
      const a = rides().find((x) => x.id === p.id);
      return a.name.replace(/\s/g, "").includes(q);
    });
    if (list.length === 1) openId = String(list[0].id); // 하나만 찾으면 바로 펼쳐요
    box.innerHTML = list.length ? list.map((p) => {
      const a = rides().find((x) => x.id === p.id), bs = breakState(a);
      const on = String(openId) === String(p.id);
      return `<li class="${on ? "open" : ""}"><button data-open="${esc(p.id)}" aria-expanded="${on}"><i class="num c-${catKey(a.category)}">${p.num}</i><span><b>${esc(a.name)}</b></span>${isOff(a) ? `<em class="brk-badge off">운휴</em>` : bs && bs.now ? `<em class="brk-badge">쉬는 중</em>` : ""}<em class="fd-arrow" aria-hidden="true">›</em></button>
          ${on ? `<div class="fd">${shPhoto(a.image)}${isOff(a) ? offMsg(a) : breakMsg(bs)}${rideFacts(a)}<div class="fd-btns">${p.x != null ? `<button class="btn line sm" data-focus="${esc(p.id)}">지도에서 위치 보기</button>` : ""}<a class="btn blue sm" href="index.html#/rides/${encodeURIComponent(a.id)}">자세히 보기 ›</a></div></div>` : ""}</li>`;
    }).join("") : `<li class="none">'${esc($("#q").value.trim())}' 기구를 찾지 못했어요.</li>`;
  }

  /* ---------- 화면 ---------- */
  function render() {
    const s = C.season, st = seasonStatus(s), v = C.visit;
    PINS = buildPins();
    const conv = (v.conveniences || []).map((c) => c.name + (c.note ? ` (${c.note})` : ""));
    $("#app").innerHTML = `
    <header class="h-top">
      <a href="index.html" class="logo"><img src="${esc(C.brand.logo || "../assets/img/logo.png")}" alt="상상체험 키즈월드"></a>
      <span class="h-title"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" fill="#FF6F7D"/><circle cx="12" cy="10" r="2.6" fill="#fff"/></svg>현장 안내</span>
      <span class="h-st"><i class="dot ${st.key}"></i>${esc(st.short)}</span>
    </header>

    <section class="h-hello">
      <p class="hi">${esc(KW.dayLabel(KW.todayStr()))}</p>
      <h1>${esc(s.open)} - ${esc(s.close)}</h1>
      <p class="sub">${s.todaySpecial ? "오늘만 운영시간이 달라요 · " : ""}입장 마감 ${esc(s.lastEntry)} · ${esc(v.addressDetail)}</p>
      ${s.notice ? `<a class="h-notice" href="index.html#/news"><b>알림</b>${esc(s.notice)} ›</a>` : ""}
      ${(C.notices || []).filter((n) => n.pinned && n.visible !== false && n.title).slice(0, 1).map((n) => `<a class="h-notice" href="index.html#/news/${encodeURIComponent(n.id)}"><b>공지</b>${esc(n.title)} ›</a>`).join("")}
    </section>

    <div class="h-body">
      <div id="nowCard" class="h-now"></div>

      <nav class="h-quick" aria-label="바로 찾기">
        <button data-group="wc"><span class="qi" style="background:#7FCDF4"><svg viewBox="0 0 40 40"><circle cx="13" cy="9" r="4" fill="#fff"/><rect x="8" y="15" width="10" height="16" rx="3" fill="#fff"/><circle cx="27" cy="9" r="4" fill="#fff"/><path d="M27 14l7 15H20z" fill="#fff"/></svg></span>화장실</button>
        <button data-group="food"><span class="qi" style="background:#FF6F7D"><svg viewBox="0 0 40 40"><path d="M9 16h22l-3 16H12z" fill="#fff"/><path d="M15 16l2-8M25 16l-2-8" stroke="#fff" stroke-width="3"/></svg></span>매점</button>
        <button data-group="rest"><span class="qi" style="background:#8A6BE0"><svg viewBox="0 0 40 40"><path d="M20 7L5 32h30z" fill="#fff"/><path d="M20 7v25M17 32l3-9 3 9" stroke="#8A6BE0" stroke-width="2.5" fill="none"/></svg></span>쉼터</button>
        <a href="#find"><span class="qi" style="background:#2E5BDB"><svg viewBox="0 0 40 40"><circle cx="17" cy="17" r="9" fill="none" stroke="#fff" stroke-width="4"/><path d="M24 24l8 8" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg></span>기구 찾기</a>
        <a href="#rules"><span class="qi" style="background:#FFC83D"><svg viewBox="0 0 40 40"><rect x="10" y="8" width="20" height="26" rx="4" fill="#fff"/><path d="M14 17l2.5 2.5 4-4.5M14 26l2.5 2.5 4-4.5" stroke="#E5A100" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>이용수칙</a>
        <a href="#help"><span class="qi" style="background:#3FAE5A"><svg viewBox="0 0 40 40"><path d="M20 33s-12-7-12-16a7 7 0 0 1 12-5 7 7 0 0 1 12 5c0 9-12 16-12 16z" fill="#fff"/></svg></span>도움 요청</a>
      </nav>

      <div class="h-off" id="offNow" role="status" hidden></div>

      <div class="h-brk" id="brkNow" role="status" hidden></div>

      <section class="h-sec" id="map">
        <div class="h-h"><h2>놀이 지도 · 기구 찾기</h2><button class="h-link" id="mapReset" hidden>전체 보기</button></div>
        <p class="h-desc">번호를 누르면 아래에 정보가 나와요. 두 손가락으로 크게 볼 수 있어요.</p>
        <div id="hmap">${KWMap.html({ src: KW.mapImage(C), pins: PINS })}</div>
        <div class="sheet" id="sheet"></div>
        <div class="h-find" id="find">
          <h3 class="h-sub">기구 찾기</h3>
          <label class="h-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5L20 20" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><input type="search" id="q" placeholder="기구 이름으로 찾기 (예: 짚라인)" autocomplete="off" aria-label="기구 이름으로 찾기"></label>
          <ul class="find-list" id="findList"></ul>
        </div>
      </section>

      <section class="h-sec" id="rules">
        <div class="h-h"><h2>꼭 지켜주세요</h2></div>
        <ol class="h-rules">${C.rules.map((r) => `<li>${esc(r.title)}</li>`).join("")}</ol>
      </section>

      <section class="h-sec" id="help">
        <div class="h-h"><h2>도움이 필요하면</h2></div>
        <div class="help-cards">
          <div class="hc coral"><b>아이를 잃어버렸어요</b><p>오늘 찍은 아이 사진이 있다면 가까운 직원에게 보여 주세요. 사진이 없다면 아이 옷차림과 마지막으로 본 곳을 알려 주세요.</p></div>
          <div class="hc sky"><b>물건을 잃어버렸거나 주웠어요</b><p>가까운 직원에게 말씀해 주세요. 찾은 물건은 입구 안내데스크에서 보관해요.</p></div>
          <div class="hc grass"><b>다쳤거나 몸이 안 좋아요</b><p>가까운 직원이나 안전요원에게 알려 주시면 바로 도와드려요.</p></div>
        </div>
        <div class="help-gate">
          <p>도움이 필요하면 <b>입구 안내데스크</b>를 찾아주세요.</p>
          <button class="btn line sm" data-focus="gate">위치 보기</button>
        </div>
        ${conv.length ? `<p class="h-conv"><b>편의 서비스</b>${conv.map(esc).join(" · ")}</p>` : ""}
        <div class="h-faq">${(C.faq || []).slice(0, 5).map((f) => `<details><summary>${esc(f.q)}</summary><p>${nl2br(f.a)}</p></details>`).join("")}</div>
      </section>

      <footer class="h-foot">
        <a class="btn blue full" href="index.html">키즈월드 홈페이지 보기</a>
        <p>${esc(v.address)} ${esc(v.addressDetail)}<br>${esc(C.contact.copyright)}</p>
      </footer>
    </div>

    <nav class="h-bar" aria-label="빠른 이동">
      <a href="#map" class="on">지도</a><a href="#find">기구</a><a href="#rules">수칙</a><a href="#help">도움</a>
    </nav>`;

    drawNow();
    sheet(null);
    // 휴대폰에서는 지도를 화면 높이에 맞춰 크게 (옆으로 끌어서 보기)
    const root = $("#hmap .kwmap"), view = $(".kwmap-view", root), stage = $(".kwmap-stage", root), img = $("img", stage);
    const fit = () => { if (img.naturalWidth) stage.style.width = Math.max(view.clientWidth, view.clientHeight * (img.naturalWidth / img.naturalHeight)) + "px"; };
    if (img.complete) fit(); else img.addEventListener("load", fit);
    window.addEventListener("resize", fit);
    MAPAPI = KWMap.bind(root, { pins: PINS, onSelect: (id) => sheet(id), startCenter: true });
    drawFind();
    drawBreaks();
    bind();
  }

  function bind() {
    drawOff();
    // 스크롤 등장 효과 (통통) — 첫 화면 인사말은 바로 보여요
    document.querySelectorAll("#app .h-sec:not(#map), #app .h-quick, #app .h-rules, #app .help-cards, #app .h-faq").forEach((el) => el.classList.add("rv"));
    KW.pop();
    $(".h-quick").addEventListener("click", (e) => {
      const b = e.target.closest("[data-group]");
      if (b) showGroup(b.dataset.group, b.textContent.trim());
    });
    document.addEventListener("click", (e) => {
      const f = e.target.closest("[data-focus]");
      if (f) focusPin(f.dataset.focus);
    });
    $("#brkNow").addEventListener("click", (e) => {
      const t = e.target.closest("[data-nt]");
      if (t) { if (t.dataset.nt === "close") { ntClosed = ntKey; ntOpen = false; } else ntOpen = !ntOpen; drawBreaks(); }
      else if (e.target.closest("[data-focus]")) { ntOpen = false; drawBreaks(); }
    });
    $("#mapReset").addEventListener("click", () => {
      $$("#hmap [data-pin]").forEach((x) => x.classList.remove("dim"));
      $("#mapReset").hidden = true;
      MAPAPI && MAPAPI.reset();
      sheet(null);
    });
    $("#q").addEventListener("input", () => { openId = ""; drawFind(); });
    $("#findList").addEventListener("click", (e) => {
      const b = e.target.closest("[data-open]");
      if (!b) return;
      openId = String(openId) === b.dataset.open ? "" : b.dataset.open;
      drawFind();
      if (openId) $(`#findList [data-open="${CSS.escape(openId)}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    // 아래 버튼: 누른 곳 / 보고 있는 곳에 색을 칠해요
    const bar = [...document.querySelectorAll(".h-bar a")], secs = bar.map((a) => $(a.getAttribute("href")));
    let lock = 0;
    const mark = (i) => bar.forEach((a, j) => { a.classList.toggle("on", j === i); if (j === i) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    bar.forEach((a, i) => a.addEventListener("click", () => { mark(i); lock = Date.now() + 900; }));
    const spy = () => {
      if (Date.now() < lock) return;
      let cur = 0;
      secs.forEach((el, i) => { if (el && el.getBoundingClientRect().top <= 140) cur = i; });
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = secs.length - 1;
      mark(cur);
    };
    addEventListener("scroll", spy, { passive: true });
    spy();
  }

  (async () => {
    try {
      C = await KW.getContent();
      C.season = KW.resolveSeason(C);
      render();
      // 30초마다: 지금 상태 · 쉬는 기구 · 열려 있는 정보 칸을 새로 그려요
      setInterval(() => {
        C.season = KW.resolveSeason(C);
        drawNow(); drawBreaks(); drawOff();
        if (SHEET_ID && PINS.find((p) => String(p.id) === String(SHEET_ID) && p.kind === "ride")) sheet(SHEET_ID);
        if ($("#q")?.value.trim()) drawFind();
      }, 30000);
    } catch (e) {
      $("#app").innerHTML = `<p class="loading">안내를 불러오지 못했어요. 잠시 후 다시 열어주세요.</p>`;
    }
  })();
})();
