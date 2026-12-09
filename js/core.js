// 共通: データ索引・保存・ルーター・小道具
(function () {
  const G = window.G;

  // ── 索引 ──
  G.C = {};
  G.COUNTRY_LIST.forEach(c => (G.C[c.id] = c));
  G.REGIONS = [
    { key: 'as', ja: 'アジア', color: '#e07a5f' },
    { key: 'eu', ja: 'ヨーロッパ', color: '#5b8fd1' },
    { key: 'af', ja: 'アフリカ', color: '#e0a83a' },
    { key: 'na', ja: '北アメリカ', color: '#6bb36b' },
    { key: 'sa', ja: '南アメリカ', color: '#3fb0a6' },
    { key: 'oc', ja: 'オセアニア', color: '#b07cc6' },
  ];
  G.REG = {};
  G.REGIONS.forEach(r => (G.REG[r.key] = r));
  G.LF = {
    '安': { ja: '安定陸塊', color: '#c9a56b', d: '先カンブリア時代の古く平らな大地。鉄鉱石・ダイヤモンド・ウランが多い。' },
    '古': { ja: '古期造山帯', color: '#7fa86b', d: '古生代にできたなだらかな山地。石炭が多い。' },
    '新': { ja: '新期造山帯', color: '#d9736b', d: '今も活動する高く険しい山地。地震・火山が多く、銅・銀・すずなどの金属や地熱に恵まれる。' },
  };
  G.CLIMATE = {
    Af: { ja: '熱帯雨林気候', g: 'A', color: '#1f6fae', d: '一年中高温多雨' },
    Am: { ja: '熱帯モンスーン気候', g: 'A', color: '#3a8cc8', d: '短い乾季がある熱帯' },
    Aw: { ja: 'サバナ気候', g: 'A', color: '#79b4e0', d: '雨季と乾季がはっきり' },
    BW: { ja: '砂漠気候', g: 'B', color: '#e07a3a', d: '雨がほとんど降らない' },
    BS: { ja: 'ステップ気候', g: 'B', color: '#ecb15a', d: '短い雨季に草が育つ' },
    Cs: { ja: '地中海性気候', g: 'C', color: '#e6d34f', d: '夏に乾燥、冬に雨' },
    Cw: { ja: '温暖冬季少雨気候', g: 'C', color: '#9fd17a', d: '冬に乾燥する温帯' },
    Cfa: { ja: '温暖湿潤気候', g: 'C', color: '#5fb85a', d: '夏は蒸し暑い四季の温帯' },
    Cfb: { ja: '西岸海洋性気候', g: 'C', color: '#3d9a6a', d: '夏涼しく冬も温和' },
    Df: { ja: '亜寒帯湿潤気候', g: 'D', color: '#8a7fd1', d: '冬は寒冷、年中降水' },
    Dw: { ja: '亜寒帯冬季少雨気候', g: 'D', color: '#b4a0e0', d: '冬は寒冷で乾燥' },
    Ds: { ja: '高地地中海性の亜寒帯', g: 'D', color: '#c4b5e8', d: '夏に乾燥する寒冷地' },
    ET: { ja: 'ツンドラ気候', g: 'E', color: '#9cc5d6', d: '短い夏にこけ類が育つ' },
    EF: { ja: '氷雪気候', g: 'E', color: '#d9ecf3', d: '一年中氷に覆われる' },
  };

  // 資源 → 国の逆引き(生産・輸出・日本の輸入)
  G.RANKS = {};
  G.RES_LIST.forEach(r => {
    [['prod', '生産'], ['exp', '輸出'], ['jp', '日本の輸入先']].forEach(([f, label]) => {
      (r[f] || []).forEach(([id, share], i) => {
        (G.RANKS[id] = G.RANKS[id] || []).push({ res: r.key, kind: f, label, rank: i + 1, share });
      });
    });
  });

  // ── 小道具 ──
  G.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  G.$ = (sel, root) => (root || document).querySelector(sel);
  G.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  G.flag = (c, cls) => c && c.i2 ? `<img class="flag ${cls || ''}" src="flags/${c.i2}.svg" alt="" loading="lazy">` : '';
  G.cname = id => (G.C[id] ? G.C[id].ja : id);
  G.clink = (id, withFlag = true) => { const c = G.C[id]; return c ? `<a href="#/c/${id}">${withFlag ? G.flag(c) + ' ' : ''}${G.esc(c.ja)}</a>` : G.esc(id); };
  G.rlink = key => { const r = G.RES[key]; return r ? `<a href="#/r/${key}">${r.icon} ${G.esc(r.ja)}</a>` : G.esc(key); };
  G.itemLabel = k => (G.RES[k] ? G.RES[k].ja : k);
  G.fmtPop = man => {
    if (man >= 10000) { const oku = Math.floor(man / 10000), rest = Math.round(man % 10000); return oku + '億' + (rest >= 100 ? Math.round(rest / 100) * 100 + '万' : '') + '人'; }
    if (man >= 1) return (man >= 100 ? Math.round(man) : Math.round(man * 10) / 10) + '万人';
    return Math.round(man * 10000).toLocaleString() + '人';
  };
  G.fmtArea = man => {
    if (man >= 1) return (man >= 100 ? Math.round(man) : Math.round(man * 10) / 10).toLocaleString() + '万km²';
    const km = man * 10000;
    return (km >= 10 ? Math.round(km) : Math.round(km * 100) / 100).toLocaleString() + 'km²';
  };
  G.density = c => (c.area > 0 ? Math.round(c.pop / c.area) : 0); // 万人/万km² = 人/km²
  G.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  G.pick = a => a[Math.floor(Math.random() * a.length)];
  G.toast = msg => { const t = G.$('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(G._tt); G._tt = setTimeout(() => t.classList.remove('show'), 1900); };
  G.today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  G.sovereign = () => G.COUNTRY_LIST.filter(c => !c.territory);

  // 読み上げ(ブラウザの日本語音声)
  G.speak = text => {
    try {
      const s = window.speechSynthesis; if (!s) return G.toast('この端末は読み上げに対応していません');
      if (s.speaking) { s.cancel(); return; }
      const u = new SpeechSynthesisUtterance(text.replace(/<[^>]+>/g, '')); u.lang = 'ja-JP'; u.rate = 1.05;
      const v = s.getVoices().find(v => /ja/i.test(v.lang)); if (v) u.voice = v;
      s.speak(u);
    } catch (e) { /* ignore */ }
  };

  // ── 保存(localStorage。使えなくても動く) ──
  const KEY = 'chikyu-zukan-v1';
  const blank = () => ({ seen: {}, known: {}, xp: 0, streak: { last: '', n: 0 }, quiz: { n: 0, ok: 0, modes: {} }, wrong: {}, lessons: {}, best: {} });
  let S = blank();
  try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(blank(), JSON.parse(raw)); } catch (e) { /* ignore */ }
  G.S = () => S;
  G.save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } G.updateTop(); };
  G.resetAll = () => { S = blank(); G.save(); };
  G.touchDay = () => {
    const t = G.today(); if (S.streak.last === t) return;
    const y = new Date(Date.now() - 864e5); const ys = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
    S.streak.n = S.streak.last === ys ? S.streak.n + 1 : 1; S.streak.last = t;
  };
  G.addXP = n => { G.touchDay(); S.xp += n; G.save(); };
  G.markSeen = id => { if (!S.seen[id]) { S.seen[id] = Date.now(); G.addXP(2); } };
  G.toggleKnown = id => { if (S.known[id]) delete S.known[id]; else { S.known[id] = Date.now(); G.addXP(5); } G.save(); return !!S.known[id]; };
  G.updateTop = () => {
    const a = G.$('#st-streak'), b = G.$('#st-xp');
    if (a) a.textContent = '🔥' + (S.streak.last === G.today() || isYesterday(S.streak.last) ? S.streak.n : 0);
    if (b) b.textContent = '⭐' + S.xp;
  };
  function isYesterday(d) { const y = new Date(Date.now() - 864e5); return d === y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0'); }

  // ── ルーター ──
  G.routes = [];
  G.route = (re, fn) => G.routes.push([re, fn]);
  G.go = h => { if (location.hash === h) G.render(); else location.hash = h; };
  G.render = () => {
    const h = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = h.split('?');
    const q = new URLSearchParams(qs || '');
    if (G.cleanup) { try { G.cleanup(); } catch (e) { /* ignore */ } G.cleanup = null; }
    G.$('#tip').classList.add('hidden');
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    const app = G.$('#app');
    for (const [re, fn] of G.routes) {
      const m = path.match(re);
      if (m) {
        const navKey = fn.nav || '';
        G.$$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === navKey));
        app.innerHTML = '';
        fn(app, m, q);
        if (!G._keepScroll) window.scrollTo(0, 0);
        G._keepScroll = false;
        return;
      }
    }
    G.go('#/');
  };

  // ── 検索 ──
  G.searchIndex = () => {
    if (G._idx) return G._idx;
    const idx = [];
    G.COUNTRY_LIST.forEach(c => idx.push({ t: 'c', id: c.id, label: c.ja, sub: c.sub, keys: [c.ja, c.en, c.cap].join(' ').toLowerCase(), html: G.flag(c) + ' ' + G.esc(c.ja) }));
    const YOMI = { oil: 'げんゆ せきゆ', gas: 'てんねんがす', coal: 'せきたん', iron: 'てっこうせき てつ', copper: 'どう', gold: 'きん', silver: 'ぎん', zinc: 'あえん', lead: 'なまり', platinum: 'はっきん', graphite: 'こくえん', phosphate: 'りんこうせき', potash: 'かりえん', rice: 'こめ いね', wheat: 'こむぎ', soybean: 'だいず', tea: 'ちゃ', cotton: 'めんか', rubber: 'てんねんごむ', palmoil: 'ぱーむゆ', cattle: 'うし ぎゅう', pig: 'ぶた', sheep: 'ひつじ', fish: 'ぎょかく すいさんぶつ さかな', timber: 'もくざい' };
    G.RES_LIST.forEach(r => idx.push({ t: 'r', id: r.key, label: r.ja, sub: '資源', keys: (r.ja + ' ' + r.key + ' ' + (YOMI[r.key] || '')).toLowerCase(), html: r.icon + ' ' + G.esc(r.ja) }));
    G.LESSONS.forEach(l => idx.push({ t: 'l', id: l.id, label: l.title, sub: 'しくみ', keys: (l.title + ' ' + l.sub).toLowerCase(), html: l.icon + ' ' + G.esc(l.title) }));
    G.PLACES.forEach((p, i) => idx.push({ t: 'p', id: i, label: p[1], sub: G.PLACE_TYPES[p[0]].ja, keys: p[1].toLowerCase(), html: G.PLACE_TYPES[p[0]].icon + ' ' + G.esc(p[1]) }));
    // 国の地形・名産からも探せるように
    G.COUNTRY_LIST.forEach(c => {
      (c.f || []).forEach(f => idx.push({ t: 'c', id: c.id, label: f, sub: c.ja + 'の地形', keys: f.toLowerCase(), html: '⛰️ ' + G.esc(f), weak: 1 }));
      (c.s || []).forEach(([n]) => idx.push({ t: 'c', id: c.id, label: n, sub: c.ja + 'の名産', keys: n.toLowerCase(), html: '🎁 ' + G.esc(n), weak: 1 }));
      [...(c.m || []), ...(c.a || [])].forEach(([k]) => { if (!G.RES[k]) idx.push({ t: 'c', id: c.id, label: k, sub: c.ja, keys: k.toLowerCase(), html: '🔹 ' + G.esc(k), weak: 1 }); });
    });
    return (G._idx = idx);
  };
  G.search = q => {
    q = q.trim().toLowerCase(); if (!q) return [];
    const hira = s => s.replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
    const qh = hira(q);
    const res = [];
    G.searchIndex().forEach(e => {
      const k = hira(e.keys); const p = k.indexOf(qh);
      if (p >= 0) res.push([e, (p === 0 ? 0 : 1) + (e.weak ? 2 : 0) + e.label.length / 100]);
    });
    res.sort((a, b) => a[1] - b[1]);
    const seen = new Set();
    return res.map(r => r[0]).filter(e => { const k = e.t + e.id + e.label; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 12);
  };
  G.hrefOf = e => (e.t === 'c' ? '#/c/' + e.id : e.t === 'r' ? '#/r/' + e.id : e.t === 'l' ? '#/learn/' + e.id : '#/?place=' + e.id);

  function setupSearch() {
    const inp = G.$('#search'), box = G.$('#suggest');
    let sel = -1, list = [];
    const draw = () => {
      list = G.search(inp.value);
      if (!list.length) { box.classList.add('hidden'); return; }
      box.innerHTML = list.map((e, i) => `<a href="${G.hrefOf(e)}" class="${i === sel ? 'sel' : ''}">${e.html}<small>${G.esc(e.sub)}</small></a>`).join('');
      box.classList.remove('hidden');
    };
    inp.addEventListener('input', () => { sel = -1; draw(); });
    inp.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowDown') { sel = Math.min(sel + 1, list.length - 1); draw(); ev.preventDefault(); }
      else if (ev.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); draw(); ev.preventDefault(); }
      else if (ev.key === 'Enter') { const e = list[Math.max(sel, 0)]; if (e) { location.hash = G.hrefOf(e); inp.value = ''; box.classList.add('hidden'); inp.blur(); } }
      else if (ev.key === 'Escape') { box.classList.add('hidden'); inp.blur(); }
    });
    box.addEventListener('click', () => { inp.value = ''; box.classList.add('hidden'); });
    document.addEventListener('click', ev => { if (!ev.target.closest('.search-wrap')) box.classList.add('hidden'); });
  }

  G.start = () => {
    G.initMapData();
    setupSearch();
    G.updateTop();
    window.addEventListener('hashchange', G.render);
    G.render();
  };
})();
