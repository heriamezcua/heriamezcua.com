// Skills brain (the Skills section of the home page): every area of study is a lobe,
// every topic a large neuron, every note a small neuron. Drag to turn it, click a neuron to open it.
// Data comes from src/data/skills.json (a snapshot of the "Formación" page in Notion).
(function () {
  'use strict';

  var dataEl = document.getElementById('brain-data');
  if (!dataEl) return;
  var DATA = JSON.parse(dataEl.textContent);
  var root = document.getElementById('skills');
  var canvas = document.getElementById('brain-stage');
  var ctx = canvas.getContext('2d');
  var panel = document.getElementById('brain-panel');
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COARSE = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  var INK = '#101C2E', PAPER = '#E9EDF2';

  // ---------- small helpers ----------
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function alpha(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function V(x, y, z) { return { x: x, y: y, z: z }; }
  function add(a, b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
  function sub(a, b) { return V(a.x - b.x, a.y - b.y, a.z - b.z); }
  function mul(a, s) { return V(a.x * s, a.y * s, a.z * s); }
  function len(a) { return Math.hypot(a.x, a.y, a.z); }
  function norm(a) { var l = len(a) || 1; return V(a.x / l, a.y / l, a.z / l); }
  function cross(a, b) { return V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
  function fib(i, n) {
    var y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), t = i * 2.399963;
    return V(Math.cos(t) * r, y, Math.sin(t) * r);
  }
  function short(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  // ---------- the brain's shape ----------
  // +z is the front, +y is up, +x is the LEFT hemisphere (h = 1), -x the right one (h = -1).
  var LEFT = 1, RIGHT = -1;
  var CENTER = V(0, 0.05, -0.05);
  // a warped gyroid: its zero lines meander like the folds of a cortex
  function gyri(x, y, z) {
    var X = 7.5 * x + 1.2 * Math.sin(4.1 * y + 3.7 * z);
    var Y = 7.5 * y + 1.2 * Math.sin(3.3 * x + 4.4 * z);
    var Z = 7.5 * z + 1.2 * Math.sin(3.9 * x + 2.8 * y);
    return Math.sin(X) * Math.cos(Y) + Math.sin(Y) * Math.cos(Z) + Math.sin(Z) * Math.cos(X);
  }
  function cortex(h, u) {
    var g = gyri(u.x * h, u.y, u.z);
    var r = 1 + 0.025 * g;
    var ux = u.x * h < 0 ? u.x * 0.42 : u.x;          // flat inner face: the fissure between hemispheres
    var taper = 1 - 0.08 * u.z;                        // a little narrower at the front
    var y = u.y * 0.7 * r + 0.06;
    if (y < -0.32) y = -0.32 + (y + 0.32) * 0.5;       // flatter underside
    var side = u.x * h;                                 // temporal lobe: hangs low at the side, towards the front
    y -= 0.16 * clamp((side - 0.2) / 0.5, 0, 1) * clamp((u.z + 0.45) / 0.6, 0, 1) * clamp((0.1 - u.y) / 0.5, 0, 1);
    return { p: V(h * 0.3 + ux * 0.6 * taper * r, y, u.z * r), g: g };
  }
  function hemiCenter(h) { return V(h * 0.3, 0.06, 0); }

  // point cloud: x, y, z, base alpha
  var PTS = [];
  [LEFT, RIGHT].forEach(function (h) {
    var N = 11000;
    for (var i = 0; i < N; i++) {
      var u = fib(i, N), c = cortex(h, u), a;
      if (Math.abs(c.g) < 0.17) a = 0.5;                       // a fold line
      else if ((i * 0.618034) % 1 < 0.07) a = 0.16;            // sparse fill between folds
      else continue;
      if (u.x * h < -0.25) a *= 0.4;
      PTS.push(c.p.x, c.p.y, c.p.z, a);
    }
  });
  (function cerebellum() {
    var N = 900, c = V(0, -0.36, -0.68);
    for (var i = 0; i < N; i++) {
      var u = fib(i, N);
      if (u.y > 0.5) continue;
      var a = 0.1 + 0.3 * Math.abs(Math.sin(u.y * 11 + u.z * 2));
      PTS.push(c.x + u.x * 0.52, c.y + u.y * 0.24, c.z + u.z * 0.34, a);
    }
  })();
  (function stem() {
    for (var i = 0; i < 220; i++) {
      var t = (i % 22) / 21, th = Math.floor(i / 22) / 10 * 6.283;
      PTS.push(Math.cos(th) * 0.1, -0.34 - 0.58 * t, -0.2 - 0.14 * t + Math.sin(th) * 0.1, 0.16);
    }
  })();
  var NP = PTS.length / 4;

  // ---------- neurons from the data ----------
  var REGIONS = {
    frontal:          { dir: V(0.38, 0.5, 0.78),   hemis: [LEFT, RIGHT], spread: 0.62 },
    parietal:         { dir: V(0.4, 0.86, -0.32),  hemis: [LEFT, RIGHT], spread: 0.42 },
    'temporal-left':  { dir: V(0.93, -0.3, 0.22),  hemis: [LEFT],        spread: 0.42 },
    'temporal-right': { dir: V(0.93, -0.3, 0.22),  hemis: [RIGHT],       spread: 0.42 },
    occipital:        { dir: V(0.32, 0.28, -0.9),  hemis: [LEFT, RIGHT], spread: 0.4 }
  };
  var SPARE = ['occipital', 'parietal', 'temporal-right', 'temporal-left', 'frontal'];
  var UP = V(0, 1, 0);

  function basis(d) {
    var t1 = norm(cross(d, UP)), t2 = cross(t1, d);
    return [t1, t2];
  }
  function around(d, a, ang) {
    var b = basis(d);
    return norm(add(d, add(mul(b[0], Math.cos(ang) * a), mul(b[1], Math.sin(ang) * a))));
  }
  function onSurface(h, local, lift) {
    var u = V(local.x * h, local.y, local.z);
    var p = cortex(h, u).p, n = norm(sub(p, hemiCenter(h)));
    return { pos: add(p, mul(n, lift)), n: n };
  }

  var neurons = [], byId = {}, links = [], areas = [];
  var used = {};
  DATA.areas.forEach(function (area) {
    var region = REGIONS[area.region] && !used[area.region] ? area.region : null;
    if (!region) region = SPARE.filter(function (r) { return !used[r]; })[0] || 'frontal';
    used[region] = true;
    var R = REGIONS[region];
    var A = { id: area.id, name: area.name, color: area.color || '#2447F9', topics: [], notes: 0 };
    areas.push(A);

    var groups = R.hemis.map(function () { return []; });
    area.topics.forEach(function (t, i) { groups[i % groups.length].push(t); });

    groups.forEach(function (list, gi) {
      var h = R.hemis[gi];
      list.forEach(function (t, j) {
        var k = list.length;
        var local = k === 1 ? norm(R.dir) : around(norm(R.dir), R.spread * Math.sqrt((j + 0.5) / k), j * 2.399963 + 0.6 + gi);
        var s = onSurface(h, local, 0.04);
        var hub = {
          kind: 'topic', id: 'topic:' + t.id, name: t.name, area: A, pos: s.pos, n: s.n,
          r: 5.2 + Math.sqrt(t.entries.length) * 0.9, entries: []
        };
        neurons.push(hub); byId[hub.id] = hub; A.topics.push(hub);
        var m = t.entries.length;
        var fan = 0.12 * Math.sqrt(Math.max(1, m / 14)); // topics with many notes get a wider fan
        t.entries.forEach(function (entry, e) {
          var el = around(local, 0.08 + fan * Math.sqrt((e + 0.5) / m), e * 2.399963);
          var se = onSurface(h, el, 0.03);
          var nn = {
            kind: 'entry', id: 'entry:' + t.id + ':' + e, name: entry.title, area: A, topic: hub, index: e,
            pos: se.pos, n: se.n, r: 2.7
          };
          neurons.push(nn); byId[nn.id] = nn; hub.entries.push(nn); A.notes++;
          links.push({ a: hub, b: nn, kind: 'syn', color: A.color });
        });
      });
    });
    for (var i = 1; i < A.topics.length; i++) links.push({ a: A.topics[i - 1], b: A.topics[i], kind: 'tract', color: A.color });
  });
  (DATA.links || []).forEach(function (l) {
    var a = byId['topic:' + l[0]], b = byId['topic:' + l[1]];
    if (a && b) links.push({ a: a, b: b, kind: 'tract', color: INK });
  });
  links.forEach(function (l) {
    var mid = mul(add(l.a.pos, l.b.pos), 0.5);
    if (l.kind === 'syn') { l.ctrl = mid; return; }
    var off = sub(mid, CENTER), reach = (len(sub(l.a.pos, CENTER)) + len(sub(l.b.pos, CENTER))) / 2;
    l.ctrl = add(CENTER, mul(norm(off), Math.max(len(off), reach) * 1.3));
  });

  // ---------- camera ----------
  var cam = { yaw: -1.0, pitch: 0.3, ty: null, tp: null };
  var W = 0, H = 0, DPR = 1, view = { cx: 0, cy: 0, s: 1 };
  var cy_ = 1, sy_ = 0, cp_ = 1, sp_ = 0, D = 4.2;

  function resize() {
    var r = root.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    var reg;
    if (W >= 980) {
      var pad = Math.max(40, (W - 1320) / 2 + 40), inner = W - pad * 2;
      var left = pad + 430;                       // the copy column is 400px wide
      reg = { x: left, y: 70, w: W - left - pad * 0.4, h: H - 110 };
    } else {
      reg = { x: 0, y: H - 430, w: W, h: 410 };
    }
    view.cx = reg.x + reg.w / 2; view.cy = reg.y + reg.h / 2;
    view.s = Math.min(reg.w, reg.h) / 2 / 1.18;
  }
  function rot(p) {
    var x = p.x * cy_ + p.z * sy_, z = -p.x * sy_ + p.z * cy_;
    return V(x, p.y * cp_ - z * sp_, p.y * sp_ + z * cp_);
  }
  function project(p) {
    var r = rot(sub(p, CENTER)), f = view.s * D / (D - r.z);
    return { x: view.cx + r.x * f, y: view.cy - r.y * f, z: r.z, f: f / view.s };
  }
  function faceTo(p) {
    var d = norm(sub(p, CENTER));
    var ty = Math.atan2(-d.x, d.z), tp = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)) * 0.8, -0.5, 0.9);
    while (ty - cam.yaw > Math.PI) ty -= 2 * Math.PI;
    while (ty - cam.yaw < -Math.PI) ty += 2 * Math.PI;
    cam.ty = ty; cam.tp = tp;
  }

  // ---------- state ----------
  var sel = null;         // a neuron, or { kind: 'area', area }
  var hovered = null;
  var pointer = { x: 0, y: 0 }, drag = null;
  var signals = [], spawnIn = 400, last = 0;

  function litArea(n) {
    if (!sel) return true;
    if (sel.kind === 'area') return n.area === sel.area;
    var topic = sel.kind === 'topic' ? sel : sel.topic;
    return n === topic || n.topic === topic;
  }

  // ---------- drawing ----------
  function label(text, x, y, color, strong, placed) {
    var fs = strong ? 12.5 : 11;
    ctx.font = '500 ' + fs + 'px "IBM Plex Mono", ui-monospace, monospace';
    var w = ctx.measureText(text).width + 10, hgt = fs + 7;
    var box = { x: x - w / 2, y: y - hgt, w: w, h: hgt };
    if (box.x < 4) box.x = 4;
    if (box.x + w > W - 4) box.x = W - 4 - w;
    if (placed) {
      for (var i = 0; i < placed.length; i++) {
        var o = placed[i];
        if (box.x < o.x + o.w && box.x + box.w > o.x && box.y < o.y + o.h && box.y + box.h > o.y) return;
      }
      placed.push(box);
    }
    ctx.fillStyle = alpha(PAPER, 0.92); ctx.fillRect(box.x, box.y, box.w, box.h);
    if (strong) { ctx.fillStyle = color; ctx.fillRect(box.x, box.y + box.h - 2, box.w, 2); }
    ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(text, box.x + 5, box.y + hgt / 2 - (strong ? 1 : 0));
  }
  function bez(l, t) {
    var a = l.a.pos, b = l.b.pos, c = l.ctrl, u = 1 - t;
    return V(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y, u * u * a.z + 2 * u * t * c.z + t * t * b.z);
  }

  var BUCKETS = 7, bucketPaths = [];
  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    cy_ = Math.cos(cam.yaw); sy_ = Math.sin(cam.yaw); cp_ = Math.cos(cam.pitch); sp_ = Math.sin(cam.pitch);

    // cortex dots, grouped by opacity so each group is one fill
    for (var b = 0; b < BUCKETS; b++) bucketPaths[b] = new Path2D();
    var dot = W < 980 ? 1.5 : 1.8;
    for (var i = 0; i < NP; i++) {
      var k = i * 4, x = PTS[k] - CENTER.x, y = PTS[k + 1] - CENTER.y, z = PTS[k + 2] - CENTER.z;
      var rx = x * cy_ + z * sy_, rz0 = -x * sy_ + z * cy_;
      var ry = y * cp_ - rz0 * sp_, rz = y * sp_ + rz0 * cp_;
      var f = view.s * D / (D - rz);
      var a = PTS[k + 3] * (0.3 + 0.7 * clamp((rz + 1.1) / 2.2, 0, 1));
      var bi = clamp(Math.floor(a / 0.5 * BUCKETS), 0, BUCKETS - 1);
      bucketPaths[bi].rect(view.cx + rx * f - dot / 2, view.cy - ry * f - dot / 2, dot, dot);
    }
    for (b = 0; b < BUCKETS; b++) { ctx.fillStyle = alpha(INK, (b + 0.5) / BUCKETS * 0.68); ctx.fill(bucketPaths[b]); }

    // project neurons once per frame
    neurons.forEach(function (n) {
      var p = project(n.pos), nr = rot(n.n);
      n.sx = p.x; n.sy = p.y; n.sz = p.z; n.sf = p.f;
      n.face = clamp((nr.z + 0.25) / 0.8, 0, 1);
      n.lit = litArea(n);
    });

    // links
    links.forEach(function (l) {
      var vis = Math.min(l.a.face, l.b.face) * 0.7 + 0.3;
      var lit = l.a.lit && l.b.lit;
      var hot = hovered && (l.a === hovered || l.b === hovered);
      var a = (l.kind === 'syn' ? 0.34 : 0.22) * vis * (lit ? 1 : 0.25);
      if (sel && lit && sel.kind !== 'area') a = Math.min(1, a * 2);
      if (hot) a = 0.9;
      ctx.strokeStyle = alpha(l.color, a);
      ctx.lineWidth = hot ? 1.8 : (l.kind === 'syn' ? 1 : 1.3);
      var c = project(l.ctrl);
      ctx.beginPath(); ctx.moveTo(l.a.sx, l.a.sy);
      ctx.quadraticCurveTo(c.x, c.y, l.b.sx, l.b.sy);
      ctx.stroke();
    });

    // signals travelling along the links
    signals.forEach(function (s) {
      var p = project(bez(s.l, s.back ? 1 - s.t : s.t));
      var vis = Math.min(s.l.a.face, s.l.b.face) * 0.7 + 0.3;
      ctx.fillStyle = alpha(s.l.color === INK ? '#2447F9' : s.l.color, 0.9 * vis);
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.3 * p.f, 0, 6.283); ctx.fill();
    });

    // neurons, back to front
    var order = neurons.slice().sort(function (m, n) { return m.sz - n.sz; });
    order.forEach(function (n) {
      var r = n.r * n.sf * (W < 980 ? 0.85 : 1);
      var a = (0.22 + 0.78 * n.face) * (n.lit ? 1 : 0.22);
      var isSel = n === sel, isHot = n === hovered;
      if (isSel || isHot) {
        ctx.fillStyle = alpha(n.area.color, 0.18);
        ctx.beginPath(); ctx.arc(n.sx, n.sy, r + 7, 0, 6.283); ctx.fill();
      }
      ctx.beginPath(); ctx.arc(n.sx, n.sy, r, 0, 6.283);
      if (n.kind === 'topic') {
        ctx.fillStyle = alpha(n.area.color, a); ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = alpha('#FFFFFF', 0.9 * a); ctx.stroke();
      } else {
        ctx.fillStyle = alpha('#FFFFFF', a); ctx.fill();
        ctx.lineWidth = 1.4; ctx.strokeStyle = alpha(n.area.color, a); ctx.stroke();
      }
      if (isSel || isHot) { ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(n.sx, n.sy, r + 3, 0, 6.283); ctx.stroke(); }
    });

    // labels: the selected and hovered neuron first, then the topics that face the camera
    var placed = [];
    [hovered, sel && sel.kind !== 'area' ? sel : null].forEach(function (n) {
      if (n) label(short(n.name, 44), n.sx, n.sy - n.r * n.sf - 8, n.area.color, true, placed);
    });
    order.slice().reverse().forEach(function (n) {
      if (n.kind !== 'topic' || n === hovered || n === sel || n.face < 0.45 || !n.lit) return;
      label(short(n.name, 30), n.sx, n.sy - n.r * n.sf - 6, n.area.color, false, placed);
    });

    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.font = '400 11px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = alpha(INK, 0.6);
    ctx.fillText(COARSE ? 'swipe sideways to turn · tap a neuron' : 'drag to turn · big = topic · small = note', W - 16, H - 18);
  }

  // ---------- simulation ----------
  function update(dt) {
    if (cam.ty !== null) {
      var k = 1 - Math.pow(0.001, dt / 1000);
      cam.yaw = lerp(cam.yaw, cam.ty, k); cam.pitch = lerp(cam.pitch, cam.tp, k);
      if (Math.abs(cam.yaw - cam.ty) < 0.002 && Math.abs(cam.pitch - cam.tp) < 0.002) cam.ty = cam.tp = null;
    } else if (!drag && !hovered && !sel && !REDUCED) {
      cam.yaw += dt * 0.00011;
    }
    spawnIn -= dt;
    if (spawnIn <= 0 && signals.length < 40) {
      var pool = links;
      if (sel) { var lit = links.filter(function (l) { return l.a.lit && l.b.lit; }); if (lit.length) pool = lit; }
      var l = pool[Math.floor(Math.random() * pool.length)];
      signals.push({ l: l, t: 0, back: l.kind === 'syn' ? Math.random() < 0.5 : Math.random() < 0.5 });
      spawnIn = (REDUCED ? 1400 : (sel ? 90 : 160)) + Math.random() * 120;
    }
    for (var i = signals.length - 1; i >= 0; i--) {
      var s = signals[i];
      s.t += dt / (s.l.kind === 'syn' ? 520 : 1100);
      if (s.t >= 1) signals.splice(i, 1);
    }
  }

  // ---------- the side panel ----------
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function nodeButton(n, current) {
    var li = el('li'), b = el('button', current ? 'current' : '', n.name);
    b.type = 'button';
    b.addEventListener('click', function () { select(n); });
    li.appendChild(b);
    return li;
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function renderPanel() {
    panel.textContent = '';
    if (!sel) {
      panel.appendChild(el('p', 'hint', COARSE
        ? 'Tap a neuron to open it. Big neurons are topics, small ones are the notes inside them.'
        : 'Click a neuron to open it. Big neurons are topics, small ones are the notes inside them.'));
      return;
    }
    var area = sel.area;
    var crumb = el('p', 'crumb');
    var dotEl = el('span', 'swatch'); dotEl.style.background = area.color;
    crumb.appendChild(dotEl);
    crumb.appendChild(document.createTextNode(sel.kind === 'entry' ? area.name + ' › ' + sel.topic.name : area.name));
    panel.appendChild(crumb);

    var list = el('ul', 'node-list');
    if (sel.kind === 'area') {
      panel.appendChild(el('h2', '', area.name));
      panel.appendChild(el('p', 'meta', plural(area.topics.length, 'topic', 'topics') + ' · ' + plural(area.notes, 'note', 'notes')));
      area.topics.forEach(function (t) { list.appendChild(nodeButton(t)); });
    } else if (sel.kind === 'topic') {
      panel.appendChild(el('h2', '', sel.name));
      panel.appendChild(el('p', 'meta', sel.entries.length ? plural(sel.entries.length, 'note', 'notes') : 'No separate notes yet'));
      sel.entries.forEach(function (n) { list.appendChild(nodeButton(n)); });
    } else {
      panel.appendChild(el('h2', '', sel.name));
      panel.appendChild(el('p', 'meta', 'Note ' + (sel.index + 1) + ' of ' + sel.topic.entries.length + ' in ' + sel.topic.name));
      sel.topic.entries.forEach(function (n) { list.appendChild(nodeButton(n, n === sel)); });
    }
    if (list.children.length) panel.appendChild(list);
    var close = el('button', 'close', 'Close');
    close.type = 'button';
    close.addEventListener('click', function () { select(null); });
    panel.appendChild(close);
  }
  function syncAreaButtons() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-area]'), function (b) {
      b.setAttribute('aria-pressed', String(!!sel && sel.kind === 'area' && sel.area.id === b.getAttribute('data-area')));
    });
  }
  function select(n) {
    sel = n;
    if (n && n.kind === 'area') {
      var c = V(0, 0, 0);
      n.area.topics.forEach(function (t) { c = add(c, t.pos); });
      faceTo(mul(c, 1 / n.area.topics.length));
    } else if (n) faceTo(n.pos);
    renderPanel(); syncAreaButtons();
  }

  // ---------- pointer ----------
  function hit(x, y) {
    var best = null, bestD = 1e9;
    neurons.forEach(function (n) {
      if (n.face < 0.2) return;
      var d = Math.hypot(x - n.sx, y - n.sy) - n.r * n.sf;
      if (n.kind === 'topic') d -= 3;
      if (d < bestD) { bestD = d; best = n; }
    });
    return bestD < (COARSE ? 16 : 9) ? best : null;
  }
  function local(e) {
    var r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
  }
  canvas.addEventListener('pointerdown', function (e) {
    local(e);
    drag = { x: pointer.x, y: pointer.y, yaw: cam.yaw, pitch: cam.pitch, moved: false, touch: e.pointerType === 'touch' };
    if (!drag.touch) canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    local(e);
    if (drag) {
      var dx = pointer.x - drag.x, dy = pointer.y - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
      if (drag.moved) {
        cam.ty = cam.tp = null;
        cam.yaw = drag.yaw + dx * 0.0065;
        if (!drag.touch) cam.pitch = clamp(drag.pitch + dy * 0.0045, -0.7, 1.1);
        canvas.style.cursor = 'grabbing';
        return;
      }
    }
    var h = hit(pointer.x, pointer.y);
    if (h !== hovered) hovered = h;
    canvas.style.cursor = h ? 'pointer' : 'grab';
  });
  function endDrag(e, cancelled) {
    if (drag && !drag.moved && !cancelled) {
      local(e);
      var h = hit(pointer.x, pointer.y);
      if (h) select(h === sel ? null : h);
      else if (sel) select(null);
    }
    drag = null;
    if (COARSE) hovered = null;
  }
  canvas.addEventListener('pointerup', function (e) { endDrag(e, false); });
  canvas.addEventListener('pointercancel', function (e) { endDrag(e, true); });
  canvas.addEventListener('pointerleave', function () { if (!drag) hovered = null; });

  Array.prototype.forEach.call(document.querySelectorAll('[data-area]'), function (b) {
    b.addEventListener('click', function () {
      var A = areas.filter(function (a) { return a.id === b.getAttribute('data-area'); })[0];
      if (!A) return;
      select(sel && sel.kind === 'area' && sel.area === A ? null : { kind: 'area', area: A });
    });
  });
  // the brain sits in the middle of the home page: only animate it while it is on screen
  var onScreen = true;
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; }, { rootMargin: '100px' }).observe(root);
  }
  function frame(now) {
    var dt = Math.min(50, now - (last || now)); last = now;
    if (onScreen) { update(dt); draw(); }
    requestAnimationFrame(frame);
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(root);
  window.addEventListener('resize', resize);
  resize(); renderPanel();
  requestAnimationFrame(frame);
})();
