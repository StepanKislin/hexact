/* =========================================================
   HexAct Landing — анимации и интерактив
   ========================================================= */
(function () {
    'use strict';

    const $ = (sel, ctx) => (ctx || document).querySelector(sel);
    const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* === Прогресс скролла === */
    const progressBar = $('#scroll-progress-bar');

    function updateProgress() {
        if (!progressBar) return;
        const doc = document.documentElement;
        const max = doc.scrollHeight - window.innerHeight;
        const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
        progressBar.style.width = pct.toFixed(2) + '%';
    }

    /* === Навбар: состояние при скролле === */
    const navbar = $('#navbar');

    function updateNavbar() {
        if (!navbar) return;
        navbar.classList.toggle('scrolled', window.scrollY > 30);
    }

    let ticking = false;
    window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            updateProgress();
            updateNavbar();
            updateSpy();
            ticking = false;
        });
    }, { passive: true });

    /* === Мобильное меню === */
    const burger = $('#burger');
    const navLinks = $('#nav-links');

    function closeMenu() {
        if (!burger || !navLinks) return;
        burger.classList.remove('open');
        navLinks.classList.remove('open');
        burger.setAttribute('aria-expanded', 'false');
    }

    if (burger && navLinks) {
        burger.addEventListener('click', () => {
            const open = navLinks.classList.toggle('open');
            burger.classList.toggle('open', open);
            burger.setAttribute('aria-expanded', String(open));
        });

        // закрытие по клику на ссылку
        $$('.nav-link', navLinks).forEach(link => link.addEventListener('click', closeMenu));

        // закрытие по клику вне меню и по Escape
        document.addEventListener('click', e => {
            if (!navLinks.classList.contains('open')) return;
            if (!navLinks.contains(e.target) && !burger.contains(e.target)) closeMenu();
        });

        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') closeMenu();
        });

        window.addEventListener('resize', () => {
            if (window.innerWidth > 980) closeMenu();
        });
    }

    /* === Подсветка активного раздела === */
    const spySections = $$('section[id]');
    const spyLinks = $$('.nav-link');

    function updateSpy() {
        const pos = window.scrollY + 120;
        let current = '';

        spySections.forEach(sec => {
            if (pos >= sec.offsetTop) current = sec.id;
        });

        spyLinks.forEach(link => {
            link.classList.toggle('active', link.getAttribute('href') === '#' + current);
        });
    }

    /* === Появление при скролле === */
    const revealEls = $$('.reveal');

    if ('IntersectionObserver' in window && !reduceMotion) {
        const io = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('in');
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

        revealEls.forEach(el => io.observe(el));
    } else {
        revealEls.forEach(el => el.classList.add('in'));
    }

    /* === Счётчики === */
    function animateCount(el) {
        const target = parseFloat(el.dataset.count);
        if (isNaN(target)) return;

        const decimals = target % 1 !== 0 ? 1 : 0;
        const duration = 1700;
        const start = performance.now();

        function frame(now) {
            const p = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
            const value = target * eased;
            el.textContent = decimals ? value.toFixed(1) : Math.round(value).toString();
            if (p < 1) requestAnimationFrame(frame);
        }

        if (reduceMotion) {
            el.textContent = decimals ? target.toFixed(1) : target.toString();
        } else {
            requestAnimationFrame(frame);
        }
    }

    const counters = $$('.count');
    if ('IntersectionObserver' in window) {
        const cio = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    animateCount(entry.target);
                    cio.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });
        counters.forEach(el => cio.observe(el));
    } else {
        counters.forEach(animateCount);
    }

    /* === Spotlight: свечение под курсором === */
    $$('.spotlight').forEach(card => {
        card.addEventListener('mousemove', e => {
            const r = card.getBoundingClientRect();
            card.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
            card.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
        });
        card.addEventListener('mouseleave', () => {
            card.style.setProperty('--mx', '50%');
            card.style.setProperty('--my', '0%');
        });
    });

    /* =========================================================
       Видоискатель: симуляция работы детекции
       ========================================================= */
    const viewport = $('#viewport');

    if (viewport) {
        const feed = $('.vp-feed', viewport);
        const shapeEl = $('#vp-shape');
        const labelEl = $('#vp-label');
        const statusEl = $('#vp-status');
        const confBar = $('#vp-conf');
        const confVal = $('#vp-conf-val');
        const fpsEl = $('#vp-fps');
        const frameEl = $('#vp-frame');
        const latEl = $('#vp-lat');

        const STATUS_TEXT = { ok: 'OK', warn: 'CHECK', defect: 'DEFECT' };

        const scenarios = [
            { shape: 'hex',      status: 'ok',     label: 'HEX BOLT',        conf: 98.4, x: 36, y: 46 },
            { shape: 'phillips', status: 'ok',     label: 'PHILLIPS BOLT',   conf: 96.2, x: 64, y: 58 },
            { shape: 'pentagon', status: 'defect', label: 'PENTAGON · DEFECT', conf: 94.7, x: 45, y: 62 },
            { shape: 'unknown',  status: 'warn',   label: 'UNKNOWN FORM',    conf: 88.6, x: 67, y: 37 },
            { shape: 'nut',      status: 'ok',     label: 'HEX NUT',         conf: 97.5, x: 42, y: 52 }
        ];

        let idx = 0;
        let frame = 1240;

        function applyScenario(s) {
            viewport.dataset.status = s.status;
            feed.style.setProperty('--x', s.x + '%');
            feed.style.setProperty('--y', s.y + '%');
            shapeEl.className = 'obj-shape shape-' + s.shape;
            labelEl.textContent = s.label;
            statusEl.innerHTML = '<i></i>' + STATUS_TEXT[s.status];
            confBar.style.width = s.conf + '%';
            confVal.textContent = s.conf.toFixed(1) + '%';
        }

        function nextScenario() {
            idx = (idx + 1) % scenarios.length;
            applyScenario(scenarios[idx]);
        }

        applyScenario(scenarios[0]);

        // смена сценария каждые 4.2 с
        let cycleTimer = null;
        if (!reduceMotion) {
            cycleTimer = setInterval(nextScenario, 4200);
        }

        // клик по окну — переключить сценарий вручную
        viewport.addEventListener('click', () => {
            nextScenario();
            if (cycleTimer) {
                clearInterval(cycleTimer);
                cycleTimer = setInterval(nextScenario, 4200);
            }
        });

        // живые HUD-показания
        if (!reduceMotion) {
            setInterval(() => {
                fpsEl.textContent = (14.2 + Math.random() * 1.2).toFixed(1);
                latEl.textContent = (60 + Math.floor(Math.random() * 17)) + 'ms';
            }, 700);

            setInterval(() => {
                frame = (frame + 2) % 100000;
                frameEl.textContent = String(frame).padStart(5, '0');
            }, 100);
        }
    }

    /* =========================================================
       Живая статистика репозитория с GitHub API
       ========================================================= */
    const repoStars = $('#repo-stars');
    const repoForks = $('#repo-forks');
    const repoLang = $('#repo-lang');
    const repoLicense = $('#repo-license');
    const repoNote = $('#repo-note');

    if (repoStars) {
        fetch('https://api.github.com/repos/StepanKislin/hexact')
            .then(res => (res.ok ? res.json() : Promise.reject(res.status)))
            .then(data => {
                repoStars.textContent = data.stargazers_count ?? '—';
                repoForks.textContent = data.forks_count ?? '—';
                if (data.language) repoLang.textContent = data.language;
                if (data.license && data.license.spdx_id) {
                    repoLicense.innerHTML = '<i></i>' + data.license.spdx_id;
                }
                if (repoNote && data.pushed_at) {
                    const d = new Date(data.pushed_at);
                    repoNote.textContent = 'обновлено: ' + d.toLocaleDateString('ru-RU');
                }
            })
            .catch(() => {
                if (repoNote) repoNote.textContent = 'оффлайн-режим · данные с GitHub недоступны';
            });
    }

    /* === Поздороваться в консоли === */
    console.log(
        '%c⬢ HEXACT %c landing loaded · machine-vision theme\n' +
        '%chttps://github.com/StepanKislin/hexact',
        'color:#43d9ff;font-size:14px;font-weight:bold',
        'color:#93a5bb;font-size:11px',
        'color:#2fe3a5;font-size:11px'
    );

    /* === Первичная отрисовка === */
    updateProgress();
    updateNavbar();
    updateSpy();
})();
