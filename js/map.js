// 世界地図コンポーネント(d3 + Natural Earth 1:50m)
(function () {
  const G = window.G;
  const W = 960;
  let H = 500, FEATS = [], DOTS = [], LABELS = [], projection, pathGen, MAIN = {};

  // 属領などを主権国に対応させる(地図データの名前 → 国ID)
  const PARENT = {
    'N. Mariana Is.': 'USA', 'U.S. Virgin Is.': 'USA', 'Guam': 'USA', 'American Samoa': 'USA',
    'S. Geo. and the Is.': 'GBR', 'Br. Indian Ocean Ter.': 'GBR', 'Saint Helena': 'GBR', 'Pitcairn Is.': 'GBR', 'Anguilla': 'GBR',
    'Falkland Is.': 'GBR', 'Cayman Is.': 'GBR', 'Bermuda': 'GBR', 'British Virgin Is.': 'GBR', 'Turks and Caicos Is.': 'GBR',
    'Montserrat': 'GBR', 'Jersey': 'GBR', 'Guernsey': 'GBR', 'Isle of Man': 'GBR',
    'Somaliland': 'SOM', 'Niue': 'NZL', 'Cook Is.': 'NZL', 'Aruba': 'NLD', 'Curaçao': 'NLD', 'Sint Maarten': 'NLD',
    'Kosovo': 'XKX', 'St. Pierre and Miquelon': 'FRA', 'Wallis and Futuna Is.': 'FRA', 'St-Martin': 'FRA', 'St-Barthélemy': 'FRA',
    'Fr. S. Antarctic Lands': 'FRA', 'Åland': 'FIN', 'Faeroe Is.': 'DNK', 'N. Cyprus': 'CYP',
    'Indian Ocean Ter.': 'AUS', 'Heard I. and McDonald Is.': 'AUS', 'Norfolk Island': 'AUS',
  };
  G.TERRITORY_NOTE = { 'Falkland Is.': 'フォークランド諸島(イギリス領、アルゼンチンも領有を主張)', 'Somaliland': 'ソマリランド(独立を宣言)', 'N. Cyprus': '北キプロス(トルコのみ承認)', 'Siachen Glacier': 'シアチェン氷河(インドとパキスタンの係争地)' };

  G.initMapData = () => {
    const topo = window.WORLD_TOPO;
    const byNum = {};
    G.COUNTRY_LIST.forEach(c => { if (c.n != null) byNum[c.n] = c.id; });
    const feats = topojson.feature(topo, topo.objects.countries).features;
    feats.forEach(f => {
      const nm = f.properties.name;
      f.cid = (f.id != null && byNum[+f.id]) || PARENT[nm] || null;
      f.nm = nm;
    });
    const fc = { type: 'FeatureCollection', features: feats };
    projection = d3.geoNaturalEarth1().fitWidth(W - 8, fc);
    const b0 = d3.geoPath(projection).bounds(fc);
    projection.translate([projection.translate()[0] + 4 - b0[0][0], projection.translate()[1] + 4 - b0[0][1]]);
    pathGen = d3.geoPath(projection);
    H = Math.ceil(pathGen.bounds(fc)[1][1]) + 4;
    G.MAP_H = H;
    FEATS = feats.map(f => ({ cid: f.cid, nm: f.nm, d: pathGen(f) || '', f }));

    // 各国の「本体」ポリゴン(最大面積)の範囲 → ズーム・ラベル・小国判定に使う
    feats.forEach(f => {
      if (!f.cid) return;
      const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates];
      let best = null, ba = -1;
      polys.forEach(p => { const g = { type: 'Polygon', coordinates: p }; const a = d3.geoArea(g); if (a > ba) { ba = a; best = g; } });
      const own = G.C[f.cid] && G.C[f.cid].n != null && +f.id === G.C[f.cid].n;
      if (!MAIN[f.cid] || (own && !MAIN[f.cid].own) || (own === MAIN[f.cid].own && ba > MAIN[f.cid].area)) {
        const bb = pathGen.bounds(best);
        MAIN[f.cid] = { area: ba, own, bounds: bb, px: (bb[1][0] - bb[0][0]) * (bb[1][1] - bb[0][1]) };
      }
    });
    // 小さすぎて見えない国・地図にない国は点で表す
    DOTS = [];
    G.COUNTRY_LIST.forEach(c => {
      const m = MAIN[c.id];
      if (!m || m.px < 10) {
        const p = projection([c.ll[1], c.ll[0]]);
        if (p) DOTS.push({ cid: c.id, x: p[0], y: p[1] });
      }
    });
    // ラベル
    LABELS = G.COUNTRY_LIST.map(c => {
      const p = projection([c.ll[1], c.ll[0]]); if (!p) return null;
      const m = MAIN[c.id];
      const w = m ? m.bounds[1][0] - m.bounds[0][0] : 1;
      const minK = Math.max(1, Math.min(60, (c.ja.length * 11) / Math.max(w, 1) * 0.9));
      return { cid: c.id, x: p[0], y: p[1], text: c.ja, minK };
    }).filter(Boolean);
  };
  G.project = ll => projection([ll[1], ll[0]]);
  G.featuresOf = cid => FEATS.filter(f => f.cid === cid).map(f => f.f);
  G.placesIn = cid => {
    const fs = G.featuresOf(cid);
    return G.PLACES.filter(p => p[5] === cid || fs.some(f => d3.geoContains(f, [p[3], p[2]])));
  };
  G.mainBounds = cid => {
    const m = MAIN[cid];
    if (m) return m.bounds;
    const c = G.C[cid]; if (!c) return null;
    const p = G.project(c.ll); return [[p[0] - 6, p[1] - 6], [p[0] + 6, p[1] + 6]];
  };

  const isTouch = () => window.matchMedia('(hover: none)').matches;

  G.createMap = (el, opts = {}) => {
    const box = document.createElement('div');
    box.className = 'mapbox ' + (opts.size || '');
    el.appendChild(box);
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'xMidYMid meet').attr('role', 'img').attr('aria-label', '世界地図');
    const g = svg.append('g');
    if (opts.graticule !== false) g.append('path').attr('class', 'graticule').attr('d', pathGen(d3.geoGraticule10()));
    const paths = g.append('g').selectAll('path').data(FEATS).join('path')
      .attr('class', d => 'cty' + (d.cid ? '' : ' nolink')).attr('d', d => d.d);
    const hl = g.append('g');
    const dots = g.append('g').selectAll('circle').data(DOTS).join('circle').attr('class', 'dot').attr('cx', d => d.x).attr('cy', d => d.y).attr('r', 2.4);
    const placeG = g.append('g');
    const rankG = g.append('g');
    const labelG = g.append('g');
    let labels = null, k = 1, fillFn = null;
    const legend = document.createElement('div'); legend.className = 'legend'; box.appendChild(legend);
    const tip = G.$('#tip');

    if (opts.labels) {
      labels = labelG.selectAll('text').data(LABELS).join('text').attr('class', 'label').attr('x', d => d.x).attr('y', d => d.y).text(d => d.text);
    }
    function onZoom(ev) {
      const t = ev.transform; k = t.k;
      g.attr('transform', t);
      dots.attr('r', Math.max(0.6, 2.6 / Math.sqrt(k)));
      placeG.selectAll('circle').attr('r', 4.2 / Math.sqrt(k) + 0.6 / k);
      rankG.selectAll('circle').attr('r', 7.5 / k);
      rankG.selectAll('text').attr('font-size', 9 / k);
      if (labels) labels.attr('font-size', 10.5 / k).style('stroke-width', 3 / k).attr('display', d => (k >= d.minK && (!opts.labelFilter || opts.labelFilter(d.cid)) ? null : 'none'));
      if (opts.onZoom) opts.onZoom(k);
    }
    const zoom = d3.zoom().scaleExtent([1, 80]).translateExtent([[-40, -40], [W + 40, H + 40]]).on('zoom', onZoom);
    if (opts.interactive !== false) svg.call(zoom).on('dblclick.zoom', null);
    else box.style.touchAction = 'pan-y';
    onZoom({ transform: d3.zoomIdentity });

    // クリック・ホバー
    const cidOf = t => { const d = d3.select(t).datum(); return d && d.cid; };
    svg.on('click', ev => {
      const t = ev.target;
      if (t.classList.contains('place')) { const d = d3.select(t).datum(); if (opts.onPlace) opts.onPlace(d, ev); return; }
      if (t.classList.contains('cty') || t.classList.contains('dot')) {
        const cid = cidOf(t); const d = d3.select(t).datum();
        if (opts.onClick) opts.onClick(cid, ev, d);
      } else if (opts.onBlank) opts.onBlank(ev);
    });
    if (!isTouch()) {
      svg.on('mousemove', ev => {
        const t = ev.target; let html = '';
        if (t.classList.contains('place')) { const d = d3.select(t).datum(); html = `<b>${G.PLACE_TYPES[d[0]].icon} ${G.esc(d[1])}</b>`; }
        else if (t.classList.contains('cty') || t.classList.contains('dot')) {
          const d = d3.select(t).datum(); const cid = d.cid;
          if (cid && opts.tips !== false) html = opts.tip ? opts.tip(cid, d) : `${G.flag(G.C[cid])} <b>${G.esc(G.cname(cid))}</b>`;
          else if (!cid && G.TERRITORY_NOTE[d.nm]) html = G.esc(G.TERRITORY_NOTE[d.nm]);
          if (cid && d.nm && PARENT[d.nm] && G.TERRITORY_NOTE[d.nm]) html += `<br><small>${G.esc(G.TERRITORY_NOTE[d.nm])}</small>`;
        }
        if (html) { tip.innerHTML = html; tip.classList.remove('hidden'); tip.style.left = Math.min(ev.clientX + 14, window.innerWidth - 290) + 'px'; tip.style.top = ev.clientY + 14 + 'px'; }
        else tip.classList.add('hidden');
      });
      svg.on('mouseleave', () => tip.classList.add('hidden'));
    }

    // ズームボタン
    if (opts.interactive !== false && opts.controls !== false) {
      const ctl = document.createElement('div'); ctl.className = 'mapctl';
      ctl.innerHTML = '<button title="拡大" aria-label="拡大">＋</button><button title="縮小" aria-label="縮小">－</button><button title="全体" aria-label="全体表示">⟲</button>';
      const [bi, bo, br] = ctl.querySelectorAll('button');
      bi.onclick = () => svg.transition().duration(300).call(zoom.scaleBy, 1.8);
      bo.onclick = () => svg.transition().duration(300).call(zoom.scaleBy, 1 / 1.8);
      br.onclick = () => api.reset();
      box.appendChild(ctl);
    }

    const api = {
      box, svg, k: () => k,
      setFill(fn) { fillFn = fn; paths.style('fill', d => (d.cid && fn ? fn(d.cid) : null) || null); dots.style('fill', d => (fn ? fn(d.cid) : null) || 'var(--ink-3)'); return api; },
      setSelected(cid) { paths.classed('sel', d => !!cid && d.cid === cid); dots.attr('stroke', d => (d.cid === cid ? 'var(--ink)' : null)).attr('stroke-width', d => (d.cid === cid ? 2 : null)); return api; },
      setLegend(html) { legend.innerHTML = html || ''; return api; },
      zoomToBounds(b, maxK = 8, dur = 650) {
        const dx = b[1][0] - b[0][0], dy = b[1][1] - b[0][1], cx = (b[0][0] + b[1][0]) / 2, cy = (b[0][1] + b[1][1]) / 2;
        const kk = Math.max(1, Math.min(maxK, 0.82 / Math.max(dx / W, dy / H, 1e-3)));
        const t = d3.zoomIdentity.translate(W / 2, H / 2).scale(kk).translate(-cx, -cy);
        (dur ? svg.transition().duration(dur) : svg).call(zoom.transform, t);
        return api;
      },
      zoomTo(cid, maxK = 8, dur) {
        const b = G.mainBounds(cid); if (b) api.zoomToBounds(b, maxK, dur);
        return api;
      },
      zoomToMany(ids, maxK = 6, dur) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        ids.forEach(id => { const b = G.mainBounds(id); if (!b) return; x0 = Math.min(x0, b[0][0]); y0 = Math.min(y0, b[0][1]); x1 = Math.max(x1, b[1][0]); y1 = Math.max(y1, b[1][1]); });
        if (x0 < Infinity) api.zoomToBounds([[x0 - 10, y0 - 10], [x1 + 10, y1 + 10]], maxK, dur);
        return api;
      },
      reset(dur = 500) { (dur ? svg.transition().duration(dur) : svg).call(zoom.transform, d3.zoomIdentity); return api; },
      setPlaces(list) {
        placeG.selectAll('circle').data(list || [], d => d[1]).join('circle').attr('class', 'place')
          .attr('cx', d => G.project([d[2], d[3]])[0]).attr('cy', d => G.project([d[2], d[3]])[1])
          .attr('r', 4.2 / Math.sqrt(k) + 0.6 / k).style('fill', d => G.PLACE_TYPES[d[0]].color);
        return api;
      },
      setRanks(list) { // [{cid, text}]
        const data = (list || []).map(r => { const c = G.C[r.cid]; const p = c && G.project(c.ll); return p ? { x: p[0], y: p[1], text: r.text } : null; }).filter(Boolean);
        rankG.selectAll('circle').data(data).join('circle').attr('cx', d => d.x).attr('cy', d => d.y).attr('r', 7.5 / k).style('fill', 'var(--ink)').style('opacity', .82).style('pointer-events', 'none');
        rankG.selectAll('text').data(data).join('text').attr('class', 'ranklabel').attr('x', d => d.x).attr('y', d => d.y).attr('font-size', 9 / k).text(d => d.text);
        return api;
      },
      flash(cid, color) { // 正解の国を点滅表示
        const sel = paths.filter(d => d.cid === cid);
        hl.selectAll('*').remove();
        if (!sel.empty()) {
          sel.each(function () { hl.append('path').attr('d', this.getAttribute('d')).style('fill', color).style('stroke', 'var(--ink)').style('stroke-width', '1.5px').style('vector-effect', 'non-scaling-stroke').style('pointer-events', 'none'); });
        }
        const dot = DOTS.find(d => d.cid === cid);
        if (dot || sel.empty()) {
          const p = dot || (() => { const pp = G.project(G.C[cid].ll); return { x: pp[0], y: pp[1] }; })();
          hl.append('circle').attr('cx', p.x).attr('cy', p.y).attr('r', 9 / Math.sqrt(k)).style('fill', 'none').style('stroke', color).style('stroke-width', '3px').style('vector-effect', 'non-scaling-stroke').style('pointer-events', 'none');
        }
        return api;
      },
      clearFlash() { hl.selectAll('*').remove(); return api; },
    };
    return api;
  };

  // ── よく使う塗り分け ──
  G.fills = {
    region: cid => { const c = G.C[cid]; return c ? G.REG[c.reg].color : null; },
    climate: (cid, focus) => { const c = G.C[cid]; if (!c) return null; const code = c.cl[0]; if (focus && G.CLIMATE[code].g !== focus) return 'var(--land-dim)'; return G.CLIMATE[code].color; },
    landform: (cid, focus) => { const c = G.C[cid]; if (!c) return null; if (focus) return c.lf[0] === focus ? G.LF[focus].color : c.lf.includes(focus) ? d3.interpolateRgb(G.LF[focus].color, '#ffffff')(0.55) : 'var(--land-dim)'; return G.LF[c.lf[0]].color; },
    progress: cid => { const S = G.S(); return S.known[cid] ? '#3f9e62' : S.seen[cid] ? '#9fd0a8' : null; },
  };
  G.resShareColor = share => d3.interpolateRgb('#f6d98b', '#9a3412')(Math.min(1, Math.sqrt(share / 40)));
  G.resFill = key => {
    const r = G.RES[key]; const m = {};
    (r.prod || []).forEach(([id, s]) => (m[id] = s));
    return cid => (m[cid] != null ? G.resShareColor(m[cid]) : null);
  };
  G.legends = {
    region: () => G.REGIONS.map(r => `<span><i style="background:${r.color}"></i>${r.ja}</span>`).join(''),
    climate: focus => Object.entries(G.CLIMATE).filter(([, v]) => !focus || v.g === focus).filter(([k]) => G.COUNTRY_LIST.some(c => c.cl[0] === k)).map(([k, v]) => `<span><i style="background:${v.color}"></i>${k} ${v.ja}</span>`).join(''),
    landform: focus => focus ? `<span><i style="background:${G.LF[focus].color}"></i>主に${G.LF[focus].ja}</span><span><i style="background:${d3.interpolateRgb(G.LF[focus].color, '#ffffff')(0.55)}"></i>一部に${G.LF[focus].ja}</span><span class="muted">※国単位の目安</span>` : Object.values(G.LF).map(v => `<span><i style="background:${v.color}"></i>${v.ja}</span>`).join('') + '<span class="muted">※国ごとの代表的な大地形</span>',
    progress: () => '<span><i style="background:#3f9e62"></i>覚えた</span><span><i style="background:#9fd0a8"></i>見た</span><span><i style="background:var(--land)"></i>まだ</span>',
    res: key => { const r = G.RES[key]; return `<span>${r.icon} ${G.esc(r.unit)}の国別シェア</span><span>少<span class="ramp" style="background:linear-gradient(90deg,${G.resShareColor(1)},${G.resShareColor(40)})"></span>多</span><span class="muted">${r.year}年ごろ</span>`; },
  };
})();
