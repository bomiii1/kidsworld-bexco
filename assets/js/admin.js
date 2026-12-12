(function () {
  const { esc, TARGETS, seasonStatus, heightLabel } = KW;
  const $ = (s, el = document) => el.querySelector(s);
  let D = null; // 편집 중인 콘텐츠
  let current = "dash";

  /* ======================= 경로 유틸 ======================= */
  const getPath = (o, p) => p.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
  function setPath(o, p, v) {
    const ks = p.split(".");
    const last = ks.pop();
    const parent = ks.reduce((a, k) => a[k], o);
    parent[last] = v;
  }

  /* ======================= 저장 (자동) ======================= */
  let saveT;
  function changed() {
    status("저장 중…");
    clearTimeout(saveT);
    saveT = setTimeout(save, 500);
  }
  const SB = KW.mode === "supabase";
  let saving = Promise.resolve();
  function save() {
    saving = saving.then(async () => {
      try {
        await KW.saveContent(D);
        const t = new Date();
        const hm = `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
        status(SB ? `저장 · 사이트 반영됨 ✓ ${hm}` : `자동 저장됨 ✓ ${hm}`, "ok");
      } catch (e) {
        status(SB ? `저장 실패: ${e.message}` : "저장 실패: 저장 공간이 부족해요 (이미지 크기를 줄여주세요)", "err");
      }
    });
    return saving;
  }
  window.addEventListener("beforeunload", (e) => {
    if ($("#dirty").textContent.startsWith("저장 중")) { e.preventDefault(); e.returnValue = ""; }
  });
  function status(msg, kind = "") {
    const d = $("#dirty");
    d.textContent = msg;
    d.className = "dirty " + kind;
  }

  /* ======================= 이미지 리사이즈 ======================= */
  function readImage(file, max = 1200) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const s = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * s);
          c.height = Math.round(img.height * s);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          const png = file.type === "image/png" && max <= 600;
          res(c.toDataURL(png ? "image/png" : "image/jpeg", 0.82));
        };
        img.onerror = rej;
        img.src = fr.result;
      };
      fr.onerror = rej;
      fr.readAsDataURL(file);
    });
  }

  /* ======================= 운영 일정 (기간표 + 달력 직접 수정) ======================= */
  const SCH_PRE = [["주말 (토·일)", "0,6"], ["금·토·일", "0,5,6"], ["매일", "0,1,2,3,4,5,6"], ["평일", "1,2,3,4,5"]];
  const SCH_M = {};              // 경로별로 보고 있는 달 { y, m }
  const SCH_CUSTOM = new Set();  // '직접 고르기'를 고른 요일 칸
  const schNorm = (d) => (Array.isArray(d) && d.length ? d.map(Number).sort((a, b) => a - b) : [0, 1, 2, 3, 4, 5, 6]);
  const schShort = (ds) => KW.shortDate(ds);
  function schArr(s, k) { if (!Array.isArray(s[k])) s[k] = []; return s[k]; }
  function schEdited(s, ds) {
    return (s.openDates || []).includes(ds) || (s.closedDates || []).includes(ds) || !!KW.specialHours(s, ds);
  }
  function schHtml(root, p) {
    const s = getPath(root, p) || {};
    const row = (label, sp, ep, dp, delIdx) => {
      const days = schNorm(getPath(root, dp));
      const key = days.join(",");
      const custom = SCH_CUSTOM.has(dp) || !SCH_PRE.some(([, v]) => v === key);
      return `<div class="sch-row">
        <span class="lbl">${label}</span>
        <input type="date" data-p="${sp}" data-redraw value="${esc(getPath(root, sp) || "")}">
        <span class="tl">~</span>
        <input type="date" data-p="${ep}" data-redraw value="${esc(getPath(root, ep) || "")}">
        <select data-schpre="${dp}">${SCH_PRE.map(([l, v]) => `<option value="${v}" ${!custom && v === key ? "selected" : ""}>${l}</option>`).join("")}<option value="custom" ${custom ? "selected" : ""}>직접 고르기</option></select>
        ${delIdx != null ? `<button type="button" class="x" title="삭제" data-act="sch-delrow" data-p="${p}" data-i="${delIdx}">✕</button>` : "<span></span>"}
        ${custom ? `<div class="days sch-days">${[1, 2, 3, 4, 5, 6, 0].map((x) => `<button type="button" class="day${days.includes(x) ? " on" : ""}${x === 0 ? " sun" : x === 6 ? " sat" : ""}" data-act="day" data-p="${dp}" data-d="${x}">${KW.WEEK[x]}</button>`).join("")}</div>` : ""}
      </div>`;
    };
    const rows = [row("시즌 전체", `${p}.start`, `${p}.end`, `${p}.days`)]
      .concat((s.periods || []).map((_, i) => row(`기간 ${i + 1}`, `${p}.periods.${i}.start`, `${p}.periods.${i}.end`, `${p}.periods.${i}.days`, i)));

    // 달력
    const t = KW.todayStr();
    if (!SCH_M[p]) {
      const ref = s.start && (t < s.start || (s.end && t > s.end)) ? s.start : t;
      SCH_M[p] = { y: +ref.slice(0, 4), m: +ref.slice(5, 7) - 1 };
    }
    const { y, m } = SCH_M[p];
    const first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate();
    let cells = "";
    for (let i = 0; i < first; i++) cells += `<i class="blank"></i>`;
    for (let d = 1; d <= n; d++) {
      const ds = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const inf = KW.dayInfo(s, ds);
      if (inf.why === "out") { cells += `<button type="button" class="out" disabled>${d}</button>`; continue; }
      const ed = schEdited(s, ds), base = KW.baseOpenDay(s, ds), hr = inf.open && KW.specialHours(s, ds);
      const lab = hr ? `${hr.open || s.open}~` : inf.open ? (ed && !base ? "추가" : "운영") : inf.why === "closed" ? "휴관" : "";
      cells += `<button type="button" class="${inf.open ? "on" : inf.why === "closed" ? "shut" : ""}${ed ? " chg" : ""}${ds === t ? " today" : ""}" data-act="sch-cal" data-p="${p}" data-d="${ds}" title="${esc(KW.dayLabel(ds))}">${d}${lab ? `<small>${esc(lab)}</small>` : ""}</button>`;
    }

    // 직접 수정 목록
    const dates = [...new Set([...(s.openDates || []), ...(s.closedDates || []), ...(s.dayHours || []).map((h) => h.date)])].filter(Boolean).sort();
    const edits = dates.map((ds) => {
      const shut = (s.closedDates || []).includes(ds);
      const hi = (s.dayHours || []).findIndex((h) => h.date === ds);
      const h = hi >= 0 ? s.dayHours[hi] : null;
      return `<div class="sch-ex"><b>${esc(KW.dayLabel(ds))}</b>
        <span class="tg"><button type="button" class="${shut ? "" : "on open"}" data-act="sch-set" data-p="${p}" data-d="${ds}" data-v="open">열어요</button><button type="button" class="${shut ? "on shut" : ""}" data-act="sch-set" data-p="${p}" data-d="${ds}" data-v="shut">쉬어요</button></span>
        <button type="button" class="x" title="지우기" data-act="sch-rm" data-p="${p}" data-d="${ds}">✕</button>
        ${shut ? "" : h
          ? `<div class="hrs"><span>이날만</span><input type="time" data-p="${p}.dayHours.${hi}.open" data-redraw value="${esc(h.open || "")}"><span>~</span><input type="time" data-p="${p}.dayHours.${hi}.close" data-redraw value="${esc(h.close || "")}"><button type="button" class="lnk" data-act="sch-hoff" data-p="${p}" data-d="${ds}">기본 시간으로</button></div>`
          : `<div class="hrs"><button type="button" class="lnk" data-act="sch-hon" data-p="${p}" data-d="${ds}">⏰ 이날만 운영시간 바꾸기</button><span class="dim">기본 ${esc(s.open || "")} ~ ${esc(s.close || "")}</span></div>`}
      </div>`;
    }).join("");

    // 사이트에 보이는 내용
    const sum = [];
    if (s.start) sum.push(`시즌 ${schShort(s.start)} - ${s.end ? schShort(s.end) : "미정"} · 평소 ${KW.daysText(s.days)} 운영`);
    KW.scheduleText(s).dated.forEach((x) => sum.push(x));
    const add = (s.openDates || []).filter((ds) => !KW.baseOpenDay(s, ds)).sort();
    if (add.length) sum.push(`추가 운영 ${add.map(schShort).join(", ")}`);
    if ((s.closedDates || []).length) sum.push(`휴관 ${s.closedDates.slice().sort().map(schShort).join(", ")}`);
    (s.dayHours || []).filter((h) => h.date && !(s.closedDates || []).includes(h.date)).forEach((h) => sum.push(`${schShort(h.date)} ${h.open || s.open} - ${h.close || s.close} 운영`));

    return `<div class="f full sch">
      <div class="sch-block"><span class="sch-t"><i>1</i>운영 기간표</span>
        <small>기간마다 여는 요일을 골라요. 기간이 겹치면 아래 줄이 우선이에요. (기간 이름은 사이트에 보이지 않아요)</small>
        ${rows.join("")}
        <button type="button" class="add" data-act="sch-addrow" data-p="${p}">+ 기간 추가</button></div>
      <div class="sch-block"><span class="sch-t"><i>2</i>달력에서 직접 수정</span>
        <small>날짜를 누르면 그날만 반대로 바뀌어요 (운영 ↔ 휴관). 한 번 더 누르면 원래대로 돌아가요.</small>
        <div class="sch-cal">
          <div>
            <div class="sch-head"><button type="button" data-act="sch-month" data-p="${p}" data-i="-1" aria-label="이전 달">‹</button><b>${y}년 ${m + 1}월</b><button type="button" data-act="sch-month" data-p="${p}" data-i="1" aria-label="다음 달">›</button></div>
            <div class="sch-w">${KW.WEEK.map((w) => `<i>${w}</i>`).join("")}</div>
            <div class="sch-g">${cells}</div>
            <div class="sch-lg"><span><i class="on"></i>운영</span><span><i></i>휴무 · 휴관</span><span><i class="chg"></i>직접 수정한 날</span></div>
          </div>
          <div class="sch-edits"><b>직접 수정</b>
            <small>달력에서 누른 날이 여기 모여요. '열어요'인 날은 그날만 운영시간도 바꿀 수 있어요 (예: 12시 오픈).</small>
            ${edits || `<p class="none">아직 직접 수정한 날이 없어요.</p>`}
            <div class="sch-addd"><input type="date" class="sch-new" aria-label="날짜"><button type="button" class="btn sm" data-act="sch-add" data-p="${p}">날짜 추가</button></div>
          </div>
        </div></div>
      ${sum.length ? `<div class="sch-sum"><span>사이트에 보이는 내용</span>${esc(sum.join(" · "))}</div>` : ""}
    </div>`;
  }
  // 달력 · 직접 수정 버튼 (true 를 돌려주면 처리한 것)
  function schAct(root, act, b) {
    const p = b.dataset.p, s = getPath(root, p), ds = b.dataset.d;
    const pull = (k) => { s[k] = (s[k] || []).filter((x) => x !== ds); };
    const pullH = () => { s.dayHours = (s.dayHours || []).filter((h) => h.date !== ds); };
    const push = (k) => { const a = schArr(s, k); if (!a.includes(ds)) a.push(ds); a.sort(); };
    if (act === "sch-month") {
      const c = SCH_M[p]; c.m += Number(b.dataset.i);
      if (c.m < 0) { c.m = 11; c.y--; } if (c.m > 11) { c.m = 0; c.y++; }
      return "view";
    }
    if (act === "sch-cal") {
      if (schEdited(s, ds)) { pull("openDates"); pull("closedDates"); pullH(); }
      else if (KW.baseOpenDay(s, ds)) push("closedDates");
      else push("openDates");
    } else if (act === "sch-set") {
      if (b.dataset.v === "shut") { pull("openDates"); pullH(); push("closedDates"); }
      else { pull("closedDates"); push("openDates"); }
    } else if (act === "sch-rm") { pull("openDates"); pull("closedDates"); pullH(); }
    else if (act === "sch-hon") { pullH(); schArr(s, "dayHours").push({ date: ds, open: "12:00", close: s.close || "18:00" }); }
    else if (act === "sch-hoff") pullH();
    else if (act === "sch-add") {
      const v = b.parentNode.querySelector(".sch-new").value;
      if (!v) { toast("날짜를 골라주세요"); return "view"; }
      SCH_M[p] = { y: +v.slice(0, 4), m: +v.slice(5, 7) - 1 };
      if (schEdited(s, v)) return "view";
      const a = schArr(s, "openDates"); a.push(v); a.sort();
      // 원래 여는 날이면 운영시간을 바꾸려는 것 → 시간 칸을 바로 열어 둬요
      if (KW.baseOpenDay(s, v)) schArr(s, "dayHours").push({ date: v, open: "12:00", close: s.close || "18:00" });
    } else if (act === "sch-addrow") schArr(s, "periods").push({ name: "", start: "", end: "", days: [0, 1, 2, 3, 4, 5, 6] });
    else if (act === "sch-delrow") { if (!confirm("이 기간을 지울까요?")) return "view"; s.periods.splice(Number(b.dataset.i), 1); }
    else return false;
    return true;
  }

  /* ======================= 폼 빌더 ======================= */
  // def: { k, label, type, hint, full, options, fields, item, tpl, max }
  function fh(d, root, base) {
    if (d.when && !d.when(root)) return "";
    const p = base ? `${base}.${d.k}` : d.k;
    const v = getPath(root, p);
    const hint = d.hint ? `<small>${esc(d.hint)}</small>` : "";
    const full = d.full ? " full" : "";
    switch (d.type) {
      case "textarea":
        return `<label class="f${full}"><span>${esc(d.label)}</span><textarea data-p="${p}" rows="${d.rows || 3}">${esc(v)}</textarea>${hint}</label>`;
      case "select": {
        const opts = (typeof d.options === "function" ? d.options() : d.options).map((o) => (Array.isArray(o) ? o : [o, o]));
        return `<label class="f${full}"><span>${esc(d.label)}</span><select data-p="${p}"${d.redraw ? " data-redraw" : ""}>${opts
          .map(([val, lab]) => `<option value="${esc(val)}" ${String(v) === String(val) ? "selected" : ""}>${esc(lab)}</option>`)
          .join("")}</select>${hint}</label>`;
      }
      case "bool":
        return `<div class="f${full}"><span>${esc(d.label)}</span><label class="toggle"><input type="checkbox" data-p="${p}" ${v ? "checked" : ""}> ${esc(d.on || "사용")}</label>${hint}</div>`;
      case "image":
        return `<div class="f${full}"><span>${esc(d.label)}</span><div class="img-field">
          <div class="prev" style="${v ? `background-image:url('${esc(KW.withBase(v))}')` : ""}">${v ? "" : "없음"}</div>
          <label class="btn sm">이미지 선택<input type="file" accept="image/*" data-img="${p}" data-max="${d.max || 1200}"></label>
          ${v ? `<button type="button" class="btn sm danger" data-act="clear" data-p="${p}">삭제</button>` : ""}
        </div>${hint}</div>`;
      case "slot": {
        // 정해진 시간 중 선택 + 직접 입력. allowDefault: "" = 기본값 따름, "-" = 없음
        const presets = d.presets || [];
        const val = v == null ? "" : String(v);
        const sel = d.allowDefault && val === "" ? "" : val === "-" ? "-" : presets.includes(val) ? val : "__custom";
        const opts = [
          ...(d.allowDefault ? [["", `기본값 따름${d.defaultText ? ` (${d.defaultText()})` : ""}`]] : []),
          ...presets.map((t) => [t, t.replace("-", " - ")]),
          ["-", "없음"],
          ["__custom", "직접 입력"]
        ];
        return `<div class="f${full}"><span>${esc(d.label)}</span><div class="slot">
          <select data-slot="${p}">${opts.map(([o, l]) => `<option value="${esc(o)}" ${o === sel ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
          <input class="inp" type="text" data-p="${p}" value="${sel === "__custom" ? esc(val) : ""}" placeholder="예: 13:00-13:30" ${sel === "__custom" ? "" : "hidden"}>
        </div>${hint}</div>`;
      }
      case "days": {
        // 운영 요일 (0=일 ~ 6=토). 비어 있으면 매일
        const on = new Set(Array.isArray(v) && v.length ? v.map(Number) : [0, 1, 2, 3, 4, 5, 6]);
        const order = [1, 2, 3, 4, 5, 6, 0];
        const presets = [["매일", "0,1,2,3,4,5,6"], ["주말", "0,6"], ["금·토·일", "0,5,6"], ["평일", "1,2,3,4,5"]];
        return `<div class="f${full}"><span>${esc(d.label)}</span><div class="days">
          ${order.map((x) => `<button type="button" class="day${on.has(x) ? " on" : ""}${x === 0 ? " sun" : x === 6 ? " sat" : ""}" data-act="day" data-p="${p}" data-d="${x}">${KW.WEEK[x]}</button>`).join("")}
          <span class="day-sep"></span>
          ${presets.map(([l, val]) => `<button type="button" class="day-pre" data-act="dayset" data-p="${p}" data-v="${val}">${l}</button>`).join("")}
        </div><small>${esc(KW.daysText([...on]))} 운영${d.hint ? ` · ${esc(d.hint)}` : ""}</small></div>`;
      }
      case "pos": {
        const me = v && v.x != null ? { id: "__me", x: v.x, y: v.y, label: d.pinLabel ? d.pinLabel(root) : "여기" } : null;
        const others = (d.context ? d.context(root) : []).map((o) => ({ ...o, cls: (o.cls || "") + " dim" }));
        return `<div class="f full"><span>${esc(d.label)}</span>
          <div data-pospath="${p}">${KWMap.html({ src: KW.mapImage(D), pins: me ? [...others, me] : others, activeId: me ? "__me" : null, picker: true })}</div>
          <small>${me ? `지도를 누르면 위치가 바뀌어요. (${v.x}%, ${v.y}%)` : "지도에서 이 시설이 있는 곳을 눌러주세요."}
          ${me ? ` <button type="button" class="linkbtn" data-act="clear" data-p="${p}">위치 지우기</button>` : ""}</small></div>`;
      }
      case "schedule":
        return schHtml(root, base);
      case "list": {
        const arr = Array.isArray(v) ? v : [];
        const tpl = d.item ? "" : JSON.stringify(d.tpl || Object.fromEntries(d.fields.map((f) => [f.k, f.type === "number" ? 0 : f.type === "bool" ? false : ""])));
        const items = arr
          .map((it, i) => {
            const ops = `<div class="ops">
              <button type="button" title="위로" data-act="up" data-p="${p}" data-i="${i}">↑</button>
              <button type="button" title="아래로" data-act="down" data-p="${p}" data-i="${i}">↓</button>
              <button type="button" title="삭제" class="del" data-act="del" data-p="${p}" data-i="${i}">✕</button></div>`;
            if (d.item) {
              const type = d.item === "date" ? "date" : "text";
              return `<div class="item str"><input class="inp" type="${type}" data-p="${p}.${i}" value="${esc(it)}">${ops}</div>`;
            }
            return `<div class="item"><div class="fields">${d.fields.map((f) => fh(f, root, `${p}.${i}`)).join("")}</div>${ops}</div>`;
          })
          .join("");
        return `<div class="list"><span>${esc(d.label)}</span>${hint}${items}
          <button type="button" class="add" data-act="add" data-p="${p}" data-tpl="${esc(tpl)}">+ ${esc(d.addLabel || "항목 추가")}</button></div>`;
      }
      default: {
        const t = d.type || "text";
        return `<label class="f${full}"><span>${esc(d.label)}</span><input type="${t}" data-p="${p}" value="${esc(v)}" ${d.placeholder ? `placeholder="${esc(d.placeholder)}"` : ""}>${hint}</label>`;
      }
    }
  }

  function mountForm(el, root, defs, onChange) {
    const draw = () => {
      el.innerHTML = `<div class="fields">${defs.map((d) => fh(d, root, "")).join("")}</div>`;
      // 지도 위치 칸: 누르면 위치 저장
      el.querySelectorAll("[data-pospath]").forEach((w) =>
        KWMap.bind(w.querySelector(".kwmap"), {
          onPick: (x, y) => { setPath(root, w.dataset.pospath, { x, y }); draw(); onChange(); }
        })
      );
    };
    const onVal = (e) => {
      const t = e.target;
      if (t.dataset.img !== undefined || !t.dataset.p) return;
      let v = t.value;
      if (t.type === "checkbox") v = t.checked;
      else if (t.type === "number") v = t.value === "" ? 0 : Number(t.value);
      setPath(root, t.dataset.p, v);
      onChange();
    };
    el.addEventListener("input", onVal);
    el.addEventListener("change", async (e) => {
      const t = e.target;
      if (t.dataset.slot !== undefined) {
        const inp = t.parentNode.querySelector("input");
        if (t.value === "__custom") { inp.hidden = false; inp.focus(); setPath(root, t.dataset.slot, inp.value.trim()); }
        else { inp.hidden = true; inp.value = ""; setPath(root, t.dataset.slot, t.value); }
        onChange();
        return;
      }
      if (t.dataset.schpre) {
        if (t.value === "custom") SCH_CUSTOM.add(t.dataset.schpre);
        else { SCH_CUSTOM.delete(t.dataset.schpre); setPath(root, t.dataset.schpre, t.value.split(",").map(Number)); }
        draw(); onChange();
        return;
      }
      if (t.dataset.redraw !== undefined) { onVal(e); draw(); return; }
      if (t.dataset.img !== undefined && t.files[0]) {
        try {
          setPath(root, t.dataset.img, await readImage(t.files[0], Number(t.dataset.max)));
          draw();
          onChange();
        } catch (err) {
          toast("이미지를 읽을 수 없어요");
        }
      } else onVal(e);
    });
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]");
      if (!b || !el.contains(b)) return;
      const p = b.dataset.p, i = Number(b.dataset.i);
      const act = b.dataset.act;
      if (act.startsWith("sch-")) {
        const r = schAct(root, act, b);
        draw();
        if (r === true) onChange();
        return;
      }
      if (act === "day") {
        const cur = getPath(root, p);
        const set = new Set(Array.isArray(cur) && cur.length ? cur.map(Number) : [0, 1, 2, 3, 4, 5, 6]);
        const d = Number(b.dataset.d);
        if (set.has(d)) { if (set.size === 1) return toast("하루 이상은 골라주세요"); set.delete(d); } else set.add(d);
        setPath(root, p, [...set].sort());
      } else if (act === "dayset") { setPath(root, p, b.dataset.v.split(",").map(Number)); }
      else if (act === "clear") { setPath(root, p, getPath(root, p) && typeof getPath(root, p) === "object" ? null : ""); }
      else {
        let arr = getPath(root, p);
        if (!Array.isArray(arr)) { arr = []; setPath(root, p, arr); }
        if (act === "add") arr.push(b.dataset.tpl ? JSON.parse(b.dataset.tpl) : "");
        if (act === "del") { if (!confirm("이 항목을 삭제할까요?")) return; arr.splice(i, 1); }
        if (act === "up" && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
        if (act === "down" && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      }
      draw();
      onChange();
    });
    draw();
  }

  /* ======================= 콘텐츠 스키마 ======================= */
  const str = (k, label, extra = {}) => ({ k, label, ...extra });
  const SCHEMA = {
    season: [
      { title: "시즌 목록", id: "seasonList",
        desc: "앞으로 열릴 시즌까지 미리 여러 개 등록해 두세요. 사이트에는 오늘 날짜에 맞는 시즌이 자동으로 보여요. (진행 중 → 다가오는 시즌 → 가장 최근 시즌 순)",
        defs: [
        { k: "seasons", label: "", type: "list", addLabel: "새 시즌 추가",
          tpl: { id: "", name: "", start: "", end: "", open: "10:30", close: "18:00", lastEntry: "17:00", days: [0, 6], periods: [], openDates: [], closedDates: [], dayHours: [], memo: "" },
          fields: [
            str("name", "시즌 이름", { placeholder: "예: 2027 여름 시즌" }),
            str("memo", "관리용 메모", { placeholder: "사이트에는 보이지 않아요" }),
            str("open", "기본 오픈", { type: "time" }),
            str("close", "기본 마감", { type: "time" }),
            str("lastEntry", "입장 마감", { type: "time" }),
            { k: "__schedule", type: "schedule", full: true }
          ] }
      ] },
      { title: "공통 설정", desc: "모든 시즌에 똑같이 적용돼요.", defs: [
        str("season.notice", "상단 공지", { full: true, hint: "비워두면 숨겨져요. 사이트 맨 위에 한 줄로 보여요." }),
        str("season.ticketLabel", "예매 버튼 문구"),
        str("season.ticketUrl", "예매 링크", { type: "url", hint: "네이버 예약 등 외부 예매 페이지 주소" }),
        str("season.endNote", "운영기간 아래 안내 문구", { full: true })
      ] }
    ],
    home: [
      { title: "첫 화면 배경 사진", desc: "메인 맨 위 배경에 6초마다 천천히 확대되며 바뀌어요. 가로로 넓은 사진(1920px 이상)이 좋아요. 모두 지우면 기본 사진 1장이 보여요.", defs: [
        { k: "home.heroPhotos", label: "사진", type: "list", addLabel: "사진 추가", tpl: { image: "", credit: "" }, fields: [
          { k: "image", label: "사진", type: "image", full: true, max: 2000 },
          str("credit", "사진 출처 (오른쪽 아래 작게)", { full: true, hint: "예: 사진: 한국관광공사 · 직접 찍은 사진이면 비워두세요." })
        ] }
      ] },
      { title: "첫 화면", defs: [
        { k: "home.venueLogo", label: "장소 로고 (제목 위)", type: "image", full: true, max: 600, hint: "가로로 긴 로고가 좋아요. 비우면 아래 '장소 이름'이 글자로 보여요." },
        str("home.venueName", "장소 이름", { hint: "로고가 없을 때 글자로 보여요. 예: BEXCO" }),
        str("home.venueSpot", "로고 옆 글씨", { hint: "예: 제2전시장 3층" }),
        str("home.title", "큰 제목", { type: "textarea", rows: 2, hint: "첫 줄은 노란 작은 글씨, 둘째 줄은 크게 보여요." }),
        str("home.heroLine", "제목 아래 한 줄", { full: true }),
        str("home.sub", "'키즈월드는, 이런 곳이에요' 설명", { type: "textarea", full: true, rows: 2 })
      ] },
      { title: "큰 문장 섹션", desc: "남색 배경에 크게 보이는 문장이에요.", defs: [
        str("home.statementTop", "윗줄", { full: true }),
        str("home.statementHighlight", "노란 배경 문장", { full: true }),
        str("home.statementSub", "설명", { type: "textarea", full: true })
      ] },
      { title: "나이별 안내", defs: [
        str("home.personasTitle", "섹션 제목", { full: true }),
        { k: "home.personas", label: "카드 (3개 권장)", type: "list", addLabel: "카드 추가", fields: [
          str("tag", "대상 (예: 6세 이상)"), str("title", "제목"), str("desc", "설명", { type: "textarea", full: true, rows: 2 })
        ] },
        str("home.notForTitle", "알아두세요 제목", { full: true }),
        { k: "home.notFor", label: "알아두세요 내용", type: "list", item: "text", addLabel: "문장 추가", hint: "모두 지우면 이 칸이 숨겨져요." }
      ] },
      { title: "개인 · 단체 방문 안내", defs: [
        str("contact.personalDesc", "개인 · 가족 방문 문장", { full: true }),
        str("contact.groupDesc", "단체 방문 문장", { full: true })
      ] }
    ],
    about: [
      { title: "소개 문구", defs: [
        str("about.lead", "한 줄 소개", { full: true }),
        str("about.body", "본문", { type: "textarea", full: true, rows: 4 })
      ] },
      { title: "가치 · 특징", defs: [
        { k: "about.values", label: "키즈월드는 이런 곳이에요", type: "list", fields: [str("title", "제목"), str("desc", "설명")] },
        { k: "about.stats", label: "한눈에 보기 (숫자)", type: "list", fields: [str("num", "숫자/키워드"), str("label", "제목"), str("desc", "설명", { full: true })] }
      ] }
    ],
    visit: [
      { title: "위치 · 교통", defs: [
        str("visit.address", "주소"), str("visit.addressDetail", "상세 위치"),
        str("visit.naverMap", "네이버 지도 링크", { type: "url" }), str("visit.kakaoMap", "카카오맵 링크", { type: "url" }),
        { k: "visit.transit", label: "대중교통", type: "list", item: "text" }
      ] },
      { title: "이용 방법 · 편의", defs: [
        { k: "visit.steps", label: "입장 순서", type: "list", item: "text" },
        { k: "visit.stepNotes", label: "이용 방법 참고사항", type: "list", item: "text" },
        { k: "visit.conveniences", label: "편의 서비스", type: "list", fields: [str("name", "이름"), str("note", "비고")] },
        { k: "visit.prepItems", label: "준비물", type: "list", item: "text" }
      ] },
      { title: "이용요금", defs: [
        { k: "prices.groups", label: "요금 종류", type: "list", addLabel: "요금 종류 추가", tpl: { name: "", note: "", items: [] }, fields: [
          str("name", "이름 (예: 종일권)"), str("note", "설명"),
          { k: "items", label: "구분별 요금", type: "list", full: true, fields: [str("who", "구분"), str("price", "요금"), str("age", "대상 연령", { full: true })] }
        ] },
        str("prices.free", "무료 입장 안내", { full: true }),
        { k: "prices.discounts", label: "할인 대상", type: "list", fields: [str("rate", "할인율"), str("who", "대상")] },
        { k: "prices.notes", label: "요금 참고사항", type: "list", item: "text" }
      ] },
      { title: "주차", defs: [
        str("parking.summary", "주차장 안내", { full: true }),
        str("parking.base", "기본요금"), str("parking.dailyMax", "일일 최대"),
        str("parking.pay", "정산 방법"), str("parking.phone", "주차장 문의"),
        { k: "parking.support", label: "주차 지원", type: "list", fields: [str("when", "조건"), str("hours", "지원 시간")] },
        { k: "parking.notes", label: "주차 참고사항", type: "list", item: "text" }
      ] }
    ],
    rules: [
      { title: "이용수칙", desc: "메인 화면에는 앞의 3개가 표시돼요.", defs: [
        { k: "rules", label: "수칙", type: "list", addLabel: "수칙 추가", fields: [str("title", "제목", { full: true }), str("desc", "설명", { type: "textarea", full: true, rows: 2 })] }
      ] }
    ],
    space: [
      { title: "휴게공간", defs: [
        str("rest.intro", "소개", { full: true }),
        { k: "rest.zones", label: "휴게 구역", type: "list", fields: [str("name", "이름"), str("tags", "태그 (쉼표로 구분)"), str("desc", "설명", { type: "textarea", full: true, rows: 2 }),
          { k: "image", label: "사진", type: "image", full: true, max: 1000, hint: "사진이 없으면 그림 아이콘으로 보여요." }] },
        str("rest.note", "참고 문구", { type: "textarea", full: true, rows: 2 })
      ] },
      { title: "부대시설", defs: [
        { k: "amenities", label: "부대시설", type: "list", fields: [str("name", "이름"), str("where", "위치"), str("desc", "설명", { full: true }), str("tags", "판매·체험 품목 (쉼표로 구분)", { full: true }),
          { k: "image", label: "사진", type: "image", full: true, max: 1000, hint: "사진이 없으면 그림 아이콘으로 보여요." }] }
      ] }
    ],
    reviews: [
      { title: "다녀온 분들의 후기", desc: "메인에서 옆으로 천천히 흘러가요. 블로그·네이버 리뷰 내용을 옮겨 적고, 원문 주소를 넣으면 눌렀을 때 원문으로 가요. 지금 들어 있는 글은 예시예요.", defs: [
        { k: "reviews", label: "후기", type: "list", addLabel: "후기 추가", tpl: { source: "blog", title: "", text: "", author: "", date: "", rating: 5, image: "", url: "", sample: false }, fields: [
          { k: "source", label: "출처", type: "select", options: [["blog", "블로그"], ["naver", "네이버 리뷰"], ["insta", "인스타그램"], ["etc", "기타"]] },
          { k: "rating", label: "별점 (0이면 숨김)", type: "number" },
          str("title", "제목 (블로그)", { full: true }),
          str("text", "내용", { type: "textarea", full: true, rows: 3 }),
          str("author", "작성자 (가려서 적어주세요)"), { k: "date", label: "날짜", type: "date" },
          str("url", "원문 주소", { full: true, placeholder: "https://blog.naver.com/..." }),
          { k: "image", label: "사진", type: "image", full: true, max: 800 },
          { k: "sample", label: "예시 표시", type: "bool", on: "'예시' 표시 (실제 후기면 끄세요)" }
        ] }
      ] }
    ],
    news: [
      { title: "공지사항", desc: "사이트의 공지사항 페이지와 메인 '알려드려요' 카드에 보여요. 고정한 공지가 맨 위에 와요.", defs: [
        { k: "notices", label: "공지", type: "list", addLabel: "공지 추가", tpl: { id: "", cat: "안내", title: "", date: KW.todayStr(), pinned: false, visible: true, body: "", images: [] }, fields: [
          str("title", "제목", { full: true }),
          { k: "date", label: "날짜", type: "date" },
          { k: "cat", label: "분류", type: "select", options: ["안내", "운영", "이벤트", "공지"] },
          { k: "pinned", label: "맨 위 고정", type: "bool", on: "고정" },
          { k: "visible", label: "공개", type: "bool", on: "사이트에 표시" },
          str("body", "내용", { type: "textarea", full: true, rows: 5 }),
          { k: "images", label: "사진 (선택 · 여러 장)", type: "list", addLabel: "사진 추가", tpl: { image: "" }, hint: "포스터나 안내 사진을 올리면 공지 내용 위에 순서대로 크게 보여요. ↑↓로 순서를 바꿀 수 있어요.", fields: [
            { k: "image", label: "사진", type: "image", full: true, max: 1400 }
          ] }
        ] }
      ] }
    ],
    faq: [
      { title: "자주 묻는 질문", defs: [
        { k: "faq", label: "FAQ", type: "list", addLabel: "질문 추가", fields: [str("q", "질문", { full: true }), str("a", "답변", { type: "textarea", full: true, rows: 2 })] }
      ] },
      { title: "연락처", defs: [
        str("contact.phone", "대표 문의"), str("contact.groupPhone", "단체 문의"),
        str("contact.copyright", "저작권 표기", { full: true })
      ] }
    ],
    brand: [
      { title: "로고 · 대표 이미지", desc: "팀장님께 받은 로고와 사진을 여기에 올려주세요. 비워두면 텍스트 로고와 회색 이미지 자리가 보여요.", defs: [
        { k: "brand.logo", label: "로고 (투명 PNG 권장)", type: "image", max: 600 },
        { k: "brand.heroImage", label: "메인 대표 이미지", type: "image", max: 1400 }
      ] }
    ]
  };

  function contentPanel(id) {
    const cards = SCHEMA[id];
    const el = $("#panel");
    el.innerHTML = (id === "season" ? `<section class="card" id="seasonNow"></section>` : "") +
      cards.map((c, i) => `<section class="card"><div class="card-head"><div><h2>${esc(c.title)}</h2>${c.desc ? `<p class="desc">${esc(c.desc)}</p>` : ""}</div></div><div data-form="${i}"></div></section>`).join("");
    const onChange = () => {
      if (id === "season") { fixSeasons(); seasonNow(); }
      changed();
    };
    cards.forEach((c, i) => mountForm(el.querySelector(`[data-form="${i}"]`), D, c.defs, onChange));
    if (id === "season") { fixSeasons(); seasonNow(); }
  }
  // 새로 추가한 시즌에 id 부여
  function fixSeasons() {
    (D.seasons || (D.seasons = [])).forEach((s) => { if (!s.id) s.id = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); });
  }
  // 지금 사이트에 보이는 시즌 안내
  function seasonNow() {
    const box = $("#seasonNow");
    if (!box) return;
    const r = KW.resolveSeason(D);
    const st = seasonStatus(r);
    const period = (s) => (s.start ? `${KW.fmtDate(s.start)} - ${s.end ? KW.fmtDate(s.end) : "미정"}` : "날짜 미입력");
    box.innerHTML = `<div class="card-head" style="margin-bottom:6px"><div><h2>지금 사이트에 보이는 시즌</h2></div><span class="mode-pill sb">${esc(st.short)}</span></div>
      <p style="font-size:17px;font-weight:800">${esc(r.name || "(이름 없음)")} <span style="font-weight:500;color:var(--ink-2);font-size:15px">· ${esc(period(r))} · ${esc(r.open)} - ${esc(r.close)}</span></p>
      <p class="desc" style="margin-top:4px">${esc(KW.scheduleText(r).text)}${st.sub ? ` · ${esc(st.sub)}` : ""}</p>
      ${r.start ? `<div class="days-peek">${Array.from({ length: 14 }, (_, i) => {
        const base = KW.todayStr() < r.start ? r.start : KW.todayStr();
        const ds = KW.addDays(base, i), inf = KW.dayInfo(r, ds), dt = new Date(ds + "T00:00");
        return `<span class="${inf.open ? "on" : "off"}" title="${esc(KW.dayLabel(ds))}"><b>${dt.getMonth() + 1}/${dt.getDate()}</b>${KW.WEEK[dt.getDay()]}</span>`;
      }).join("")}</div><p class="desc" style="margin-top:6px">색칠된 날이 운영일이에요 (오늘 또는 시작일부터 2주).</p>` : ""}
      ${(r.upcoming || []).length ? `<p class="desc" style="margin-top:6px">다음 시즌: ${r.upcoming.map((s) => `${esc(s.name)} (${esc(period(s))})`).join(", ")}</p>` : ""}`;
  }

  /* ======================= 홈 (할 일 중심) ======================= */
  const IC = {
    news: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    qna: '<path d="M4 5h16v11H9l-5 4z"/><path d="M9 10h6"/>',
    season: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    rides: '<circle cx="12" cy="10" r="7"/><path d="M12 3v14M5 10h14M9 21l3-4 3 4"/>',
    home: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    visit: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    rules: '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 9l1.5 1.5L13 8M9 15l1.5 1.5L13 14"/>',
    space: '<path d="M12 4L3 20h18z"/><path d="M12 4v16M10 20l2-6 2 6"/>',
    faq: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 16.5v.5"/>',
    map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
    brand: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'
  };
  const ico = (k) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ""}</svg>`;
  // 큰 버튼 4개 (자주 하는 일)
  const TILES = [
    ["news", "공지사항", "새 소식 쓰기 · 사진 올리기"],
    ["qna", "질문 답변", "Q&A에 답 달기"],
    ["season", "시즌 · 운영", "운영 날짜 · 시간 · 쉬는 날"],
    ["rides", "놀이시설", "기구 켜고 끄기 · 쉬는 시간"]
  ];
  // 사이트 내용 고치기 목록
  const EDITS = [
    ["home", "메인 문구", "첫 화면 큰 글자 · 소개 문장"],
    ["about", "소개", "키즈월드는 이런 곳이에요"],
    ["visit", "방문 · 요금 · 주차", "오시는 길 · 요금 · 할인"],
    ["rules", "이용수칙", "수칙 · 메인에 3개 보여요"],
    ["space", "휴게 · 편의시설", "쉼터 · 매점 · 편의시설"],
    ["faq", "FAQ · 연락처", "자주 묻는 질문 · 전화번호"],
    ["map", "시설 지도", "지도에 위치 찍기"],
    ["brand", "로고 · 이미지", "로고 · 사진 올리기"],
    ["settings", "설정 · 게시", "비밀번호 · 백업 · 게시"]
  ];

  async function dash() {
    const cur = KW.resolveSeason(D);
    const st = seasonStatus(cur);
    let q = [];
    try { q = await KW.qnaAdminList(); } catch (e) { toast(e.message); }
    const wait = q.filter((x) => !x.answer && !x.hidden).length;
    const tone = st.key === "open" ? "ok" : st.key === "tbd" ? "gray" : "warn";
    $("#panel").innerHTML = `
      <div class="home-status">
        <a class="st-card" href="#season"><i class="dot ${tone}"></i><span><b>${esc(st.label)}</b>${esc(cur.name)}${st.period ? ` · ${esc(st.period)}` : ""}</span><em>›</em></a>
        <a class="st-card" href="#qna"><i class="dot ${wait ? "warn" : "ok"}"></i><span><b>${wait ? `답변 기다리는 질문 ${wait}건` : "답변할 질문이 없어요"}</b>${wait ? "눌러서 바로 답변해요" : "새 질문이 오면 여기에 보여요"}</span><em>›</em></a>
      </div>
      <h2 class="home-t">자주 하는 일</h2>
      <div class="tiles">${TILES.map(([id, t, sub], i) => `<a class="tile t${i + 1}" href="#${id}">${ico(id)}<b>${t}</b><small>${sub}</small>${id === "qna" && wait ? `<span class="cnt">${wait}</span>` : ""}</a>`).join("")}</div>
      <h2 class="home-t">사이트 내용 고치기</h2>
      <div class="edits">${EDITS.map(([id, t, sub]) => `<a href="#${id}">${ico(id)}<span><b>${t}</b><small>${sub}</small></span><em>›</em></a>`).join("")}</div>
      <details class="card fold">
        <summary>새 시즌 오픈 체크리스트</summary>
        <ol class="guide" style="margin-top:14px">
          <li><span><b>시즌 · 운영</b>에서 새 시즌을 추가하고 시작일·종료일, 운영시간을 입력하세요. 이후 시즌도 미리 넣어둘 수 있어요.</span></li>
          <li><span><b>놀이시설</b>에서 새 시즌 기구를 등록하세요. 지난 시즌 목록을 불러와 수정할 수도 있어요.</span></li>
          <li><span><b>로고 · 이미지</b>에 팀장님께 받은 로고와 사진을 올리세요.</span></li>
          <li><span><b>방문 · 요금 · 주차</b>의 요금이 바뀌었는지 확인하세요.</span></li>
          ${SB ? `<li><span>모든 수정은 <b>저장 즉시 사이트에 반영</b>돼요. 오픈 전에 사이트 미리보기로 한 번 확인하세요.</span></li>`
               : `<li><span><b>설정 · 게시</b>에서 게시용 파일을 내려받아 사이트에 올리면 모든 방문자에게 반영돼요.</span></li>`}
        </ol>
      </details>
      <p class="home-mode ${SB ? "sb" : ""}">${SB
        ? "● 온라인 저장 — 고친 내용이 모든 방문자에게 바로 보여요."
        : "● 브라우저 저장 모드(시험용) — 고친 내용이 이 브라우저에만 저장돼요."}</p>`;
  }

  /* ======================= 놀이시설 ======================= */
  const RIDE_DEFS = () => [
    str("name", "기구 이름"),
    { k: "category", label: "분류", type: "select", options: () => D.categories },
    str("zone", "위치 (구역)", { placeholder: "예: 왼쪽 에어바운스존" }),
    str("duration", "이용시간", { placeholder: "예: 약 2~3분 / 자유 이용" }),
    str("capacity", "이용인원", { placeholder: "예: 최대 12명" }),
    { k: "heightMin", label: "최소 키 (cm)", type: "number", hint: "0이면 '별도 키 제한 없음'으로 표시돼요." },
    { k: "target", label: "이용 대상", type: "select", options: Object.entries(TARGETS), hint: "맞춤 놀이 찾기에 사용돼요." },
    { k: "popular", label: "인기시설", type: "bool", on: "메인 화면에 노출" },
    { k: "visible", label: "공개", type: "bool", on: "사이트에 표시" },
    { k: "guardianOk", label: "보호자 이용", type: "bool", on: "보호자도 함께 탈 수 있어요", hint: "놀이시설 '보호자도 함께' 필터에 쓰여요." },
    { k: "breakGroup", label: "쉬는 시간", type: "select", redraw: true, options: () => [...KW.breakGroups(D.rideBreaks).map((g, i) => [String(i + 1), `${g.name} (점심 ${fmtSlot(g.lunch)} · 점검 ${fmtSlot(g.check1)}, ${fmtSlot(g.check2)})`]), ["own", "직접 정하기 (이 기구만 따로)"], ["-", "쉬지 않아요"]],
      hint: "조별 시간은 '놀이시설' 화면 아래 '기구 쉬는 시간'에서 바꿔요. 조와 다르게 쉬는 기구는 '직접 정하기'를 고르세요." },
    { k: "breakLunch", label: "이 기구 · 점심시간", type: "slot", presets: KW.BREAK_PRESETS.lunch, when: (r) => r.breakGroup === "own" },
    { k: "breakCheck1", label: "이 기구 · 1차 점검", type: "slot", presets: KW.BREAK_PRESETS.check1, when: (r) => r.breakGroup === "own" },
    { k: "breakCheck2", label: "이 기구 · 2차 점검", type: "slot", presets: KW.BREAK_PRESETS.check2, when: (r) => r.breakGroup === "own" },
    { k: "offDates", label: "운휴하는 날", type: "list", item: "date", addLabel: "운휴일 추가", hint: "이 날에는 홈페이지와 현장안내(QR)에 '오늘 운휴'로 떠요. 오늘만 쉬면 오늘 날짜를 넣으세요 (지난 날짜는 저절로 안 보여요)." },
    str("offNote", "운휴 안내 문구 (선택)", { placeholder: "예: 부품 교체로 오늘은 쉬어요", hint: "비워두면 '오늘은 이 기구를 이용할 수 없어요'로 보여요." }),
    str("desc", "소개", { type: "textarea", full: true, rows: 3 }),
    { k: "cautions", label: "이용 시 주의사항", type: "list", item: "text", addLabel: "주의사항 추가" },
    { k: "image", label: "사진", type: "image", full: true, hint: "사진이 없으면 분류 색상 카드로 표시돼요." },
    { k: "pos", label: "지도 위치", type: "pos", pinLabel: (r) => r.name || "이 기구",
      context: (r) => (D.attractions || []).filter((a) => a.id !== r.id && a.pos).map((a) => ({ id: a.id, x: a.pos.x, y: a.pos.y, label: a.name, cls: "c-" + a.category })) }
  ];
  const fmtSlot = (v) => (!v || v === "-" ? "없음" : String(v).replace("-", " - "));

  // 기구 쉬는 시간 — 놀이시설 화면 아래에 보여요
  const BREAK_DEFS = [0, 1, 2].flatMap((i) => [
    { k: `rideBreaks.groups.${i}.lunch`, label: `${"ABC"[i]}조 · 점심시간`, type: "slot", presets: KW.BREAK_PRESETS.lunch },
    { k: `rideBreaks.groups.${i}.check1`, label: `${"ABC"[i]}조 · 1차 점검`, type: "slot", presets: KW.BREAK_PRESETS.check1 },
    { k: `rideBreaks.groups.${i}.check2`, label: `${"ABC"[i]}조 · 2차 점검`, type: "slot", presets: KW.BREAK_PRESETS.check2 }
  ]);
  function rides() {
    const list = D.attractions || (D.attractions = []);
    $("#panel").innerHTML = `
      <section class="card">
        <div class="card-head">
          <div><h2>놀이시설 (${list.length})</h2><p class="desc">★ 인기시설은 메인 화면에 최대 8개까지 보여요.</p>
            ${list.filter((a) => KW.rideOff(a)).length ? `<p class="off-sum"><b>오늘 운휴</b>${list.filter((a) => KW.rideOff(a)).map((a) => esc(a.name)).join(", ")}</p>` : ""}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn" id="loadPlan">이번 시즌 도면 기구 불러오기</button>
            <button class="btn" id="loadLast">지난 시즌 기구 불러오기</button>
            ${list.length ? `<button class="btn danger" id="clearRides">전체 삭제</button>` : ""}
            <button class="btn primary" id="addRide">+ 새 기구</button>
          </div>
        </div>
        ${list.length ? `<table class="tbl"><thead><tr><th style="width:36px"></th><th>이름</th><th class="hide-m">분류</th><th class="hide-m">키</th><th class="hide-m">대상</th><th class="hide-m">지도</th><th class="hide-m">쉬는 시간</th><th>공개</th><th></th></tr></thead><tbody>
          ${list.map((a, i) => `<tr class="${a.visible === false ? "off" : ""}">
            <td><button class="star ${a.popular ? "on" : ""}" data-star="${i}" title="인기시설">★</button></td>
            <td class="name">${esc(a.name || "(이름 없음)")}</td>
            <td class="hide-m"><span class="tag">${esc(a.category)}</span></td>
            <td class="hide-m">${a.heightMin ? `<span class="tag c">${a.heightMin}cm↑</span>` : "-"}</td>
            <td class="hide-m" style="font-size:13px;color:var(--ink-2)">${esc(TARGETS[a.target || "all"])}</td>
            <td class="hide-m">${a.pos ? `<span class="tag g">지정됨</span>` : `<span class="tag c">미지정</span>`}</td>
            <td class="hide-m">${a.breakGroup === "-" ? `<span class="tag">안 쉼</span>` : a.breakGroup === "own" ? `<span class="tag p">직접</span>` : KW.rideGroup(a, D.rideBreaks) ? `<span class="tag">${esc(KW.rideGroup(a, D.rideBreaks).name)}</span>` : "-"}</td>
            <td><div class="vis-off"><button class="tag ${a.visible === false ? "" : "g"}" data-vis="${i}">${a.visible === false ? "숨김" : "공개"}</button>${KW.rideOff(a) ? `<span class="tag c">오늘 운휴</span>` : ""}</div></td>
            <td><div class="acts">
              <button class="btn sm ghost" data-mv="${i}" data-d="-1" title="위로">↑</button>
              <button class="btn sm ghost" data-mv="${i}" data-d="1" title="아래로">↓</button>
              <button class="btn sm" data-edit="${i}">수정</button>
              <button class="btn sm danger" data-del="${i}">삭제</button>
            </div></td></tr>`).join("")}
          </tbody></table>`
        : `<div class="empty"><b>등록된 기구가 없어요</b>새 시즌 기구를 추가하거나, 지난 시즌 목록을 불러와서 수정하세요.<br>기구가 없으면 사이트에는 '새 시즌 놀이시설을 준비하고 있어요'로 표시돼요.</div>`}
      </section>
      <section class="card" id="breaks"><div class="card-head"><div><h2>기구 쉬는 시간</h2><p class="desc">기구는 A·B·C조로 나눠 돌아가며 쉬어요. 기구마다 어느 조인지는 위 목록의 '수정'에서 골라요. QR 현장안내에서 쉬는 시간이 되면 '지금 점검 중이에요! 7분 뒤에 다시 이용할 수 있어요'처럼 자동으로 알려줘요.</p></div></div><div id="breakForm"></div></section>
      <section class="card"><div class="card-head"><div><h2>분류 관리</h2><p class="desc">놀이시설 필터와 카드 색상에 사용돼요.</p></div></div><div id="catForm"></div></section>`;

    mountForm($("#breakForm"), D, BREAK_DEFS, changed);
    mountForm($("#catForm"), D, [{ k: "categories", label: "분류", type: "list", item: "text", addLabel: "분류 추가" }], changed);

    const p = $("#panel");
    p.onclick = (e) => {
      const t = e.target.closest("button");
      if (!t) return;
      if (t.id === "addRide") return editRide(-1);
      if (t.id === "loadPlan") {
        const src = window.KW_SEASON_ATTRACTIONS || [];
        if (list.length && !confirm(`27~28 부산 도면 기구 ${src.length}종 중 목록에 없는 것을 뒤에 추가할까요?`)) return;
        const ex = new Set(list.map((a) => a.name));
        const add = KW.clone(src).filter((a) => !ex.has(a.name)).map((a) => ({ ...a, id: newId() }));
        list.push(...add);
        changed(); rides(); toast(add.length ? `${add.length}개 기구를 불러왔어요` : "이미 모두 들어 있어요");
        return;
      }
      if (t.id === "loadLast") {
        if (list.length && !confirm(`지난 시즌 기구 ${window.KW_LAST_SEASON_ATTRACTIONS.length}종을 현재 목록 뒤에 추가할까요?`)) return;
        const ex = new Set(list.map((a) => a.name));
        const add = KW.clone(window.KW_LAST_SEASON_ATTRACTIONS).filter((a) => !ex.has(a.name)).map((a) => ({ ...a, id: newId() }));
        list.push(...add);
        changed(); rides(); toast(`${add.length}개 기구를 불러왔어요`);
        return;
      }
      if (t.id === "clearRides") {
        if (!confirm(`등록된 기구 ${list.length}개를 모두 삭제할까요?`)) return;
        list.length = 0; changed(); rides(); return;
      }
      const i = Number(t.dataset.edit ?? t.dataset.del ?? t.dataset.star ?? t.dataset.vis ?? t.dataset.mv);
      if (t.dataset.edit !== undefined) editRide(i);
      else if (t.dataset.del !== undefined) {
        if (!confirm(`'${list[i].name}'을(를) 삭제할까요?`)) return;
        list.splice(i, 1); changed(); rides();
      } else if (t.dataset.star !== undefined) { list[i].popular = !list[i].popular; changed(); rides(); }
      else if (t.dataset.vis !== undefined) { list[i].visible = list[i].visible === false; changed(); rides(); }
      else if (t.dataset.mv !== undefined) {
        const j = i + Number(t.dataset.d);
        if (j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]]; changed(); rides();
      }
    };
  }
  const newId = () => "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  function editRide(i) {
    const isNew = i < 0;
    const tmp = isNew
      ? { id: newId(), name: "", category: D.categories[0] || "", zone: "", desc: "", duration: "", capacity: "", heightMin: 0, target: "all", cautions: [], popular: false, visible: true, image: "", pos: null, breakGroup: String((D.attractions.length % 3) + 1), breakLunch: "", breakCheck1: "", breakCheck2: "", guardianOk: false }
      : KW.clone(D.attractions[i]);
    let prevGroup = tmp.breakGroup;
    const onRideChange = () => {
      if (tmp.breakGroup === "own" && prevGroup !== "own" && !tmp.breakLunch && !tmp.breakCheck1 && !tmp.breakCheck2) {
        const g = KW.breakGroups(D.rideBreaks)[Number(prevGroup) - 1] || KW.breakGroups(D.rideBreaks)[0];
        Object.assign(tmp, { breakLunch: g.lunch, breakCheck1: g.check1, breakCheck2: g.check2 });
      }
      prevGroup = tmp.breakGroup;
    };
    openModal(isNew ? "새 기구 등록" : `기구 수정 · ${tmp.name}`, (body) => mountForm(body, tmp, RIDE_DEFS(), onRideChange), () => {
      if (!tmp.name.trim()) { toast("기구 이름을 입력해주세요"); return false; }
      if (tmp.breakGroup !== "own") Object.assign(tmp, { breakLunch: "", breakCheck1: "", breakCheck2: "" });
      tmp.offDates = (tmp.offDates || []).filter(Boolean).sort();
      if (isNew) D.attractions.push(tmp); else D.attractions[i] = tmp;
      changed(); rides(); toast(isNew ? "기구를 등록했어요" : "수정했어요");
    });
  }

  /* ======================= 시설 지도 ======================= */
  let mapSel = null; // 위치를 찍을 대상 { list, i }
  let mapAdd = false; // '+ 위치 하나 더' 를 누른 상태 (쉼터 · 편의시설)
  function mapItems() {
    const out = [];
    (D.attractions || []).forEach((a, i) => out.push({ key: "a" + i, group: "놀이시설", name: a.name, obj: a, ride: true, cat: a.category }));
    (D.amenities || []).forEach((m, i) => out.push({ key: "m" + i, group: "부대시설", name: m.name, obj: m }));
    (D.rest?.zones || []).forEach((z, i) => out.push({ key: "z" + i, group: "휴게공간", name: z.name, obj: z }));
    return out;
  }
  function mapPanel() {
    // 다시 그려도 보던 자리(목록 스크롤 · 화면 스크롤)를 그대로 두기
    const keepList = $("#panel .map-items")?.scrollTop, keepY = window.scrollY;
    const items = mapItems();
    const done = items.filter((x) => x.obj.pos).length;
    if (!mapSel || !items.find((x) => x.key === mapSel)) mapSel = (items.find((x) => !x.obj.pos) || items[0] || {}).key || null;
    const cur = items.find((x) => x.key === mapSel);
    const posOf = (x) => (x.ride ? [x.obj.pos].filter((p) => p && p.x != null) : KW.posList(x.obj));
    const pins = items.flatMap((x) => posOf(x).map((pp, n) => ({
      id: n ? `${x.key}~${n}` : x.key, x: pp.x, y: pp.y, label: n ? `${x.name} ${n + 1}` : x.name, kind: x.ride ? "ride" : "place",
      num: x.ride ? (D.attractions.indexOf(x.obj) + 1) : "", cls: (x.ride ? "c-" + x.cat : "") + (x.key === mapSel && n ? " sel" : "")
    })));
    if (!cur || cur.ride) mapAdd = false;
    const curList = cur ? posOf(cur) : [];
    $("#panel").innerHTML = `
      <section class="card">
        <div class="card-head"><div><h2>지도 이미지</h2><p class="desc">실제 영업장 지도(배치도) 이미지를 올리면 예시 지도 대신 쓰여요. 가로가 긴 이미지를 추천해요.</p></div></div>
        <div id="mapImgForm"></div>
      </section>
      <section class="card">
        <div class="card-head">
          <div><h2>시설 위치 찍기 <span class="tag ${done === items.length ? "g" : "c"}">${done} / ${items.length}</span></h2>
          <p class="desc">왼쪽에서 시설을 고르고, 지도에서 그 시설이 있는 곳을 누르세요. 저장하면 사이트 지도에 바로 반영돼요.</p></div>
        </div>
        ${items.length ? `<div class="map-admin">
          <div class="map-items">${["놀이시설", "부대시설", "휴게공간"].map((g) => {
            const list = items.filter((x) => x.group === g);
            return list.length ? `<div class="grp-t">${g}</div>${list.map((x) => `<button data-sel="${x.key}" class="${x.key === mapSel ? "on" : ""}">
              <span>${esc(x.name || "(이름 없음)")}</span>${x.obj.pos ? `<em class="ok">✓${posOf(x).length > 1 ? ` ${posOf(x).length}곳` : ""}</em>` : `<em>미지정</em>`}</button>`).join("")}` : "";
          }).join("")}</div>
          <div>
            <p class="map-cur">${!cur ? "" : cur.ride
              ? `<b>${esc(cur.name)}</b> 위치를 지도에서 눌러주세요.${cur.obj.pos ? ` <button class="linkbtn" id="clearPos">위치 지우기</button>` : ""}`
              : !curList.length ? `<b>${esc(cur.name)}</b> 위치를 지도에서 눌러주세요. 여러 곳이면 찍은 뒤 '+ 위치 하나 더'를 눌러요.`
              : `<b>${esc(cur.name)}</b> ${mapAdd ? "<span class=\"add-on\">더 있는 곳을 지도에서 눌러주세요. 누를 때마다 하나씩 늘어나요.</span>" : `${curList.length > 1 ? `${curList.length}곳에 있어요.` : "지도를 누르면 위치가 옮겨져요."} 여러 곳이면 '+ 위치 하나 더'를 눌러요.`}`}</p>
            ${cur && !cur.ride ? `<div class="pos-row">${curList.map((_, n) => `<button class="pos-chip" data-rmpos="${n}" title="이 위치 지우기">${n + 1}번 위치 <b>✕</b></button>`).join("")}
              <button class="btn sm ${mapAdd ? "primary" : ""}" id="addPos">${mapAdd ? "다 찍었어요" : "+ 위치 하나 더"}</button></div>` : ""}
            ${KWMap.html({ src: KW.mapImage(D), pins, activeId: cur && cur.obj.pos ? cur.key : null, picker: true })}
          </div>
        </div>` : `<div class="empty"><b>등록된 시설이 없어요</b>놀이시설을 먼저 등록해 주세요.</div>`}
      </section>`;

    mountForm($("#mapImgForm"), D, [
      { k: "map.image", label: "지도 이미지 (비우면 예시 지도)", type: "image", max: 2400 },
      str("map.note", "지도 아래 안내 문구", { full: true })
    ], () => { changed(); if (!document.activeElement || document.activeElement.type !== "text") mapPanel(); });

    if (keepList != null && $("#panel .map-items")) {
      $("#panel .map-items").scrollTop = keepList;
      window.scrollTo(0, keepY);
      const mImg = $("#panel .map-admin .kwmap img");
      if (mImg && !mImg.complete) mImg.addEventListener("load", () => window.scrollTo(0, keepY), { once: true });
    }
    const m = $("#panel .map-admin .kwmap");
    KWMap.bind(m, {
      onPick: (x, y) => {
        if (!cur) return;
        if (!cur.ride) {
          // 휴게공간 · 부대시설: 다음 시설로 넘어가지 않고 그대로 머물러요 (여러 곳 찍기)
          if (!cur.obj.pos) cur.obj.pos = { x, y };
          else if (mapAdd) (cur.obj.more = Array.isArray(cur.obj.more) ? cur.obj.more : []).push({ x, y });
          else cur.obj.pos = { x, y };
          changed(); mapPanel();
          return;
        }
        cur.obj.pos = { x, y };
        changed();
        // 다음 미지정 시설로 자동 이동
        const next = mapItems().find((it) => !it.obj.pos);
        mapSel = next ? next.key : mapSel;
        mapPanel();
      }
    });
    $("#panel").onclick = (e) => {
      const b = e.target.closest("[data-sel]");
      if (b) { mapSel = b.dataset.sel; mapAdd = false; mapPanel(); return; }
      if (e.target.id === "clearPos" && cur) { cur.obj.pos = null; cur.obj.more = []; changed(); mapPanel(); }
      if (e.target.closest("#addPos")) { mapAdd = !mapAdd; mapPanel(); return; }
      const rm = e.target.closest("[data-rmpos]");
      if (rm && cur) {
        const list = KW.posList(cur.obj);
        list.splice(Number(rm.dataset.rmpos), 1);
        cur.obj.pos = list[0] || null;
        cur.obj.more = list.slice(1);
        changed(); mapPanel();
      }
    };
  }

  /* ======================= Q&A ======================= */
  let qFilter = "wait";
  async function qna() {
    let all;
    try { all = await KW.qnaAdminList(); }
    catch (e) { $("#panel").innerHTML = `<section class="card"><div class="empty"><b>질문을 불러오지 못했어요</b>${esc(e.message)}</div></section>`; return; }
    const list = all.filter((q) => (qFilter === "wait" ? !q.answer : qFilter === "done" ? !!q.answer : true));
    const dt = (t) => new Date(t).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" });
    $("#panel").innerHTML = `
      <section class="card">
        <div class="card-head"><div><h2>질문 게시판</h2><p class="desc">답변을 등록하면 사이트 게시판에 바로 표시돼요.</p></div>
          <div class="qfilter">${[["wait", "답변 대기"], ["done", "답변 완료"], ["all", "전체"]].map(([k, l]) => `<button data-f="${k}" class="${qFilter === k ? "on" : ""}">${l} ${k === "wait" ? all.filter((q) => !q.answer).length : k === "done" ? all.filter((q) => q.answer).length : all.length}</button>`).join("")}</div>
        </div>
        ${list.length ? list.map((q) => `<div class="q ${q.hidden ? "hid" : ""}" data-id="${esc(q.id)}">
            <div class="top">
              <span class="tag ${q.answer ? "g" : "c"}">${q.answer ? "답변완료" : "답변대기"}</span>
              <span class="tag">${esc(q.category)}</span>
              ${q.secret ? `<span class="tag p">비밀글</span>` : ""}${q.hidden ? `<span class="tag">숨김</span>` : ""}
              <span class="title">${esc(q.title)}</span>
              <span class="meta">${esc(q.name)} · ${dt(q.createdAt)}</span>
            </div>
            <div class="body">${esc(q.body)}</div>
            <textarea placeholder="답변을 입력하세요">${esc(q.answer)}</textarea>
            <div class="acts">
              <button class="btn sm danger" data-qa="del">삭제</button>
              <button class="btn sm" data-qa="hide">${q.hidden ? "다시 공개" : "숨기기"}</button>
              ${q.answer ? `<button class="btn sm" data-qa="unanswer">답변 취소</button>` : ""}
              <button class="btn sm primary" data-qa="answer">${q.answer ? "답변 수정" : "답변 등록"}</button>
            </div>
          </div>`).join("")
        : `<div class="empty"><b>${qFilter === "wait" ? "답변 대기 중인 질문이 없어요" : "질문이 없어요"}</b>사이트의 ‘묻고 답하기 › 질문 게시판’에 등록된 질문이 여기에 모여요.</div>`}
      </section>
      <section class="card"><h2>FAQ로 옮기기</h2><p class="desc" style="margin-top:4px">자주 들어오는 질문은 <a href="#faq" style="color:var(--purple);font-weight:700">FAQ · 연락처</a>에 추가하면 방문자가 바로 찾을 수 있어요.</p></section>`;

    const p = $("#panel");
    p.onclick = async (e) => {
      const f = e.target.closest("[data-f]");
      if (f) { qFilter = f.dataset.f; return qna(); }
      const b = e.target.closest("[data-qa]");
      if (!b) return;
      const box = b.closest(".q"), id = box.dataset.id;
      const q = all.find((x) => x.id === id);
      const a = b.dataset.qa;
      b.disabled = true;
      try {
        if (a === "answer") {
          const text = box.querySelector("textarea").value.trim();
          if (!text) { b.disabled = false; return toast("답변 내용을 입력해주세요"); }
          await KW.qnaUpdate(id, { answer: text, answeredAt: Date.now() });
          toast("답변을 등록했어요");
        } else if (a === "unanswer") {
          if (!confirm("등록된 답변을 취소할까요?")) { b.disabled = false; return; }
          await KW.qnaUpdate(id, { answer: "", answeredAt: null });
        } else if (a === "hide") {
          await KW.qnaUpdate(id, { hidden: !q.hidden });
        } else if (a === "del") {
          if (!confirm("이 질문을 삭제할까요? 되돌릴 수 없어요.")) { b.disabled = false; return; }
          await KW.qnaRemove(id);
          toast("삭제했어요");
        }
      } catch (err) {
        toast(err.message);
      }
      qna();
    };
  }

  /* ======================= 설정 · 게시 ======================= */
  async function settings() {
    const email = await KW.currentEmail();
    $("#panel").innerHTML = `
      <section class="card">
        <div class="card-head"><div><h2>연결 상태</h2></div><span class="mode-pill ${SB ? "sb" : ""}">${SB ? "Supabase 연결됨" : "브라우저 저장 모드 (시험용)"}</span></div>
        ${SB
          ? `<p class="desc">콘텐츠와 Q&amp;A가 Supabase에 저장돼요. 관리자에서 수정하면 <b>바로 모든 방문자에게 반영</b>돼요.<br>로그인 계정: <b>${esc(email)}</b></p>`
          : `<p class="desc">수정 내용과 Q&amp;A가 이 브라우저에만 저장돼요. <code>data/config.js</code>에 Supabase 주소와 공개 키를 넣으면 온라인 모드로 바뀌어요. (안내: <code>supabase/연결방법.md</code>)</p>`}
      </section>
      <section class="card">
        <h2>${SB ? "백업 · 복원" : "사이트에 게시하기"}</h2>
        ${SB
          ? `<p class="desc">현재 콘텐츠를 파일로 백업하거나, 백업 파일을 불러와 되돌릴 수 있어요. 불러오면 바로 사이트에 반영돼요.</p>`
          : `<p class="desc">모든 방문자에게 반영하려면 아래 순서대로 진행하세요.</p>
        <ol class="guide" style="margin-top:16px">
          <li><span><b>게시용 파일 내려받기</b>를 눌러 <code>content.json</code>을 받으세요.</span></li>
          <li><span>사이트 저장소(GitHub)의 <code>data/</code> 폴더에 <code>content.json</code>을 올리세요. (같은 이름이 있으면 덮어쓰기)</span></li>
          <li><span>1~2분 뒤 사이트를 새로고침하면 반영돼요.</span></li>
        </ol>`}
        <div style="display:flex;gap:8px;margin-top:18px;flex-wrap:wrap">
          <button class="btn primary" id="exportBtn">${SB ? "콘텐츠 백업 내려받기" : "게시용 파일 내려받기"} (content.json)</button>
          <label class="btn">파일 불러오기<input type="file" id="importFile" accept="application/json,.json" hidden></label>
          <button class="btn" id="qnaExport">Q&amp;A 백업 내려받기</button>
        </div>
      </section>
      <section class="card">
        <h2>${SB ? "내 계정 비밀번호 변경" : "관리자 비밀번호 변경"}</h2>
        <p class="desc">${SB ? "Supabase 관리자 계정의 로그인 비밀번호를 바꿔요." : "브라우저 저장 모드의 비밀번호는 화면 잠금 용도예요."}</p>
        <form id="pwForm" class="fields" style="margin-top:16px">
          <label class="f"><span>현재 비밀번호</span><input type="password" name="cur" required></label>
          <label class="f"><span>새 비밀번호 (${SB ? 6 : 4}자 이상)</span><input type="password" name="next" minlength="${SB ? 6 : 4}" required></label>
          <div><button class="btn primary">변경</button></div>
        </form>
      </section>
      <section class="card">
        <h2>초기화</h2>
        <p class="desc">${SB ? "Supabase에 저장된 콘텐츠를 지우고 기본값으로 되돌려요. 놀이시설 목록도 지워지니 먼저 백업하세요. (Q&amp;A는 지워지지 않아요)" : "이 브라우저에 저장된 수정 내용을 지우고 게시된 내용(또는 기본값)으로 되돌려요."}</p>
        <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">
          <button class="btn danger fill" id="resetBtn">${SB ? "콘텐츠 기본값으로 초기화" : "수정 내용 초기화"}</button>
        </div>
      </section>`;

    $("#exportBtn").onclick = () => download("content.json", JSON.stringify(D, null, 2));
    $("#qnaExport").onclick = async () => {
      try { download("qna-backup.json", JSON.stringify(await KW.qnaAdminList(), null, 2)); }
      catch (e) { toast(e.message); }
    };
    $("#importFile").onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (!data.season || !data.home) throw new Error();
        if (!confirm(SB ? "불러온 파일로 현재 내용을 바꿀까요? 바로 사이트에 반영돼요." : "불러온 파일로 현재 내용을 바꿀까요?")) return;
        D = data; await save(); toast("불러왔어요");
      } catch (err) { toast("올바른 content.json 파일이 아니에요"); }
      e.target.value = "";
    };
    $("#pwForm").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      const r = await KW.changePassword(f.cur.value, f.next.value);
      if (!r.ok) return toast(r.msg);
      f.reset(); toast("비밀번호를 변경했어요");
    };
    $("#resetBtn").onclick = async () => {
      if (!confirm(SB ? "사이트 콘텐츠를 기본값으로 되돌릴까요? 되돌릴 수 없어요." : "이 브라우저의 수정 내용을 모두 지울까요? 되돌릴 수 없어요.")) return;
      try {
        await KW.resetContent(); D = await KW.getContent(); status("초기화됨"); toast("초기화했어요");
      } catch (err) { toast(err.message); }
    };
  }
  function download(name, text) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ======================= 화면 이동 ======================= */
  const PANELS = [["dash", "홈"], ...TILES, ...EDITS];
  const titleOf = (id) => PANELS.find((x) => x[0] === id)?.[1] || "";

  async function go() {
    current = location.hash.slice(1) || "dash";
    if (!titleOf(current)) current = "dash";
    $("#panelTitle").textContent = titleOf(current);
    document.title = `${current === "dash" ? "관리자" : titleOf(current) + " · 관리자"} | 상상체험 키즈월드`;
    const bar = $("#bar"); if (bar) bar.hidden = current === "dash";
    document.body.classList.toggle("on-home", current === "dash");
    $("#panel").onclick = null;
    if (SCHEMA[current]) contentPanel(current);
    else if (current === "dash") await dash();
    else if (current === "rides") rides();
    else if (current === "map") mapPanel();
    else if (current === "qna") await qna();
    else if (current === "settings") await settings();
    window.scrollTo(0, 0);
  }

  /* ======================= 모달 · 토스트 ======================= */
  let modalOk = null;
  function openModal(title, mount, onOk) {
    $("#modalTitle").textContent = title;
    const body = $("#modalBody");
    const fresh = body.cloneNode(false); // 이전 이벤트 제거
    body.replaceWith(fresh);
    mount(fresh);
    modalOk = onOk;
    $("#modal").hidden = false;
  }
  const closeModal = () => { $("#modal").hidden = true; modalOk = null; };
  $("#modal").addEventListener("click", (e) => { if (e.target.matches("[data-close]") || e.target.id === "modal") closeModal(); });
  $("#modalOk").addEventListener("click", () => { if (modalOk && modalOk() !== false) closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); });

  let toastT;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("show"), 2200);
  }

  /* ======================= 시작 ======================= */
  async function start() {
    D = await KW.getContent();
    $("#login").hidden = true;
    $("#app").hidden = false;
    status(SB ? "Supabase 연결됨 · 수정하면 바로 반영돼요" : KW.hasDraft() ? "이 브라우저에 수정본이 있어요" : "변경사항은 자동 저장돼요", SB ? "ok" : "");
    window.addEventListener("hashchange", go);
    go();
  }

  // 로그인 화면 모드 표시
  if (SB) {
    $("#emailWrap").hidden = false;
    $("#email").required = true;
    $("#email").autofocus = true;
    $("#modeNote").textContent = "● Supabase 모드 — 관리자 계정(이메일)으로 로그인하세요";
    $("#modeNote").classList.add("sb");
  } else {
    $("#modeNote").textContent = KW.configMissingLib
      ? "⚠ Supabase 라이브러리를 불러오지 못했어요 (인터넷 연결 확인) — 브라우저 저장 모드로 동작 중"
      : "브라우저 저장 모드 (시험용)";
  }

  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button[type=submit]");
    btn.disabled = true;
    $("#loginErr").textContent = "";
    const r = await KW.login($("#email").value.trim(), $("#pw").value);
    btn.disabled = false;
    if (r.ok) start();
    else $("#loginErr").textContent = r.msg;
  });
  $("#logout").addEventListener("click", async () => { await KW.logout(); location.hash = ""; location.reload(); });

  KW.isAdmin().then((ok) => {
    if (ok) start();
    else $("#login").hidden = false;
  });
})();
