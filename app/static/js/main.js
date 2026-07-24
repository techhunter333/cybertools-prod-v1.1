document.addEventListener('DOMContentLoaded', () => {


    document.body.addEventListener('touchstart', function() {}, {passive: true});

     // This catches the browser's default "Please fill out this field" event.
    document.addEventListener('invalid', (function () {
        return function (e) {
            // 1. Stop the ugly browser tooltip
            e.preventDefault();

            // 2. Highlight the input box in Red
            e.target.classList.add('input-error-state');

            // 3. Remove the red highlight as soon as the user starts typing
            e.target.addEventListener('input', function removeErrorState() {
                e.target.classList.remove('input-error-state');
                e.target.removeEventListener('input', removeErrorState);
            });

            // 4. Prefer global toast; fall back to inline alert
            const form = e.target.closest('form');
            const fieldName = e.target.placeholder || e.target.name || "a required field";
            const msg = `Please complete: ${fieldName}`;
            if (window.CyberToast && window.CyberToast.error) {
                if (!form || !form.dataset.csValidationToast) {
                    if (form) form.dataset.csValidationToast = "1";
                    window.CyberToast.error(msg, { duration: 4000 });
                    setTimeout(function () {
                        if (form) delete form.dataset.csValidationToast;
                    }, 500);
                }
            } else if (form && !form.querySelector('.js-validation-error')) {
                    const alertDiv = document.createElement('div');
                    alertDiv.className = 'alert error js-validation-error';
                    alertDiv.textContent = msg;
                    form.prepend(alertDiv);
                    setTimeout(() => {
                        if (alertDiv.parentNode) alertDiv.remove();
                    }, 4000);
            }
        };
    })(), true); // 'true' is crucial here to capture the event globally





    // [FIX] Mobile menu logic (from base.html)
    const sidebar = document.getElementById('sidebar');
    const mobileToggle = document.getElementById('mobileNavToggle');
    const sidebarClose = document.getElementById('sidebarClose');
    const overlay = document.getElementById('mobileOverlay');

    function openMenu() {
        if (sidebar) sidebar.classList.add('open');
        if (overlay) overlay.classList.add('active');
        document.body.classList.add('sidebar-open');
        document.documentElement.classList.add('sidebar-open');
    }
    function closeMenu() {
        if (sidebar) sidebar.classList.remove('open');
        if (overlay) overlay.classList.remove('active');
        document.body.classList.remove('sidebar-open');
        document.documentElement.classList.remove('sidebar-open');
    }

    if (mobileToggle) mobileToggle.addEventListener('click', openMenu);
    if (sidebarClose) sidebarClose.addEventListener('click', closeMenu);
    if (overlay) overlay.addEventListener('click', closeMenu);
    // Close drawer after navigating (mobile)
    if (sidebar) {
        sidebar.addEventListener('click', function (e) {
            var a = e.target.closest && e.target.closest('a.nav-link');
            if (!a) return;
            if (a.getAttribute('href') === '#' || a.classList.contains('theme-toggle-link') ||
                a.classList.contains('ambient-toggle-link') ||
                a.id === 'csOpenNotes' || a.id === 'csOpenShortcuts' ||
                a.id === 'csExportWorkspace' || a.id === 'csImportWorkspace' ||
                a.id === 'csExportFavorites' || a.id === 'csWipeWorkspace' ||
                a.id === 'densityToggleLink' || a.id === 'ambientToggleLink' ||
                a.id === 'ambientToggleLink') {
                // Keep drawer open for toggles; close after opening overlays on mobile
                if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches &&
                    (a.id === 'csOpenNotes' || a.id === 'csOpenShortcuts')) {
                    setTimeout(closeMenu, 50);
                }
                return;
            }
            if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches) {
                closeMenu();
            }
        });
    }
    window.addEventListener('resize', function () {
        if (window.matchMedia && window.matchMedia('(min-width: 901px)').matches) {
            closeMenu();
        }
    });

    // Theme — SubGuard-style dark/light (html[data-theme] only)
    const html = document.documentElement;
    const themeToggleLink = document.querySelector('.theme-toggle-link');
    const themeIcon = document.getElementById('theme-toggle-icon')
        || (themeToggleLink ? themeToggleLink.querySelector('i') : null);

    function syncThemeIcon(theme) {
        if (!themeIcon) return;
        themeIcon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }

    function applyTheme(theme) {
        if (theme !== 'light' && theme !== 'dark') theme = 'dark';
        html.setAttribute('data-theme', theme);
        try { localStorage.setItem('theme', theme); } catch (err) {}
        document.body.classList.remove('light', 'dark');
        syncThemeIcon(theme);
    }

    function toggleTheme(e) {
        if (e) e.preventDefault();
        const next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        applyTheme(next);
    }

    if (themeToggleLink) {
        themeToggleLink.addEventListener('click', toggleTheme);
    }

    // Prefer existing data-theme from head script; fall back to storage / dark
    var savedTheme = html.getAttribute('data-theme')
        || (function () { try { return localStorage.getItem('theme'); } catch (e) { return null; } })()
        || 'dark';
    applyTheme(savedTheme);



        // Live Clock (Safe Version)
        function updateClock() {
            const now = new Date();
            const clock = document.getElementById('live-clock');
            const yearSpan = document.getElementById('footer-year'); // Or 'year' depending on your HTML ID

            if (clock) clock.textContent = now.toLocaleTimeString();
            if (yearSpan) yearSpan.textContent = now.getFullYear();
        }

        // Only start the interval if the clock exists on the page
        if (document.getElementById('live-clock')) {
            setInterval(updateClock, 1000);
            updateClock();
        }





        // --- IST MIDNIGHT SESSION TIMER (LIVE UPDATE) ---
            function updateSessionTimer() {
                const now = new Date();

                // 1. Convert local browser time to UTC milliseconds
                const utcNow = now.getTime() + (now.getTimezoneOffset() * 60000);

                // 2. Convert UTC to IST (+5 hours 30 mins)
                const istOffset = (5 * 60 + 30) * 60000;
                const istNow = new Date(utcNow + istOffset);

                // 3. Find the NEXT Midnight in IST
                const nextMidnightIST = new Date(istNow);
                nextMidnightIST.setHours(24, 0, 0, 0);

                // 4. Calculate difference in milliseconds
                const diffMs = nextMidnightIST - istNow;

                // 5. Force logout if time is up
                if (diffMs <= 0) {
                    window.location.href = "/auth/logout";
                    return;
                }

                // 6. Format remaining time (Hours, Minutes, Seconds)
                const hours = Math.floor(diffMs / (1000 * 60 * 60));
                const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
                const seconds = Math.floor((diffMs % (1000 * 60)) / 1000); // [NEW] Calculate seconds

                // Pad minutes and seconds with leading zero if needed
                const mStr = minutes.toString().padStart(2, '0');
                const sStr = seconds.toString().padStart(2, '0');

                const timeSpan = document.getElementById('time-left');
                const badge = document.getElementById('session-timer');

                if (timeSpan && badge) {
                    // [NEW] Display format: Expires in: 7h 25m 14s
                    timeSpan.textContent = `${hours}h ${mStr}m ${sStr}s`;

                    // Turn Red if less than 1 hour remains
                    if (hours === 0) {
                        badge.classList.add('timer-warning');
                    } else {
                        badge.classList.remove('timer-warning');
                    }
                }
            }

            // [THE FIX] Check every 1 SECOND (1000ms) instead of 60 seconds
            if (document.getElementById('session-timer')) {
                updateSessionTimer(); // Run immediately once
                setInterval(updateSessionTimer, 1000); // Update live every second
            }

    // --- Tool pages: side rails (helpful context — not duplicate nav) ---
    (function enhanceToolPageLayout() {
        var wrapper = document.querySelector('.content-wrapper > .tool-wrapper');
        if (!wrapper) return;
        if (document.querySelector('.dash-layout')) return;
        if (wrapper.closest('.tool-page-layout')) return;
        // Skip doc / account shells that reuse tool-wrapper
        if (wrapper.classList.contains('doc-wrapper')) return;
        if (wrapper.querySelector('.profile-danger-zone, .delete-form, .admin-page')) return;

        var path = (window.location.pathname || '').replace(/\/+$/, '') || '/';
        var catalogTool = window.CSTools && CSTools.findByPath ? CSTools.findByPath(path) : null;
        var help = window.CSToolHelp && CSToolHelp.getForPath ? CSToolHelp.getForPath(path) : null;

        function esc(s) {
            return String(s || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        // Privacy copy from catalog
        var privacy = (catalogTool && catalogTool.privacy) || 'local';
        var privacyMap = {
            local: {
                icon: 'fa-shield-halved',
                title: 'Stays on device',
                body: 'This tool processes data in your browser. Secrets are not uploaded for the crypto step.',
                badge: 'Local-first',
            },
            domain: {
                icon: 'fa-server',
                title: 'App domain only',
                body: 'Encrypted or operational data may be stored on CyberSuite (ciphertext/metadata by design).',
                badge: 'App domain',
            },
            external: {
                icon: 'fa-globe',
                title: 'External network',
                body: 'This tool may send indicators or queries to third-party services. Only use authorized targets.',
                badge: 'External',
            },
        };
        var pInfo = privacyMap[privacy] || privacyMap.local;

        // How-to steps: prefer full tool help, else short fallbacks
        var steps = (help && help.steps && help.steps.length) ? help.steps.slice(0, 4) : null;
        if (!steps) {
            var fallbackTips = {
                cryptoguard: ['Enter text + strong passphrase', 'Encrypt or decrypt', 'Copy output, then clear fields'],
                'file-share': ['Pick a file', 'Optional password', 'Copy link only after “File Ready”'],
                'base64-file': ['Encode: choose file → Encode', 'Decode: paste Base64', 'Use a real filename like photo.jpg'],
                default: [
                    'Fill the fields top to bottom',
                    'Tap the primary action button',
                    'Copy or download the result',
                    'Use Clear when finished with secrets',
                ],
            };
            var seg = path.split('/').filter(Boolean)[0] || 'default';
            steps = fallbackTips[seg] || fallbackTips.default;
        }

        var tipsExtra = (help && help.tips && help.tips.length) ? help.tips.slice(0, 2) : [
            'Use HTTPS or localhost for Web Crypto.',
            'Clear fields when finished on shared devices.',
        ];

        var toolTitle = (help && help.title) || (catalogTool && catalogTool.name) ||
            (document.querySelector('.page-title') && document.querySelector('.page-title').textContent.trim()) ||
            'This tool';
        var summary = (help && help.summary) ||
            (pInfo.body);

        var layout = document.createElement('div');
        layout.className = 'tool-page-layout';

        // LEFT — helpful context (replaces Related tools + Navigate)
        var left = document.createElement('aside');
        left.className = 'tool-page-rail tool-page-rail-left';
        left.setAttribute('aria-label', 'Tool guide');
        left.innerHTML =
            '<div class="tool-rail-card tool-rail-card-privacy">' +
            '<h3 class="tool-rail-title"><i class="fas ' + pInfo.icon + '"></i> Privacy</h3>' +
            '<p class="tool-rail-body"><strong>' + esc(pInfo.title) + '</strong> — ' + esc(pInfo.body) + '</p>' +
            '<div class="tool-rail-badge-row">' +
            '<span class="tool-rail-badge"><i class="fas ' + pInfo.icon + '"></i> ' + esc(pInfo.badge) + '</span>' +
            (catalogTool && catalogTool.cat
                ? '<span class="tool-rail-badge"><i class="fas fa-tag"></i> ' + esc(catalogTool.cat) + '</span>'
                : '') +
            '</div></div>' +
            '<div class="tool-rail-card tool-rail-card-howto">' +
            '<h3 class="tool-rail-title"><i class="fas fa-list-ol"></i> How to use</h3>' +
            '<ol class="tool-rail-steps">' +
            steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') +
            '</ol>' +
            '<button type="button" class="tool-rail-help-btn" id="csRailOpenHelp">' +
            '<i class="fas fa-circle-question"></i> ' +
            '<span class="tool-rail-desktop-only">Full guide (H)</span>' +
            '<span class="tool-rail-mobile-only">Full guide</span></button>' +
            '</div>' +
            // Desktop: keyboard shortcuts | Mobile: touch-friendly tips + actions
            '<div class="tool-rail-card tool-rail-card-keys tool-rail-desktop-only">' +
            '<h3 class="tool-rail-title"><i class="fas fa-keyboard"></i> Shortcuts</h3>' +
            '<ul class="tool-rail-keys">' +
            '<li><kbd>H</kbd> <span>Tool help</span></li>' +
            '<li><kbd>C</kbd> <span>Clear fields</span></li>' +
            '<li><kbd>Ctrl</kbd>+<kbd>K</kbd> <span>Search tools</span></li>' +
            '<li><kbd>/</kbd> <span>Quick search</span></li>' +
            '</ul></div>' +
            '<div class="tool-rail-card tool-rail-card-mobile tool-rail-mobile-only">' +
            '<h3 class="tool-rail-title"><i class="fas fa-mobile-screen-button"></i> On mobile</h3>' +
            '<ul class="tool-rail-mobile-tips">' +
            '<li><i class="fas fa-hand-pointer"></i><span>Tap <strong>Help</strong> in the tool bar for a full guide</span></li>' +
            '<li><i class="fas fa-broom"></i><span>Tap <strong>Clear</strong> after secrets (passwords, keys)</span></li>' +
            '<li><i class="fas fa-bars"></i><span>Open the menu for favorites &amp; recent tools</span></li>' +
            '<li><i class="fas fa-magnifying-glass"></i><span>Use search in the header to jump tools</span></li>' +
            '</ul>' +
            '<div class="tool-rail-mobile-actions">' +
            '<button type="button" class="tool-rail-help-btn tool-rail-clear-btn" id="csRailClearMobile">' +
            '<i class="fas fa-broom"></i> Clear fields</button>' +
            '<a class="tool-rail-help-btn tool-rail-clear-btn" href="/faq">' +
            '<i class="fas fa-book"></i> FAQ</a>' +
            '</div></div>';

        var center = document.createElement('div');
        center.className = 'tool-page-center';

        // RIGHT — about + tips + safety
        var right = document.createElement('aside');
        right.className = 'tool-page-rail tool-page-rail-right';
        right.setAttribute('aria-label', 'Tips and safety');
        right.innerHTML =
            '<div class="tool-rail-card">' +
            '<h3 class="tool-rail-title"><i class="fas fa-info-circle"></i> About</h3>' +
            '<p class="tool-rail-body"><strong>' + esc(toolTitle) + '</strong></p>' +
            '<p class="tool-rail-body" style="margin-top:0.45rem">' + esc(summary) + '</p>' +
            '</div>' +
            '<div class="tool-rail-card">' +
            '<h3 class="tool-rail-title"><i class="fas fa-lightbulb"></i> Tips</h3>' +
            '<ul class="tool-rail-tips">' +
            tipsExtra.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') +
            '</ul></div>' +
            '<div class="tool-rail-card">' +
            '<h3 class="tool-rail-title"><i class="fas fa-broom"></i> Safety</h3>' +
            '<p class="tool-rail-body tool-rail-desktop-only">Clear sensitive fields when done. Press <kbd>C</kbd> or use <strong>Clear</strong> in the tool bar.</p>' +
            '<p class="tool-rail-body tool-rail-mobile-only">Clear sensitive fields when done. Use the <strong>Clear</strong> button in the tool bar or below.</p>' +
            '<button type="button" class="tool-rail-help-btn tool-rail-clear-btn" id="csRailClear">' +
            '<i class="fas fa-broom"></i> Clear fields now</button>' +
            '</div>';

        var parent = wrapper.parentNode;
        parent.insertBefore(layout, wrapper);
        center.appendChild(wrapper);
        layout.appendChild(left);
        layout.appendChild(center);
        layout.appendChild(right);

        // Wire helper buttons
        var helpBtn = document.getElementById('csRailOpenHelp');
        if (helpBtn) {
            helpBtn.addEventListener('click', function () {
                if (window.CSApp && typeof window.CSApp.openToolHelp === 'function') {
                    window.CSApp.openToolHelp();
                } else {
                    var hb = document.getElementById('csToolHelpBtn');
                    if (hb) hb.click();
                }
            });
        }
        function wireClear(el) {
            if (!el) return;
            el.addEventListener('click', function () {
                if (window.CSApp && typeof window.CSApp.clearSensitiveFields === 'function') {
                    window.CSApp.clearSensitiveFields(true);
                } else {
                    var cb = document.getElementById('csClearFields');
                    if (cb) cb.click();
                }
            });
        }
        wireClear(document.getElementById('csRailClear'));
        wireClear(document.getElementById('csRailClearMobile'));
    })();

});