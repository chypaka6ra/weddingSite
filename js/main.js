/* ═══════════════════════════════════════════════════════════════
   WEDDING INVITATION — main.js
   Василий & Мария · 10.06.2026
   ═══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ── HELPERS ──────────────────────────────────────────────── */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);

  /* ════════════════════════════════════════════════════════════
     NAVIGATION
     ════════════════════════════════════════════════════════════ */
  const nav       = $('#nav');
  const navToggle = $('#navToggle');
  const navLinks  = $('#navLinks');
  const navOverlay= $('#navOverlay');

  function closeMenu() {
    navLinks.classList.remove('open');
    navToggle.classList.remove('open');
    navOverlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  if (navToggle) {
    navToggle.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      navToggle.classList.toggle('open', open);
      navOverlay.classList.toggle('open', open);
      document.body.style.overflow = open ? 'hidden' : '';
    });
  }
  if (navOverlay) navOverlay.addEventListener('click', closeMenu);
  document.querySelectorAll('.nav-links a').forEach(a =>
    a.addEventListener('click', closeMenu)
  );

  /* Sticky nav */
  window.addEventListener('scroll', () => {
    if (nav) nav.classList.toggle('scrolled', window.scrollY > 60);
  }, { passive: true });

  /* ════════════════════════════════════════════════════════════
     RIBBON TEAR ANIMATION
     ════════════════════════════════════════════════════════════

     Timeline (total ≈ 2 s):
       0.0 s  → animation starts
       0.0–0.7 s → left & right ribbon strips fly outward
       0.5–1.0 s → heart scales up (via CSS transition-delay)
       0.9–1.3 s → ribbon strips fade out (opacity transition)
       0.95–1.35 s → heart fades out
       1.3–1.9 s → date fades + scales in (revealed class)
  ════════════════════════════════════════════════════════════ */
  function initRibbonTear() {
    const scene   = $('#ribbonScene');
    const overlay = $('#ribbonOverlay');
    const dateEl  = $('#ribbonDate');

    if (!scene || !overlay || !dateEl) return;

    let triggered = false;

    function triggerTear() {
      if (triggered) return;
      triggered = true;

      // Short pause so user can first see the intact ribbon
      setTimeout(() => {
        // 1. Tear ribbons apart (CSS transition handles the movement)
        overlay.classList.add('torn');

        // 2. Reveal the date after ribbons have cleared (CSS transition-delay: 1.3s)
        //    We add the class to give the CSS its cue
        setTimeout(() => {
          dateEl.classList.add('revealed');
        }, 1300);

      }, 1500); // 1.5 s pause before tear starts
    }

    // Trigger when the ribbon scene scrolls into view
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach(e => {
            if (e.isIntersecting) {
              triggerTear();
              io.unobserve(e.target);
            }
          });
        },
        { threshold: 0.25 }
      );
      io.observe(scene);
    } else {
      // Fallback: trigger immediately
      triggerTear();
    }
  }

  initRibbonTear();

  /* ════════════════════════════════════════════════════════════
     FADE-IN SECTIONS ON SCROLL
     ════════════════════════════════════════════════════════════ */
  const fadeSections = document.querySelectorAll('.fade-section');

  if ('IntersectionObserver' in window && fadeSections.length) {
    const fadeIO = new IntersectionObserver(
      (entries) => {
        entries.forEach(e => {
          if (e.isIntersecting) {
            e.target.classList.add('visible');
            fadeIO.unobserve(e.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    fadeSections.forEach(el => fadeIO.observe(el));
  } else {
    fadeSections.forEach(el => el.classList.add('visible'));
  }

  /* ════════════════════════════════════════════════════════════
     SMOOTH ANCHOR SCROLL (graceful degradation for older browsers)
     ════════════════════════════════════════════════════════════ */
  document.querySelectorAll('a[href^="#"]').forEach(a => {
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

  /* ════════════════════════════════════════════════════════════
     RSVP FORM
     ════════════════════════════════════════════════════════════ */
  const form         = $('#rsvpForm');
  const successEl    = $('#rsvpSuccess');
  const declineEl    = $('#rsvpDecline');
  const eventsGroup  = $('#eventsGroup');
  const guestGroup   = $('#guestCountGroup');
  const submitBtn    = $('#submitBtn');

  if (form) {
    const FORMSPREE_OK = !form.action.includes('YOUR_FORM_ID');

    // Show/hide conditional fields based on attendance selection
    form.querySelectorAll('input[name="attendance"]').forEach(r => {
      r.addEventListener('change', () => {
        const yes = r.value === 'yes' && r.checked;
        if (eventsGroup) eventsGroup.style.display = yes ? '' : 'none';
        if (guestGroup)  guestGroup.style.display  = yes ? '' : 'none';
      });
    });

    /* Validation */
    function clearErrors() {
      form.querySelectorAll('.fg-error').forEach(el => { el.textContent = ''; });
    }
    function setError(id, msg) {
      const el = document.getElementById(id);
      if (el) el.textContent = msg;
    }
    function validate() {
      let ok = true;
      clearErrors();
      const name = form.querySelector('#rsvpName');
      if (name && !name.value.trim()) {
        setError('nameError', 'Пожалуйста, укажите ваше имя.');
        ok = false;
      }
      const att = form.querySelector('input[name="attendance"]:checked');
      if (!att) {
        setError('attendanceError', 'Пожалуйста, выберите вариант.');
        ok = false;
      }
      return ok;
    }

    /* Submit */
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!validate()) return;

      const isYes = form.querySelector('input[name="attendance"]:checked')?.value === 'yes';

      if (!FORMSPREE_OK) {
        // Formspree not configured — save locally and show result
        try {
          const prev = JSON.parse(localStorage.getItem('wedding_rsvp') || '[]');
          prev.push({ ts: new Date().toISOString(), name: form.querySelector('#rsvpName').value });
          localStorage.setItem('wedding_rsvp', JSON.stringify(prev));
        } catch (_) { /* storage unavailable */ }
        showResult(isYes);
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Отправка…';

      try {
        const res = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' },
        });

        if (res.ok) {
          showResult(isYes);
        } else {
          const body = await res.json().catch(() => ({}));
          const msg  = body.errors?.map(e => e.message).join(', ') || 'Ошибка. Попробуйте ещё раз.';
          alert(msg);
          submitBtn.disabled = false;
          submitBtn.textContent = 'Отправить ❤';
        }
      } catch {
        alert('Ошибка сети. Проверьте подключение.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Отправить ❤';
      }
    });

    function showResult(isYes) {
      form.style.display = 'none';
      const target = isYes ? successEl : declineEl;
      if (target) {
        target.style.display = 'block';
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

})();
