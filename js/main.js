'use strict';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function setUpFireworks() {
    const canvas = document.getElementById('hero-fireworks');
    const context = canvas.getContext('2d');
    const scene = canvas.parentElement.querySelector('.hero-foreground img');
    const sprite = new Image();
    // Source rectangle followed by the burst center on the original JPG grid, preserved in the transparent PNG.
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
        { launch: [0.3410, .36], target: [0.4323, .15] },
        { launch: [0.4193, .34], target: [0.6933, .10] },
        { launch: [0.1974, .32], target: [0.2757, .21] },
        { launch: [0.4845, .36], target: [0.8760, .19] }
    ];
    const hues = [0, 86, 34, 278];
    const burstTimes = [0, .06, .125, .20, .30, .45, .68, 1, 1.3, 1.64];
    const burstRadii = [68, 115, 155, 209, 265, 380, 440, 520, 545, 570];
    const tintedFrames = new Map();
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
        const paths = bursts.map(({ launch: [startX, startY], target: [left, top] }) => {
            const originX = imageX + imageBox.width * startX;
            const originY = imageY + imageBox.height * startY;
            const x = imageX + imageBox.width * left;
            const y = Math.max(height * .095, imageY + imageBox.height * top);
            const dx = x - originX;
            const dy = y - originY;
            const launchTime = Math.hypot(dx, dy) / launchSpeed;
            return { originX, originY, x, y, dx, dy, launchTime };
        });
        return { width, height, paths };
    }

    function hueShiftedFrame(frame, hue) {
        const key = frame.join(',') + ':' + hue;
        if (tintedFrames.has(key)) return tintedFrames.get(key);

        const [left, top, width, height] = frame;
        const tinted = document.createElement('canvas');
        tinted.width = width;
        tinted.height = height;
        const tintedContext = tinted.getContext('2d', { willReadFrequently: true });
        tintedContext.drawImage(sprite, left, top, width, height, 0, 0, width, height);

        const pixels = tintedContext.getImageData(0, 0, width, height);
        const radians = hue * Math.PI / 180;
        const cosine = Math.cos(radians);
        const sine = Math.sin(radians);
        const matrix = [
            .213 + cosine * .787 - sine * .213, .715 - cosine * .715 - sine * .715, .072 - cosine * .072 + sine * .928,
            .213 - cosine * .213 + sine * .143, .715 + cosine * .285 + sine * .140, .072 - cosine * .072 - sine * .283,
            .213 - cosine * .213 - sine * .787, .715 - cosine * .715 + sine * .715, .072 + cosine * .928 + sine * .072
        ];
        const data = pixels.data;
        for (let index = 0; index < data.length; index += 4) {
            const red = data[index];
            const green = data[index + 1];
            const blue = data[index + 2];
            data[index] = matrix[0] * red + matrix[1] * green + matrix[2] * blue;
            data[index + 1] = matrix[3] * red + matrix[4] * green + matrix[5] * blue;
            data[index + 2] = matrix[6] * red + matrix[7] * green + matrix[8] * blue;
        }
        tintedContext.putImageData(pixels, 0, 0);

        if (tintedFrames.size >= 16) tintedFrames.delete(tintedFrames.keys().next().value);
        tintedFrames.set(key, tinted);
        return tinted;
    }

    function drawFrame(frame, x, y, scale, opacity, hue) {
        const [left, top, width, height, centerX, centerY] = frame;
        context.globalAlpha = opacity;
        const destinationX = x + (left - centerX) * scale;
        const destinationY = y + (top - centerY) * scale;
        context.filter = 'none';
        context.drawImage(hueShiftedFrame(frame, hue),
            destinationX, destinationY, width * scale, height * scale);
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
            if (time < launchTime) {
                const progress = time / launchTime;
                const rocketX = originX + dx * progress;
                const rocketY = originY + dy * progress;
                const heading = Math.atan2(dy, dx);
                context.save();
                context.translate(rocketX, rocketY);
                context.rotate(heading + Math.PI * .39);
                drawFrame(launch, 0, 0, scale, Math.min(1, progress * 5), hue);
                context.restore();
                return;
            }

            const age = time - launchTime;
            if (age >= lastBurstTime) {
                const progress = (age - lastBurstTime) / emberDuration;
                if (progress >= 1) return;
                const drop = Math.min(height * .025, 20) * progress * progress;
                const fade = progress * progress * (3 - 2 * progress);
                drawFrame(frames.at(-1), x, y + drop, scale, emberOpacity * (1 - fade), hue);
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
            drawFrame(frames[previous], x, y, scale * radius / burstRadii[previous], opacity * (1 - blend), hue);
            drawFrame(frames[next], x, y, scale * radius / burstRadii[next], opacity * blend, hue);
        });
        request = requestAnimationFrame(draw);
    }

    function update() {
        if (active && !reducedMotion.matches) {
            if (!sprite.src) sprite.src = 'assets/firework-frames.png';
            if (sprite.naturalWidth && !request) request = requestAnimationFrame(draw);
        } else if (request) {
            cancelAnimationFrame(request);
            request = 0;
            start = undefined;
        }
    }

    if (!context) return;
    sprite.addEventListener('load', update, { once: true });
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

function setUpScreenScrolling() {
    const screens = [...document.querySelectorAll('main > header, main > section, .inside > section, .inside > footer')];
    let activeScreen;
    let gesture;
    let scrollTarget;
    let scrollStartedAt;

    function swipeEnabled() {
        return !document.documentElement.matches('.is-loading, .is-opening-screen-locked')
            && !document.querySelector('dialog[open]');
    }

    function stepScreen(direction) {
        const page = document.scrollingElement;
        const viewport = page.clientHeight;
        const maxScroll = Math.max(0, page.scrollHeight - viewport);
        const position = window.scrollY;
        const bounds = screens.map(screen => {
            const rect = screen.getBoundingClientRect();
            const top = rect.top + position;
            return { top: Math.min(top, maxScroll), bottom: Math.min(top + rect.height - viewport, maxScroll) };
        });
        const index = bounds.findLastIndex(screen => screen.top <= position + 2);
        if (index < 0) return;

        const current = bounds[index];
        const next = bounds[index + direction];
        const destination = direction > 0
            ? (position < current.bottom - 2 ? Math.min(position + viewport, current.bottom) : next?.top)
            : (position > current.top + 2 ? Math.max(position - viewport, current.top) : next && Math.max(next.top, next.bottom));
        if (destination === undefined) return;

        scrollTarget = destination;
        scrollStartedAt = performance.now();
        window.scrollTo({ top: destination, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    }

    document.addEventListener('touchstart', event => {
        gesture = undefined;
        if (event.touches.length !== 1 || !swipeEnabled()) return;
        if (event.target.closest('input, textarea, select, [contenteditable]')) return;
        const form = event.target.closest('#guest-form');
        if (form && form.scrollHeight > form.clientHeight) return;

        const { clientX: x, clientY: y } = event.touches[0];
        gesture = { x, y, vertical: false };
    }, { passive: true });

    document.addEventListener('touchmove', event => {
        if (!gesture || event.touches.length !== 1) return;
        const touch = event.touches[0];
        const dx = Math.abs(touch.clientX - gesture.x);
        const dy = Math.abs(touch.clientY - gesture.y);
        if (!dx && !dy) return;
        if (!event.cancelable || (!gesture.vertical && dy <= dx)) {
            gesture = undefined;
            return;
        }
        gesture.vertical = true;
        event.preventDefault();
        if (dy >= 48 && !gesture.triggered) {
            stepScreen(touch.clientY < gesture.y ? 1 : -1);
            gesture.triggered = true;
        }
    }, { passive: false });

    document.addEventListener('touchend', event => {
        const start = gesture;
        gesture = undefined;
        if (!start?.vertical || start.triggered || !swipeEnabled()) return;

        const touch = event.changedTouches[0];
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (Math.abs(dy) < 30 || Math.abs(dy) < Math.abs(dx) * 1.25) return;
        if (performance.now() - scrollStartedAt < 700 && Math.abs(window.scrollY - scrollTarget) > 2) return;
        stepScreen(dy < 0 ? 1 : -1);
    }, { passive: true });

    document.addEventListener('touchcancel', () => { gesture = undefined; }, { passive: true });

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

async function setUpAssetPreloading(onFontReady, onProgress) {
    const screens = [...document.querySelectorAll('main > header, main > section, .inside > section, .inside > footer')];
    for (const image of document.images) image.loading = 'lazy';
    const groups = [];
    const seen = new Set();
    const add = (list, source) => {
        if (!source || source.startsWith('data:') || source.startsWith('blob:')) return;
        const url = new URL(source, document.baseURI).href;
        if (seen.has(url)) return;
        seen.add(url);
        list.push(url);
    };
    const addBackground = (list, background) => {
        for (const match of background.matchAll(/url\(["']?(.*?)["']?\)/g)) add(list, match[1]);
    };

    for (const screen of screens) {
        const assets = [];
        const elements = [screen, ...screen.querySelectorAll('*')];
        for (const element of elements) {
            if (element instanceof HTMLImageElement) add(assets, element.currentSrc || element.src);
            else if (element.tagName === 'AUDIO' && element.id === 'background-music') {
                // Music is loaded in its own stage immediately after the fonts.
            } else if (element.tagName === 'AUDIO' || element.tagName === 'VIDEO') {
                add(assets, element.currentSrc || element.src || element.getAttribute('src'));
            } else if (element.tagName === 'SOURCE') add(assets, element.src || element.getAttribute('src'));
            if (element.classList.length || element.hasAttribute('style')) {
                addBackground(assets, getComputedStyle(element).backgroundImage);
                addBackground(assets, getComputedStyle(element, '::before').backgroundImage);
                addBackground(assets, getComputedStyle(element, '::after').backgroundImage);
            }
        }
        if (screen.id === 'hero' && document.getElementById('hero-fireworks')) add(assets, 'assets/firework-frames.png');
        if (screen.id === 'wardrobe' && document.getElementById('outfit-deck')) add(assets, 'assets/one-ring-card.png');
        groups.push(assets);
    }

    for (const screen of screens.slice(0, 3)) {
        screen.querySelectorAll('img').forEach(image => { image.loading = 'eager'; });
    }

    const fonts = [
        new URL('assets/fonts/aniron/anirm___.ttf', document.baseURI).href,
        new URL('assets/fonts/aniron/anirb___.ttf', document.baseURI).href
    ];
    const music = document.getElementById('background-music');
    const musicUrl = music ? new URL(music.getAttribute('src'), document.baseURI).href : null;
    const criticalGroups = groups.slice(0, 3);
    const backgroundGroups = groups.slice(3);
    const deferredHeroAssets = groups[0]?.filter(url => /firework-frames\.png$/i.test(new URL(url).pathname)) || [];
    if (deferredHeroAssets.length) {
        groups[0] = groups[0].filter(url => !deferredHeroAssets.includes(url));
    }
    const total = fonts.length + criticalGroups.reduce((count, group) => count + group.length, 0);
    let completed = 0;
    const report = () => onProgress(total ? completed / total : 1);

    async function decodeImage(url) {
        if (!/\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(new URL(url).pathname)) return;
        const image = new Image();
        image.src = url;
        try {
            await image.decode();
        } catch { /* continue if an optional image cannot be decoded */ }
    }

    async function download(url) {
        if (location.protocol === 'file:') {
            await decodeImage(url);
            completed += 1;
            report();
            return;
        }
        try {
            const response = await fetch(url, { credentials: 'same-origin', cache: 'force-cache' });
            if (response.ok) {
                if (response.body) {
                    const reader = response.body.getReader();
                    while (!(await reader.read()).done) { /* consume the response without holding large assets in memory */ }
                } else await response.arrayBuffer();
            }
        } catch { /* continue if an optional asset is unavailable */ }
        await decodeImage(url);
        completed += 1;
        report();
    }

    const secureContext = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
    if ('serviceWorker' in navigator && secureContext) {
        try {
            await navigator.serviceWorker.register(new URL('service-worker.js', document.baseURI), {
                scope: new URL('./', document.baseURI).pathname
            });
            await Promise.race([
                navigator.serviceWorker.ready,
                new Promise(resolve => window.setTimeout(resolve, 1200))
            ]);
        } catch { /* direct fetch still works without a service worker */ }
    }

    await Promise.all(fonts.map(download));
    try {
        await Promise.all([
            document.fonts.load('16px Aniron'),
            document.fonts.load('700 16px Aniron')
        ]);
    } catch { /* use the site's fallback font if Aniron cannot be loaded */ }
    onFontReady();

    await Promise.all(criticalGroups.flatMap(group => group.map(download)));

    const loadBackgroundAssets = async () => {
        if (musicUrl) await download(musicUrl);
        for (const group of [...backgroundGroups, deferredHeroAssets]) {
            await Promise.all(group.map(download));
        }
    };
    const scheduleBackgroundAssets = () => { void loadBackgroundAssets(); };
    if ('requestIdleCallback' in window) {
        window.requestIdleCallback(scheduleBackgroundAssets, { timeout: 1500 });
    } else {
        window.setTimeout(scheduleBackgroundAssets, 300);
    }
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
}

function showWelcome() {
    const welcome = document.getElementById('welcome');
    const seal = welcome.querySelector('.welcome-seal');
    const counter = document.getElementById('welcome-count');
    const main = document.querySelector('main');
    const root = document.documentElement;
    const captureViewport = () => {
        const visual = window.visualViewport;
        if (visual && Math.abs(visual.scale - 1) > .01) return;
        if (document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')) return;
        const width = Math.round(visual?.width || root.clientWidth || window.innerWidth);
        const height = Math.round(visual?.height || window.innerHeight);
        root.style.setProperty('--device-width', `${screen.width}px`);
        root.style.setProperty('--device-height', `${screen.height}px`);
        root.style.setProperty('--viewport-width', `${width}px`);
        root.style.setProperty('--viewport-height', `${height}px`);
        root.style.setProperty('--device-pixel-ratio', String(window.devicePixelRatio || 1));
    };
    captureViewport();
    if (screen.orientation?.addEventListener) {
        screen.orientation.addEventListener('change', captureViewport);
    } else {
        window.addEventListener('orientationchange', captureViewport);
    }
    welcome.hidden = false;
    seal.hidden = true;
    main.inert = true;
    document.documentElement.classList.add('is-loading');

    return {
        fontReady() { seal.hidden = false; },
        progress(value) {
            const progress = Math.max(0, Math.min(1, value));
            counter.textContent = Math.floor(progress * 100) + '%';
            welcome.style.setProperty('--progress', progress);
        },
        finish() {
            welcome.classList.add('is-finished');
            main.inert = false;
            document.documentElement.classList.remove('is-loading');
            window.setTimeout(() => { welcome.hidden = true; }, reducedMotion.matches ? 0 : 450);
        }
    };
}

function setUpOpeningScreens() {
    const hero = document.getElementById('hero');
    const doorstep = document.getElementById('doorstep');
    const letter = document.getElementById('letter-room');
    const screens = document.querySelectorAll('main > header, main > section, .inside > section, .inside > footer');
    history.scrollRestoration = 'manual';
    history.replaceState(null, '', window.location.pathname + window.location.search);
    window.scrollTo(0, 0);
    let active = hero;
    let touchOrigin = null;
    let transitioning = false;

    document.addEventListener('touchstart', event => {
        if (!active || event.touches.length !== 1) {
            touchOrigin = null;
            return;
        }
        const touch = event.touches[0];
        touchOrigin = { x: touch.clientX, y: touch.clientY };
    }, { passive: true });
    document.addEventListener('touchmove', event => {
        if (!event.cancelable || !active || !touchOrigin || event.touches.length !== 1) return;
        const touch = event.touches[0];
        const dx = touch.clientX - touchOrigin.x;
        const dy = touch.clientY - touchOrigin.y;
        if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) event.preventDefault();
    }, { passive: false });
    for (const eventName of ['touchend', 'touchcancel']) {
        document.addEventListener(eventName, () => { touchOrigin = null; }, { passive: true });
    }

    function applyLock() {
        document.documentElement.classList.toggle('is-opening-screen-locked', Boolean(active));
        for (const screen of screens) screen.inert = Boolean(active && screen !== active);
    }

    function advance(from, next) {
        if (active !== from || transitioning) return false;
        transitioning = true;
        active = next;
        applyLock();
        history.replaceState(null, '', '#' + next.id);
        next.scrollIntoView({
            block: 'start',
            behavior: reducedMotion.matches ? 'instant' : 'smooth'
        });
        window.setTimeout(() => { transitioning = false; }, reducedMotion.matches ? 0 : 800);
        return true;
    }
    advance.unlock = screen => {
        if (active !== screen) return;
        active = null;
        applyLock();
    };

    if (active) applyLock();

    hero.querySelector('a[href="#doorstep"]').addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        if (!advance(hero, doorstep)) return;
        event.preventDefault();
        document.getElementById('door').focus({ preventScroll: true });
    });
    return advance;
}

function setUpDoor(advanceOpeningScreen) {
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
        const hadFocus = document.activeElement === door;
        advanceOpeningScreen(door.closest('#doorstep'), invitation);
        door.disabled = true;
        if (hadFocus) invitationButton.focus({ preventScroll: true });
    }

    door.addEventListener('click', openDoor);
}

function setUpInvitation(advanceOpeningScreen) {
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
        advanceOpeningScreen.unlock(envelope.closest('#letter-room'));
        if (document.activeElement === button) heading.focus({ preventScroll: true });
        button.hidden = true;
        envelope.classList.add('is-read');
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

function setUpHorizontalSwipe(surface, onSwipe) {
    let start;
    surface.addEventListener('pointerdown', event => {
        if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
        start = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }, { passive: true });

    window.addEventListener('pointerup', event => {
        if (!start || event.pointerId !== start.id) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        start = undefined;
        if (Math.abs(dx) >= 38 && Math.abs(dx) >= Math.abs(dy) * 1.25) onSwipe(dx < 0 ? 1 : -1);
    }, { passive: true });

    window.addEventListener('pointercancel', event => {
        if (start?.id === event.pointerId) start = undefined;
    }, { passive: true });
}

function setUpOutfitPreview(deck, wasSwiped, selectCard) {
    const preview = document.getElementById('outfit-preview');
    const close = document.getElementById('close-outfit-preview');
    const image = close.querySelector('img');
    let activeCard;
    let restBox;
    let closing = false;

    let suppressCloseUntil = 0;

    function showPhoto(card) {
        const photo = card.querySelector('img');
        activeCard = card;
        image.src = photo.currentSrc || photo.src;
        image.alt = photo.alt;
        image.style.objectPosition = getComputedStyle(photo).objectPosition;
    }

    function movePreview(step) {
        if (!preview.open || closing) return;
        const cards = [...deck.querySelectorAll('.outfit-card-button')];
        if (cards.length < 2) return;
        const index = (cards.indexOf(activeCard) + step + cards.length) % cards.length;
        const card = cards[index];

        selectCard(card.closest('li'));
        showPhoto(card);
        if (!reducedMotion.matches) {
            image.getAnimations().forEach(animation => animation.cancel());
            image.animate([
                { transform: 'translateX(' + step * 6 + '%)', opacity: .35 },
                { transform: 'none', opacity: 1 }
            ], { duration: 200, easing: 'ease-out' });
        }
    }

    setUpHorizontalSwipe(close, step => {
        if (!preview.open) return;
        suppressCloseUntil = performance.now() + 450;
        movePreview(step);
    });
    preview.addEventListener('keydown', event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        movePreview(event.key === 'ArrowRight' ? 1 : -1);
    });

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

    close.addEventListener('click', () => {
        if (performance.now() >= suppressCloseUntil) closePreview();
    });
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
            const start = button.getBoundingClientRect();
            suppressCloseUntil = 0;
            showPhoto(button);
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

    setUpOutfitPreview(deck, () => performance.now() < suppressCardClickUntil, card => {
        if (order.length < 3) return;
        current = order.indexOf(card);
        showCards();
    });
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

    setUpHorizontalSwipe(deck, step => {
        suppressCardClickUntil = performance.now() + 450;
        move(step);
    });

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

function setUpKitchen() {
    const sign = document.getElementById('kitchen-menu-sign');
    const dialog = document.getElementById('kitchen-menu-dialog');
    const preview = sign.querySelector('.kitchen-menu-preview');
    const dishes = document.querySelector('.kitchen-dishes');
    const drinks = document.querySelector('.kitchen-drinks');
    const dishInputs = [...dialog.querySelectorAll('input[name="hotDish"]')];
    const drinkInputs = [...dialog.querySelectorAll('input[name=drink]')];
    const title = document.createElement('strong');
    title.textContent = dialog.querySelector('h2').textContent;
    preview.append(title);

    for (const fieldset of dialog.querySelectorAll('fieldset')) {
        const heading = document.createElement('b');
        const list = document.createElement('span');
        heading.textContent = fieldset.querySelector('legend').textContent;
        list.textContent = [...fieldset.querySelectorAll('label')].map(label => label.textContent.trim()).join(' · ');
        preview.append(heading, list);
    }

    const allergy = dialog.querySelector('#allergy');
    const allergyNote = document.createElement('span');
    allergyNote.className = 'kitchen-menu-allergy';
    const syncAllergy = () => {
        const value = allergy.value.trim();
        allergyNote.hidden = !value;
        allergyNote.textContent = value ? 'есть аллергия на ' + value : '';
    };
    syncAllergy();
    allergy.addEventListener('input', syncAllergy);
    preview.append(allergyNote);

    sign.hidden = false;
    document.getElementById('kitchen-scene-tip').hidden = false;
    sign.addEventListener('click', () => dialog.showModal());
    dialog.querySelector('.kitchen-menu-close').addEventListener('click', () => dialog.close());
    dialog.querySelector('#kitchen-confirm').addEventListener('click', () => dialog.close());

    const dishButtons = dishInputs.map(input => addKitchenItem(input, dishes));
    const syncDishes = () => dishInputs.forEach((input, i) => {
        dishButtons[i].setAttribute('aria-pressed', String(input.checked));
    });
    syncDishes();
    for (const input of dishInputs) input.addEventListener('change', syncDishes);
    for (const input of drinkInputs) {
        const button = addKitchenItem(input, drinks);
        const sync = () => button.setAttribute('aria-pressed', String(input.checked));
        input.addEventListener('change', sync);
        sync();
    }
}

function addKitchenItem(input, collection) {
    const label = input.labels[0].textContent.trim();
    const button = document.createElement('button');
    const image = document.createElement('img');
    const tag = document.createElement('span');

    button.type = 'button';
    button.className = 'kitchen-pick';
    button.setAttribute('aria-label', label);
    image.src = 'assets/kitchen-item-' + input.dataset.item + '.png';
    image.alt = '';
    tag.className = 'kitchen-item-tag';
    tag.textContent = input.dataset.tableLabel || label;
    button.append(image, tag);
    collection.append(button);

    button.addEventListener('click', () => input.click());
    return button;
}

function setUpGiftsDrawer() {
    const drawer = document.getElementById('gifts-drawer');

    drawer.hidden = false;
    drawer.addEventListener('click', () => {
        const open = drawer.getAttribute('aria-expanded') === 'true';
        drawer.setAttribute('aria-expanded', String(!open));
        drawer.setAttribute(
            'aria-label',
            open
                ? '\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u044f\u0449\u0438\u043a \u0441 \u043a\u043e\u0442\u043e\u043c'
                : '\u0417\u0430\u043a\u0440\u044b\u0442\u044c \u044f\u0449\u0438\u043a'
        );
    });
}

function setUpGuestForm() {
    const binding = document.getElementById('guest-book-binding');
    const cover = document.getElementById('guest-book-cover');
    const title = document.getElementById('rsvp-title');
    const form = document.getElementById('guest-form');
    const name = document.getElementById('guest-name');
    const nameError = document.getElementById('guest-name-error');
    const visit = form.querySelector('input[name="visit"]');
    const visitError = document.getElementById('guest-visit-error');

    binding.hidden = false;
    form.noValidate = true;

    cover.addEventListener('click', async () => {
        cover.setAttribute('aria-expanded', 'true');
        binding.classList.add('is-opening');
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
            'Горячее: ' + (fields.get('hotDish') || 'Не указано')
        ].join('\n');
        const url = new URL('https://t.me/share/url');
        url.searchParams.set('url', 'https://wedding-vasya-masya.ru/');
        url.searchParams.set('text', message);

        window.open(url.href, '_blank', 'noopener');
    });
}

const loadingScreen = showWelcome();
setUpAssetPreloading(() => loadingScreen.fontReady(), value => loadingScreen.progress(value))
    .then(() => {
        loadingScreen.finish();
        setUpBackgroundMusic();
    });
setUpFireworks();
const advanceOpeningScreen = setUpOpeningScreens();
setUpDoor(advanceOpeningScreen);
setUpInvitation(advanceOpeningScreen);
setUpScreenScrolling();
setUpRouteArrival();
setUpScheduleTrail();
setUpOutfitDeck();
setUpKitchen();
setUpGuestForm();
setUpGiftsDrawer();
