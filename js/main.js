'use strict';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function setUpFireworks() {
    const canvas = document.getElementById('hero-fireworks');
    const context = canvas.getContext('2d');
    const scene = canvas.parentElement.querySelector('.hero-foreground img');
    const sprite = new Image();
    // Source rectangle followed by the burst center in the original sheet.
    const launch = [185, 555, 330, 470, 365, 605];
    const frames = [
        [625, 550, 170, 150, 715, 628],
        [1010, 511, 260, 265, 1143, 636],
        [1535, 463, 350, 332, 1710, 602],
        [2170, 418, 485, 420, 2400, 608],
        [2950, 302, 590, 540, 3240, 618],
        [3870, 227, 870, 744, 4290, 645],
        [3840, 1310, 985, 910, 4320, 1850],
        [2580, 1220, 1140, 1080, 3135, 1830],
        [1300, 1180, 1130, 1140, 1875, 1810],
        [35, 1115, 1180, 1200, 635, 1740]
    ];
    const bursts = [
        { launch: [.12, .43], target: [.23, .15] },
        { launch: [.17, .45], target: [.29, .10] },
        { launch: [.085, .42], target: [.13, .22] },
        { launch: [.21, .46], target: [.34, .18] }
    ];
    const hues = [0, 86, 34, 278];
    const burstTimes = [0, .06, .125, .20, .30, .45, .68, 1, 1.3, 1.64];
    const burstRadii = [68, 115, 155, 209, 265, 380, 440, 520, 545, 570];
    const lastBurstTime = burstTimes.at(-1);
    const emberDuration = .5;
    const emberOpacity = .65;
    const interval = 1.2;
    const launchSpeed = 520; // CSS pixels per second.
    let active = false;
    let request = 0;
    let start;
    let layout;

    function measurePaths(width, height) {
        const canvasBox = canvas.getBoundingClientRect();
        const imageBox = scene.getBoundingClientRect();
        const imageX = imageBox.left - canvasBox.left;
        const imageY = imageBox.top - canvasBox.top;
        const anchorX = imageX + imageBox.width * .105;
        const horizontalScale = Math.min(1, (width * .48 - anchorX) / (imageBox.width * .235));
        const paths = bursts.map(({ launch: [startX, startY], target: [left, top] }) => {
            const originX = imageX + imageBox.width * startX;
            const originY = imageY + imageBox.height * startY;
            const x = anchorX + imageBox.width * (left - .105) * horizontalScale;
            const y = Math.max(height * .095, imageY + imageBox.height * top);
            const dx = x - originX;
            const dy = y - originY;
            const launchTime = Math.hypot(dx, dy) / launchSpeed;
            return { originX, originY, x, y, dx, dy, launchTime };
        });
        return { width, height, paths };
    }

    function drawFrame(frame, x, y, scale, opacity) {
        const [left, top, width, height, centerX, centerY] = frame;
        context.globalAlpha = opacity;
        context.drawImage(sprite, left, top, width, height,
            x + (left - centerX) * scale, y + (top - centerY) * scale,
            width * scale, height * scale);
    }

    function draw(now) {
        start ??= now;
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        const density = Math.min(window.devicePixelRatio || 1, 1.5);
        const pixelWidth = Math.round(width * density);
        const pixelHeight = Math.round(height * density);
        if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
            canvas.width = pixelWidth;
            canvas.height = pixelHeight;
        }
        if (!layout || layout.width !== width || layout.height !== height) {
            layout = measurePaths(width, height);
        }
        context.setTransform(density, 0, 0, density, 0, 0);
        context.clearRect(0, 0, width, height);
        context.globalCompositeOperation = 'lighter';

        const elapsed = (now - start) / 1000;
        const cycle = bursts.length * interval;
        const scale = Math.min(width * .29, height * .32, 235) / 1050;
        layout.paths.forEach(({ originX, originY, x, y, dx, dy, launchTime }, index) => {
            const offset = elapsed - index * interval;
            if (offset < 0) return;
            const time = offset % cycle;
            const hue = hues[(index + Math.floor(offset / cycle)) % hues.length];
            context.filter = `hue-rotate(${hue}deg)`;
            if (time < launchTime) {
                const progress = time / launchTime;
                const rocketX = originX + dx * progress;
                const rocketY = originY + dy * progress;
                const heading = Math.atan2(dy, dx);
                context.save();
                context.translate(rocketX, rocketY);
                context.rotate(heading + Math.PI * .39);
                drawFrame(launch, 0, 0, scale, Math.min(1, progress * 5));
                context.restore();
                return;
            }

            const age = time - launchTime;
            if (age >= lastBurstTime) {
                const progress = (age - lastBurstTime) / emberDuration;
                if (progress >= 1) return;
                const drop = Math.min(height * .025, 20) * progress * progress;
                const fade = progress * progress * (3 - 2 * progress);
                drawFrame(frames.at(-1), x, y + drop, scale, emberOpacity * (1 - fade));
                return;
            }
            const next = burstTimes.findIndex(point => point > age);
            const previous = next - 1;
            const progress = (age - burstTimes[previous]) / (burstTimes[next] - burstTimes[previous]);
            const blend = progress * progress * (3 - 2 * progress);
            // Match both source images to the same expanding radius between frames.
            const radius = burstRadii[previous] + (burstRadii[next] - burstRadii[previous]) * progress;
            const fade = Math.max(0, (age - .8) / (lastBurstTime - .8));
            const opacity = 1 - (1 - emberOpacity) * fade * fade * (3 - 2 * fade);
            drawFrame(frames[previous], x, y, scale * radius / burstRadii[previous], opacity * (1 - blend));
            drawFrame(frames[next], x, y, scale * radius / burstRadii[next], opacity * blend);
        });
        request = requestAnimationFrame(draw);
    }

    function update() {
        if (active && !reducedMotion.matches) {
            if (!sprite.src) sprite.src = 'assets/firework-frames.jpg';
            if (sprite.naturalWidth && !request) request = requestAnimationFrame(draw);
        } else if (request) {
            cancelAnimationFrame(request);
            request = 0;
            start = undefined;
        }
    }

    if (!context) return;
    sprite.addEventListener('load', update);
    reducedMotion.addEventListener('change', update);
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(([entry]) => {
            active = entry.isIntersecting;
            update();
        });
        observer.observe(canvas.parentElement);
    } else {
        active = true;
        update();
    }
}

function scrollVerticallyTo(element, center = false) {
    const bounds = element.getBoundingClientRect();
    const offset = center ? Math.max(0, (window.innerHeight - bounds.height) / 2) : 0;
    window.scrollTo({
        top: window.scrollY + bounds.top - offset,
        left: 0,
        behavior: reducedMotion.matches ? 'instant' : 'smooth'
    });
}

function setUpScreenScrolling() {
    const screens = [...document.querySelectorAll('main > header, main > section, .inside > section, .inside > footer')];
    let activeScreen;

    const hashObserver = new IntersectionObserver((entries) => {
        const current = entries
            .filter(entry => entry.isIntersecting)
            .sort((first, second) => second.intersectionRatio - first.intersectionRatio)[0];
        if (!current || current.target === activeScreen || !current.target.id) return;
        activeScreen = current.target;
        history.replaceState(null, '', '#' + activeScreen.id);
    }, { threshold: [0.35, 0.6, 0.85] });

    screens.forEach(screen => hashObserver.observe(screen));
}

function setUpAssetPreloading() {
    const screens = document.querySelectorAll('main > header, main > section, .inside > section, .inside > footer');
    const assets = [];
    const seen = new Set();
    const add = source => {
        if (!source || source.startsWith('data:') || source.startsWith('blob:')) return;
        const url = new URL(source, document.baseURI).href;
        if (seen.has(url)) return;
        seen.add(url);
        assets.push(url);
    };
    const addBackground = background => {
        for (const match of background.matchAll(/url\(["']?(.*?)["']?\)/g)) add(match[1]);
    };

    add('assets/fonts/aniron/anirm___.ttf');
    add('assets/fonts/aniron/anirb___.ttf');
    for (const screen of screens) {
        const elements = [screen, ...screen.querySelectorAll('*')];
        for (const element of elements) {
            if (element instanceof HTMLImageElement) add(element.currentSrc || element.src);
            else if (element.tagName === 'AUDIO' || element.tagName === 'VIDEO') {
                add(element.currentSrc || element.src || element.getAttribute('src'));
            } else if (element.tagName === 'SOURCE') {
                add(element.src || element.getAttribute('src'));
            }
            if (!element.classList.length && !element.hasAttribute('style')) continue;
            addBackground(getComputedStyle(element).backgroundImage);
        }
        if (screen.id === 'hero') {
            if (document.getElementById('hero-fireworks')) add('assets/firework-frames.jpg');
            const music = document.getElementById('background-music');
            if (music) add(music.currentSrc || music.src || music.getAttribute('src'));
        }
        if (screen.id === 'wardrobe' && document.getElementById('outfit-deck')) add('assets/one-ring-card.png');
    }

    if (!('serviceWorker' in navigator)) return;
    const secureContext = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
    if (!secureContext) return;

    navigator.serviceWorker.register(new URL('service-worker.js', document.baseURI), { scope: new URL('./', document.baseURI).pathname })
        .then(() => navigator.serviceWorker.ready)
        .then(registration => registration.active?.postMessage({ type: 'PRECACHE_ASSETS', urls: assets }))
        .catch(() => {});
}

function setUpRouteArrival() {
    const desk = document.querySelector('.route-desk');
    const section = desk?.closest('.route-section');
    if (!desk || !section || !('IntersectionObserver' in window)) {
        desk?.classList.add('is-arriving');
        return;
    }

    const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        desk.classList.add('is-arriving');
        observer.disconnect();
    }, { threshold: 0.2 });
    observer.observe(section);
}

function setUpBackgroundMusic() {
    const music = document.getElementById('background-music');
    const interaction = new AbortController();
    music.volume = 0.3;

    function stopListening() {
        interaction.abort();
    }

    function playMusic() {
        music.play().catch(() => {});
    }

    music.addEventListener('playing', stopListening, { once: true });
    music.addEventListener('error', stopListening, { once: true });
    for (const event of ['click', 'keydown']) {
        document.addEventListener(event, playMusic, {
            capture: true,
            signal: interaction.signal
        });
    }

    playMusic();
}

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
    const door = document.getElementById('door');
    const doorway = document.getElementById('doorway');
    const inside = document.getElementById('inside');
    const help = document.getElementById('door-help');
    const invitationButton = document.getElementById('envelope-button');
    const invitation = inside.querySelector('.letter-room');

    door.hidden = false;
    help.hidden = false;
    const linkedSection = document.getElementById(window.location.hash.slice(1));
    inside.hidden = !inside.contains(linkedSection);

    async function openDoor() {
        if (door.getAttribute('aria-expanded') === 'true') return;
        doorway.classList.add('is-open');
        door.setAttribute('aria-expanded', 'true');

        const swing = door.getAnimations().find(animation => animation.transitionProperty === 'transform');
        if (swing) await swing.finished.catch(() => {});

        inside.hidden = false;
        help.classList.add('is-dismissed');
        if (document.activeElement === door) invitationButton.focus({ preventScroll: true });
        door.disabled = true;
        scrollVerticallyTo(invitation);
    }

    door.addEventListener('click', openDoor);
}

function setUpInvitation() {
    const envelope = document.getElementById('invitation-envelope');
    const button = document.getElementById('envelope-button');
    const paper = document.getElementById('invitation-paper');
    const heading = document.getElementById('letter-title');

    envelope.classList.add('is-interactive');
    paper.inert = true;
    button.hidden = false;

    if ('IntersectionObserver' in window && !reducedMotion.matches) {
        envelope.classList.add('is-waiting');
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            envelope.classList.remove('is-waiting');
            observer.disconnect();
        }, { threshold: .35 });
        observer.observe(envelope);
    }

    button.addEventListener('click', async () => {
        envelope.classList.add('is-open');
        button.setAttribute('aria-expanded', 'true');
        const reveal = paper.getAnimations();
        await Promise.allSettled(reveal.map(animation => animation.finished));
        paper.inert = false;
        if (document.activeElement === button) heading.focus({ preventScroll: true });
        button.hidden = true;
        envelope.classList.add('is-read');
        paper.tabIndex = 0;
        paper.setAttribute('role', 'button');
        paper.setAttribute('aria-label', 'Перейти к разделу «Как добраться»');
        paper.classList.add('is-next-screen-link');
        paper.addEventListener('click', () => scrollVerticallyTo(document.querySelector('.route-section')));
        paper.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                scrollVerticallyTo(document.querySelector('.route-section'));
            }
        });
    }, { once: true });
}

function setUpScheduleTrail() {
    const trail = document.getElementById('schedule-trail');
    const stepCount = 12;
    const walkingTime = 5;

    for (let index = 0; index < stepCount; index++) {
        const progress = index / (stepCount - 1);
        const phase = progress * Math.PI * 4;
        const side = index % 2 === 0 ? -1 : 1;
        const print = document.createElement('span');

        print.className = 'schedule-print';
        print.style.setProperty('--step-x', `${50 + 27 * Math.sin(phase) + 10 * side}%`);
        print.style.setProperty('--step-y', `${progress * 100}%`);
        print.style.setProperty('--step-angle', `${-24 * Math.cos(phase) + 7 * side}deg`);
        print.style.setProperty('--step-side', side);
        print.style.setProperty('--step-delay', `${progress * walkingTime}s`);
        trail.append(print);
    }

    if (!('IntersectionObserver' in window)) {
        trail.classList.add('is-walking');
        return;
    }

    const observer = new IntersectionObserver(([entry]) => {
        trail.classList.toggle('is-walking', entry.isIntersecting);
    });
    observer.observe(trail);
}

function setUpOutfitPreview(deck, wasSwiped = () => false) {
    const preview = document.getElementById('outfit-preview');
    const close = document.getElementById('close-outfit-preview');
    const image = close.querySelector('img');
    let activeCard;
    let restBox;
    let closing = false;

    function transformFrom(box) {
        return `translate(${box.left - restBox.left}px, ${box.top - restBox.top}px) scale(${box.width / restBox.width}, ${box.height / restBox.height})`;
    }

    async function closePreview() {
        if (closing || !preview.open) return;
        closing = true;
        if (!reducedMotion.matches) {
            const from = getComputedStyle(close).transform;
            close.getAnimations().forEach(animation => animation.cancel());
            restBox = close.getBoundingClientRect();
            const back = close.animate([
                { transform: from },
                { transform: transformFrom(activeCard.getBoundingClientRect()) }
            ], { duration: 300, easing: 'cubic-bezier(.42, 0, .35, 1)', fill: 'forwards' });
            await back.finished.catch(() => {});
            back.cancel();
        }
        preview.close();
        document.documentElement.classList.remove('is-preview-open');
        activeCard.focus({ preventScroll: true });
        closing = false;
    }

    close.addEventListener('click', closePreview);
    preview.addEventListener('click', event => {
        if (event.target === preview) closePreview();
    });
    preview.addEventListener('cancel', event => {
        event.preventDefault();
        closePreview();
    });

    for (const photo of deck.querySelectorAll('img')) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'outfit-card-button';
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-label', `Увеличить фото: ${photo.alt}`);
        photo.before(button);
        button.append(photo);
        button.addEventListener('click', () => {
            if (wasSwiped() || preview.open || deck.getAttribute('aria-busy') === 'true') return;
            activeCard = button;
            const start = button.getBoundingClientRect();
            image.src = photo.currentSrc || photo.src;
            image.alt = photo.alt;
            image.style.objectPosition = getComputedStyle(photo).objectPosition;
            preview.showModal();
            document.documentElement.classList.add('is-preview-open');
            restBox = close.getBoundingClientRect();
            if (!reducedMotion.matches) {
                close.animate([
                    { transform: transformFrom(start) },
                    { transform: 'none' }
                ], { duration: 360, easing: 'cubic-bezier(.23, .7, .27, 1)' });
            }
        });
    }
}

function setUpOutfitDeck() {
    const deck = document.getElementById('outfit-deck');
    const controls = document.getElementById('outfit-controls');
    const previous = document.getElementById('previous-outfit');
    const next = document.getElementById('next-outfit');
    const shuffle = document.getElementById('shuffle-outfits');
    const position = document.getElementById('outfit-position');
    let order = [...deck.children];
    let current = 0;
    let shuffling = false;
    let suppressCardClickUntil = 0;

    setUpOutfitPreview(deck, () => performance.now() < suppressCardClickUntil);
    if (order.length < 3) return;
    deck.classList.add('is-carousel');
    controls.hidden = false;

    const wrap = index => (index + order.length) % order.length;

    function showCards() {
        const visible = new Map([
            [order[wrap(current - 1)], 'previous'],
            [order[current], 'current'],
            [order[wrap(current + 1)], 'next']
        ]);
        for (const card of order) {
            const slot = visible.get(card);
            card.hidden = !slot;
            card.dataset.position = slot || '';
        }
        position.value = `${current + 1} из ${order.length}`;
        return [...visible.keys()];
    }

    function move(step) {
        if (shuffling) return;
        const startingTransforms = new Map();
        for (const card of order) {
            if (!card.hidden) startingTransforms.set(card, getComputedStyle(card).transform);
            card.getAnimations().forEach(animation => animation.cancel());
        }
        current = wrap(current + step);
        const visible = showCards();
        if (reducedMotion.matches) return;

        for (const card of visible) {
            const to = getComputedStyle(card).transform;
            const from = startingTransforms.get(card);
            card.animate([
                { transform: from || `${to} translateX(${step * 28}%)`, opacity: from ? 1 : 0 },
                { transform: to, opacity: 1 }
            ], { duration: 420, easing: 'cubic-bezier(.24, .65, .3, 1)' });
        }
    }

    let swipeStart;
    deck.addEventListener('pointerdown', event => {
        if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
        swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }, { passive: true });
    window.addEventListener('pointerup', event => {
        if (!swipeStart || event.pointerId !== swipeStart.id) return;
        const deltaX = event.clientX - swipeStart.x;
        const deltaY = event.clientY - swipeStart.y;
        swipeStart = undefined;
        if (Math.abs(deltaX) < 38 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;
        suppressCardClickUntil = performance.now() + 450;
        move(deltaX < 0 ? 1 : -1);
    }, { passive: true });
    window.addEventListener('pointercancel', () => { swipeStart = undefined; }, { passive: true });

    async function animateStack(cards, dealing) {
        const motion = cards.map((card, index) => {
            const spread = getComputedStyle(card).transform;
            const stack = `rotate(${(index - 1) * 6}deg) scale(.9)`;
            const frames = dealing ? [stack, spread] : [spread, stack];
            card.getAnimations().forEach(animation => animation.cancel());
            return card.animate(frames.map(transform => ({ transform })), {
                duration: dealing ? 420 : 300,
                delay: index * 38,
                easing: 'cubic-bezier(.27, .7, .33, 1)',
                fill: 'both'
            });
        });
        await Promise.allSettled(motion.map(animation => animation.finished));
        return motion;
    }

    async function flipCards(cards, faceDown) {
        const angles = faceDown ? [0, 180] : [180, 0];
        const flips = cards.map((card, index) => card.querySelector('button').animate(
            angles.map(angle => ({ transform: `rotateY(${angle}deg)` })),
            { duration: 310, delay: index * 36, easing: 'ease-in-out', fill: 'both' }
        ));
        await Promise.allSettled(flips.map(animation => animation.finished));
        deck.classList.toggle('is-face-down', faceDown);
        flips.forEach(animation => animation.cancel());
    }

    async function shuffleStack(cards) {
        const shuffles = cards.map((card, index) => {
            const rest = getComputedStyle(card).transform;
            const direction = index % 2 === 0 ? 1 : -1;
            return card.animate([
                { transform: rest },
                { transform: `translate(${direction * 26}%, -8%) rotate(${direction * 13}deg) scale(.9)` },
                { transform: `translate(${direction * -14}%, 7%) rotate(${direction * -8}deg) scale(.9)` },
                { transform: rest }
            ], { duration: 390, delay: index * 35, easing: 'ease-in-out', fill: 'both' });
        });
        await Promise.allSettled(shuffles.map(animation => animation.finished));
        shuffles.forEach(animation => animation.cancel());
    }

    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    shuffle.addEventListener('click', async () => {
        if (shuffling) return;

        const shuffled = [...order];
        for (let index = shuffled.length - 1; index > 0; index--) {
            const swap = Math.floor(Math.random() * (index + 1));
            [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
        }
        if (shuffled[0] === order[current]) shuffled.push(shuffled.shift());

        shuffling = true;
        deck.setAttribute('aria-busy', 'true');
        const buttons = [previous, next, shuffle];
        buttons.forEach(button => button.setAttribute('aria-disabled', 'true'));
        const animate = !reducedMotion.matches;
        if (animate) {
            const shown = [order[wrap(current - 1)], order[current], order[wrap(current + 1)]];
            await flipCards(shown, true);
            const gathered = await animateStack(shown, false);
            await shuffleStack(shown);
            gathered.forEach(animation => animation.cancel());
        }

        order = shuffled;
        current = 0;
        deck.append(...order);
        const visible = showCards();
        if (animate) {
            const dealt = await animateStack(visible, true);
            dealt.forEach(animation => animation.cancel());
            await flipCards(visible, false);
        }

        buttons.forEach(button => button.removeAttribute('aria-disabled'));
        deck.removeAttribute('aria-busy');
        shuffling = false;
    });

    showCards();
}

function setUpGuestForm() {
    const binding = document.getElementById('guest-book-binding');
    const cover = document.getElementById('guest-book-cover');
    const title = document.getElementById('rsvp-title');
    const form = document.getElementById('guest-form');
    const kitchen = document.getElementById('kitchen-options');
    const name = document.getElementById('guest-name');
    const nameError = document.getElementById('guest-name-error');
    const visit = form.querySelector('input[name="visit"]');
    const visitError = document.getElementById('guest-visit-error');

    kitchen.hidden = false;
    binding.hidden = false;
    form.noValidate = true;

    cover.addEventListener('click', async () => {
        cover.setAttribute('aria-expanded', 'true');
        binding.classList.add('is-opening');
        scrollVerticallyTo(binding, true);
        const opening = binding.getAnimations({ subtree: true });
        await Promise.allSettled(opening.map(animation => animation.finished));

        binding.classList.add('is-open');
        form.inert = false;
        if (document.activeElement === cover) title.focus({ preventScroll: true });
        cover.inert = true;
    }, { once: true });

    name.addEventListener('input', () => {
        if (name.value.trim()) {
            nameError.hidden = true;
            name.removeAttribute('aria-invalid');
        }
    });
    form.addEventListener('change', (event) => {
        if (event.target.name === 'visit') {
            visitError.hidden = true;
            visit.removeAttribute('aria-invalid');
        }
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const fields = new FormData(form);
        const guest = fields.get('name').trim();

        const attendance = fields.get('visit');
        const invalidField = !guest ? name : !attendance ? visit : null;
        const hint = !guest ? nameError : visitError;

        if (invalidField) {
            hint.hidden = false;
            invalidField.setAttribute('aria-invalid', 'true');
            invalidField.focus();
            return;
        }

        const message = [
            'Ответ на приглашение Марии и Василия',
            'Имя: ' + guest,
            'Присутствие: ' + attendance,
            'Ограничения по питанию: ' + (fields.get('allergy').trim() || 'Не указаны'),
            'Напитки: ' + (fields.getAll('drink').join(', ') || 'Не указаны'),
            'Горячее: ' + (fields.getAll('hotDish').join(', ') || 'Не указано')
        ].join('\n');
        const url = new URL('https://t.me/share/url');
        url.searchParams.set('url', 'https://wedding-vasya-masya.ru/');
        url.searchParams.set('text', message);

        window.open(url.href, '_blank', 'noopener');
    });
}

setUpBackgroundMusic();
setUpAssetPreloading();
showWelcome();
setUpFireworks();
setUpDoor();
setUpInvitation();
setUpScreenScrolling();
setUpRouteArrival();
setUpScheduleTrail();
setUpOutfitDeck();
setUpGuestForm();
