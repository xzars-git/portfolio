// Meta Pixel. Does nothing until META_PIXEL_ID is filled in (pixel IDs are public, so it lives here).
// Events: PageView on load, ViewContent when an app window opens, Contact on email/LinkedIn/GitHub,
// Lead on any CV or portfolio-PDF download.
(() => {
  const META_PIXEL_ID = "1166154176122551";
  if (!META_PIXEL_ID) return;

  // Official Meta base code, unminified.
  const q = [];
  const fbq = (...a) => (fbq.callMethod ? fbq.callMethod(...a) : q.push(a));
  Object.assign(fbq, { push: fbq, loaded: true, version: "2.0", queue: q });
  window.fbq = window._fbq = fbq;
  const s = document.createElement("script");
  s.async = true; s.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.append(s);
  window.fbq("init", META_PIXEL_ID);
  window.fbq("track", "PageView");

  const track = (ev, name) => window.fbq("track", ev, { content_name: name });
  document.addEventListener("click", e => {
    const icon = e.target.closest("#icons .icon");
    if (icon) return track("ViewContent", (typeof APPS !== "undefined" && APPS[+icon.dataset.i]?.name) || "app");
    const el = e.target.closest("a, #mailBtn");
    if (!el) return;
    const href = el.getAttribute("href") || "";
    if (el.id === "mailBtn" || el.id === "gmailLink") return track("Contact", "email");
    if (href.includes("linkedin.com")) return track("Contact", "linkedin");
    if (href.includes("github.com")) return track("Contact", "github");
    if (href.startsWith("cv/") || href.startsWith("pdf/")) return track("Lead", href.split("/").pop());
  }, true);
})();
