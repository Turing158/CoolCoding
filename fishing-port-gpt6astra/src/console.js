const formatTime = (seconds, precision = 1) => {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${(seconds % 60).toFixed(precision).padStart(3 + precision, '0')}`;
};

export function createPlaybackConsole(actions) {
  const panel = document.createElement('details');
  panel.id = 'playback-console';
  panel.className = 'scene-console';
  panel.open = !matchMedia('(max-width: 600px)').matches;
  panel.innerHTML = `
    <summary aria-label="展开或收起播放控制台">
      <span class="console-heading"><strong>晴雨港 · 控制台</strong><span class="console-status" id="playback-status"></span></span>
    </summary>
    <div class="console-body">
      <div class="console-mode" role="group" aria-label="观看模式">
        <button type="button" id="mode-free" aria-pressed="true">自由观看</button>
        <button type="button" id="mode-tour" aria-pressed="false">镜头漫游</button>
      </div>
      <div class="console-time"><label for="scene-time">场景时间</label><output id="time-label" for="scene-time"></output></div>
      <input class="console-timeline" id="scene-time" type="range" min="0" max="120" step="0.001" value="0">
      <div class="console-transport">
        <button class="console-play" type="button" id="play-toggle">暂停</button>
        <button type="button" id="play-restart">从头开始</button>
        <button type="button" id="play-step" title="暂停后，按所选帧率前进一帧">下一帧</button>
      </div>
      <div class="console-settings">
        <label for="play-fps">帧率上限<select id="play-fps">
          <option value="3">3 fps · 省电</option><option value="6">6 fps</option><option value="12">12 fps</option>
          <option value="24">24 fps</option><option value="30">30 fps</option><option value="60">60 fps</option>
        </select></label>
        <label for="play-speed">播放速度<select id="play-speed">
          <option value="0.25">0.25 ×</option><option value="0.5">0.5 ×</option><option value="1">1 ×</option><option value="2">2 ×</option>
        </select></label>
      </div>
      <div class="console-footer">
        <button type="button" id="view-reset">重置视角</button>
        <label class="console-loop"><input id="play-loop" type="checkbox" checked>循环漫游</label>
      </div>
      <p class="console-measured" id="playback-measured"></p>
    </div>`;
  document.body.append(panel);
  const get = id => panel.querySelector(`#${id}`);
  const elements = Object.fromEntries(['playback-status', 'mode-free', 'mode-tour', 'scene-time', 'time-label', 'play-toggle', 'play-step', 'play-fps', 'play-speed', 'play-loop', 'playback-measured'].map(id => [id, get(id)]));
  get('play-toggle').addEventListener('click', actions.toggle);
  get('play-restart').addEventListener('click', actions.restart);
  get('play-step').addEventListener('click', actions.step);
  get('mode-free').addEventListener('click', () => actions.mode('free'));
  get('mode-tour').addEventListener('click', () => actions.mode('tour'));
  get('view-reset').addEventListener('click', actions.resetView);
  get('scene-time').addEventListener('input', event => actions.seek(Number(event.target.value)));
  get('play-fps').addEventListener('change', event => actions.fps(Number(event.target.value)));
  get('play-speed').addEventListener('change', event => actions.speed(Number(event.target.value)));
  get('play-loop').addEventListener('change', event => actions.loop(event.target.checked));
  window.addEventListener('keydown', event => {
    if (event.code !== 'Space' || event.repeat || event.target.closest('button, input, select, summary, textarea, a') || panel.hidden) return;
    event.preventDefault();
    actions.toggle();
  });
  let previousText = '';
  return {
    setExporting(value) { panel.hidden = value; },
    sync(state) {
      if (panel.hidden) return;
      const { playing, mode, time, fps, speed, loop, actualFps } = state;
      elements['playback-status'].textContent = `${playing ? '播放中' : '已暂停'} · ${fps} fps${mode === 'tour' ? ' · 漫游' : ''}`;
      elements['mode-free'].setAttribute('aria-pressed', String(mode === 'free'));
      elements['mode-tour'].setAttribute('aria-pressed', String(mode === 'tour'));
      elements['play-toggle'].textContent = playing ? '暂停' : '播放';
      elements['play-toggle'].setAttribute('aria-label', playing ? '暂停播放' : '继续播放');
      elements['play-step'].disabled = playing;
      elements['scene-time'].max = mode === 'tour' ? '60' : String(Math.max(120, Math.ceil(time / 60) * 60));
      elements['scene-time'].value = String(time);
      const timeText = formatTime(time, playing ? 1 : 3) + (mode === 'tour' ? ' / 01:00.0' : '');
      if (timeText !== previousText) { elements['time-label'].textContent = timeText; previousText = timeText; }
      if (![...elements['play-fps'].options].some(option => Number(option.value) === fps)) elements['play-fps'].add(new Option(`${fps} fps`, String(fps)));
      elements['play-fps'].value = String(fps);
      elements['play-speed'].value = String(speed);
      elements['play-loop'].checked = loop;
      elements['play-loop'].disabled = mode !== 'tour';
      elements['playback-measured'].textContent = playing ? `实测 ${actualFps ? actualFps.toFixed(1) + ' fps' : '—'} · 空格暂停 / 播放` : mode === 'tour' ? '已暂停 · 拖动时间轴或逐帧查看' : '已暂停 · 可逐帧查看，拖动仍可调整视角';
    },
  };
}
