/* ─────────────────────────────────────────────────────────────
   WEDDING INVITATION — main.js
   ───────────────────────────────────────────────────────────── */

(function () {
  'use strict';

  /* ── HELPERS ──────────────────────────────────────────────── */
  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  /* ── NAV ──────────────────────────────────────────────────── */
  const nav        = $('#nav');
  const navToggle  = $('#navToggle');
  const navLinks   = $('#navLinks');

  // Create overlay element for mobile nav
  const overlay = document.createElement('div');
  overlay.className = 'nav-overlay';
  document.body.appendChild(overlay);

  function closeMenu() {
    navLinks.classList.remove('open');
    navToggle.classList.remove('open');
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  navToggle.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    navToggle.classList.toggle('open', open);
    overlay.classList.toggle('open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  });

  overlay.addEventListener('click', closeMenu);

  // Close on link click
  $$('.nav-links a').forEach(a => a.addEventListener('click', closeMenu));

  // Sticky nav on scroll
  let lastScroll = 0;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    nav.classList.toggle('scrolled', y > 60);
    lastScroll = y;
  }, { passive: true });

  /* ── COUNTDOWN ────────────────────────────────────────────── */
  const heroDatEl = $('[data-wedding-date]');
  if (heroDatEl) {
    // Read from HTML data attribute so it's easy to change in one place
    const weddingDateStr = heroDatEl.dataset.weddingDate; // e.g. "2026-06-10"
    // 17:00 Moscow time (UTC+3)
    const weddingDate = new Date(weddingDateStr + 'T17:00:00+03:00');

    const cdDays    = $('#cdDays');
    const cdHours   = $('#cdHours');
    const cdMinutes = $('#cdMinutes');
    const countdown = $('#countdown');

    function updateCountdown() {
      const now  = new Date();
      const diff = weddingDate - now;

      if (diff <= 0) {
        if (countdown) countdown.style.display = 'none';
        return;
      }

      const days    = Math.floor(diff / 86400000);
      const hours   = Math.floor((diff % 86400000) / 3600000);
      const minutes = Math.floor((diff % 3600000)  / 60000);

      if (cdDays)    cdDays.textContent    = String(days);
      if (cdHours)   cdHours.textContent   = String(hours).padStart(2, '0');
      if (cdMinutes) cdMinutes.textContent = String(minutes).padStart(2, '0');
    }

    updateCountdown();
    setInterval(updateCountdown, 30000); // refresh every 30 s
  }

  /* ── FADE-IN ON SCROLL ────────────────────────────────────── */
  const fadeEls = $$('.fade-in-section');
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
    // Fallback: show all immediately
    fadeEls.forEach(el => el.classList.add('visible'));
  }

  /* ── RSVP FORM ────────────────────────────────────────────── */
  const form         = $('#rsvpForm');
  const successEl    = $('#rsvpSuccess');
  const declineEl    = $('#rsvpDecline');
  const eventsGroup  = $('#eventsGroup');
  const guestGroup   = $('#guestCountGroup');
  const submitBtn    = $('#submitBtn');

  // Formspree endpoint detection
  const FORMSPREE_CONFIGURED = form &&
    !form.action.includes('YOUR_FORM_ID');

  if (form) {
    const radios = $$('input[name="attendance"]', form);

    // Show/hide event checkboxes depending on attendance
    radios.forEach(r => {
      r.addEventListener('change', () => {
        const attending = r.value === 'yes' && r.checked;
        if (eventsGroup) eventsGroup.style.display = attending ? '' : 'none';
        if (guestGroup)  guestGroup.style.display  = attending ? '' : 'none';
      });
    });

    // Initialize based on default state
    if (eventsGroup) eventsGroup.style.display = 'none';
    if (guestGroup)  guestGroup.style.display  = 'none';

    /* Validation helpers */
    function showError(id, msg) {
      const el = document.getElementById(id);
      if (el) el.textContent = msg;
    }
    function clearErrors() {
      $$('.fg-error', form).forEach(e => { e.textContent = ''; });
    }

    function validate() {
      let ok = true;
      clearErrors();

      const name = $('#rsvpName', form).value.trim();
      if (!name) {
        showError('nameError', 'Пожалуйста, укажите ваше имя.');
        ok = false;
      }

      const att = $('input[name="attendance"]:checked', form);
      if (!att) {
        showError('attendanceError', 'Пожалуйста, выберите вариант ответа.');
        ok = false;
      }

      return ok;
    }

    /* Submit */
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (!validate()) return;

      const attending = $('input[name="attendance"]:checked', form);
      const isYes = attending && attending.value === 'yes';

      // If Formspree is not configured, work client-side only
      if (!FORMSPREE_CONFIGURED) {
        handleClientSideOnly(isYes);
        return;
      }

      // Formspree AJAX submission
      submitBtn.disabled = true;
      submitBtn.textContent = 'Отправка…';

      try {
        const data = new FormData(form);
        const res  = await fetch(form.action, {
          method: 'POST',
          body: data,
          headers: { Accept: 'application/json' },
        });

        if (res.ok) {
          showResult(isYes);
        } else {
          const body = await res.json().catch(() => ({}));
          alert(
            (body.errors && body.errors.map(e => e.message).join(', ')) ||
            'Произошла ошибка. Попробуйте ещё раз.'
          );
          submitBtn.disabled = false;
          submitBtn.textContent = 'Отправить';
        }
      } catch {
        alert('Ошибка сети. Проверьте подключение и попробуйте ещё раз.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Отправить';
      }
    });

    function handleClientSideOnly(isYes) {
      // Store locally + show result
      try {
        const entry = {
          ts: new Date().toISOString(),
          name: $('#rsvpName', form).value.trim(),
          attendance: isYes ? 'yes' : 'no',
        };
        const prev = JSON.parse(localStorage.getItem('rsvp_responses') || '[]');
        prev.push(entry);
        localStorage.setItem('rsvp_responses', JSON.stringify(prev));
      } catch (_) { /* localStorage not available — no problem */ }

      showResult(isYes);
    }

    function showResult(isYes) {
      form.style.display = 'none';
      if (isYes) {
        if (successEl) successEl.style.display = 'block';
      } else {
        if (declineEl) declineEl.style.display = 'block';
      }
      // Scroll to result
      const target = isYes ? successEl : declineEl;
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  /* ── SMOOTH ANCHOR SCROLL (fallback for older browsers) ───── */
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

})();
