(() => {
  const T = window.I18N, LANGS = ["en", "id", "ja"];
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const store = { get() { try { return localStorage.getItem("lang"); } catch { return null; } },
                  set(v) { try { localStorage.setItem("lang", v); } catch {} } };
  const params = new URLSearchParams(location.search);

  let lang = LANGS.includes(params.get("lang")) ? params.get("lang") : store.get();
  if (!LANGS.includes(lang)) lang = (navigator.language || "en").slice(0, 2);
  if (!LANGS.includes(lang)) lang = "en";
  const t = k => T[lang][k] ?? "";

  const pdfName = l => `pdf/arsenius-purbandono-portfolio-${l}.pdf`;
  const stamp = s => `<span class="stamp ${s}">${esc(t("status." + s))}</span>`;
  const MAIL = ["xzars009", "gmail.com"].join("@");
  const commit = c => `<div class="commit"><div class="c-head">${c.logo ? `<span class="c-logo"><img src="${c.logo}" alt=""></span>` : c.ini ? `<span class="c-logo c-ini">${esc(c.ini)}</span>` : ""}<span class="hash">${esc(c.hash)}</span> <b>${esc(c[lang].t)}</b>${c.tag === "now" ? ' <span class="c-tag">HEAD</span>' : ""}</div>
    <div class="c-meta">${esc(c[lang].when)} <span class="c-kind">(${esc(t("tag." + c.tag))})</span></div><p>${esc(c[lang].d)}</p></div>`;
  const icon = (a, cls = "sq") => `<span class="${cls}" style="background:${a.color};color:${a.ink}"><img src="${a.logo}" alt="" loading="lazy"></span>`;

  // share: native sheet on phones, copy to clipboard on desktop
  $("#shareBtn").addEventListener("click", async () => {
    const url = location.origin + location.pathname + "?lang=" + lang;
    try {
      if (navigator.share && matchMedia("(hover: none)").matches) return await navigator.share({ title: document.title, url });
      await navigator.clipboard.writeText(url);
      const s = $("#shareBtn span"); s.textContent = t("share.ok"); $("#shareBtn").classList.add("ok");
      setTimeout(() => { s.textContent = t("share"); $("#shareBtn").classList.remove("ok"); }, 1800);
    } catch (e) { if (e.name !== "AbortError") prompt(t("share"), url); }
  });

  function render() {
    document.documentElement.lang = lang;
    document.title = t("meta.title");
    document.querySelectorAll("[data-i18n]").forEach(el => { const v = t(el.dataset.i18n); if (typeof v === "string") el.textContent = v; });
    document.querySelectorAll("[data-lang]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === lang));
    ["pdfTop", "pdfHero", "pdfFoot"].forEach(id => { $("#" + id).href = pdfName(lang); });

    $("#storyLog").innerHTML = [...STORY].reverse().map(commit).join("");
    document.querySelectorAll(".mail-addr").forEach(el => { el.textContent = MAIL; });
    tick();

    $("#icons").innerHTML = APPS.map((a, i) => `
      <button class="icon" data-i="${i}" aria-label="${esc(a.name)}">${icon(a)}
        <span>${esc(a.name)}</span>${a.status === "proto" ? `<span class="badge">${esc(t("status.proto"))}</span>` : ""}
      </button>`).join("");

    $("#printApps").innerHTML = APPS.map(a => `
      <div class="papp"><h4>${esc(a.name)}</h4><div class="st">${esc(t("status." + a.status))} · ${a.stack.map(esc).join(" · ")}</div>
      <div>${esc(a[lang].what)}</div><ul>${a[lang].role.map(r => `<li>${esc(r)}</li>`).join("")}</ul></div>`).join("");

    $("#models").innerHTML = MODELS.map(m => `
      <div class="model">${stamp(m.status)}<h4>${esc(m.name)}</h4><div class="arch">${esc(m.arch)}</div>
      <div class="metric">${esc(m.metric)}</div><p>${esc(m[lang])}</p></div>`).join("");

    $("#sandbox").innerHTML = SANDBOX.map(s => `
      <div class="sand"><h4>${esc(s.name)}</h4><div class="metric">${esc(s.metric)}</div>
      <div class="st">${esc(s.stack)}</div><p>${esc(s[lang])}</p></div>`).join("");

    if (!deck.hidden) buildSlides();
  }

  function setLang(l) {
    lang = l; store.set(l); render();
    const u = new URL(location); u.searchParams.set("lang", l); history.replaceState(null, "", u);
  }
  document.querySelectorAll("[data-lang]").forEach(b => b.addEventListener("click", () => setLang(b.dataset.lang)));

  // ---------- visitor counter (abacus: free, no account). counts once per browser, never from localhost or PDF builds ----------
  (() => {
    const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
    if (params.has("pdf")) return;
    let seen = true; try { seen = !!localStorage.getItem("seen"); } catch {}
    const op = local || seen ? "get" : "hit";
    fetch(`https://abacus.jasoncameron.dev/${op}/arsenius-portfolio/visits`).then(r => r.ok ? r.json() : null).then(d => {
      if (!d || !(d.value > 0)) return;
      if (op === "hit") try { localStorage.setItem("seen", "1"); } catch {}
      $("#viewsN").textContent = d.value.toLocaleString("en-US");
      $("#views").hidden = false;
      $("#sbViewsN").textContent = $("#viewsN").textContent;
      $("#sbViews").hidden = false;
    }).catch(() => {});
  })();

  // ---------- theme ----------
  const mq = matchMedia("(prefers-color-scheme: dark)"), root = document.documentElement;
  const isDark = () => root.dataset.theme ? root.dataset.theme === "dark" : mq.matches;
  // SVG, not ☀/☾: in the mono font the sun glyph looks like an asterisk. Same icons as the ads report.
  const svg = s => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${s}</svg>`;
  const SUN = svg('<circle cx="12" cy="12" r="4.5"/><path d="M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>');
  const MOON = svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>');
  const paintTheme = () => { const d = isDark(); $("#themeBtn").innerHTML = d ? SUN : MOON; $("#themeBtn").setAttribute("aria-label", d ? "Light mode" : "Dark mode"); };
  $("#themeBtn").addEventListener("click", () => {
    const next = isDark() ? "light" : "dark";
    if ((next === "dark") === mq.matches) { delete root.dataset.theme; try { localStorage.removeItem("theme"); } catch {} }
    else { root.dataset.theme = next; try { localStorage.setItem("theme", next); } catch {} }
    paintTheme();
  });
  mq.addEventListener("change", paintTheme);
  paintTheme();

  // ---------- app window ----------
  const win = $("#appwin");
  let lastIcon = null;
  $("#icons").addEventListener("click", e => {
    const b = e.target.closest(".icon"); if (!b) return;
    const a = APPS[+b.dataset.i]; lastIcon = b;
    $("#awBar").style.background = a.color; $("#awBar").style.color = a.ink;
    $("#awStatus").textContent = `${a.name.toUpperCase()} · ${t("status." + a.status)}`;
    $("#awIcon").outerHTML = icon(a, "aw-icon").replace('class="aw-icon"', 'class="aw-icon" id="awIcon"');
    $("#awPh").textContent = a.ph ? "* " + t("apps.ph") : "";
    $("#awTitle").textContent = a.name;
    $("#awWhat").textContent = a[lang].what;
    $("#awRole").innerHTML = a[lang].role.map(r => `<li>${esc(r)}</li>`).join("");
    const shots = a.shots || [];
    $("#awShotsH").hidden = !shots.length;
    $("#awShots").innerHTML = shots.map((src, i) => `<a href="${src}" data-i="${i}"><img src="${src}" alt="${esc(a.name)} screenshot" loading="lazy"></a>`).join("");
    $("#awShots").querySelectorAll("img").forEach(i => i.onload = () => i.parentNode.style.setProperty("--r", i.naturalWidth / i.naturalHeight));
    $("#awStack").innerHTML = a.stack.map(s => `<span class="chip">${esc(s)}</span>`).join("");
    win.hidden = false; $("#awClose").focus();
  });
  // in-page screenshot viewer
  const lb = $("#lightbox");
  let lbList = [], lbAt = 0;
  const lbShow = i => { lbAt = (i + lbList.length) % lbList.length; $("#lbImg").src = lbList[lbAt]; $("#lbCount").textContent = `${lbAt + 1} / ${lbList.length}`;
    $("#lbPrev").hidden = $("#lbNext").hidden = lbList.length < 2; };
  $("#awShots").addEventListener("click", e => {
    const l = e.target.closest("a"); if (!l) return;
    e.preventDefault();
    lbList = [...$("#awShots").querySelectorAll("a")].map(x => x.getAttribute("href"));
    lbShow(+l.dataset.i); lb.showModal();
  });
  $("#lbPrev").addEventListener("click", () => lbShow(lbAt - 1));
  $("#lbNext").addEventListener("click", () => lbShow(lbAt + 1));
  $("#lbClose").addEventListener("click", () => lb.close());
  lb.addEventListener("click", e => { if (e.target === lb) lb.close(); });
  lb.addEventListener("keydown", e => { if (e.key === "ArrowLeft") lbShow(lbAt - 1); if (e.key === "ArrowRight") lbShow(lbAt + 1); });
  lb.addEventListener("cancel", e => e.stopPropagation());
  const closeWin = () => { win.hidden = true; lastIcon && lastIcon.focus(); };
  $("#awClose").addEventListener("click", closeWin);
  win.addEventListener("click", e => { if (e.target === win) closeWin(); });

  // ---------- clock ----------
  function tick() {
    const hm = tz => new Date().toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
    $("#clock").innerHTML = lang === "ja"
      ? `<span>${esc(t("clock.city"))} ${hm("Asia/Jakarta")}</span><span>${esc(t("clock.jp"))} ${hm("Asia/Tokyo")}</span>`
      : `<span>${esc(t("clock.city"))} ${hm("Asia/Jakarta")} WIB</span>`;
  }
  setInterval(tick, 15000);

  // ---------- contact: copy email (desktop mailto handlers are often broken), Gmail web as a fallback ----------
  $("#gmailLink").href = "https://mail.google.com/mail/?view=cm&fs=1&to=" + MAIL;
  $("#mailBtn").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(MAIL); $("#mailHint").textContent = t("contact.copied"); } catch { location.href = "mailto:" + MAIL; }
  });

  // ---------- face "scan": type out an unsure verdict, cycle through variants ----------
  const out = $("#ocrOut"), ok = $(".sheet-ok");
  let v = 0, k = 0;
  setInterval(() => {
    const res = t("phone.res"), s = res[v % res.length];
    k++;
    out.textContent = s.slice(0, Math.min(k, s.length)) + (k < s.length ? "_" : "");
    ok.classList.toggle("on", k >= s.length);
    if (k > s.length + 9) { k = 0; v++; }
  }, 150);

  // detection boxes flash once when scrolled into view (touch screens have no hover)
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add("flash"); setTimeout(() => e.target.classList.remove("flash"), 1600); io.unobserve(e.target);
  }), { threshold: .6 });
  if (matchMedia("(hover: none)").matches) document.querySelectorAll(".det").forEach(el => io.observe(el));

  // bottom-nav active section
  const links = [...document.querySelectorAll(".bottomnav a")];
  const so = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  ["home", "about", "apps", "lab", "contact"].forEach(id => so.observe(document.getElementById(id)));

  // ---------- slideshow ----------
  const deck = $("#deck"), stage = $("#stage");
  let cur = 0, slides = [];

  const S = {
    title: () => `<div class="sl sl-title">
      <div><p class="kicker mono">${esc(t("hero.kicker"))}</p>
        <div class="name"><span class="plate plate-xl">ARSENIUS</span><span class="plate plate-xl plate-y">PURBANDONO</span></div>
        <p class="lead">${esc(t("hero.lead"))}</p><p class="where mono">${esc(t("hero.where"))}</p><p class="where mono">${esc(t("hero.facts"))}</p><div class="hero-badges"><span class="hbadge hb-y">${esc(t("hero.b1"))}</span><span class="hbadge">${esc(t("hero.b2"))}</span></div></div>
      <div class="sl-photo"><img src="assets/img/me.jpg" alt=""><i><b>${esc(t("phone.box"))}</b></i></div></div>`,
    mobile: () => `<div class="sl sl-k sl-mob"><h2 class="h2 h2-y">${esc(t("mob.title"))}</h2><p class="sub">${esc(t("mob.sub"))}</p><div class="mob">
      ${[1, 2, 3, 4, 5, 6].map(i => `<div class="mob-card"><i class="mono">${esc(t(`mob.${i}k`))}</i><h3>${esc(t(`mob.${i}t`))}</h3><p>${esc(t(`mob.${i}d`))}</p></div>`).join("")}</div></div>`,
    stats: () => `<div class="sl"><h2 class="h2">${esc(t("stats.title"))}</h2><div class="stats">
      ${[[t("stats.1n"), 1], ["56→76%", 2], ["−30MB", 3], ["4×", 4], ["1.1M", 5], ["494", 6]].map(([n, i]) =>
        `<div class="stat ${i === 2 ? "stat-y" : i === 5 ? "stat-k" : ""}"><b>${n}</b><span>${esc(t("stats." + i))}</span></div>`).join("")}</div></div>`,
    pipe: () => `<div class="sl sl-k"><h2 class="h2 h2-y">${esc(t("pipe.title"))}</h2><p class="sub">${esc(t("pipe.sub"))}</p><ol class="pipe">
      ${[1, 2, 3, 4, 5, 6].map(i => `<li class="${i === 5 ? "hot" : ""}"><i>0${i}</i><b>${esc(t(`pipe.${i}t`))}</b><span>${esc(t(`pipe.${i}d`))}</span></li>`).join("")}</ol></div>`,
    app: a => `<div class="sl sl-app"><div class="sl-app-l">${icon(a, "sl-icon")}${a.ph ? `<small class="mono">* ${esc(t("apps.ph"))}</small>` : ""}</div>
      <div><p class="mono sl-tag">${esc(t("apps.title"))} · ${stamp(a.status)}</p><h2 class="h2">${esc(a.name)}</h2>
        <p class="sl-what">${esc(a[lang].what)}</p><h4 class="mono">${esc(t("apps.role"))}</h4>
        <ul>${a[lang].role.map(r => `<li>${esc(r)}</li>`).join("")}</ul>
        <div class="chips">${a.stack.map(s => `<span class="chip">${esc(s)}</span>`).join("")}</div></div></div>`,
    shots: a => `<div class="sl sl-shots"><p class="mono sl-tag">${esc(t("apps.shots"))}</p><h2 class="h2">${esc(a.name)}</h2>
      <div class="sl-shots-row">${a.shots.map(s => `<img src="${s}" alt="${esc(a.name)} screenshot">`).join("")}</div></div>`,
    story: () => `<div class="sl sl-y"><h2 class="h2">${esc(t("lab.story.t"))}</h2><div class="sl-story">
      <div class="vs"><div class="vs-a"><small>Google ML Kit</small><b>56%</b><div class="bar"><i style="width:56%"></i></div></div>
        <div class="vs-b"><small>CNN+CTC</small><b>76%</b><div class="bar"><i style="width:76%"></i></div></div></div>
      <div>${["p1", "p2", "p3"].map(p => `<p>${esc(t("lab.story." + p))}</p>`).join("")}</div></div></div>`,
    models: () => `<div class="sl"><h2 class="h2">${esc(t("lab.title"))}</h2><div class="sl-grid4">${MODELS.map(m =>
      `<div class="model">${stamp(m.status)}<h4>${esc(m.name)}</h4><div class="arch">${esc(m.arch)}</div><div class="metric">${esc(m.metric)}</div><p>${esc(m[lang])}</p></div>`).join("")}</div></div>`,
    sandbox: () => `<div class="sl sl-k"><h2 class="h2 h2-y">${esc(t("lab.sandbox"))}</h2><p class="sub">${esc(t("lab.sandbox.sub"))}</p><div class="sandbox">${SANDBOX.map(s =>
      `<div class="sand"><h4>${esc(s.name)}</h4><div class="metric">${esc(s.metric)}</div><div class="st">${esc(s.stack)}</div><p>${esc(s[lang])}</p></div>`).join("")}</div></div>`,
    log: part => `<div class="sl sl-tl"><h2 class="h2">${esc(t("about.title"))}</h2><p class="sub mono">${esc(t("about.sub"))}</p>
      <div class="log mono">${part.map(commit).join("")}</div></div>`,
    end: () => `<div class="sl sl-k sl-end"><h2 class="h2 h2-y">${esc(t("sl.thanks"))}</h2><p class="sub">${esc(t("sl.thanks2"))}</p>
      <span class="plate plate-xl mail">arsenius-portfolio.vercel.app</span>
      <p class="mono sl-links"><a href="https://www.linkedin.com/in/arsenius-purbandono-a05a65212/" target="_blank" rel="noopener">linkedin.com/in/arsenius-purbandono-a05a65212</a> · <a href="https://github.com/xzars-git" target="_blank" rel="noopener">github.com/xzars-git</a></p></div>`
  };

  function buildSlides() {
    slides = [S.title(), ...APPS.flatMap(a => a.shots?.length ? [S.app(a), S.shots(a)] : [S.app(a)]), S.log([...STORY].reverse()), S.mobile(), S.stats(), S.pipe(), S.story(), S.models(), S.sandbox(), S.end()];
    stage.innerHTML = slides.map((h, i) => `<section class="slide" data-n="${i}" aria-hidden="true">${h}</section>`).join("");
    $("#deckHint").textContent = t("sl.hint");
    go(Math.min(cur, slides.length - 1));
  }
  function go(n) {
    cur = Math.max(0, Math.min(slides.length - 1, n));
    stage.querySelectorAll(".slide").forEach((s, i) => { s.classList.toggle("on", i === cur); s.setAttribute("aria-hidden", i !== cur); });
    // too much text for 1600×900? shrink the whole slide instead of cutting it off
    const sl = stage.querySelector(".slide.on > .sl");
    sl.style.cssText = "height:auto";
    const z = sl.classList.contains("sl-shots") ? 1 : Math.min(900 / sl.scrollHeight, 1600 / sl.scrollWidth);
    sl.style.cssText = "";
    if (z < 1) sl.style.cssText = `zoom:${z};width:${1600 / z}px;height:${900 / z}px`;
    $("#deckCount").textContent = `${cur + 1} / ${slides.length}`;
    $("#deckProg").style.width = ((cur + 1) / slides.length * 100) + "%";
    const u = new URL(location); u.searchParams.set("slides", cur + 1); history.replaceState(null, "", u);
  }
  function fit() { const s = Math.min(innerWidth / 1600, (innerHeight - 56) / 900); stage.style.transform = `translate(-50%,-50%) scale(${s})`; }
  function openDeck(n = 0) { cur = n; deck.hidden = false; buildSlides(); fit(); $("#deckNext").focus(); }
  function closeDeck() {
    deck.hidden = true; if (document.fullscreenElement) document.exitFullscreen();
    const u = new URL(location); u.searchParams.delete("slides"); history.replaceState(null, "", u);
  }
  const fullscreen = () => document.fullscreenElement ? document.exitFullscreen() : deck.requestFullscreen?.();

  document.querySelectorAll("[data-slides]").forEach(b => b.addEventListener("click", e => { e.preventDefault(); openDeck(0); }));
  $("#deckPrev").addEventListener("click", () => go(cur - 1));
  $("#deckNext").addEventListener("click", () => go(cur + 1));
  $("#deckClose").addEventListener("click", closeDeck);
  $("#deckFull").addEventListener("click", fullscreen);
  stage.addEventListener("click", e => { if (!e.target.closest("a,button")) go(cur + 1); });
  addEventListener("resize", () => { if (!deck.hidden) fit(); });
  let tx = null;
  deck.addEventListener("touchstart", e => { tx = e.touches[0].clientX; }, { passive: true });
  deck.addEventListener("touchend", e => { if (tx === null) return; const d = e.changedTouches[0].clientX - tx; if (Math.abs(d) > 40) go(cur + (d < 0 ? 1 : -1)); tx = null; });

  addEventListener("keydown", e => {
    if (!deck.hidden) {
      if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); go(cur + 1); }
      else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); go(cur - 1); }
      else if (e.key === "Home") go(0);
      else if (e.key === "End") go(slides.length - 1);
      else if (e.key === "f" || e.key === "F") fullscreen();
      else if (e.key === "Escape" && !document.fullscreenElement) closeDeck();
    } else if (e.key === "Escape" && !win.hidden && !lb.open) closeWin();
  });

  render();
  const sp = parseInt(params.get("slides"), 10);
  if (sp > 0) openDeck(sp - 1);
})();
