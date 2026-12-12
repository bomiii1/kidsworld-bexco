/* 키즈 시안 공통 화면 (디자인 1 · 앱형 사용 흐름 기반)
 * 시안별 차이는 각 폴더의 theme.css 에서만 만들어요. (색 · 모양 · 꾸밈)
 */
window.KWTheme = function ({ R, H }) {
  const { esc } = H;
  const icon = {
    won: '<svg viewBox="0 0 24 24"><path d="M4 7l3 10 3-8 2 0 3 8 3-10M3 11h18M3 14h18"/></svg>',
    map: '<svg viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    kid: '<svg viewBox="0 0 24 24"><circle cx="12" cy="6" r="3"/><path d="M6 21l2-8h8l2 8M8 13l-3-3M16 13l3-3"/></svg>',
    car: '<svg viewBox="0 0 24 24"><path d="M4 16v-4l2-5h12l2 5v4zM4 16v3M20 16v3"/><circle cx="8" cy="13" r="1"/><circle cx="16" cy="13" r="1"/></svg>',
    go: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    hand: '<svg viewBox="0 0 24 24"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5v-4a1.5 1.5 0 0 1 3 0V11m0-3a1.5 1.5 0 0 1 3 0v6a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3.5 14a1.6 1.6 0 0 1 2.6-1.8L8 14"/></svg>'
  };
  // 꾸밈 그림 (시안 CSS 에서 골라 보여줌)
  const deco = `<i class="dc sun"></i><i class="dc cloud c1"></i><i class="dc cloud c2"></i><i class="dc dot d1"></i><i class="dc dot d2"></i><i class="dc dot d3"></i>
    <svg class="dc hill" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40 Q60 10 120 34 T240 30 T400 26 V60 H0Z"/></svg>`;

  R.rideCard = (a) => {
    const meta = [a.heightMin ? `${a.heightMin}cm 이상` : "", a.target && a.target !== "all" ? H.TARGETS[a.target] : ""].filter(Boolean).join(" · ") || "누구나 이용 가능";
    return `<a class="k-card" href="#/play/${esc(a.id)}">
      <div class="thumb ${H.cls(a.category)}">${H.photo(a) || `<span class="ph-name">${esc(a.name)}</span>`}
        <em class="cat">${esc(a.category)}</em>${KW.guardianOk(a) ? `<em class="gd" title="보호자도 함께 이용할 수 있어요">${icon.hand}</em>` : ""}</div>
      <b>${esc(a.name)}</b><small>${esc(meta)}</small>
    </a>`;
  };

  R.home = () => {
    const C = H.C, s = C.season, h = C.home, st = H.seasonStatus(s);
    const rides = H.visibleRides();
    const pick = rides.filter((a) => a.popular);
    const show = (pick.length ? pick : rides).slice(0, 10);
    const guardianN = rides.filter((a) => KW.guardianOk(a)).length;
    const day = C.prices.groups?.[0];
    const next = (s.upcoming || [])[0];
    return `
    <section class="hello"><div class="wrap">
      <p class="hi">${esc(h.eyebrow)}</p>
      <h1>${esc(h.title).replace(/\n/g, " ")}</h1>
      <p class="sub">${esc(h.punch).replace(/\n/g, " ")}</p>
    </div></section>

    <section class="wrap">
      <div class="today-card">
        ${deco}
        <div class="t-top">
          <span class="status-dot ${st.key}">${esc(st.label)}</span>
          <span class="season">${esc(s.name)}</span>
        </div>
        <div class="t-hours"><b>${esc(s.open)}</b><i></i><b>${esc(s.close)}</b></div>
        <p class="t-sub">입장마감 ${esc(s.lastEntry)} · ${esc(st.period)}</p>
        ${next ? `<p class="t-next">다음 시즌 · ${esc(next.name)} (${esc(H.period(next))})</p>` : ""}
        <a class="k-btn lg" href="${esc(H.ticketUrl())}" target="_blank" rel="noopener">${esc(H.ticketLabel())}</a>
      </div>

      <div class="quick-grid">
        <a href="#/visit/price"><i>${icon.won}</i><b>이용요금</b><small>${day ? esc(day.items[0]?.price || "") + "부터" : "요금 안내"}</small></a>
        <a href="#/map"><i>${icon.map}</i><b>시설 지도</b><small>어디에 있나요?</small></a>
        <a href="#/play?finder=1"><i>${icon.kid}</i><b>맞춤 놀이</b><small>키·나이로 찾기</small></a>
        <a href="#/visit/parking"><i>${icon.car}</i><b>오시는 길</b><small>주차 지원 안내</small></a>
      </div>
    </section>

    <section class="wrap sec">
      <div class="sec-row"><h2>이번 시즌 놀이시설</h2>${show.length ? `<a href="#/play">전체 ${rides.length}개 ${icon.go}</a>` : ""}</div>
      ${show.length ? `<div class="carousel">${show.map(R.rideCard).join("")}</div>` : H.emptyRides()}
      ${guardianN ? `<a class="k-banner" href="#/play" data-guardian><i>${icon.hand}</i><span><b>보호자도 함께 탈 수 있어요</b>${guardianN}개 기구는 아이와 같이 이용할 수 있어요</span>${icon.go}</a>` : ""}
    </section>

    <section class="wrap sec">
      <div class="sec-row"><h2>${esc(h.personasTitle)}</h2></div>
      <div class="age-list">${h.personas.map((p, i) => `<div class="age a${i}"><span>${esc(p.tag)}</span><b>${esc(p.title)}</b><p>${esc(p.desc)}</p></div>`).join("")}</div>
    </section>

    <section class="wrap sec">
      <div class="sec-row"><h2>방문 전에 알아두세요</h2><a href="#/visit/rules">이용수칙 ${icon.go}</a></div>
      <div class="acc">${C.rules.slice(0, 4).map((r, i) => `<details ${i === 0 ? "open" : ""}><summary>${esc(r.title)}</summary><p>${esc(r.desc)}</p></details>`).join("")}</div>
    </section>

    <section class="wrap sec">
      <div class="list-card">
        <a href="${esc(H.ticketUrl())}" target="_blank" rel="noopener"><span><b>개인 · 가족 예매</b><small>${esc(C.contact.personalDesc)}</small></span>${icon.go}</a>
        <a href="${H.tel(C.contact.groupPhone)}"><span><b>단체 방문 문의</b><small>${esc(C.contact.groupDesc)}</small></span>${icon.go}</a>
        <a href="#/qna"><span><b>자주 묻는 질문</b><small>유모차, 재입장, 수유실 등</small></span>${icon.go}</a>
      </div>
    </section>

    <section class="wrap sec">
      <div class="sec-row"><h2>오시는 길</h2></div>
      <div class="loc">${H.locationPanel()}</div>
    </section>`;
  };

  R.afterRender = (top) => {
    document.querySelectorAll(".tabbar [data-tab]").forEach((a) => a.classList.toggle("on", a.dataset.tab === top));
    // 홈의 '보호자도 함께' 배너 → 놀이시설에서 필터 켜고 열기
    document.querySelector("[data-guardian]")?.addEventListener("click", () => sessionStorage.setItem("kw_guardian", "1"));
    if (top === "play" && sessionStorage.getItem("kw_guardian")) {
      sessionStorage.removeItem("kw_guardian");
      const b = document.getElementById("fGuardian");
      if (b && !b.checked) b.click();
    }
  };
};
