'use strict';
/* 湖畔花园的四季来信 · 主控：渲染、环视、旋钮、时间与限帧 */
G.main = (function () {
  const K = G.kit;
  const M = {};
  const q = new URLSearchParams(location.search);
  const clamp = K.clamp, wrap01 = K.wrap01;

  /* ---------- 参数 ---------- */
  const YEAR_SEC = 480, DAY_SEC = 84;   /* 四季一圈默认 8 分钟 */
  let fpsCap = q.get('fps') ? clamp(parseFloat(q.get('fps')) || 60, 1, 120) : 60;
  const eco = q.get('eco') === '1';
  if (eco) fpsCap = Math.min(fpsCap, 30);
  const testMode = q.get('test') === '1';
  const stillMode = q.get('still') === '1';
  const testFps = q.get('fps') ? fpsCap : 6;
  const testFrames = parseInt(q.get('frames') || '12', 10);
  let yearT = wrap01(parseFloat(q.get('t') || '0.07'));
  let dayT = wrap01(parseFloat(q.get('day') || '0.36'));
  let paused = q.get('paused') === '1';
  let speed = 1, weather = 1;

  /* ---------- 渲染基础 ---------- */
  let renderer, scene, camera;
  const orbit = {
    theta: parseFloat(q.get('az') || '0.72'),
    phi: q.get('phi') ? clamp(parseFloat(q.get('phi')), 0.28, 1.45) : 1.02,
    radius: q.get('r') ? clamp(parseFloat(q.get('r')), 16, 62) : 42,
    rTarget: 42,
    target: new THREE.Vector3(0, 0.6, 0), idle: 0, auto: 0
  };
  if (q.get('r')) orbit.rTarget = orbit.radius;
  function applyCamera() {
    const sp = Math.sin(orbit.phi), cp = Math.cos(orbit.phi);
    camera.position.set(
      orbit.target.x + orbit.radius * sp * Math.sin(orbit.theta),
      orbit.target.y + orbit.radius * cp,
      orbit.target.z + orbit.radius * sp * Math.cos(orbit.theta)
    );
    camera.lookAt(orbit.target);
  }

  function initRenderer() {
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, eco ? 1.25 : 1.75));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.domElement.id = 'view3d';
    document.body.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    G.scene = scene;
    camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.5, 320);
    applyCamera();
  }

  /* ---------- 指针交互 ---------- */
  let drag = null; /* {type:'orbit',x,y} | {type:'knob',k,x,y,val} */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let pinch = null;

  function pickKnob(e) {
    ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(G.world.knobs.map(k => k.pick), false);
    if (!hits.length) return null;
    return G.world.knobs.find(k => k.pick === hits[0].object) || null;
  }

  function bindPointer(dom) {
    dom.style.touchAction = 'none';
    const pts = new Map();
    dom.addEventListener('pointerdown', e => {
      dom.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      orbit.idle = 0; orbit.auto = 0;
      if (pts.size === 2) {
        const a = [...pts.values()];
        pinch = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), r: orbit.rTarget };
        drag = null;
        return;
      }
      const kn = pickKnob(e);
      if (kn) drag = { type: 'knob', k: kn, x: e.clientX, y: e.clientY, val: kn.value, moved: false };
      else drag = { type: 'orbit', x: e.clientX, y: e.clientY };
    });
    dom.addEventListener('pointermove', e => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size === 2) {
        const a = [...pts.values()];
        const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
        orbit.rTarget = clamp(pinch.r * pinch.d / Math.max(d, 10), 16, 62);
        return;
      }
      if (!drag) return;
      orbit.idle = 0;
      if (drag.type === 'orbit') {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        drag.x = e.clientX; drag.y = e.clientY;
        orbit.theta -= dx * 0.0052;
        orbit.phi = clamp(orbit.phi - dy * 0.0042, 0.28, 1.45);
      } else {
        const k = drag.k;
        const dv = ((e.clientX - drag.x) - (e.clientY - drag.y)) * (k.max - k.min) / 300;
        const nv = clamp(drag.val + dv, k.min, k.max);
        drag.moved = drag.moved || Math.abs(nv - drag.val) > 0.001;
        k.value = nv;
        onKnobChange(k);
      }
    });
    const up = e => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (drag && drag.type === 'knob' && drag.moved) toastKnob(drag.k);
      drag = null;
    };
    dom.addEventListener('pointerup', up);
    dom.addEventListener('pointercancel', up);
    dom.addEventListener('wheel', e => {
      e.preventDefault();
      orbit.idle = 0; orbit.auto = 0;
      orbit.rTarget = clamp(orbit.rTarget * (1 + e.deltaY * 0.0011), 16, 62);
    }, { passive: false });
    dom.addEventListener('contextmenu', e => e.preventDefault());
  }

  window.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      paused = !paused;
      const el = document.getElementById('hud-pause');
      if (el) el.classList.toggle('show', paused);
    }
  });
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  /* ---------- 旋钮 ---------- */
  let progressTarget = null;
  function onKnobChange(k) {
    if (k.name === '流年') {
      speed = Math.abs(k.value - 1) < 0.07 ? 1 : k.value;
      k.value = speed;
    } else if (k.name === '时节') {
      progressTarget = wrap01(k.value);
    } else if (k.name === '风雨') {
      weather = k.value;
    }
  }
  function setKnobRotation(k, v) {
    k.knob.rotation.y = k.baseRot + clamp((v - k.min) / (k.max - k.min), 0, 1) * k.range;
  }
  function toastKnob(k) {
    const el = document.getElementById('hud-toast');
    if (!el) return;
    let txt = '';
    if (k.name === '流年') txt = speed === 0 ? '流年 · 静止' : '流年 ×' + speed.toFixed(1);
    else if (k.name === '风雨') txt = '风雨 ×' + weather.toFixed(1);
    else txt = '时节 · ' + seasonName(yearT);
    el.textContent = txt;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 1600);
  }

  /* ---------- HUD ---------- */
  const SEASON_NAMES = ['早春', '仲春', '暮春', '初夏', '仲夏', '暮夏', '初秋', '仲秋', '深秋', '初冬', '仲冬', '隆冬'];
  function seasonName(t) { return SEASON_NAMES[Math.floor(wrap01(t + 1 / 24) * 12) % 12]; }
  let hudAcc = 0;
  function updateHUD(dt, dayInfo) {
    hudAcc += dt;
    if (hudAcc < 0.25) return;
    hudAcc = 0;
    const el = document.getElementById('hud-season');
    if (!el) return;
    let phase = '午后';
    if (dayInfo.night > 0.75) phase = '夜';
    else if (dayInfo.dusk > 0.25 && dayT > 0.5) phase = '暮';
    else if (dayInfo.dayT < dayInfo.rise + 0.24 || (dayInfo.morning || 0) > 0.4) phase = '晨';
    el.textContent = `${seasonName(yearT)} · ${phase}`;
  }

  /* ---------- 时钟与季节 ---------- */
  let curS = null, lastSeasonT = -9, ambTime = 0, simTime = 0;
  function seasonUpdate(force) {
    if (!force && Math.abs(K.wrapDelta(yearT - lastSeasonT)) < 0.0004) return;
    curS = G.season.state(yearT);
    G.world.updateSeason(yearT, curS);
    G.life.updateSeason(yearT, curS);
    G.air.updateSeason(curS);
    lastSeasonT = yearT;
  }

  /* ---------- 主循环 ---------- */
  let lastFrame = performance.now(), frames = 0, adaptAcc = 0, adaptMs = 0, adaptN = 0;
  const basePR = () => Math.min(window.devicePixelRatio || 1, eco ? 1.25 : 1.75);
  let pr = 0;
  const errors = [];
  window.addEventListener('error', e => errors.push(String(e.message)));
  window.__GARDEN = { get yearT() { return yearT; }, get dayT() { return dayT; }, get paused() { return paused; }, errors };
  /* 测试钩子：可确定性驱动帧（step 参数为固定步长秒数） */
  window.__GARDEN.step = step;
  window.__GARDEN.render = render;
  function step(dt) {
    /* 时节旋钮的平滑追赶；否则自由流逝 */
    if (progressTarget != null) {
      const d = K.wrapDelta(progressTarget - yearT);
      if (Math.abs(d) < 0.0008 && !drag) progressTarget = null;
      else yearT = wrap01(yearT + d * Math.min(1, dt * 2.2));
    } else if (!paused) {
      yearT = wrap01(yearT + dt / YEAR_SEC * speed);
    }
    if (!paused) dayT = wrap01(dayT + dt / DAY_SEC);
    simTime += paused ? 0 : dt;
    ambTime += dt;
    seasonUpdate(false);
    /* 昼夜模型 */
    const di = G.season.sun(dayT, yearT);
    di.dayT = dayT;
    di.morning = K.ss(di.rise - 0.10, di.rise + 0.03, dayT) * (1 - K.ss(di.rise + 0.08, di.rise + 0.22, dayT));
    /* 各子系统 */
    G.air.tick(paused ? 0 : dt, ambTime, simTime, di, curS, weather);
    G.life.tick(paused ? 0 : dt, curS, ambTime);
    G.world.waterUniforms.uTime.value = ambTime;
    G.world.waterUniforms.uSky.value.copy(G.air.horizon);
    G.world.waterUniforms.uSunDir.value.copy(G.air.sunDirNow);
    G.world.waterUniforms.uSunCol.value.copy(G.air.sunColNow);
    /* 旋钮视觉 */
    for (const k of G.world.knobs) {
      if (k.name === '时节' && progressTarget == null) setKnobRotation(k, yearT);
      else setKnobRotation(k, k.value);
    }
    /* 相机 */
    orbit.radius += (orbit.rTarget - orbit.radius) * Math.min(1, dt * 6);
    orbit.idle += dt;
    if (orbit.idle > 6) orbit.auto = Math.min(1, orbit.auto + dt * 0.5);
    else orbit.auto = Math.max(0, orbit.auto - dt * 2);
    orbit.theta += dt * 0.055 * orbit.auto;
    applyCamera();
    updateHUD(dt, di);
    window.__GARDEN.ice = curS.ice; window.__GARDEN.snow = curS.snowGround;
  }

  function render() {
    const t0 = performance.now();
    renderer.render(scene, camera);
    return performance.now() - t0;
  }

  function loop(now) {
    M._raf = requestAnimationFrame(loop);
    const interval = 1000 / fpsCap;
    let dtReal = (now - lastFrame) / 1000;
    if (dtReal < interval / 1000 - 0.0018) return;
    lastFrame = now;
    const dt = testMode ? 1 / testFps : Math.min(dtReal, 0.1);
    step(dt);
    const ms = render();
    /* 自适应分辨率（节能） */
    if (!testMode && !stillMode) {
      adaptMs += ms; adaptN++; adaptAcc += dtReal;
      if (adaptAcc > 2.5 && adaptN > 20) {
        const avg = adaptMs / adaptN;
        if (avg > 26 && pr > 0.75) { pr = Math.max(0.75, pr - 0.2); renderer.setPixelRatio(pr); }
        else if (avg < 13 && pr < basePR()) { pr = Math.min(basePR(), pr + 0.15); renderer.setPixelRatio(pr); }
        adaptMs = 0; adaptN = 0; adaptAcc = 0;
      }
    }
    frames++;
    if (testMode && frames >= testFrames) {
      const out = {
        frames, yearT: +yearT.toFixed(4), dayT: +dayT.toFixed(4),
        drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
        fps: testFps, errors: errors.slice()
      };
      console.log('[GARDEN-TEST]', JSON.stringify(out));
      document.title = 'GARDEN-TEST-DONE';
      cancelAnimationFrame(M._raf);
    }
  }

  /* ---------- 启动 ---------- */
  M.start = function () {
    try {
      initRenderer();
    } catch (err) {
      const fb = document.getElementById('fallback');
      if (fb) fb.style.display = 'flex';
      return;
    }
    pr = basePR();
    window.__GARDEN.camera = camera;
    G.world.init();
    G.life.init();
    G.air.init();
    seasonUpdate(true);
    bindPointer(renderer.domElement);
    /* 初始旋钮位置 */
    for (const k of G.world.knobs) {
      if (k.name === '流年') k.value = 1;
      if (k.name === '时节') k.value = yearT;
      if (k.name === '风雨') k.value = 1;
      setKnobRotation(k, k.name === '时节' ? yearT : k.value);
    }
    document.getElementById('hud-pause') && document.getElementById('hud-pause').classList.toggle('show', paused);
    setTimeout(() => { const h = document.getElementById('hud-hint'); if (h) h.classList.add('fade'); }, 9000);

    if (stillMode) {
      step(1 / 60); step(1 / 60);
      render();
      document.title = 'GARDEN-STILL';
      window.__GARDEN_READY = true;
      return;
    }
    if (testMode) {
      /* 测试模式：后台标签页中 rAF 会暂停，改用定时器驱动（浏览器会自动节流，CPU 占用很低） */
      const tickTest = () => {
        step(1 / testFps);
        const ms = render();
        frames++;
        adaptMs += ms; adaptN++;
        if (frames >= testFrames) {
          const out = {
            frames, yearT: +yearT.toFixed(4), dayT: +dayT.toFixed(4),
            drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
            fps: testFps, avgRenderMs: +(adaptMs / Math.max(adaptN, 1)).toFixed(2),
            errors: errors.slice()
          };
          console.log('[GARDEN-TEST]', JSON.stringify(out));
          document.title = 'GARDEN-TEST-DONE';
          window.__GARDEN_TEST = out;
          return;
        }
        M._raf = setTimeout(tickTest, 0);
      };
      M._raf = setTimeout(tickTest, 0);
    } else {
      M._raf = requestAnimationFrame(t => { lastFrame = t; loop(t); });
    }
    window.__GARDEN_READY = true;
  };
  return M;
})();

window.addEventListener('DOMContentLoaded', () => G.main.start());
