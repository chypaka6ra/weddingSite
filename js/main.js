/* ═══════════════════════════════════════════════════════════════════
   WEDDING INVITATION — main.js (Scrapbook Style)
   Rainbow letters, snake timeline, ribbon tear animation
   ═══════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ── HELPERS ──────────────────────────────────────────────── */
  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  const colors = ['#9B59B6', '#3498DB', '#1ABC9C', '#F1C40F', '#E67E22', '#E91E63', '#E74C3C'];

  /* ── RAINBOW TEXT ───────────────────────────────────────────── */
  function applyRainbow(element) {
    if (!element) return;
    const text = element.textContent;
    element.textContent = '';
    let colorIdx = 0;

    for (const char of text) {
      if (char === ' ' || char === '!' || char === '?' || char === '&') {
        // Skip coloring for spaces and special chars
        const sp = document.createElement('span');
        sp.textContent = char;
        element.appendChild(sp);
      } else {
        const span = document.createElement('span');
        span.textContent = char;
        span.style.color = colors[colorIdx % colors.length];
        element.appendChild(span);
        colorIdx++;
      }
    }
  }

  function initRainbowText() {
    $$('.rainbow-hand').forEach(el => applyRainbow(el));
  }

  /* ── SNAKE TIMELINE ──────────────────────────────────────── */
  function drawSnakeTimeline() {
    const wrap = $('#timelineWrap');
    if (!wrap) return;

    const items = $$('.tl-item', wrap);
    if (items.length < 2) return;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'snake-svg');
    svg.setAttribute('viewBox', '0 0 600 1200');
    svg.setAttribute('preserveAspectRatio', 'none');
    wrap.appendChild(svg);

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#C4868A');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('opacity', '0.4');

    let pathD = '';
    const startX = 0;
    let y = 0;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const isLeft = item.classList.contains('tl-left');
      const x = isLeft ? 50 : 550;

      if (i === 0) {
        pathD += `M ${x} ${y}`;
      } else {
        // Bezier curve
        const prevIsLeft = items[i - 1].classList.contains('tl-left');
        const prevX = prevIsLeft ? 50 : 550;
        const midX = (prevX + x) / 2;
        const midY = y - 30;

        pathD += ` C ${prevX} ${y - 60}, ${midX} ${midY}, ${x} ${y}`;
      }

      y += 140;
    }

    path.setAttribute('d', pathD);
    svg.appendChild(path);
  }

  /* ── RIBBON TEAR ANIMATION ───────────────────────────────── */
  function initRibbonTear() {
    const ribbonScene = $('#ribbonScene');
    if (!ribbonScene) return;

    if (!('IntersectionObserver' in window)) {
      // Fallback: trigger immediately
      triggerRibbonTear();
      return;
    }

    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            triggerRibbonTear();
            observer.unobserve(ribbonScene);
          }
        });
      },
      { threshold: 0.3 }
    );

    observer.observe(ribbonScene);
  }

  function triggerRibbonTear() {
    const overlay = $('#ribbonOverlay');
    const dateEl = $('#ribbonDate');

    if (!overlay) return;

    // Tear ribbon after 1.5s
    setTimeout(() => {
      overlay.classList.add('torn');
    }, 1500);

    // Reveal date after 2.8s (1.5s + 1.3s)
    setTimeout(() => {
      if (dateEl) dateEl.classList.add('revealed');
    }, 2800);
  }

  /* ── FADE-IN SECTIONS ON SCROLL ─────────────────────────── */
  function initFadeSections() {
    const fadeEls = $$('.fade-section');
    if (!fadeEls.length) return;

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        entries => {
          entries.forEach(e => {
            if (e.isIntersecting) {
              e.target.classList.add('visible');
              io.unobserve(e.target);
            }
          });
        },
        { threshold: 0.1 }
      );
      fadeEls.forEach(el => io.observe(el));
    } else {
      fadeEls.forEach(el => el.classList.add('visible'));
    }
  }

  /* ── NAVIGATION ─────────────────────────────────────────── */
  const nav       = $('#nav');
  const navToggle = $('#navToggle');
  const navLinks  = $('#navLinks');

  function initNav() {
    if (!navToggle || !navLinks) return;

    function closeMenu() {
      navLinks.classList.remove('show');
      navToggle.classList.remove('active');
      document.body.style.overflow = '';
    }

    navToggle.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('show');
      navToggle.classList.toggle('active', isOpen);
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });

    $$('a', navLinks).forEach(a => {
      a.addEventListener('click', closeMenu);
    });

    // Show nav on scroll
    let lastScroll = 0;
    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      if (nav) nav.classList.toggle('show', y > 100);
      lastScroll = y;
    }, { passive: true });
  }

  /* ── RSVP FORM ──────────────────────────────────────────── */
  const form        = $('#rsvpForm');
  const successEl   = $('#rsvpSuccess');
  const declineEl   = $('#rsvpDecline');
  const eventsGroup = $('#eventsGroup');
  const guestGroup  = $('#guestGroup');
  const submitBtn   = $('#submitBtn');

  const FORMSPREE_CONFIGURED = form && !form.action.includes('YOUR_FORM_ID');

  function initRSVPForm() {
    if (!form) return;

    const radios = $$('input[name="attendance"]', form);

    radios.forEach(r => {
      r.addEventListener('change', () => {
        const attending = r.value === 'yes' && r.checked;
        if (eventsGroup) eventsGroup.style.display = attending ? '' : 'none';
        if (guestGroup)  guestGroup.style.display = attending ? '' : 'none';
      });
    });

    if (eventsGroup) eventsGroup.style.display = 'none';
    if (guestGroup)  guestGroup.style.display = 'none';

    form.addEventListener('submit', handleFormSubmit);
  }

  async function handleFormSubmit(e) {
    e.preventDefault();

    const name = $('#rsvpName', form).value.trim();
    if (!name) {
      const err = $('#nameError');
      if (err) err.textContent = 'Пожалуйста, укажите ваше имя.';
      return;
    }

    const att = $('input[name="attendance"]:checked', form);
    if (!att) {
      const err = $('#attendanceError');
      if (err) err.textContent = 'Пожалуйста, выберите вариант ответа.';
      return;
    }

    const isYes = att.value === 'yes';

    if (!FORMSPREE_CONFIGURED) {
      try {
        const entry = {
          ts: new Date().toISOString(),
          name: name,
          attendance: isYes ? 'yes' : 'no',
        };
        const prev = JSON.parse(localStorage.getItem('rsvp_responses') || '[]');
        prev.push(entry);
        localStorage.setItem('rsvp_responses', JSON.stringify(prev));
      } catch (_) { }
      showRSVPResult(isYes);
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Отправка…';
    }

    try {
      const data = new FormData(form);
      const res = await fetch(form.action, {
        method: 'POST',
        body: data,
        headers: { Accept: 'application/json' },
      });

      if (res.ok) {
        showRSVPResult(isYes);
      } else {
        const body = await res.json().catch(() => ({}));
        alert(
          (body.errors && body.errors.map(e => e.message).join(', ')) ||
          'Произошла ошибка. Попробуйте ещё раз.'
        );
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Отправить ♡';
        }
      }
    } catch {
      alert('Ошибка сети. Проверьте подключение и попробуйте ещё раз.');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Отправить ♡';
      }
    }
  }

  function showRSVPResult(isYes) {
    form.style.display = 'none';
    if (isYes) {
      if (successEl) {
        successEl.classList.add('show');
        successEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else {
      if (declineEl) {
        declineEl.classList.add('show');
        declineEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  /* ── SMOOTH ANCHOR SCROLL ───────────────────────────────── */
  function initSmoothScroll() {
    $$('a[href^="#"]').forEach(a => {
      a.addEventListener('click', e => {
        const id = a.getAttribute('href').slice(1);
        if (!id) return;
        const target = document.getElementById(id);
        if (!target) return;
        e.preventDefault();
        const offset = nav ? nav.offsetHeight + 12 : 0;
        const top = target.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      });
    });
  }

  /* ── INIT ON DOM READY ──────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    initRainbowText();
    drawSnakeTimeline();
    initRibbonTear();
    initFadeSections();
    initNav();
    initRSVPForm();
    initSmoothScroll();
  });

})();
