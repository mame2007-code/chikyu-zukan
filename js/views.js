// 画面: ホーム(地図)・国・資源・一覧・しくみ・比較・記録
(function () {
  const G = window.G;
  const E = G.esc;
  const HL = { a: '#d9736b', b: '#4f9bd1', c: '#e0a83a', d: '#7cb86a' };

  // 国の項目リスト(資源・農産・名産)
  function rankBadge(cid, key) {
    const r = (G.RANKS[cid] || []).find(x => x.res === key && x.kind === 'prod');
    return r && r.rank <= 5 ? ` <span class="medal ${r.rank <= 3 ? 'm' + r.rank : 'mx'}">世界${r.rank}位</span>` : '';
  }
  function itemsHTML(cid, list) {
    if (!list || !list.length) return '<p class="muted small">特筆すべきものは少ない</p>';
    return '<ul class="items">' + list.map(([k, note]) => {
      const r = G.RES[k];
      const name = r ? `<a href="#/r/${k}" class="nm">${r.icon} ${E(r.ja)}</a>` : `<span class="nm">${E(k)}</span>`;
      return `<li>${name}${r ? rankBadge(cid, k) : ''}${note ? `<div class="nt">${E(note)}</div>` : ''}</li>`;
    }).join('') + '</ul>';
  }
  function topRanks(cid, n = 99) {
    return (G.RANKS[cid] || []).filter(x => (x.kind === 'prod' && x.rank <= 5) || (x.kind === 'exp' && x.rank <= 3) || (x.kind === 'jp' && x.rank <= 2))
      .sort((a, b) => a.rank - b.rank || (a.kind === 'prod' ? -1 : 1)).slice(0, n);
  }
  function rankRow(x) {
    const r = G.RES[x.res];
    const what = x.kind === 'prod' ? '生産' : x.kind === 'exp' ? '輸出' : '日本の輸入先';
    return `<div class="rankrow"><span class="medal ${x.rank <= 3 ? 'm' + x.rank : 'mx'}">${x.rank}位</span><a href="#/r/${x.res}">${r.icon} ${E(r.ja)}</a><span class="muted small">${what}${x.share ? ' 約' + x.share + '%' : ''}</span></div>`;
  }
  G.topRanks = topRanks;

  function summaryCard(c) {
    const ranks = topRanks(c.id, 4);
    return `<div class="chead" style="gap:10px">${G.flag(c, 'md')}<div><b style="font-size:17px">${E(c.ja)}</b> <span class="muted small">${E(c.sub)}${c.territory ? '・' + E(c.territory) : ''}</span><div class="small muted">首都 ${E(c.cap)} ・ 人口 ${G.fmtPop(c.pop)}</div></div></div>
      <div class="small" style="margin:6px 0">${E(c.t.slice(0, 70))}…</div>
      ${ranks.length ? ranks.map(rankRow).join('') : ''}
      <div style="margin-top:8px"><a class="btn sm pri" href="#/c/${c.id}">くわしく見る →</a></div>`;
  }
  function placePopup(p) {
    const T = G.PLACE_TYPES[p[0]];
    const link = p[5] && (G.RES[p[5]] ? G.rlink(p[5]) : G.clink(p[5]));
    return `<span class="tag" style="background:${T.color};color:#fff">${T.icon} ${T.ja}</span><b style="margin-top:4px">${E(p[1])}</b><div class="small">${E(p[4])}</div>${link ? `<div class="small" style="margin-top:4px">関連: ${link}</div>` : ''}`;
  }
  function popup(box, html) {
    let el = box.querySelector('.popup');
    if (!el) { el = document.createElement('div'); el.className = 'popup'; box.appendChild(el); }
    el.innerHTML = '<button class="x" aria-label="閉じる">×</button>' + html;
    el.querySelector('.x').onclick = () => el.remove();
    return el;
  }

  // ───────────── ホーム(地図探検) ─────────────
  const homeState = { layer: 'region', res: 'copper', places: [] };
  function home(app, m, q) {
    const S = G.S();
    const sov = G.sovereign();
    const dayIdx = Math.floor(Date.now() / 864e5) % sov.length;
    const today = sov[(dayIdx * 37) % sov.length];
    app.innerHTML = `
      <div class="hero"><div><h1>地球図鑑</h1><p>国をタップして、その土地の「すがた」と「めぐみ」を見てみよう。</p></div>
      <div class="small muted">見た国 <b>${Object.keys(S.seen).length}</b> / 覚えた国 <b>${Object.keys(S.known).length}</b> / 全${G.COUNTRY_LIST.length}</div></div>
      <div class="layerbar" id="layers"><span class="lbl">塗り分け</span>
        <button class="chip" data-l="region">🌐 地域</button>
        <button class="chip" data-l="climate">🌦️ 気候</button>
        <button class="chip" data-l="landform">🏔️ 大地形</button>
        <button class="chip" data-l="res">⛏️ 資源</button>
        <select class="resselect" id="ressel" aria-label="資源を選ぶ">${G.RES_CATS.map(cat => `<optgroup label="${cat.ja}">${G.RES_LIST.filter(r => r.cat === cat.key).map(r => `<option value="${r.key}">${r.icon} ${E(r.ja)}</option>`).join('')}</optgroup>`).join('')}</select>
        <button class="chip" data-l="progress">📊 学習状況</button>
      </div>
      <div class="layerbar" id="pls"><span class="lbl">スポット</span>${Object.entries(G.PLACE_TYPES).map(([k, t]) => `<button class="chip" data-p="${k}"><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${t.color}"></i>${t.icon} ${t.ja}</button>`).join('')}</div>
      <div id="mapwrap"></div>
      <div class="grid g3" style="margin-top:16px">
        <div class="card"><div class="muted small">🌅 今日の一国</div><div class="today" style="margin-top:6px">${G.flag(today, 'lg')}<div><b style="font-size:19px;font-family:var(--serif)">${E(today.ja)}</b><div class="small muted">${E(today.sub)}・首都 ${E(today.cap)}</div><a class="btn sm" style="margin-top:6px" href="#/c/${today.id}">見てみる →</a></div></div></div>
        <div class="card"><div class="muted small">💡 しくみから学ぶ</div><div style="margin-top:6px"><b>${E(G.LESSONS[dayIdx % G.LESSONS.length].icon + ' ' + G.LESSONS[dayIdx % G.LESSONS.length].title)}</b><div class="small muted">${E(G.LESSONS[dayIdx % G.LESSONS.length].sub)}</div><a class="btn sm" style="margin-top:6px" href="#/learn/${G.LESSONS[dayIdx % G.LESSONS.length].id}">読む →</a></div></div>
        <div class="card"><div class="muted small">🎯 腕だめし</div><div style="margin-top:6px"><b>資源ランキングクイズ</b><div class="small muted">「コバルト生産1位は?」に即答できる?</div><a class="btn sm pri" style="margin-top:6px" href="#/quiz/rank">挑戦 →</a></div></div>
      </div>
      <div class="grid g4 navcards" style="margin-top:12px">
        <a class="card" href="#/countries"><div class="ic">🏳️</div><b>国から探す</b><span>${G.COUNTRY_LIST.length}の国・地域の土地・資源・名産</span></a>
        <a class="card" href="#/resources"><div class="ic">⛏️</div><b>資源から探す</b><span>${G.RES_LIST.length}品目の産地ランキングと日本の輸入先</span></a>
        <a class="card" href="#/learn"><div class="ic">📖</div><b>しくみを学ぶ</b><span>大地形・気候・土壌…「なぜそこで?」がわかる</span></a>
        <a class="card" href="#/quiz"><div class="ic">🎯</div><b>クイズ</b><span>地図・ヒント・ランキング・グラフ…7モード</span></a>
      </div>
      <p class="foot">数値は FAOSTAT・USGS・Energy Institute・財務省貿易統計などをもとにした概数(主に2022〜2024年)です。年により順位が入れかわる品目もあります。地図: Natural Earth / 国旗: flag-icons。国境・地名の表記は特定の立場を示すものではありません。</p>`;

    const map = G.createMap(G.$('#mapwrap', app), {
      size: 'tall', labels: true,
      onClick: cid => { if (!cid) return; const c = G.C[cid]; map.setSelected(cid); popup(map.box, summaryCard(c)); },
      onPlace: p => popup(map.box, placePopup(p)),
      onBlank: () => { const p = map.box.querySelector('.popup'); if (p) p.remove(); map.setSelected(null); },
      tip: cid => {
        const c = G.C[cid]; let extra = '';
        if (homeState.layer === 'climate') extra = c.cl.map(k => k + ' ' + G.CLIMATE[k].ja).join('、');
        else if (homeState.layer === 'landform') extra = c.lf.map(k => G.LF[k].ja).join('・');
        else if (homeState.layer === 'res') { const x = (G.RES[homeState.res].prod || []).findIndex(p => p[0] === cid); extra = x >= 0 ? `${G.RES[homeState.res].ja} 世界${x + 1}位(約${G.RES[homeState.res].prod[x][1]}%)` : ''; }
        else extra = c.sub;
        return `${G.flag(c)} <b>${E(c.ja)}</b>${extra ? '<br><small>' + E(extra) + '</small>' : ''}`;
      },
    });
    const applyLayer = () => {
      G.$$('#layers .chip', app).forEach(b => b.classList.toggle('on', b.dataset.l === homeState.layer));
      G.$('#ressel', app).value = homeState.res;
      const L = homeState.layer;
      if (L === 'res') {
        map.setFill(G.resFill(homeState.res)).setLegend(G.legends.res(homeState.res));
        map.setRanks((G.RES[homeState.res].prod || []).slice(0, 5).map(([cid], i) => ({ cid, text: i + 1 })));
      } else {
        map.setFill(G.fills[L]).setLegend(G.legends[L]()).setRanks([]);
      }
    };
    const applyPlaces = () => {
      G.$$('#pls .chip', app).forEach(b => b.classList.toggle('on', homeState.places.includes(b.dataset.p)));
      map.setPlaces(G.PLACES.filter(p => homeState.places.includes(p[0])));
    };
    G.$('#layers', app).addEventListener('click', ev => { const b = ev.target.closest('[data-l]'); if (!b) return; homeState.layer = b.dataset.l; applyLayer(); });
    G.$('#ressel', app).addEventListener('change', ev => { homeState.res = ev.target.value; homeState.layer = 'res'; applyLayer(); });
    G.$('#pls', app).addEventListener('click', ev => {
      const b = ev.target.closest('[data-p]'); if (!b) return; const k = b.dataset.p;
      homeState.places = homeState.places.includes(k) ? homeState.places.filter(x => x !== k) : homeState.places.concat(k); applyPlaces();
    });
    if (q.get('layer')) homeState.layer = q.get('layer');
    if (q.get('res') && G.RES[q.get('res')]) { homeState.res = q.get('res'); homeState.layer = 'res'; }
    applyLayer(); applyPlaces();
    if (q.get('place') != null) {
      const p = G.PLACES[+q.get('place')];
      if (p) { if (!homeState.places.includes(p[0])) { homeState.places.push(p[0]); applyPlaces(); } const xy = G.project([p[2], p[3]]); map.zoomToBounds([[xy[0] - 30, xy[1] - 20], [xy[0] + 30, xy[1] + 20]], 8, 0); popup(map.box, placePopup(p)); }
    }
  }
  home.nav = 'home';
  G.route(/^\/$/, home);

  // ───────────── 国ページ ─────────────
  function country(app, m) {
    const c = G.C[m[1]]; if (!c) return G.go('#/countries');
    G.markSeen(c.id);
    const S = G.S();
    const sibs = G.COUNTRY_LIST.filter(x => x.sub === c.sub);
    const i = sibs.indexOf(c), prev = sibs[(i - 1 + sibs.length) % sibs.length], next = sibs[(i + 1) % sibs.length];
    const ranks = topRanks(c.id);
    const places = G.placesIn(c.id);
    app.innerHTML = `
      <div class="small muted"><a href="#/countries?reg=${c.reg}">${E(G.REG[c.reg].ja)}</a>${c.sub !== G.REG[c.reg].ja ? ' › ' + E(c.sub) : ''}</div>
      <div class="chead" style="margin-top:6px">${G.flag(c, 'lg')}<div><h1>${E(c.ja)}<span class="en">${E(c.en)}</span></h1>${c.territory ? `<span class="tag">${E(c.territory)}</span>` : ''}</div>
        <div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn sm" id="speak">🔊 読み上げ</button>
          <a class="btn sm" href="#/compare/${c.id}/${c.id === 'JPN' ? 'CHN' : 'JPN'}">⚖️ 比べる</a>
          <button class="btn sm ${S.known[c.id] ? 'on' : ''}" id="known">${S.known[c.id] ? '✅ 覚えた' : '☐ 覚えた'}</button>
        </div></div>
      <div class="facts">
        <div class="fact"><small>首都</small><b>${E(c.cap)}</b></div>
        <div class="fact"><small>人口</small><b>${G.fmtPop(c.pop)}</b></div>
        <div class="fact"><small>面積</small><b>${G.fmtArea(c.area)}</b><small>日本の${c.area >= 37.8 ? (Math.round(c.area / 37.8 * 10) / 10) + '倍' : Math.round(c.area / 37.8 * 1000) / 10 + '%'}</small></div>
        <div class="fact"><small>人口密度</small><b>${G.density(c).toLocaleString()}人/km²</b></div>
        <div class="fact"><small>大地形</small><b>${c.lf.map(k => `<span title="${E(G.LF[k].d)}">${G.LF[k].ja}</span>`).join('・')}</b></div>
        <div class="fact"><small>代表的な気候</small><b>${E(c.cl[0])} ${E(G.CLIMATE[c.cl[0]].ja)}</b></div>
      </div>
      <div class="cols">
        <div>
          <section class="card sec"><h2>🏞️ 土地のすがた</h2><p style="margin:0 0 8px">${E(c.t)}</p>
            ${c.f && c.f.length ? `<div class="chips" style="margin-bottom:8px">${c.f.map(f => `<span class="chip static">⛰️ ${E(f)}</span>`).join('')}</div>` : ''}
            <div class="chips">${c.lf.map(k => `<span class="lfbadge" style="background:${G.LF[k].color}" title="${E(G.LF[k].d)}">${G.LF[k].ja}</span>`).join('')}
            ${c.cl.map(k => `<span class="clbadge" style="background:${G.CLIMATE[k].color}" title="${E(G.CLIMATE[k].d)}">${k} ${G.CLIMATE[k].ja}</span>`).join('')}</div>
          </section>
          ${c.why ? `<section class="card sec why"><h2>🔗 土地とめぐみのつながり</h2><p style="margin:0">${E(c.why)}</p></section>` : ''}
          <section class="card sec"><h2>⛏️ 鉱産・エネルギー資源</h2>${itemsHTML(c.id, c.m)}</section>
          <section class="card sec"><h2>🌾 農林水産業</h2>${itemsHTML(c.id, c.a)}</section>
          <section class="card sec"><h2>🎁 名産・特産</h2>${c.s && c.s.length ? '<ul class="items">' + c.s.map(([n, d]) => `<li><span class="nm">${E(n)}</span>${d ? `<div class="nt">${E(d)}</div>` : ''}</li>`).join('') + '</ul>' : '<p class="muted small">—</p>'}
            ${c.ind ? `<h3 style="font-size:15px">🏭 主な産業・輸出品</h3><p style="margin:0">${E(c.ind)}</p>` : ''}</section>
        </div>
        <div>
          <div id="cmap" class="sec"></div>
          ${ranks.length ? `<section class="card sec"><h2>🏆 世界ランキング</h2>${ranks.map(rankRow).join('')}<p class="small muted" style="margin:6px 0 0">資源ページのデータから自動集計</p></section>` : ''}
          ${c.jp ? `<section class="card sec"><h2>🗾 日本とのつながり</h2><p style="margin:0">${E(c.jp)}</p></section>` : ''}
          ${c.tr ? `<section class="card sec"><h2>💡 豆知識</h2><p style="margin:0">${E(c.tr)}</p></section>` : ''}
          ${places.length ? `<section class="card sec"><h2>📍 この国のスポット</h2><ul class="items">${places.map(p => `<li><span class="nm">${G.PLACE_TYPES[p[0]].icon} ${E(p[1])}</span><div class="nt">${E(p[4])}</div></li>`).join('')}</ul></section>` : ''}
          <section class="card sec"><h2>🎯 確認</h2><p class="small" style="margin:0 0 8px">この国のヒントから当てるクイズで記憶を定着させよう。</p><a class="btn sm pri" href="#/quiz/hint?focus=${c.reg}">${E(G.REG[c.reg].ja)}のヒントクイズ</a></section>
        </div>
      </div>
      <div class="pager"><a class="btn" href="#/c/${prev.id}">← ${G.flag(prev)} ${E(prev.ja)}</a><a class="btn" href="#/c/${next.id}">${G.flag(next)} ${E(next.ja)} →</a></div>`;
    const map = G.createMap(G.$('#cmap', app), { size: 'short', labels: true, onClick: cid => cid && cid !== c.id && G.go('#/c/' + cid), onPlace: p => popup(map.box, placePopup(p)) });
    map.setFill(cid => (cid === c.id ? '#d9736b' : null)).setSelected(c.id).setPlaces(places).zoomTo(c.id, c.area < 1 ? 14 : 9, 0);
    G.$('#known', app).onclick = ev => { const on = G.toggleKnown(c.id); ev.target.classList.toggle('on', on); ev.target.textContent = on ? '✅ 覚えた' : '☐ 覚えた'; if (on) G.toast('図鑑に登録しました +5XP'); };
    G.$('#speak', app).onclick = () => G.speak(`${c.ja}。${c.t}${c.why ? '。' + c.why : ''}`);
  }
  country.nav = 'countries';
  G.route(/^\/c\/([A-Z]{3})$/, country);

  // ───────────── 国一覧 ─────────────
  function countries(app, m, q) {
    const S = G.S();
    let reg = q.get('reg') || 'all', sort = 'sub', text = '', lf = '', cl = '';
    app.innerHTML = `<h1>国から探す</h1><p class="lead">${G.COUNTRY_LIST.length}の国・地域。気になる国の土地・資源・名産を調べよう。</p>
      <div class="filters">
        <div class="chips" id="regs"><button class="chip" data-r="all">すべて</button>${G.REGIONS.map(r => `<button class="chip" data-r="${r.key}">${r.ja}</button>`).join('')}</div>
      </div>
      <div class="filters">
        <input id="ftext" type="search" placeholder="名前・首都で絞り込み">
        <select id="flf"><option value="">大地形: すべて</option>${Object.entries(G.LF).map(([k, v]) => `<option value="${k}">${v.ja}</option>`).join('')}</select>
        <select id="fcl"><option value="">気候: すべて</option>${Object.entries(G.CLIMATE).map(([k, v]) => `<option value="${k}">${k} ${v.ja}</option>`).join('')}</select>
        <select id="fsort"><option value="sub">地域順</option><option value="name">五十音順</option><option value="pop">人口が多い順</option><option value="area">面積が広い順</option><option value="dens">人口密度が高い順</option></select>
      </div>
      <div class="muted small" id="cnt"></div><div id="clist"></div>`;
    const draw = () => {
      G.$$('#regs .chip', app).forEach(b => b.classList.toggle('on', b.dataset.r === reg));
      let list = G.COUNTRY_LIST.filter(c => (reg === 'all' || c.reg === reg) && (!lf || c.lf.includes(lf)) && (!cl || c.cl.includes(cl)) && (!text || (c.ja + c.en + c.cap).toLowerCase().includes(text.toLowerCase())));
      const coll = new Intl.Collator('ja');
      if (sort === 'name') list.sort((a, b) => coll.compare(a.ja, b.ja));
      if (sort === 'pop') list.sort((a, b) => b.pop - a.pop);
      if (sort === 'area') list.sort((a, b) => b.area - a.area);
      if (sort === 'dens') list.sort((a, b) => G.density(b) - G.density(a));
      G.$('#cnt', app).textContent = list.length + '件';
      const card = c => `<a class="card ccard" href="#/c/${c.id}">${G.flag(c, 'md')}<div class="t"><b>${E(c.ja)}</b><small>${sort === 'pop' ? G.fmtPop(c.pop) : sort === 'area' ? G.fmtArea(c.area) : sort === 'dens' ? G.density(c).toLocaleString() + '人/km²' : '首都 ' + E(c.cap)}</small></div><span class="mk">${S.known[c.id] ? '✅' : S.seen[c.id] ? '👀' : ''}</span></a>`;
      if (sort === 'sub') {
        const subs = [...new Set(list.map(c => c.sub))];
        G.$('#clist', app).innerHTML = subs.map(s => `<h2>${E(s)}</h2><div class="grid gauto">${list.filter(c => c.sub === s).map(card).join('')}</div>`).join('');
      } else G.$('#clist', app).innerHTML = `<div class="grid gauto" style="margin-top:8px">${list.map(card).join('')}</div>`;
    };
    G.$('#regs', app).onclick = ev => { const b = ev.target.closest('[data-r]'); if (b) { reg = b.dataset.r; draw(); } };
    G.$('#ftext', app).oninput = ev => { text = ev.target.value; draw(); };
    G.$('#flf', app).onchange = ev => { lf = ev.target.value; draw(); };
    G.$('#fcl', app).onchange = ev => { cl = ev.target.value; draw(); };
    G.$('#fsort', app).onchange = ev => { sort = ev.target.value; draw(); };
    draw();
  }
  countries.nav = 'countries';
  G.route(/^\/countries$/, countries);

  // ───────────── 資源 ─────────────
  function bars(list, me) {
    const max = Math.max(...list.map(x => x[1]));
    return `<div class="bars">${list.map(([id, s], i) => `<div class="bar ${id === me ? 'me' : ''}"><span class="rk">${i + 1}</span><span class="who">${G.clink(id)}</span><span class="track"><span class="fill" style="width:${(s / max) * 100}%"></span></span><span class="pct">${s}%</span></div>`).join('')}</div>`;
  }
  G.bars = bars;
  function resource(app, m) {
    const r = G.RES[m[1]]; if (!r) return G.go('#/resources');
    const cat = G.RES_CATS.find(c => c.key === r.cat);
    const same = G.RES_LIST.filter(x => x.cat === r.cat);
    const i = same.indexOf(r), prev = same[(i - 1 + same.length) % same.length], next = same[(i + 1) % same.length];
    const places = G.PLACES.filter(p => p[5] === r.key);
    const top = r.prod || [];
    const sum5 = top.slice(0, 5).reduce((a, b) => a + b[1], 0);
    app.innerHTML = `
      <div class="small muted"><a href="#/resources">資源</a> › ${cat.icon} ${E(cat.ja)}</div>
      <div class="chead" style="margin-top:6px"><span style="font-size:52px;line-height:1">${r.icon}</span><div><h1>${E(r.ja)}</h1><div class="muted small">${E(r.unit)}・${E(r.year)}年ごろ</div></div>
        <div style="margin-left:auto;display:flex;gap:6px"><button class="btn sm" id="speak">🔊 読み上げ</button><a class="btn sm" href="#/?res=${r.key}">🗺️ 大きな地図で見る</a></div></div>
      <div id="rmap" style="margin:12px 0"></div>
      <div class="cols">
        <div>
          <section class="card sec"><h2>📝 どんな資源?</h2><p style="margin:0">${E(r.d)}</p></section>
          <section class="card sec why"><h2>🔗 なぜそこでとれる?</h2><p style="margin:0">${E(r.where)}</p></section>
          ${r.note ? `<section class="card sec"><h2>💡 ポイント</h2><p style="margin:0">${E(r.note)}</p></section>` : ''}
          ${places.length ? `<section class="card sec"><h2>📍 代表的な産地</h2><ul class="items">${places.map(p => `<li><a class="nm" href="#/?place=${G.PLACES.indexOf(p)}">${E(p[1])}</a><div class="nt">${E(p[4])}</div></li>`).join('')}</ul></section>` : ''}
        </div>
        <div>
          <section class="card sec"><h2>🏭 生産量の多い国</h2>${bars(top)}<p class="small muted" style="margin:8px 0 0">上位5か国で世界の約${Math.min(99, sum5)}%</p></section>
          ${r.exp ? `<section class="card sec"><h2>🚢 輸出量の多い国</h2>${bars(r.exp)}</section>` : ''}
          ${r.jp ? `<section class="card sec"><h2>🗾 日本の輸入先</h2>${bars(r.jp)}${r.jpNote ? `<p class="small" style="margin:8px 0 0">${E(r.jpNote)}</p>` : ''}</section>` : r.jpNote ? `<section class="card sec"><h2>🗾 日本とのかかわり</h2><p style="margin:0">${E(r.jpNote)}</p></section>` : ''}
        </div>
      </div>
      <div class="pager"><a class="btn" href="#/r/${prev.key}">← ${prev.icon} ${E(prev.ja)}</a><a class="btn" href="#/r/${next.key}">${next.icon} ${E(next.ja)} →</a></div>`;
    const map = G.createMap(G.$('#rmap', app), { size: '', labels: false, onClick: cid => cid && G.go('#/c/' + cid), onPlace: p => popup(map.box, placePopup(p)),
      tip: cid => { const x = top.findIndex(p => p[0] === cid); return `${G.flag(G.C[cid])} <b>${E(G.cname(cid))}</b>${x >= 0 ? `<br><small>世界${x + 1}位・約${top[x][1]}%</small>` : ''}`; } });
    map.setFill(G.resFill(r.key)).setLegend(G.legends.res(r.key)).setPlaces(places).setRanks(top.slice(0, 5).map(([cid], i) => ({ cid, text: i + 1 })));
    G.$('#speak', app).onclick = () => G.speak(`${r.ja}。${r.d}${r.where}`);
  }
  resource.nav = 'resources';
  G.route(/^\/r\/([a-z]+)$/, resource);

  function resources(app) {
    app.innerHTML = `<h1>資源から探す</h1><p class="lead">鉱物・エネルギー・農産物・畜産・水産の${G.RES_LIST.length}品目。どこで、なぜとれるのかを地図とランキングで。</p>` +
      G.RES_CATS.map(cat => `<h2>${cat.icon} ${E(cat.ja)}</h2><div class="grid gauto">${G.RES_LIST.filter(r => r.cat === cat.key).map(r => {
        const t = (r.prod || [])[0];
        return `<a class="card rcard" href="#/r/${r.key}"><span class="ic">${r.icon}</span><div><b>${E(r.ja)}</b><small>1位 ${t ? G.flag(G.C[t[0]]) + ' ' + E(G.cname(t[0])) + ' 約' + t[1] + '%' : ''}</small></div></a>`;
      }).join('')}</div>`).join('');
  }
  resources.nav = 'resources';
  G.route(/^\/resources$/, resources);

  // ───────────── しくみ(レッスン) ─────────────
  function learn(app) {
    const S = G.S();
    app.innerHTML = `<h1>しくみを学ぶ</h1><p class="lead">「なぜその国でその資源・作物がとれるのか?」を、地図を見ながら理解するレッスン。各レッスンの最後に確認問題があります。</p>
      <div class="grid g2">${G.LESSONS.map((l, i) => `<a class="card lcard" href="#/learn/${l.id}"><span class="ic">${l.icon}</span><div><span class="muted small">レッスン${i + 1}${S.lessons[l.id] ? ' ・ ✅ 確認問題 ' + S.lessons[l.id] + '点' : ''}</span><b>${E(l.title)}</b><span>${E(l.sub)}</span></div></a>`).join('')}</div>`;
  }
  learn.nav = 'learn';
  G.route(/^\/learn$/, learn);

  function lesson(app, m, q) {
    const L = G.LESSONS.find(l => l.id === m[1]); if (!L) return G.go('#/learn');
    const li = G.LESSONS.indexOf(L);
    let step = Math.min(+(q.get('s') || 0), L.sections.length - 1);
    app.innerHTML = `<div class="small muted"><a href="#/learn">しくみ</a> › レッスン${li + 1}</div>
      <h1>${L.icon} ${E(L.title)}</h1><p class="lead">${E(L.intro)}</p>
      <div class="steps" id="steps">${L.sections.map((s, i) => `<button data-i="${i}">${i + 1}</button>`).join('')}<button data-i="q">確認問題</button></div>
      <div class="cols"><div class="card"><h2 id="lh" style="margin-top:0"></h2><div class="lbody" id="lb"></div>
        <div class="pager"><button class="btn" id="lp">← 前へ</button><button class="btn pri" id="ln">次へ →</button></div></div>
        <div><div id="lmap"></div><p class="small muted" id="lnote" style="margin:6px 0 0"></p></div></div>`;
    const map = G.createMap(G.$('#lmap', app), { labels: true, onClick: cid => cid && G.go('#/c/' + cid), onPlace: p => popup(map.box, placePopup(p)) });
    const show = () => {
      const s = L.sections[step];
      G.$$('#steps button', app).forEach(b => b.classList.toggle('on', b.dataset.i === String(step)));
      G.$('#lh', app).textContent = s.h;
      G.$('#lb', app).innerHTML = s.body;
      G.$('#lp', app).disabled = step === 0;
      G.$('#ln', app).textContent = step === L.sections.length - 1 ? '確認問題へ →' : '次へ →';
      const mp = s.map || {};
      const ex = map.box.querySelector('.popup'); if (ex) ex.remove();
      if (mp.layer === 'landform') map.setFill(cid => G.fills.landform(cid, mp.focus)).setLegend(G.legends.landform(mp.focus)).setRanks([]);
      else if (mp.layer === 'climate') map.setFill(cid => G.fills.climate(cid, mp.focus)).setLegend(G.legends.climate(mp.focus)).setRanks([]);
      else if (mp.layer && G.RES[mp.layer]) map.setFill(G.resFill(mp.layer)).setLegend(G.legends.res(mp.layer)).setRanks((G.RES[mp.layer].prod || []).slice(0, 5).map(([cid], i) => ({ cid, text: i + 1 })));
      else if (mp.hl) map.setFill(cid => (mp.hl[cid] ? HL[mp.hl[cid]] : null)).setLegend('').setRanks([]);
      else map.setFill(null).setLegend('').setRanks([]);
      const pl = (mp.places || []).flatMap(n => G.PLACE_TYPES[n] ? G.PLACES.filter(p => p[0] === n) : G.PLACES.filter(p => p[1] === n));
      map.setPlaces(pl);
      if (mp.hl) map.zoomToMany(Object.keys(mp.hl), 4);
      else if (pl.length === 1) { const xy = G.project([pl[0][2], pl[0][3]]); map.zoomToBounds([[xy[0] - 80, xy[1] - 50], [xy[0] + 80, xy[1] + 50]], 4); }
      else map.reset();
      G.$('#lnote', app).textContent = mp.hl ? '色のついた国が説明に出てくる国です。タップで国のページへ。' : pl.length ? '点をタップすると説明が出ます。' : '';
      history.replaceState(null, '', '#/learn/' + L.id + '?s=' + step);
    };
    G.$('#steps', app).onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.i === 'q') return G.go('#/quiz/lesson-' + L.id); step = +b.dataset.i; show(); };
    G.$('#lp', app).onclick = () => { if (step > 0) { step--; show(); } };
    G.$('#ln', app).onclick = () => { if (step < L.sections.length - 1) { step++; show(); window.scrollTo({ top: 0, behavior: 'smooth' }); } else G.go('#/quiz/lesson-' + L.id); };
    show();
  }
  lesson.nav = 'learn';
  G.route(/^\/learn\/([a-z]+)$/, lesson);

  // ───────────── 比較 ─────────────
  function compare(app, m) {
    const a = G.C[m[1]] || G.C.JPN, b = G.C[m[2]] || G.C.CHN;
    const opt = sel => G.REGIONS.map(r => `<optgroup label="${r.ja}">${G.COUNTRY_LIST.filter(c => c.reg === r.key).map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${E(c.ja)}</option>`).join('')}</optgroup>`).join('');
    const list = (c, f) => (c[f] || []).map(([k]) => G.RES[k] ? G.rlink(k) : E(k)).join('、') || '—';
    const rk = c => topRanks(c.id, 6).map(x => `${G.RES[x.res].icon}${E(G.RES[x.res].ja)}${x.kind === 'prod' ? '' : x.kind === 'exp' ? '(輸出)' : '(日本向け)'} ${x.rank}位`).join('<br>') || '—';
    const row = (h, fa, fb) => `<tr><td>${h}</td><td>${fa}</td><td>${fb}</td></tr>`;
    const big = (x, y) => (x > y ? ' style="font-weight:800"' : '');
    app.innerHTML = `<h1>⚖️ 国を比べる</h1><p class="lead">2つの国の土地と資源を並べて比べてみよう。</p>
      <div class="filters"><select id="ca">${opt(a.id)}</select><span>と</span><select id="cb">${opt(b.id)}</select></div>
      <div id="cmpmap" style="margin-bottom:12px"></div>
      <div class="card" style="overflow-x:auto"><table class="mini cmp">
        <tr><th></th><th>${G.flag(a)} ${G.clink(a.id, false)}</th><th>${G.flag(b)} ${G.clink(b.id, false)}</th></tr>
        ${row('地域', E(a.sub), E(b.sub))}
        ${row('首都', E(a.cap), E(b.cap))}
        ${row('人口', `<span${big(a.pop, b.pop)}>${G.fmtPop(a.pop)}</span>`, `<span${big(b.pop, a.pop)}>${G.fmtPop(b.pop)}</span>`)}
        ${row('面積', `<span${big(a.area, b.area)}>${G.fmtArea(a.area)}</span>`, `<span${big(b.area, a.area)}>${G.fmtArea(b.area)}</span>`)}
        ${row('人口密度', G.density(a).toLocaleString() + '人/km²', G.density(b).toLocaleString() + '人/km²')}
        ${row('大地形', a.lf.map(k => G.LF[k].ja).join('・'), b.lf.map(k => G.LF[k].ja).join('・'))}
        ${row('気候', a.cl.map(k => k + ' ' + G.CLIMATE[k].ja).join('<br>'), b.cl.map(k => k + ' ' + G.CLIMATE[k].ja).join('<br>'))}
        ${row('土地のすがた', E(a.t), E(b.t))}
        ${row('鉱産資源', list(a, 'm'), list(b, 'm'))}
        ${row('農林水産', list(a, 'a'), list(b, 'a'))}
        ${row('名産', (a.s || []).map(x => E(x[0])).join('、') || '—', (b.s || []).map(x => E(x[0])).join('、') || '—')}
        ${row('世界ランキング', rk(a), rk(b))}
        ${row('主な産業', E(a.ind || '—'), E(b.ind || '—'))}
      </table></div>`;
    const map = G.createMap(G.$('#cmpmap', app), { size: 'short', labels: true, onClick: cid => cid && G.go('#/c/' + cid) });
    map.setFill(cid => (cid === a.id ? HL.a : cid === b.id ? HL.b : null)).zoomToMany([a.id, b.id], 6, 0);
    const upd = () => G.go(`#/compare/${G.$('#ca', app).value}/${G.$('#cb', app).value}`);
    G.$('#ca', app).onchange = upd; G.$('#cb', app).onchange = upd;
  }
  compare.nav = 'countries';
  G.route(/^\/compare\/([A-Z]{3})\/([A-Z]{3})$/, compare);
  G.route(/^\/compare$/, (app) => G.go('#/compare/JPN/CHN'));

  // ───────────── 記録 ─────────────
  function stats(app) {
    const S = G.S();
    const seen = Object.keys(S.seen).length, known = Object.keys(S.known).length, total = G.COUNTRY_LIST.length;
    const acc = S.quiz.n ? Math.round((S.quiz.ok / S.quiz.n) * 100) : 0;
    const wrong = Object.values(S.wrong).sort((a, b) => b.n - a.n);
    const modeNames = G.QUIZ_MODES ? Object.fromEntries(G.QUIZ_MODES.map(m => [m.id, m.icon + ' ' + m.ja])) : {};
    app.innerHTML = `<h1>📊 学習の記録</h1>
      <div class="grid g4">
        <div class="card"><div class="muted small">経験値</div><div class="statnum">⭐ ${S.xp}</div></div>
        <div class="card"><div class="muted small">連続学習</div><div class="statnum">🔥 ${S.streak.n}日</div></div>
        <div class="card"><div class="muted small">図鑑(覚えた国)</div><div class="statnum">${known}<span class="small muted"> / ${total}</span></div><div class="small muted">見た国 ${seen}</div></div>
        <div class="card"><div class="muted small">クイズ正答率</div><div class="statnum">${acc}%</div><div class="small muted">${S.quiz.ok} / ${S.quiz.n}問</div></div>
      </div>
      <h2>🗺️ 地域ごとの図鑑の進み具合</h2>
      <div class="card"><div class="grid g2">${G.REGIONS.map(r => {
        const cs = G.COUNTRY_LIST.filter(c => c.reg === r.key); const k = cs.filter(c => S.known[c.id]).length, s = cs.filter(c => S.seen[c.id]).length;
        return `<div><div style="display:flex;justify-content:space-between"><b>${r.ja}</b><span class="small muted">覚えた ${k} ・ 見た ${s} / ${cs.length}</span></div><div class="meter"><i style="width:${(k / cs.length) * 100}%"></i></div></div>`;
      }).join('')}</div></div>
      <div id="pmap" style="margin-top:12px"></div>
      <h2>🎯 クイズのベストスコア</h2>
      <div class="card">${Object.keys(S.best).length ? '<div class="grid g3">' + Object.entries(S.best).map(([k, v]) => `<div>${E(modeNames[k] || k)}<br><b>${v}</b></div>`).join('') + '</div>' : '<p class="muted" style="margin:0">まだ記録がありません。<a href="#/quiz">クイズに挑戦</a>してみよう。</p>'}</div>
      <h2>📌 よくまちがえる問題</h2>
      <div class="card">${wrong.length ? `<ul class="items">${wrong.slice(0, 12).map(w => `<li><span class="nm">${E(w.q.q)}</span><div class="nt">正解: ${E(w.q.c[w.q.a])}(${w.n}回ミス)</div></li>`).join('')}</ul><a class="btn pri sm" href="#/quiz/review" style="margin-top:8px">まちがえた問題を復習(${wrong.length}問)</a>` : '<p class="muted" style="margin:0">まだありません。</p>'}</div>
      <h2>⚙️ 設定</h2>
      <div class="card"><div class="filters" style="margin:0"><span>表示テーマ</span><div class="seg" id="theme"><button data-t="auto">自動</button><button data-t="light">ライト</button><button data-t="dark">ダーク</button></div>
        <button class="btn sm" id="reset" style="margin-left:auto">記録をリセット</button></div>
        <p class="small muted" style="margin:8px 0 0">記録はこの端末のブラウザに保存されます。</p></div>`;
    const map = G.createMap(G.$('#pmap', app), { labels: true, onClick: cid => cid && G.go('#/c/' + cid) });
    map.setFill(G.fills.progress).setLegend(G.legends.progress());
    const cur = (() => { try { return localStorage.getItem('chikyu-theme') || 'auto'; } catch (e) { return 'auto'; } })();
    G.$$('#theme button', app).forEach(b => b.classList.toggle('on', b.dataset.t === cur));
    G.$('#theme', app).onclick = ev => { const b = ev.target.closest('button'); if (!b) return; G.setTheme(b.dataset.t); G.$$('#theme button', app).forEach(x => x.classList.toggle('on', x === b)); };
    G.$('#reset', app).onclick = () => { if (confirm('学習の記録(経験値・図鑑・クイズ成績)をすべて消します。よろしいですか?')) { G.resetAll(); G.render(); G.toast('リセットしました'); } };
  }
  stats.nav = 'stats';
  G.route(/^\/stats$/, stats);

  G.setTheme = t => {
    try { if (t === 'auto') localStorage.removeItem('chikyu-theme'); else localStorage.setItem('chikyu-theme', t); } catch (e) { /* ignore */ }
    if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
  };
  try { const t = localStorage.getItem('chikyu-theme'); if (t) document.documentElement.setAttribute('data-theme', t); } catch (e) { /* ignore */ }
})();
