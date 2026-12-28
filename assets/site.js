/* Stadiumgoer app scripts */
(function () {
  var d = document, w = window, $ = function (s, r) { return (r || d).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  function ev(n, p) { try { w.gtag && w.gtag('event', n, p || {}); } catch (e) {} }
  var toastT; function toast(m) { var t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2200); }
  var YOU = (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return 'UTC'; } })();

  /* ---- time zone helpers ---- */
  function parts(date, tz) { var o = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(date).forEach(function (p) { o[p.type] = p.value; }); return o; }
  function offsetMin(date, tz) { var p = parts(date, tz); var asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second); return Math.round((asUTC - date.getTime()) / 60000); }
  function hm(date, tz) { return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date); }
  function diffLabel(tz, short) { var now = new Date(), m = offsetMin(now, tz) - offsetMin(now, YOU); if (!m) return short ? 'SAME' : 'Same time as you'; var h = Math.abs(m) / 60, s = (h % 1 ? h.toFixed(1) : h) + 'h'; return short ? (m > 0 ? '+' : '−') + s : s + (m > 0 ? ' ahead of you' : ' behind you'); }
  /* convert a wall-clock time in tz to a Date */
  function zonedToDate(y, mo, da, hh, mi, tz) { var guess = Date.UTC(y, mo - 1, da, hh, mi); var off = offsetMin(new Date(guess), tz); var dt = new Date(guess - off * 60000); var off2 = offsetMin(dt, tz); if (off2 !== off) dt = new Date(guess - off2 * 60000); return dt; }
  function tick() {
    var now = new Date();
    $$('[data-clock]').forEach(function (e) { e.textContent = hm(now, e.getAttribute('data-clock')); });
    $$('[data-offset]').forEach(function (e) { e.textContent = diffLabel(e.getAttribute('data-offset'), e.hasAttribute('data-short')); });
    $$('.local[data-tz]').forEach(function (e) { e.textContent = 'Local time ' + hm(now, e.getAttribute('data-tz')) + ' · ' + diffLabel(e.getAttribute('data-tz'), true).replace('SAME', 'same as you'); });
    $$('[data-you]').forEach(function (e) { e.textContent = 'YOU: ' + hm(now, YOU); });
  }
  tick(); setInterval(tick, 20000);

  /* ---- My Stadiums storage: {slug: 'been'|'want'} ---- */
  function load() { try { return JSON.parse(localStorage.getItem('sg_my') || '{}'); } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem('sg_my', JSON.stringify(o)); } catch (e) {} counts(); }
  function counts() { var o = load(), n = Object.keys(o).filter(function (k) { return o[k] === 'been'; }).length; $$('.mycount').forEach(function (b) { b.textContent = n; b.hidden = !n; }); var ms = $('#my-sum'); if (ms && n) ms.textContent = 'You’ve visited ' + n + ' stadium' + (n > 1 ? 's' : '') + '. See your list.'; }
  counts();
  function paintAdd() { var o = load(); $$('[data-add]').forEach(function (b) { b.setAttribute('aria-pressed', o[b.dataset.add] === b.dataset.mode); }); }
  $$('[data-add]').forEach(function (b) {
    b.addEventListener('click', function () {
      var o = load(), s = b.dataset.add, m = b.dataset.mode;
      if (o[s] === m) { delete o[s]; toast('Removed from My Stadiums'); } else { o[s] = m; toast(m === 'been' ? 'Added to visited' : 'Added to your bucket list'); ev('add_my_stadium', { stadium: s, mode: m }); }
      save(o); paintAdd();
    });
  });
  paintAdd();
  $$('[data-share]').forEach(function (b) { b.addEventListener('click', function () { if (navigator.share) navigator.share({ title: d.title, url: location.href }).catch(function () {}); else { navigator.clipboard && navigator.clipboard.writeText(location.href); toast('Link copied'); } ev('share', { page: location.pathname }); }); });

  /* ---- search ---- */
  var sheet = $('#sheet'), q = $('#q'), res = $('#sres'), IDX = null, sel = -1;
  function render(v) {
    if (!IDX) { res.innerHTML = '<p class="small" style="padding:12px">Loading…</p>'; return; }
    var t = v.toLowerCase().trim().split(/\s+/).filter(Boolean);
    var hits = t.length ? IDX.filter(function (x) { return t.every(function (k) { return x.k.indexOf(k) > -1; }); }) : IDX.filter(function (x) { return x.y === 'Stadium'; }).slice(0, 8);
    sel = -1;
    res.innerHTML = hits.slice(0, 12).map(function (h) { return '<a href="' + h.u + '"><span>' + h.t + '<br><small>' + h.s + '</small></span><em>' + h.y + '</em></a>'; }).join('') || '<p class="small" style="padding:12px">No match. Try a club or city name.</p>';
  }
  function open() { sheet.hidden = false; q.value = ''; render(''); setTimeout(function () { q.focus(); }, 30); if (!IDX) fetch('/assets/search.json').then(function (r) { return r.json(); }).then(function (j) { IDX = j; render(q.value); }); }
  if (sheet) {
    $$('[data-open-search]').forEach(function (b) { b.addEventListener('click', open); });
    $$('[data-close-search]').forEach(function (b) { b.addEventListener('click', function () { sheet.hidden = true; }); });
    sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.hidden = true; });
    q.addEventListener('input', function () { render(q.value); });
    q.addEventListener('keydown', function (e) { var a = $$('a', res); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, Math.min(a.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); a.forEach(function (x, i) { x.classList.toggle('sel', i === sel); }); } if (e.key === 'Enter' && a.length) { ev('search', { search_term: q.value }); location.href = (a[sel] || a[0]).href; } });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') sheet.hidden = true; if (e.key === '/' && sheet.hidden && !/input|textarea|select/i.test(d.activeElement.tagName)) { e.preventDefault(); open(); } });
  }

  /* ---- matchday planner (stadium page) ---- */
  var pf = $('[data-planner]');
  if (pf) {
    var tl = $('[data-tline]'), tz = pf.dataset.tz;
    var today = parts(new Date(), tz); pf.elements.d.value = today.year + '-' + today.month + '-' + today.day;
    var plan = function () {
      var t = (pf.elements.ko.value || '20:00').split(':'), dd = (pf.elements.d.value || '').split('-');
      if (dd.length < 3) return;
      var ko = zonedToDate(+dd[0], +dd[1], +dd[2], +t[0], +t[1], tz);
      var step = function (min, label, note, cls) { var x = new Date(ko.getTime() + min * 60000); return '<li' + (cls ? ' class="' + cls + '"' : '') + '><b>' + hm(x, tz) + '</b>' + label + (note ? ' <small>' + note + '</small>' : '') + '</li>'; };
      var sameZone = offsetMin(ko, tz) === offsetMin(ko, YOU);
      tl.innerHTML = step(-150, 'Meet for food and drinks near the ground', 'bars fill up about two hours before') + step(-100, 'Head to the stadium', pf.dataset.walk) + step(-60, 'Go through security and find your gate', 'queues are longest in the last 30 minutes') + step(-15, 'Be in your seat for the teams coming out', '') + step(0, 'Kick-off', sameZone ? '' : '= ' + hm(ko, YOU) + ' your time', 'ko') + step(105, 'Full time (approx.)', 'wait 15 minutes or walk to a quieter station');
    };
    pf.addEventListener('input', function () { plan(); ev('tool_use', { tool_name: 'matchday_planner' }); }); plan();
  }

  /* ---- kick-off clock ---- */
  var kf = $('#ko');
  if (kf && w.SG_KO) {
    var map = {}; w.SG_KO.forEach(function (s) { map[s.s] = s; });
    var sp = new URLSearchParams(location.search); if (sp.get('s') && map[sp.get('s')]) kf.elements.s.value = sp.get('s');
    var setDate = function () { var p = parts(new Date(), map[kf.elements.s.value].tz); kf.elements.d.value = p.year + '-' + p.month + '-' + p.day; };
    setDate();
    var conv = function () {
      var s = map[kf.elements.s.value], t = (kf.elements.t.value || '21:00').split(':'), dd = (kf.elements.d.value || '').split('-'); if (dd.length < 3) return;
      var ko = zonedToDate(+dd[0], +dd[1], +dd[2], +t[0], +t[1], s.tz);
      var dayYou = new Intl.DateTimeFormat('en-US', { timeZone: YOU, weekday: 'long', month: 'short', day: 'numeric' }).format(ko);
      var dayLoc = new Intl.DateTimeFormat('en-US', { timeZone: s.tz, weekday: 'long', month: 'short', day: 'numeric' }).format(ko);
      var m = offsetMin(ko, s.tz) - offsetMin(ko, YOU);
      $('#koout').innerHTML = '<div class="k"><span class="mono">KICK-OFF IN ' + s.c.toUpperCase() + '</span><b>' + hm(ko, s.tz) + '</b><span>' + dayLoc + '</span></div><div class="k you"><span class="mono">YOUR TIME (' + YOU.replace(/_/g, ' ') + ')</span><b>' + hm(ko, YOU) + '</b><span>' + dayYou + (m ? ' · ' + Math.abs(m / 60) + 'h ' + (m > 0 ? 'later there' : 'earlier there') : ' · same time') + '</span></div>';
    };
    kf.addEventListener('change', function (e) { if (e.target.name === 's') setDate(); conv(); ev('tool_use', { tool_name: 'kickoff_clock' }); });
    kf.addEventListener('input', conv); conv();
  }

  /* ---- finder ---- */
  var sf = $('#sfilter');
  if (sf) {
    var sp2 = new URLSearchParams(location.search);
    ['r', 'c', 'roof', 'sort'].forEach(function (k) { if (sp2.get(k)) sf.elements[k].value = sp2.get(k); });
    if (sp2.get('s') === '1') sf.elements.s.checked = true;
    var list = $('#slist'), cards = $$('.scard', list);
    var run = function () {
      var R = sf.elements.r.value, C = sf.elements.c.value, RF = sf.elements.roof.value, ST = sf.elements.s.checked, SO = sf.elements.sort.value, n = 0;
      cards.forEach(function (c) { var ok = (!R || c.dataset.region === R) && (!C || c.dataset.country === C) && (!RF || c.dataset.roof === RF) && (!ST || c.dataset.standing === '1'); c.hidden = !ok; if (ok) n++; });
      var sorted = cards.slice().sort(function (a, b) { return SO === 'cap' ? b.dataset.cap - a.dataset.cap : SO === 'old' ? a.dataset.opened - b.dataset.opened : a.dataset.name.localeCompare(b.dataset.name); });
      sorted.forEach(function (c) { list.appendChild(c); });
      $('#scount').textContent = n + (n === 1 ? ' stadium' : ' stadiums'); $('#sempty').hidden = n > 0;
      var u = new URLSearchParams(); if (R) u.set('r', R); if (C) u.set('c', C); if (RF) u.set('roof', RF); if (ST) u.set('s', 1); if (SO) u.set('sort', SO);
      history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : ''));
    };
    sf.addEventListener('change', function () { run(); ev('tool_use', { tool_name: 'stadium_finder' }); }); run();
  }

  /* ---- compare ---- */
  var cf = $('#cmp');
  if (cf && w.SG_CMP) {
    var sp3 = new URLSearchParams(location.search), keys = Object.keys(w.SG_CMP);
    cf.elements.a.value = sp3.get('a') && w.SG_CMP[sp3.get('a')] ? sp3.get('a') : 'estadio-monumental';
    cf.elements.b.value = sp3.get('b') && w.SG_CMP[sp3.get('b')] ? sp3.get('b') : 'la-bombonera';
    if (sp3.get('c')) cf.elements.c.value = sp3.get('c');
    var draw = function () {
      var sel2 = [cf.elements.a.value, cf.elements.b.value, cf.elements.c.value].filter(Boolean).map(function (s) { return [s, w.SG_CMP[s]]; });
      var h = '<thead><tr><th></th>' + sel2.map(function (x) { return '<th><img src="' + x[1].i + '" alt="' + x[1].n + '"><a href="/stadiums/' + x[0] + '">' + x[1].n + '</a><br><small>' + x[1].c + '</small></th>'; }).join('') + '</tr></thead><tbody>';
      w.SG_CMP_L.forEach(function (lab, i) { h += '<tr><th scope="row">' + lab + '</th>' + sel2.map(function (x) { return '<td>' + x[1].r[i] + '</td>'; }).join('') + '</tr>'; });
      $('#cmpt').innerHTML = h + '</tbody>';
      history.replaceState(null, '', location.pathname + '?' + sel2.map(function (x, i) { return 'abc'[i] + '=' + x[0]; }).join('&'));
    };
    cf.addEventListener('change', function () { draw(); ev('tool_use', { tool_name: 'compare' }); }); draw();
  }

  /* ---- My Stadiums page ---- */
  var ml = $('#mylist');
  if (ml && w.SG_MY) {
    var tab = 'all';
    var paint = function () {
      var o = load(), all = Object.keys(w.SG_MY), been = all.filter(function (k) { return o[k] === 'been'; }), want = all.filter(function (k) { return o[k] === 'want'; });
      var countries = {}, seats = 0; been.forEach(function (k) { countries[w.SG_MY[k].k] = 1; seats += w.SG_MY[k].cap; });
      $('#mystats').innerHTML = '<div><span class="mono">VISITED</span><b>' + been.length + '/' + all.length + '</b></div><div><span class="mono">BUCKET LIST</span><b>' + want.length + '</b></div><div><span class="mono">COUNTRIES</span><b>' + Object.keys(countries).length + '</b></div><div><span class="mono">SEATS SEEN</span><b>' + (seats ? Math.round(seats / 1000) + 'k' : '0') + '</b></div>';
      var show = tab === 'been' ? been : tab === 'want' ? want : all.sort(function (a, b) { return w.SG_MY[a].n.localeCompare(w.SG_MY[b].n); });
      ml.innerHTML = show.length ? show.map(function (k) { var s = w.SG_MY[k]; return '<div class="myitem"><img src="' + s.i + '" alt="' + s.n + '" loading="lazy"><div><h3><a href="/stadiums/' + k + '">' + s.n + '</a></h3><p>' + s.c + ', ' + s.k + '</p></div><div class="btns"><button data-k="' + k + '" data-m="been" aria-pressed="' + (o[k] === 'been') + '">Visited</button><button data-k="' + k + '" data-m="want" aria-pressed="' + (o[k] === 'want') + '">Want</button></div></div>'; }).join('') : '<div class="panel"><p>Nothing here yet. Mark stadiums as visited or add them to your bucket list.</p></div>';
    };
    ml.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var o = load(); if (o[b.dataset.k] === b.dataset.m) delete o[b.dataset.k]; else o[b.dataset.k] = b.dataset.m; save(o); paint(); ev('tool_use', { tool_name: 'my_stadiums' }); });
    $$('.mytabs button').forEach(function (b) { b.addEventListener('click', function () { tab = b.dataset.tab; $$('.mytabs button').forEach(function (x) { x.setAttribute('aria-selected', x === b); }); paint(); }); });
    $('#myclear').addEventListener('click', function () { save({}); paint(); });
    paint();
  }
})();
