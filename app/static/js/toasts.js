/**
 * CyberSuite toasts + alert polish
 * - Fixed top-right toast stack
 * - Auto-dismiss, close button
 * - window.CyberToast.toast / success / error / info / warning
 * - window.CyberAlert.show / hide for tool placeholders
 * - Soft-replace window.alert
 *
 * NOTE: MutationObserver must NOT rewrite attributes it also watches,
 * or hide/show (CryptoGuard encrypt path) can freeze the tab in a loop.
 */
(function () {
  "use strict";

  var DEFAULT_MS = 4500;
  var enhancing = false; // re-entrancy guard

  function ensureStack() {
    var stack = document.getElementById("cs-toast-stack");
    if (stack) return stack;
    stack = document.createElement("div");
    stack.id = "cs-toast-stack";
    stack.setAttribute("aria-live", "polite");
    stack.setAttribute("aria-relevant", "additions");
    document.body.appendChild(stack);
    return stack;
  }

  function normalizeCategory(cat) {
    cat = (cat || "info").toString().toLowerCase().trim();
    if (cat === "danger" || cat === "failed" || cat === "fail") return "error";
    if (cat === "ok") return "success";
    if (cat === "message") return "info";
    if (["success", "error", "warning", "info"].indexOf(cat) >= 0) return cat;
    return "info";
  }

  function isMobileToastViewport() {
    try {
      return window.matchMedia && window.matchMedia("(max-width: 768px)").matches;
    } catch (e) {
      return window.innerWidth <= 768;
    }
  }

  function dismiss(el) {
    if (!el || el.classList.contains("is-leaving")) return;
    el.classList.add("is-leaving");
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 240);
  }

  function showToast(message, category, opts) {
    opts = opts || {};
    var text = (message == null ? "" : String(message)).trim();
    if (!text) return null;

    var stack = ensureStack();
    var cat = normalizeCategory(category);
    var el = document.createElement("div");
    el.className = "alert cs-toast " + cat;
    el.setAttribute("role", "status");
    if (isMobileToastViewport()) {
      el.classList.add("cs-toast-mobile");
    }

    var msg = document.createElement("span");
    msg.className = "alert-message";
    msg.textContent = text;

    var close = document.createElement("button");
    close.type = "button";
    close.className = "alert-close";
    close.setAttribute("aria-label", "Dismiss");
    close.innerHTML = "&times;";
    close.addEventListener("click", function (e) {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      dismiss(el);
    });
    // Better mobile tap response
    close.addEventListener(
      "touchend",
      function (e) {
        e.preventDefault();
        dismiss(el);
      },
      { passive: false }
    );

    el.appendChild(msg);
    el.appendChild(close);
    stack.appendChild(el);

    // Cap stacked toasts on small screens so the dock doesn't eat the page
    if (isMobileToastViewport()) {
      var items = stack.querySelectorAll(".cs-toast:not(.is-leaving)");
      while (items.length > 3) {
        dismiss(items[0]);
        items = stack.querySelectorAll(".cs-toast:not(.is-leaving)");
      }
    }

    var ms = opts.duration != null ? opts.duration : DEFAULT_MS;
    // Slightly longer on mobile so users can read/tap dismiss
    if (ms > 0 && isMobileToastViewport() && opts.duration == null) {
      ms = Math.max(ms, 5200);
    }
    if (ms > 0) {
      setTimeout(function () {
        dismiss(el);
      }, ms);
    }
    return el;
  }

  function isAlertHidden(el) {
    if (!el) return true;
    if (el.hasAttribute("hidden") || el.getAttribute("aria-hidden") === "true") return true;
    if (el.classList.contains("is-hidden")) return true;
    var st = (el.getAttribute("style") || "").replace(/\s/g, "").toLowerCase();
    if (st.indexOf("display:none") >= 0) return true;
    try {
      if (window.getComputedStyle(el).display === "none") return true;
    } catch (e) {}
    return false;
  }

  function alertHasMessage(el) {
    if (!el) return false;
    var msgEl = el.querySelector(".alert-message");
    if (msgEl) {
      return (msgEl.textContent || "").replace(/\s+/g, " ").trim().length > 0;
    }
    // Clone without close button noise
    var clone = el.cloneNode(true);
    var closes = clone.querySelectorAll(".alert-close");
    for (var i = 0; i < closes.length; i++) closes[i].remove();
    var text = (clone.textContent || "").replace(/\s+/g, " ").trim();
    return text.length > 0;
  }

  /** Show a tool alert that was display:none */
  function showInlineAlert(el, message, category) {
    if (!el) return;
    enhancing = true;
    try {
      var cat = category ? normalizeCategory(category) : null;
      if (cat) {
        // Keep structural classes if present
        el.classList.add("alert", cat);
        el.classList.remove("is-hidden", "success", "warning", "info", "danger", "message");
        if (cat !== "error") el.classList.remove("error");
        el.classList.add(cat);
      } else if (!el.classList.contains("alert")) {
        el.classList.add("alert");
      }
      el.hidden = false;
      el.removeAttribute("aria-hidden");
      el.classList.remove("is-hidden");
      el.style.display = "flex";
      el.style.margin = "";
      el.style.padding = "";

      var msgEl = el.querySelector(".alert-message");
      if (!msgEl) {
        msgEl = document.createElement("span");
        msgEl.className = "alert-message";
        el.insertBefore(msgEl, el.firstChild);
      }
      msgEl.textContent = message == null ? "" : String(message);
      el.dataset.csAlertReady = "0";
      enhanceAlert(el, false);
    } finally {
      enhancing = false;
    }
  }

  function hideInlineAlert(el) {
    if (!el) return;
    enhancing = true;
    try {
      el.style.display = "none";
      el.hidden = true;
      el.setAttribute("aria-hidden", "true");
      el.classList.add("is-hidden");
      var msgEl = el.querySelector(".alert-message");
      if (msgEl) msgEl.textContent = "";
      // Keep structure (close button / message span) so we don't thrash DOM
    } finally {
      enhancing = false;
    }
  }

  /** Enhance existing .alert nodes (inline + flash) with close + optional auto-hide */
  function enhanceAlert(el, asToast) {
    if (!el || el.dataset.csEnhancing === "1") return;
    // Never polish empty / pre-hidden tool placeholders (CryptoGuard etc.)
    if (!asToast && isAlertHidden(el) && !alertHasMessage(el)) {
      return;
    }
    // Empty visible alert with only chrome — hide it (once)
    if (!asToast && !alertHasMessage(el) && !el.closest("#cs-toast-stack")) {
      hideInlineAlert(el);
      return;
    }
    if (el.dataset.csAlertReady === "1") return;

    el.dataset.csEnhancing = "1";
    enhancing = true;
    try {
      el.dataset.csAlertReady = "1";

      // Normalize Flask categories that might land as bare class "danger"
      if (el.classList.contains("danger") && !el.classList.contains("error")) {
        el.classList.add("error");
      }

      // Wrap text nodes into .alert-message for flex alignment
      if (!el.querySelector(".alert-message")) {
        var msgWrap = document.createElement("span");
        msgWrap.className = "alert-message";
        while (el.firstChild) {
          if (el.firstChild.classList && el.firstChild.classList.contains("alert-close")) break;
          msgWrap.appendChild(el.firstChild);
        }
        el.insertBefore(msgWrap, el.firstChild);
      }

      if (!el.querySelector(".alert-close")) {
        var close = document.createElement("button");
        close.type = "button";
        close.className = "alert-close";
        close.setAttribute("aria-label", "Dismiss");
        close.innerHTML = "&times;";
        close.addEventListener("click", function () {
          if (asToast) dismiss(el);
          else hideInlineAlert(el);
        });
        el.appendChild(close);
      }

      // Visible alerts with content should use flex (not stuck on none)
      if (alertHasMessage(el) && (el.style.display === "none" || isAlertHidden(el))) {
        el.style.display = "flex";
        el.hidden = false;
        el.removeAttribute("aria-hidden");
        el.classList.remove("is-hidden");
      }
    } finally {
      el.dataset.csEnhancing = "0";
      enhancing = false;
    }
  }

  // Expose helpers for tool scripts
  window.CyberAlert = {
    show: showInlineAlert,
    hide: hideInlineAlert,
  };

  function promoteFlashesToToasts() {
    var marked = document.querySelectorAll(".alert[data-flash-toast], [data-flash-toast] .alert");
    if (marked.length) {
      marked.forEach(function (el) {
        var cat = "info";
        ["success", "error", "danger", "warning", "info", "message"].forEach(function (c) {
          if (el.classList.contains(c)) cat = c;
        });
        var text = (el.textContent || "").replace(/\s+/g, " ").trim();
        text = text.replace(/×\s*$/, "").trim();
        if (text) showToast(text, cat);
        var parent = el.parentNode;
        if (parent) parent.removeChild(el);
        if (
          parent &&
          parent.classList &&
          parent.classList.contains("flash-toast-source") &&
          !parent.children.length
        ) {
          parent.remove();
        }
      });
    }

    // Auth / tool pages: enhance inline alerts that already have content
    document
      .querySelectorAll(".auth-box .alert, form .alert, .tool-wrapper .alert, .card-section .alert")
      .forEach(function (el) {
        if (isAlertHidden(el) && !alertHasMessage(el)) return;
        enhanceAlert(el, false);
      });
  }

  function init() {
    ensureStack();
    promoteFlashesToToasts();

    document.querySelectorAll(".alert").forEach(function (el) {
      if (el.closest("#cs-toast-stack")) return;
      if (isAlertHidden(el) && !alertHasMessage(el)) return;
      enhanceAlert(el, false);
    });

    // Safe observer: only react to NEW alert nodes, never rewrite attributes
    // we also watch (that caused encrypt-time freezes via feedback loops).
    try {
      var obs = new MutationObserver(function (mutations) {
        if (enhancing) return;
        for (var i = 0; i < mutations.length; i++) {
          var m = mutations[i];
          if (m.type !== "childList" || !m.addedNodes || !m.addedNodes.length) continue;
          for (var j = 0; j < m.addedNodes.length; j++) {
            var node = m.addedNodes[j];
            if (!node || node.nodeType !== 1) continue;
            if (node.classList && node.classList.contains("alert")) {
              if (isAlertHidden(node) && !alertHasMessage(node)) continue;
              enhanceAlert(node, false);
            } else if (node.querySelectorAll) {
              var nested = node.querySelectorAll(".alert");
              for (var k = 0; k < nested.length; k++) {
                var el = nested[k];
                if (isAlertHidden(el) && !alertHasMessage(el)) continue;
                enhanceAlert(el, false);
              }
            }
          }
        }
      });
      obs.observe(document.body, {
        childList: true,
        subtree: true,
      });
    } catch (e) {}
  }

  window.CyberToast = {
    toast: showToast,
    success: function (m, o) {
      return showToast(m, "success", o);
    },
    error: function (m, o) {
      return showToast(m, "error", o);
    },
    info: function (m, o) {
      return showToast(m, "info", o);
    },
    warning: function (m, o) {
      return showToast(m, "warning", o);
    },
    dismiss: dismiss,
  };

  // Soft-replace browser alert for tool scripts
  var nativeAlert = window.alert.bind(window);
  window.alert = function (msg) {
    if (window.CyberToast) {
      showToast(msg, "info", { duration: 5000 });
      return;
    }
    nativeAlert(msg);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
