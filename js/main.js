'use strict';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function showWelcome() {
    if (reducedMotion.matches || window.location.hash) return;

    const welcome = document.getElementById('welcome');
    const counter = document.getElementById('welcome-count');
    const main = document.querySelector('main');
    const start = performance.now();

    welcome.hidden = false;
    main.inert = true;
    document.documentElement.classList.add('is-loading');

    function tick(now) {
        const progress = Math.min(1, (now - start) / 2100);
        counter.textContent = Math.floor(progress * 100) + '%';
        welcome.style.setProperty('--progress', progress);

        if (progress < 1) {
            requestAnimationFrame(tick);
            return;
        }

        welcome.classList.add('is-finished');
        main.inert = false;
        document.documentElement.classList.remove('is-loading');
        window.setTimeout(() => { welcome.hidden = true; }, 450);
    }

    requestAnimationFrame(tick);
}

function setUpDoor() {
    if (window.location.hash && window.location.hash !== '#doorstep') return;

    const door = document.getElementById('door');
    const doorway = document.getElementById('doorway');
    const inside = document.getElementById('inside');
    const help = document.getElementById('door-help');
    const link = document.getElementById('inside-link');
    const date = doorway.querySelector('.date-card');
    const observer = 'IntersectionObserver' in window
        ? new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) openDoor();
        }, { rootMargin: '0px 0px -28% 0px', threshold: .55 })
        : null;

    door.hidden = false;
    help.hidden = false;
    link.hidden = true;
    inside.hidden = true;
    date.setAttribute('aria-hidden', 'true');

    function openDoor() {
        if (door.getAttribute('aria-expanded') === 'true') return;
        observer?.disconnect();
        doorway.classList.add('is-open');
        door.setAttribute('aria-expanded', 'true');
        date.removeAttribute('aria-hidden');
        inside.hidden = false;
        link.hidden = false;
        help.hidden = true;

        if (document.activeElement === door) link.focus({ preventScroll: true });
        door.tabIndex = -1;
        door.disabled = true;
    }

    door.addEventListener('click', openDoor);
    observer?.observe(doorway);
}

function setUpGuestForm() {
    const form = document.getElementById('guest-form');
    const reply = document.getElementById('reply');
    const output = document.getElementById('reply-text');
    const telegram = document.getElementById('telegram-link');
    const name = document.getElementById('guest-name');

    form.hidden = false;
    form.addEventListener('input', () => {
        name.setCustomValidity('');
        reply.hidden = true;
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const fields = new FormData(form);
        const guest = fields.get('name').trim();

        if (!guest) {
            name.setCustomValidity('Введите имя и фамилию.');
            name.reportValidity();
            return;
        }

        const message = [
            'Ответ на приглашение Марии и Василия',
            'Имя: ' + guest,
            'Присутствие: ' + fields.get('visit'),
            'Ограничения по питанию: ' + (fields.get('allergy').trim() || 'Не указаны'),
            'Напитки: ' + (fields.getAll('drink').join(', ') || 'Не указаны'),
            'Горячее: ' + (fields.getAll('hotDish').join(', ') || 'Не указано')
        ].join('\n');
        const url = new URL('https://t.me/share/url');
        url.searchParams.set('url', 'https://wedding-vasya-masya.ru/');
        url.searchParams.set('text', message);

        output.value = message;
        telegram.href = url.href;
        reply.hidden = false;
        output.focus();
    });
}

showWelcome();
setUpDoor();
setUpGuestForm();
