/**
 * CyberSuite app features:
 * - Global search + Ctrl+K command palette
 * - Keyboard shortcuts
 * - Theme: light / dark / auto
 * - Sidebar collapse
 * - Recent tools (localStorage)
 * - Local analytics
 * - Tool action bar (Clear / Copy)
 * - Privacy badge on crypto tools
 * - Dashboard categories + onboarding
 * - Session midnight note
 */
(function () {
  "use strict";

  var RECENT_KEY = "cs_recent_tools";
  var THEME_MODE_KEY = "cs_theme_mode"; // light | dark | auto
  var AMBIENT_KEY = "cs_ambient_bg"; // on | off
  var SIDEBAR_KEY = "cs_sidebar_collapsed";
  var ONBOARD_KEY = "cs_onboard_dismissed";
  var ANALYTICS_KEY = "cs_local_analytics";
  var DENSITY_KEY = "cs_density"; // comfortable | compact
  var NOTES_KEY = "cs_scratch_pad";
  var FAV_ORDER_KEY = "cs_fav_order";
  var AUTOCLEAR_KEY = "cs_autoclear";
  var HISTORY_KEY = "cs_tool_history";
  var CAT_FILTER_KEY = "cs_dash_cat";
  var CHECKLIST_KEY = "cs_onboard_checklist";
  var MAX_RECENT = 12;
  var APP_VERSION = "1.1";

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }
  function $all(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  /**
   * True only on interactive catalog tools (CryptoGuard, Base64 File, …).
   * False for FAQ, profile, activity, docs, contact, errors — even if they use .tool-wrapper.
   */
  function getCurrentTool() {
    if (!window.CSTools || typeof CSTools.findByPath !== "function") return null;
    return CSTools.findByPath(location.pathname) || null;
  }
  function isInteractiveToolPage() {
    if (document.querySelector(".dash-layout")) return false;
    // Explicit non-tool shells
    if (document.querySelector(".doc-wrapper")) return false;
    if (document.querySelector(".profile-danger-zone")) return false;
    if (document.body && document.body.classList.contains("auth-body")) return false;
    var path = (location.pathname || "").replace(/\/+$/, "") || "/";
    // Account / docs / errors / static content routes
    var nonTool =
      path === "/" ||
      path === "/dashboard" ||
      path === "/faq" ||
      path === "/about" ||
      path === "/contact" ||
      path === "/privacy" ||
      path === "/privacy-map" ||
      path === "/terms" ||
      path === "/security" ||
      path === "/security-checklist" ||
      path === "/activity" ||
      path.indexOf("/auth/") === 0 ||
      path.indexOf("/admin") === 0 ||
      path.indexOf("/errors") === 0;
    if (nonTool) return false;
    return !!getCurrentTool();
  }

  function toast(msg, type) {
    if (window.CyberToast) {
      if (type === "success" && CyberToast.success) return CyberToast.success(msg);
      if (type === "error" && CyberToast.error) return CyberToast.error(msg);
      if (CyberToast.toast) return CyberToast.toast(msg, type || "info");
    }
  }

  function storageGet(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }
  function storageSet(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch (e) {}
  }
  function storageJson(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function storageJsonSet(key, obj) {
    try {
      localStorage.setItem(key, JSON.stringify(obj));
    } catch (e) {}
  }

  /* ---------- Theme: light / dark / auto ---------- */
  function resolveTheme(mode) {
    if (mode === "auto") {
      try {
        return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
      } catch (e) {
        return "dark";
      }
    }
    return mode === "light" ? "light" : "dark";
  }

  function applyThemeMode(mode, persist) {
    if (mode !== "light" && mode !== "dark" && mode !== "auto") mode = "dark";
    var resolved = resolveTheme(mode);
    document.documentElement.setAttribute("data-theme", resolved);
    document.documentElement.setAttribute("data-theme-mode", mode);
    try {
      localStorage.setItem("theme", resolved);
      if (persist !== false) localStorage.setItem(THEME_MODE_KEY, mode);
    } catch (e) {}
    document.body.classList.remove("light", "dark");
    syncThemeIcons(mode, resolved);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", resolved === "dark" ? "#0a0a0a" : "#f4f4f5");
    updateThemeMenuLabel(mode);
    paintAuthToggleContrast();
  }

  function themeIconClass(mode, resolved) {
    if (mode === "auto") return "fas fa-circle-half-stroke";
    // Show the *next* action cue: sun = switch to light (currently dark), moon = switch to dark
    return resolved === "dark" ? "fas fa-sun" : "fas fa-moon";
  }

  function syncThemeIcons(mode, resolved) {
    resolved = resolved || resolveTheme(mode);
    var cls = themeIconClass(mode, resolved);
    ["theme-toggle-icon", "header-theme-icon"].forEach(function (id) {
      var icon = document.getElementById(id);
      if (icon) {
        icon.className = cls;
        // Keep auth icon readable after className wipe (theme-aware)
        if (id === "theme-toggle-icon" && document.body.classList.contains("auth-body")) {
          var inkT = document.documentElement.getAttribute("data-theme") === "dark" ? "#ffffff" : "#09090b";
          icon.style.setProperty("color", inkT, "important");
          icon.style.setProperty("-webkit-text-fill-color", inkT, "important");
        }
      }
    });
    var btn = document.getElementById("headerThemeToggle");
    if (btn) {
      var label =
        mode === "auto" ? "Theme: Auto (system)" : mode === "light" ? "Theme: Light" : "Theme: Dark";
      btn.title = label + " — click to cycle Dark → Light → Auto";
      btn.setAttribute("aria-label", label);
      var text = btn.querySelector(".cs-header-theme-label");
      if (text) {
        text.textContent = mode === "auto" ? "Auto" : mode === "light" ? "Light" : "Dark";
      }
    }
  }

  function updateThemeMenuLabel(mode) {
    var label = document.querySelector(".theme-toggle-link .menu-text");
    if (!label) return;
    if (mode === "auto") label.textContent = "Theme: Auto";
    else if (mode === "light") label.textContent = "Theme: Light";
    else label.textContent = "Theme: Dark";
  }

  function cycleTheme(e) {
    if (e) e.preventDefault();
    var cur = storageGet(THEME_MODE_KEY, "dark");
    var next = cur === "dark" ? "light" : cur === "light" ? "auto" : "dark";
    applyThemeMode(next, true);
    toast(
      next === "auto" ? "Theme follows system" : next === "light" ? "Light theme" : "Dark theme",
      "success"
    );
  }

  /* ---------- Ambient background (dot grid) On / Off ---------- */
  function getAmbientOn() {
    return storageGet(AMBIENT_KEY, "on") !== "off";
  }

  function applyAmbient(on, persist) {
    var val = on ? "on" : "off";
    document.documentElement.setAttribute("data-ambient", val);
    if (persist !== false) storageSet(AMBIENT_KEY, val);
    syncAmbientToggleUI(on);
    paintAuthToggleContrast();
  }

  function syncAmbientToggleUI(on) {
    if (typeof on !== "boolean") on = getAmbientOn();
    var link = document.getElementById("ambientToggleLink");
    var label = document.getElementById("ambient-toggle-label");
    var icon = document.getElementById("ambient-toggle-icon");
    if (label) label.textContent = on ? "Ambient background: On" : "Ambient background: Off";
    if (link) {
      link.setAttribute("aria-pressed", on ? "true" : "false");
      link.title = on
        ? "Ambient background is on — click to turn off"
        : "Ambient background is off — click to turn on";
    }
    if (icon) {
      // filled star = on; half-stroke when off (solid FA — always visible)
      icon.className = on ? "fas fa-star" : "fas fa-star-half-stroke";
      if (document.body.classList.contains("auth-body")) {
        var inkA = document.documentElement.getAttribute("data-theme") === "dark" ? "#ffffff" : "#09090b";
        icon.style.setProperty("color", inkA, "important");
        icon.style.setProperty("-webkit-text-fill-color", inkA, "important");
      }
    }
  }

  function toggleAmbient(e) {
    if (e) e.preventDefault();
    var next = !getAmbientOn();
    applyAmbient(next, true);
    toast(next ? "Ambient background on" : "Ambient background off", "success");
  }

  /* ---------- Recent tools + local analytics ---------- */
  function pushRecent(tool) {
    if (!tool || !tool.href) return;
    var list = storageJson(RECENT_KEY, []);
    list = list.filter(function (t) {
      return t.href !== tool.href;
    });
    list.unshift({
      name: tool.name,
      href: tool.href,
      icon: tool.icon || "fa-wrench",
      cat: tool.cat || "",
      at: Date.now(),
    });
    storageJsonSet(RECENT_KEY, list.slice(0, MAX_RECENT));

    var stats = storageJson(ANALYTICS_KEY, { opens: {}, total: 0 });
    stats.opens[tool.id || tool.href] = (stats.opens[tool.id || tool.href] || 0) + 1;
    stats.total = (stats.total || 0) + 1;
    storageJsonSet(ANALYTICS_KEY, stats);
  }

  function getRecent() {
    return storageJson(RECENT_KEY, []);
  }

  /* ---------- Sidebar collapse ---------- */
  function applySidebarCollapsed(collapsed) {
    var app = document.querySelector(".app-container");
    if (!app) return;
    app.classList.toggle("sidebar-collapsed", !!collapsed);
    storageSet(SIDEBAR_KEY, collapsed ? "1" : "0");
    var btn = document.getElementById("sidebarCollapseBtn");
    if (btn) {
      btn.setAttribute("aria-pressed", collapsed ? "true" : "false");
      btn.title = collapsed ? "Expand sidebar" : "Collapse sidebar";
      var ic = btn.querySelector("i");
      if (ic) ic.className = collapsed ? "fas fa-angles-right" : "fas fa-angles-left";
    }
  }

  /* ---------- Command palette + search ---------- */
  function ensurePalette() {
    var el = document.getElementById("cs-command-palette");
    if (el) return el;
    el = document.createElement("div");
    el.id = "cs-command-palette";
    el.className = "cs-palette";
    el.hidden = true;
    el.innerHTML =
      '<div class="cs-palette-backdrop" data-close="1"></div>' +
      '<div class="cs-palette-panel" role="dialog" aria-modal="true" aria-label="Command palette">' +
      '<div class="cs-palette-search-wrap">' +
      '<i class="fas fa-search" aria-hidden="true"></i>' +
      '<input type="search" id="cs-palette-input" class="cs-palette-input" placeholder="Search tools, pages…  (↑↓ Enter Esc)" autocomplete="off" />' +
      '<kbd class="cs-palette-kbd">Esc</kbd>' +
      "</div>" +
      '<ul class="cs-palette-results" id="cs-palette-results" role="listbox"></ul>' +
      '<div class="cs-palette-hint">Enter open · Esc close · Ctrl+K toggle</div>' +
      "</div>";
    document.body.appendChild(el);
    el.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest('[data-close="1"]')) {
        e.preventDefault();
        closePalette();
      }
    });
    var input = el.querySelector("#cs-palette-input");
    input.addEventListener("input", function () {
      renderPaletteResults(input.value);
    });
    input.addEventListener("keydown", function (e) {
      paletteKeyNav(e);
    });
    return el;
  }

  var paletteIndex = 0;
  var paletteItems = [];

  function openPalette(prefill) {
    markChecklist("palette");
    var el = ensurePalette();
    el.hidden = false;
    el.removeAttribute("hidden");
    el.setAttribute("aria-hidden", "false");
    document.body.classList.add("cs-palette-open");
    var input = $("#cs-palette-input");
    if (input) {
      input.value = prefill || "";
      renderPaletteResults(input.value);
      setTimeout(function () {
        input.focus();
        input.select();
      }, 10);
    }
  }

  function closePalette() {
    var el = document.getElementById("cs-command-palette");
    if (el) {
      el.hidden = true;
      el.setAttribute("hidden", "");
      el.setAttribute("aria-hidden", "true");
    }
    document.body.classList.remove("cs-palette-open");
    paletteIndex = 0;
  }

  function buildPaletteEntries(query) {
    var tools = window.CSTools ? CSTools.search(query) : [];
    var entries = tools.map(function (t) {
      return {
        type: "tool",
        title: t.name,
        subtitle: t.cat,
        href: t.href,
        icon: t.icon,
      };
    });
    var pages = [
      { title: "Dashboard", subtitle: "Home", href: "/", icon: "fa-home" },
      { title: "Activity Log", subtitle: "History", href: "/activity", icon: "fa-history" },
      { title: "Profile", subtitle: "Account", href: "/auth/profile", icon: "fa-user" },
      { title: "Security & Trust", subtitle: "Privacy", href: "/security", icon: "fa-shield-halved" },
      { title: "About", subtitle: "Company", href: "/about", icon: "fa-building" },
      { title: "FAQ", subtitle: "Help", href: "/faq", icon: "fa-circle-question" },
      { title: "Contact", subtitle: "Support", href: "/contact", icon: "fa-envelope" },
    ];
    var q = (query || "").toLowerCase().trim();
    pages.forEach(function (p) {
      if (!q || (p.title + " " + p.subtitle).toLowerCase().indexOf(q) >= 0) {
        entries.push({
          type: "page",
          title: p.title,
          subtitle: p.subtitle,
          href: p.href,
          icon: p.icon,
        });
      }
    });
    // Commands
    var cmds = [
      { title: "Toggle theme (dark / light / auto)", subtitle: "Command", action: "theme", icon: "fa-circle-half-stroke" },
      {
        title: getAmbientOn() ? "Turn ambient background off" : "Turn ambient background on",
        subtitle: "Command",
        action: "ambient",
        icon: "fa-star",
      },
      { title: "Toggle compact density", subtitle: "Command", action: "density", icon: "fa-compress" },
      { title: "Open scratch pad", subtitle: "Command", action: "notes", icon: "fa-note-sticky" },
      { title: "Keyboard shortcuts", subtitle: "Command", action: "shortcuts", icon: "fa-keyboard" },
      { title: "Export local workspace", subtitle: "Command", action: "export", icon: "fa-download" },
      { title: "Wipe local preferences", subtitle: "Command", action: "wipe", icon: "fa-trash" },
      { title: "Collapse / expand sidebar", subtitle: "Command", action: "sidebar", icon: "fa-angles-left" },
      { title: "Clear sensitive fields on this page", subtitle: "Command", action: "clear", icon: "fa-eraser" },
      { title: "Security checklist", subtitle: "Page", action: "nav", href: "/security-checklist", icon: "fa-list-check" },
      { title: "Privacy map", subtitle: "Page", action: "nav", href: "/privacy-map", icon: "fa-table" },
      { title: "Export favorites", subtitle: "Command", action: "export-favs", icon: "fa-star" },
    ];
    cmds.forEach(function (c) {
      // Clear fields only on interactive tools (not FAQ / profile / docs)
      if (c.action === "clear" && !isInteractiveToolPage()) return;
      if (
        !q ||
        c.title.toLowerCase().indexOf(q) >= 0 ||
        "theme clear sidebar ambient background dots notes density export wipe shortcuts".indexOf(q) >= 0
      ) {
        entries.push({
          type: "cmd",
          title: c.title,
          subtitle: c.subtitle,
          action: c.action,
          icon: c.icon,
          href: c.href || null,
        });
      }
    });
    return entries;
  }

  function renderPaletteResults(query) {
    var list = $("#cs-palette-results");
    if (!list) return;
    paletteItems = buildPaletteEntries(query);
    paletteIndex = 0;
    if (!paletteItems.length) {
      list.innerHTML = '<li class="cs-palette-empty">No matches</li>';
      return;
    }
    list.innerHTML = paletteItems
      .map(function (item, i) {
        return (
          '<li class="cs-palette-item' +
          (i === 0 ? " is-active" : "") +
          '" data-idx="' +
          i +
          '" role="option">' +
          '<i class="fas ' +
          item.icon +
          '"></i>' +
          '<span class="cs-palette-item-text"><strong>' +
          escapeHtml(item.title) +
          "</strong><small>" +
          escapeHtml(item.subtitle || "") +
          "</small></span>" +
          (item.type === "cmd" ? '<kbd class="cs-palette-tag">cmd</kbd>' : "") +
          "</li>"
        );
      })
      .join("");
    $all(".cs-palette-item", list).forEach(function (li) {
      li.addEventListener("mouseenter", function () {
        paletteIndex = parseInt(li.getAttribute("data-idx"), 10) || 0;
        highlightPalette();
      });
      li.addEventListener("click", function () {
        runPaletteItem(paletteItems[parseInt(li.getAttribute("data-idx"), 10)]);
      });
    });
  }

  function highlightPalette() {
    $all(".cs-palette-item").forEach(function (li, i) {
      li.classList.toggle("is-active", i === paletteIndex);
    });
    var active = $(".cs-palette-item.is-active");
    if (active && active.scrollIntoView) active.scrollIntoView({ block: "nearest" });
  }

  function paletteKeyNav(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      paletteIndex = Math.min(paletteIndex + 1, paletteItems.length - 1);
      highlightPalette();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      paletteIndex = Math.max(paletteIndex - 1, 0);
      highlightPalette();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (paletteItems[paletteIndex]) runPaletteItem(paletteItems[paletteIndex]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      closePalette();
    }
  }

  function runPaletteItem(item) {
    if (!item) return;
    closePalette();
    if (item.type === "cmd") {
      if (item.action === "theme") cycleTheme();
      else if (item.action === "ambient") toggleAmbient();
      else if (item.action === "density") toggleDensity();
      else if (item.action === "notes") openNotesPad();
      else if (item.action === "shortcuts") openShortcutsSheet();
      else if (item.action === "export") exportWorkspace();
      else if (item.action === "export-favs") exportFavorites();
      else if (item.action === "wipe") wipeLocalWorkspace();
      else if (item.action === "nav" && item.href) window.location.href = item.href;
      else if (item.action === "sidebar") {
        var app = document.querySelector(".app-container");
        applySidebarCollapsed(!(app && app.classList.contains("sidebar-collapsed")));
      } else if (item.action === "clear") {
        if (isInteractiveToolPage()) clearSensitiveFields(true);
        else toast("Clear is only available on tool pages", "info");
      }
      return;
    }
    if (item.href) window.location.href = item.href;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ---------- Tool action bar: Clear + Copy ---------- */
  function clearSensitiveFields(showToast) {
    if (!isInteractiveToolPage()) {
      if (showToast) toast("Clear is only available on tool pages", "info");
      return 0;
    }
    var root = document.querySelector(".tool-wrapper") || document;
    var cleared = 0;
    $all(
      'input[type="password"], input[type="text"], input[type="number"], input:not([type]), textarea',
      root
    ).forEach(function (el) {
      if (el.readOnly || el.disabled) return;
      if (el.closest("#cs-command-palette")) return;
      if (el.id === "cs-palette-input" || el.id === "cs-global-search") return;
      if (el.type === "hidden" || el.type === "checkbox" || el.type === "radio" || el.type === "file")
        return;
      if (el.value) {
        el.value = "";
        cleared++;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    // hide common output areas
    $all("#output-area, #result-area, #decoded-message-area", root).forEach(function (el) {
      el.style.display = "none";
    });
    $all("#output-text, #decoded_message_text", root).forEach(function (el) {
      el.value = "";
    });
    if (showToast) {
      toast(cleared ? "Cleared " + cleared + " field(s)" : "Nothing to clear", cleared ? "success" : "info");
    }
    return cleared;
  }

  function copyPrimaryOutput() {
    var candidates = [
      "#output-text",
      "#decoded_message_text",
      "#result-text",
      "textarea[readonly]",
      ".result-text",
    ];
    var text = "";
    for (var i = 0; i < candidates.length; i++) {
      var el = document.querySelector(".tool-wrapper " + candidates[i]) || document.querySelector(candidates[i]);
      if (el && (el.value || el.textContent || "").trim()) {
        text = (el.value != null ? el.value : el.textContent).trim();
        break;
      }
    }
    if (!text) {
      toast("No output to copy", "info");
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () {
          toast("Copied to clipboard", "success");
        },
        function () {
          fallbackCopy(text);
        }
      );
    } else fallbackCopy(text);
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      toast("Copied to clipboard", "success");
    } catch (e) {
      toast("Copy failed", "error");
    }
    document.body.removeChild(ta);
  }

  function injectToolActionBar() {
    // Only interactive tools (not FAQ, profile, docs, activity, contact, …)
    if (!isInteractiveToolPage()) {
      // Remove stale bars if navigated via SPA-like full reload leftovers (safety)
      $all(".cs-tool-actions").forEach(function (el) {
        el.remove();
      });
      return;
    }
    var wrap = document.querySelector(".content-wrapper .tool-wrapper, .tool-page-center .tool-wrapper");
    if (!wrap || wrap.querySelector(".cs-tool-actions")) return;
    if (document.querySelector(".dash-layout")) return;

    var bar = document.createElement("div");
    bar.className = "cs-tool-actions";
    bar.setAttribute("data-cs-tool-bar", "1");
    bar.innerHTML =
      '<button type="button" class="cs-tool-action-btn" id="csToolHelpBtn" title="How to use this tool">' +
      '<i class="fas fa-circle-question"></i><span>Help</span></button>' +
      '<button type="button" class="cs-tool-action-btn" id="csClearFields" title="Clear sensitive fields">' +
      '<i class="fas fa-broom"></i><span>Clear</span></button>' +
      '<button type="button" class="cs-tool-action-btn" id="csCopyOutput" title="Copy primary output">' +
      '<i class="fas fa-copy"></i><span>Copy output</span></button>' +
      '<button type="button" class="cs-tool-action-btn" id="csPopOut" title="Open this tool in a new window">' +
      '<i class="fas fa-up-right-from-square"></i><span>Pop out</span></button>';
    // Prefer insert after header/hero block if present
    var header =
      wrap.querySelector(":scope > .nt-hero") ||
      wrap.querySelector(":scope > div[style*='text-align: center']") ||
      wrap.querySelector(":scope > div[style*='text-align:center']");
    if (header && header.nextSibling) wrap.insertBefore(bar, header.nextSibling);
    else if (header) wrap.appendChild(bar);
    else wrap.insertBefore(bar, wrap.firstChild);

    var helpBtn = $("#csToolHelpBtn", bar);
    if (helpBtn) {
      helpBtn.addEventListener("click", function () {
        openToolHelp();
      });
    }
    $("#csClearFields", bar).addEventListener("click", function () {
      clearSensitiveFields(true);
    });
    $("#csCopyOutput", bar).addEventListener("click", copyPrimaryOutput);
    var pop = $("#csPopOut", bar);
    if (pop) {
      pop.addEventListener("click", function () {
        var url = location.href;
        var w = Math.min(1100, screen.availWidth - 40);
        var h = Math.min(800, screen.availHeight - 80);
        window.open(
          url,
          "cs_tool_" + (location.pathname || "tool").replace(/\W+/g, "_"),
          "noopener,noreferrer,width=" + w + ",height=" + h + ",menubar=no,toolbar=no,location=yes,status=no"
        );
        toast("Opened in new window", "success");
      });
    }
  }

  /* ---------- Per-tool help drawer ---------- */
  function ensureHelpDrawer() {
    var el = document.getElementById("cs-tool-help");
    if (el) return el;
    el = document.createElement("div");
    el.id = "cs-tool-help";
    el.className = "cs-help-drawer";
    el.hidden = true;
    el.setAttribute("aria-hidden", "true");
    el.innerHTML =
      '<div class="cs-help-backdrop" data-help-close="1"></div>' +
      '<aside class="cs-help-panel" role="dialog" aria-modal="true" aria-labelledby="csHelpTitle">' +
      '<header class="cs-help-header">' +
      '<div><p class="cs-help-kicker">Tool guide</p><h2 id="csHelpTitle">Help</h2></div>' +
      '<button type="button" class="cs-help-close" data-help-close="1" aria-label="Close help"><i class="fas fa-times"></i></button>' +
      "</header>" +
      '<div class="cs-help-body" id="csHelpBody"></div>' +
      '<footer class="cs-help-footer">' +
      '<a class="cs-help-faq-link" href="/faq">Open full FAQ</a>' +
      '<button type="button" class="cs-help-done" data-help-close="1">Got it</button>' +
      "</footer>" +
      "</aside>";
    // Always outside .app-container so display:none on app cannot hide help
    document.body.appendChild(el);
    el.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest('[data-help-close="1"]')) {
        e.preventDefault();
        closeToolHelp();
      }
    });
    return el;
  }

  function openToolHelp() {
    if (!isInteractiveToolPage()) {
      toast("Tool help is only available on tool pages", "info");
      return;
    }
    var help = window.CSToolHelp ? CSToolHelp.getForPath(location.pathname) : null;
    if (!help) {
      toast("No help available for this page", "info");
      return;
    }
    var el = ensureHelpDrawer();
    var title = $("#csHelpTitle", el);
    var body = $("#csHelpBody", el);
    if (title) title.textContent = help.title || "Tool help";
    if (body) {
      body.innerHTML =
        '<p class="cs-help-summary">' +
        escapeHtml(help.summary || "") +
        "</p>" +
        (help.privacy
          ? '<div class="cs-help-privacy"><i class="fas fa-shield-halved"></i> ' +
            escapeHtml(help.privacy) +
            "</div>"
          : "") +
        "<h3>How to use</h3><ol class=\"cs-help-steps\">" +
        (help.steps || [])
          .map(function (s) {
            return "<li>" + escapeHtml(s) + "</li>";
          })
          .join("") +
        "</ol>" +
        "<h3>Tips</h3><ul class=\"cs-help-tips\">" +
        (help.tips || [])
          .map(function (s) {
            return "<li>" + escapeHtml(s) + "</li>";
          })
          .join("") +
        "</ul>";
    }
    // Keep drawer as direct child of <body>, after app-container
    if (el.parentNode !== document.body) {
      document.body.appendChild(el);
    }
    el.hidden = false;
    el.removeAttribute("hidden");
    el.setAttribute("aria-hidden", "false");
    try {
      if (!document.body.dataset.csHelpScrollY) {
        document.body.dataset.csHelpScrollY = String(
          window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0
        );
      }
    } catch (e) {}
    document.documentElement.classList.add("cs-help-open");
    document.body.classList.add("cs-help-open");
    try {
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
      document.body.style.touchAction = "none";
    } catch (e2) {}
    // Hard block page scroll; only help body may pan, and not past edges
    if (!window.__csHelpTouchLock) {
      window.__csHelpTouchStartY = 0;
      window.__csHelpTouchStart = function (ev) {
        if (!document.body.classList.contains("cs-help-open")) return;
        var touch = ev.touches && ev.touches[0];
        window.__csHelpTouchStartY = touch ? touch.clientY : 0;
      };
      window.__csHelpTouchLock = function (ev) {
        if (!document.body.classList.contains("cs-help-open")) return;
        var bodyEl = document.getElementById("csHelpBody");
        var t = ev.target;
        var inBody = bodyEl && (t === bodyEl || bodyEl.contains(t));
        if (inBody && bodyEl) {
          var scrollTop = bodyEl.scrollTop;
          var maxScroll = Math.max(0, bodyEl.scrollHeight - bodyEl.clientHeight);
          var touch = ev.touches && ev.touches[0];
          var y = touch ? touch.clientY : 0;
          var lastY =
            typeof window.__csHelpTouchStartY === "number"
              ? window.__csHelpTouchStartY
              : y;
          var dy = y - lastY;
          window.__csHelpTouchStartY = y;
          if (
            maxScroll <= 0 ||
            (scrollTop <= 0 && dy > 0) ||
            (scrollTop >= maxScroll - 1 && dy < 0)
          ) {
            if (ev.cancelable) ev.preventDefault();
          }
          return;
        }
        if (ev.cancelable) ev.preventDefault();
      };
      window.__csHelpWheelLock = function (ev) {
        if (!document.body.classList.contains("cs-help-open")) return;
        var bodyEl = document.getElementById("csHelpBody");
        if (bodyEl && bodyEl.contains(ev.target)) return;
        ev.preventDefault();
      };
      document.addEventListener("touchstart", window.__csHelpTouchStart, {
        passive: true,
        capture: true,
      });
      document.addEventListener("touchmove", window.__csHelpTouchLock, {
        passive: false,
        capture: true,
      });
      document.addEventListener("wheel", window.__csHelpWheelLock, {
        passive: false,
        capture: true,
      });
    }
    try {
      if (body) body.scrollTop = 0;
    } catch (e4) {}
  }

  function closeToolHelp() {
    var el = document.getElementById("cs-tool-help");
    if (el) {
      el.hidden = true;
      el.setAttribute("hidden", "");
      el.setAttribute("aria-hidden", "true");
    }
    document.documentElement.classList.remove("cs-help-open");
    document.body.classList.remove("cs-help-open");
    try {
      var y = parseInt(document.body.dataset.csHelpScrollY || "0", 10) || 0;
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
      document.documentElement.style.overflow = "";
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.left = "";
      document.body.style.right = "";
      document.body.style.width = "";
      delete document.body.dataset.csHelpScrollY;
      window.scrollTo(0, y);
    } catch (e3) {}
  }

  /* Auth toggles: no tray/chip overlay — icon color follows form theme */
  function paintAuthToggleContrast() {
    if (!document.body.classList.contains("auth-body")) return;
    var isDark = document.documentElement.getAttribute("data-theme") === "dark";
    var ink = isDark ? "#ffffff" : "#09090b";
    var tray = document.getElementById("authFloatActions") || document.querySelector(".auth-float-actions");
    if (tray) {
      tray.style.setProperty("background", "transparent", "important");
      tray.style.setProperty("background-color", "transparent", "important");
      tray.style.setProperty("border", "none", "important");
      tray.style.setProperty("box-shadow", "none", "important");
    }
    document.querySelectorAll(".auth-float-actions .auth-theme-btn").forEach(function (btn) {
      btn.style.setProperty("background", "transparent", "important");
      btn.style.setProperty("background-color", "transparent", "important");
      btn.style.setProperty("border", "none", "important");
      btn.style.setProperty("box-shadow", "none", "important");
      btn.style.setProperty("color", ink, "important");
      var icon = btn.querySelector("i");
      if (icon) {
        icon.style.setProperty("color", ink, "important");
        icon.style.setProperty("-webkit-text-fill-color", ink, "important");
      }
    });
  }

  function injectPrivacyBadge() {
    if (!isInteractiveToolPage()) return;
    var wrap = document.querySelector(".tool-wrapper");
    if (!wrap || wrap.querySelector(".cs-privacy-badge")) return;
    var tool = getCurrentTool();
    if (!tool) return;
    var privacy = tool.privacy || "local";
    var map = {
      local: {
        cls: "cs-privacy-local",
        icon: "fa-shield-halved",
        label: "What leaves this device",
        value: "None — processing stays in your browser.",
      },
      domain: {
        cls: "cs-privacy-domain",
        icon: "fa-server",
        label: "What leaves this device",
        value: "Our app domain only (ciphertext / metadata as designed).",
      },
      external: {
        cls: "cs-privacy-external",
        icon: "fa-globe",
        label: "What leaves this device",
        value: "External network / third-party APIs you query.",
      },
    };
    var info = map[privacy] || map.local;
    var badge = document.createElement("div");
    badge.className = "cs-privacy-badge " + info.cls;
    badge.setAttribute("role", "status");
    badge.innerHTML =
      '<span class="cs-privacy-icon" aria-hidden="true"><i class="fas ' +
      info.icon +
      '"></i></span>' +
      '<span class="cs-privacy-text">' +
      '<span class="cs-privacy-label">' +
      escapeHtml(info.label) +
      "</span>" +
      '<span class="cs-privacy-value">' +
      escapeHtml(info.value) +
      "</span>" +
      "</span>";

    // AFTER hero + action bar (never inside centered header — that broke mobile align)
    var header =
      wrap.querySelector(":scope > .nt-hero") ||
      wrap.querySelector(":scope > div[style*='text-align: center']") ||
      wrap.querySelector(":scope > div[style*='text-align:center']");
    var actions = wrap.querySelector(":scope > .cs-tool-actions");
    var anchor = null;
    if (header && actions) {
      // Use whichever comes later in the DOM
      anchor =
        header.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING
          ? actions
          : header;
    } else {
      anchor = actions || header;
    }
    if (anchor && anchor.parentNode === wrap) {
      if (anchor.nextSibling) wrap.insertBefore(badge, anchor.nextSibling);
      else wrap.appendChild(badge);
    } else {
      wrap.insertBefore(badge, wrap.firstChild);
    }

    // Session history strip for supported tools
    injectToolHistoryPanel(wrap, tool);
  }

  function pushToolHistory(toolId, value) {
    if (!toolId || value == null || value === "") return;
    var all = storageJson(HISTORY_KEY, {});
    if (!all[toolId]) all[toolId] = [];
    var entry = { v: String(value).slice(0, 200), t: Date.now() };
    all[toolId] = [entry].concat(
      all[toolId].filter(function (x) {
        return x.v !== entry.v;
      })
    ).slice(0, 5);
    try {
      sessionStorage.setItem(HISTORY_KEY, JSON.stringify(all));
    } catch (e) {
      storageJsonSet(HISTORY_KEY, all);
    }
  }

  function getToolHistory(toolId) {
    try {
      var raw = sessionStorage.getItem(HISTORY_KEY);
      if (raw) {
        var o = JSON.parse(raw);
        return (o && o[toolId]) || [];
      }
    } catch (e) {}
    var all = storageJson(HISTORY_KEY, {});
    return all[toolId] || [];
  }

  function injectToolHistoryPanel(wrap, tool) {
    if (!tool || wrap.querySelector(".cs-tool-history")) return;
    var hist = getToolHistory(tool.id);
    if (!hist.length) return;
    var panel = document.createElement("div");
    panel.className = "cs-tool-history";
    panel.innerHTML =
      '<div class="cs-tool-history-title"><i class="fas fa-clock-rotate-left"></i> Session history</div>' +
      "<ul>" +
      hist
        .map(function (h) {
          return "<li><code>" + escapeHtml(h.v) + "</code></li>";
        })
        .join("") +
      "</ul>" +
      '<button type="button" class="cs-tool-history-clear" id="csHistClear">Clear history</button>';
    wrap.appendChild(panel);
    var btn = $("#csHistClear", panel);
    if (btn) {
      btn.addEventListener("click", function () {
        try {
          var raw = sessionStorage.getItem(HISTORY_KEY);
          var o = raw ? JSON.parse(raw) : {};
          delete o[tool.id];
          sessionStorage.setItem(HISTORY_KEY, JSON.stringify(o));
        } catch (e) {}
        panel.remove();
        toast("Session history cleared", "success");
      });
    }
  }

  /* ---------- Dashboard: filters, continue, categories, recent ---------- */
  function enhanceDashboard() {
    if (!document.querySelector(".dash-layout")) return;
    renderContinueCard();
    groupDashboardByCategory();
    injectDashToolSearch();
    injectCategoryFilters();
    stampLastUsedOnCards();
    renderRecentOnDashboard();
    renderOnboarding();
    renderOnboardingChecklist();
  }

  function formatLastUsed(ts) {
    if (!ts) return "";
    var d = Date.now() - ts;
    if (d < 60000) return "just now";
    if (d < 3600000) return Math.floor(d / 60000) + "m ago";
    if (d < 86400000) return Math.floor(d / 3600000) + "h ago";
    if (d < 604800000) return Math.floor(d / 86400000) + "d ago";
    try {
      return new Date(ts).toLocaleDateString();
    } catch (e) {
      return "";
    }
  }

  function stampLastUsedOnCards() {
    var recent = getRecent();
    if (!recent.length) return;
    var byHref = {};
    recent.forEach(function (t) {
      if (t.href) byHref[t.href.replace(/\/+$/, "")] = t.at || 0;
    });
    $all(".dash-main .card-wrapper a.tool-card, .dash-main a.tool-card").forEach(function (a) {
      var href = (a.getAttribute("href") || "").replace(/\/+$/, "");
      var at = byHref[href];
      if (!at || a.querySelector(".cs-last-used")) return;
      var stamp = document.createElement("span");
      stamp.className = "cs-last-used";
      stamp.textContent = "Used " + formatLastUsed(at);
      a.appendChild(stamp);
    });
  }

  function injectDashToolSearch() {
    var main = document.querySelector(".dash-main");
    if (!main || document.getElementById("cs-dash-search")) return;
    var wrap = document.createElement("div");
    wrap.id = "cs-dash-search";
    wrap.className = "cs-dash-search";
    wrap.innerHTML =
      '<label class="cs-dash-search-field" for="csDashSearchInput">' +
      '<i class="fas fa-search" aria-hidden="true"></i>' +
      '<input type="search" id="csDashSearchInput" placeholder="Filter tools on this page…" autocomplete="off" />' +
      "</label>";
    var hero = main.querySelector(".dash-hero");
    var cont = document.getElementById("cs-continue-card");
    var anchor = cont || hero;
    if (anchor && anchor.nextSibling) main.insertBefore(wrap, anchor.nextSibling);
    else if (anchor) main.insertBefore(wrap, anchor.nextSibling);
    else main.insertBefore(wrap, main.firstChild);

    var input = $("#csDashSearchInput", wrap);
    if (!input) return;
    input.addEventListener("input", function () {
      var q = (input.value || "").toLowerCase().trim();
      // Note: .card-wrapper uses display:flex !important — must use a class,
      // not inline style.display, or hide never wins.
      $all(".dash-main .card-wrapper").forEach(function (w) {
        var a = w.querySelector("a.tool-card");
        if (!a) return;
        var text = (a.textContent || "").toLowerCase();
        var name = ((a.querySelector("h4") || {}).textContent || "").toLowerCase();
        var desc = ((a.querySelector(".card-desc") || {}).textContent || "").toLowerCase();
        var cat = (w.getAttribute("data-cat") || "").toLowerCase();
        var hay = (name + " " + desc + " " + text + " " + cat).replace(/\s+/g, " ");
        var hide = !!(q && hay.indexOf(q) === -1);
        w.classList.toggle("cs-tool-hidden", hide);
      });
      $all(".dash-cat-section", main).forEach(function (sec) {
        var anyVisible = $all(".card-wrapper", sec).some(function (w) {
          return !w.classList.contains("cs-tool-hidden");
        });
        var catFilter = storageGet(CAT_FILTER_KEY, "All");
        var title = sec.querySelector(".dash-cat-title");
        var secName = title ? title.textContent.trim() : "";
        var catAllows = catFilter === "All" || secName === catFilter;
        if (!q) {
          // Restore section visibility based on category chip only
          sec.classList.toggle("cs-tool-hidden", !catAllows);
          sec.style.display = "";
        } else {
          sec.classList.toggle("cs-tool-hidden", !(anyVisible && catAllows));
          sec.style.display = "";
        }
      });
    });
  }

  function renderContinueCard() {
    var main = document.querySelector(".dash-main");
    if (!main || document.getElementById("cs-continue-card")) return;
    var recent = getRecent();
    if (!recent.length) return;
    var t = recent[0];
    var card = document.createElement("a");
    card.id = "cs-continue-card";
    card.className = "cs-continue-card";
    card.href = t.href;
    card.innerHTML =
      '<div class="cs-continue-icon"><i class="fas ' +
      escapeHtml(t.icon || "fa-wrench") +
      '"></i></div>' +
      '<div class="cs-continue-copy">' +
      '<span class="cs-continue-kicker">Continue where you left off</span>' +
      "<strong>" +
      escapeHtml(t.name) +
      "</strong>" +
      '<span class="cs-continue-sub">Open again · client-side when possible</span>' +
      "</div>" +
      '<i class="fas fa-arrow-right cs-continue-chevron"></i>';
    var hero = main.querySelector(".dash-hero");
    if (hero && hero.nextSibling) main.insertBefore(card, hero.nextSibling);
    else main.insertBefore(card, main.firstChild);
  }

  function applyDashCategory(main, bar, cat) {
    $all(".cs-cat-chip", bar).forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-cat") === cat);
    });
    $all(".dash-cat-section", main).forEach(function (sec) {
      var title = sec.querySelector(".dash-cat-title");
      var name = title ? title.textContent.trim() : "";
      var catAllows = cat === "All" || name === cat;
      // Prefer class over style.display so it cooperates with tool search
      sec.classList.toggle("cs-tool-hidden", !catAllows);
      sec.style.display = "";
    });
    storageSet(CAT_FILTER_KEY, cat || "All");
    // Re-apply current search query so category + search stay in sync
    var searchInput = document.getElementById("csDashSearchInput");
    if (searchInput) {
      searchInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  function injectCategoryFilters() {
    var main = document.querySelector(".dash-main");
    if (!main || document.getElementById("cs-cat-filters")) return;
    if (!window.CSTools) return;
    var bar = document.createElement("div");
    bar.id = "cs-cat-filters";
    bar.className = "cs-cat-filters";
    bar.setAttribute("role", "tablist");
    var cats = ["All"].concat(CSTools.categories);
    var saved = storageGet(CAT_FILTER_KEY, "All");
    if (cats.indexOf(saved) < 0) saved = "All";
    bar.innerHTML = cats
      .map(function (c) {
        return (
          '<button type="button" class="cs-cat-chip' +
          (c === saved ? " is-active" : "") +
          '" data-cat="' +
          escapeHtml(c) +
          '">' +
          escapeHtml(c) +
          "</button>"
        );
      })
      .join("");
    var firstSection = main.querySelector(".dash-cat-section, .tools-grid");
    if (firstSection) main.insertBefore(bar, firstSection);
    else main.appendChild(bar);

    bar.addEventListener("click", function (e) {
      var btn = e.target.closest(".cs-cat-chip");
      if (!btn) return;
      applyDashCategory(main, bar, btn.getAttribute("data-cat") || "All");
    });
    if (saved !== "All") applyDashCategory(main, bar, saved);
  }

  function groupDashboardByCategory() {
    var grid = document.querySelector(".dash-main .tools-grid");
    if (!grid || grid.dataset.categorized === "1") return;
    if (!window.CSTools) return;

    var wrappers = $all(".card-wrapper", grid);
    var byCat = {};
    CSTools.categories.forEach(function (c) {
      byCat[c] = [];
    });
    byCat.Other = [];

    wrappers.forEach(function (w) {
      var a = w.querySelector("a.tool-card");
      if (!a) return;
      var href = a.getAttribute("href") || "";
      var tool = CSTools.findByPath(href);
      var cat = tool ? tool.cat : "Other";
      if (!byCat[cat]) byCat[cat] = [];
      byCat[cat].push(w);
      if (tool) w.setAttribute("data-cat", tool.cat);
    });

    var parent = grid.parentNode;
    var frag = document.createDocumentFragment();
    var order = CSTools.categories.concat(["Other"]);
    order.forEach(function (cat) {
      var items = byCat[cat];
      if (!items || !items.length) return;
      var section = document.createElement("section");
      section.className = "dash-cat-section";
      section.setAttribute("data-cat", cat);
      section.innerHTML =
        '<h3 class="utilities-title dash-cat-title">' + escapeHtml(cat) + "</h3>";
      var g = document.createElement("div");
      g.className = "tools-grid";
      items.forEach(function (w) {
        g.appendChild(w);
      });
      section.appendChild(g);
      frag.appendChild(section);
    });

    var oldTitle = parent.querySelector(":scope > .utilities-title");
    if (oldTitle) oldTitle.remove();
    parent.removeChild(grid);
    parent.appendChild(frag);
  }

  function renderRecentOnDashboard() {
    var rail = document.querySelector(".dash-rail");
    if (!rail || rail.querySelector(".dash-recent-card")) return;
    var recent = getRecent();
    var card = document.createElement("div");
    card.className = "dash-rail-card dash-recent-card";
    if (!recent.length) {
      card.innerHTML =
        '<h3 class="dash-rail-title"><i class="fas fa-clock"></i> Recently used</h3>' +
        '<p class="dash-rail-empty">Open any tool — it will show up here.</p>';
    } else {
      card.innerHTML =
        '<h3 class="dash-rail-title"><i class="fas fa-clock"></i> Recently used</h3>' +
        '<ul class="dash-fav-list">' +
        recent
          .slice(0, 6)
          .map(function (t) {
            return (
              '<li><a href="' +
              escapeHtml(t.href) +
              '"><i class="fas ' +
              escapeHtml(t.icon || "fa-wrench") +
              '"></i><span>' +
              escapeHtml(t.name) +
              "</span></a></li>"
            );
          })
          .join("") +
        "</ul>";
    }
    // Insert after quick launch if present
    var first = rail.querySelector(".dash-rail-card");
    if (first && first.nextSibling) rail.insertBefore(card, first.nextSibling);
    else rail.insertBefore(card, rail.firstChild);
  }

  function renderOnboarding() {
    if (storageGet(ONBOARD_KEY, "") === "1") return;
    if (document.getElementById("cs-onboard")) return;
    var main = document.querySelector(".dash-main");
    if (!main) return;
    var banner = document.createElement("div");
    banner.id = "cs-onboard";
    banner.className = "cs-onboard";
    banner.innerHTML =
      '<div class="cs-onboard-inner">' +
      "<div><strong>Welcome to CyberSuite</strong>" +
      "<p>1) Star a tool · 2) Try CryptoGuard · 3) Press <kbd>Ctrl</kbd>+<kbd>K</kbd> to search anytime.</p></div>" +
      '<button type="button" class="cs-onboard-dismiss" id="csOnboardDismiss">Got it</button>' +
      "</div>";
    main.insertBefore(banner, main.firstChild);
    $("#csOnboardDismiss").addEventListener("click", function () {
      storageSet(ONBOARD_KEY, "1");
      banner.remove();
      toast("You're all set", "success");
    });
  }

  function getChecklist() {
    return storageJson(CHECKLIST_KEY, {
      star: false,
      crypto: false,
      palette: false,
      density: false,
    });
  }
  function setChecklist(partial) {
    var cur = getChecklist();
    Object.keys(partial || {}).forEach(function (k) {
      cur[k] = partial[k];
    });
    storageJsonSet(CHECKLIST_KEY, cur);
    return cur;
  }
  function markChecklist(key) {
    var cur = getChecklist();
    if (cur[key]) return;
    cur[key] = true;
    storageJsonSet(CHECKLIST_KEY, cur);
    var el = document.getElementById("cs-checklist");
    if (el) renderOnboardingChecklist(true);
  }
  function renderOnboardingChecklist(force) {
    var main = document.querySelector(".dash-main");
    if (!main) return;
    var cur = getChecklist();
    var done = cur.star && cur.crypto && cur.palette && cur.density;
    var existing = document.getElementById("cs-checklist");
    if (done) {
      if (existing) existing.remove();
      return;
    }
    if (existing && !force) return;
    if (existing) existing.remove();
    var box = document.createElement("div");
    box.id = "cs-checklist";
    box.className = "cs-checklist";
    function item(ok, label, href) {
      return (
        '<li class="' +
        (ok ? "is-done" : "") +
        '">' +
        '<i class="fas ' +
        (ok ? "fa-circle-check" : "fa-circle") +
        '"></i> ' +
        (href && !ok ? '<a href="' + href + '">' + label + "</a>" : label) +
        "</li>"
      );
    }
    box.innerHTML =
      '<div class="cs-checklist-head"><strong>Getting started</strong>' +
      '<button type="button" class="cs-checklist-hide" id="csChecklistHide">Hide</button></div>' +
      "<ul>" +
      item(cur.star, "Star a tool on the dashboard", null) +
      item(cur.crypto, "Try CryptoGuard", "/cryptoguard/") +
      item(cur.palette, "Open command palette (Ctrl+K)", null) +
      item(cur.density, "Try UI density (sidebar → System)", null) +
      "</ul>";
    var cont = document.getElementById("cs-continue-card");
    if (cont && cont.nextSibling) main.insertBefore(box, cont.nextSibling);
    else main.insertBefore(box, main.firstChild);
    var hide = $("#csChecklistHide", box);
    if (hide) {
      hide.addEventListener("click", function () {
        setChecklist({ star: true, crypto: true, palette: true, density: true });
        box.remove();
      });
    }
  }

  function renderSidebarRecent() {
    var menu = document.querySelector(".sidebar-menu");
    if (!menu || menu.querySelector(".sidebar-recent-block")) return;
    var recent = getRecent();
    if (!recent.length) return;
    var block = document.createElement("div");
    block.className = "sidebar-recent-block";
    block.innerHTML =
      '<div class="menu-title">Recently used</div>' +
      '<ul class="nav-links">' +
      recent
        .slice(0, 5)
        .map(function (t) {
          return (
            '<li><a class="nav-link" href="' +
            escapeHtml(t.href) +
            '"><i class="fas ' +
            escapeHtml(t.icon || "fa-clock") +
            '"></i><span class="menu-text">' +
            escapeHtml(t.name) +
            "</span></a></li>"
          );
        })
        .join("") +
      "</ul>";
    var favTitle = null;
    $all(".menu-title", menu).forEach(function (t) {
      if (t.textContent.trim() === "Favorites") favTitle = t;
    });
    if (favTitle) menu.insertBefore(block, favTitle);
    else menu.appendChild(block);
  }

  /* ---------- Session midnight note ---------- */
  function injectSessionNote() {
    var badge = document.getElementById("session-timer");
    if (!badge || badge.querySelector(".cs-session-note")) return;
    var note = document.createElement("span");
    note.className = "cs-session-note desktop-text";
    note.title = "Sessions end at midnight IST for security";
    note.textContent = " · until midnight IST";
    badge.appendChild(note);
  }

  /* ---------- Wire global search input ---------- */
  function wireGlobalSearch() {
    var input = document.getElementById("cs-global-search");
    if (!input) return;
    input.addEventListener("focus", function () {
      openPalette(input.value);
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        openPalette(input.value);
      }
    });
  }

  /* ---------- Density (compact mode) ---------- */
  function applyDensity(mode, persist) {
    if (mode !== "compact") mode = "comfortable";
    document.documentElement.setAttribute("data-density", mode);
    if (persist !== false) storageSet(DENSITY_KEY, mode);
    var label = document.getElementById("density-toggle-label");
    if (label) {
      label.textContent =
        mode === "compact" ? "UI density: Compact" : "UI density: Comfortable";
    }
    var link = document.getElementById("densityToggleLink");
    if (link) {
      link.setAttribute("aria-pressed", mode === "compact" ? "true" : "false");
      link.title =
        mode === "compact"
          ? "Compact layout is on — click for more spacing (Comfortable)"
          : "Comfortable layout is on — click for tighter spacing (Compact)";
    }
  }
  function toggleDensity(e) {
    if (e) e.preventDefault();
    var next = storageGet(DENSITY_KEY, "comfortable") === "compact" ? "comfortable" : "compact";
    applyDensity(next, true);
    toast(
      next === "compact"
        ? "Compact UI — tighter spacing"
        : "Comfortable UI — more spacing",
      "success"
    );
  }

  /* ---------- Auto-clear sensitive fields on leave ---------- */
  function wireAutoClear() {
    var enabled = storageGet(AUTOCLEAR_KEY, "0") === "1";
    var tool = getCurrentTool();
    if (!isInteractiveToolPage() || !tool || tool.privacy !== "local") return;
    if (!document.querySelector(".tool-wrapper")) return;
    // Inject toggle on action bar
    var bar = document.querySelector(".cs-tool-actions");
    if (bar && !document.getElementById("csAutoClearToggle")) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cs-tool-action-btn" + (enabled ? " is-on" : "");
      btn.id = "csAutoClearToggle";
      btn.title = "Auto-clear fields when leaving this page";
      btn.innerHTML = '<i class="fas fa-trash-can"></i><span>Auto-clear</span>';
      bar.appendChild(btn);
      btn.addEventListener("click", function () {
        enabled = !enabled;
        storageSet(AUTOCLEAR_KEY, enabled ? "1" : "0");
        btn.classList.toggle("is-on", enabled);
        toast(enabled ? "Auto-clear on leave enabled" : "Auto-clear disabled", "success");
      });
    }
    window.addEventListener("pagehide", function () {
      if (storageGet(AUTOCLEAR_KEY, "0") === "1") clearSensitiveFields(false);
    });
  }

  /* ---------- Scratch notes pad (local only) ---------- */
  function ensureNotesPad() {
    var el = document.getElementById("cs-notes-pad");
    if (el) return el;
    el = document.createElement("div");
    el.id = "cs-notes-pad";
    el.className = "cs-notes-pad";
    el.hidden = true;
    el.innerHTML =
      '<div class="cs-notes-backdrop" data-notes-close="1"></div>' +
      '<aside class="cs-notes-panel" role="dialog" aria-label="Scratch pad">' +
      '<header class="cs-notes-header">' +
      "<div><p class=\"cs-notes-kicker\">Local only</p><h2>Scratch pad</h2></div>" +
      '<button type="button" class="cs-notes-close" data-notes-close="1" aria-label="Close"><i class="fas fa-times"></i></button>' +
      "</header>" +
      '<textarea id="csNotesBody" class="cs-notes-body" placeholder="Passphrases, hashes, temp notes… never sent to the server." spellcheck="false"></textarea>' +
      '<footer class="cs-notes-footer">' +
      '<button type="button" class="btn-secondary" id="csNotesClear">Clear pad</button>' +
      '<button type="button" class="btn-primary" data-notes-close="1">Done</button>' +
      "</footer></aside>";
    document.body.appendChild(el);
    el.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest('[data-notes-close="1"]')) {
        e.preventDefault();
        e.stopPropagation();
        closeNotesPad();
      }
    });
    var ta = $("#csNotesBody", el);
    if (ta) {
      ta.value = storageGet(NOTES_KEY, "") || "";
      ta.addEventListener("input", function () {
        storageSet(NOTES_KEY, ta.value);
      });
    }
    var clearBtn = $("#csNotesClear", el);
    if (clearBtn) {
      clearBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (ta) ta.value = "";
        storageSet(NOTES_KEY, "");
        toast("Scratch pad cleared", "success");
      });
    }
    return el;
  }
  function openNotesPad() {
    var el = ensureNotesPad();
    el.hidden = false;
    el.removeAttribute("hidden");
    el.setAttribute("aria-hidden", "false");
    document.body.classList.add("cs-overlay-open");
    var ta = $("#csNotesBody", el);
    if (ta) setTimeout(function () { ta.focus(); }, 30);
  }
  function closeNotesPad() {
    var el = document.getElementById("cs-notes-pad");
    if (el) {
      el.hidden = true;
      el.setAttribute("hidden", "");
      el.setAttribute("aria-hidden", "true");
    }
    if (!document.getElementById("cs-shortcuts") || document.getElementById("cs-shortcuts").hidden) {
      document.body.classList.remove("cs-overlay-open");
    }
  }

  /* ---------- Export / import / wipe local workspace ---------- */
  var LOCAL_KEYS = [
    RECENT_KEY,
    THEME_MODE_KEY,
    AMBIENT_KEY,
    SIDEBAR_KEY,
    ONBOARD_KEY,
    ANALYTICS_KEY,
    DENSITY_KEY,
    NOTES_KEY,
    FAV_ORDER_KEY,
    AUTOCLEAR_KEY,
    CAT_FILTER_KEY,
    CHECKLIST_KEY,
    "theme",
    "cs_ambient_bg",
  ];

  function collectFavoritesExport() {
    var list = [];
    $all(".sidebar-favs a.nav-link, .dash-fav-list a").forEach(function (a) {
      var name = (a.textContent || "").replace(/\s+/g, " ").trim();
      var href = a.getAttribute("href") || "";
      if (!href) return;
      if (
        list.some(function (x) {
          return x.href === href;
        })
      )
        return;
      list.push({ name: name, href: href });
    });
    return list;
  }

  function exportFavorites() {
    var list = collectFavoritesExport();
    if (!list.length) {
      toast("No favorites to export — star tools first", "info");
      return;
    }
    var json = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), favorites: list }, null, 2);
    var blob = new Blob([json], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "cybersuite-favorites.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // CSV too
    var csv =
      "name,href\n" +
      list
        .map(function (f) {
          return '"' + String(f.name).replace(/"/g, '""') + '","' + String(f.href).replace(/"/g, '""') + '"';
        })
        .join("\n");
    var blob2 = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var a2 = document.createElement("a");
    a2.href = URL.createObjectURL(blob2);
    a2.download = "cybersuite-favorites.csv";
    document.body.appendChild(a2);
    a2.click();
    document.body.removeChild(a2);
    toast("Favorites exported (JSON + CSV)", "success");
  }

  function exportWorkspace() {
    var data = {
      version: 1,
      appVersion: APP_VERSION,
      exportedAt: new Date().toISOString(),
      prefs: {},
      favorites: collectFavoritesExport(),
    };
    LOCAL_KEYS.forEach(function (k) {
      try {
        var v = localStorage.getItem(k);
        if (v != null) data.prefs[k] = v;
      } catch (e) {}
    });
    try {
      data.sessionHistory = sessionStorage.getItem(HISTORY_KEY);
    } catch (e) {}
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "cybersuite-workspace.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
    }, 500);
    toast("Workspace exported", "success");
  }

  function importWorkspace(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        var prefs = (data && data.prefs) || data || {};
        Object.keys(prefs).forEach(function (k) {
          if (typeof prefs[k] === "string") localStorage.setItem(k, prefs[k]);
        });
        toast("Workspace imported — reloading…", "success");
        setTimeout(function () {
          location.reload();
        }, 600);
      } catch (e) {
        toast("Invalid workspace file", "error");
      }
    };
    reader.readAsText(file);
  }

  function wipeLocalWorkspace() {
    if (!confirm("Wipe local CyberSuite preferences on this device? (Favorites on the server are kept.)")) return;
    LOCAL_KEYS.forEach(function (k) {
      try {
        localStorage.removeItem(k);
      } catch (e) {}
    });
    try {
      sessionStorage.removeItem(HISTORY_KEY);
    } catch (e) {}
    toast("Local data wiped — reloading…", "success");
    setTimeout(function () {
      location.reload();
    }, 500);
  }

  function wireWorkspaceControls() {
    var exp = document.getElementById("csExportWorkspace");
    var imp = document.getElementById("csImportWorkspace");
    var wipe = document.getElementById("csWipeWorkspace");
    var file = document.getElementById("csImportFile");
    if (exp)
      exp.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        exportWorkspace();
      });
    if (wipe)
      wipe.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        wipeLocalWorkspace();
      });
    if (imp && file) {
      imp.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        file.click();
      });
      file.addEventListener("change", function () {
        if (file.files && file.files[0]) importWorkspace(file.files[0]);
        file.value = "";
      });
    }
    var notes = document.getElementById("csOpenNotes");
    if (notes)
      notes.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        openNotesPad();
      });
    var dens = document.getElementById("densityToggleLink");
    if (dens)
      dens.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        toggleDensity(e);
        markChecklist("density");
      });
    var shortcuts = document.getElementById("csOpenShortcuts");
    if (shortcuts)
      shortcuts.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        openShortcutsSheet();
      });
    var expFav = document.getElementById("csExportFavorites");
    if (expFav)
      expFav.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        exportFavorites();
      });
  }

  /* ---------- Keyboard shortcuts sheet ---------- */
  function ensureShortcutsSheet() {
    var el = document.getElementById("cs-shortcuts");
    if (el) return el;
    el = document.createElement("div");
    el.id = "cs-shortcuts";
    el.className = "cs-shortcuts";
    el.hidden = true;
    var rows = [
      ["Ctrl / ⌘ + K", "Command palette / search"],
      ["/", "Open search (when not typing)"],
      ["?", "Keyboard shortcuts"],
      ["H", "Tool help (on tool pages)"],
      ["N", "Scratch pad"],
      ["C", "Clear sensitive fields"],
      ["D", "Go to dashboard"],
      ["[", "Collapse / expand sidebar"],
      ["Esc", "Close overlays"],
    ];
    el.innerHTML =
      '<div class="cs-shortcuts-backdrop" data-sc-close="1"></div>' +
      '<div class="cs-shortcuts-panel" role="dialog" aria-labelledby="csScTitle">' +
      '<header class="cs-shortcuts-header"><h2 id="csScTitle">Keyboard shortcuts</h2>' +
      '<button type="button" data-sc-close="1" aria-label="Close"><i class="fas fa-times"></i></button></header>' +
      '<ul class="cs-shortcuts-list">' +
      rows
        .map(function (r) {
          return "<li><kbd>" + r[0] + "</kbd><span>" + r[1] + "</span></li>";
        })
        .join("") +
      "</ul>" +
      '<p class="cs-shortcuts-foot">Shortcuts ignore keypresses while typing in fields.</p></div>';
    document.body.appendChild(el);
    el.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest('[data-sc-close="1"]')) {
        e.preventDefault();
        e.stopPropagation();
        closeShortcutsSheet();
      }
    });
    return el;
  }
  function openShortcutsSheet() {
    var el = ensureShortcutsSheet();
    el.hidden = false;
    el.removeAttribute("hidden");
    el.setAttribute("aria-hidden", "false");
    document.body.classList.add("cs-overlay-open");
  }
  function closeShortcutsSheet() {
    var el = document.getElementById("cs-shortcuts");
    if (el) {
      el.hidden = true;
      el.setAttribute("hidden", "");
      el.setAttribute("aria-hidden", "true");
    }
    var notes = document.getElementById("cs-notes-pad");
    if (!notes || notes.hidden) document.body.classList.remove("cs-overlay-open");
  }

  /* ---------- Favorites order (local pin order) ---------- */
  function applyFavoriteOrder() {
    var list = document.querySelector(".sidebar-favs");
    if (!list) return;
    var order = storageJson(FAV_ORDER_KEY, []);
    if (!order.length) return;
    var items = $all("li", list);
    var map = {};
    items.forEach(function (li) {
      var a = li.querySelector("a");
      if (!a) return;
      map[a.getAttribute("href") || ""] = li;
    });
    order.forEach(function (href) {
      if (map[href]) list.appendChild(map[href]);
    });
    enableFavDrag(list);
  }

  function enableFavDrag(list) {
    if (!list || list.dataset.dragReady === "1") return;
    list.dataset.dragReady = "1";
    $all("li", list).forEach(function (li) {
      li.draggable = true;
      li.classList.add("cs-fav-draggable");
      li.addEventListener("dragstart", function (e) {
        li.classList.add("is-dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", "fav");
      });
      li.addEventListener("dragend", function () {
        li.classList.remove("is-dragging");
        saveFavOrder(list);
      });
      li.addEventListener("dragover", function (e) {
        e.preventDefault();
        var dragging = list.querySelector(".is-dragging");
        if (!dragging || dragging === li) return;
        var rect = li.getBoundingClientRect();
        var before = e.clientY < rect.top + rect.height / 2;
        list.insertBefore(dragging, before ? li : li.nextSibling);
      });
    });
  }

  function saveFavOrder(list) {
    var order = $all("li a", list).map(function (a) {
      return a.getAttribute("href") || "";
    });
    storageJsonSet(FAV_ORDER_KEY, order);
    toast("Favorites order saved", "success");
  }

  /* ---------- Offline banner ---------- */
  function wireOfflineBanner() {
    function sync() {
      var existing = document.getElementById("cs-offline-banner");
      if (!navigator.onLine) {
        if (existing) return;
        var b = document.createElement("div");
        b.id = "cs-offline-banner";
        b.className = "cs-offline-banner";
        b.innerHTML =
          '<i class="fas fa-wifi"></i> You’re offline. Local tools still work; network lookups need a connection.';
        document.body.appendChild(b);
      } else if (existing) {
        existing.remove();
      }
    }
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    sync();
  }

  /* ---------- Keyboard shortcuts ---------- */
  function wireShortcuts() {
    document.addEventListener("keydown", function (e) {
      var tag = (e.target && e.target.tagName) || "";
      var typing =
        tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target.isContentEditable;

      // Ctrl/Cmd + K — palette
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        var pal = document.getElementById("cs-command-palette");
        if (pal && !pal.hidden) closePalette();
        else openPalette();
        return;
      }

      if (e.key === "Escape") {
        closePalette();
        closeToolHelp();
        closeNotesPad();
        closeShortcutsSheet();
        var sidebar = document.getElementById("sidebar");
        var overlay = document.getElementById("mobileOverlay");
        if (sidebar) sidebar.classList.remove("open");
        if (overlay) overlay.classList.remove("active");
        return;
      }

      if (typing) return;

      // ? — shortcuts sheet
      if ((e.key === "?" || (e.shiftKey && e.key === "/")) && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        openShortcutsSheet();
        return;
      }

      // H — tool help (catalog tools only)
      if ((e.key === "h" || e.key === "H") && !e.ctrlKey && !e.metaKey) {
        if (!isInteractiveToolPage()) return;
        e.preventDefault();
        openToolHelp();
        return;
      }

      // N — notes
      if ((e.key === "n" || e.key === "N") && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        openNotesPad();
        return;
      }

      // C — clear fields (catalog tools only — not FAQ / profile / forms)
      if ((e.key === "c" || e.key === "C") && !e.ctrlKey && !e.metaKey) {
        if (!isInteractiveToolPage()) return;
        e.preventDefault();
        clearSensitiveFields(true);
        return;
      }

      // / — open search
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        openPalette();
        return;
      }
      // D — dashboard
      if ((e.key === "d" || e.key === "D") && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        window.location.href = "/";
        return;
      }
      // [ — toggle sidebar collapse (desktop)
      if (e.key === "[" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        var app = document.querySelector(".app-container");
        if (app) applySidebarCollapsed(!app.classList.contains("sidebar-collapsed"));
      }
    });
  }

  /* ---------- Init ---------- */
  function init() {
    // Theme mode (override simple toggle)
    var mode = storageGet(THEME_MODE_KEY, null);
    if (!mode) {
      // migrate from theme only
      var t = storageGet("theme", "dark");
      mode = t === "light" ? "light" : "dark";
    }
    applyThemeMode(mode, false);
    applyDensity(storageGet(DENSITY_KEY, "comfortable"), false);

    try {
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
        if (storageGet(THEME_MODE_KEY, "dark") === "auto") applyThemeMode("auto", false);
      });
    } catch (e) {}

    // Replace theme toggle with cycle (sidebar + header)
    var themeLink = document.querySelector(".theme-toggle-link");
    if (themeLink) {
      themeLink.addEventListener(
        "click",
        function (e) {
          e.preventDefault();
          e.stopImmediatePropagation();
          cycleTheme(e);
        },
        true
      );
    }
    var headerThemeBtn = document.getElementById("headerThemeToggle");
    if (headerThemeBtn) {
      headerThemeBtn.addEventListener("click", function (e) {
        e.preventDefault();
        cycleTheme(e);
      });
    }

    // Ambient background preference (sidebar + auth floating control)
    applyAmbient(getAmbientOn(), false);
    document.querySelectorAll("#ambientToggleLink, .ambient-toggle-link").forEach(function (ambientLink) {
      ambientLink.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();
        toggleAmbient(e);
      });
    });

    // Sidebar collapse
    applySidebarCollapsed(storageGet(SIDEBAR_KEY, "0") === "1");
    var collapseBtn = document.getElementById("sidebarCollapseBtn");
    if (collapseBtn) {
      collapseBtn.addEventListener("click", function (e) {
        e.preventDefault();
        var app = document.querySelector(".app-container");
        applySidebarCollapsed(!(app && app.classList.contains("sidebar-collapsed")));
      });
    }

    // Track current tool visit
    var currentTool = getCurrentTool();
    if (currentTool) {
      pushRecent(currentTool);
      if (currentTool.id === "cryptoguard") markChecklist("crypto");
    }

    wireGlobalSearch();
    wireShortcuts();
    wireWorkspaceControls();
    wireOfflineBanner();
    injectToolActionBar();
    wireAutoClear();
    injectPrivacyBadge();
    injectSessionNote();
    enhanceDashboard();
    renderSidebarRecent();
    applyFavoriteOrder();
    injectFooterVersion();
    paintAuthToggleContrast();

    // Star / favorite clicks complete checklist
    document.addEventListener(
      "click",
      function (e) {
        var btn = e.target.closest && e.target.closest(".fav-btn");
        if (btn) markChecklist("star");
      },
      true
    );

    // Palette trigger button
    var openBtn = document.getElementById("csOpenPalette");
    if (openBtn) {
      openBtn.addEventListener("click", function (e) {
        e.preventDefault();
        openPalette();
      });
    }

    // Intercept tool card clicks for recent (dashboard)
    document.addEventListener(
      "click",
      function (e) {
        var a = e.target.closest && e.target.closest("a.tool-card");
        if (!a || !window.CSTools) return;
        var tool = CSTools.findByPath(a.getAttribute("href") || "");
        if (tool) pushRecent(tool);
      },
      true
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // Expose for palette / debug / tools
  function injectFooterVersion() {
    if (document.getElementById("cs-app-version")) return;
    var slot = document.getElementById("cs-app-version-slot");
    var span = document.createElement("span");
    span.id = "cs-app-version";
    span.className = "cs-app-version";
    span.textContent = " · v" + APP_VERSION;
    if (slot) slot.appendChild(span);
    else {
      var year = document.getElementById("footer-year");
      if (year && year.parentNode) year.parentNode.appendChild(span);
    }
  }

  window.CSApp = {
    openPalette: openPalette,
    closePalette: closePalette,
    openToolHelp: openToolHelp,
    closeToolHelp: closeToolHelp,
    clearSensitiveFields: clearSensitiveFields,
    copyPrimaryOutput: copyPrimaryOutput,
    applyThemeMode: applyThemeMode,
    toggleAmbient: toggleAmbient,
    applyAmbient: applyAmbient,
    getAmbientOn: getAmbientOn,
    getRecent: getRecent,
    pushToolHistory: pushToolHistory,
    openNotesPad: openNotesPad,
    openShortcutsSheet: openShortcutsSheet,
    exportWorkspace: exportWorkspace,
    exportFavorites: exportFavorites,
    wipeLocalWorkspace: wipeLocalWorkspace,
    toggleDensity: toggleDensity,
    markChecklist: markChecklist,
    version: APP_VERSION,
  };
})();
