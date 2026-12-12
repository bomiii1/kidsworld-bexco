(function () {
  const { esc, nl2br, seasonStatus, fmtDate, TARGETS, heightLabel } = KW;
  const $ = (s, el = document) => el.querySelector(s);
  const view = $("#view");
  let C = null; // 콘텐츠 (C.season = 오늘 기준으로 고른 시즌 + 공통 설정)

  /* ---------- 공통 조각 ---------- */
  const tel = (p) => `tel:${String(p || "").replace(/[^0-9]/g, "")}`;
  const cls = (cat) => (C.categories.includes(cat) ? "c-" + cat : "c-default");
  const visibleRides = () => (C.attractions || []).filter((a) => a.visible !== false);
  const ticketUrl = () => C.season.ticketUrl || "#/visit/price";
  const ticketLabel = () => C.season.ticketLabel || "티켓 예매";
  const period = (s) => (s.start ? `${fmtDate(s.start)} - ${s.end ? fmtDate(s.end) : "미정"}` : "일정 공개 예정");
  // 사진이 있으면 사진 → 없으면 지도에서 그 자리를 잘라 보여주기 → 그것도 없으면 이름
  // 관리자에서 올린 사진만 보여줘요 (없으면 이름 카드)
  const photo = (o) => (o.image ? `<img src="${esc(o.image)}" alt="${esc(o.name)}" loading="lazy">` : "");
  const ph = (a, extra = "", zoom) => {
    const img = photo(a, zoom);
    return `<div class="ph ${cls(a.category)}${img ? " has-img" : ""}">${img}${extra}${img ? "" : `<span>${esc(a.name)}</span>`}</div>`;
  };

  function rideCard(a) {
    const chips = [];
    if (a.heightMin) chips.push(`<span class="chip warn">${a.heightMin}cm 이상</span>`);
    if (a.target && a.target !== "all") chips.push(`<span class="chip">${esc(TARGETS[a.target])}</span>`);
    if (!a.heightMin && (!a.target || a.target === "all")) chips.push(`<span class="chip ok">누구나</span>`);
    if (KW.guardianOk(a)) chips.push(`<span class="chip g">보호자도 함께</span>`);
    return `<a class="card" href="#/play/${esc(a.id)}">
      ${ph(a, `<span class="cat">${esc(a.category)}</span>`)}
      <div class="body"><h3>${esc(a.name)}</h3><div class="meta">${chips.join("")}</div></div>
    </a>`;
  }

  function pageHero(crumb, title, sub) {
    return `<section class="page-hero"><div class="wrap">
      <div class="crumb">HOME / ${esc(crumb)}</div><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ""}
    </div></section>`;
  }
  function tabs(items, active) {
    return `<div class="tabs"><div class="wrap">${items
      .map(([href, label, key]) => `<a href="${href}" class="${key === active ? "active" : ""}">${esc(label)}</a>`)
      .join("")}</div></div>`;
  }
  const emptyRides = () => `<div class="empty">
    <div class="big">새 시즌 놀이시설을 준비하고 있어요</div>
    <p>오픈 전에 이 페이지에서 안내해 드릴게요.</p></div>`;

  /* ---------- 레이아웃 (상단바·헤더·푸터) ---------- */
  function renderChrome() {
    const s = C.season;
    const st = seasonStatus(s);
    const set = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };
    set("#notice", s.notice ? `<div class="notice-bar">${esc(s.notice)}</div>` : "");
    set("#topInfo", `
      <span class="status-dot ${st.key}">${esc(st.label)}</span>
      <span>운영시간 ${esc(s.open)} - ${esc(s.close)} <span class="muted">(입장마감 ${esc(s.lastEntry)})</span></span>
      <span class="muted">${esc(C.visit.addressDetail)}</span>`);
    document.querySelectorAll("[data-ticket]").forEach((tb) => { tb.href = ticketUrl(); if (!tb.dataset.keep) tb.textContent = ticketLabel(); });
    set("#todayChip", `<span class="status-dot ${st.key}">${esc(st.short)}</span> ${esc(s.open)}-${esc(s.close)}`);
    if (C.brand.logo) {
      document.querySelectorAll(".logo").forEach((l) => {
        l.classList.add("img");
        l.innerHTML = `<img src="${esc(C.brand.logo)}" alt="상상체험 키즈월드">`;
      });
    }
    set("#footInfo", `${esc(C.visit.address)} ${esc(C.visit.addressDetail)} · 문의 <a href="${tel(C.contact.phone)}">${esc(C.contact.phone)}</a><br>${esc(C.contact.copyright)}`);
  }

  /* ---------- 홈 ---------- */
  function home() {
    const s = C.season, h = C.home, st = seasonStatus(s);
    const rides = visibleRides();
    const popular = rides.filter((a) => a.popular);
    const show = (popular.length ? popular : rides).slice(0, 8);
    const dayPrices = C.prices.groups?.[0]?.items?.map((i) => i.price) || [];
    const punch = esc(h.punch).split("\n");
    const punchHtml = punch.length > 1 ? `${punch.slice(0, -1).join("<br>")}<br><mark>${punch.at(-1)}</mark>` : `<mark>${punch[0]}</mark>`;
    const next = (s.upcoming || [])[0];

    return `
    <section class="hero">
      <div class="wrap">
        <div>
          <p class="eyebrow">${esc(h.eyebrow)}</p>
          <h1>${esc(h.title)}</h1>
          <p class="punch">${punchHtml}</p>
          <p class="sub">${esc(h.sub)}</p>
          <div class="ctas">
            <a class="btn-ticket lg" href="${esc(ticketUrl())}" target="_blank" rel="noopener">${esc(ticketLabel())}</a>
            <a class="btn line" href="#/play"><span class="arrow">놀이시설 보기 </span></a>
          </div>
        </div>
        <div class="hero-art" aria-hidden="true">
          ${C.brand.heroImage
            ? `<img src="${esc(C.brand.heroImage)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:32px">`
            : `<i class="shape s1"></i><i class="shape s2"></i><i class="shape s3"></i><i class="shape s4"></i><i class="shape s5"></i>`}
        </div>
      </div>
      <svg class="hills" viewBox="0 0 1440 150" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 110 Q180 30 380 95 T760 80 T1140 70 T1440 90 V150 H0Z" fill="#ff6f91" opacity=".85"/>
        <path d="M0 130 Q240 60 520 120 T1000 105 T1440 115 V150 H0Z" fill="#ffcf56"/>
        <path d="M0 140 Q300 105 620 138 T1440 132 V150 H0Z" fill="#fffaf5"/>
      </svg>
    </section>

    <section class="quick"><div class="wrap"><div class="quick-inner">
      <a href="#/visit">
        <span class="ico" style="background:var(--pink)">${st.key === "open" ? "ON" : "D"}</span>
        <span><span class="t">오늘 키즈월드는</span><br><span class="v"><em>${esc(st.short)}</em> · ${esc(s.open)}-${esc(s.close)}</span></span>
        <span class="go">›</span></a>
      <a href="#/visit/price">
        <span class="ico" style="background:var(--yellow);color:var(--ink)">₩</span>
        <span><span class="t">종일권 · 시간 제한 없음</span><br><span class="v">${dayPrices.length ? esc(dayPrices.join(" / ")) : "요금 안내"}</span></span>
        <span class="go">›</span></a>
      <a href="#/play?finder=1">
        <span class="ico" style="background:var(--mint)">✓</span>
        <span><span class="t">키와 나이로 골라보기</span><br><span class="v">우리 아이 맞춤 놀이</span></span>
        <span class="go">›</span></a>
    </div></div></section>

    <section class="section tight"><div class="wrap reveal">
      <div class="season-strip">
        <span class="badge">${esc(st.short)}</span>
        <span class="name">${esc(s.name)}</span>
        <div class="meta">
          <div>운영기간<b>${esc(st.period)}</b></div>
          <div>운영시간<b>${esc(s.open)} - ${esc(s.close)}</b></div>
          <div>위치<b>${esc(C.visit.addressDetail)}</b></div>
        </div>
      </div>
      ${next ? `<p class="next-season"><b>다음 시즌</b>${esc(next.name)} · ${esc(period(next))}</p>` : ""}
    </div></section>

    <section class="section statement"><div class="wrap">
      <div class="reveal">
        <p class="top">${esc(h.statementTop)}</p>
        <p class="big"><mark>${esc(h.statementHighlight)}</mark></p>
        <p class="sub">${esc(h.statementSub)}</p>
      </div>
      <div class="stats reveal">
        ${C.about.stats.map((x) => `<div class="stat"><div class="num">${esc(x.num)}</div><div class="label">${esc(x.label)}</div><div class="desc">${esc(x.desc)}</div></div>`).join("")}
      </div>
    </div></section>

    <section class="section"><div class="wrap">
      <div class="sec-head reveal"><div><span class="kicker">FOR KIDS</span><h2 class="h2">${esc(h.personasTitle)}</h2></div></div>
      <div class="personas reveal">
        ${h.personas.map((p) => `<div class="persona"><span class="tag">${esc(p.tag)}</span><h3>${esc(p.title)}</h3><p>${esc(p.desc)}</p></div>`).join("")}
      </div>
      ${(h.notFor || []).length ? `<div class="not-for reveal">
        <h3>${esc(h.notForTitle)}</h3>
        <ul>${h.notFor.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      </div>` : ""}
    </div></section>

    <section class="section" style="padding-top:0"><div class="wrap">
      <div class="sec-head reveal">
        <div><span class="kicker">ATTRACTIONS</span><h2 class="h2">이번 시즌 <mark>놀이시설</mark></h2></div>
        ${show.length ? `<a class="btn navy sm" href="#/play"><span class="arrow">전체 보기 </span></a>` : ""}
      </div>
      <div class="reveal">${show.length ? `<div class="cards">${show.map(R.rideCard).join("")}</div>` : emptyRides()}</div>
    </div></section>

    <section class="section" style="padding-top:0"><div class="wrap">
      <div class="split reveal">
        <div class="box p">
          <span class="k">PERSONAL</span><h3>개인 · 가족</h3><p>${esc(C.contact.personalDesc)}</p>
          <div class="act"><a class="btn navy" href="${esc(ticketUrl())}" target="_blank" rel="noopener">티켓 예매하기</a><a class="btn line" href="#/visit/price">이용요금</a></div>
        </div>
        <div class="box g">
          <span class="k">GROUP</span><h3>단체 방문</h3><p>${esc(C.contact.groupDesc)}</p>
          <div class="act"><a class="btn white" href="${tel(C.contact.groupPhone)}">단체 문의 ${esc(C.contact.groupPhone)}</a><a class="btn line" href="#/visit/group">자세히</a></div>
        </div>
      </div>
    </div></section>

    <section class="section" style="padding-top:0"><div class="wrap">
      <div class="sec-head reveal">
        <div><span class="kicker">BEFORE YOU GO</span><h2 class="h2">오시기 전에 확인해 주세요</h2></div>
        <a class="btn navy sm" href="#/visit/rules"><span class="arrow">이용수칙 전체 보기 </span></a>
      </div>
      <div class="rules reveal">
        ${C.rules.slice(0, 3).map((r, i) => `<div class="rule"><div class="n">${String(i + 1).padStart(2, "0")}</div><h3>${esc(r.title)}</h3><p>${esc(r.desc)}</p></div>`).join("")}
      </div>
    </div></section>

    <section class="section" style="padding-top:0"><div class="wrap">
      <div class="sec-head reveal"><div><span class="kicker">LOCATION</span><h2 class="h2">오시는 길</h2></div></div>
      <div class="loc reveal">${locationPanel()}</div>
    </div></section>`;
  }

  function locationPanel() {
    const v = C.visit;
    const q = encodeURIComponent(`${v.address} ${v.addressDetail.replace(/\s*\d+층$/, "")}`);
    return `<div class="panel">
        <p class="addr">${esc(v.address)}<small>${esc(v.addressDetail)}</small></p>
        <dl>
          <dt>지하철</dt><dd>${v.transit.map(esc).join("<br>")}</dd>
          <dt>주차</dt><dd>${esc(C.parking.summary)} <a href="#/visit/parking" style="color:var(--pink-d);font-weight:700">주차 안내 ›</a></dd>
          <dt>문의</dt><dd><a href="${tel(C.contact.phone)}">${esc(C.contact.phone)}</a></dd>
        </dl>
        <div class="btns">
          <a class="btn navy sm" href="${esc(v.naverMap)}" target="_blank" rel="noopener">네이버 지도</a>
          <a class="btn navy sm" href="${esc(v.kakaoMap)}" target="_blank" rel="noopener">카카오맵</a>
        </div>
      </div>
      <div class="map-box"><iframe title="키즈월드 위치 지도" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=${q}&z=16&output=embed"></iframe></div>`;
  }

  /* ---------- 소개 ---------- */
  function about() {
    const a = C.about;
    return `${pageHero("키즈월드 소개", "상상체험 키즈월드", a.lead)}
    <div class="page"><div class="wrap">
      <div class="block about-lead">
        <div><span class="kicker">ABOUT</span><h2 class="h2">${esc(a.lead)}</h2><p class="lead">${esc(a.body)}</p></div>
        <div class="ph has-img about-map"><img src="${esc(KW.mapImage(C))}" alt="상상체험 키즈월드 배치도" loading="lazy"></div>
      </div>
      <div class="block"><h2 class="block-title">키즈월드는 이런 곳이에요</h2>
        <div class="values">${a.values.map((v) => `<div class="value"><div class="dot"></div><h3>${esc(v.title)}</h3><p>${esc(v.desc)}</p></div>`).join("")}</div>
      </div>
      <div class="block"><h2 class="block-title">한눈에 보기</h2>
        <div class="statement" style="border-radius:var(--r);padding:44px 40px"><div class="stats" style="margin-top:0">
          ${a.stats.map((x) => `<div class="stat"><div class="num">${esc(x.num)}</div><div class="label">${esc(x.label)}</div><div class="desc">${esc(x.desc)}</div></div>`).join("")}
        </div></div>
      </div>
    </div></div>`;
  }

  /* ---------- 방문 안내 ---------- */
  const VISIT_TABS = [
    ["#/visit", "운영 · 이용 방법", "info"],
    ["#/visit/price", "이용요금", "price"],
    ["#/visit/parking", "오시는 길 · 주차", "parking"],
    ["#/visit/rules", "이용수칙 · 준비물", "rules"],
    ["#/visit/group", "단체 방문", "group"]
  ];
  function visit(sub = "info") {
    const s = C.season, v = C.visit, st = seasonStatus(s);
    let body = "";
    if (sub === "info") {
      const list = (s.all || []).filter((x) => x.start);
      body = `
      <div class="block"><h2 class="block-title">운영 정보</h2>
        <div class="info-grid">
          <div class="info-item"><div class="t">운영기간 · ${esc(s.name)}</div><div class="v">${esc(st.period)}</div><div class="s">${esc(s.endNote)}</div></div>
          <div class="info-item"><div class="t">운영시간</div><div class="v">${esc(s.open)} - ${esc(s.close)}</div><div class="s">입장은 ${esc(s.lastEntry)}까지 가능해요.</div></div>
          <div class="info-item"><div class="t">위치</div><div class="v">${esc(v.addressDetail)}</div><div class="s">${esc(v.address)}</div></div>
          <div class="info-item"><div class="t">문의</div><div class="v"><a href="${tel(C.contact.phone)}">${esc(C.contact.phone)}</a></div><div class="s">오늘은 ${esc(st.label)}</div></div>
        </div>
        ${(s.closedDates || []).length ? `<ul class="notes"><li>휴관일: ${s.closedDates.map((d) => esc(fmtDate(d))).join(", ")}</li></ul>` : ""}
      </div>
      ${list.length > 1 || (s.upcoming || []).length ? `
      <div class="block"><h2 class="block-title">시즌 일정</h2>
        <div class="seasons-list">${list.map((x) => `<div><b>${esc(x.name)}</b><span>${esc(period(x))} · ${esc(x.open)} - ${esc(x.close)}</span>${x.id === s.id ? `<em>지금 안내 중</em>` : ""}</div>`).join("")}</div>
      </div>` : ""}
      <div class="block"><h2 class="block-title">이용 방법<small>온라인으로 예매하셨어도 매표소에서 티켓을 받아 입장해요.</small></h2>
        <ol class="steps">${v.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
        <ul class="notes">${v.stepNotes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      </div>
      <div class="block"><h2 class="block-title">편의 서비스</h2>
        <div class="conv">${v.conveniences.map((c) => `<div>${esc(c.name)}${c.note ? `<small>${esc(c.note)}</small>` : ""}</div>`).join("")}</div>
      </div>`;
    } else if (sub === "price") {
      const p = C.prices;
      body = `
      <div class="block"><h2 class="block-title">이용요금<small>운영시간 안에서는 시간 제한 없이 이용할 수 있어요.</small></h2>
        <div class="price-groups">${p.groups.map((g) => `<div class="price-card"><header><h3>${esc(g.name)}</h3><span>${esc(g.note)}</span></header>
          ${g.items.map((i) => `<div class="price-row"><div><div class="who">${esc(i.who)}</div><div class="age">${esc(i.age)}</div></div><div class="p">${esc(i.price)}</div></div>`).join("")}
        </div>`).join("")}</div>
        ${p.free ? `<div class="free-banner"><b>무료</b>${esc(p.free)}</div>` : ""}
      </div>
      <div class="block"><h2 class="block-title">할인</h2>
        <div class="disc">${p.discounts.map((d) => `<div><b>${esc(d.rate)}</b>${esc(d.who)}</div>`).join("")}</div>
        <ul class="notes">${p.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      </div>
      <div class="block" style="text-align:center"><a class="btn-ticket lg" href="${esc(ticketUrl())}" target="_blank" rel="noopener">${esc(ticketLabel())}</a></div>`;
    } else if (sub === "parking") {
      const k = C.parking;
      body = `
      <div class="block"><h2 class="block-title">오시는 길</h2><div class="loc">${locationPanel()}</div></div>
      <div class="block"><h2 class="block-title">주차 요금<small>${esc(k.summary)}</small></h2>
        <table class="tbl">
          <tr><th>기본요금</th><td>${esc(k.base)}</td></tr>
          <tr><th>하루 최대</th><td>${esc(k.dailyMax)}</td></tr>
          <tr><th>정산 방법</th><td>${esc(k.pay)}</td></tr>
          <tr><th>주차장 문의</th><td><a href="${tel(k.phone)}">${esc(k.phone)}</a></td></tr>
        </table>
      </div>
      <div class="block"><h2 class="block-title">주차 지원<small>입장할 때 매표소나 입구 직원에게 주차 등록을 요청해 주세요.</small></h2>
        <div class="support">${k.support.map((x) => `<div><div class="t">${esc(x.when)}</div><div class="v">${esc(x.hours)}</div></div>`).join("")}</div>
        <ul class="notes">${k.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      </div>`;
    } else if (sub === "rules") {
      body = `
      <div class="block"><h2 class="block-title">이용수칙<small>모두가 안전하게 놀 수 있도록 함께 지켜주세요.</small></h2>
        <div class="rule-list">${C.rules.map((r, i) => `<div class="rule"><div class="n">${String(i + 1).padStart(2, "0")}</div><h3>${esc(r.title)}</h3><p>${esc(r.desc)}</p></div>`).join("")}</div>
      </div>
      <div class="block"><h2 class="block-title">챙겨오시면 좋아요</h2>
        <div class="prep">${C.visit.prepItems.map((x) => `<div>${esc(x)}</div>`).join("")}</div>
      </div>`;
    } else if (sub === "group") {
      body = `
      <div class="block"><div class="split">
        <div class="box g"><span class="k">GROUP</span><h3>전화 문의</h3><p>${esc(C.contact.groupDesc)}</p>
          <div class="act"><a class="btn white" href="${tel(C.contact.groupPhone)}">${esc(C.contact.groupPhone)}</a></div></div>
        <div class="box p"><span class="k">Q&amp;A</span><h3>글로 문의</h3><p>방문 날짜, 인원, 아이들 연령을 남겨주시면 확인 후 답변드려요.</p>
          <div class="act"><a class="btn navy" href="#/qna/write?cat=단체">문의 남기기</a></div></div>
      </div></div>
      <div class="block"><h2 class="block-title">미리 알아두세요</h2>
        <ul class="notes">
          <li>운영시간은 ${esc(s.open)} - ${esc(s.close)}이고, 입장은 ${esc(s.lastEntry)}까지예요.</li>
          <li>외부 음식은 가져오실 수 없어요. 물과 이유식(특수식)은 괜찮아요.</li>
          <li>단체 요금과 인솔 기준은 전화로 안내해 드려요.</li>
        </ul>
      </div>`;
    }
    return `${pageHero("방문 안내", "방문 안내", "오시기 전에 필요한 정보를 모아뒀어요.")}
      ${tabs(VISIT_TABS, sub)}
      <div class="page"><div class="wrap">${body}</div></div>`;
  }

  /* ---------- 놀이시설 ---------- */
  const finderState = { h: null, a: null, cat: "전체", guardian: false, open: false };
  const H_OPTS = [["s", "110cm 미만", 109], ["m", "110 ~ 119cm", 119], ["l", "120cm 이상", 999]];
  const A_OPTS = [["infant", "24개월 미만"], ["toddler", "24개월 ~ 5세"], ["kid", "6세 이상"]];

  function rideFits(a) {
    if (finderState.h) {
      const max = H_OPTS.find((o) => o[0] === finderState.h)[2];
      if ((a.heightMin || 0) > max) return false;
    }
    const t = a.target || "all";
    if (finderState.a === "infant" && !(t === "infant" || t === "toddler")) return false;
    if (finderState.a === "kid" && t === "toddler") return false;
    if (finderState.guardian && !KW.guardianOk(a)) return false;
    if (finderState.cat !== "전체" && a.category !== finderState.cat) return false;
    return true;
  }

  const PLAY_TABS = [["#/play", "놀이시설", "play"], ["#/map", "시설 지도", "map"], ["#/space", "휴게 · 편의시설", "space"]];

  /* ---------- 지도 ---------- */
  let mapPins = []; // 현재 화면 지도의 핀 (bindMaps 에서 사용)
  function buildPins() {
    const rides = visibleRides();
    const pins = rides.map((a, i) => ({
      id: a.id, x: a.pos?.x, y: a.pos?.y, num: i + 1, label: a.name, sub: a.category,
      kind: "ride", cls: cls(a.category), cat: a.category, href: `#/play/${encodeURIComponent(a.id)}`
    }));
    (C.amenities || []).forEach((m, i) => pins.push({ id: "am" + i, x: m.pos?.x, y: m.pos?.y, label: m.name, sub: "편의시설", kind: "place", cat: "편의시설", href: "#/space" }));
    (C.rest?.zones || []).forEach((z, i) => pins.push({ id: "rz" + i, x: z.pos?.x, y: z.pos?.y, label: z.name, sub: "휴게공간", kind: "place", cat: "편의시설", href: "#/space" }));
    return pins;
  }
  let mapActive = null;
  const mapBlock = (pins, activeId) => { mapPins = pins; mapActive = activeId; return KWMap.html({ src: KW.mapImage(C), pins, activeId }); };
  let mapApi = null;
  function bindMaps() {
    const el = $(".kwmap");
    mapApi = el ? KWMap.bind(el, { pins: mapPins, focusId: mapActive }) : null;
  }

  function mapPage() {
    const pins = buildPins();
    const rides = pins.filter((p) => p.kind === "ride");
    const places = pins.filter((p) => p.kind === "place");
    const cats = ["전체", ...C.categories.filter((c) => rides.some((p) => p.cat === c)), ...(places.length ? ["편의시설"] : [])];
    return `${pageHero("놀이시설", "시설 지도", "번호를 누르면 어떤 시설인지 볼 수 있어요.")}
      ${tabs(PLAY_TABS, "map")}
      <div class="page"><div class="wrap">
        ${mapBlock(pins, null)}
        <p class="map-note">${esc(C.map.note || "")} · 확대는 + 버튼이나 두 손가락으로 할 수 있어요.</p>
        <div class="filter-bar" id="mapCats" style="margin-top:28px">
          ${cats.map((c, i) => `<button data-c="${esc(c)}" class="${i === 0 ? "on" : ""}">${esc(c)}</button>`).join("")}
        </div>
        <div class="map-legend" id="mapLegend">
          ${rides.map((p) => `<button data-go="${esc(p.id)}" data-cat="${esc(p.cat)}" ${p.x == null ? "disabled" : ""}><i class="kwpin ${p.cls}" style="position:static;transform:none"><span>${p.num}</span></i>${esc(p.label)}${p.x == null ? `<small>위치 준비 중</small>` : ""}</button>`).join("")}
          ${places.map((p) => `<button data-go="${esc(p.id)}" data-cat="편의시설" ${p.x == null ? "disabled" : ""}><i class="kwpin place" style="position:static;transform:none"></i>${esc(p.label)}</button>`).join("")}
        </div>
      </div></div>`;
  }
  function bindMapPage() {
    const legend = $("#mapLegend");
    if (!legend) return;
    legend.addEventListener("click", (e) => {
      const b = e.target.closest("[data-go]");
      if (!b || !mapApi) return;
      $(".kwmap").scrollIntoView({ behavior: "smooth", block: "center" });
      mapApi.focus(b.dataset.go);
    });
    $("#mapCats").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const c = b.dataset.c;
      $("#mapCats").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      legend.querySelectorAll("[data-go]").forEach((x) => (x.hidden = c !== "전체" && x.dataset.cat !== c));
      const show = new Set(mapPins.filter((p) => c === "전체" || p.cat === c).map((p) => String(p.id)));
      document.querySelectorAll(".kwmap [data-pin]").forEach((x) => x.classList.toggle("dim", !show.has(x.dataset.pin)));
      mapApi && mapApi.hideTip();
    });
  }
  function play(params) {
    if (params.get("finder") === "1") setTimeout(() => { $("#finder")?.scrollIntoView({ behavior: "smooth", block: "start" }); $("#fH")?.focus({ preventScroll: true }); }, 50);
    const rides = visibleRides();
    const cats = ["전체", ...C.categories.filter((c) => rides.some((a) => a.category === c))];
    return `${pageHero("놀이시설", "놀이시설", "키와 나이에 맞는 놀이를 골라보세요.")}
      ${tabs(PLAY_TABS, "play")}
      <div class="page"><div class="wrap">
        ${rides.length ? `
        <div class="ffilter" id="finder">
          <div class="ff-row">
            <label class="fcheck"><input type="checkbox" id="fGuardian" ${finderState.guardian ? "checked" : ""}><i aria-hidden="true"></i>보호자도 함께</label>
            <select class="fselect" id="fH" aria-label="키"><option value="">키 전체</option>${H_OPTS.map((o) => `<option value="${o[0]}" ${finderState.h === o[0] ? "selected" : ""}>${o[1]}</option>`).join("")}</select>
            <select class="fselect" id="fA" aria-label="나이"><option value="">나이 전체</option>${A_OPTS.map((o) => `<option value="${o[0]}" ${finderState.a === o[0] ? "selected" : ""}>${o[1]}</option>`).join("")}</select>
            <button class="freset" id="finderReset" hidden>초기화</button>
            <span class="count" id="rideCount"></span>
          </div>
          <div class="seg-bar" id="catBar" role="tablist" aria-label="분류">
            ${cats.map((c) => `<button data-c="${esc(c)}" class="${finderState.cat === c ? "on" : ""}">${esc(c)}</button>`).join("")}
          </div>
        </div>
        <div class="cards" id="rideList"></div>
        <div class="breaks">${breakLine(null)}<br><span style="color:var(--ink-3)">${esc(C.rideBreaks.note)}</span>
          <a href="#/map" style="float:right;font-weight:700;color:var(--pink-d)">시설 지도 보기 ›</a></div>
        ` : emptyRides()}
      </div></div>`;
  }
  function bindPlay() {
    const list = $("#rideList");
    if (!list) return;
    const draw = () => {
      const r = visibleRides().filter(rideFits);
      list.innerHTML = r.length ? r.map(R.rideCard).join("") : `<div class="empty" style="grid-column:1/-1"><div class="big">조건에 맞는 기구가 없어요</div><p>선택을 바꿔서 다시 찾아보세요.</p></div>`;
      $("#rideCount").innerHTML = `<b>${r.length}</b>개`;
      requestAnimationFrame(() => KW.fitCrops(list));
      $("#finderReset").hidden = !(finderState.h || finderState.a || finderState.guardian);
      $("#fH").classList.toggle("on", !!finderState.h);
      $("#fA").classList.toggle("on", !!finderState.a);
    };
    $("#fGuardian").addEventListener("change", (e) => { finderState.guardian = e.currentTarget.checked; draw(); });
    $("#fH").addEventListener("change", (e) => { finderState.h = e.currentTarget.value || null; draw(); });
    $("#fA").addEventListener("change", (e) => { finderState.a = e.currentTarget.value || null; draw(); });
    $("#catBar").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      finderState.cat = b.dataset.c;
      $("#catBar").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      draw();
    });
    $("#finderReset").addEventListener("click", () => {
      finderState.h = finderState.a = null;
      finderState.guardian = false;
      $("#fGuardian").checked = false;
      $("#fH").value = ""; $("#fA").value = "";
      draw();
    });
    draw();
  }

  function playDetail(id) {
    const a = (C.attractions || []).find((x) => x.id === id && x.visible !== false);
    if (!a) return notFound();
    return `${pageHero("놀이시설", a.name, a.category)}
      <div class="page"><div class="wrap">
        <a class="back" href="#/play">‹ 목록으로</a>
        <div class="detail">
          ${ph(a, "", 3.2)}
          <div>
            <div class="cat">${esc(a.category)}</div>
            <h2>${esc(a.name)}</h2>
            <p class="desc">${nl2br(a.desc)}</p>
            <dl class="facts">
              <div><dt>이용 시간</dt><dd>${esc(a.duration || "-")}</dd></div>
              <div><dt>이용 인원</dt><dd>${esc(a.capacity || "-")}</dd></div>
              <div><dt>키 제한</dt><dd>${esc(heightLabel(a.heightMin))}</dd></div>
              <div><dt>이용 대상</dt><dd>${esc(TARGETS[a.target || "all"])}</dd></div>
              <div><dt>보호자</dt><dd>${KW.guardianOk(a) ? "함께 이용할 수 있어요" : "어린이만 이용해요"}</dd></div>
            </dl>
            ${(a.cautions || []).length ? `<div class="caution"><b>이용할 때 주의해 주세요</b><ul>${a.cautions.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></div>` : ""}
            ${breakBox(a)}
          </div>
        </div>
        ${locationBlock(a)}
      </div></div>`;
  }

  /* 휴식 시간 */
  function breakLine(ride) {
    const b = KW.rideBreaks(ride, C.rideBreaks);
    const parts = [b.lunch && `점심 ${b.lunch}`, b.check1 && `1차 점검 ${b.check1}`, b.check2 && `2차 점검 ${b.check2}`].filter(Boolean);
    return parts.length ? `기구 휴식 시간 · ${parts.map(esc).join(" · ")}` : "휴식 시간 없이 운영해요";
  }
  function breakBox(ride) {
    const b = KW.rideBreaks(ride, C.rideBreaks);
    const rows = [["점심", b.lunch], ["1차 점검", b.check1], ["2차 점검", b.check2]].filter((r) => r[1]);
    return `<div class="break-box"><b>휴식 시간</b>${rows.length
      ? `<ul>${rows.map(([k, v]) => `<li><span>${k}</span>${esc(v)}</li>`).join("")}</ul><p>이 시간에는 잠시 운행을 쉬어요.</p>`
      : `<p>휴식 시간 없이 운영해요.</p>`}</div>`;
  }

  /* 위치 안내 + 근처 시설 */
  function locationBlock(a) {
    const pins = buildPins();
    const me = pins.find((p) => p.id === a.id);
    if (!me || me.x == null) return "";
    const near = pins.filter((p) => p.id !== a.id && p.x != null)
      .sort((p, q) => KWMap.dist(me, p) - KWMap.dist(me, q)).slice(0, 4);
    return `<div class="block loc-guide">
      <h2 class="block-title">위치 안내</h2>
      ${mapBlock(pins, a.id)}
      <p class="map-note">${esc(C.map.note || "")}</p>
      ${near.length ? `<h3 class="near-title">${esc(a.name)} 근처</h3>
      <div class="near">${near.map((p) => `<a href="${esc(p.href)}"><i class="kwpin ${p.kind === "place" ? "place" : p.cls}" style="position:static;transform:none">${p.kind === "place" ? "" : `<span>${p.num}</span>`}</i><span><b>${esc(p.label)}</b><small>${esc(p.sub || "")}</small></span></a>`).join("")}</div>` : ""}
    </div>`;
  }

  /* ---------- 휴게·편의 ---------- */
  function space() {
    const r = C.rest;
    const tags = (s) => String(s || "").split(",").map((t) => t.trim()).filter(Boolean).map((t) => `<span class="chip">${esc(t)}</span>`).join("");
    return `${pageHero("휴게 · 편의시설", "휴게 · 편의시설", "놀다가 쉬어가는 곳과 필요한 것을 찾는 곳이에요.")}
      ${tabs(PLAY_TABS, "space")}
      <div class="page"><div class="wrap">
        <div class="block"><h2 class="block-title">휴게공간<small>${esc(r.intro)}</small></h2>
          <div class="zones">${r.zones.map((z) => `<div class="zone"><div class="ph${z.pos ? " has-img" : ""}">${photo(z, 3.4) || `<span>${esc(z.name)}</span>`}</div><div class="body">
            <h3>${esc(z.name)}</h3><div class="meta" style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${tags(z.tags)}</div><p>${esc(z.desc)}</p></div></div>`).join("")}</div>
          <ul class="notes"><li>${esc(r.note)}</li></ul>
        </div>
        <div class="block"><h2 class="block-title">부대시설</h2>
          <div class="amen">${C.amenities.map((m) => `<div>${m.pos || m.image ? `<div class="ph has-img amen-img">${photo(m, 3.4)}</div>` : ""}<h3>${esc(m.name)}</h3><div class="where">${esc(m.where)}</div><p>${esc(m.desc)}</p>
            <div class="meta">${tags(m.tags)}</div></div>`).join("")}</div>
        </div>
        <div class="block"><h2 class="block-title">편의 서비스</h2>
          <div class="conv">${C.visit.conveniences.map((c) => `<div>${esc(c.name)}${c.note ? `<small>${esc(c.note)}</small>` : ""}</div>`).join("")}</div>
        </div>
      </div></div>`;
  }

  /* ---------- 묻고 답하기 ---------- */
  const QNA_TABS = [["#/qna", "자주 묻는 질문", "faq"], ["#/qna/board", "질문 게시판", "board"]];
  const unlocked = new Map(); // id -> 비밀번호 (비밀글 열람용, 새로고침 시 초기화)
  const dateStr = (t) => { const d = new Date(t); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`; };
  const errBox = (msg) => `<div class="empty"><div class="big">잠시 후 다시 시도해 주세요</div><p>${esc(msg)}</p></div>`;

  function qnaShell(active, body) {
    return `${pageHero("묻고 답하기", "묻고 답하기", "자주 묻는 질문을 먼저 확인해 보세요.")}
      ${tabs(QNA_TABS, active)}<div class="page"><div class="wrap">${body}</div></div>`;
  }
  function faq() {
    return qnaShell("faq", `
      <div class="block"><h2 class="block-title">자주 묻는 질문</h2>
        <div class="faq">${C.faq.map((f) => `<details><summary>${esc(f.q)}</summary><div class="a">${nl2br(f.a)}</div></details>`).join("")}</div>
      </div>
      <div class="block"><div class="split">
        <div class="box p"><span class="k">ASK</span><h3>궁금한 게 더 있나요?</h3><p>질문을 남겨주시면 확인 후 답변드려요.</p>
          <div class="act"><a class="btn navy" href="#/qna/write">질문 남기기</a><a class="btn line" href="#/qna/board">게시판 보기</a></div></div>
        <div class="box g"><span class="k">CALL</span><h3>전화 문의</h3><p>운영시간 중에 연락 주시면 바로 안내해 드려요.</p>
          <div class="act"><a class="btn white" href="${tel(C.contact.phone)}">${esc(C.contact.phone)}</a></div></div>
      </div></div>`);
  }
  async function board() {
    let list;
    try { list = await KW.qnaPublicList(); }
    catch (e) { return qnaShell("board", errBox(e.message)); }
    const rows = list.map((q) => `<div class="board-row">
        <span class="state ${q.answered ? "done" : "wait"}">${q.answered ? "답변 완료" : "답변 대기"}</span>
        <a class="title ${q.secret ? "lock" : ""}" href="#/qna/${esc(q.id)}">${esc(q.title)}</a>
        <span class="who">${esc(q.name)}</span>
        <span class="date">${dateStr(q.createdAt)}</span>
      </div>`).join("");
    return qnaShell("board", `
      <div class="sec-head" style="margin-bottom:20px"><h2 class="block-title" style="margin:0">질문 게시판<small>전체 ${list.length}건</small></h2>
        <a class="btn navy sm" href="#/qna/write">질문 남기기</a></div>
      <div class="board">
        <div class="board-row head"><span>상태</span><span>제목</span><span>작성자</span><span>작성일</span></div>
        ${rows || `<div class="board-row" style="display:block;text-align:center;color:var(--ink-3);padding:50px">아직 등록된 질문이 없어요.</div>`}
      </div>`);
  }
  function write(params) {
    const cat = params.get("cat") || "일반";
    return qnaShell("board", `
      <h2 class="block-title">질문 남기기<small>연락처 같은 개인정보는 비밀글로 남겨주세요.</small></h2>
      <form class="form" id="qForm">
        <div class="row2">
          <label>이름<input type="text" name="name" maxlength="20" required></label>
          <label>분류<select name="category">${["일반", "요금·예매", "시설", "단체", "분실물"].map((c) => `<option ${c === cat ? "selected" : ""}>${c}</option>`).join("")}</select></label>
        </div>
        <label>제목<input type="text" name="title" maxlength="80" required></label>
        <label>내용<textarea name="body" maxlength="2000" required placeholder="${cat === "단체" ? "방문 날짜, 인원, 아이들 연령을 적어주세요." : ""}"></textarea></label>
        <div class="row2">
          <label>비밀번호<input type="password" name="password" minlength="4" maxlength="20" required><span class="hint">비밀글을 다시 볼 때 필요해요. (4자 이상)</span></label>
          <label class="check" style="align-self:center"><input type="checkbox" name="secret"> 비밀글로 남기기</label>
        </div>
        <div class="actions"><a class="btn sm" href="#/qna/board">취소</a><button class="btn navy" type="submit">등록하기</button></div>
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
      } catch (err) {
        toast(err.message || "등록하지 못했어요");
        btn.disabled = false;
      }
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
    } catch (e) {
      return qnaShell("board", errBox(e.message));
    }
    return qnaShell("board", `
      <a class="back" href="#/qna/board">‹ 목록으로</a>
      <article class="q-view">
        <div class="q"><span class="chip">${esc(q.category)}</span>${q.secret ? ` <span class="chip">비밀글</span>` : ""}<h2 style="margin-top:10px">${esc(q.title)}</h2>
          <div class="m">${esc(q.name)} · ${dateStr(q.createdAt)}</div>
          <div class="txt">${nl2br(q.body)}</div></div>
        ${q.answer
          ? `<div class="ans"><b>키즈월드 답변</b> <span style="color:var(--ink-3);font-size:14px">${q.answeredAt ? dateStr(q.answeredAt) : ""}</span><div class="txt">${nl2br(q.answer)}</div></div>`
          : `<div class="ans none">확인 후 답변드릴게요.</div>`}
      </article>`);
  }
  function pwGate(id) {
    return qnaShell("board", `<div class="pw-gate"><h2 class="block-title">비밀글이에요<small>작성할 때 입력한 비밀번호를 넣어주세요.</small></h2>
      <form class="form" id="pwForm" data-id="${esc(id)}"><label>비밀번호<input type="password" name="pw" required autofocus></label>
      <div class="actions"><a class="btn sm" href="#/qna/board">목록</a><button class="btn navy">확인</button></div></form></div>`);
  }
  function bindPw() {
    const f = $("#pwForm");
    if (!f) return;
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = f.dataset.id;
      try {
        const q = await KW.qnaGet(id, f.pw.value);
        if (q) { unlocked.set(id, f.pw.value); route(); }
        else toast("비밀번호가 맞지 않아요");
      } catch (err) { toast(err.message); }
    });
  }

  function notFound() {
    return `${pageHero("안내", "페이지를 찾을 수 없어요", "")}<div class="page"><div class="wrap"><a class="btn navy" href="#/">홈으로</a></div></div>`;
  }

  /* ---------- 라우터 ---------- */
  async function route() {
    const raw = location.hash.replace(/^#/, "") || "/";
    const [path, qs] = raw.split("?");
    const params = new URLSearchParams(qs || "");
    const seg = path.split("/").filter(Boolean);
    let html = "";
    const top = seg[0] || "home";
    mapPins = []; mapActive = null;
    if (top === "home") html = R.home();
    else if (top === "about") html = R.about();
    else if (top === "visit") html = R.visit(seg[1] || "info");
    else if (top === "play") html = seg[1] ? R.playDetail(decodeURIComponent(seg[1])) : R.play(params);
    else if (top === "space") html = R.space();
    else if (top === "map") html = R.mapPage();
    else if (top === "qna") {
      if (!seg[1]) html = R.faq();
      else if (seg[1] === "board") html = await board();
      else if (seg[1] === "write") html = write(params);
      else html = await qnaView(seg[1]);
    } else html = notFound();

    view.innerHTML = html;
    const navKey = top === "map" ? "play" : top;
    document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === navKey));
    $("#nav")?.classList.remove("open");
    $("#menuBtn")?.setAttribute("aria-expanded", "false");
    document.body.dataset.page = top;
    if (!params.get("finder")) window.scrollTo(0, 0);
    bindPlay(); bindWrite(); bindPw(); bindMaps(); bindMapPage(); observeReveal();
    requestAnimationFrame(() => KW.fitCrops(view));
    R.afterRender && R.afterRender(top);
  }

  function observeReveal() {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
    document.querySelectorAll(".reveal:not(.in)").forEach((el) => io.observe(el));
  }

  let toastT;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("show"), 2200);
  }

  $("#menuBtn")?.addEventListener("click", () => {
    const open = $("#nav").classList.toggle("open");
    $("#menuBtn").setAttribute("aria-expanded", String(open));
  });
  window.addEventListener("scroll", () => $("#header")?.classList.toggle("scrolled", scrollY > 10), { passive: true });

  /* ---------- 디자인 교체 지점 ----------
   * 디자인 폴더의 theme.js 에서 window.KWTheme = ({ R, H }) => { R.home = () => "..." } 처럼
   * 화면(R)을 바꿔 끼울 수 있어요. H 는 공용 도우미예요. */
  const R = { home, about, visit, play, playDetail, space, mapPage, faq, rideCard, afterRender: null };
  const H = {
    get C() { return C; }, esc, nl2br, tel, fmtDate, seasonStatus, TARGETS, heightLabel,
    ph, photo, cls, rideCard, visibleRides, ticketUrl, ticketLabel, period, emptyRides, locationPanel, pageHero, tabs, toast,
    breakLine: (r) => breakLine(r), buildPins: () => buildPins(), mapBlock: (p, a) => mapBlock(p, a)
  };
  if (typeof window.KWTheme === "function") window.KWTheme({ R, H });
  window.addEventListener("hashchange", route);

  (async () => {
    C = await KW.getContent();
    C.season = KW.resolveSeason(C);
    renderChrome();
    route();
    // 1분마다 운영 상태 갱신 (자정에 시즌이 바뀌는 경우 포함)
    setInterval(() => { C.season = KW.resolveSeason(C); renderChrome(); }, 60000);
  })();
})();
