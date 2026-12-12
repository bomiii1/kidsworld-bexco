/* 키즈월드 시설 지도
 * - 지도 이미지 위에 위치(%)로 핀을 찍어 보여줌
 * - 확대 · 축소 · 처음으로, 끌어서 이동, 두 손가락 확대
 * - 핀을 누르면 이름 말풍선 / 관리자에서는 지도를 눌러 위치 지정(onPick)
 *
 * 사용: el.innerHTML = KWMap.html({ src, pins, activeId });  KWMap.bind(el.querySelector(".kwmap"), { onPick })
 * pin = { id, x, y, label, num, kind: "ride" | "place", cls, href }
 */
window.KWMap = (function () {
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function html({ src, pins = [], activeId = null, picker = false, height = "" }) {
    const placed = pins.filter((p) => p.x != null && p.y != null);
    return `<div class="kwmap${picker ? " picker" : ""}" ${height ? `style="--h:${height}"` : ""}>
      <div class="kwmap-view">
        <div class="kwmap-stage">
          <img src="${esc(src)}" alt="시설 지도" draggable="false">
          ${placed.map((p) => p.id === activeId ? "" : `<button type="button" class="kwpin ${p.kind === "place" ? "place" : "ride"} ${esc(p.cls || "")}" style="left:${p.x}%;top:${p.y}%" data-pin="${esc(p.id)}" aria-label="${esc(p.label)}">${p.kind === "place" ? "" : `<span>${esc(p.num ?? "")}</span>`}</button>`).join("")}
          ${placed.filter((p) => p.id === activeId).map((p) => `<div class="kwpin-active" style="left:${p.x}%;top:${p.y}%" data-pin="${esc(p.id)}"><svg viewBox="0 0 40 52" aria-hidden="true"><path d="M20 51C20 51 38 31 38 19A18 18 0 0 0 2 19C2 31 20 51 20 51Z"/><circle cx="20" cy="19" r="7"/></svg><b>${esc(p.label)}</b></div>`).join("")}
        </div>
      </div>
      <div class="kwmap-ctrl">
        <button type="button" data-z="in" aria-label="확대">+</button>
        <button type="button" data-z="out" aria-label="축소">−</button>
        <button type="button" data-z="reset" aria-label="처음 크기로">↺</button>
      </div>
      <div class="kwmap-tip" hidden></div>
    </div>`;
  }

  function bind(root, opts = {}) {
    if (!root) return null;
    const view = root.querySelector(".kwmap-view");
    const stage = root.querySelector(".kwmap-stage");
    const tip = root.querySelector(".kwmap-tip");
    const img = stage.querySelector("img");
    const pins = Object.fromEntries((opts.pins || []).map((p) => [String(p.id), p]));
    let s = 1, tx = 0, ty = 0;

    const clamp = () => {
      const w = view.clientWidth, h = view.clientHeight;
      const sw = stage.offsetWidth * s, sh = stage.offsetHeight * s;
      tx = sw <= w ? (w - sw) / 2 : Math.min(0, Math.max(w - sw, tx));
      ty = sh <= h ? (h - sh) / 2 : Math.min(0, Math.max(h - sh, ty));
    };
    const apply = (anim) => {
      clamp();
      stage.style.transition = anim ? "transform .25s ease" : "none";
      stage.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
      stage.style.setProperty("--inv", 1 / s);
      if (!tip.hidden && tip.dataset.id) placeTip(tip.dataset.id);
    };
    // (cx, cy) 화면 좌표를 기준으로 확대
    const zoomAt = (ns, cx, cy, anim) => {
      ns = Math.max(1, Math.min(4, ns));
      const r = view.getBoundingClientRect();
      const px = cx - r.left, py = cy - r.top;
      tx = px - ((px - tx) * ns) / s;
      ty = py - ((py - ty) * ns) / s;
      s = ns;
      apply(anim);
    };
    const center = () => { const r = view.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

    root.querySelector(".kwmap-ctrl").addEventListener("click", (e) => {
      const b = e.target.closest("[data-z]");
      if (!b) return;
      const [cx, cy] = center();
      if (b.dataset.z === "in") zoomAt(s * 1.5, cx, cy, true);
      if (b.dataset.z === "out") zoomAt(s / 1.5, cx, cy, true);
      if (b.dataset.z === "reset") { s = 1; tx = opts.startCenter ? (view.clientWidth - stage.offsetWidth) / 2 : 0; ty = 0; apply(true); hideTip(); }
    });

    // 끌어서 이동 · 두 손가락 확대
    const pts = new Map();
    let moved = false, start = null, pinchD = 0, pinchS = 1;
    view.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".kwmap-ctrl")) return;
      view.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      moved = false;
      start = { x: e.clientX, y: e.clientY, tx, ty };
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinchD = Math.hypot(a[0] - b[0], a[1] - b[1]);
        pinchS = s;
      }
    });
    view.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        zoomAt(pinchS * (d / pinchD), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        moved = true;
        return;
      }
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
      // 확대했거나 지도가 화면보다 넓을 때(휴대폰 현장 안내) 끌어서 이동
      if (moved && (s > 1 || stage.offsetWidth > view.clientWidth + 1)) { tx = start.tx + dx; ty = start.ty + dy; apply(); }
    });
    const end = (e) => {
      pts.delete(e.pointerId);
      if (pts.size) return;
      if (moved) return;
      // 클릭으로 처리
      const pinEl = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-pin]");
      if (pinEl && root.contains(pinEl) && !opts.onPick) { showTip(pinEl.dataset.pin); return; }
      if (opts.onPick) {
        const r = img.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100;
        if (x >= 0 && x <= 100 && y >= 0 && y <= 100) opts.onPick(Math.round(x * 10) / 10, Math.round(y * 10) / 10);
        return;
      }
      hideTip();
    };
    view.addEventListener("pointerup", end);
    view.addEventListener("pointercancel", (e) => pts.delete(e.pointerId));
    // Ctrl/⌘ + 휠로 확대 (그냥 휠은 페이지 스크롤)
    view.addEventListener("wheel", (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomAt(s * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY);
    }, { passive: false });

    function placeTip(id) {
      const el = stage.querySelector(`[data-pin="${CSS.escape(id)}"]`);
      if (!el) return;
      const r = el.getBoundingClientRect(), vr = root.getBoundingClientRect();
      const below = r.top - vr.top < 100; // 위쪽이 좁으면 핀 아래에 표시
      const half = (tip.offsetWidth || 140) / 2;
      const left = Math.max(half + 6, Math.min(vr.width - half - 6, r.left + r.width / 2 - vr.left));
      tip.classList.toggle("below", below);
      tip.style.left = `${left}px`;
      tip.style.top = `${below ? r.bottom - vr.top : r.top - vr.top}px`;
    }
    function showTip(id) {
      const p = pins[id];
      if (!p) return;
      tip.innerHTML = `<b>${esc(p.label)}</b>${p.sub ? `<span>${esc(p.sub)}</span>` : ""}${p.href ? `<a href="${esc(p.href)}">자세히 보기 ›</a>` : ""}`;
      tip.dataset.id = id;
      tip.hidden = false;
      root.classList.add("picked"); // 고른 핀이 있으면 지도를 흐리게 + 핀 반짝
      placeTip(id);
      root.querySelectorAll(".kwpin.on").forEach((x) => x.classList.remove("on"));
      stage.querySelector(`.kwpin[data-pin="${CSS.escape(id)}"]`)?.classList.add("on");
      opts.onSelect && opts.onSelect(id);
    }
    function hideTip() {
      tip.hidden = true;
      tip.dataset.id = "";
      root.classList.remove("picked");
      root.querySelectorAll(".kwpin.on").forEach((x) => x.classList.remove("on"));
    }
    // 특정 핀으로 이동해서 말풍선 보이기
    function focus(id, zoom = 2, withTip = true) {
      const p = pins[id];
      if (!p || p.x == null) return;
      root.classList.add("picked");
      s = zoom;
      const w = view.clientWidth, h = view.clientHeight;
      tx = w / 2 - (stage.offsetWidth * p.x) / 100 * s;
      ty = h / 2 - (stage.offsetHeight * p.y) / 100 * s;
      apply(true);
      if (withTip) setTimeout(() => showTip(String(id)), 260);
    }

    let first = true;
    const ready = () => {
      // startCenter: 지도가 화면보다 넓으면 가운데부터 보여주기
      if (first && opts.startCenter) tx = (view.clientWidth - stage.offsetWidth * s) / 2;
      apply();
      // 작은 화면에서 현재 기구 핀이 있으면 그쪽으로 확대해서 시작
      if (first && opts.focusId && view.clientWidth < 700) { focus(String(opts.focusId), 2.2, false); root.classList.remove("picked"); }
      first = false;
    };
    if (img.complete && img.naturalWidth) ready(); else img.addEventListener("load", ready);
    window.addEventListener("resize", ready);
    return { focus, showTip, hideTip, reset: () => { s = 1; tx = opts.startCenter ? (view.clientWidth - stage.offsetWidth) / 2 : 0; ty = 0; apply(true); } };
  }

  /* 두 점 사이 거리 (근처 시설 찾기용) */
  const dist = (a, b) => Math.hypot((a.x - b.x) * 1.5, a.y - b.y);

  return { html, bind, dist };
})();
