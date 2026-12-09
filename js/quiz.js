// クイズ: 7モード + まちがい復習 + レッスン確認問題
(function () {
  const G = window.G;
  const E = G.esc;

  G.QUIZ_MODES = [
    { id: 'where', icon: '📍', ja: '地図で国さがし', d: '国名を見て、地図上の場所をタップする。', n: 10 },
    { id: 'name', icon: '🏳️', ja: 'この国はどこ?', d: '地図で光った国の名前を選ぶ。', n: 10 },
    { id: 'hint', icon: '🔍', ja: 'ヒントで国あて', d: '気候→地形→作物→鉱物→名産の順に出るヒントから国を当てる。少ないヒントで当てるほど高得点。', n: 8 },
    { id: 'rank', icon: '🏆', ja: '資源ランキング', d: '生産・輸出の上位国や日本の輸入先を答える。', n: 10 },
    { id: 'graph', icon: '📊', ja: 'グラフで資源あて', d: '上位国とシェアのグラフから、何の資源かを見抜く(共通テスト風)。', n: 8 },
    { id: 'logic', icon: '🧠', ja: 'しくみ問題', d: '大地形・気候・土壌・海流など「なぜそこで?」を問う。', n: 10 },
    { id: 'mix', icon: '🔥', ja: '総合テスト', d: '全モードから20問。実力試しに。', n: 20 },
  ];
  const MODE = Object.fromEntries(G.QUIZ_MODES.map(m => [m.id, m]));
  const st = { diff: 'normal', focus: 'all' };

  // ───────── 出題プール ─────────
  const pool = (hard, focus) => G.sovereign().filter(c => (focus === 'all' || c.reg === focus) && (hard || c.area >= 5 || c.pop >= 2000));
  const nearPool = (c, hard) => {
    let p = G.sovereign().filter(x => x.id !== c.id && x.sub === c.sub);
    if (!hard || p.length < 6) p = p.concat(G.sovereign().filter(x => x.id !== c.id && x.reg === c.reg && x.sub !== c.sub));
    if (p.length < 6) p = p.concat(G.sovereign().filter(x => x.id !== c.id && x.reg !== c.reg));
    return p;
  };
  function makeChoice(q, correct, wrongs, n, extra) {
    const opts = G.shuffle([correct].concat(G.shuffle(wrongs).filter(w => w.t !== correct.t).slice(0, n - 1)));
    return Object.assign({ kind: 'choice', q, c: opts.map(o => o.t), ci: opts.map(o => o.cid || null), a: opts.indexOf(correct) }, extra || {});
  }
  const cOpt = c => ({ t: c.ja, cid: c.id });

  // ───────── 生成器 ─────────
  const GEN = {
    where(hard, focus) {
      const c = G.pick(pool(hard, focus));
      return { kind: 'map', target: c.id, q: `${c.ja}はどこ?`, e: `${c.ja}は${c.sub}の国。首都は${c.cap}。` };
    },
    name(hard, focus) {
      const c = G.pick(pool(hard, focus));
      const near = nearPool(c, hard).map(cOpt);
      const pool2 = hard ? near : G.shuffle(near.slice(0, 6)).concat(G.shuffle(G.sovereign().filter(x => x.reg !== c.reg)).slice(0, 2).map(cOpt));
      return makeChoice('地図で光っている国は?', cOpt(c), pool2, hard ? 6 : 4, { hl: c.id, e: `${c.ja}(${c.sub})。${c.t.slice(0, 60)}…`, link: '#/c/' + c.id });
    },
    hint(hard, focus) {
      let c, hints;
      for (let tries = 0; tries < 50; tries++) {
        c = G.pick(pool(hard, focus));
        hints = hintsFor(c);
        if (hints.length >= 4) break;
      }
      const near = nearPool(c, hard).map(cOpt);
      return makeChoice('ヒントから国を当てよう', cOpt(c), near, hard ? 6 : 4, { hints, e: `${c.ja}。${c.why || c.t}`, link: '#/c/' + c.id });
    },
    rank(hard) {
      const kinds = ['prod', 'prod', 'prod', 'jp', 'jp', 'exp', 'not', 'cty'];
      for (let tries = 0; tries < 60; tries++) {
        const k = G.pick(kinds);
        if (k === 'cty') {
          const firsts = G.RES_LIST.filter(r => r.prod && r.prod.length);
          const r = G.pick(firsts); const c = G.C[r.prod[0][0]];
          const wr = G.RES_LIST.filter(x => x !== r && !(x.prod || []).slice(0, 3).some(p => p[0] === c.id) && (hard ? x.cat === r.cat || G.pick([0, 1]) : true));
          if (wr.length < 5) continue;
          return makeChoice(`${c.ja}が生産量で世界1位の資源は?`, { t: r.ja }, wr.map(x => ({ t: x.ja })), hard ? 6 : 4, { e: `${c.ja}は${r.ja}の生産で世界1位(約${r.prod[0][1]}%)。${r.where.slice(0, 80)}…`, link: '#/r/' + r.key, flagOf: c.id });
        }
        const r = G.pick(G.RES_LIST.filter(x => (k === 'not' ? x.prod : x[k]) && (k === 'not' ? x.prod : x[k]).length >= 3));
        if (!r) continue;
        const list = k === 'not' ? r.prod : r[k];
        const summary = list.slice(0, 5).map(([id, s], i) => `${i + 1}位 ${G.cname(id)} ${s}%`).join('、');
        if (k === 'not') {
          const top = r.prod.slice(0, 5).map(p => G.C[p[0]]);
          const outsiders = G.sovereign().filter(c => !r.prod.some(p => p[0] === c.id) && top.some(t => t.reg === c.reg));
          if (outsiders.length < 1 || top.length < 5) continue;
          const out = G.pick(outsiders);
          const q = makeChoice(`次のうち、${r.ja}の生産量上位5か国に入っていない国は?`, cOpt(out), G.shuffle(top).map(cOpt), hard ? 5 : 4, { e: `${r.ja}の生産: ${summary}。`, link: '#/r/' + r.key });
          return q;
        }
        const ans = G.C[list[0][0]];
        let wrongs = list.slice(1).map(p => cOpt(G.C[p[0]]));
        if (!hard || wrongs.length < 5) wrongs = wrongs.concat(G.shuffle(G.sovereign().filter(c => !list.some(p => p[0] === c.id) && c.pop > 1500)).slice(0, 6).map(cOpt));
        if (!hard) wrongs = G.shuffle(wrongs.slice(0, 3)).concat(G.shuffle(wrongs.slice(3)).slice(0, 1));
        const qtext = k === 'prod' ? `${r.ja}の生産量が世界1位の国は?` : k === 'exp' ? `${r.ja}の輸出量が世界1位の国は?` : `日本の${r.ja}の最大の輸入先は?`;
        return makeChoice(qtext, cOpt(ans), wrongs, hard ? 6 : 4, { e: `${k === 'jp' ? '日本の輸入先' : k === 'exp' ? '輸出' : '生産'}: ${summary}。${k === 'jp' && r.jpNote ? r.jpNote : ''}`, link: '#/r/' + r.key });
      }
      return GEN.logic(hard);
    },
    graph(hard) {
      const cands = G.RES_LIST.filter(r => r.prod && r.prod.length >= 5);
      const r = G.pick(cands);
      let wr = cands.filter(x => x !== r && (!hard || x.cat === r.cat || (r.cat === 'metal' && x.cat === 'rare') || (r.cat === 'rare' && x.cat === 'metal')));
      if (wr.length < 5) wr = wr.concat(cands.filter(x => x !== r && !wr.includes(x)));
      // 1位が同じ資源は紛らわしいので外す(ふつうモード)
      if (!hard) wr = wr.filter(x => x.prod[0][0] !== r.prod[0][0]);
      return makeChoice('このグラフは何の生産量?', { t: r.ja }, wr.map(x => ({ t: x.ja })), hard ? 6 : 4, { graph: r.prod.slice(0, 6), e: `${r.ja}。${r.where.slice(0, 110)}…`, link: '#/r/' + r.key });
    },
    logic(hard, focus, lessonId) {
      const src = lessonId ? G.LESSONS.filter(l => l.id === lessonId) : G.LESSONS;
      const all = src.flatMap(l => l.quiz.map(x => Object.assign({ lid: l.id }, x)));
      const x = G.pick(all);
      const corr = { t: x.c[x.a] };
      return makeChoice(x.q, corr, x.c.filter((_, i) => i !== x.a).map(t => ({ t })), 4, { e: x.e, link: '#/learn/' + x.lid });
    },
  };

  function hintsFor(c) {
    const mask = s => String(s).split(c.ja).join('〇〇').split(c.en).join('〇〇');
    const lbl = list => (list || []).map(([k]) => G.itemLabel(k)).filter(Boolean);
    const h = [];
    h.push(['気候・大地形', `代表的な気候は「${G.CLIMATE[c.cl[0]].ja}」${c.cl.length > 1 ? `(ほかに${c.cl.slice(1, 3).map(k => G.CLIMATE[k].ja).join('・')}も)` : ''}。大地形は${c.lf.map(k => G.LF[k].ja).join('・')}。`]);
    if (c.f && c.f.length) h.push(['地形', mask(G.shuffle(c.f).slice(0, 3).join('、'))]);
    if (lbl(c.a).length) h.push(['農林水産業', mask(lbl(c.a).slice(0, 4).join('、'))]);
    if (lbl(c.m).length) h.push(['鉱産資源', mask(lbl(c.m).slice(0, 4).join('、'))]);
    if (c.s && c.s.length) h.push(['名産', mask(c.s.slice(0, 3).map(x => x[0]).join('、'))]);
    h.push(['地域・首都', `${c.sub}にある。首都は${c.cap}。`]);
    return h;
  }

  function buildSet(mode, hard, focus) {
    const out = [], seen = new Set();
    if (mode.startsWith('lesson-')) {
      const L = G.LESSONS.find(l => l.id === mode.slice(7));
      return G.shuffle(L.quiz).map(x => makeChoice(x.q, { t: x.c[x.a] }, x.c.filter((_, i) => i !== x.a).map(t => ({ t })), 4, { e: x.e, link: '#/learn/' + L.id }));
    }
    if (mode === 'review') {
      return G.shuffle(Object.values(G.S().wrong)).slice(0, 15).map(w => { const x = w.q; return makeChoice(x.q, { t: x.c[x.a] }, x.c.filter((_, i) => i !== x.a).map(t => ({ t })), x.c.length, { e: x.e, link: x.link, review: true }); });
    }
    const n = MODE[mode].n;
    const plan = mode === 'mix' ? G.shuffle(['name', 'name', 'name', 'hint', 'hint', 'hint', 'rank', 'rank', 'rank', 'rank', 'rank', 'graph', 'graph', 'graph', 'logic', 'logic', 'logic', 'logic', 'where', 'where']) : Array(n).fill(mode);
    for (const m of plan) {
      let q, t = 0;
      do { q = GEN[m](hard, focus); t++; } while (seen.has(q.q + (q.target || q.hl || q.c && q.c[q.a])) && t < 30);
      seen.add(q.q + (q.target || q.hl || q.c && q.c[q.a]));
      q.mode = m;
      out.push(q);
    }
    return out;
  }

  // ───────── メニュー ─────────
  function menu(app) {
    const S = G.S();
    const nWrong = Object.keys(S.wrong).length;
    app.innerHTML = `<h1>🎯 クイズ</h1><p class="lead">覚えた知識を、いろいろな角度から試そう。「むずかしい」は選択肢が6つ・制限時間つき・まぎらわしい選択肢になります。</p>
      <div class="filters"><span class="small muted">難易度</span><div class="seg" id="diff"><button data-d="normal">ふつう</button><button data-d="hard">むずかしい</button></div>
      <span class="small muted" style="margin-left:8px">出題地域</span><select id="focus"><option value="all">世界</option>${G.REGIONS.map(r => `<option value="${r.key}">${r.ja}</option>`).join('')}</select></div>
      <div class="grid g3 qmodes">${G.QUIZ_MODES.map(m => `<button class="card qm" data-m="${m.id}"><span class="ic">${m.icon}</span><b>${E(m.ja)}</b><span>${E(m.d)}</span><span class="best">${S.best[m.id] ? '🏅 ベスト ' + E(S.best[m.id]) : ''}${S.best[m.id + '-hard'] ? '　🔥 むずかしい ' + E(S.best[m.id + '-hard']) : ''}</span></button>`).join('')}
        <button class="card qm" data-m="review" ${nWrong ? '' : 'disabled style="opacity:.5"'}><span class="ic">📌</span><b>まちがい復習</b><span>まちがえた問題(${nWrong}問)をもう一度。正解すると消えます。</span></button></div>
      <p class="small muted" style="margin-top:14px">⌨️ キーボード: 数字キーで選択、Enterで次へ。地域をしぼると「地図で国さがし」「この国はどこ?」「ヒントで国あて」がその地域から出ます。</p>`;
    const setDiff = d => { st.diff = d; G.$$('#diff button', app).forEach(b => b.classList.toggle('on', b.dataset.d === d)); };
    setDiff(st.diff);
    G.$('#focus', app).value = st.focus;
    G.$('#diff', app).onclick = ev => { const b = ev.target.closest('button'); if (b) setDiff(b.dataset.d); };
    G.$('#focus', app).onchange = ev => (st.focus = ev.target.value);
    app.querySelector('.qmodes').onclick = ev => { const b = ev.target.closest('[data-m]'); if (b && !b.disabled) G.go('#/quiz/' + b.dataset.m); };
  }
  menu.nav = 'quiz';
  G.route(/^\/quiz$/, menu);

  // ───────── プレイ ─────────
  function play(app, m, q) {
    const mode = m[1];
    if (q.get('focus')) st.focus = q.get('focus');
    const isLesson = mode.startsWith('lesson-');
    if (!MODE[mode] && mode !== 'review' && !isLesson) return G.go('#/quiz');
    const hard = st.diff === 'hard' && !isLesson && mode !== 'review';
    const set = buildSet(mode, hard, st.focus);
    if (!set.length) return G.go('#/quiz');
    const title = isLesson ? '📖 確認問題: ' + G.LESSONS.find(l => l.id === mode.slice(7)).title : mode === 'review' ? '📌 まちがい復習' : MODE[mode].icon + ' ' + MODE[mode].ja + (hard ? '(むずかしい)' : '');
    let idx = 0, score = 0, okN = 0, answered = false, timer = null, tLeft = 0, hintShown = 1;
    const log = [];
    app.innerHTML = `<div class="qtop"><b>${E(title)}</b><a class="btn sm" href="${isLesson ? '#/learn/' + mode.slice(7) : '#/quiz'}">やめる</a></div>
      <div class="qtop"><div class="qprog"><i id="qbar"></i></div><span class="small muted" id="qn"></span><span class="qtimer" id="qt"></span></div>
      <div class="card" id="qcard"></div><div id="qmap" style="margin-top:10px"></div>`;
    const card = G.$('#qcard', app);
    let map = null;
    const needMap = set.some(x => x.kind === 'map' || x.hl);
    if (needMap) {
      map = G.createMap(G.$('#qmap', app), { size: 'tall', labels: false, tips: false, onClick: cid => onMapClick(cid) });
    }

    const stopTimer = () => { if (timer) clearInterval(timer); timer = null; };
    G.cleanup = () => { stopTimer(); document.removeEventListener('keydown', onKey); };
    const startTimer = sec => {
      stopTimer(); if (!hard) { G.$('#qt', app).textContent = ''; return; }
      tLeft = sec; const el = G.$('#qt', app);
      const tick = () => { el.textContent = '⏱ ' + tLeft; el.classList.toggle('low', tLeft <= 5); if (tLeft <= 0) { stopTimer(); timeUp(); } tLeft--; };
      tick(); timer = setInterval(tick, 1000);
    };

    function show() {
      answered = false; hintShown = 1;
      const x = set[idx];
      G.$('#qbar', app).style.width = (idx / set.length) * 100 + '%';
      G.$('#qn', app).textContent = `${idx + 1} / ${set.length}　得点 ${score}`;
      if (map) {
        G.$('#qmap', app).style.display = x.kind === 'map' || x.hl ? '' : 'none';
        map.clearFlash().setSelected(null).setFill(null);
        if (x.kind === 'map') { st.focus !== 'all' ? map.zoomToMany(G.sovereign().filter(c => c.reg === st.focus).map(c => c.id), 4, 0) : map.reset(0); }
        if (x.hl) { map.flash(x.hl, '#f2a33a'); const c = G.C[x.hl]; map.zoomToMany([x.hl].concat(G.sovereign().filter(o => o.sub === c.sub).map(o => o.id)), hard ? 5 : 3.5, 0); }
      }
      if (x.kind === 'map') {
        const c = G.C[x.target];
        card.innerHTML = `<div class="qq">📍 <b>${E(c.ja)}</b> はどこ?</div><div class="qsub small">地図をタップ(ピンチ・ホイールで拡大できます)。${hard ? '' : 'ヒント: ' + E(c.sub)}</div><div id="fb"></div>`;
        startTimer(25);
        return;
      }
      let pre = '';
      if (x.graph) {
        const max = x.graph[0][1];
        pre = `<div class="gbars">${x.graph.map(([id, s], i) => `<div class="bar"><span class="rk">${i + 1}</span><span class="who">${G.clink(id)}</span><span class="track"><span class="fill" style="width:${(s / max) * 100}%"></span></span><span class="pct">${s}%</span></div>`).join('')}</div>`;
      }
      if (x.hints) pre = `<ul class="hints" id="hints"></ul><button class="btn sm" id="morehint">💡 次のヒント(得点が下がる)</button>`;
      const flagTop = x.flagOf ? G.flag(G.C[x.flagOf], 'md') + ' ' : '';
      card.innerHTML = `<div class="qq">${flagTop}${E(x.q)}</div>${pre}<div class="choices" id="ch" style="margin-top:10px">${x.c.map((t, i) => `<button class="choice" data-i="${i}"><span class="k">${i + 1}</span>${x.ci && x.ci[i] && !x.hints && !x.hl ? G.flag(G.C[x.ci[i]]) + ' ' : ''}${E(t)}</button>`).join('')}</div><div id="fb"></div>`;
      G.$('#ch', app).onclick = ev => { const b = ev.target.closest('.choice'); if (b && !answered) choose(+b.dataset.i); };
      if (x.hints) {
        drawHints();
        G.$('#morehint', app).onclick = () => { if (hintShown < x.hints.length) { hintShown++; drawHints(); } };
      }
      startTimer(x.hints ? 45 : x.graph ? 25 : 20);
    }
    function drawHints() {
      const x = set[idx];
      G.$('#hints', app).innerHTML = x.hints.slice(0, hintShown).map(([h, t], i) => `<li class="${i === hintShown - 1 && !answered ? 'new' : ''}"><small>${E(h)}</small>${E(t)}</li>`).join('');
      const mb = G.$('#morehint', app);
      if (mb) { mb.disabled = hintShown >= x.hints.length; mb.textContent = hintShown >= x.hints.length ? 'ヒントは以上' : `💡 次のヒント(残り${x.hints.length - hintShown}・得点 ${pointsFor(x)}点)`; }
    }
    const pointsFor = x => (x.hints ? Math.max(1, x.hints.length - hintShown + 1) : 1) * (hard ? 2 : 1);

    function record(x, ok) {
      const S = G.S();
      S.quiz.n++; if (ok) S.quiz.ok++;
      const mm = (S.quiz.modes[x.mode || mode] = S.quiz.modes[x.mode || mode] || { n: 0, ok: 0 }); mm.n++; if (ok) mm.ok++;
      if (x.kind === 'choice') {
        const key = x.q + '|' + x.c[x.a];
        if (!ok) { const w = S.wrong[key] || { n: 0, q: { q: x.q, c: x.c, a: x.a, e: x.e, link: x.link } }; w.n++; w.q = { q: x.q, c: x.c, a: x.a, e: x.e, link: x.link }; S.wrong[key] = w; }
        else if (S.wrong[key] && (x.review || mode === 'review')) delete S.wrong[key];
      }
      G.save();
    }
    function feedback(ok, html) {
      const x = set[idx];
      log.push({ x, ok });
      G.$('#fb', app).innerHTML = `<div class="feedback ${ok ? 'ok' : 'ng'}"><b class="r">${ok ? '⭕ 正解!' : '❌ ざんねん'}</b> ${html || ''}<div style="margin-top:6px">${E(x.e || '')}</div>
        <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="next">${idx + 1 < set.length ? '次へ →' : '結果を見る'}</button>${x.link ? `<a class="btn sm" href="${x.link}" target="_blank" rel="noopener">くわしく見る ↗</a>` : ''}</div></div>`;
      G.$('#next', app).onclick = next;
      G.$('#next', app).focus({ preventScroll: true });
      const fb = G.$('#fb', app); if (fb.getBoundingClientRect().bottom > window.innerHeight) fb.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
    function choose(i) {
      const x = set[idx]; if (answered) return; answered = true; stopTimer();
      const ok = i === x.a;
      const pts = ok ? pointsFor(x) : 0;
      score += pts; if (ok) okN++;
      G.$$('#ch .choice', app).forEach((b, j) => { b.disabled = true; if (j === x.a) b.classList.add('ok'); else if (j === i) b.classList.add('ng'); });
      if (x.hints) { hintShown = x.hints.length; drawHints(); }
      if (x.hl && map) map.flash(x.hl, ok ? '#3f9e62' : '#d9534f');
      record(x, ok);
      feedback(ok, ok ? `+${pts}点` : `正解は「${E(x.c[x.a])}」`);
    }
    function onMapClick(cid) {
      const x = set[idx]; if (!x || x.kind !== 'map' || answered || !cid) return;
      answered = true; stopTimer();
      const ok = cid === x.target;
      const pts = ok ? (hard ? 2 : 1) : 0; score += pts; if (ok) okN++;
      map.flash(x.target, ok ? '#3f9e62' : '#d9534f');
      if (!ok) { map.setFill(id => (id === cid ? '#e8a09c' : null)); map.zoomToMany([x.target, cid], 6); }
      record(x, ok);
      feedback(ok, ok ? `+${pts}点` : `そこは${G.flag(G.C[cid])} ${E(G.cname(cid))}。赤い枠が${E(G.cname(x.target))}です。`);
    }
    function timeUp() {
      const x = set[idx]; if (answered) return; answered = true;
      if (x.kind === 'choice') { G.$$('#ch .choice', app).forEach((b, j) => { b.disabled = true; if (j === x.a) b.classList.add('ok'); }); if (x.hints) { hintShown = x.hints.length; drawHints(); } }
      if ((x.kind === 'map' || x.hl) && map) { map.flash(x.target || x.hl, '#d9534f'); if (x.kind === 'map') map.zoomTo(x.target, 5); }
      record(x, false);
      feedback(false, '時間切れ!' + (x.kind === 'choice' ? ` 正解は「${E(x.c[x.a])}」` : ''));
    }
    function next() {
      idx++;
      if (idx >= set.length) return finish();
      show();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function finish() {
      stopTimer();
      const S = G.S();
      const max = set.reduce((a, x) => a + (x.hints ? x.hints.length : 1) * (hard ? 2 : 1), 0);
      const pct = Math.round((okN / set.length) * 100);
      const xp = okN * 3 * (hard ? 2 : 1) + (pct === 100 ? 10 : 0);
      const key = isLesson ? null : mode === 'review' ? null : mode + (hard ? '-hard' : '');
      let newBest = false;
      if (key) { const prev = S.best[key] ? +String(S.best[key]).split('/')[0] : -1; if (score > prev) { S.best[key] = `${score}/${max}点`; newBest = true; } }
      if (isLesson) S.lessons[mode.slice(7)] = `${okN}/${set.length}`;
      G.addXP(xp);
      const msg = pct === 100 ? '🎉 パーフェクト!' : pct >= 80 ? '👏 すばらしい!' : pct >= 50 ? '💪 いい調子!' : '📚 しくみを読み直してみよう';
      const mistakes = log.filter(l => !l.ok);
      G.$('#qbar', app).style.width = '100%';
      app.querySelector('#qmap').innerHTML = '';
      card.innerHTML = `<div class="score"><div class="muted">${E(title)}</div><div class="big">${okN} / ${set.length}</div><div>得点 ${score} / ${max} ・ +${xp}XP ${newBest ? '・🏅 ベスト更新!' : ''}</div><p style="font-size:18px">${msg}</p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn pri" id="again">もう一度</button><a class="btn" href="${isLesson ? '#/learn' : '#/quiz'}">${isLesson ? 'レッスン一覧' : 'ほかのモード'}</a></div></div>
        ${mistakes.length ? `<h3>まちがえた問題</h3><ul class="items">${mistakes.map(({ x }) => `<li><span class="nm">${x.kind === 'map' ? E(G.cname(x.target)) + 'の位置' : E(x.q)}</span><div class="nt">正解: ${x.kind === 'map' ? G.clink(x.target) : E(x.c[x.a])} ${x.link ? `・<a href="${x.link}">くわしく</a>` : ''}</div></li>`).join('')}</ul>` : ''}`;
      G.$('#again', app).onclick = () => G.render();
    }
    function onKey(ev) {
      if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT') return;
      const x = set[idx]; if (!x) return;
      if (/^[1-6]$/.test(ev.key) && x.kind === 'choice' && !answered) { const i = +ev.key - 1; if (i < x.c.length) choose(i); }
      else if (ev.key === 'Enter' && answered && G.$('#next', app)) { ev.preventDefault(); next(); }
      else if ((ev.key === 'h' || ev.key === 'H') && x.hints && !answered) G.$('#morehint', app).click();
    }
    document.addEventListener('keydown', onKey);
    show();
  }
  play.nav = 'quiz';
  G.route(/^\/quiz\/([a-z-]+)$/, play);
})();
