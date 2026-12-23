/* global gsap, ScrollTrigger, Lenis, World */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 760px), (max-height: 520px)').matches;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  /* ---------- Smooth scroll: one clock for Lenis, GSAP and ScrollTrigger ---------- */
  let lenis = null;
  if (!calm) {
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 }); // touch stays native
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  /* ---------- Chapters: scroll position -> chapter number, e.g. 3.5 is halfway from the 4th to the 5th ---------- */
  const chapters = $$('main > .ch');
  let anchors = [];
  const measure = () => {
    anchors = chapters.map((c) => c.offsetTop + Math.max(0, Math.min(c.offsetHeight - innerHeight, innerHeight * 0.4) / 2));
  };
  const chapterAt = (y) => {
    const n = anchors.length - 1;
    if (y >= anchors[n]) return n + Math.min(1, (y - anchors[n]) / innerHeight);
    let i = 0;
    while (i < n - 1 && y >= anchors[i + 1]) i++;
    return i + Math.min(1, Math.max(0, (y - anchors[i]) / (anchors[i + 1] - anchors[i])));
  };
  // words arrive as their place arrives, and leave again when you walk back
  const portrait = matchMedia('(orientation: portrait)');
  const inPlace = (c) => portrait.matches && !c.classList.contains('rsvp');
  chapters.forEach((c) => ScrollTrigger.create({
    // on phones the words fade in and out where they stand, so they never slide across the scenery
    trigger: c, start: () => (inPlace(c) ? 'top 10%' : 'top 62%'), end: () => (inPlace(c) ? 'bottom 94%' : 'bottom 30%'),
    onToggle: (s) => c.classList.toggle('on', s.isActive),
  }));
  ScrollTrigger.addEventListener('refresh', measure);

  /* ---------- The temple ---------- */
  const canvas = $('#world');
  let world = null;
  let shown = 0;
  const noWorld = () => { world = null; root.classList.add('no-world'); };
  const frame = (time, dt) => {
    if (!world) return;
    let t = chapterAt(scrollY);
    if (calm) t = Math.round(t);
    shown = calm ? t : shown + (t - shown) * Math.min(1, (dt / 1000) * 5);
    world.render(shown, time, Math.min(dt / 1000, 0.25));
  };

  /* ---------- Opening: tap, and the light runs from the lamp to the whole temple ---------- */
  const intro = $('#intro');
  const page = $('#page');
  let opened = false;
  const finish = () => {
    intro.remove();
    // unlocking restyles the whole page, so it waits until nothing is moving
    page.inert = false;
    root.classList.remove('is-sealed');
    root.classList.add('is-open');
    scrollTo(0, 0);
    lenis?.start();
    ScrollTrigger.refresh();
    $('#names').focus({ preventScroll: true });
  };
  const open = (skip) => {
    if (opened) return;
    opened = true;
    const lit = { wave: 320, sky: 1, intro: 1 };
    if (!world || calm || skip) {
      if (world) Object.assign(world.state, lit);
      gsap.to(intro, { autoAlpha: 0, duration: calm ? 0 : 0.5, onComplete: finish });
      return;
    }
    gsap.timeline({ onComplete: finish })
      .to(intro, { autoAlpha: 0, duration: 0.5 }, 0)
      .to(world.state, { wave: 9, duration: 0.7, ease: 'power2.out' }, 0) // the lamp flares
      .to(world.state, { wave: 70, duration: 2.6, ease: 'power1.in' }, 0.7) // then lamp after lamp
      .to(world.state, { wave: 320, duration: 1.4, ease: 'power2.in' }, 3.3)
      .to(world.state, { intro: 1, duration: 3.8, ease: 'power2.inOut' }, 0.4)
      .to(world.state, { sky: 1, duration: 3, ease: 'power1.inOut' }, 1.4);
  };
  root.classList.add('is-sealed');
  page.inert = true;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  $('#skip').addEventListener('click', () => open(true));
  const ready = () => {
    setTimeout(() => open(false), 400); // no tap needed: the lamps light themselves
  };
  // building the temple freezes the page for a moment, so put the still picture on screen first
  const poster = new Image();
  poster.src = `assets/img/poster-${matchMedia('(orientation: portrait)').matches ? 'tall' : 'wide'}.jpg`;
  poster.decode().catch(() => {}).then(() => requestAnimationFrame(() => setTimeout(() => {
    try {
      world = World.createWorld(canvas, { small, calm });
      world.state.wave = 4.6;
      canvas.addEventListener('webglcontextlost', noWorld);
      addEventListener('resize', () => { world?.resize(); measure(); });
      gsap.ticker.add(frame);
      if (matchMedia('(pointer: fine)').matches && !calm) addEventListener('pointermove', (e) => { if (world) { world.state.mx = (e.clientX / innerWidth) * 2 - 1; world.state.my = (e.clientY / innerHeight) * 2 - 1; } });
      window.temple = world; // for the checks
    } catch (err) {
      console.warn('3D unavailable', err);
      noWorld();
    }
    measure();
    // wait for the shaders and textures, but never hold the invitation back for ever
    Promise.race([world?.ready, new Promise((r) => setTimeout(r, 20000))]).catch(() => {}).then(ready);
  }, 60)));

  /* ---------- Music: nothing is downloaded or played until it is tapped ---------- */
  const musicBtn = $('#music');
  const audio = $('#raga');
  let fade;
  const setMusic = (on) => {
    musicBtn.setAttribute('aria-pressed', String(on));
    musicBtn.setAttribute('aria-label', on ? 'Turn music off' : 'Turn music on');
  };
  const fadeTo = (volume, done) => {
    fade?.kill();
    fade = gsap.to(audio, { volume, duration: 0.9, ease: 'none', onComplete: done });
  };
  musicBtn.addEventListener('click', async () => {
    if (musicBtn.getAttribute('aria-pressed') === 'true') {
      setMusic(false);
      fadeTo(0, () => audio.pause());
      return;
    }
    setMusic(true);
    try {
      if (audio.paused) audio.volume = 0;
      await audio.play();
      if (musicBtn.getAttribute('aria-pressed') === 'true') fadeTo(0.55);
    } catch {
      setMusic(false);
    }
  });
  let resume = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { resume = !audio.paused; audio.pause(); }
    else if (resume && musicBtn.getAttribute('aria-pressed') === 'true') audio.play().catch(() => setMusic(false));
  });

  /* ---------- Countdown ---------- */
  const until = (now, then) => {
    const s = Math.max(0, Math.floor((then - now) / 1000));
    return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
  };
  console.assert(JSON.stringify(until(0, 90061000)) === '{"days":1,"hours":1,"minutes":1,"seconds":1}', 'countdown maths');
  const when = Date.parse('2027-12-12T07:30:00+05:30');
  const cells = $$('[data-unit]');
  const tick = () => {
    const left = until(Date.now(), when);
    cells.forEach((c) => {
      const v = String(left[c.dataset.unit]).padStart(2, '0');
      if (c.textContent !== v) c.textContent = v;
    });
  };
  tick();
  setInterval(tick, 1000);

  /* ---------- RSVP: demo only, nothing leaves the browser ---------- */
  const form = $('#rsvp-form');
  const thanks = $('#thanks');
  const extras = $('#attending-fields');
  const setError = (field, message) => {
    const out = $(`#${field}-error`);
    out.textContent = message;
    const input = form.elements[field];
    (input instanceof RadioNodeList ? [...input] : [input]).forEach((i) => i.setAttribute('aria-invalid', String(!!message)));
  };
  form.addEventListener('change', (e) => {
    if (e.target.name === 'attending') {
      extras.hidden = e.target.value === 'no';
      extras.disabled = extras.hidden;
      setError('attending', '');
      ScrollTrigger.refresh();
    }
    if (e.target.name === 'events') setError('events', '');
  });
  form.elements.name.addEventListener('input', () => setError('name', ''));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const name = data.get('name').trim();
    const attending = data.get('attending');
    setError('name', name ? '' : 'Please tell us your name.');
    setError('attending', attending ? '' : 'Please choose one.');
    setError('events', attending === 'yes' && !data.getAll('events').length ? 'Please choose at least one ceremony.' : '');
    const bad = $('[aria-invalid="true"]', form);
    if (bad) { bad.focus(); return; }
    $('#thanks-title').textContent = attending === 'yes' ? `Thank you, ${name}` : `We will miss you, ${name}`;
    $('#thanks-text').textContent = attending === 'yes'
      ? 'A leaf will be set for you. We look forward to seeing you in Thanjavur.'
      : 'Thank you for letting us know. You will be in our thoughts on the day.';
    form.hidden = true;
    thanks.hidden = false;
    thanks.focus({ preventScroll: true });
    ScrollTrigger.refresh();
    if (!calm) gsap.from(thanks.children, { y: 24, autoAlpha: 0, stagger: 0.12 });
    const y = thanks.getBoundingClientRect().top + scrollY - innerHeight * 0.25;
    if (lenis) lenis.scrollTo(y); else scrollTo(0, y);
  });
  $('#edit-rsvp').addEventListener('click', () => {
    thanks.hidden = true;
    form.hidden = false;
    form.elements.name.focus();
    ScrollTrigger.refresh();
  });

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
})();
