/* The snow village along the bottom of the screen. Items are bought with coins. */
(function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const W = 1600, H = 240;
  const f = n => Math.round(n * 10) / 10;

  const groundY = x => 210 + 3.5 * Math.sin(x / 170) + 2 * Math.sin(x / 61 + 1.3);
  const hillY = x => 181 + 9 * Math.sin(x / 140 + 0.6) + 5 * Math.sin(x / 57);

  function rng(seed) {
    let s = seed;
    return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }

  function wave(fn, step = 10) {
    let d = `M0 ${f(fn(0))}`;
    for (let x = step; x <= W; x += step) d += `L${x} ${f(fn(x))}`;
    return d + `V${H}H0Z`;
  }

  /* ---------- backdrop ---------- */

  const PEAKS = [[0, 154], [70, 126], [130, 140], [240, 86], [330, 132], [400, 114], [500, 152], [610, 98], [690, 130], [800, 74], [900, 136], [980, 112], [1080, 144], [1190, 90], [1270, 128], [1370, 104], [1470, 142], [1550, 116], [1600, 130]];

  function mountains() {
    let d = `M${PEAKS[0][0]} ${PEAKS[0][1]}`;
    for (const [x, y] of PEAKS.slice(1)) d += `L${x} ${y}`;
    d += `V${H}H0Z`;
    let caps = '';
    for (let i = 1; i < PEAKS.length - 1; i += 2) {
      const [px, py] = PEAKS[i], [ax, ay] = PEAKS[i - 1], [bx, by] = PEAKS[i + 1];
      if (py > 119) continue;
      const t = 0.3;
      const L = [px + (ax - px) * t, py + (ay - py) * t];
      const R = [px + (bx - px) * t, py + (by - py) * t];
      const at = (u, dy) => [R[0] + (L[0] - R[0]) * u, R[1] + (L[1] - R[1]) * u + dy];
      const pts = [[px, py], R, at(0.25, -5), at(0.5, 3), at(0.75, -4), L];
      caps += `<path d="M${pts.map(p => f(p[0]) + ' ' + f(p[1])).join('L')}Z" class="mtn-cap"/>`;
    }
    return `<path d="${d}" class="mtn-far"/>${caps}`;
  }

  function treeline() {
    const r = rng(7);
    let d = '';
    for (let x = 8; x < W; x += 6 + r() * 14) {
      if (r() < 0.28) continue;
      const h = 8 + r() * 16, y = hillY(x) + 3, w = h * 0.36;
      d += `M${f(x)} ${f(y - h)}L${f(x + w)} ${f(y)}L${f(x - w)} ${f(y)}Z`;
    }
    return `<path d="${d}" class="treeline"/>`;
  }

  function backdrop() {
    return mountains() +
      `<path d="${wave(hillY)}" class="mtn-near"/>` +
      treeline() +
      `<path d="${wave(groundY)}" class="ground"/>` +
      `<path d="${wave(x => groundY(x) + 16 + 3 * Math.sin(x / 47))}" class="ground-shade"/>`;
  }

  const DEFS = `<defs>
    <radialGradient id="halo-warm"><stop offset="0" stop-color="#ffd98a" stop-opacity=".6"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
    <radialGradient id="halo-fire"><stop offset="0" stop-color="#ffa34d" stop-opacity=".65"/><stop offset="1" stop-color="#ff7a3d" stop-opacity="0"/></radialGradient>
    <radialGradient id="halo-red"><stop offset="0" stop-color="#ff5a4f" stop-opacity=".9"/><stop offset="1" stop-color="#ff5a4f" stop-opacity="0"/></radialGradient>
    <linearGradient id="aur-prev" x1="0" x2="1"><stop offset="0" stop-color="#5cf2b5" stop-opacity="0"/><stop offset=".3" stop-color="#5cf2b5"/><stop offset=".7" stop-color="#63c8ff"/><stop offset="1" stop-color="#b48cff" stop-opacity="0"/></linearGradient>
    <linearGradient id="meteor-prev" x1="0" x2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <filter id="tint-morning" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0  0 .92 0 0 0  0 0 .94 0 0  0 0 0 1 0"/></filter>
    <filter id="tint-evening" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".84 0 0 0 0  0 .7 0 0 0  0 0 .88 0 0  0 0 0 1 0"/></filter>
    <filter id="tint-night" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".42 0 0 0 0  0 .5 0 0 0  0 0 .74 0 0  0 0 0 1 0"/></filter>
  </defs>`;

  /* ---------- drawing helpers ---------- */

  function pine(x, h, color = '#2f5b4d') {
    const tw = Math.max(3, h * 0.07), th = h * 0.14;
    let s = `<rect x="${f(x - tw / 2)}" y="${f(-th)}" width="${f(tw)}" height="${f(th + 2)}" fill="#5b3b2a"/>`;
    for (let i = 0; i < 3; i++) {
      const top = -h + i * h * 0.24, bot = top + h * 0.44, hw = h * (0.18 + i * 0.075);
      s += `<path d="M${f(x)} ${f(top)}L${f(x + hw)} ${f(bot)}Q${f(x)} ${f(bot + h * 0.04)} ${f(x - hw)} ${f(bot)}Z" fill="${color}"/>`;
      const sh = (bot - top) * 0.42, sw = hw * 0.42;
      s += `<path d="M${f(x)} ${f(top)}L${f(x + sw)} ${f(top + sh)}Q${f(x + sw * 0.5)} ${f(top + sh * 0.8)} ${f(x + sw * 0.15)} ${f(top + sh * 1.05)}` +
        `Q${f(x - sw * 0.2)} ${f(top + sh * 0.75)} ${f(x - sw * 0.5)} ${f(top + sh)}L${f(x - sw)} ${f(top + sh)}Z" class="snow"/>`;
    }
    return s;
  }

  const mound = (rx, ry = 5, cx = 0) => `<ellipse cx="${cx}" cy="1" rx="${rx}" ry="${ry}" class="shade" opacity=".55"/>`;

  function star(cx, cy, r) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      pts.push(`${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)}`);
    }
    return `M${pts.join('L')}Z`;
  }

  /* ---------- items ---------- */
  // x: position along the ground. z: draw order. view: preview viewBox.

  const ITEMS = [
    {
      id: 'fence', name: 'Fence', price: 10, x: 1380, z: 0, view: '-92 -46 184 54',
      draw() {
        let s = mound(96, 6);
        s += `<rect x="-82" y="-27" width="164" height="5" rx="1.5" fill="#7a5a44"/><rect x="-82" y="-15" width="164" height="5" rx="1.5" fill="#7a5a44"/>`;
        s += `<rect x="-82" y="-30" width="164" height="3.5" rx="1.75" class="snow"/>`;
        for (const p of [-78, -52, -26, 0, 26, 52, 78]) {
          s += `<rect x="${p - 3.5}" y="-36" width="7" height="38" rx="1.5" fill="#6a4c39"/><ellipse cx="${p}" cy="-36" rx="5" ry="2.6" class="snow"/>`;
        }
        return { body: s };
      },
    },
    {
      id: 'sled', name: 'Sled', price: 15, x: 1062, z: 3, view: '-44 -28 92 34',
      draw() {
        const s = mound(40, 4) +
          `<path d="M-30 -3H24Q36 -3 36 -12Q36 -18 30 -17" fill="none" stroke="#3a3f4b" stroke-width="2.6" stroke-linecap="round"/>` +
          `<path d="M-20 -3V-9M0 -3V-9M18 -3V-9" stroke="#3a3f4b" stroke-width="2"/>` +
          `<rect x="-28" y="-15" width="54" height="7" rx="2.5" fill="#c0413b"/>` +
          `<path d="M-14 -15V-8M0 -15V-8M14 -15V-8" stroke="#9c2f2b" stroke-width="1.2"/>` +
          `<path d="M-26 -15Q-10 -19 6 -16Q14 -18 24 -15Z" class="snow"/>` +
          `<path d="M30 -17Q44 -10 41 0" fill="none" stroke="#c9a46a" stroke-width="1.4"/>`;
        return { body: s };
      },
    },
    {
      id: 'pines', name: 'Pine grove', price: 20, x: 165, z: 1, view: '-80 -112 160 118',
      draw() {
        return { body: mound(72, 6) + pine(-46, 72) + pine(42, 64, '#2b5547') + pine(0, 104) };
      },
    },
    {
      id: 'lamppost', name: 'Lamppost', price: 25, x: 452, z: 2, view: '-34 -128 68 134',
      draw() {
        const body = mound(18, 3.5) +
          `<rect x="-7" y="-7" width="14" height="7" rx="2" fill="#2b2f3a"/>` +
          `<rect x="-2.2" y="-90" width="4.4" height="84" fill="#2b2f3a"/>` +
          `<path d="M-10 -88H10L7 -92H-7Z" fill="#2b2f3a"/>` +
          `<path d="M-8 -92L8 -92L6 -110L-6 -110Z" class="lamp-glass"/>` +
          `<path d="M0 -92V-110" stroke="#2b2f3a" stroke-width="1.2"/>` +
          `<path d="M-9.5 -110H9.5L0 -118Z" fill="#2b2f3a"/>` +
          `<path d="M-8 -112Q0 -122 8 -112Q0 -114 -8 -112Z" class="snow"/>` +
          `<circle cx="0" cy="-120" r="2" fill="#2b2f3a"/>`;
        const lit = `<circle cx="0" cy="-101" r="48" fill="url(#halo-warm)"/>` +
          `<ellipse cx="0" cy="0" rx="44" ry="8" fill="url(#halo-warm)"/>` +
          `<path d="M-8 -92L8 -92L6 -110L-6 -110Z" fill="#ffe29a"/>` +
          `<path d="M0 -92V-110" stroke="#2b2f3a" stroke-width="1.2"/>`;
        return { body, lit };
      },
    },
    {
      id: 'snowman', name: 'Snowman', price: 30, x: 985, z: 3, view: '-42 -114 84 120',
      draw() {
        const s = mound(30, 5) +
          `<circle cx="0" cy="-22" r="23" class="snow"/>` +
          `<path d="M-22 -16A23 23 0 0 0 22 -16A26 18 0 0 1 -22 -16Z" class="shade" opacity=".6"/>` +
          `<circle cx="0" cy="-55" r="16.5" class="snow"/>` +
          `<path d="M-15.5 -50A16.5 16.5 0 0 0 15.5 -50A19 12 0 0 1 -15.5 -50Z" class="shade" opacity=".6"/>` +
          `<circle cx="0" cy="-81" r="12" class="snow"/>` +
          `<path d="M-15 -58L-34 -70M-28 -66L-32 -76M15 -58L33 -67M28 -64L37 -60" stroke="#5b3b2a" stroke-width="2" stroke-linecap="round" fill="none"/>` +
          `<path d="M-12 -71Q0 -66 12 -71L12 -66Q0 -61 -12 -66Z" fill="#c0413b"/>` +
          `<path d="M5 -67L9 -50L4 -50L1 -66Z" fill="#a83632"/>` +
          `<circle cx="0" cy="-58" r="1.7" fill="#23262e"/><circle cx="0" cy="-50" r="1.7" fill="#23262e"/><circle cx="0" cy="-30" r="1.9" fill="#23262e"/>` +
          `<circle cx="-4.2" cy="-84" r="1.6" fill="#23262e"/><circle cx="4.2" cy="-84" r="1.6" fill="#23262e"/>` +
          `<path d="M0 -80.5L11 -78.5L0 -77Z" fill="#e98a3a"/>` +
          `<circle cx="-4" cy="-75" r=".9" fill="#23262e"/><circle cx="0" cy="-74" r=".9" fill="#23262e"/><circle cx="4" cy="-75" r=".9" fill="#23262e"/>` +
          `<rect x="-11" y="-93" width="22" height="3.5" rx="1.5" fill="#23262e"/>` +
          `<rect x="-7.5" y="-108" width="15" height="16" rx="1.5" fill="#23262e"/>` +
          `<rect x="-7.5" y="-97" width="15" height="3" fill="#c0413b"/>`;
        return { body: s };
      },
    },
    {
      id: 'bonfire', name: 'Bonfire', price: 45, x: 762, z: 2, view: '-36 -54 72 60',
      draw() {
        let body = mound(30, 4);
        for (const [x, y] of [[-20, -2], [-10, 1], [2, 2], [14, 1], [22, -2]]) {
          body += `<ellipse cx="${x}" cy="${y}" rx="6.5" ry="4" fill="#7d8596"/>`;
        }
        body += `<rect x="-20" y="-10" width="40" height="7" rx="3" fill="#6a4630" transform="rotate(-14)"/>` +
          `<rect x="-20" y="-10" width="40" height="7" rx="3" fill="#7c5233" transform="rotate(14)"/>`;
        const flame = (x, s, d) => `<g class="flame" style="animation-delay:${d}s" transform="translate(${x} -6) scale(${s})">` +
          `<path d="M0 0C-14 -6 -12 -26 0 -46C12 -26 14 -6 0 0Z" fill="#f0743e"/>` +
          `<path d="M0 0C-8 -5 -8 -18 0 -31C8 -18 8 -5 0 0Z" fill="#ffb347"/>` +
          `<path d="M0 -1C-4 -4 -4 -10 0 -17C4 -10 4 -4 0 -1Z" fill="#ffe8a3"/></g>`;
        let fx = flame(-8, 0.55, 0.3) + flame(8, 0.6, 0.6) + flame(0, 0.85, 0);
        for (let i = 0; i < 4; i++) {
          fx += `<circle class="spark" cx="${-6 + i * 4}" cy="-30" r="1.1" fill="#ffd27a" style="animation-delay:${i * 0.55}s"/>`;
        }
        const lit = `<circle cx="0" cy="-22" r="74" fill="url(#halo-fire)"/><ellipse cx="0" cy="0" rx="60" ry="10" fill="url(#halo-fire)"/>`;
        return { body, fx, lit };
      },
    },
    {
      id: 'igloo', name: 'Igloo', price: 50, x: 300, z: 1, view: '-58 -52 124 58',
      draw() {
        const body = mound(68, 6, 6) +
          `<path d="M-50 0A50 46 0 0 1 50 0Z" class="snow"/>` +
          `<path d="M14 -43.8A50 46 0 0 1 50 0H38A40 40 0 0 0 14 -43.8Z" class="shade" opacity=".45"/>` +
          `<path d="M-47.5 -14Q0 -17 47.5 -14M-38.6 -28Q0 -31 38.6 -28M-24 -40Q0 -42 24 -40" class="shade-line"/>` +
          `<path d="M-30 0V-14M-6 0V-14M18 0V-14M-42 -14V-28M-18 -14V-28M6 -14V-28M30 -14V-28M-26 -28V-39M0 -28V-41M22 -28V-39" class="shade-line"/>` +
          `<path d="M26 0V-16A15 15 0 0 1 56 -16V0Z" class="snow"/>` +
          `<path d="M26 0V-16A15 15 0 0 1 56 -16V0" class="shade-line"/>` +
          `<path d="M33 0V-12A8 8 0 0 1 49 -12V0Z" fill="#283049"/>`;
        const lit = `<circle cx="41" cy="-8" r="34" fill="url(#halo-warm)"/><path d="M33 0V-12A8 8 0 0 1 49 -12V0Z" fill="#ffc56b"/>`;
        return { body, lit };
      },
    },
    {
      id: 'pond', name: 'Skating pond', price: 60, x: 1205, z: 0, view: '-106 -24 212 30',
      draw() {
        const s = `<ellipse cx="0" cy="-1" rx="102" ry="17" class="snow"/>` +
          `<ellipse cx="0" cy="-1" rx="93" ry="12.5" class="ice"/>` +
          `<path d="M-93 -1A93 12.5 0 0 1 93 -1A93 9 0 0 0 -93 -1Z" class="shade" opacity=".45"/>` +
          `<path d="M-62 -5Q-32 -9 -2 -8M22 3Q46 1 66 -3" stroke="#fff" stroke-opacity=".75" stroke-width="1.5" fill="none" stroke-linecap="round"/>` +
          `<path d="M-44 4C-22 -6 8 7 30 -2S62 3 74 -1" stroke="#fff" stroke-opacity=".45" fill="none" stroke-width="1"/>` +
          `<path d="M-30 6C-8 -2 16 8 40 1" stroke="#fff" stroke-opacity=".35" fill="none" stroke-width="1"/>`;
        return { body: s };
      },
    },
    {
      id: 'tree', name: 'Holiday tree', price: 60, x: 872, z: 2, view: '-62 -146 124 152',
      draw() {
        const h = 128;
        let body = mound(56, 6) + pine(0, h, '#2a5446');
        let fx = '', lit = '';
        const cols = ['#ff6b6b', '#ffd65a', '#6bd5ff', '#a8f07a', '#ff9ad5'];
        let k = 0;
        for (let i = 0; i < 3; i++) {
          const top = -h + i * h * 0.24, bot = top + h * 0.44, hw = h * (0.18 + i * 0.075);
          const y0 = top + (bot - top) * 0.7, w = hw * 0.7;
          body += `<path d="M${f(-w)} ${f(y0 - 3)}Q0 ${f(y0 + 7)} ${f(w)} ${f(y0 - 3)}" stroke="#e8c36a" stroke-width="1" fill="none" opacity=".85"/>`;
          const n = 3 + i * 2;
          for (let j = 0; j < n; j++) {
            const t = (j + 0.5) / n;
            const x = w * (2 * t - 1), y = y0 - 3 + 20 * t * (1 - t) + 1.5;
            const c = cols[k % cols.length];
            fx += `<circle class="bulb" cx="${f(x)}" cy="${f(y)}" r="2.3" fill="${c}" style="animation-delay:${f((k * 0.37) % 2.4)}s"/>`;
            lit += `<circle cx="${f(x)}" cy="${f(y)}" r="7" fill="${c}" opacity=".3"/>`;
            k++;
          }
        }
        fx += `<path d="${star(0, -h - 1, 8.5)}" fill="#ffd65a" stroke="#e7a93a" stroke-width=".8"/>`;
        lit += `<circle cx="0" cy="${-h - 1}" r="22" fill="url(#halo-warm)"/>`;
        return { body, fx, lit };
      },
    },
    {
      id: 'reindeer', name: 'Reindeer', price: 75, x: 1342, z: 3, view: '-46 -106 82 112',
      draw() {
        const body = mound(32, 4.5, 2) +
          `<rect x="-17" y="-31" width="4" height="31" rx="2" fill="#6a452c"/><rect x="13" y="-31" width="4" height="31" rx="2" fill="#6a452c"/>` +
          `<ellipse cx="0" cy="-36" rx="25" ry="12.5" fill="#8f5f3d"/>` +
          `<ellipse cx="-2" cy="-29" rx="17" ry="5" fill="#b98a63"/>` +
          `<ellipse cx="25" cy="-42" rx="4" ry="3" fill="#f3e9dc"/>` +
          `<rect x="-11" y="-31" width="4.2" height="31" rx="2" fill="#7c5233"/><rect x="18" y="-31" width="4.2" height="31" rx="2" fill="#7c5233"/>` +
          `<path d="M-17.5 -2h5M12.5 -2h5M-11.5 -2h5M17.5 -2h5" stroke="#2e2219" stroke-width="3"/>` +
          `<path d="M-16 -42C-22 -52 -24 -60 -24 -66L-14 -66C-13 -58 -10 -50 -6 -44Z" fill="#8f5f3d"/>` +
          `<path d="M-23 -58Q-17 -54 -11 -58" stroke="#c0413b" stroke-width="3" fill="none" stroke-linecap="round"/>` +
          `<circle cx="-17" cy="-54" r="2.4" fill="#e7b64a"/>` +
          `<path d="M-22 -74C-22 -84 -18 -92 -12 -98M-19 -86L-10 -88M-15 -94L-18 -101M-27 -74C-30 -84 -34 -90 -38 -96M-31 -85L-38 -84M-35 -91L-32 -99" stroke="#5e3f2a" stroke-width="2.4" stroke-linecap="round" fill="none"/>` +
          `<ellipse cx="-15" cy="-73" rx="5" ry="2.2" transform="rotate(-25 -15 -73)" fill="#7c5233"/>` +
          `<ellipse cx="-24" cy="-68" rx="9.5" ry="7" fill="#8f5f3d"/>` +
          `<ellipse cx="-32" cy="-65" rx="6" ry="4.5" fill="#a5714c"/>` +
          `<circle cx="-25" cy="-70" r="1.4" fill="#1e1a18"/>`;
        const fx = `<circle cx="-37.5" cy="-66" r="2.7" fill="#e0453c"/>`;
        const lit = `<circle cx="-37.5" cy="-66" r="12" fill="url(#halo-red)"/>`;
        return { body, fx, lit };
      },
    },
    {
      id: 'cabin', name: 'Cabin', price: 90, x: 606, z: 1, view: '-88 -150 176 156',
      draw() {
        let logs = '';
        for (let y = -57; y <= -5; y += 10) {
          logs += `<circle cx="-61" cy="${y}" r="4.6" fill="#a06c48" stroke="#6f4530" stroke-width="1"/>` +
            `<circle cx="61" cy="${y}" r="4.6" fill="#a06c48" stroke="#6f4530" stroke-width="1"/>`;
        }
        const body = mound(86, 7) +
          `<rect x="30" y="-112" width="14" height="34" fill="#6b4a3c"/>` +
          `<rect x="28" y="-116" width="18" height="6" rx="3" class="snow"/>` +
          `<g class="smoke"><circle cx="37" cy="-122" r="5" style="animation-delay:0s"/><circle cx="37" cy="-122" r="5" style="animation-delay:2s"/><circle cx="37" cy="-122" r="5" style="animation-delay:4s"/></g>` +
          `<rect x="-60" y="-62" width="120" height="62" fill="#8a5a3c"/>` +
          `<path d="M-60 -52H60M-60 -42H60M-60 -32H60M-60 -22H60M-60 -12H60" stroke="#6f4530" stroke-width="1.4"/>` +
          logs +
          `<path d="M-74 -60H74L70 -53H-70Z" fill="#3e3133"/>` +
          `<path d="M-79 -58L0 -117L79 -58Q72 -54 65 -58Q57 -53 49 -58Q38 -55 29 -59Q14 -54 0 -59Q-15 -54 -30 -59Q-43 -54 -55 -58Q-66 -53 -79 -58Z" class="snow"/>` +
          `<path d="M0 -117L79 -58Q72 -54 65 -58Q57 -53 49 -58Q38 -55 29 -59L0 -112Z" class="shade" opacity=".35"/>` +
          `<rect x="-46" y="-40" width="22" height="40" rx="2" fill="#5a3726"/>` +
          `<circle cx="-28" cy="-20" r="1.6" fill="#e0b25c"/>` +
          `<rect x="4" y="-46" width="34" height="24" rx="1.5" class="win"/>` +
          `<path d="M21 -46V-22M4 -34H38" stroke="#5a3726" stroke-width="2"/>` +
          `<rect x="4" y="-46" width="34" height="24" rx="1.5" fill="none" stroke="#5a3726" stroke-width="2.5"/>` +
          `<rect x="1" y="-23" width="40" height="4" rx="2" class="snow"/>` +
          `<path d="M-52 2Q-35 -6 -18 2Z" class="snow"/>`;
        const lit = `<circle cx="21" cy="-34" r="58" fill="url(#halo-warm)"/>` +
          `<path d="M4 0L-6 10H50L38 0Z" fill="#ffd98a" opacity=".25"/>` +
          `<rect x="4" y="-46" width="34" height="24" rx="1.5" fill="#ffcf72"/>` +
          `<path d="M21 -46V-22M4 -34H38" stroke="#5a3726" stroke-width="2"/>` +
          `<rect x="4" y="-46" width="34" height="24" rx="1.5" fill="none" stroke="#5a3726" stroke-width="2.5"/>` +
          `<rect x="1" y="-23" width="40" height="4" rx="2" fill="#e9eef8"/>`;
        return { body, lit };
      },
    },
    {
      id: 'cardinal', name: 'Cardinal', price: 35, x: 1505, z: 2, view: '-26 -86 52 92',
      draw() {
        const body = mound(18, 3.5) +
          `<rect x="-2.5" y="-52" width="5" height="53" fill="#6a4c39"/>` +
          `<rect x="-14" y="-67" width="2.5" height="15" fill="#6a4c39"/><rect x="11.5" y="-67" width="2.5" height="15" fill="#6a4c39"/>` +
          `<path d="M-19 -66L0 -80L19 -66Z" fill="#7a5a44"/>` +
          `<path d="M-21 -65L0 -81L21 -65Q10 -62 0 -65.5Q-10 -62 -21 -65Z" class="snow"/>` +
          `<rect x="-16" y="-53" width="32" height="4" rx="1" fill="#7a5a44"/>` +
          `<ellipse cx="-7" cy="-53.5" rx="5" ry="1.4" fill="#d9b779"/>` +
          `<g class="bob">` +
          `<path d="M13 -58L22 -54L20 -51.5L12 -55Z" fill="#9e1b22"/>` +
          `<ellipse cx="8" cy="-58.5" rx="7" ry="5" fill="#d7262f"/>` +
          `<path d="M7 -61Q13 -60 14 -56Q9 -56 6 -58Z" fill="#b01d26"/>` +
          `<circle cx="3" cy="-63.5" r="4" fill="#d7262f"/>` +
          `<path d="M2.5 -67L7.5 -71.5L6 -65Z" fill="#d7262f"/>` +
          `<circle cx="1" cy="-63" r="2.1" fill="#1d1416"/>` +
          `<path d="M-0.5 -64.3L-4.2 -62.8L-0.5 -61.6Z" fill="#f0a23b"/>` +
          `<path d="M7 -54V-53M10 -54V-53" stroke="#3a2a20" stroke-width="1"/>` +
          `</g>`;
        return { body };
      },
    },
    {
      id: 'gingerbread', name: 'Gingerbread house', price: 55, x: 392, z: 1, view: '-40 -82 80 88',
      draw() {
        const roofY = x => -68 + Math.abs(x) * 33 / 35;
        let gums = '';
        [['#ff6b6b', -24], ['#ffd65a', -12], ['#6bd5ff', 0], ['#a8f07a', 12], ['#ff9ad5', 24]].forEach(([c, x]) => {
          gums += `<circle cx="${x}" cy="${f(roofY(x) - 1.8)}" r="3" fill="${c}"/>`;
        });
        let dots = '';
        for (let x = -22; x <= 22; x += 6) if (Math.abs(x) > 8) dots += `<circle cx="${x}" cy="-35" r="1.2" fill="#fff"/>`;
        const body = mound(36, 4) +
          `<rect x="12" y="-70" width="8" height="16" fill="#9a5a2b"/><rect x="11" y="-73" width="10" height="4" rx="2" class="snow"/>` +
          `<rect x="-26" y="-38" width="52" height="38" fill="#b8733a"/>` +
          `<path d="M-26 -3q3.25 -4 6.5 0t6.5 0t6.5 0t6.5 0t6.5 0t6.5 0t6.5 0t6.5 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>` +
          `<path d="M-35 -35L0 -68L35 -35Q30 -30 25 -35Q20 -30 15 -35Q10 -30 5 -35Q0 -30 -5 -35Q-10 -30 -15 -35Q-20 -30 -25 -35Q-30 -30 -35 -35Z" class="snow"/>` +
          gums + dots +
          `<rect x="-21" y="-29" width="10" height="9" rx="1.5" class="win"/><rect x="11" y="-29" width="10" height="9" rx="1.5" class="win"/>` +
          `<path d="M-21 -29h10v9h-10zM11 -29h10v9h-10z" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>` +
          `<path d="M-7 0V-15A7 7 0 0 1 7 -15V0Z" fill="#7a3f1e"/>` +
          `<path d="M-7 0V-15A7 7 0 0 1 7 -15V0" fill="none" stroke="#fff" stroke-width="1.5"/>` +
          `<path d="M-13 0V-13A3 3 0 0 0 -19 -13M13 0V-13A3 3 0 0 1 19 -13" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>` +
          `<path d="M-13 0V-13A3 3 0 0 0 -19 -13M13 0V-13A3 3 0 0 1 19 -13" fill="none" stroke="#e0453c" stroke-width="2.4" stroke-dasharray="2.4 2.4"/>`;
        const lit = `<circle cx="0" cy="-24" r="40" fill="url(#halo-warm)"/>` +
          `<rect x="-21" y="-29" width="10" height="9" rx="1.5" fill="#ffcf72"/><rect x="11" y="-29" width="10" height="9" rx="1.5" fill="#ffcf72"/>` +
          `<path d="M-21 -29h10v9h-10zM11 -29h10v9h-10z" fill="none" stroke="#f4ede4" stroke-width="1.6" stroke-linejoin="round"/>`;
        return { body, lit };
      },
    },
    {
      id: 'skater', name: 'Ice skater', price: 65, x: 1205, z: 1, needs: 'pond', view: '-26 -50 52 56',
      draw() {
        const body = `<g class="glide"><g transform="translate(0 2)">` +
          `<ellipse cx="0" cy="-1" rx="10" ry="1.6" fill="#7fa6c4" opacity=".5"/>` +
          `<path d="M-2 -18L-5 -3M2 -18L7 -4" stroke="#2c3550" stroke-width="3.2" stroke-linecap="round"/>` +
          `<path d="M-10 -1H-1M3 -2.2L11 -3.2" stroke="#9fb0c4" stroke-width="1.4" stroke-linecap="round"/>` +
          `<path d="M-8.5 -2.8H-3M4 -4L9.5 -4.8" stroke="#f4f1ea" stroke-width="2.6" stroke-linecap="round"/>` +
          `<path d="M-6 -17Q-7 -31 0 -33Q7 -31 6 -17Z" fill="#2f8f9d"/>` +
          `<path d="M-4.5 -29L-16 -23M4.5 -29L16 -33" stroke="#2f8f9d" stroke-width="3" stroke-linecap="round"/>` +
          `<circle cx="-16.5" cy="-23" r="1.9" fill="#c0413b"/><circle cx="16.5" cy="-33.2" r="1.9" fill="#c0413b"/>` +
          `<path d="M-4.5 -32.5Q0 -29.5 4.5 -32.5L4 -30.5Q0 -28 -4 -30.5Z" fill="#c0413b"/>` +
          `<path d="M2.2 -30.5L5 -24.5" stroke="#c0413b" stroke-width="2" stroke-linecap="round"/>` +
          `<circle cx="0" cy="-37.8" r="4.8" fill="#f1c9a5"/>` +
          `<path d="M-5 -38.3A5 5 0 0 1 5 -38.3Z" fill="#c0413b"/>` +
          `<circle cx="0" cy="-43.8" r="2" fill="#fff"/>` +
          `</g></g>`;
        return { body };
      },
    },
    {
      id: 'sledhill', name: 'Sled hill', price: 80, x: 1250, z: -1, view: '-190 -122 380 128',
      draw() {
        const top = 'M-185 4C-120 -8 -72 -90 0 -92C72 -90 120 -8 185 4';
        // Sledder faces left and rides down the left slope (the side not hidden by the fence).
        const sledder = `<g transform="scale(-1 1)">` +
          `<path d="M-10 -1H8Q12 -1 12 -5" fill="none" stroke="#3a3f4b" stroke-width="1.4" stroke-linecap="round"/>` +
          `<rect x="-9" y="-5" width="17" height="3" rx="1" fill="#c0413b"/>` +
          `<path d="M-6 -5Q-6 -15 0 -16Q4 -15 4 -5Z" fill="#2f6fb3"/>` +
          `<path d="M2 -6.5L9 -6.5" stroke="#2c3550" stroke-width="3" stroke-linecap="round"/>` +
          `<path d="M-1 -12L6 -8.5" stroke="#2f6fb3" stroke-width="2.2" stroke-linecap="round"/>` +
          `<circle cx="-1" cy="-19" r="3.6" fill="#f1c9a5"/>` +
          `<path d="M-4.6 -19.5A3.6 3.6 0 0 1 2.6 -19.5Z" fill="#e0453c"/><circle cx="-1" cy="-23.4" r="1.4" fill="#fff"/>` +
          `</g>`;
        const scenery = `<path d="${top}Z" class="snow"/>` +
          `<path d="M0 -92C72 -90 120 -8 185 4H128C100 -10 56 -74 0 -92Z" class="shade" opacity=".3"/>` +
          `<path d="${top}" fill="none" stroke="#c5d4e6" stroke-width="2"/>` +
          `<path d="M-8 -90C-66 -86 -112 -14 -168 0M-14 -88.5C-70 -83 -116 -11 -174 1" class="shade-line"/>` +
          `<g transform="translate(30 -84)">${pine(0, 30)}</g><g transform="translate(56 -68)">${pine(0, 24, '#2b5547')}</g>`;
        const body = scenery +
          `<g>${sledder}` +
          `<animateMotion dur="6s" repeatCount="indefinite" rotate="auto-reverse" calcMode="linear" keyPoints="0;0;1;1" keyTimes="0;.12;.72;1" path="M-6 -92C-70 -88 -118 -10 -176 2"/>` +
          `<animate attributeName="opacity" values="0;1;1;1;0" keyTimes="0;.1;.72;.9;1" dur="6s" repeatCount="indefinite"/></g>`;
        return { body, preview: scenery + `<g transform="translate(-92 -50) rotate(-52)">${sledder}</g>` };
      },
    },
    {
      id: 'meteors', name: 'Shooting stars', price: 100, sky: true, note: 'After dark', view: '0 0 120 70',
      draw() { return {}; },
      preview: `<rect width="120" height="70" rx="10" fill="#0e1a3d"/>
        <circle cx="14" cy="12" r=".9" fill="#fff"/><circle cx="34" cy="40" r=".7" fill="#fff"/><circle cx="58" cy="10" r=".8" fill="#fff"/><circle cx="104" cy="44" r=".7" fill="#fff"/><circle cx="20" cy="52" r=".7" fill="#fff"/>
        <path d="M50 34L104 10" stroke="url(#meteor-prev)" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M22 26L58 10" stroke="url(#meteor-prev)" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>
        <path d="M0 70V58Q30 52 60 58T120 56V70Z" fill="#c4d0e8" opacity=".9"/>`,
    },
    {
      id: 'aurora', name: 'Aurora', price: 120, sky: true, note: 'After dark', view: '0 0 120 70',
      draw() { return {}; },
    },
  ];

  const byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));
  let layers = null;

  function mount(svg, owned) {
    svg.innerHTML = DEFS +
      `<g class="world">${backdrop()}<g class="items"></g></g>` +
      `<g class="lit"></g><g class="fx"></g>`;
    layers = {
      body: svg.querySelector('.items'),
      lit: svg.querySelector('.lit'),
      fx: svg.querySelector('.fx'),
    };
    for (const it of ITEMS) if (owned.includes(it.id)) place(it, false);
  }

  function place(it, animate) {
    if (!layers || it.sky) return;
    const parts = it.draw();
    const y = groundY(it.x);
    for (const name of ['body', 'lit', 'fx']) {
      if (!parts[name]) continue;
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('transform', `translate(${it.x} ${f(y)})`);
      g.dataset.item = it.id;
      g.dataset.z = it.z;
      g.innerHTML = `<g class="${animate ? 'pop' : ''}">${parts[name]}</g>`;
      const layer = layers[name];
      const after = [...layer.children].find(c => Number(c.dataset.z) > it.z);
      layer.insertBefore(g, after || null);
    }
  }

  function add(id) {
    const it = byId[id];
    if (!it || !layers || layers.body.querySelector(`[data-item="${id}"]`)) return;
    place(it, true);
  }

  function preview(id) {
    const it = byId[id];
    if (!it) return '';
    if (id === 'aurora') {
      return `<svg viewBox="${it.view}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <rect width="120" height="70" rx="10" fill="#0e1a3d"/>
        <circle cx="18" cy="14" r=".9" fill="#fff"/><circle cx="96" cy="10" r=".8" fill="#fff"/><circle cx="62" cy="8" r=".7" fill="#fff"/><circle cx="104" cy="38" r=".7" fill="#fff"/>
        <path d="M-5 44C20 14 46 52 72 24S110 22 126 12" stroke="url(#aur-prev)" stroke-width="12" fill="none" opacity=".85" stroke-linecap="round"/>
        <path d="M-5 54C26 30 50 60 80 38S112 34 126 26" stroke="url(#aur-prev)" stroke-width="6" fill="none" opacity=".5" stroke-linecap="round"/>
        <path d="M0 70V58Q30 52 60 58T120 56V70Z" fill="#c4d0e8" opacity=".9"/>
      </svg>`;
    }
    if (it.preview) {
      return `<svg viewBox="${it.view}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${it.preview}</svg>`;
    }
    const p = it.draw();
    return `<svg viewBox="${it.view}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${p.preview || (p.body || '') + (p.fx || '')}</svg>`;
  }

  window.Village = {
    items: ITEMS.map(({ id, name, price, note, needs, sky }) => ({ id, name, price, note, needs, sky }))
      .sort((a, b) => a.price - b.price),
    mount, add, preview,
  };
})();
