/* Markdown Reader - content script
 * Detects a raw Markdown document and renders it as formatted HTML.
 */
(function () {
  "use strict";

  // Avoid double-processing (e.g. if script injected twice).
  if (window.__mdReaderActive) return;

  // --- Guard: only act on documents that are actually raw markdown text. ---
  // When a browser opens a .md file directly it serves it as plain text and
  // wraps the whole thing in a single <pre>. We refuse to touch real HTML
  // pages that merely happen to have a .md URL.
  function getRawMarkdown() {
    const ct = (document.contentType || "").toLowerCase();
    const okType =
      ct === "text/plain" ||
      ct === "text/markdown" ||
      ct === "application/markdown" ||
      ct === "text/x-markdown";

    const pre = document.body ? document.body.querySelector("pre") : null;
    const bodyIsJustPre =
      pre &&
      document.body.children.length === 1 &&
      document.body.firstElementChild === pre;

    if (okType && bodyIsJustPre) return pre.innerText;
    if (okType && !pre) return document.body ? document.body.innerText : null;
    // Some servers send markdown as text/html but the body is still one <pre>.
    if (bodyIsJustPre) return pre.innerText;
    return null;
  }

  const rawText = getRawMarkdown();
  if (rawText === null || rawText.trim() === "") return;

  window.__mdReaderActive = true;

  // --- Configure marked (highlighting is applied after render, below) ---
  if (typeof marked === "undefined") return;

  marked.setOptions({
    gfm: true,
    breaks: false,
  });

  let dirtyHtml;
  try {
    dirtyHtml = marked.parse(rawText);
  } catch (e) {
    dirtyHtml = "<pre>" + escapeHtml(rawText) + "</pre>";
  }

  // --- Sanitize into a DOM fragment (avoids assigning to innerHTML) ---
  function sanitizedFragment() {
    if (typeof DOMPurify !== "undefined") {
      return DOMPurify.sanitize(dirtyHtml, {
        USE_PROFILES: { html: true },
        RETURN_DOM_FRAGMENT: true,
      });
    }
    // DOMPurify is bundled so this is a defensive fallback only.
    const frag = document.createDocumentFragment();
    const pre = document.createElement("pre");
    pre.textContent = rawText;
    frag.appendChild(pre);
    return frag;
  }

  // --- Derive a title from the first H1 or the filename ---
  const fileName = decodeURIComponent(
    (location.pathname.split("/").pop() || "Markdown").replace(/\?.*$/, "")
  );

  // --- Rebuild the document ---
  document.documentElement.setAttribute("data-md-reader", "");

  // Ensure the page scales correctly on mobile (raw .md files have no viewport).
  try {
    let vp = document.querySelector('meta[name="viewport"]');
    if (!vp) {
      vp = document.createElement("meta");
      vp.setAttribute("name", "viewport");
      (document.head || document.documentElement).appendChild(vp);
    }
    vp.setAttribute("content", "width=device-width, initial-scale=1");
  } catch (e) {
    /* ignore */
  }

  const isNarrow = window.matchMedia("(max-width: 800px)").matches;

  const savedTheme = safeGet("mdreader-theme") || "auto";
  document.documentElement.setAttribute("data-md-theme", savedTheme);

  // Wide layout is the default; only an explicit "0" turns it off.
  const savedWide = safeGet("mdreader-wide") !== "0";
  document.documentElement.setAttribute("data-md-wide", savedWide ? "1" : "");

  // Resolve "auto" to a concrete light/dark value for syntax highlighting.
  const darkMedia = window.matchMedia("(prefers-color-scheme: dark)");
  function applyResolvedTheme() {
    const t = document.documentElement.getAttribute("data-md-theme") || "auto";
    const resolved = t === "auto" ? (darkMedia.matches ? "dark" : "light") : t;
    document.documentElement.setAttribute("data-md-resolved", resolved);
  }
  applyResolvedTheme();
  if (darkMedia.addEventListener) {
    darkMedia.addEventListener("change", applyResolvedTheme);
  }

  document.body.replaceChildren();

  const toolbar = document.createElement("div");
  toolbar.className = "mdr-toolbar";

  const filenameSpan = document.createElement("span");
  filenameSpan.className = "mdr-filename";
  filenameSpan.title = location.href;
  filenameSpan.textContent = fileName;

  const actions = document.createElement("div");
  actions.className = "mdr-actions";

  function makeBtn(id, label) {
    const b = document.createElement("button");
    b.className = "mdr-btn";
    b.id = id;
    b.title = label;
    b.setAttribute("aria-label", label);
    return b;
  }
  actions.appendChild(makeBtn("mdr-toc-toggle", "Toggle table of contents"));
  actions.appendChild(makeBtn("mdr-width-toggle", "Toggle wide / narrow layout"));
  actions.appendChild(makeBtn("mdr-theme-toggle", "Toggle light/dark theme"));

  toolbar.appendChild(filenameSpan);
  toolbar.appendChild(actions);

  const layout = document.createElement("div");
  layout.className = "mdr-layout";

  const sidebar = document.createElement("nav");
  sidebar.className = "mdr-sidebar";
  sidebar.setAttribute("aria-label", "Table of contents");

  const article = document.createElement("article");
  article.className = "markdown-body mdr-content";
  article.appendChild(sanitizedFragment());

  // Backdrop shown behind the TOC drawer on mobile.
  const backdrop = document.createElement("div");
  backdrop.className = "mdr-backdrop";

  layout.appendChild(sidebar);
  layout.appendChild(article);
  document.body.appendChild(toolbar);
  document.body.appendChild(layout);
  document.body.appendChild(backdrop);

  // --- Syntax highlighting on rendered code blocks ---
  if (window.hljs) {
    article.querySelectorAll("pre code").forEach((block) => {
      try {
        hljs.highlightElement(block);
      } catch (e) {
        /* leave block unhighlighted */
      }
    });
  }

  // --- Build table of contents from headings ---
  buildToc(article, sidebar);

  // Initial TOC state:
  //  - nothing to show -> closed
  //  - mobile -> drawer always starts closed (opened on demand)
  //  - desktop -> respect the remembered "hidden" preference, else open
  const hasToc = !!sidebar.querySelector("a");
  const savedToc = safeGet("mdreader-toc");
  let tocInit;
  if (!hasToc || isNarrow) tocInit = "closed";
  else tocInit = savedToc === "closed" ? "closed" : "open";
  setToc(tocInit, false);

  // --- Wire up buttons ---
  document.getElementById("mdr-theme-toggle").addEventListener("click", () => {
    const order = ["auto", "light", "dark"];
    const cur = document.documentElement.getAttribute("data-md-theme") || "auto";
    const next = order[(order.indexOf(cur) + 1) % order.length];
    document.documentElement.setAttribute("data-md-theme", next);
    safeSet("mdreader-theme", next);
    applyResolvedTheme();
    syncIcons();
  });

  document.getElementById("mdr-toc-toggle").addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-md-toc");
    // Remember this choice (the drawer auto-close on mobile does not).
    setToc(cur === "open" ? "closed" : "open", true);
  });

  // Tapping the backdrop (mobile) closes the drawer.
  backdrop.addEventListener("click", () => setToc("closed"));

  document.getElementById("mdr-width-toggle").addEventListener("click", () => {
    const wide = document.documentElement.getAttribute("data-md-wide") === "1";
    document.documentElement.setAttribute("data-md-wide", wide ? "" : "1");
    safeSet("mdreader-wide", wide ? "0" : "1");
    syncIcons();
  });

  // Set document title.
  const firstH1 = article.querySelector("h1");
  document.title = (firstH1 ? firstH1.textContent.trim() : fileName) || fileName;

  // --- Helpers ---
  function buildToc(root, nav) {
    const headings = root.querySelectorAll("h1, h2, h3, h4");
    const used = {};
    const list = document.createElement("ul");
    list.className = "mdr-toc";
    let count = 0;

    headings.forEach((h) => {
      if (!h.id) {
        let slug =
          h.textContent
            .trim()
            .toLowerCase()
            .replace(/[^\w\s-]/g, "")
            .replace(/\s+/g, "-") || "section";
        if (used[slug]) slug = slug + "-" + ++used[slug];
        else used[slug] = 1;
        h.id = slug;
      }
      const li = document.createElement("li");
      li.className = "mdr-toc-" + h.tagName.toLowerCase();
      const a = document.createElement("a");
      a.href = "#" + h.id;
      a.textContent = h.textContent;
      a.addEventListener("click", (e) => {
        e.preventDefault();
        h.scrollIntoView({ behavior: "smooth", block: "start" });
        history.replaceState(null, "", "#" + h.id);
        if (window.matchMedia("(max-width: 800px)").matches) setToc("closed");
      });
      li.appendChild(a);
      list.appendChild(li);
      count++;
    });

    if (count > 1) {
      const heading = document.createElement("div");
      heading.className = "mdr-toc-title";
      heading.textContent = "Contents";
      nav.appendChild(heading);
      nav.appendChild(list);
    }
  }

  function setToc(state, persist) {
    document.documentElement.setAttribute("data-md-toc", state);
    if (persist) safeSet("mdreader-toc", state);
    syncIcons();
  }

  // Reflect current state in the toolbar button icons.
  function syncIcons() {
    const root = document.documentElement;
    const themeBtn = document.getElementById("mdr-theme-toggle");
    if (themeBtn) {
      const t = root.getAttribute("data-md-theme") || "auto";
      themeBtn.textContent = t === "light" ? "☀️" : t === "dark" ? "🌙" : "🌓";
    }
    const widthBtn = document.getElementById("mdr-width-toggle");
    if (widthBtn) {
      // Outward arrows = wide; inward arrows = narrow column.
      widthBtn.textContent =
        root.getAttribute("data-md-wide") === "1" ? "⇤⇥" : "⇥⇤";
    }
    const tocBtn = document.getElementById("mdr-toc-toggle");
    if (tocBtn) {
      tocBtn.textContent =
        root.getAttribute("data-md-toc") === "open" ? "✕" : "☰";
    }
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeGet(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  }
  function safeSet(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {
      /* ignore */
    }
  }
})();
