/* Intro animation: dot -> "!" -> tumbling letters -> scramble to PORTFOLIO -> particle portrait.
   Pure canvas, no libraries. Usage: HSIntro.start(canvas, { onDone }) */
(() => {
  "use strict";

  const NAME = "HARI";              // tumbles in; the "I" is formed by the "!" bar
  const WORD = "PORTFOLIO";         // what the name scrambles into
  const SUB_A = "AI / ML";
  const SUB_B = "Engineer";
  const IMG = "assets/img/hari-suit-bw.webp";
  const FONT = '900 {s}px Inter, "Space Grotesk", Arial, sans-serif';

  // Timeline (seconds)
  const T = {
    drop: 0.0, bounceEnd: 1.0, bar: 1.0, barEnd: 1.45,
    letters: 1.55, lettersEnd: 2.7,
    hold: 3.0,
    scramble: 3.2, scrambleEnd: 4.3,
    dock: 4.4, dockEnd: 5.2,
    dust: 5.0, form: 5.4, formEnd: 7.8,
    end: 8.1
  };

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeBack = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const rnd = (a, b) => a + Math.random() * (b - a);

  function start(canvas, opts = {}) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const small = matchMedia("(max-width: 760px)").matches;
    let W = 0, H = 0, dpr = 1;
    let raf = 0, t0 = 0, stopped = false;
    let particles = null, pImg = null, asciiFont = 9;
    let nameSize = 0, finalSize = 0;

    /* ---------- sizing ---------- */
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // font sizes: final word fills ~92% of the width; the name phase is ~58% of that.
      ctx.font = FONT.replace("{s}", 100);
      const ww = ctx.measureText(WORD).width / 100;
      finalSize = Math.min((W * (small ? 0.94 : 0.9)) / ww, H * 0.42);
      nameSize = finalSize * 0.62;
      if (pImg) buildAscii();
    }

    const fontAt = s => FONT.replace("{s}", s);
    function textW(str, size) { ctx.font = fontAt(size); return ctx.measureText(str).width; }

    function chromeFill(y, size) {
      const g = ctx.createLinearGradient(0, y - size * 0.75, 0, y);
      g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#8f949c");
      return g;
    }

    /* ---------- digit / ASCII portrait ---------- */
    // light -> dense. Mostly numbers, so the portrait reads as a field of digits.
    const RAMP = " .:1742395680";
    function buildAscii() {
      const ph = H * (small ? 0.80 : 1.12);
      const pw = ph * (pImg.width / pImg.height);
      const fs = clamp(ph / (small ? 100 : 112), small ? 5.5 : 6, 12);
      const cw = fs * 0.62, chh = fs * 1.0;
      const cols = Math.max(20, Math.round(pw / cw)), rows = Math.max(20, Math.round(ph / chh));
      const ox = (W - cols * cw) / 2, oy = small ? H - rows * chh : H * 0.0;
      const off = document.createElement("canvas");
      off.width = cols; off.height = rows;
      const o = off.getContext("2d", { willReadFrequently: true });
      o.drawImage(pImg, 0, 0, cols, rows);                 // averaging = free downsample
      const data = o.getImageData(0, 0, cols, rows).data;
      const list = [];
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const v = clamp((data[(y * cols + x) * 4] / 255 - 0.08) / 0.88);   // skin lands mid-ramp, so shadows carve out the features
          const lvl = Math.round(Math.pow(v, 1.15) * (RAMP.length - 1));
          if (lvl < 1) continue;
          const px = ox + x * cw, py = oy + y * chh;
          list.push({
            x: px, y: py, v, ch: RAMP[lvl],
            d: Math.hypot(px - W / 2, py - (oy + rows * chh * 0.32)) / (rows * chh * 0.9) + rnd(0, 0.2),
            ph: rnd(0, 6.28)
          });
        }
      }
      particles = list; asciiFont = fs;
    }

    // ambient dust that exists before the portrait forms
    const dust = Array.from({ length: small ? 260 : 650 }, () => ({ x: Math.random(), y: Math.random(), v: rnd(0.2, 0.7), s: rnd(0.6, 1.3) }));

    /* ---------- scramble states ---------- */
    const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    function scrambleText(p) {
      // Replace letters left -> right, with a short flicker on the letter being changed, then grow to 9 chars.
      const cur = NAME.split("");
      const steps = WORD.length;
      const f = p * steps;
      const idx = Math.floor(f), frac = f - idx;
      const out = [];
      for (let i = 0; i < Math.max(cur.length, WORD.length); i++) {
        if (i < idx) out.push(WORD[i]);
        else if (i === idx && idx < steps) out.push(frac < 0.55 ? ALPHA[(i * 7 + Math.floor(frac * 40)) % 26] : WORD[i]);
        else if (i < cur.length) out.push(cur[i]);
      }
      return out.join("");
    }

    /* ---------- drawing ---------- */
    function glow(cx, cy, r, a) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    function drawLetter(ch, cx, baseY, size, rot, alpha, scale = 1) {
      if (alpha <= 0) return;
      ctx.save();
      ctx.translate(cx, baseY - size * 0.36);
      ctx.rotate(rot); ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;
      ctx.font = fontAt(size);
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.fillStyle = chromeFill(size * 0.36, size);
      ctx.fillText(ch, 0, size * 0.36);
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    function drawWord(str, size, cx, baseY, rise = 1) {
      ctx.font = fontAt(size);
      const w = ctx.measureText(str).width;
      let x = cx - w / 2;
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      ctx.fillStyle = chromeFill(baseY, size);
      ctx.globalAlpha = rise;
      ctx.fillText(str, x, baseY);
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      if (stopped) return;
      if (!t0) t0 = now;
      const t = (now - t0) / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
      // soft centre vignette, like the reference
      glow(W / 2, H * 0.48, Math.max(W, H) * 0.5, 0.045);

      const midY = H * 0.5;
      const dockP = easeInOut(prog(t, T.dock, T.dockEnd));
      const size = lerp(nameSize, finalSize, dockP);
      const baseY = lerp(midY + nameSize * 0.36, H - finalSize * 0.34 - (small ? 64 : 76), dockP);

      // ----- phase 1-2: dot + "!" + tumbling letters (name) -----
      const nameStr = t < T.scramble ? NAME : scrambleText(prog(t, T.scramble, T.scrambleEnd));
      const phase3 = t >= T.scramble;

      // slot geometry for the NAME (used for letter targets and the "!" x-position)
      ctx.font = fontAt(nameSize);
      const nameW = ctx.measureText(NAME).width;
      const slots = []; let acc = W / 2 - nameW / 2;
      for (const ch of NAME) { const w = ctx.measureText(ch).width; slots.push({ ch, x: acc + w / 2, w }); acc += w; }
      const iIdx = NAME.indexOf("I");
      const bangX = lerp(W / 2, slots[iIdx].x, easeInOut(prog(t, T.letters - 0.1, T.letters + 0.8)));
      const capH = nameSize * 0.72;
      const dotR = Math.max(5, nameSize * 0.055);
      const dotRest = baseY;                       // dot rests on the baseline
      const barTop = baseY - capH;
      const barW = Math.max(6, nameSize * 0.12);

      if (t < T.hold) {
        // dot drop + bounce
        const dp = prog(t, T.drop, T.bounceEnd);
        let dy;
        if (dp < 0.62) dy = lerp(-dotR * 2, dotRest, Math.pow(dp / 0.62, 2));
        else if (dp < 0.84) { const k = (dp - 0.62) / 0.22; dy = dotRest - Math.sin(k * Math.PI) * nameSize * 0.32; }
        else { const k = (dp - 0.84) / 0.16; dy = dotRest - Math.sin(k * Math.PI) * nameSize * 0.06; }
        if (t < T.bounceEnd) glow(bangX, dy, nameSize * 0.8, 0.12 * dp);
        // squash on impact
        const sq = dp > 0.6 && dp < 0.7 ? 1 + (1 - Math.abs((dp - 0.65) / 0.05)) * 0.25 : 1;
        ctx.globalAlpha = 1 - prog(t, T.lettersEnd - 0.1, T.hold);
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.ellipse(bangX, dy, dotR * (sq > 1 ? sq : 1), dotR / (sq > 1 ? sq : 1), 0, 0, 6.283); ctx.fill();
        ctx.globalAlpha = 1;
      }

      // bar grows downward from the top into place (forms the "!" and later the I)
      const bp = easeOut(prog(t, T.bar, T.barEnd));
      const lettersStarted = t >= T.letters;
      if (!phase3 && bp > 0) {
        const bh = (capH - dotR * 3.4) * bp;
        const by = barTop;
        const g = ctx.createLinearGradient(0, by, 0, by + capH);
        g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#8f949c");
        ctx.fillStyle = g;
        ctx.fillRect(bangX - barW / 2, by, barW, bh);
      }

      // the other letters tumble out of the "!" position
      if (!phase3) {
        const total = NAME.length - 1;
        let order = 0;
        for (let i = 0; i < slots.length; i++) {
          if (i === iIdx) continue;
          // spread: letters closest to the "!" come out first, alternating sides
          const delay = (Math.abs(i - iIdx) - 1) * 0.16 + (i < iIdx ? 0 : 0.07);
          const p = prog(t, T.letters + delay, T.letters + delay + 0.75);
          if (p <= 0) { order++; continue; }
          const e = easeBack(p);
          const seed = (i * 97) % 13;
          const startX = bangX + (seed - 6) * 3, startY = baseY - capH * 0.9 - (seed % 5) * 10;
          const x = lerp(startX, slots[i].x, easeOut(p));
          const y = lerp(startY, baseY, e);
          const rot = lerp(((seed % 2 ? 1 : -1) * (2.2 + seed * 0.12)), 0, easeOut(p));
          drawLetter(slots[i].ch, x, y, nameSize, rot, clamp(p * 3), lerp(0.4, 1, easeOut(p)));
          order++;
        }
        // the dot fades once the word is complete, the bar becomes the "I" stem
        const finish = prog(t, T.lettersEnd, T.hold);
        if (finish > 0 && t >= T.lettersEnd) {
          // cross-fade: draw the real "I" glyph over the bar, hide the dot
          drawLetter("I", slots[iIdx].x, baseY, nameSize, 0, easeOut(finish));
        }
      }

      // ----- phase 3: scramble + dock -----

      // ----- subtitle row -----
      const subP = prog(t, T.dockEnd - 0.2, T.dockEnd + 0.5);
      if (subP > 0) {
        const sy = baseY + finalSize * 0.16 + (small ? 22 : 30);
        const wordW = textW(WORD, finalSize);
        const sx = (W - wordW) / 2;
        const fs = small ? 13 : Math.max(14, W * 0.0105);
        ctx.globalAlpha = easeOut(subP);
        ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
        ctx.font = `700 ${fs}px Inter, Arial, sans-serif`; ctx.fillStyle = "#fff";
        ctx.fillText(SUB_A, sx, sy);
        const wA = ctx.measureText(SUB_A + " ").width;
        ctx.font = `italic 400 ${fs}px Inter, Arial, sans-serif`; ctx.fillStyle = "#c9ccd3";
        ctx.fillText(SUB_B, sx + wA, sy);
        ctx.font = `500 ${fs * 0.85}px "DM Mono", monospace`; ctx.fillStyle = "#8d9097";
        ctx.textAlign = "right";
        if (!small) ctx.fillText("CONTACT ↗", sx + wordW, sy);
        ctx.globalAlpha = 1;
      }

      // ----- ambient dust + portrait particles -----
      const dustP = easeOut(prog(t, T.dust, T.dust + 0.9));
      if (dustP > 0) {
        ctx.fillStyle = "#fff";
        for (const d of dust) {
          ctx.globalAlpha = dustP * d.v * 0.5;
          const dx = d.x * W + Math.sin(t * 0.6 + d.y * 9) * 3, dy = d.y * H + Math.cos(t * 0.5 + d.x * 9) * 3;
          ctx.fillRect(dx, dy, d.s, d.s);
        }
        ctx.globalAlpha = 1;
      }

      if (particles && t >= T.form - 0.3) {
        const fp = prog(t, T.form, T.formEnd);
        ctx.font = `600 ${asciiFont}px "DM Mono", ui-monospace, Menlo, Consolas, monospace`;
        ctx.textAlign = "left"; ctx.textBaseline = "top";
        const tick = Math.floor(t * 14);
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const local = clamp((fp * 1.5 - p.d * 0.55) / 0.55);
          if (local <= 0) continue;
          let chr = p.ch;
          if (local < 1) chr = ((i * 7 + tick * 13) % 5 < 2) ? "0" : "1";          // binary flicker, then the real digit
          else if (((i * 29 + Math.floor(t * 6) * 11) % 211) === 0) chr = (i & 1) ? "0" : "1"; // occasional live bit
          const tw = local < 1 ? 1 : 0.88 + 0.12 * Math.sin(t * 2.2 + p.ph);
          const a = clamp(local * (0.55 + p.v * 0.7) * tw);
          const c = 205 + Math.round(p.v * 50);
          ctx.fillStyle = `rgba(${c - 10},${c - 2},${c + 8},${a})`;
          ctx.fillText(chr, p.x, p.y);
        }
      }

      // the word stays in front of the portrait, as in the reference
      if (phase3) drawWord(nameStr, size, W / 2, baseY);

      if (t >= T.end) { finish(); return; }
      raf = requestAnimationFrame(frame);
    }

    function finish() {
      if (stopped) return;
      stopped = true; cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      opts.onDone && opts.onDone();
    }

    function skip() { finish(); }

    /* ---------- boot ---------- */
    resize();
    window.addEventListener("resize", resize);
    const img = new Image();
    img.onload = () => { pImg = img; try { buildAscii(); } catch (e) { console.warn("Intro portrait skipped:", e); } };
    img.src = window.HS_PORTRAIT || IMG;
    // make sure the display font is ready before the first frame (falls back after 1.2s)
    const fontReady = (document.fonts && document.fonts.load)
      ? Promise.race([document.fonts.load(fontAt(100), "PORTFOLIO"), new Promise(r => setTimeout(r, 1200))])
      : Promise.resolve();
    fontReady.then(() => { resize(); raf = requestAnimationFrame(frame); });

    return { skip, duration: T.end };
  }

  window.HSIntro = { start };
})();
