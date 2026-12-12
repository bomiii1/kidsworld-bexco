/* 상상체험 키즈월드 — 놀이공원형 디자인 (park)
 * 데이터·관리자는 기존 그대로(KW, KWMap) 쓰고, 화면 구성과 디자인만 새로 만들었어요.
 */
(function () {
  const { esc, nl2br, seasonStatus, fmtDate, TARGETS, heightLabel } = KW;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const view = $("#view");
  let C = null;

  /* ================= 공통 ================= */
  const tel = (p) => `tel:${String(p || "").replace(/[^0-9]/g, "")}`;
  const rides = () => (C.attractions || []).filter((a) => a.visible !== false);
  const ticketUrl = () => C.season.ticketUrl || "#/guide";
  const ticketLabel = () => C.season.ticketLabel || "예매하기";
  const period = (s) => (s.start ? `${fmtDate(s.start)} - ${s.end ? fmtDate(s.end) : "미정"}` : "일정 공개 예정");
  const toMin = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || "").trim()); return m ? +m[1] * 60 + +m[2] : null; };

  // 분류 → 색·그림 (분류 이름이 바뀌어도 기본 그림으로 보여요)
  const CAT_KEY = { "기구": "ride", "체험": "make", "에어바운스": "bounce", "놀이기구": "ride", "놀이시설": "play", "RC": "rc", "게임": "game" };

  const catKey = (c) => CAT_KEY[c] || "etc";
  const ICON = {
    bounce: '<path d="M10 52V26l6-6 6 6v6h20v-6l6-6 6 6v26z"/><path d="M26 52V42a6 6 0 0 1 12 0v10"/><path d="M8 52h48"/><circle cx="16" cy="14" r="3"/><circle cx="48" cy="14" r="3"/>',
    ride: '<circle cx="32" cy="26" r="17"/><path d="M32 9v34M15 26h34M20 14l24 24M44 14L20 38"/><path d="M24 56l8-13 8 13M20 56h24"/>',
    play: '<path d="M14 56V14h8v42M14 24h8M14 34h8M14 44h8"/><path d="M22 18c10 0 12 8 18 20s8 16 16 16"/>',
    make: '<rect x="10" y="36" width="18" height="16" rx="3"/><rect x="36" y="36" width="18" height="16" rx="3"/><rect x="22" y="18" width="20" height="16" rx="3"/><path d="M15 36v-3M23 36v-3M41 36v-3M49 36v-3M28 18v-3M36 18v-3"/>',
    rc: '<path d="M10 42v-8l5-10h22l6 10h8l3 8z"/><circle cx="20" cy="44" r="5"/><circle cx="44" cy="44" r="5"/><path d="M40 20l6-10M46 10l4 2"/>',
    game: '<path d="M18 22h28a10 10 0 0 1 10 10l2 12a6 6 0 0 1-11 4l-5-6H22l-5 6a6 6 0 0 1-11-4l2-12a10 10 0 0 1 10-10z"/><path d="M20 30v8M16 34h8"/><circle cx="42" cy="31" r="2"/><circle cx="47" cy="36" r="2"/>',
    etc: '<path d="M32 10l6 14 15 1-12 10 4 15-13-8-13 8 4-15-12-10 15-1z"/>'
  };
  const icon = (k, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 64 64" aria-hidden="true">${ICON[k] || ICON.etc}</svg>`;

  // 작은 일러스트 (섹션 제목 옆)
  const DECO = {
    balloon: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6c-12 0-19 9-19 18 0 11 12 18 16 24h6c4-6 16-13 16-24 0-9-7-18-19-18z" fill="#FF6F7D"/><path d="M32 6c-5 0-7 9-7 18 0 11 4 18 5 24h4c1-6 5-13 5-24 0-9-2-18-7-18z" fill="#FFC83D"/><rect x="27" y="50" width="10" height="8" rx="2" fill="#C98A55"/></svg>',
    pin: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 60S12 40 12 25a20 20 0 0 1 40 0c0 15-20 35-20 35z" fill="#2E5BDB"/><circle cx="32" cy="25" r="8" fill="#fff"/><path d="M6 58h52" stroke="#5CC172" stroke-width="5" stroke-linecap="round"/></svg>',
    flag: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 58V6" stroke="#6B4A2B" stroke-width="4" stroke-linecap="round"/><path d="M16 8h34l-8 10 8 10H16z" fill="#3FAE5A"/><circle cx="14" cy="6" r="4" fill="#FFC83D"/></svg>',
    star: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6l7.6 16.4 17.9 2-13.3 12.2 3.7 17.7L32 45.4 16.1 54.3l3.7-17.7L6.5 24.4l17.9-2z" fill="#FFC83D" stroke="#F1A91E" stroke-width="2"/><circle cx="26" cy="30" r="2.5" fill="#6B4A2B"/><circle cx="38" cy="30" r="2.5" fill="#6B4A2B"/><path d="M27 37q5 4 10 0" fill="none" stroke="#6B4A2B" stroke-width="2.5" stroke-linecap="round"/></svg>',
    clock: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="34" r="24" fill="#fff" stroke="#FF6F7D" stroke-width="6"/><path d="M32 20v14l9 6" stroke="#2B2A4A" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M14 10l8 6M50 10l-8 6" stroke="#FF6F7D" stroke-width="5" stroke-linecap="round"/></svg>',
    bag: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="22" width="44" height="36" rx="10" fill="#8A6BE0"/><path d="M22 22v-6a10 10 0 0 1 20 0v6" stroke="#8A6BE0" stroke-width="5" fill="none"/><rect x="20" y="34" width="24" height="12" rx="4" fill="#FFC83D"/></svg>',
    ticket: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 18h52v9a5 5 0 0 0 0 10v9H6v-9a5 5 0 0 0 0-10z" fill="#FF6F7D"/><path d="M40 20v24" stroke="#fff" stroke-width="3" stroke-dasharray="3 4"/><path d="M14 28h18M14 36h12" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>'
  };

  // 섹션 제목 앞 아이콘: 말랑한 색 배경 + 그림
  const BLOB = '<path d="M33 4c14 1 26 9 27 24 1 16-10 31-28 32C15 61 3 49 4 32 5 16 17 3 33 4z"';
  const SEC = {
    map: `<svg viewBox="0 0 64 64" aria-hidden="true">${BLOB} fill="#DCEBFF"/><path d="M11 22l12-5 12 5 13-5v28l-13 5-12-5-12 5z" fill="#fff" stroke="#2E5BDB" stroke-width="3" stroke-linejoin="round"/><path d="M23 17v28M35 22v28" stroke="#2E5BDB" stroke-width="2.4"/><path d="M15 38c4-1 6-5 11-4s6 5 11 3" stroke="#FFC83D" stroke-width="2.6" stroke-dasharray="3 3" fill="none" stroke-linecap="round"/><path d="M44 8a8 8 0 0 0-8 8c0 6 8 13 8 13s8-7 8-13a8 8 0 0 0-8-8z" fill="#FF6F7D"/><circle cx="44" cy="16" r="3" fill="#fff"/></svg>`,
    star: `<svg viewBox="0 0 64 64" aria-hidden="true">${BLOB} fill="#FFF1C4"/><path d="M30 12l5.6 11.6 12.6 1.8-9.1 8.9 2.2 12.6L30 41l-11.3 5.9 2.2-12.6-9.1-8.9 12.6-1.8z" fill="#FFC83D" stroke="#F2A516" stroke-width="2.4" stroke-linejoin="round"/><circle cx="26" cy="30" r="1.8" fill="#26264A"/><circle cx="34" cy="30" r="1.8" fill="#26264A"/><path d="M27 35q3 2.5 6 0" stroke="#26264A" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M50 8v8M46 12h8M52 40v6M49 43h6" stroke="#FF6F7D" stroke-width="2.6" stroke-linecap="round"/></svg>`,
    check: `<svg viewBox="0 0 64 64" aria-hidden="true">${BLOB} fill="#DDF3E2"/><rect x="15" y="12" width="32" height="42" rx="7" fill="#fff" stroke="#3FAE5A" stroke-width="3"/><rect x="23" y="8" width="16" height="9" rx="3.5" fill="#3FAE5A"/><path d="M21 27l3 3 6-6M21 39l3 3 6-6" stroke="#3FAE5A" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 28h7M34 40h7" stroke="#B9DCC2" stroke-width="3" stroke-linecap="round"/><circle cx="48" cy="48" r="9" fill="#FFC83D"/><path d="M44 48l3 3 5-6" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    way: `<svg viewBox="0 0 64 64" aria-hidden="true">${BLOB} fill="#FFE4E7"/><rect x="29" y="12" width="5" height="42" rx="2.5" fill="#9A6A45"/><path d="M16 15h26l6 6-6 6H16z" fill="#FF6F7D"/><path d="M48 31H22l-6 6 6 6h26z" fill="#2E5BDB"/><circle cx="31.5" cy="10" r="3.5" fill="#FFC83D"/><ellipse cx="31.5" cy="55" rx="11" ry="3" fill="#F7B9C0"/></svg>`
  };
  SEC.camera = `<svg viewBox="0 0 64 64" aria-hidden="true">${BLOB} fill="#FFE4E7"/><rect x="10" y="20" width="44" height="30" rx="8" fill="#FF6F7D"/><path d="M22 20l4-7h12l4 7z" fill="#FF6F7D"/><circle cx="32" cy="35" r="10" fill="#fff"/><circle cx="32" cy="35" r="6" fill="#2E5BDB"/><circle cx="30" cy="33" r="2" fill="#fff"/><rect x="44" y="24" width="6" height="4" rx="2" fill="#FFC83D"/></svg>`;
  SEC.heart = `<svg viewBox="0 0 64 64" aria-hidden="true">${BLOB} fill="#FFF1C4"/><path d="M10 18h36a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6H26l-10 8v-8h-6a6 6 0 0 1-6-6V24a6 6 0 0 1 6-6z" fill="#fff" stroke="#F2A516" stroke-width="3" stroke-linejoin="round"/><path d="M28 42s-9-5.5-9-11a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 5.5-9 11-9 11z" fill="#FF6F7D"/><path d="M50 8v7M46.5 11.5h7" stroke="#2E5BDB" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  SEC.love = `<svg viewBox="0 0 64 64" aria-hidden="true">${BLOB} fill="#FFE4E7"/><path d="M32 51S12 39.5 12 25.5A10.5 10.5 0 0 1 32 20a10.5 10.5 0 0 1 20 5.5C52 39.5 32 51 32 51z" fill="#FF6F7D"/><path d="M21 25.5a5 5 0 0 1 5-5" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/><circle cx="50" cy="12" r="3" fill="#FFC83D"/></svg>`;
  DECO.chat = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 12h44a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H28l-12 10V46h-6a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6z" fill="#FF6F7D"/><circle cx="21" cy="29" r="3.5" fill="#fff"/><circle cx="32" cy="29" r="3.5" fill="#fff"/><circle cx="43" cy="29" r="3.5" fill="#fff"/></svg>`;
  SEC.cheer = `<svg viewBox="0 0 64 64" aria-hidden="true">${BLOB} fill="#E3F4FD"/><path d="M20 30L11 14M44 30l9-16" stroke="#FFD9B8" stroke-width="6" stroke-linecap="round"/><circle cx="11" cy="13" r="4" fill="#FFD9B8"/><circle cx="53" cy="13" r="4" fill="#FFD9B8"/><path d="M20 30h24l3 22H17z" fill="#FF6F7D"/><circle cx="32" cy="20" r="10" fill="#FFD9B8"/><path d="M22 18c1-6 5-9 10-9s9 3 10 9c-3-2-6-3-10-3s-7 1-10 3z" fill="#6B4A2B"/><circle cx="28.5" cy="20" r="1.6" fill="#26264A"/><circle cx="35.5" cy="20" r="1.6" fill="#26264A"/><path d="M28.5 24q3.5 3 7 0" stroke="#26264A" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M24 52v5M40 52v5" stroke="#2E5BDB" stroke-width="5" stroke-linecap="round"/><path d="M6 28l3 2M58 28l-3 2M8 40h3M56 40h-3" stroke="#FFC83D" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  const secHead = (deco, em, rest, sub, more) => `<div class="sec-head rv">
      <span class="sec-deco">${SEC[deco] || DECO[deco] || ""}</span>
      <div><h2><em>${esc(em)}</em>${rest ? ` ${esc(rest)}` : ""}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}</div>
      ${more || ""}
    </div>`;

  // 사진이 없는 칸: 잠시 회색 '이미지 준비중입니다' (예전 색 그림 칸으로 되돌리려면 NO_IMG 를 false 로)
  const NO_IMG = true;
  const NO_IMG_HTML = '<span class="noimg"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/></svg>이미지 준비중입니다</span>';
  // 기구 그림 칸 (사진이 있으면 사진)
  const thumb = (a, big = false) => `<div class="thumb t-${catKey(a.category)}${a.image ? " has-img" : NO_IMG ? " no-img" : ""}${big ? " big" : ""}">
      ${a.image ? `<img class="bg" src="${esc(a.image)}" alt="" aria-hidden="true" loading="lazy"><img src="${esc(a.image)}" alt="${esc(a.name)}" loading="lazy">` : NO_IMG ? NO_IMG_HTML : `${icon(catKey(a.category))}<b>${esc(a.name)}</b>`}
    </div>`;

  // 놀이시설 카드: 분류·인기는 그림 위에, 이용 조건은 글자 한 줄 (누구나 이용 가능하면 생략)
  const infoOf = (a) => {
    const c = [];
    if (a.heightMin) c.push(`${a.heightMin}cm 이상`);
    if (a.target === "toddler") c.push("유아 전용");
    else if (a.target === "kids") c.push("어린이 전용");
    else if (a.target === "infant") c.push("24개월 미만 동반");
    if (KW.guardianOk(a)) c.push("보호자 함께");
    return c;
  };
  const rideCard = (a) => {
    const info = infoOf(a);
    return `<a class="ride-card" href="#/rides/${encodeURIComponent(a.id)}">
      <div class="thumb t-${catKey(a.category)}${a.image ? " has-img" : NO_IMG ? " no-img" : ""}">
        ${a.image ? `<img class="bg" src="${esc(a.image)}" alt="" aria-hidden="true" loading="lazy"><img src="${esc(a.image)}" alt="${esc(a.name)}" loading="lazy">` : NO_IMG ? NO_IMG_HTML : icon(catKey(a.category))}
        <span class="rc-over"><span class="cat c-${catKey(a.category)}">${esc(a.category)}</span>${KW.rideOff(a) ? `<span class="off-badge">오늘 운휴</span>` : a.popular ? `<span class="hot">인기</span>` : ""}</span>
      </div>
      <div class="rc-body"><h3>${esc(a.name)}</h3>${info.length ? `<p class="rc-info">${info.map(esc).join(" · ")}</p>` : ""}</div>
    </a>`;
  };

  const emptyRides = () => `<div class="empty"><b>새 시즌 놀이시설을 준비하고 있어요</b><p>오픈 전에 이곳에서 안내해 드릴게요.</p></div>`;

  function subHero(crumb, title, sub, tone = "sky") {
    return `<section class="sub-hero tone-${tone}">
      <i class="cl c1"></i><i class="cl c2"></i>
      <div class="wrap"><p class="crumb"><a href="#/">홈</a> › ${esc(crumb)}</p><h1>${esc(title)}</h1>${sub ? `<p class="lead">${esc(sub)}</p>` : ""}</div>
      <svg class="sub-hills" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60C200 20 380 40 560 56S900 22 1100 40 1340 52 1440 36V90H0Z" fill="#8CD197"/><path d="M0 74C260 50 520 70 760 76S1200 58 1440 66V90H0Z" fill="var(--paper)"/></svg>
    </section>`;
  }
  const tabs = (items, active) => `<nav class="sub-tabs"><div class="wrap">${items.map(([h, l, k]) => `<a href="${h}" class="${k === active ? "on" : ""}">${esc(l)}</a>`).join("")}</div></nav>`;

  /* ================= 머리·꼬리 ================= */
  function renderChrome() {
    const s = C.season, st = seasonStatus(s);
    const set = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };
    const pin = notices().find((n) => n.pinned);
    set("#notice", s.notice ? `<a class="notice-bar" href="#/news${pin ? "/" + encodeURIComponent(pin.id) : ""}"><b>알림</b>${esc(s.notice)}<span>자세히 ›</span></a>` : "");
    $$("[data-ticket]").forEach((b) => { b.href = ticketUrl(); b.textContent = ticketLabel(); });
    if (C.brand.logo) $$(".logo img").forEach((i) => (i.src = C.brand.logo));
    set("#footInfo", `<p>${esc(C.visit.address)} ${esc(C.visit.addressDetail)}</p>
      <p>${esc(KW.scheduleText(s).base)} ${esc((s.regular || s).open)} - ${esc((s.regular || s).close)} (입장마감 ${esc((s.regular || s).lastEntry)}) · 문의 <a href="${tel(C.contact.phone)}">${esc(C.contact.phone)}</a></p>
      <p class="copy">${esc(C.contact.copyright)}</p>`);
    // 자주 묻는 질문 한 줄씩 넘기기
    const faq = C.faq || [];
    if (faq.length) {
      set("#ticker", `<div class="wrap ticker-in"><b>자주 묻는 질문</b><a href="#/qna" id="tickQ">${esc(faq[0].q)}</a><a class="more" href="#/qna">더보기</a></div>`);
      let i = 0;
      clearInterval(renderChrome.t);
      renderChrome.t = setInterval(() => {
        const q = $("#tickQ");
        if (!q) return;
        i = (i + 1) % faq.length;
        q.classList.add("out");
        setTimeout(() => { q.textContent = faq[i].q; q.classList.remove("out"); }, 250);
      }, 4200);
    }
  }

  /* ================= 홈 ================= */
  const TAGS = [
    ["all", "#전체", () => true],
    ["popular", "#인기 놀이", (a) => a.popular],
    ["baby", "#아기랑 함께", (a) => ["toddler", "infant"].includes(a.target) || (KW.guardianOk(a) && !a.heightMin)],
    ["guardian", "#보호자도 함께", (a) => KW.guardianOk(a)],
    ["bounce", "#방방 에어바운스", (a) => /바운스|스퀘어/.test(a.name || "")],
    ["ride", "#슝슝 놀이기구", (a) => a.category === "기구" && !/바운스|스퀘어/.test(a.name || "")],
    ["make", "#만들고 체험", (a) => a.category === "체험"],
    ["limit", "#키 제한 있어요", (a) => a.heightMin > 0]
  ];
  const tagFn = (k) => (TAGS.find((t) => t[0] === k) || TAGS[0])[2];

  /* 히어로 시안 고르기: 주소 끝에 ?hero=이름 을 붙이면 그 시안으로 보여요 (기본은 지금 쓰는 사진 버전)
     photo(사진) · illust(일러스트) · bubble(비눗방울 하늘) · pastel(비눗방울 파스텔) · photobubble(사진+비눗방울) · illustbubble(일러스트+비눗방울) */
  const HERO_V = (() => {
    const v = new URLSearchParams(location.search).get("hero");
    return ["photo", "illust", "bubble", "pastel", "photobubble", "illustbubble"].includes(v) ? v : "photo";
  })();
  function bubbles(n = 18) {
    let seed = 7;
    const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    return `<div class="bubbles">${Array.from({ length: n }, (_, i) => {
      const s = Math.round(26 + r() * 96), x = (r() * 96).toFixed(1), d = (10 + r() * 12).toFixed(1), dl = (-r() * 22).toFixed(1), w = (3 + r() * 3).toFixed(1);
      return `<i class="bb" style="--x:${x}%;--s:${s}px;--d:${d}s;--dl:${dl}s;--w:${w}s"><b></b></i>`;
    }).join("")}</div>`;
  }
  // 첫 화면 배경 사진 (관리자 > 메인 문구 > 첫 화면 배경 사진에서 바꿔요)
  const HERO_FALLBACK = [{ image: "https://tong.visitkorea.or.kr/cms/resource/31/3083431_image2_1.jpg", credit: "사진: 한국관광공사" }];
  function heroSlides() {
    const list = ((C.home && C.home.heroPhotos) || []).filter((p) => p && p.image);
    const pics = list.length ? list : HERO_FALLBACK;
    return `<div class="hero-slides">${pics.map((p, i) => `<img class="hs${i ? "" : " on"}" src="${esc(p.image)}" alt="" data-credit="${esc(p.credit || "")}"${i ? "" : ' fetchpriority="high"'}>`).join("")}</div>`;
  }
  function heroSky() {
    const photo = HERO_V.startsWith("photo");
    const art = HERO_V.startsWith("illust") ? window.KW_HERO_ART || "" : "";
    const bb = HERO_V.includes("bubble") || HERO_V === "pastel" ? bubbles() : "";
    const first = photo ? heroSlides() : "";
    const credit = photo ? ((/data-credit="([^"]*)"/.exec(first) || [])[1] || "") : "";
    return `<div class="hero-sky" aria-hidden="true">${first}${art}${bb}</div>
      ${photo ? `<span class="hero-credit">${credit}</span>` : ""}`;
  }
  // 6초마다 다음 사진으로 (움직임 줄이기 설정이면 첫 사진만)
  let heroTimer = 0;
  function bindHeroSlides() {
    clearInterval(heroTimer);
    const box = document.querySelector(".hero-slides");
    if (!box) return;
    const imgs = [...box.children], cr = document.querySelector(".hero-credit");
    if (imgs.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0;
    heroTimer = setInterval(() => {
      if (!box.isConnected) return clearInterval(heroTimer);
      const prev = imgs[i];
      i = (i + 1) % imgs.length;
      const cur = imgs[i];
      prev.classList.remove("on"); prev.classList.add("was");
      cur.classList.remove("was"); cur.classList.add("on");
      setTimeout(() => prev.classList.remove("was"), 1800);
      if (cr) cr.textContent = cur.dataset.credit || "";
    }, 6000);
  }

  // 첫 화면 위치 표시: 장소 로고(없으면 글자) + 층
  function heroWhere(h) {
    const name = h.venueName || "BEXCO";
    const mark = h.venueLogo ? `<img class="hw-logo" src="${esc(KW.withBase(h.venueLogo))}" alt="${esc(name)}">` : `<b class="hw-logo txt">${esc(name)}</b>`;
    return `<p class="hero-where">${mark}${h.venueSpot ? `<span>${esc(h.venueSpot)}</span>` : ""}</p>`;
  }

  function home() {
    const s = C.season, h = C.home, st = seasonStatus(s);
    const all = rides();
    // 인기시설(관리자 ★) 최대 8개 — 하나도 없으면 앞에서 8개
    const popRides = (all.filter((a) => a.popular).length ? all.filter((a) => a.popular) : all).slice(0, 8);
    const notes = [s.notice, ...(h.notFor || [])].filter(Boolean).slice(0, 3);
    const title = esc(h.title).split("\n");

    return `
    <section class="hero v-${HERO_V}${HERO_V.startsWith("photo") ? "" : " v-light"}">
      <div class="hero-stage">
      ${heroSky()}
      <div class="wrap hero-copy">
        ${heroWhere(h)}
        <h1 class="hero-title"><span class="t1">${title[0]}</span>${title[1] ? `<span class="t2">${title.slice(1).join(" ")}</span>` : ""}</h1>
        ${h.heroLine ? `<p class="hero-line">${esc(h.heroLine)}</p>` : ""}
      </div>
      <div class="wrap hero-cards">
        ${opsCard(s, st)}
        <a class="hcard blue" href="#/guide">
          <h2>이용요금</h2>
          <div class="hc-body">
          ${priceTable()}
          ${priceFoot()}
          </div>
          <span class="plus" aria-hidden="true">+</span>
        </a>
        <a class="hcard sun" href="${notices().length ? "#/news" : "#/guide/rules"}">
          <h2>알려드려요</h2>
          <div class="hc-body">
          ${notices().length
            ? `<ul class="notes news">${notices().slice(0, 3).map((n) => `<li><b>${esc(n.title)}</b><small>${n.pinned ? "고정 · " : ""}${esc(nDate(n.date))}</small></li>`).join("")}</ul>`
            : `<ul class="notes">${notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`}
          <p class="hc-more"><span>${notices().length ? "공지 전체 보기" : "이용수칙 전체 보기"}</span><span aria-hidden="true">›</span></p>
          </div>
          <span class="plus" aria-hidden="true">+</span>
        </a>
      </div>
      </div>
      <div class="wrap quick">
        <a href="#/map">${DECO.pin}<span><b>놀이 지도</b><small>어디에 뭐가 있는지 한눈에</small></span></a>
        <a href="#/guide/way">${DECO.flag}<span><b>오시는 길</b><small>지하철 · 주차 안내</small></span></a>
        <a href="#/guide/group">${DECO.bag}<span><b>단체 방문</b><small>유치원 · 어린이집 · 학교</small></span></a>
        <a href="#/qna/write">${DECO.chat}<span><b>질문 남기기</b><small>확인 후 답변드려요</small></span></a>
      </div>
    </section>

    <section class="sec sec-map"><div class="wrap">
      ${secHead("map", "놀이 지도,", "어디부터 갈까?", "번호를 누르면 옆에서 시설 정보를 볼 수 있어요.", `<a class="more" href="#/map">크게 보기 ›</a>`)}
      ${all.length ? mapExplorer() : emptyRides()}
    </div></section>

    <section class="sec sec-pick"><div class="wrap">
      ${secHead("cheer", "인기 놀이,", "먼저 만나요", "아이들이 가장 많이 찾는 놀이시설을 모았어요.", `<a class="more" href="#/rides">전체 보기 (${all.length}) ›</a>`)}
      <div class="ride-grid rv">${popRides.length ? popRides.map(rideCard).join("") : emptyRides()}</div>
    </div></section>

    <section class="sec sec-ready"><div class="wrap">
      ${secHead("check", "오기 전에,", "꼭 확인해요", "모두가 안전하게 놀 수 있도록 함께 지켜주세요.", `<a class="more" href="#/guide/rules">이용수칙 전체 ›</a>`)}
      <div class="ready rv">
        <ol class="rules3">${C.rules.slice(0, 3).map((r, i) => `<li class="rule"><span class="n">${i + 1}</span><h3>${esc(r.title)}</h3></li>`).join("")}</ol>
        <div class="prep"><h3>챙겨오면 좋아요</h3><ul>${C.visit.prepItems.map((x) => `<li>${prepIcon(x)}<span>${esc(x)}</span></li>`).join("")}</ul></div>
      </div>
    </div></section>

    <section class="sec sec-way"><div class="wrap">
      ${secHead("way", "오시는 길", "", `${C.visit.address} ${C.visit.addressDetail}`)}
      <div class="rv">${wayPanel()}</div>
    </div></section>`;
  }

  /* 이용요금 표: 권종(종일권·오후권)을 나란히 */
  function priceTable() {
    const gs = (C.prices.groups || []).filter((g) => (g.items || []).length).slice(0, 3);
    if (!gs.length) return "";
    const whos = [...new Set(gs.flatMap((g) => g.items.map((i) => i.who)))];
    const cell = (g, w) => esc((g.items.find((i) => i.who === w) || {}).price || "-");
    // 홈 요금표는 간단하게: 권종 · 대상 이름만 (자세한 설명은 이용안내 페이지에)
    return `<table class="ptable">
      <thead><tr><th></th>${gs.map((g) => `<th>${esc(g.name)}</th>`).join("")}</tr></thead>
      <tbody>${whos.map((w) => `<tr><th>${esc(w)}</th>${gs.map((g) => `<td>${cell(g, w)}</td>`).join("")}</tr>`).join("")}</tbody>
    </table>`;
  }

  /* 운영 안내 카드: 시즌 → 시간 → 오늘 상태 말풍선 → 7일 달력 */
  function opsCard(s, st) {
    const t = KW.todayStr(), now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
    const tomorrow = KW.addDays(t, 1);
    const beyond = (d) => d && d > KW.addDays(t, 6); // 7일 달력보다 뒤
    let tone = "off", msg, sub = "";
    if (st.key === "tbd") msg = "새 시즌 일정은 곧 안내해 드려요";
    else if (st.key === "upcoming") { tone = "soon"; msg = `${KW.dayLabel(s.start)}에 문을 열어요!`; }
    else if (st.key === "ended") { msg = "이번 시즌 운영이 끝났어요"; sub = "다음 시즌에 또 만나요!"; }
    else if (st.key === "open") {
      const o = toMin(s.open);
      if (o != null && cur < o) { tone = "soon"; msg = `오늘 ${s.open}에 문을 열어요`; }
      else { tone = "live"; msg = "오늘 운영 중이에요!"; }
    } else if (st.key === "after") {
      msg = st.next === tomorrow ? "오늘 운영이 끝났어요. 내일 또 만나요!" : "오늘 운영이 끝났어요";
      if (beyond(st.next)) sub = `${KW.dayLabel(st.next)}에 다시 만나요`;
    } else {
      msg = st.key === "closedDay" ? "오늘은 휴관일이에요" : "오늘은 쉬는 날이에요";
      if (beyond(st.next)) sub = `${KW.dayLabel(st.next)}부터 다시 만나요`;
    }
    const period = s.start ? `${fmtDate(s.start)} - ${s.end ? fmtDate(s.end) : "미정"}` : "일정 공개 예정";
    const dd = st.key === "upcoming" && st.dday != null ? ` · D-${st.dday}` : "";
    const week = st.key === "ended" ? "" : weekStrip();
    return `<a class="hcard coral ops" href="#/guide">
          <h2>운영 안내</h2>
          <div class="hc-body">
          <p class="ops-season">${s.name ? `<em>${esc(s.name)}</em>` : ""}<span>${esc(period + dd)}</span></p>
          ${s.open ? `<div class="ops-time"><p class="hours">${esc(s.open)} - ${esc(s.close)}</p>${s.todaySpecial ? `<small>오늘은 운영시간이 달라요 · 입장 마감 ${esc(s.lastEntry)}</small>` : s.lastEntry ? `<small>입장 마감 ${esc(s.lastEntry)}</small>` : ""}</div>` : ""}
          <p class="ops-bubble ${tone}${week ? "" : " no-tail"}"><i class="lv" aria-hidden="true"></i>${esc(msg)}${sub ? `<small>${esc(sub)}</small>` : ""}</p>
          ${week}
          <p class="hc-more"><span>운영 달력 전체 보기</span><span aria-hidden="true">›</span></p>
          </div>
          <span class="plus" aria-hidden="true">+</span>
        </a>`;
  }

  /* 요금 카드 아래: 무료 · 할인 (같은 할인율끼리 묶어요) */
  function priceFoot() {
    const p = C.prices || {}, rows = [];
    if (p.free) rows.push(["무료", p.free.replace(/\s*무료(\s*입장)?\s*$/, "") || p.free]);
    const by = {};
    (p.discounts || []).forEach((d) => { if (d && d.rate && d.who) (by[d.rate] = by[d.rate] || []).push(d.who.replace(/\s*\(.*?\)/g, "")); });
    Object.keys(by).forEach((r) => rows.push([r, by[r].join(" · ")]));
    if (!rows.length) return "";
    return `<ul class="pfoot">${rows.slice(0, 3).map(([b, x]) => `<li><b>${esc(b)}</b><span>${esc(x)}</span></li>`).join("")}</ul>`;
  }

  /* 키즈월드는 이런 곳이에요 (사진) */
  function photoSection() {
    const ph = ((C.home && C.home.photos) || []).filter((p) => p && p.image).slice(0, 5);
    if (!ph.length) return "";
    return `<section class="sec sec-photo"><div class="wrap">
      ${secHead("camera", "키즈월드는,", "이런 곳이에요", C.home.sub || "")}
      <div class="photo-grid n${ph.length} rv">${ph.map((p) => `<figure class="ph">
        <img src="${esc(KW.withBase(p.image))}" alt="${esc(p.caption || "키즈월드 내부")}" loading="lazy">
        ${p.sample ? `<span class="sample">예시</span>` : ""}
        ${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ""}</figure>`).join("")}</div>
    </div></section>`;
  }

  /* 다녀온 가족들의 후기 (옆으로 흘러가요) */
  const SRC = { blog: "블로그", naver: "네이버 리뷰", insta: "인스타그램", etc: "후기" };
  function reviewSection() {
    const list = (C.reviews || []).filter((r) => r && (r.text || r.title));
    if (!list.length) return "";
    const card = (r) => {
      const tag = r.url ? "a" : "div";
      const href = r.url ? ` href="${esc(r.url)}" target="_blank" rel="noopener"` : "";
      const stars = Number(r.rating) > 0 ? `<span class="stars" aria-label="별점 ${Number(r.rating)}점">${"★".repeat(Math.min(5, Number(r.rating)))}<i>${"★".repeat(5 - Math.min(5, Number(r.rating)))}</i></span>` : "";
      return `<${tag} class="rcard${r.image ? " pic" : ""}"${href}>
        ${r.image ? `<img src="${esc(KW.withBase(r.image))}" alt="" loading="lazy">` : ""}
        <div class="rc-body">
          <div class="rc-top"><span class="src ${esc(r.source || "etc")}">${esc(SRC[r.source] || "후기")}</span>${stars}${r.sample ? `<span class="sample">예시</span>` : ""}</div>
          ${r.title ? `<b>${esc(r.title)}</b>` : ""}
          <p>${esc(r.text || "")}</p>
          <small>${esc(r.author || "")}${r.date ? ` · ${esc(nDate(r.date))}` : ""}</small>
        </div></${tag}>`;
    };
    const cards = list.map(card).join("");
    return `<section class="sec sec-review"><div class="wrap">
      ${secHead("heart", "다녀온 가족들의,", "솔직한 이야기", "블로그와 네이버 리뷰에 남겨주신 이야기를 모았어요.")}
    </div>
    <div class="rv-marquee rv"><div class="rv-track" style="--n:${list.length}">${cards}<div class="rv-dup" aria-hidden="true">${cards}</div></div></div>
    </section>`;
  }

  /* 이번 주 운영일 (오늘부터 7일) */
  function weekStrip() {
    const s = C.season;
    if (!s.start) return "";
    const t = KW.todayStr();
    const base = t < s.start ? s.start : t;
    return `<div class="week" aria-label="앞으로 7일 운영일">${Array.from({ length: 7 }, (_, i) => {
      const ds = KW.addDays(base, i), d = new Date(ds + "T00:00"), on = KW.isOpenDay(s, ds);
      return `<span class="${on ? "on" : ""}${ds === t ? " today" : ""}" title="${esc(KW.dayLabel(ds))} ${on ? "운영" : "휴무"}"><small>${ds === t ? "오늘" : KW.WEEK[d.getDay()]}</small><b>${d.getDate()}</b></span>`;
    }).join("")}</div>`;
  }

  /* 운영 달력 */
  let CAL = null; // { y, m }
  function calHtml() {
    const s = C.season, { y, m } = CAL;
    const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), t = KW.todayStr();
    const cells = [];
    for (let i = 0; i < first.getDay(); i++) cells.push(`<i class="blank"></i>`);
    for (let d = 1; d <= days; d++) {
      const ds = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const inf = KW.dayInfo(s, ds);
      // 성수기·비성수기 같은 기간 이름은 사이트 달력에 보이지 않아요 (그냥 '운영')
      const cls = inf.why === "out" ? "out" : inf.open ? (inf.why === "extra" ? "on extra" : "on") : inf.why === "closed" ? "closed" : "off";
      const tip = inf.why === "out" ? "시즌 기간 아님" : inf.open ? (inf.why === "extra" ? "추가 운영일" : "운영") : inf.why === "closed" ? "휴관일" : "휴무";
      const hr = inf.open && KW.specialHours(s, ds);
      cells.push(`<span class="${cls}${hr ? " sp" : ""}${ds === t ? " today" : ""}" title="${esc(hr ? `${hr.open || (s.regular || s).open} - ${hr.close || (s.regular || s).close} 운영` : tip)}"><b>${d}</b>${hr ? `<small>${esc(hr.open || (s.regular || s).open)}~</small>` : inf.open ? "<small>운영</small>" : inf.why === "closed" ? "<small>휴관</small>" : ""}</span>`);
    }
    return `<div class="cal-head"><button data-cal="-1" aria-label="이전 달">‹</button><b>${y}년 ${m + 1}월</b><button data-cal="1" aria-label="다음 달">›</button></div>
      <div class="cal-week">${KW.WEEK.map((w, i) => `<i class="${i === 0 ? "sun" : i === 6 ? "sat" : ""}">${w}</i>`).join("")}</div>
      <div class="cal-grid">${cells.join("")}</div>`;
  }
  function calendarBlock() {
    const s = C.season;
    if (!s.start) return `<div class="empty"><b>운영 일정은 곧 안내해 드릴게요</b><p>시즌 날짜가 정해지면 이곳에 운영일 달력이 보여요.</p></div>`;
    const t = KW.todayStr();
    const ref = t < s.start ? s.start : s.end && t > s.end ? s.end : t;
    CAL = { y: +ref.slice(0, 4), m: +ref.slice(5, 7) - 1 };
    const sch = KW.scheduleText(s);
    return `<div class="cal-wrap rv">
      <div class="cal" id="cal">${calHtml()}</div>
      <div class="cal-side">
        <h3>운영 요일</h3>
        <p class="cal-base">${esc(sch.base)}</p>
        ${sch.dated.length ? `<ul class="cal-per">${sch.dated.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${(() => { const a = (s.openDates || []).filter((d) => !KW.baseOpenDay(s, d)).sort(); return a.length ? `<p class="cal-note"><b>추가 운영</b>${a.map((d) => esc(KW.dayLabel(d))).join(", ")}</p>` : ""; })()}
        ${(() => { const h = (s.dayHours || []).filter((x) => x.date && KW.isOpenDay(s, x.date)).sort((a, b) => a.date.localeCompare(b.date)); return h.length ? `<p class="cal-note"><b>운영시간 변경</b>${h.map((x) => `${esc(KW.dayLabel(x.date))} ${esc(x.open || (s.regular || s).open)} - ${esc(x.close || (s.regular || s).close)}`).join(", ")}</p>` : ""; })()}
        ${(s.closedDates || []).length ? `<p class="cal-note"><b>휴관</b>${s.closedDates.map((d) => esc(KW.dayLabel(d))).join(", ")}</p>` : ""}
        <div class="cal-legend"><span><i class="on"></i>운영</span>${(s.closedDates || []).length ? `<span><i class="closed"></i>휴관</span>` : ""}</div>
        <p class="cal-tip">운영 일정은 상황에 따라 바뀔 수 있어요. 방문 전에 한 번 더 확인해 주세요.</p>
      </div>
    </div>`;
  }
  function bindCal() {
    const el = $("#cal");
    if (!el || !CAL) return;
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-cal]");
      if (!b) return;
      const d = new Date(CAL.y, CAL.m + Number(b.dataset.cal), 1);
      CAL = { y: d.getFullYear(), m: d.getMonth() };
      el.innerHTML = calHtml();
    });
  }

  function prepIcon(name) {
    const n = String(name);
    const svg = (p) => `<svg viewBox="0 0 48 48" aria-hidden="true">${p}</svg>`;
    if (/양말/.test(n)) return svg('<path d="M16 6h14v18l8 8a6 6 0 0 1-8 8L16 28z" fill="#FF6F7D"/><path d="M16 12h14" stroke="#fff" stroke-width="3"/>');
    if (/돗자리/.test(n)) return svg('<rect x="6" y="14" width="36" height="22" rx="4" fill="#3FAE5A"/><path d="M6 21h36M6 28h36M15 14v22M24 14v22M33 14v22" stroke="#fff" stroke-width="2" opacity=".6"/>');
    if (/물/.test(n)) return svg('<path d="M18 6h12v6l4 6v22a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V18l4-6z" fill="#7FCDF4"/><rect x="18" y="4" width="12" height="5" rx="2" fill="#2E5BDB"/><path d="M14 26h20" stroke="#fff" stroke-width="3"/>');
    if (/복장|옷/.test(n)) return svg('<path d="M16 8l-10 6 4 9 5-3v20h18V20l5 3 4-9-10-6a8 8 0 0 1-16 0z" fill="#FFC83D"/>');
    return svg('<circle cx="24" cy="24" r="16" fill="#8A6BE0"/>');
  }

  function wayPanel() {
    const v = C.visit, k = C.parking;
    const q = encodeURIComponent(`${v.address} ${v.addressDetail.replace(/\s*\d+층$/, "")}`);
    return `<div class="way">
      <div class="way-info">
        <p class="addr">${esc(v.address)}<b>${esc(v.addressDetail)}</b></p>
        <dl>
          <dt>지하철</dt><dd>${v.transit.map(esc).join("<br>")}</dd>
          <dt>주차</dt><dd>${esc(k.summary)}<br><span class="muted">${esc(k.base)} · 하루 최대 ${esc(k.dailyMax)}</span></dd>
          <dt>문의</dt><dd><a href="${tel(C.contact.phone)}">${esc(C.contact.phone)}</a></dd>
        </dl>
        <div class="btns"><a class="btn sm line" href="${esc(v.naverMap)}" target="_blank" rel="noopener">네이버 지도</a><a class="btn sm line" href="${esc(v.kakaoMap)}" target="_blank" rel="noopener">카카오맵</a><a class="btn sm blue" href="#/guide/way">주차 안내</a></div>
      </div>
      <div class="way-map"><iframe title="키즈월드 위치" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=${q}&z=16&output=embed"></iframe></div>
    </div>`;
  }

  /* ================= 지도 + 정보 카드 ================= */
  function buildPins() {
    const pins = rides().map((a, i) => ({
      id: a.id, x: a.pos?.x, y: a.pos?.y, num: i + 1, label: a.name, sub: a.category,
      kind: "ride", cls: "c-" + catKey(a.category), cat: a.category, href: `#/rides/${encodeURIComponent(a.id)}`
    }));
    // 쉼터 · 편의시설은 여러 곳일 수 있어요 (위치마다 핀 하나씩)
    const many = (o, key, base) => {
      const list = KW.posList(o);
      if (!list.length) return pins.push({ ...base, id: key });
      list.forEach((pp, n) => pins.push({ ...base, id: n ? `${key}~${n}` : key, x: pp.x, y: pp.y }));
    };
    (C.amenities || []).forEach((m, i) => many(m, "am" + i, { label: m.name, sub: "편의시설", kind: "place", cat: "편의시설", href: "#/rest" }));
    (C.rest?.zones || []).forEach((z, i) => many(z, "rz" + i, { label: z.name, sub: "쉼터", kind: "place", cat: "편의시설", href: "#/rest" }));
    return pins;
  }
  let MAP = null; // { pins, api, first }
  let PIN_FOCUS = ""; // #/map?pin=am0 처럼 들어오면 그 핀부터 보여줘요
  function mapExplorer(big = false) {
    const pins = buildPins();
    const withPos = pins.filter((p) => p.x != null);
    const first = rides().find((a) => a.popular && a.pos) || rides().find((a) => a.pos);
    const want = PIN_FOCUS && withPos.find((p) => String(p.id) === PIN_FOCUS);
    MAP = { pins, first: want ? want.id : first ? first.id : null, focus: want ? want.id : null };
    const cats = [...new Set(withPos.map((p) => p.cat))];
    return `<div class="explorer${big ? " big" : ""} rv">
      <div class="ex-map">
        ${KWMap.html({ src: KW.mapImage(C), pins })}
        <div class="legend" id="legend">
          <button data-lc="" class="on">전체</button>
          ${cats.map((c) => `<button data-lc="${esc(c)}"><i class="${c === "편의시설" ? "sq" : "c-" + catKey(c)}"></i>${esc(c)}</button>`).join("")}
        </div>
      </div>
      <aside class="ex-card" id="exCard" aria-live="polite"></aside>
    </div>`;
  }
  function exCardHtml(id) {
    const a = rides().find((x) => x.id === id);
    if (!a) {
      const p = MAP?.pins.find((x) => String(x.id) === String(id));
      if (!p) return `<div class="ex-empty">${DECO.pin}<p>지도에서 번호를 눌러보세요.</p></div>`;
      const m = [...(C.amenities || []), ...(C.rest?.zones || [])].find((x) => x.name === p.label) || {};
      return `<div class="thumb t-place${m.image ? " has-img" : NO_IMG ? " no-img" : ""}">${m.image ? `<img class="bg" src="${esc(KW.withBase(m.image))}" alt="" aria-hidden="true"><img src="${esc(KW.withBase(m.image))}" alt="">` : NO_IMG ? NO_IMG_HTML : `${icon("etc")}<b>${esc(p.label)}</b>`}</div>
        <div class="ex-body"><span class="cat c-place">${p.sub === "쉼터" ? "쉼터" : "편의시설"}</span><h3>${esc(p.label)}</h3>
        <p class="desc">${esc(m.desc || "")}</p>
        ${KW.posList(m).length > 1 ? `<p class="ex-many">행사장에 모두 ${KW.posList(m).length}곳 있어요</p>` : ""}
        <a class="btn blue full" href="#/rest">쉼터 · 편의시설 보기</a></div>`;
    }
    return `${thumb(a)}
      <div class="ex-body">
        <span class="cat c-${catKey(a.category)}">${esc(a.category)}</span>
        <h3>${esc(a.name)}</h3>
        <ul class="ex-facts">
          <li><span>키</span>${esc(heightLabel(a.heightMin))}</li>
          <li><span>대상</span>${esc(TARGETS[a.target || "all"])}</li>
          <li><span>보호자</span>${KW.guardianOk(a) ? "함께 이용할 수 있어요" : "어린이만 이용해요"}</li>
        </ul>
        <a class="btn blue full" href="#/rides/${encodeURIComponent(a.id)}">자세히 보기</a>
      </div>`;
  }
  function bindExplorer() {
    const root = $(".explorer .kwmap");
    if (!root || !MAP) return;
    const card = $("#exCard");
    const show = (id) => { card.innerHTML = exCardHtml(id); card.classList.remove("pop"); void card.offsetWidth; card.classList.add("pop"); };
    MAP.api = KWMap.bind(root, { pins: MAP.pins, onSelect: show });
    show(MAP.first);
    if (MAP.focus) {
      // 위치 보러가기로 왔을 때: 스크롤하지 않아도 지도와 그 핀이 바로 보이게
      setTimeout(() => {
        const ex = root.closest(".explorer");
        ex.classList.add("in");
        let y = 0;
        for (let el = ex; el; el = el.offsetParent) y += el.offsetTop; // 나타나는 효과(translate)와 상관없이 실제 위치
        const gnb = parseInt(getComputedStyle(document.documentElement).getPropertyValue("--gnb-h")) || 80;
        window.scrollTo({ top: y - gnb - 14, behavior: "instant" });
        MAP.api.focus(MAP.focus);
      }, 80);
    } else if (MAP.first) setTimeout(() => $(`.kwpin[data-pin="${CSS.escape(MAP.first)}"]`)?.classList.add("on"), 50);
    $("#legend").addEventListener("click", (e) => {
      const b = e.target.closest("[data-lc]");
      if (!b) return;
      const c = b.dataset.lc;
      $$("#legend button").forEach((x) => x.classList.toggle("on", x === b));
      const keep = new Set(MAP.pins.filter((p) => !c || p.cat === c).map((p) => String(p.id)));
      $$(".explorer [data-pin]").forEach((x) => x.classList.toggle("dim", !keep.has(x.dataset.pin)));
      $$(".map-list [data-go]").forEach((x) => (x.hidden = !!c && x.dataset.cat !== c));
      MAP.api.hideTip();
    });
    $(".map-list")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-go]");
      if (!b) return;
      root.scrollIntoView({ behavior: "smooth", block: "center" });
      MAP.api.focus(b.dataset.go);
    });
  }

  /* ================= 키즈월드 소개 ================= */
  function about() {
    const a = C.about;
    const tones = ["coral", "blue", "sun", "grass"];
    const ics = ["bounce", "ride", "make", "play"];
    return `${subHero("키즈월드", "상상체험 키즈월드", a.lead)}
    <div class="page"><div class="wrap">
      <div class="about-top rv">
        <div><span class="kicker">ABOUT</span><h2 class="h2">${esc(a.lead)}</h2><p class="body">${nl2br(a.body)}</p>
          <div class="row-btns"><a class="btn blue" href="#/map">놀이 지도 보기</a><a class="btn line" href="#/rides">놀이시설 ${rides().length}종</a></div></div>
        <a class="about-map" href="#/map"><img src="${esc(KW.mapImage(C))}" alt="키즈월드 놀이 지도" loading="lazy"></a>
      </div>
      <h2 class="block-t rv">키즈월드는 이런 곳이에요</h2>
      <div class="values rv">${a.values.map((v, i) => `<div class="value ${tones[i % 4]}">${icon(ics[i % 4])}<h3>${esc(v.title)}</h3><p>${esc(v.desc)}</p></div>`).join("")}</div>
      <div class="stats rv">${a.stats.map((x) => `<div><b>${esc(x.num)}</b><span>${esc(x.label)}</span><small>${esc(x.desc)}</small></div>`).join("")}</div>
    </div></div>`;
  }

  /* ================= 이용안내 ================= */
  const GUIDE_TABS = [["#/guide", "운영 · 요금", "info"], ["#/guide/way", "오시는 길 · 주차", "way"], ["#/guide/rules", "이용수칙 · 준비물", "rules"], ["#/guide/group", "단체 방문", "group"]];
  function guide(sub = "info") {
    const s = C.season, v = C.visit, st = seasonStatus(s), p = C.prices, k = C.parking;
    let body = "";
    if (sub === "info") {
      const list = (s.all || []).filter((x) => x.start);
      body = `
      <div class="info-cards rv">
        <div class="ic coral"><span>운영기간</span><b>${esc(st.period)}</b><small>${esc(s.name)} · ${esc(s.endNote || "")}</small></div>
        <div class="ic blue"><span>운영시간</span><b>${esc((s.regular || s).open)} - ${esc((s.regular || s).close)}</b><small>${s.todaySpecial ? `오늘은 ${esc(s.open)} - ${esc(s.close)} 운영 (입장 ${esc(s.lastEntry)}까지)` : `입장은 ${esc((s.regular || s).lastEntry)}까지`}</small></div>
        <div class="ic sun"><span>운영 요일 · 오늘 ${esc(st.short)}</span><b>${esc(KW.scheduleText(s).base)}</b><small>${esc(st.sub || (KW.scheduleText(s).periods.length ? "기간에 따라 운영 요일이 달라요" : "운영시간 안에서는 시간 제한 없이 이용해요"))}</small></div>
      </div>
      <h2 class="block-t">운영 달력 <small>색칠된 날에 문을 열어요.</small></h2>
      ${calendarBlock()}
      ${list.length > 1 ? `<h2 class="block-t">시즌 일정</h2><div class="season-list rv">${list.map((x) => `<div class="${x.id === s.id ? "now" : ""}"><b>${esc(x.name)}</b><span>${esc(period(x))} · ${esc(x.open)} - ${esc(x.close)}</span>${x.id === s.id ? "<em>지금 안내 중</em>" : ""}</div>`).join("")}</div>` : ""}
      <h2 class="block-t">이용요금 <small>운영시간 안에서는 시간 제한 없이 이용할 수 있어요.</small></h2>
      <div class="price-boards rv">${p.groups.map((g, i) => `<div class="pboard ${i % 2 ? "sun" : "sky"}"><header><h3>${esc(g.name)}</h3><span>${esc(g.note)}</span></header>
        ${g.items.map((x) => `<div class="prow"><div><b>${esc(x.who)}</b><small>${esc(x.age)}</small></div><strong>${esc(x.price)}</strong></div>`).join("")}</div>`).join("")}</div>
      ${p.free ? `<div class="free-line rv">${DECO.star}<b>무료</b>${esc(p.free)}</div>` : ""}
      <h2 class="block-t">할인</h2>
      <div class="disc rv">${p.discounts.map((d) => `<div><b>${esc(d.rate)}</b>${esc(d.who)}</div>`).join("")}</div>
      <ul class="notes">${p.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <h2 class="block-t">입장 순서 <small>온라인으로 예매하셨어도 매표소에서 티켓을 받아 입장해요.</small></h2>
      <ol class="steps rv">${v.steps.map((x, i) => `<li><span>${i + 1}</span>${esc(x)}</li>`).join("")}</ol>
      <ul class="notes">${v.stepNotes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <div class="center"><a class="btn coral lg" href="${esc(ticketUrl())}" target="_blank" rel="noopener">${esc(ticketLabel())}</a></div>`;
    } else if (sub === "way") {
      body = `${wayPanel()}
      <h2 class="block-t">주차 요금 <small>${esc(k.summary)}</small></h2>
      <div class="park-grid rv">
        <div><span>기본요금</span><b>${esc(k.base)}</b></div><div><span>하루 최대</span><b>${esc(k.dailyMax)}</b></div>
        <div><span>정산</span><b>${esc(k.pay)}</b></div><div><span>주차장 문의</span><b><a href="${tel(k.phone)}">${esc(k.phone)}</a></b></div>
      </div>
      <h2 class="block-t">주차 지원 <small>입장할 때 매표소나 입구 직원에게 주차 등록을 요청해 주세요.</small></h2>
      <div class="support rv">${k.support.map((x) => `<div><span>${esc(x.when)}</span><b>${esc(x.hours)}</b></div>`).join("")}</div>
      <ul class="notes">${k.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    } else if (sub === "rules") {
      body = `
      <div class="rule-grid rv">${C.rules.map((r, i) => `<div class="rule"><span class="n">${i + 1}</span><h3>${esc(r.title)}</h3><p>${esc(r.desc)}</p></div>`).join("")}</div>
      <h2 class="block-t">챙겨오면 좋아요</h2>
      <ul class="prep-row rv">${v.prepItems.map((x) => `<li>${prepIcon(x)}<span>${esc(x)}</span></li>`).join("")}</ul>
      <h2 class="block-t">편의 서비스</h2>
      <div class="conv rv">${v.conveniences.map((c) => `<span>${esc(c.name)}${c.note ? `<small>${esc(c.note)}</small>` : ""}</span>`).join("")}</div>`;
    } else if (sub === "group") {
      body = `
      <div class="group-call rv">
        <div>${DECO.bag}<h3>단체 방문은 전화로 예약해 주세요</h3><p>${esc(C.contact.groupDesc || "방문 날짜, 인원, 아이들 연령을 알려주시면 안내해 드려요.")}</p></div>
        <a class="btn white lg" href="${tel(C.contact.groupPhone)}">${esc(C.contact.groupPhone)}</a>
      </div>
      <h2 class="block-t">미리 알아두세요</h2>
      <ul class="notes big">
        <li>운영시간은 ${esc((s.regular || s).open)} - ${esc((s.regular || s).close)}이고, 입장은 ${esc((s.regular || s).lastEntry)}까지예요.</li>
        <li>외부 음식은 가져오실 수 없어요. 물과 이유식(특수식)은 괜찮아요.</li>
        <li>단체 요금과 인솔 기준은 전화로 안내해 드려요.</li>
      </ul>`;
    }
    return `${subHero("이용안내", "이용안내", "오시기 전에 필요한 정보를 모아뒀어요.", "sun")}${tabs(GUIDE_TABS, sub)}<div class="page"><div class="wrap">${body}</div></div>`;
  }

  /* ================= 놀이 지도 ================= */
  function mapPage() {
    const pins = buildPins();
    const list = pins.filter((p) => p.kind === "ride");
    const places = pins.filter((p) => p.kind === "place" && p.x != null);
    return `${subHero("놀이 지도", "놀이 지도", "번호를 누르면 시설 정보가 나와요. 확대는 + 버튼이나 두 손가락으로 해요.", "grass")}
    <div class="page"><div class="wrap">
      ${rides().length ? mapExplorer(true) : emptyRides()}
      <p class="map-note">${esc(C.map.note || "")}</p>
      <div class="map-list rv">
        ${list.map((p) => `<button data-go="${esc(p.id)}" data-cat="${esc(p.cat)}" ${p.x == null ? "disabled" : ""}><i class="num c-${catKey(p.cat)}">${p.num}</i>${esc(p.label)}</button>`).join("")}
        ${places.map((p) => `<button data-go="${esc(p.id)}" data-cat="편의시설"><i class="num sq"></i>${esc(p.label)}</button>`).join("")}
      </div>
    </div></div>`;
  }

  /* ================= 놀이시설 ================= */
  const F = { tag: "all", h: "", a: "" };
  const H_OPTS = [["s", "110cm 미만", 109], ["m", "110 ~ 119cm", 119], ["l", "120cm 이상", 999]];
  const A_OPTS = [["infant", "24개월 미만"], ["toddler", "24개월 ~ 5세"], ["kid", "6세 이상"]];
  function fits(a) {
    if (!tagFn(F.tag)(a)) return false;
    if (F.h && (a.heightMin || 0) > H_OPTS.find((o) => o[0] === F.h)[2]) return false;
    const t = a.target || "all";
    if (F.a === "infant" && !(t === "infant" || t === "toddler")) return false;
    if (F.a === "kid" && t === "toddler") return false;
    return true;
  }
  function ridesPage() {
    const all = rides();
    return `${subHero("놀이시설", "놀이시설", "태그와 키·나이로 우리 아이에게 맞는 놀이를 골라보세요.", "coral")}
    <div class="page"><div class="wrap">
      ${all.length ? `
      <div class="finder rv">
        <div class="tagbar" id="ridesTags">${TAGS.map((t) => `<button data-tag="${t[0]}" class="${F.tag === t[0] ? "on" : ""}">${esc(t[1])}</button>`).join("")}</div>
        <div class="f-row">
          <select id="fH" aria-label="키"><option value="">키 전체</option>${H_OPTS.map((o) => `<option value="${o[0]}" ${F.h === o[0] ? "selected" : ""}>${o[1]}</option>`).join("")}</select>
          <select id="fA" aria-label="나이"><option value="">나이 전체</option>${A_OPTS.map((o) => `<option value="${o[0]}" ${F.a === o[0] ? "selected" : ""}>${o[1]}</option>`).join("")}</select>
          <button class="reset" id="fReset" hidden>초기화</button>
          <span class="count" id="fCount"></span>
        </div>
      </div>
      <div class="ride-grid" id="rideList"></div>
      ` : emptyRides()}
    </div></div>`;
  }
  function bindRides() {
    const list = $("#rideList");
    if (!list) return;
    const draw = () => {
      const r = rides().filter(fits);
      list.innerHTML = r.length ? r.map(rideCard).join("") : `<div class="empty"><b>조건에 맞는 놀이시설이 없어요</b><p>선택을 바꿔서 다시 찾아보세요.</p></div>`;
      $("#fCount").innerHTML = `<b>${r.length}</b>곳`;
      $("#fReset").hidden = !(F.h || F.a || F.tag !== "all");
    };
    $("#ridesTags").addEventListener("click", (e) => {
      const b = e.target.closest("[data-tag]");
      if (!b) return;
      F.tag = b.dataset.tag;
      $$("#ridesTags button").forEach((x) => x.classList.toggle("on", x === b));
      draw();
    });
    $("#fH").addEventListener("change", (e) => { F.h = e.target.value; draw(); });
    $("#fA").addEventListener("change", (e) => { F.a = e.target.value; draw(); });
    $("#fReset").addEventListener("click", () => {
      F.tag = "all"; F.h = F.a = "";
      $("#fH").value = ""; $("#fA").value = "";
      $$("#ridesTags button").forEach((x) => x.classList.toggle("on", x.dataset.tag === "all"));
      draw();
    });
    draw();
  }

  let DETAIL = null;
  function rideDetail(id) {
    const a = rides().find((x) => x.id === id);
    if (!a) return notFound();
    const pins = buildPins();
    const me = pins.find((p) => p.id === a.id);
    DETAIL = me && me.x != null ? { pins, id: a.id } : null;
    return `${subHero("놀이시설", a.name, a.category, "coral")}
    <div class="page"><div class="wrap">
      <a class="back" href="#/rides">‹ 놀이시설 목록</a>
      <div class="detail rv">
        ${thumb(a, true)}
        <div class="d-info">
          <div class="d-top"><span class="cat c-${catKey(a.category)}">${esc(a.category)}</span>${a.popular ? `<span class="hot">인기</span>` : ""}</div>
          <h2>${esc(a.name)}</h2>
          ${KW.rideOff(a) ? `<p class="d-off"><b>오늘 운휴</b>${esc(a.offNote || "오늘은 이 기구를 이용할 수 없어요.")}</p>` : ""}
          <p class="d-desc">${nl2br(a.desc)}</p>
          <div class="d-facts">
            <div><span>이용 시간</span><b>${esc(a.duration || "-")}</b></div>
            <div><span>이용 인원</span><b>${esc(a.capacity || "-")}</b></div>
            <div><span>키 제한</span><b>${esc(heightLabel(a.heightMin))}</b></div>
            <div><span>이용 대상</span><b>${esc(TARGETS[a.target || "all"])}</b></div>
            <div class="wide"><span>보호자</span><b>${KW.guardianOk(a) ? "아이와 함께 이용할 수 있어요" : "어린이만 이용해요"}</b></div>
          </div>
        </div>
      </div>
      <div class="d-two rv">
        ${(a.cautions || []).length ? `<div class="d-box caution"><h3>이용할 때 지켜주세요</h3><ul>${a.cautions.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></div>` : ""}
      </div>
      ${DETAIL ? `<h2 class="block-t">어디에 있나요?</h2>
      <div class="d-map rv">${KWMap.html({ src: KW.mapImage(C), pins, activeId: a.id })}</div>` : ""}
    </div></div>`;
  }
  function bindDetail() {
    const root = $(".d-map .kwmap");
    if (!root || !DETAIL) return;
    KWMap.bind(root, { pins: DETAIL.pins, focusId: DETAIL.id });
  }

  /* ================= 쉼터 · 편의 ================= */
  const spotPic = (x) => (x.image ? `<img class="spot-img" src="${esc(KW.withBase(x.image))}" alt="${esc(x.name)}" loading="lazy">` : placeIcon(x.name));
  function placeIcon(name) {
    const n = String(name);
    const s = (p, bg) => `<span class="pi" style="background:${bg}"><svg viewBox="0 0 48 48" aria-hidden="true">${p}</svg></span>`;
    if (/텐트/.test(n)) return s('<path d="M24 8L6 38h36z" fill="#fff"/><path d="M24 8v30M20 38l4-12 4 12" stroke="#8A6BE0" stroke-width="3" fill="none"/>', "#8A6BE0");
    if (/잔디/.test(n)) return s('<rect x="8" y="22" width="32" height="16" rx="3" fill="#fff"/><path d="M8 28h32M8 33h32M18 22v16M30 22v16" stroke="#3FAE5A" stroke-width="2"/><path d="M10 18l2-6 2 6M22 18l2-6 2 6M34 18l2-6 2 6" stroke="#fff" stroke-width="2.5" fill="none"/>', "#3FAE5A");
    if (/펜스|울타리/.test(n)) return s('<path d="M10 14l4-4 4 4v24h-8zM22 14l4-4 4 4v24h-8zM34 14l4-4 4 4v24h-8z" fill="#fff"/><path d="M8 22h34M8 32h34" stroke="#FF9A3C" stroke-width="3"/>', "#FF9A3C");
    if (/매점|식/.test(n)) return s('<path d="M12 20h24l-3 18H15z" fill="#fff"/><path d="M18 20l2-10M28 20l-2-10" stroke="#fff" stroke-width="3"/><circle cx="24" cy="28" r="3" fill="#FF6F7D"/>', "#FF6F7D");
    if (/카페/.test(n)) return s('<path d="M12 18h20v12a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8z" fill="#fff"/><path d="M32 21h3a4 4 0 0 1 0 8h-3" stroke="#fff" stroke-width="3" fill="none"/>', "#9A6A45");
    if (/장난감|가게/.test(n)) return s('<rect x="10" y="18" width="28" height="20" rx="4" fill="#fff"/><path d="M10 24h28M24 18v20" stroke="#2E5BDB" stroke-width="3"/><path d="M24 18c-4-8-12-6-8 0M24 18c4-8 12-6 8 0" stroke="#fff" stroke-width="3" fill="none"/>', "#2E5BDB");
    if (/오락|게임/.test(n)) return `<span class="pi" style="background:#FF9A3C">${icon("game")}</span>`;
    if (/낚시|어부/.test(n)) return s('<path d="M8 24c8-10 20-10 28 0-8 10-20 10-28 0z" fill="#fff"/><path d="M36 24l6-6v12z" fill="#fff"/><circle cx="16" cy="22" r="2" fill="#2E5BDB"/>', "#7FCDF4");
    if (/비즈|만들/.test(n)) return `<span class="pi" style="background:#3FAE5A">${icon("make")}</span>`;
    return `<span class="pi" style="background:#FFC83D">${icon("etc")}</span>`;
  }
  // 지도에 위치가 있으면 '○○ 위치 보러가기' (놀이 지도로 가서 그 핀을 바로 보여줘요)
  const PIN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" fill="currentColor"/></svg>';
  const toMap = (x, id) => (x.pos && x.pos.x != null ? `<a class="to-map" href="#/map?pin=${id}">${PIN_SVG}${esc(x.name)} 위치 보러가기 ›</a>` : "");
  function rest() {
    const r = C.rest;
    const tags = (s) => String(s || "").split(",").map((t) => t.trim()).filter(Boolean).map((t) => `<span class="chip">${esc(t)}</span>`).join("");
    return `${subHero("쉼터 · 편의", "쉼터 · 편의시설", "놀다가 쉬어가는 곳과 필요한 것을 찾는 곳이에요.", "grass")}
    <div class="page"><div class="wrap">
      <h2 class="block-t">쉼터 <small>${esc(r.intro)}</small></h2>
      <div class="spot-grid rv">${r.zones.map((z, i) => `<div class="spot${z.image ? " has-img" : ""}">${spotPic(z)}<div><h3>${esc(z.name)}</h3><div class="chips">${tags(z.tags)}</div><p>${esc(z.desc)}</p>${toMap(z, "rz" + i)}</div></div>`).join("")}</div>
      <ul class="notes"><li>${esc(r.note)}</li></ul>
      <h2 class="block-t">부대시설</h2>
      <div class="spot-grid rv">${C.amenities.map((m, i) => `<div class="spot${m.image ? " has-img" : ""}">${spotPic(m)}<div><h3>${esc(m.name)}</h3><p class="where">${esc(m.where)}</p><p>${esc(m.desc)}</p><div class="chips">${tags(m.tags)}</div>${toMap(m, "am" + i)}</div></div>`).join("")}</div>
      <h2 class="block-t">편의 서비스</h2>
      <div class="conv rv">${C.visit.conveniences.map((c) => `<span>${esc(c.name)}${c.note ? `<small>${esc(c.note)}</small>` : ""}</span>`).join("")}</div>
      <div class="center"><a class="btn blue" href="#/map">놀이 지도에서 위치 보기</a></div>
    </div></div>`;
  }

  /* ================= 공지사항 ================= */
  const notices = () => (C.notices || []).filter((n) => n.visible !== false && n.title)
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.date || "").localeCompare(String(a.date || "")));
  const nDate = (d) => (d ? String(d).replace(/-/g, ".") : "");
  const nPics = (n) => [n.image, ...(n.images || []).map((x) => x && x.image)].filter(Boolean);
  const newsShell = (body) => `${subHero("공지사항", "공지사항", "키즈월드 운영 소식과 안내를 알려드려요.", "coral")}<div class="page"><div class="wrap narrow">${body}</div></div>`;
  function newsList() {
    const list = notices();
    return newsShell(list.length ? `<div class="news-list rv">${list.map((n) => `<a class="n-row${n.pinned ? " pin" : ""}" href="#/news/${encodeURIComponent(n.id)}">
        <span class="n-cat">${n.pinned ? "고정" : esc(n.cat || "안내")}</span>
        <b>${esc(n.title)}</b>
        <span class="n-date">${nPics(n).length ? `<i class="n-pic" aria-label="사진 있음"></i>` : ""}${esc(nDate(n.date))}</span></a>`).join("")}</div>`
      : `<div class="empty"><b>아직 공지가 없어요</b><p>새 소식이 생기면 이곳에 알려드릴게요.</p></div>`);
  }
  function newsView(id) {
    const list = notices(), i = list.findIndex((n) => n.id === id), n = list[i];
    if (!n) return notFound();
    const nav = (x, label) => x ? `<a href="#/news/${encodeURIComponent(x.id)}"><span>${label}</span><b>${esc(x.title)}</b></a>` : "";
    return newsShell(`
      <a class="back" href="#/news">‹ 공지 목록</a>
      <article class="n-view rv">
        <header><span class="n-cat">${esc(n.cat || "안내")}</span><h2>${esc(n.title)}</h2><span class="n-date">${esc(nDate(n.date))}</span></header>
        ${nPics(n).length ? `<div class="n-imgs">${nPics(n).map((u, k) => `<img class="n-img" src="${esc(KW.withBase(u))}" alt="${esc(n.title)} 사진 ${k + 1}"${k ? ' loading="lazy"' : ""}>`).join("")}</div>` : ""}
        <div class="n-body">${nl2br(n.body || "")}</div>
      </article>
      <nav class="n-nav">${nav(list[i - 1], "이전 공지")}${nav(list[i + 1], "다음 공지")}</nav>
      <div class="center"><a class="btn line" href="#/news">목록으로</a></div>`);
  }

  /* ================= 묻고 답하기 ================= */
  const QNA_TABS = [["#/qna", "자주 묻는 질문", "faq"], ["#/qna/board", "질문 게시판", "board"]];
  const unlocked = new Map();
  const dateStr = (t) => { const d = new Date(t); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`; };
  const errBox = (msg) => `<div class="empty"><b>잠시 후 다시 시도해 주세요</b><p>${esc(msg)}</p></div>`;
  const qnaShell = (active, body) => `${subHero("묻고 답하기", "묻고 답하기", "자주 묻는 질문을 먼저 확인해 보세요.", "sky")}${tabs(QNA_TABS, active)}<div class="page"><div class="wrap">${body}</div></div>`;

  function faq() {
    return qnaShell("faq", `
      <div class="faq rv">${C.faq.map((f) => `<details><summary><i>Q</i>${esc(f.q)}</summary><div class="a"><i>A</i><p>${nl2br(f.a)}</p></div></details>`).join("")}</div>
      <div class="duo rv">
        <div class="duo-card sun">${DECO.chat}<h3>궁금한 게 더 있나요?</h3><p>질문을 남겨주시면 확인 후 답변드려요.</p><div class="row-btns"><a class="btn blue" href="#/qna/write">질문 남기기</a><a class="btn line" href="#/qna/board">게시판 보기</a></div></div>
        <div class="duo-card blue">${DECO.bag}<h3>전화 문의</h3><p>운영시간 중에 연락 주시면 바로 안내해 드려요.</p><a class="btn white" href="${tel(C.contact.phone)}">${esc(C.contact.phone)}</a></div>
      </div>`);
  }
  async function board() {
    let list;
    try { list = await KW.qnaPublicList(); } catch (e) { return qnaShell("board", errBox(e.message)); }
    return qnaShell("board", `
      <div class="board-head"><p>전체 <b>${list.length}</b>건</p><a class="btn blue sm" href="#/qna/write">질문 남기기</a></div>
      <div class="board">
        ${list.length ? list.map((q) => `<a class="b-row" href="#/qna/${esc(q.id)}">
          <span class="st ${q.answered ? "done" : "wait"}">${q.answered ? "답변 완료" : "답변 대기"}</span>
          <b class="${q.secret ? "lock" : ""}">${esc(q.title)}</b>
          <span class="who">${esc(q.name)} · ${dateStr(q.createdAt)}</span></a>`).join("") : `<div class="empty">아직 등록된 질문이 없어요.</div>`}
      </div>`);
  }
  function write(params) {
    const cat = params.get("cat") || "일반";
    return qnaShell("board", `
      <form class="form rv" id="qForm">
        <h2 class="block-t" style="margin-top:0">질문 남기기 <small>연락처 같은 개인정보는 비밀글로 남겨주세요.</small></h2>
        <div class="row2">
          <label>이름<input type="text" name="name" maxlength="20" required></label>
          <label>분류<select name="category">${["일반", "요금·예매", "시설", "단체", "분실물"].map((c) => `<option ${c === cat ? "selected" : ""}>${c}</option>`).join("")}</select></label>
        </div>
        <label>제목<input type="text" name="title" maxlength="80" required></label>
        <label>내용<textarea name="body" maxlength="2000" required placeholder="${cat === "단체" ? "방문 날짜, 인원, 아이들 연령을 적어주세요." : ""}"></textarea></label>
        <div class="row2">
          <label>비밀번호<input type="password" name="password" minlength="4" maxlength="20" required><small>비밀글을 다시 볼 때 필요해요. (4자 이상)</small></label>
          <label class="check"><input type="checkbox" name="secret"> 비밀글로 남기기</label>
        </div>
        <div class="actions"><a class="btn line" href="#/qna/board">취소</a><button class="btn blue" type="submit">등록하기</button></div>
      </form>`);
  }
  function bindWrite() {
    const f = $("#qForm");
    if (!f) return;
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = f.querySelector("button[type=submit]");
      btn.disabled = true;
      const d = Object.fromEntries(new FormData(f));
      try {
        const item = await KW.qnaAdd({ ...d, secret: !!d.secret });
        unlocked.set(item.id, d.password);
        toast("질문이 등록됐어요");
        location.hash = "#/qna/" + item.id;
      } catch (err) { toast(err.message || "등록하지 못했어요"); btn.disabled = false; }
    });
  }
  async function qnaView(id) {
    let q;
    try {
      const peek = await KW.qnaPeek(id);
      if (!peek) return notFound();
      if (peek.secret && !unlocked.has(id)) return pwGate(id);
      q = await KW.qnaGet(id, unlocked.get(id));
      if (!q) { unlocked.delete(id); return pwGate(id); }
    } catch (e) { return qnaShell("board", errBox(e.message)); }
    return qnaShell("board", `
      <a class="back" href="#/qna/board">‹ 목록으로</a>
      <article class="qv rv">
        <div class="qv-q"><div class="chips"><span class="chip">${esc(q.category)}</span>${q.secret ? `<span class="chip">비밀글</span>` : ""}</div>
          <h2>${esc(q.title)}</h2><p class="m">${esc(q.name)} · ${dateStr(q.createdAt)}</p><div class="txt">${nl2br(q.body)}</div></div>
        ${q.answer ? `<div class="qv-a"><b>키즈월드 답변</b> <span class="m">${q.answeredAt ? dateStr(q.answeredAt) : ""}</span><div class="txt">${nl2br(q.answer)}</div></div>`
          : `<div class="qv-a none">확인 후 답변드릴게요.</div>`}
      </article>`);
  }
  const pwGate = (id) => qnaShell("board", `<form class="form narrow rv" id="pwForm" data-id="${esc(id)}">
      <h2 class="block-t" style="margin-top:0">비밀글이에요 <small>작성할 때 넣은 비밀번호를 입력해 주세요.</small></h2>
      <label>비밀번호<input type="password" name="pw" required autofocus></label>
      <div class="actions"><a class="btn line" href="#/qna/board">목록</a><button class="btn blue">확인</button></div></form>`);
  function bindPw() {
    const f = $("#pwForm");
    if (!f) return;
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const q = await KW.qnaGet(f.dataset.id, f.pw.value);
        if (q) { unlocked.set(f.dataset.id, f.pw.value); route(); } else toast("비밀번호가 맞지 않아요");
      } catch (err) { toast(err.message); }
    });
  }

  const notFound = () => `${subHero("안내", "페이지를 찾을 수 없어요", "")}<div class="page"><div class="wrap center"><a class="btn blue" href="#/">홈으로</a></div></div>`;

  /* ================= 라우터 ================= */
  const ALIAS = { play: "rides", visit: "guide", space: "rest", notice: "news" };
  async function route() {
    const raw = location.hash.replace(/^#/, "") || "/";
    const [path, qs] = raw.split("?");
    const params = new URLSearchParams(qs || "");
    const seg = path.split("/").filter(Boolean);
    const top = ALIAS[seg[0]] || seg[0] || "home";
    MAP = null; DETAIL = null;
    PIN_FOCUS = params.get("pin") || "";
    let html;
    if (top === "home") html = home();
    else if (top === "about") html = about();
    else if (top === "guide") html = guide(seg[1] === "price" ? "info" : seg[1] === "parking" ? "way" : seg[1] || "info");
    else if (top === "map") html = mapPage();
    else if (top === "rides") html = seg[1] ? rideDetail(decodeURIComponent(seg[1])) : ridesPage();
    else if (top === "rest") html = rest();
    else if (top === "news") html = seg[1] ? newsView(decodeURIComponent(seg[1])) : newsList();
    else if (top === "qna") {
      if (!seg[1]) html = faq();
      else if (seg[1] === "board") html = await board();
      else if (seg[1] === "write") html = write(params);
      else html = await qnaView(seg[1]);
    } else html = notFound();

    view.innerHTML = html;
    document.body.dataset.page = top;
    $$("[data-nav]").forEach((a) => a.classList.toggle("on", a.dataset.nav.split(" ").includes(top)));
    $$("[data-tab]").forEach((a) => a.classList.toggle("on", a.dataset.tab === top));
    $("#nav").classList.remove("open");
    $("#menuBtn").setAttribute("aria-expanded", "false");
    window.scrollTo(0, 0);
    bindExplorer(); bindRides(); bindDetail(); bindWrite(); bindPw(); bindCal(); bindHeroSlides(); reveal();
    // 움직임 줄이기 설정이면 일러스트 관람차(SVG 애니메이션)도 멈춰요
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) document.querySelectorAll(".hero-art svg").forEach((g) => g.pauseAnimations && g.pauseAnimations());
  }

  // 스크롤 등장 효과는 store.js 의 KW.pop (통통 튀어오르기)
  const reveal = () => KW.pop();
  let toastT;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("show"), 2200);
  }

  $("#menuBtn").addEventListener("click", () => {
    const open = $("#nav").classList.toggle("open");
    $("#menuBtn").setAttribute("aria-expanded", String(open));
  });
  window.addEventListener("scroll", () => $("#header").classList.toggle("scrolled", scrollY > 20), { passive: true });
  window.addEventListener("hashchange", route);

  (async () => {
    C = await KW.getContent();
    C.season = KW.resolveSeason(C);
    renderChrome();
    route();
    setInterval(() => { C.season = KW.resolveSeason(C); renderChrome(); }, 60000);
  })();
})();
