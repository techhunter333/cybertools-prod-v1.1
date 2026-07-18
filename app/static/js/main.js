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

    // --- Tool pages: fill left/right empty space with side rails ---
    (function enhanceToolPageLayout() {
        const wrapper = document.querySelector('.content-wrapper > .tool-wrapper');
        if (!wrapper) return;
        if (document.querySelector('.dash-layout')) return; // dashboard
        if (wrapper.closest('.tool-page-layout')) return;

        const path = (window.location.pathname || '').replace(/\/+$/, '') || '/';
        const tools = [
            { href: '/cryptoguard', icon: 'fa-shield-alt', name: 'CryptoGuard' },
            { href: '/cipher-tool', icon: 'fa-user-secret', name: 'Classical Cipher' },
            { href: '/password-generator', icon: 'fa-asterisk', name: 'Pass Generator' },
            { href: '/password-strength', icon: 'fa-key', name: 'Pass Strength' },
            { href: '/encoder-decoder', icon: 'fa-exchange-alt', name: 'Encoder' },
            { href: '/hashing-utility', icon: 'fa-hashtag', name: 'Hashing' },
            { href: '/steganography', icon: 'fa-eye-slash', name: 'Steganography' },
            { href: '/threat-lookup', icon: 'fa-search', name: 'Threat Lookup' },
            { href: '/vault', icon: 'fa-lock', name: 'Password Vault' },
            { href: '/jwt-debugger', icon: 'fa-id-badge', name: 'JWT Debugger' },
            { href: '/file-encryptor', icon: 'fa-file-archive', name: 'File Encryptor' },
            { href: '/pastebin', icon: 'fa-paste', name: 'Pastebin' },
        ];

        const tips = {
            cryptoguard: ['Choose a strong passphrase', 'Ciphertext is Base64 (salt+IV+data)', 'All crypto runs in your browser'],
            'cipher-tool': ['Caesar uses a 0–25 shift', 'Substitution needs 26 unique letters', 'Swap moves output back to input'],
            steganography: ['PNG preserves hidden bits best', 'Use a strong password for AES-GCM', 'Capacity depends on image size'],
            default: ['Operations stay on this device', 'Star tools from the dashboard', 'Use HTTPS or localhost for Web Crypto'],
        };

        function tipKey() {
            const seg = path.split('/').filter(Boolean)[0] || 'default';
            return tips[seg] ? seg : 'default';
        }

        function isCurrent(href) {
            return path === href || path.startsWith(href + '/');
        }

        const layout = document.createElement('div');
        layout.className = 'tool-page-layout';

        const left = document.createElement('aside');
        left.className = 'tool-page-rail tool-page-rail-left';
        left.setAttribute('aria-label', 'Related tools');
        // Mark cards for reliable mobile layout targeting
        left.innerHTML =
            '<div class="tool-rail-card tool-rail-card-related">' +
            '<h3 class="tool-rail-title"><i class="fas fa-compass"></i> Related tools</h3>' +
            '<ul class="tool-rail-list tool-rail-list-related">' +
            tools
                .slice(0, 8)
                .map(function (t) {
                    const cur = isCurrent(t.href) ? ' is-current' : '';
                    return (
                        '<li><a class="' +
                        cur.trim() +
                        '" href="' +
                        t.href +
                        '/"><i class="fas ' +
                        t.icon +
                        '"></i><span>' +
                        t.name +
                        '</span></a></li>'
                    );
                })
                .join('') +
            '</ul></div>' +
            '<div class="tool-rail-card tool-rail-card-nav">' +
            '<h3 class="tool-rail-title"><i class="fas fa-home"></i> Navigate</h3>' +
            '<ul class="tool-rail-list tool-rail-list-nav">' +
            '<li><a href="/"><i class="fas fa-th-large"></i><span>Dashboard</span></a></li>' +
            '<li><a href="/activity"><i class="fas fa-history"></i><span>Activity</span></a></li>' +
            '<li><a href="/auth/profile"><i class="fas fa-user"></i><span>Profile</span></a></li>' +
            '</ul></div>';

        const center = document.createElement('div');
        center.className = 'tool-page-center';

        const right = document.createElement('aside');
        right.className = 'tool-page-rail tool-page-rail-right';
        right.setAttribute('aria-label', 'Tool tips');
        const stepItems = tips[tipKey()]
            .map(function (s) {
                return '<li>' + s + '</li>';
            })
            .join('');
        const titleEl = document.querySelector('.page-title');
        const toolTitle = titleEl ? titleEl.textContent.trim() : 'This tool';
        right.innerHTML =
            '<div class="tool-rail-card">' +
            '<h3 class="tool-rail-title"><i class="fas fa-info-circle"></i> About</h3>' +
            '<p class="tool-rail-body"><strong>' +
            toolTitle.replace(/</g, '&lt;') +
            '</strong> runs in your browser. Prefer local / private use for sensitive data.</p>' +
            '<div style="margin-top:10px">' +
            '<span class="tool-rail-badge"><i class="fas fa-lock"></i> Local-first</span>' +
            '<span class="tool-rail-badge"><i class="fas fa-shield-halved"></i> Privacy</span>' +
            '</div></div>' +
            '<div class="tool-rail-card">' +
            '<h3 class="tool-rail-title"><i class="fas fa-list-check"></i> Quick tips</h3>' +
            '<ol class="tool-rail-steps">' +
            stepItems +
            '</ol></div>' +
            '<div class="tool-rail-card">' +
            '<h3 class="tool-rail-title"><i class="fas fa-lightbulb"></i> Remember</h3>' +
            '<p class="tool-rail-body">Clear sensitive fields when finished. Passphrases are never sent to the server for client-side crypto tools.</p></div>';

        const parent = wrapper.parentNode;
        parent.insertBefore(layout, wrapper);
        center.appendChild(wrapper);
        layout.appendChild(left);
        layout.appendChild(center);
        layout.appendChild(right);
    })();

});