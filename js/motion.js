/* Bewegungsgrafik für Menü und HUD (GSAP): Federn, Text Buchstabe für Buchstabe, gestaffelte Einblendungen.
   Fällt still auf normales Verhalten zurück, wenn GSAP fehlt. */
const Motion = (() => {
  const G = window.gsap;
  const ok = !!G;
  const split = el => {
    const t = el.textContent; el.textContent = '';
    el.setAttribute('aria-label', t);
    const chars = [];
    for (const w of t.split(/(\s+)/)) {
      if (/^\s+$/.test(w)) { el.append(w); continue; }
      const ws = document.createElement('span'); ws.style.cssText = 'display:inline-block;white-space:nowrap';
      for (const c of w) { const s = document.createElement('span'); s.textContent = c; s.style.display = 'inline-block'; ws.append(s); chars.push(s); }
      el.append(ws);
    }
    return chars;
  };

  /* Titelbild: Schriftzug fällt federnd herein, danach Untertitel, Text und Knöpfe nacheinander */
  const menuIntro = () => {
    if (!ok) return;
    const card = document.querySelector('#menu .card'), h1 = card.querySelector('h1');
    if (!h1.dataset.split) { h1.dataset.split = 1; h1._chars = split(h1); }
    const rest = [...card.children].filter(e => e !== h1 && !e.hidden);
    G.killTweensOf([h1._chars, rest]);
    const tl = G.timeline();
    tl.fromTo(h1._chars, { y: -70, rotationX: -90, opacity: 0, scale: .6 }, { y: 0, rotationX: 0, opacity: 1, scale: 1, duration: .9, ease: 'back.out(2.2)', stagger: .055 })
      .fromTo(rest, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .6, ease: 'power3.out', stagger: .09 }, '-=.45');
    const btns = card.querySelectorAll('.row button');
    tl.fromTo(btns, { scale: .6 }, { scale: 1, duration: .7, ease: 'elastic.out(1,.45)', stagger: .07 }, '-=.5');
    // Titel glüht sanft nach
    G.to(h1, { textShadow: '0 3px 0 #5a2a08,0 0 46px rgba(255,170,60,.65)', duration: 1.8, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: 1.2 });
  };

  /* Große Meldung in der Bildmitte: Buchstaben springen gestaffelt auf, dann blendet sie weich aus */
  let toastTl = null;
  const toast = (el, text, d) => {
    if (!ok) return false;
    if (toastTl) toastTl.kill();
    el.textContent = text; const chars = split(el);
    el.classList.add('on'); G.set(el, { opacity: 1 });
    toastTl = G.timeline()
      .fromTo(chars, { opacity: 0, y: 26, scale: .3, rotation: () => G.utils.random(-25, 25) },
        { opacity: 1, y: 0, scale: 1, rotation: 0, duration: .55, ease: 'back.out(3)', stagger: { each: .022, from: 'center' } })
      .to(chars, { opacity: 0, y: -18, duration: .4, ease: 'power2.in', stagger: { each: .012, from: 'edges' } }, `+=${Math.max(.6, d - .6)}`)
      .add(() => { el.classList.remove('on'); });
    return true;
  };

  /* Spielbeginn: Leisten, Karte und Knöpfe gleiten gestaffelt herein */
  const hudIntro = () => {
    if (!ok) return;
    const bars = document.querySelectorAll('#lp .bar, #rp .bar');
    G.fromTo(bars, { x: -80, opacity: 0 }, { x: 0, opacity: 1, duration: .6, ease: 'power3.out', stagger: .07, clearProps: 'x,opacity' });
    G.fromTo('#mini', { scale: 0, rotation: -120 }, { scale: 1, rotation: 0, duration: .9, ease: 'elastic.out(1,.5)', delay: .15, clearProps: 'transform' });
    G.fromTo('#sys', { scale: 0 }, { scale: 1, duration: .6, ease: 'back.out(2.5)', delay: .35, clearProps: 'transform' });
    pop('#tbtns .tb, #knob', .3);
  };
  const pop = (sel, delay = 0) => {
    if (!ok) return;
    G.fromTo(sel, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: .55, ease: 'back.out(2.4)', stagger: .06, delay, clearProps: 'transform,opacity' });
  };

  /* Fenster (Pause, Karte, Dialog, Meldung): weich auf- und zuspringen */
  const screen = (el, on) => {
    if (!ok || !on) return;
    const c = el.querySelector('.card') || el.firstElementChild || el;
    G.fromTo(el, { opacity: 0 }, { opacity: 1, duration: .25, ease: 'power1.out', clearProps: 'opacity' });
    G.fromTo(c, { scale: .86, y: 20 }, { scale: 1, y: 0, duration: .5, ease: 'back.out(1.8)', clearProps: 'transform' });
  };

  /* Jeder Knopf federt beim Antippen */
  if (ok) document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('.tb, .ib, button');
    if (!b) return;
    G.fromTo(b, { scale: .84 }, { scale: 1, duration: .55, ease: 'elastic.out(1.2,.4)', overwrite: true, clearProps: 'transform' });
  }, true);

  /* Ausgeklapptes Menü: Symbole fallen nacheinander heraus */
  const sysOpen = list => { if (ok && list.length) G.fromTo(list, { y: -16, scale: .4, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: .45, ease: 'back.out(2.6)', stagger: .05, clearProps: 'transform,opacity' }); };

  /* Leiste blitzt kurz auf (Schaden, Aufstieg) */
  const flash = el => { if (ok && el) G.fromTo(el, { filter: 'brightness(2.2)' }, { filter: 'brightness(1)', duration: .6, ease: 'power2.out', clearProps: 'filter' }); };

  if (ok && !document.getElementById('menu').hidden) requestAnimationFrame(menuIntro);
  return { ok, menuIntro, toast, hudIntro, pop, screen, sysOpen, flash };
})();
