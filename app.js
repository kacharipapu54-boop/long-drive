/* ==========================================================================
   LONG DRIVE RADIO — application logic
   Vanilla JavaScript. No frameworks, no build step.

   Music comes from YouTube's official IFrame Player API only:
     • nothing is downloaded, scraped or extracted
     • YouTube's ads & restrictions are never bypassed
     • videos whose uploader disabled embedding are skipped automatically

   Sections:
     1. Helpers & state
     2. Track list (from youtube-playlist.js)
     3. YouTube player (IFrame API)
     4. Queue / next / prev / shuffle / repeat
     5. Controls
     6. Progress & seek
     7. Visualizer (CSS/JS bars — reacts to playback state)
     8. Metadata (oEmbed titles)
     9. Sheets: playlist / stats
    10. Drawer, about modal, road mode
    11. Share, keyboard, media session
    12. Ambient scene parallax
    13. Init
   ========================================================================== */
(function () {
  'use strict';

  /* ----------------------------- helpers ----------------------------- */
  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var LS = {
    shuffle: 'ldr_shuffle', repeat: 'ldr_repeat', volume: 'ldr_volume',
    muted: 'ldr_muted', road: 'ldr_road',
    stats: 'ldr_stats', meta: 'ldr_meta'
  };
  function storeGet(key, fallback) {
    try { var v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); }
    catch (e) { return fallback; }
  }
  function storeSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* private mode */ }
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmt(sec) {
    sec = Math.max(0, isFinite(sec) ? Math.floor(sec) : 0);
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function fmtDrive(sec) {
    sec = Math.floor(sec);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function parseYouTubeId(url) {
    if (!url) return null;
    var m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isMobileLayout = function () { return window.matchMedia('(max-width: 768px)').matches; };

  /* ----------------------------- tracks ----------------------------- */
  var rawList = (typeof YOUTUBE_PLAYLIST !== 'undefined' ? YOUTUBE_PLAYLIST : (window.YOUTUBE_PLAYLIST || [])).filter(Boolean);
  var TRACKS = [];
  rawList.forEach(function (u) {
    var url = typeof u === 'string' ? u : (u && u.url);
    var id = parseYouTubeId(url);
    if (id) TRACKS.push({ i: TRACKS.length, url: url, id: id, title: null, artist: null });
  });

  /* ----------------------------- state ----------------------------- */
  var S = {
    started: false,
    playing: false,
    order: [],
    pos: -1,
    shuffle: !!storeGet(LS.shuffle, false),
    repeat: storeGet(LS.repeat, 0),            // 0 = radio loop, 1 = one, 2 = loop all
    volume: storeGet(LS.volume, 85),
    muted: !!storeGet(LS.muted, false),
    road: !!storeGet(LS.road, false),
    stats: storeGet(LS.stats, { songs: 0, seconds: 0 }),
    draggingVol: false,
    dragging: false,
    draggingRm: false,
    tickCount: 0,
    lastCounted: null
  };

  /* ----------------------------- site config ----------------------------- */
  var SITE_CFG = (typeof SITE !== 'undefined' ? SITE : (window.SITE || {})) || {};
  function applySiteConfig() {
    var name = SITE_CFG.name || 'LONG DRIVE RADIO';
    var tagline = SITE_CFG.tagline || "For drives that shouldn't end.";
    var parts = String(name).split(/\s+/).filter(Boolean);
    var line2 = parts.length > 1 ? parts.pop() : '';
    var line1 = parts.join(' ') || line2;

    // document title + social meta
    document.title = name + ' — ' + tagline;
    ['og:title', 'twitter:title'].forEach(function (p) {
      var m = document.querySelector('meta[property="' + p + '"]');
      if (m) m.setAttribute('content', name + ' — ' + tagline);
    });
    ['og:description', 'twitter:description'].forEach(function (p) {
      var m = document.querySelector('meta[property="' + p + '"]');
      if (m) m.setAttribute('content', tagline);
    });

    // hero text
    if ($('heroLine1')) $('heroLine1').textContent = line1;
    if ($('heroLine2')) $('heroLine2').textContent = line2;
    if ($('heroSub')) $('heroSub').textContent = tagline;
    if ($('heroCaption')) $('heroCaption').textContent = SITE_CFG.caption || '';

    // brand marks (topbar + drawer)
    $$('.brand-text').forEach(function (el) {
      var b = el.querySelector('b'), em = el.querySelector('em');
      if (b) b.textContent = line1;
      if (em) em.textContent = line2;
    });

    // credit line at the bottom of the hero
    if ($('heroFoot')) {
      $('heroFoot').textContent = 'Made with ❤️ for music & long roads · © ' + (SITE_CFG.year || new Date().getFullYear()) + ' ' + name;
    }

    // Instagram — every link on the site updates from the config
    var instaUrl = SITE_CFG.instagramUrl || 'https://www.instagram.com/';
    var handle = SITE_CFG.instagramHandle || '';
    $$('a.insta-link').forEach(function (a) { a.setAttribute('href', instaUrl); });
    $$('.insta-handle').forEach(function (s) { s.textContent = handle ? '@' + handle : ''; });

    // about modal intro
    if ($('aboutCopy1')) {
      $('aboutCopy1').innerHTML = '<strong>' + esc(name) + '</strong> is a cinematic music experience made for road trips, night drives and endless highways.';
    }
  }

  /* ----------------------------- DOM refs ----------------------------- */
  var body = document.body;
  var btnStart = $('btnStart');
  var trackTitle = $('trackTitle'), trackArtist = $('trackArtist');
  var artImg = $('artImg'), rmArt = $('rmArt');
  var btnPlay = $('btnPlay'), rmPlay = $('rmPlay');
  var btnPrev = $('btnPrev'), btnNext = $('btnNext'), rmPrev = $('rmPrev'), rmNext = $('rmNext');
  var btnShuffle = $('btnShuffle'), btnRepeat = $('btnRepeat');
  var btnVol = $('btnVol'), volSlider = $('volSlider');
  var wavebar = $('wavebar'), waveBars = $('waveBars'), waveSeek = $('waveSeek');
  var curTime = $('curTime'), durTime = $('durTime'), rmCur = $('rmCur'), rmDur = $('rmDur'), rmSeek = $('rmSeek');
  var btnPlaylist = $('btnPlaylist'), btnExpand = $('btnExpand');
  var sheet = $('sheet'), sheetBackdrop = $('sheetBackdrop'), sheetTitle = $('sheetTitle'), sheetBody = $('sheetBody');
  var modal = $('aboutModal'), qrModal = $('qrModal'), modalBackdrop = $('modalBackdrop');
  var drawer = $('drawer'), drawerBackdrop = $('drawerBackdrop'), btnMenu = $('btnMenu');
  var roadMode = $('roadMode');
  var toastEl = $('toast');
  var playerEl = $('player');
  var barEls = [];

  /* ================================================================
     YOUTUBE PLAYER (official IFrame API)
     ================================================================ */
  var player = null, apiReady = false, pending = null, apiLoading = false;

  /* ---------- environment checks (why songs may not play) ---------- */
  function envProblem() {
    var loc = window.location;
    if (loc.protocol === 'file:') {
      return 'YouTube blocks playback from <b>file://</b> — serve the folder over HTTP instead: run <b>perl scripts/dev-server.pl 8000</b> and open <b>http://localhost:8000</b> (or deploy to GitHub Pages).';
    }
    if (loc.protocol === 'http:' && loc.hostname !== 'localhost' && loc.hostname !== '127.0.0.1' && loc.hostname !== '::1') {
      return 'YouTube only plays on <b>localhost</b> or an <b>https</b> URL — this plain-http address is blocked. Use <b>http://localhost:8000</b> or your deployed https link.';
    }
    return null;
  }
  function showEnvBanner(html) {
    var el = $('envBanner'), tx = $('envBannerText');
    if (!el || !tx) return;
    tx.innerHTML = html;
    el.hidden = false;
  }
  function hideEnvBanner() {
    var el = $('envBanner');
    if (el) el.hidden = true;
  }

  function loadYouTubeAPI() {
    if (window.YT && window.YT.Player) { apiReady = true; createPlayer(); return; }
    if (apiLoading) return;
    apiLoading = true;
    window.onYouTubeIframeAPIReady = function () {
      apiReady = true;
      apiLoading = false;
      createPlayer();
    };
    var s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = function () {
      apiLoading = false;
      toast("Couldn't load the YouTube player. Check your connection.");
      showEnvBanner("Couldn't load YouTube's player — an <b>ad blocker</b> or missing connection can cause this. Allow <b>youtube.com</b>, check your connection, then reload.");
    };
    document.head.appendChild(s);
  }

  function createPlayer() {
    if (player || !window.YT || !window.YT.Player) return;
    player = new YT.Player('ytPlayer', {
      width: '320',
      height: '180',
      videoId: TRACKS.length ? TRACKS[0].id : undefined,
      playerVars: {
        controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3,
        modestbranding: 1, playsinline: 1, rel: 0
      },
      events: {
        onReady: function () {
          runPending();
          applyVolume();   // restore saved volume/mute on the real player
        },
        onStateChange: onPlayerState,
        onError: onPlayerError
      }
    });
  }

  function ensurePlayer(cb) {
    if (player && apiReady) { cb(); return; }
    pending = cb;
    loadYouTubeAPI();
  }
  function runPending() {
    if (pending) { var c = pending; pending = null; c(); }
  }

  function onPlayerState(e) {
    var PS = window.YT && window.YT.PlayerState;
    if (e.data === PS.ENDED) {
      S.playing = false;
      renderPlayState();
      stopTicker();
      stopViz();
      advance(1);
      return;
    }
    if (e.data === PS.PLAYING) {
      S.playing = true;
      body.classList.add('started');
      renderPlayState();
      startTicker();
      startViz();
      countSong();
      syncMetaFromPlayer(e.target);
      cueNext();
      errorStreak = 0;
      if (!envProblem()) hideEnvBanner();   // playback works → clear hints
    } else if (e.data === PS.PAUSED) {
      S.playing = false;
      renderPlayState();
      stopTicker();
      stopViz();
      persistStats();
    }
  }

  var YT_ERROR_MSG = {
    2: 'This video ID is invalid — skipping.',
    5: 'Your browser couldn\'t play this video (HTML5 error).',
    100: 'This video was removed or is unavailable — skipping.',
    101: 'This video can\'t be embedded by its owner — skipping.',
    150: 'This video can\'t be embedded by its owner — skipping.'
  };
  var errorStreak = 0;
  function onPlayerError(e) {
    window.__ldrYtError = e && e.data;   // diagnostic hook
    stopViz();
    var code = e && e.data;
    toast(YT_ERROR_MSG[code] || "Can't play this track right now.");
    errorStreak = (code === 2 || code === 100 || code === 101 || code === 150) ? errorStreak + 1 : 0;
    if (errorStreak >= 3) {
      showEnvBanner("Several videos failed to play — most of the links in <b>youtube-playlist.js</b> can't be embedded or were removed. Replace them with playable links (any normal music video from T-Series, VEVO, Topic or lyrics channels).");
    }
    setTimeout(function () { advance(1); }, 1500);
  }

  /* ================================================================
     QUEUE
     ================================================================ */
  function currentTrack() {
    return (S.pos >= 0 && S.order.length) ? TRACKS[S.order[S.pos]] : null;
  }

  function buildOrder(keepCurrent) {
    var n = TRACKS.length;
    var idx = (S.pos >= 0 && S.order.length) ? S.order[S.pos] : null;
    if (!S.shuffle) {
      S.order = TRACKS.map(function (t) { return t.i; });
      if (keepCurrent && idx != null) {
        while (S.order[0] !== idx) S.order.push(S.order.shift());
      }
    } else {
      var rest = TRACKS.map(function (t) { return t.i; });
      if (keepCurrent && idx != null) rest = rest.filter(function (x) { return x !== idx; });
      for (var i = rest.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = rest[i]; rest[i] = rest[j]; rest[j] = tmp;
      }
      S.order = keepCurrent && idx != null ? [idx].concat(rest) : rest;
    }
    if (!n) S.order = [];
  }

  function advance(dir) {
    if (!TRACKS.length || !S.started) return;
    if (S.repeat === 1 && S.pos >= 0) { playTrackIndex(S.order[S.pos]); return; }
    var next = S.pos + dir;
    if (next < 0) next = S.order.length - 1;
    if (next >= S.order.length) next = 0;
    S.pos = next;
    playTrackIndex(S.order[S.pos]);
  }

  function playTrackIndex(ti) {
    var t = TRACKS[ti];
    if (!t) return;
    S.pos = S.order.indexOf(ti);
    if (S.pos < 0) { buildOrder(false); S.pos = S.order.indexOf(ti); }
    ensurePlayer(function () {
      player.loadVideoById(t.id);
      renderPlayerInfo();
      renderSheet();
    });
  }

  function startDrive() {
    if (!TRACKS.length) { toast('No tracks in youtube-playlist.js yet — add some links.'); return; }
    var envMsg = envProblem();
    if (envMsg) toast('⚠ YouTube is blocked in this environment — see the hint on screen.');
    if (!S.started) {
      S.started = true;
      body.classList.add('started');
      buildOrder(false);
      S.pos = 0;
      playTrackIndex(S.order[0]);
    } else {
      ensurePlayer(function () { player.playVideo(); });
    }
  }

  function togglePlay() {
    if (!TRACKS.length) return;
    if (!S.started) { startDrive(); return; }
    ensurePlayer(function () {
      if (S.playing) player.pauseVideo();
      else player.playVideo();
    });
  }

  function prevTrack() {
    if (!TRACKS.length || !S.started || !player) return;
    var cur = player.getCurrentTime ? player.getCurrentTime() : 0;
    if (cur > 3) { player.seekTo(0, true); }
    else advance(-1);
  }

  function cueNext() {
    if (!S.started || !player || !player.cueVideoById) return;
    var n = S.order.length;
    if (n < 2) return;
    var nx = S.pos + 1;
    if (nx >= n) nx = 0;
    try { player.cueVideoById(TRACKS[S.order[nx]].id); } catch (e) { /* ignore */ }
  }

  /* ================================================================
     METADATA (oEmbed — titles, artists, no API key needed)
     ================================================================ */
  var META_TTL = 7 * 24 * 3600 * 1000;
  // metadata is cached by VIDEO ID so old titles never leak onto
  // new songs when links in the queue change
  function applyMetaMap(byId) {
    if (!byId) return;
    TRACKS.forEach(function (t) {
      var m = byId[t.id];
      if (m && m.title) { t.title = m.title; t.artist = m.artist || 'YouTube'; }
    });
    renderPlayerInfo();
    renderSheet();
  }
  function fetchMeta() {
    var cached = storeGet(LS.meta, null);
    if (cached && cached.ts && Date.now() - cached.ts < META_TTL && cached.byId) {
      applyMetaMap(cached.byId);
      return;
    }
    if (!TRACKS.length) return;
    var jobs = TRACKS.map(function (t) {
      return fetch('https://www.youtube.com/oembed?url=' + encodeURIComponent(t.url) + '&format=json')
        .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('bad')); })
        .then(function (j) { return { id: t.id, title: j.title, artist: j.author_name }; })
        .catch(function () { return { id: t.id, title: null, artist: null }; });
    });
    Promise.all(jobs).then(function (list) {
      var byId = {};
      list.forEach(function (m) { if (m && m.id) byId[m.id] = { title: m.title, artist: m.artist }; });
      applyMetaMap(byId);
      try {
        storeSet(LS.meta, { ts: Date.now(), byId: byId });
      } catch (e) { /* quota */ }
    });
  }
  function syncMetaFromPlayer(yt) {
    try {
      var vd = yt.getVideoData();
      var t = currentTrack();
      if (vd && vd.title && t) { t.title = vd.title; t.artist = vd.author || t.artist; }
    } catch (e) { /* ignore */ }
    renderPlayerInfo();
    renderSheet();
  }

  /* ================================================================
     RENDERING
     ================================================================ */
  function renderPlayerInfo() {
    var t = currentTrack();
    trackTitle.textContent = t ? (t.title || 'Track ' + (t.i + 1)) : 'Ready when you are';
    trackArtist.textContent = t ? (t.artist || 'YouTube') : 'Press START DRIVE';
    var src = t ? 'https://i.ytimg.com/vi/' + t.id + '/mqdefault.jpg' : '';
    if (t) { artImg.src = src; rmArt.src = src; }
    try {
      if ('mediaSession' in navigator && t) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: t.title || ('Track ' + (t.i + 1)),
          artist: t.artist || 'YouTube',
          album: SITE_CFG.name || 'Long Drive Radio',
          artwork: [{ src: 'https://i.ytimg.com/vi/' + t.id + '/hqdefault.jpg', sizes: '480x360', type: 'image/jpeg' }]
        });
      }
    } catch (e) { /* older browsers */ }
  }

  function setIcon(use, name) {
    use.setAttribute('href', '#i-' + name);
  }

  function renderPlayState() {
    var playing = S.playing;
    setIcon($('playIco'), playing ? 'pause' : 'play');
    setIcon($('rmPlayIco'), playing ? 'pause' : 'play');
    btnPlay.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    rmPlay.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    $('btnStart').querySelector('use').setAttribute('href', playing ? '#i-pause' : '#i-play');
  }

  function renderShuffle() {
    btnShuffle.classList.toggle('on', S.shuffle);
    btnShuffle.setAttribute('aria-pressed', S.shuffle);
  }

  function renderRepeat() {
    var on = S.repeat !== 0;
    btnRepeat.classList.toggle('on', on);
    btnRepeat.setAttribute('aria-pressed', on);
    btnRepeat.setAttribute('aria-label', S.repeat === 1 ? 'Repeat one' : (on ? 'Repeat all' : 'Repeat off'));
    btnRepeat.setAttribute('title', S.repeat === 1 ? 'Repeat one' : (on ? 'Repeat all' : 'Repeat'));
    setIcon(btnRepeat.querySelector('use'), S.repeat === 1 ? 'repeat-one' : 'repeat');
  }

  function renderVol() {
    setIcon($('volIco'), S.muted || S.volume === 0 ? 'mute' : 'vol');
    btnVol.setAttribute('aria-label', S.muted ? 'Unmute' : 'Mute');
    if (!S.draggingVol) volSlider.value = S.volume;
  }

  function renderRoadModeButtons() {
    var on = S.road;
    $('btnRoadMode').classList.toggle('on', on);
    $('btnRoadMode2').classList.toggle('on', on);
    $('btnRoadMode').setAttribute('aria-pressed', on);
    $('btnRoadMode2').setAttribute('aria-pressed', on);
    roadMode.setAttribute('aria-hidden', String(!on));
  }

  /* ================================================================
     TICKER (progress) + DRIVE STATS
     ================================================================ */
  var tickerId = null;
  function startTicker() {
    if (tickerId) return;
    tickerId = setInterval(tick, 500);
  }
  function stopTicker() {
    if (tickerId) { clearInterval(tickerId); tickerId = null; }
  }
  function tick() {
    if (!player) return;
    var dur = player.getDuration ? player.getDuration() : 0;
    var cur = player.getCurrentTime ? player.getCurrentTime() : 0;
    if (!S.dragging) updateProgress(cur, dur);
    if (S.playing) S.stats.seconds += 0.5;
    if (++S.tickCount % 10 === 0) persistStats();
  }
  function persistStats() {
    storeSet(LS.stats, S.stats);
    if (sheetOpenKind === 'stats') renderSheet();
  }
  function countSong() {
    var t = currentTrack();
    if (!t || S.lastCounted === t.id) return;
    S.lastCounted = t.id;
    S.stats.songs += 1;
    persistStats();
  }

  function updateProgress(cur, dur) {
    var r = (isFinite(dur) && dur > 0) ? cur / dur : 0;
    if (!isFinite(r)) r = 0;
    curTime.textContent = fmt(cur);
    durTime.textContent = fmt(dur);
    rmCur.textContent = fmt(cur);
    rmDur.textContent = fmt(dur);
    waveSeek.style.width = (r * 100).toFixed(2) + '%';
    wavebar.setAttribute('aria-valuenow', String(Math.round(r * 100)));
    if (isFinite(dur) && dur > 0) rmSeek.max = String(Math.round(dur));
    if (!S.draggingRm) rmSeek.value = String(Math.round(cur));
    colorBars(r);
  }

  function colorBars(ratio) {
    var n = barEls.length;
    if (!n) return;
    var blue = '#3B82F6', gray = '#E2E8F0';
    for (var i = 0; i < n; i++) {
      barEls[i].style.background = (i + 0.5) / n <= ratio ? blue : gray;
    }
  }

  /* ================================================================
     VISUALIZER (subtle animated bars; still when paused)
     ================================================================ */
  var rafId = null, vizT0 = 0;
  function initBars() {
    var w = wavebar.clientWidth || 300;
    var n = Math.max(14, Math.min(36, Math.floor(w / 5)));
    waveBars.innerHTML = '';
    barEls = [];
    for (var i = 0; i < n; i++) {
      var s = document.createElement('span');
      waveBars.appendChild(s);
      barEls.push(s);
    }
    colorBars(0);
  }
  function startViz() {
    if (reducedMotion) return;
    if (rafId) return;
    vizT0 = performance.now();
    vizLoop();
  }
  function vizLoop() {
    var t = (performance.now() - vizT0) * 0.001;
    for (var i = 0; i < barEls.length; i++) {
      var n = Math.sin(t * 1.8 + i * 0.62) * 0.5 + Math.sin(t * 3.1 + i * 1.31) * 0.3 + Math.sin(t * 0.9 + i * 0.23) * 0.2;
      var v = 0.18 + 0.55 * (0.5 + 0.5 * n);
      barEls[i].style.transform = 'scaleY(' + v.toFixed(3) + ')';
    }
    rafId = requestAnimationFrame(vizLoop);
  }
  function stopViz() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    for (var i = 0; i < barEls.length; i++) barEls[i].style.transform = 'scaleY(.2)';
  }

  /* ================================================================
     SEEk
     ================================================================ */
  function seekRatioFromEvent(ev) {
    var r = wavebar.getBoundingClientRect();
    var x = (ev.clientX - r.left) / r.width;
    return Math.min(1, Math.max(0, x));
  }
  function seekToRatio(ratio) {
    if (!player) return;
    var dur = player.getDuration ? player.getDuration() : 0;
    if (!isFinite(dur) || dur <= 0) return;
    var cur = ratio * dur;
    player.seekTo(cur, true);
    updateProgress(cur, dur);
  }

  /* ================================================================
     SHEETS (playlist / stats)
     ================================================================ */
  var sheetOpenKind = null;

  function openSheet(kind) {
    sheetOpenKind = kind;
    renderSheet();
    sheet.classList.add('open');
    sheetBackdrop.classList.add('open');
    sheet.setAttribute('aria-hidden', 'false');
  }
  function closeSheet() {
    sheetOpenKind = null;
    sheet.classList.remove('open');
    sheetBackdrop.classList.remove('open');
    sheet.setAttribute('aria-hidden', 'true');
  }

  function rowHTML(t, opts) {
    opts = opts || {};
    var title = esc(t.title || ('Track ' + (t.i + 1)));
    var artist = esc(t.artist || 'YouTube');
    var thumb = 'https://i.ytimg.com/vi/' + t.id + '/mqdefault.jpg';
    var num = opts.num != null ? '<span class="row-num">' + opts.num + '</span>' : '';
    var state = opts.playing
      ? '<span class="row-playing" aria-hidden="true"><i></i><i></i><i></i></span>'
      : '';
    return '<div class="track-row' + (opts.active ? ' active' : '') + '" data-ti="' + t.i + '" role="button" tabindex="0" ' +
      'aria-label="Play ' + title + '">' +
      '<img class="row-art" src="' + thumb + '" alt="" loading="lazy" decoding="async">' +
      '<span class="row-meta"><span class="row-title">' + title + '</span>' +
      '<span class="row-artist">' + artist + '</span></span>' + state + num + '</div>';
  }

  function renderSheet() {
    if (!sheetOpenKind) return;
    var titles = {
      playlist: 'PLAYLIST',
      stats: 'STATS'
    };
    sheetTitle.textContent = titles[sheetOpenKind] || 'PANEL';
    var html = '';

    if (sheetOpenKind === 'playlist') {
      if (!TRACKS.length) {
        html = '<p class="empty-state">No songs in the queue yet.<br>Add YouTube links to <strong>youtube-playlist.js</strong>.</p>';
      } else {
        var t = currentTrack();
        html += '<p class="sheet-label">NOW PLAYING</p>';
        if (t) {
          html += rowHTML(t, { active: true, playing: true });
        } else {
          html += '<p class="empty-state">Nothing playing yet — press START DRIVE.</p>';
        }
        html += '<p class="sheet-label">UP NEXT</p>';
        if (S.started && S.order.length) {
          var out = [];
          for (var k = 1; k <= S.order.length; k++) {
            var ti = S.order[(S.pos + k) % S.order.length];
            out.push(rowHTML(TRACKS[ti], { num: String(k) }));
          }
          html += out.join('');
        } else {
          html += '<p class="empty-state">The full queue plays in order — shuffle changes it.</p>';
        }
        html += '<p class="sheet-note">Songs stream through YouTube\'s official player. One ends, the next begins — it never stops. Queue length: <strong>' + TRACKS.length + '</strong> songs.</p>';
      }
    } else if (sheetOpenKind === 'stats') {
      html = '<p class="sheet-label">YOUR DRIVE</p><div class="stats-grid">' +
        '<div class="stat"><span class="stat-num">' + S.stats.songs + '</span><span class="stat-name">SONGS PLAYED</span></div>' +
        '<div class="stat"><span class="stat-num">' + fmtDrive(S.stats.seconds) + '</span><span class="stat-name">DRIVE TIME</span></div>' +
        '<div class="stat"><span class="stat-num">' + TRACKS.length + '</span><span class="stat-name">QUEUE SIZE</span></div>' +
        '</div>' +
        '<p class="sheet-note">Stats live in this browser only (localStorage) — reset anytime.</p>' +
        '<button id="btnResetStats" class="sheet-action" type="button">RESET STATS</button>';
    }
    sheetBody.innerHTML = html;
    bindSheetEvents();
  }

  function bindSheetEvents() {
    $$('.track-row', sheetBody).forEach(function (row) {
      var ti = parseInt(row.getAttribute('data-ti'), 10);
      var go = function () { jumpTo(ti); };
      row.addEventListener('click', go);
      row.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
      });
    });
    var reset = $('btnResetStats');
    if (reset) reset.addEventListener('click', function () {
      S.stats = { songs: 0, seconds: 0 };
      persistStats();
      renderSheet();
      toast('Stats reset.');
    });
  }

  function jumpTo(ti) {
    var t = TRACKS[ti];
    if (!t) return;
    if (!S.started) {
      S.started = true;
      body.classList.add('started');
      buildOrder(false);
    }
    S.pos = S.order.indexOf(ti);
    if (S.pos < 0) { buildOrder(false); S.pos = S.order.indexOf(ti); }
    ensurePlayer(function () {
      player.loadVideoById(t.id);
      renderPlayerInfo();
      renderSheet();
    });
  }

  /* ================================================================
     DRAWER / MODAL / ROAD MODE
     ================================================================ */
  function openDrawer(on) {
    drawer.classList.toggle('open', on);
    drawerBackdrop.classList.toggle('open', on);
    drawer.setAttribute('aria-hidden', String(!on));
    btnMenu.setAttribute('aria-expanded', String(on));
  }
  var currentModal = null;
  function openModal(el) {
    currentModal = el;
    el.classList.add('open');
    modalBackdrop.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
  }
  function closeModal() {
    if (currentModal) {
      currentModal.classList.remove('open');
      currentModal.setAttribute('aria-hidden', 'true');
      currentModal = null;
    }
    modalBackdrop.classList.remove('open');
  }
  function setRoad(on) {
    S.road = on;
    storeSet(LS.road, on);
    body.classList.toggle('roadmode-on', on);
    renderRoadModeButtons();
    if (on) { renderPlayerInfo(); }
  }

  /* ================================================================
     NAV
     ================================================================ */
  function setActiveNav(kind) {
    $$('.main-nav .nav-link').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-nav') === kind);
    });
  }
  function onNav(kind) {
    openDrawer(false);
    closeSheet();
    closeModal();
    if (kind === 'home') {
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      setActiveNav('home');
    } else if (kind === 'playlist') {
      openSheet('playlist'); setActiveNav('playlist');
    } else if (kind === 'stats') {
      openSheet('stats');
    } else if (kind === 'about') {
      openModal(modal); setActiveNav('about');
    }
  }

  /* ================================================================
     SHARE
     ================================================================ */
  function copyText(str) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(str);
    }
    var ta = document.createElement('textarea');
    ta.value = str;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
    return Promise.resolve();
  }
  function shareDrive() {
    var t = currentTrack();
    var name = SITE_CFG.name || 'Long Drive Radio';
    var text = "I'm on a Long Drive 🚗🎧 — listening to " +
      (t && t.title ? '"' + t.title + '" by ' + (t.artist || 'YouTube') + ' ' : '') +
      'on ' + name + '. ' + (SITE_CFG.tagline || "For drives that shouldn't end.");
    if (navigator.share) {
      navigator.share({ title: name, text: text, url: window.location.href })
        .catch(function () { /* user cancelled */ });
    } else {
      copyText(window.location.href).then(function () { toast('Link copied!'); });
    }
  }

  /* ================================================================
     TEST-ON-PHONE QR CODE
     ================================================================ */
  var phoneUrl = null;
  function getPhoneUrl() {
    var host = location.hostname;
    var isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
    if (!isLocal) { phoneUrl = location.origin + location.pathname; return Promise.resolve(phoneUrl); }
    if (phoneUrl) return Promise.resolve(phoneUrl);
    return fetch('lan-ip.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (j) {
        var ip = j && j.ip;
        if (ip) {
          phoneUrl = location.protocol + '//' + ip + (location.port ? ':' + location.port : '') + location.pathname;
        } else {
          phoneUrl = location.origin + location.pathname;
        }
        return phoneUrl;
      });
  }
  function openQr() {
    closeSheet();
    openDrawer(false);
    getPhoneUrl().then(function (url) {
      $('qrUrl').textContent = url;
      var host = $('qrHost');
      host.innerHTML = '';
      if (window.qrcode) {
        try {
          var qr = qrcode(0, 'M');
          qr.addData(url);
          qr.make();
          host.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
        } catch (e) {
          host.innerHTML = '<p class="qr-fallback">Couldn\'t generate the QR code — use the link below.</p>';
        }
      } else {
        host.innerHTML = '<p class="qr-fallback">QR helper didn\'t load — use the link below.</p>';
      }
      openModal(qrModal);
    });
  }

  /* ================================================================
     TOAST
     ================================================================ */
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
  }

  /* ================================================================
     EVENTS
     ================================================================ */
  function bindEvents() {
    btnStart.addEventListener('click', startDrive);
    btnPlay.addEventListener('click', togglePlay);
    rmPlay.addEventListener('click', togglePlay);
    btnPrev.addEventListener('click', prevTrack);
    rmPrev.addEventListener('click', prevTrack);
    btnNext.addEventListener('click', function () { advance(1); });
    rmNext.addEventListener('click', function () { advance(1); });

    btnShuffle.addEventListener('click', function () {
      S.shuffle = !S.shuffle;
      storeSet(LS.shuffle, S.shuffle);
      renderShuffle();
      buildOrder(true);
    });
    btnRepeat.addEventListener('click', function () {
      S.repeat = (S.repeat + 1) % 3;
      storeSet(LS.repeat, S.repeat);
      renderRepeat();
    });
    btnVol.addEventListener('click', function () {
      S.muted = !S.muted;
      storeSet(LS.muted, S.muted);
      applyVolume();
    });
    volSlider.addEventListener('input', function () {
      S.volume = parseInt(volSlider.value, 10);
      storeSet(LS.volume, S.volume);
      applyVolume();
    });
    volSlider.addEventListener('pointerdown', function () { S.draggingVol = true; });
    volSlider.addEventListener('pointerup', function () { S.draggingVol = false; });
    volSlider.addEventListener('change', function () { S.draggingVol = false; });

    // seek: pointer on waveform bar
    wavebar.addEventListener('pointerdown', function (ev) {
      if (!player || !S.started) return;
      ev.preventDefault();
      S.dragging = true;
      wavebar.classList.add('dragging');
      if (wavebar.setPointerCapture) { try { wavebar.setPointerCapture(ev.pointerId); } catch (e) {} }
      seekToRatio(seekRatioFromEvent(ev));
    });
    wavebar.addEventListener('pointermove', function (ev) {
      if (!S.dragging) return;
      seekToRatio(seekRatioFromEvent(ev));
    });
    wavebar.addEventListener('pointerup', function () { endSeekDrag(); });
    wavebar.addEventListener('pointercancel', endSeekDrag);
    wavebar.addEventListener('keydown', function (e) {
      if (!player || !S.started) return;
      var dur = player.getDuration ? player.getDuration() : 0;
      if (!isFinite(dur) || dur <= 0) return;
      var cur = player.getCurrentTime ? player.getCurrentTime() : 0;
      if (e.key === 'ArrowLeft') { e.preventDefault(); seekToRatio(Math.max(0, (cur - 5) / dur)); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); seekToRatio(Math.min(1, (cur + 5) / dur)); }
      else if (e.key === 'Home') { e.preventDefault(); seekToRatio(0); }
      else if (e.key === 'End') { e.preventDefault(); seekToRatio(1); }
    });
    function endSeekDrag() {
      S.dragging = false;
      wavebar.classList.remove('dragging');
    }

    // road-mode seek
    rmSeek.addEventListener('input', function () {
      if (!player || !S.started) return;
      var cur = parseFloat(rmSeek.value) || 0;
      player.seekTo(cur, true);
      rmCur.textContent = fmt(cur);
    });
    rmSeek.addEventListener('pointerdown', function () { S.draggingRm = true; });
    rmSeek.addEventListener('pointerup', function () { S.draggingRm = false; });
    rmSeek.addEventListener('change', function () { S.draggingRm = false; });

    // player sheet expand (mobile)
    btnExpand.addEventListener('click', function () {
      var open = playerEl.classList.toggle('open');
      btnExpand.setAttribute('aria-expanded', String(open));
    });

    // playlist / nav
    btnPlaylist.addEventListener('click', function () { openSheet('playlist'); });
    $$('[data-nav]').forEach(function (b) {
      b.addEventListener('click', function () { onNav(b.getAttribute('data-nav')); });
    });

    // road mode
    $('btnRoadMode').addEventListener('click', function () { setRoad(!S.road); });
    $('btnRoadMode2').addEventListener('click', function () { setRoad(!S.road); openDrawer(false); });
    $('btnExitRoad').addEventListener('click', function () { setRoad(false); });

    // drawer
    btnMenu.addEventListener('click', function () { openDrawer(!drawer.classList.contains('open')); });
    $('btnDrawerClose').addEventListener('click', function () { openDrawer(false); });
    drawerBackdrop.addEventListener('click', function () { openDrawer(false); });

    // sheet
    $('btnSheetClose').addEventListener('click', closeSheet);
    sheetBackdrop.addEventListener('click', closeSheet);

    // modal
    $('btnAboutClose').addEventListener('click', closeModal);
    modalBackdrop.addEventListener('click', closeModal);

    // share
    $('btnShare').addEventListener('click', shareDrive);

    // test-on-phone QR
    $('btnQrTop').addEventListener('click', openQr);
    $('btnQr2').addEventListener('click', openQr);
    $('btnQrClose').addEventListener('click', closeModal);

    // env banner dismiss
    $('envBannerClose').addEventListener('click', hideEnvBanner);

    // keyboard
    document.addEventListener('keydown', function (e) {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === ' ') { e.preventDefault(); togglePlay(); }
      else if (e.key === 'ArrowRight') { advance(1); }
      else if (e.key === 'ArrowLeft') { prevTrack(); }
      else if (e.key === 'm' || e.key === 'M') { S.muted = !S.muted; storeSet(LS.muted, S.muted); applyVolume(); }
      else if (e.key === 'Escape') {
        openDrawer(false); closeSheet(); closeModal();
        if (S.road) setRoad(false);
      }
    });

    // persist on hide
    window.addEventListener('pagehide', function () {
      persistStats();
      storeSet(LS.volume, S.volume);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') persistStats();
    });

    // resize
    var resizeT = null;
    window.addEventListener('resize', function () {
      if (resizeT) clearTimeout(resizeT);
      resizeT = setTimeout(function () { initBars(); }, 200);
    });
  }

  function applyVolume() {
    if (player && player.setVolume) {
      player.setVolume(S.muted ? 0 : S.volume);
      if (S.muted) { try { player.mute(); } catch (e) {} }
      else { try { player.unMute(); } catch (e) {} }
    }
    renderVol();
  }

  /* ================================================================
     SCENE PARALLAX (subtle pointer drift, desktop only)
     ================================================================ */
  function initParallax() {
    if (reducedMotion) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    var layers = $$('.pl[data-pl]');
    var sx = 0, sy = 0, rafP = null;
    document.addEventListener('pointermove', function (e) {
      sx = e.clientX / window.innerWidth - 0.5;
      sy = e.clientY / window.innerHeight - 0.5;
      if (!rafP) rafP = requestAnimationFrame(parTick);
    });
    function parTick() {
      rafP = null;
      layers.forEach(function (el) {
        var f = parseFloat(el.getAttribute('data-pl') || '0');
        if (!isFinite(f) || !f) return;
        el.style.transform = 'translate3d(' + (-sx * f * 30).toFixed(1) + 'px,' + (-sy * f * 20).toFixed(1) + 'px,0)';
      });
    }
  }

  /* ================================================================
     MEDIA SESSION
     ================================================================ */
  function initMediaSession() {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', togglePlay);
      navigator.mediaSession.setActionHandler('pause', togglePlay);
      navigator.mediaSession.setActionHandler('previoustrack', prevTrack);
      navigator.mediaSession.setActionHandler('nexttrack', function () { advance(1); });
    } catch (e) { /* unsupported handlers */ }
  }

  /* ================================================================
     INIT
     ================================================================ */
  function init() {
    // make everything configurable from youtube-playlist.js (name, tagline, Instagram…)
    applySiteConfig();

    // migrate legacy volume format (old builds stored 0–1 floats)
    if (typeof S.volume === 'number' && S.volume > 0 && S.volume <= 1) {
      S.volume = Math.round(S.volume * 100);
      storeSet(LS.volume, S.volume);
    }

    // empty queue guard
    if (!TRACKS.length) {
      btnStart.disabled = true;
      btnStart.style.opacity = '.55';
      toast('No songs in youtube-playlist.js yet — add some links.');
    }

    // restore persisted state
    if (S.road) setRoad(true);
    var envMsg = envProblem();
    if (envMsg) showEnvBanner(envMsg);
    renderShuffle();
    renderRepeat();
    applyVolume();
    initBars();
    initParallax();
    initMediaSession();
    bindEvents();
    fetchMeta();
    renderPlayerInfo();
    renderSheet();

    // preload the YouTube API so START DRIVE is instant
    loadYouTubeAPI();

    // register the service worker (offline UI shell / PWA installability)
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('service-worker.js').catch(function () { /* offline mode */ });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
