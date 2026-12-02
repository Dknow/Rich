/* =========================================================
   RICH · 界面层
   棋盘渲染 / 棋子动画 / 弹窗 / 音效
   ========================================================= */
window.RICH_UI = (function () {
  'use strict';

  const D = window.RICH_DATA;

  const $ = (sel) => document.querySelector(sel);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  let currentGame = null;
  let soundOn = true;
  let audioCtx = null;
  let modalResolve = null;
  let resizeTimer = null;

  /* ---------------- 基础 ---------------- */
  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function money(n) {
    const v = Math.round(n);
    return (v < 0 ? '-¥' : '¥') + Math.abs(v).toLocaleString('en-US');
  }

  function gridPos(i) {
    if (i === 0) return { r: 11, c: 11 };
    if (i < 10) return { r: 11, c: 11 - i };
    if (i === 10) return { r: 11, c: 1 };
    if (i < 20) return { r: 11 - (i - 10), c: 1 };
    if (i === 20) return { r: 1, c: 1 };
    if (i < 30) return { r: 1, c: i - 19 };
    if (i === 30) return { r: 1, c: 11 };
    return { r: i - 29, c: 11 };
  }

  /* ---------------- 音效 ---------------- */
  function ensureAudio() {
    if (!soundOn) return null;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (e) { return null; }
  }

  function tone(freq, dur, type, vol, when) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol || 0.04, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  const SFX = {
    step: () => tone(560, 0.05, 'square', 0.018),
    tick: () => tone(880, 0.03, 'triangle', 0.012),
    dice: () => { tone(220, 0.08, 'triangle', 0.05); tone(330, 0.1, 'triangle', 0.04, 0.06); },
    buy: () => { tone(523, 0.12, 'sine', 0.05); tone(784, 0.16, 'sine', 0.05, 0.1); tone(1046, 0.2, 'sine', 0.04, 0.2); },
    cash: () => { tone(659, 0.08, 'triangle', 0.04); tone(988, 0.12, 'triangle', 0.035, 0.07); },
    rent: () => { tone(196, 0.18, 'sawtooth', 0.03); tone(147, 0.22, 'sawtooth', 0.03, 0.1); },
    card: () => { tone(440, 0.1, 'sine', 0.04); tone(660, 0.12, 'sine', 0.03, 0.08); },
    jail: () => { tone(130, 0.3, 'sawtooth', 0.035); tone(98, 0.35, 'sawtooth', 0.03, 0.15); },
    build: () => { tone(392, 0.1, 'square', 0.025); tone(587, 0.14, 'square', 0.022, 0.09); },
    win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'sine', 0.05, i * 0.14)); },
    lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.28, 'triangle', 0.04, i * 0.13)); }
  };

  function play(name) {
    if (!soundOn) return;
    try { SFX[name] && SFX[name](); } catch (e) { /* ignore */ }
  }

  function setSound(on) {
    soundOn = !!on;
  }

  /* ---------------- 棋盘 ---------------- */
  function tileHTML(tile) {
    const pos = gridPos(tile.id);
    const area = `${pos.r} / ${pos.c} / ${pos.r + 1} / ${pos.c + 1}`;
    const corner = tile.corner ? ' tile--corner' : '';
    let inner = '';
    let extraClass = '';

    if (tile.type === 'property') {
      const dist = D.DISTRICTS[tile.district];
      inner = `
        <div class="tile__band" style="--c:${dist.color};--c2:${dist.deep}"></div>
        <div class="tile__body">
          <span class="seal">${tile.seal}</span>
          <span class="tile__name">${tile.name}</span>
          <span class="tile__price">¥${tile.price}</span>
        </div>
        <span class="tile__owner"></span>
        <span class="tile__houses"></span>
        <span class="tile__mortgage">押</span>`;
    } else if (tile.type === 'railroad' || tile.type === 'utility') {
      const tone = tile.type === 'railroad' ? ['#3c4a52', '#1f2a30'] : ['#2f8f9e', '#17545e'];
      extraClass = tile.type === 'railroad' ? ' tile--rail' : ' tile--util';
      inner = `
        <div class="tile__band" style="--c:${tone[0]};--c2:${tone[1]}"></div>
        <div class="tile__body">
          <span class="seal">${tile.seal}</span>
          <span class="tile__name">${tile.name}</span>
          <span class="tile__price">¥${tile.price}</span>
        </div>
        <span class="tile__owner"></span>
        <span class="tile__houses"></span>
        <span class="tile__mortgage">押</span>`;
    } else if (tile.type === 'start') {
      extraClass = ' tile--start';
      inner = `<div class="tile__body">
          <span class="corner-mark">起</span>
          <span class="tile__name">起点</span>
          <span class="corner-sub">COLLECT</span>
          <span class="corner-pool">领 ¥${D.CONFIG.passStart}</span>
        </div>`;
    } else if (tile.type === 'jail') {
      extraClass = ' tile--jail';
      inner = `<div class="tile__body">
          <span class="corner-mark">监</span>
          <span class="tile__name">探监处</span>
          <span class="corner-sub">JUST VISITING</span>
        </div>`;
    } else if (tile.type === 'free') {
      extraClass = ' tile--free';
      inner = `<div class="tile__body">
          <span class="corner-mark">停</span>
          <span class="tile__name">免费停车</span>
          <span class="corner-sub">PRIZE POOL</span>
          <span class="corner-pool" data-pool>¥0</span>
        </div>`;
    } else if (tile.type === 'gotojail') {
      extraClass = ' tile--goto';
      inner = `<div class="tile__body">
          <span class="corner-mark">狱</span>
          <span class="tile__name">入狱</span>
          <span class="corner-sub">GO TO JAIL</span>
        </div>`;
    } else if (tile.type === 'chance') {
      inner = `<div class="tile__body">
          <span class="seal">命</span>
          <span class="tile__name">命运</span>
          <span class="tile__price">抽卡</span>
        </div>`;
    } else if (tile.type === 'news') {
      inner = `<div class="tile__body">
          <span class="seal">闻</span>
          <span class="tile__name">新闻</span>
          <span class="tile__price">全城</span>
        </div>`;
    } else if (tile.type === 'tax') {
      inner = `<div class="tile__body">
          <span class="seal">税</span>
          <span class="tile__name">${tile.name}</span>
          <span class="tile__price">-¥${tile.amount}</span>
        </div>`;
    }

    return `<div class="tile${corner}${extraClass}" data-id="${tile.id}" data-edge="${tile.edge}" style="grid-area:${area}">
      ${inner}
    </div>`;
  }

  function centerHTML() {
    const pips = Array.from({ length: 9 }, () => '<i></i>').join('');
    return `<div class="center" id="center">
      <div class="center__rays"></div>
      <div class="center__ring"></div>
      <div class="center__crest">
        <div class="crest__en">RICH</div>
        <div class="crest__zh">鎏金大亨</div>
        <div class="crest__line"></div>
        <div class="crest__slogan">${D.SLOGAN}</div>
      </div>
      <div class="turn-banner" id="turnBanner"><span class="dot"></span><b>—</b><span>的回合</span></div>
      <div class="dice-stage">
        <div class="die" id="die1">${pips}</div>
        <div class="die" id="die2">${pips}</div>
      </div>
      <div class="center__actions">
        <button class="btn btn--primary" id="rollBtn" type="button">掷 骰 子</button>
      </div>
      <div class="center__hint" id="centerHint">点击掷骰子，开启你的地产帝国</div>
    </div>`;
  }

  function renderBoard(game) {
    currentGame = game;
    const grid = $('#boardGrid');
    grid.innerHTML = D.BOARD.map(tileHTML).join('') + centerHTML();

    $('#tokens').innerHTML = game.players.map((p) => `
      <div class="token" data-pid="${p.id}" style="--pc:${p.color};--dx:0px;--dy:0px" title="${esc(p.name)}">
        <div class="token__face">${D.CHARACTERS[p.charId].svg}</div>
      </div>`).join('');

    const rollBtn = $('#rollBtn');
    if (rollBtn) {
      rollBtn.addEventListener('click', () => { if (RICH_UI.onRoll) RICH_UI.onRoll(); });
    }

    const gridEl = $('#boardGrid');
    gridEl.onclick = (e) => {
      const el = e.target.closest('.tile');
      if (el && RICH_UI.onTileClick) RICH_UI.onTileClick(Number(el.dataset.id));
    };

    setDice(1, 1);
    placeTokens(game);
  }

  function setFace(die, n) {
    const map = {
      1: [4], 2: [0, 8], 3: [0, 4, 8],
      4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8]
    };
    const on = map[n] || map[1];
    Array.from(die.children).forEach((pip, i) => {
      pip.classList.toggle('on', on.indexOf(i) !== -1);
    });
  }

  function setDice(a, b) {
    const d1 = $('#die1');
    const d2 = $('#die2');
    if (d1) setFace(d1, a);
    if (d2) setFace(d2, b);
  }

  async function animateDice(a, b) {
    const d1 = $('#die1');
    const d2 = $('#die2');
    if (!d1 || !d2) return;
    d1.classList.add('rolling');
    d2.classList.add('rolling');
    for (let i = 0; i < 11; i++) {
      setFace(d1, 1 + Math.floor(Math.random() * 6));
      setFace(d2, 1 + Math.floor(Math.random() * 6));
      play('tick');
      await sleep(55 + i * 9);
    }
    d1.classList.remove('rolling');
    d2.classList.remove('rolling');
    setFace(d1, a);
    setFace(d2, b);
    d1.classList.add('settled');
    d2.classList.add('settled');
    play('dice');
    setTimeout(() => { d1.classList.remove('settled'); d2.classList.remove('settled'); }, 340);
  }

  /* ---------------- 棋子 ---------------- */
  function placeTokens(game) {
    const g = game || currentGame;
    if (!g) return;
    const grid = $('#boardGrid');
    if (!grid) return;
    const gr = grid.getBoundingClientRect();
    if (!gr.width) return;

    const groups = {};
    g.players.forEach((p) => {
      if (p.bankrupt) return;
      groups[p.pos] = groups[p.pos] || [];
      groups[p.pos].push(p.id);
    });

    g.players.forEach((p) => {
      const el = document.querySelector(`.token[data-pid="${p.id}"]`);
      if (!el) return;
      if (p.bankrupt) { el.style.display = 'none'; return; }
      el.style.display = '';
      const tileEl = grid.querySelector(`.tile[data-id="${p.pos}"]`);
      if (!tileEl) return;
      if (!el.dataset.placed) el.style.transition = 'none';
      const tr = tileEl.getBoundingClientRect();
      const cx = ((tr.left - gr.left + tr.width / 2) / gr.width) * 100;
      const cy = ((tr.top - gr.top + tr.height / 2) / gr.height) * 100;
      const list = groups[p.pos] || [p.id];
      const idx = list.indexOf(p.id);
      const n = list.length;
      const gap = 13;
      const dx = (idx - (n - 1) / 2) * gap;
      const dy = n > 2 ? (idx % 2 === 0 ? -5 : 5) : 0;
      el.style.left = cx + '%';
      el.style.top = cy + '%';
      el.style.setProperty('--dx', dx + 'px');
      el.style.setProperty('--dy', dy + 'px');
      if (!el.dataset.placed) {
        el.dataset.placed = '1';
        requestAnimationFrame(() => { el.style.transition = ''; });
      }
    });
  }

  async function animateMove(player, path) {
    if (!path || !path.length) { placeTokens(); return; }
    for (let i = 0; i < path.length; i++) {
      player.pos = path[i];
      placeTokens();
      play('step');
      const el = document.querySelector(`.token[data-pid="${player.id}"]`);
      if (el) {
        el.classList.remove('hop');
        void el.offsetWidth;
        el.classList.add('hop');
        setTimeout(() => el.classList.remove('hop'), 320);
      }
      await sleep(165);
    }
  }

  /* ---------------- 状态同步 ---------------- */
  function sync(game) {
    if (!game) return;
    currentGame = game;
    const roundChip = $('#roundChip');
    if (roundChip) roundChip.textContent = `第 ${game.round} 回合`;

    updateTiles(game);
    renderPlayers(game);
    renderLog(game);
    placeTokens(game);
  }

  function updateTiles(game) {
    D.BOARD.forEach((tile) => {
      const el = document.querySelector(`.tile[data-id="${tile.id}"]`);
      if (!el) return;
      const ownerId = game.owners[tile.id];
      const owner = ownerId != null ? game.players[ownerId] : null;

      if (tile.type === 'property' || tile.type === 'railroad' || tile.type === 'utility') {
        const mortgage = !!(game.mortgaged && game.mortgaged[tile.id]);
        el.classList.toggle('owned', !!owner);
        el.classList.toggle('mortgaged', mortgage);
        if (owner) el.style.setProperty('--owner', owner.color);
        const dot = el.querySelector('.tile__owner');
        if (dot && owner) dot.style.setProperty('--owner', owner.color);
        const houses = el.querySelector('.tile__houses');
        if (houses) {
          const level = game.houses[tile.id] || 0;
          houses.innerHTML = level >= 4
            ? '<span class="house-dot house-dot--hotel">旅</span>'
            : Array.from({ length: level }, () => '<span class="house-dot"></span>').join('');
        }
      }

      if (tile.type === 'free') {
        const poolEl = el.querySelector('[data-pool]');
        if (poolEl) poolEl.textContent = money(game.pool);
      }

      el.classList.remove('is-current');
    });

    const active = game.players[game.current];
    if (active && !active.bankrupt) {
      const tileEl = document.querySelector(`.tile[data-id="${active.pos}"]`);
      if (tileEl) {
        tileEl.classList.add('is-current');
        tileEl.style.setProperty('--owner', active.color);
      }
    }
  }

  function renderPlayers(game) {
    const box = $('#players');
    if (!box) return;
    box.innerHTML = game.players.map((p) => {
      const props = game.owners;
      const count = D.BOARD.filter((t) => (t.type === 'property' || t.type === 'railroad' || t.type === 'utility') && props[t.id] === p.id).length;
      const active = game.current === p.id && !game.over;
      return `<div class="player${active ? ' active' : ''}${p.bankrupt ? ' bankrupt' : ''}" data-pid="${p.id}" style="--pc:${p.color}">
        <div class="player__avatar">${D.CHARACTERS[p.charId].svg}</div>
        <div class="player__main">
          <div class="player__name">${esc(p.name)}
            <span class="player__tag${p.isAI ? ' player__tag--ai' : ''}">${p.isAI ? 'AI' : 'YOU'}</span>
            ${p.inJail ? '<span class="jail-flag">服刑中</span>' : ''}
          </div>
          <div class="player__meta">
            <span>地产 ${count}</span>
            <span>${p.bankrupt ? '已破产' : (p.inJail ? `监狱 ${p.jailTurns}/3` : '在场上')}</span>
          </div>
        </div>
        <div class="player__cash">${p.bankrupt ? '—' : money(p.cash)}<small>CASH</small></div>
      </div>`;
    }).join('');
  }

  function renderLog(game) {
    const box = $('#log');
    if (!box) return;
    const items = game.log.slice(-60).reverse();
    box.innerHTML = items.map((l) => `<div class="log__item ${l.type || ''}">${l.text}</div>`).join('');
  }

  function updateTurn(game, state) {
    if (!game) return;
    const banner = $('#turnBanner');
    if (banner) {
      const p = game.players[game.current];
      if (game.over) {
        const w = game.winner != null ? game.players[game.winner] : null;
        banner.innerHTML = `<span class="dot" style="background:${w ? w.color : '#d6ae63'}"></span><b>${w ? esc(w.name) : '无人'}</b><span>赢下了这座城市</span>`;
      } else if (p) {
        banner.style.setProperty('--pc', p.color);
        banner.innerHTML = `<span class="dot"></span><b>${esc(p.name)}</b><span>的回合</span>`;
      }
    }

    const rollBtn = $('#rollBtn');
    if (rollBtn) {
      const s = state || {};
      rollBtn.disabled = !!s.disabled;
      rollBtn.textContent = s.label || '掷 骰 子';
      rollBtn.style.display = s.hidden ? 'none' : '';
    }
    if (state && typeof state.hint === 'string') {
      const hint = $('#centerHint');
      if (hint) hint.textContent = state.hint;
    }
  }

  /* ---------------- 弹窗 ---------------- */
  function modal(opts) {
    const o = opts || {};
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal-backdrop">
      <div class="modal" role="dialog" aria-modal="true">
        ${o.kicker ? `<div class="modal__kicker">${o.kicker}</div>` : ''}
        ${o.title ? `<h3 class="modal__title">${o.title}</h3>` : ''}
        ${o.desc ? `<p class="modal__desc">${o.desc}</p>` : ''}
        ${o.body ? `<div class="modal__body">${o.body}</div>` : ''}
        <div class="modal__actions${o.stack ? ' modal__actions--stack' : ''}">${(o.actions || []).map((a, i) => `
          <button class="btn ${a.kind === 'ghost' ? 'btn--ghost' : a.kind === 'danger' ? 'btn--danger' : 'btn--primary'}"
            data-idx="${i}" ${a.disabled ? 'disabled' : ''} type="button">${a.label}</button>`).join('')}
        </div>
      </div>
    </div>`;

    const backdrop = root.querySelector('.modal-backdrop');
    const buttons = Array.from(root.querySelectorAll('[data-idx]'));

    return new Promise((resolve) => {
      modalResolve = resolve;
      const finish = (val) => {
        modalResolve = null;
        root.innerHTML = '';
        resolve(val);
      };
      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const action = o.actions[Number(btn.dataset.idx)];
          if (action && action.keepOpen) { if (action.onClick) action.onClick(); return; }
          let value = action ? action.value : null;
          if (action && typeof action.read === 'function') {
            const read = action.read(root);
            if (read === false) return;
            value = read;
          }
          finish(value);
        });
      });
      if (o.dismissible !== false) {
        backdrop.addEventListener('click', (e) => { if (e.target === backdrop) finish(null); });
      }
    });
  }

  function closeModal() {
    const root = $('#modalRoot');
    if (root) root.innerHTML = '';
    if (modalResolve) { const r = modalResolve; modalResolve = null; r(null); }
  }

  /* ---------------- 视觉反馈 ---------------- */
  function toast(text, type) {
    const box = $('#toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = text;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2900);
  }

  function floatCash(pid, amount) {
    const card = document.querySelector(`.player[data-pid="${pid}"]`);
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const el = document.createElement('span');
    el.className = 'cash-float ' + (amount >= 0 ? 'plus' : 'minus');
    el.textContent = (amount >= 0 ? '+' : '-') + '¥' + Math.abs(amount).toLocaleString('en-US');
    el.style.left = (rect.right - 118) + 'px';
    el.style.top = (rect.top + 2) + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1600);
  }

  /* ---------------- 地契 / 拍卖弹窗内容 ---------------- */
  function deedHTML(game, tile) {
    const owner = game.owners[tile.id] != null ? game.players[game.owners[tile.id]] : null;
    const mortgage = RICH_ENGINE.isMortgaged(game, tile.id);

    if (tile.type === 'railroad' || tile.type === 'utility') {
      const isRail = tile.type === 'railroad';
      const tone = isRail ? ['#3c4a52', '#1f2a30'] : ['#2f8f9e', '#17545e'];
      const count = owner ? RICH_ENGINE.countOwnedType(game, owner.id, tile.type) : 0;
      const rentRows = isRail
        ? [250, 500, 1000, 2000].map((v, i) => `<div class="deed__row"><span>持有 ${i + 1} 条</span><b>${money(v)}</b></div>`).join('')
        : `<div class="deed__row"><span>持有 1 家</span><b>骰点 ×400</b></div>
           <div class="deed__row"><span>持有 2 家</span><b>骰点 ×1000</b></div>`;
      const current = mortgage ? '已抵押 · 0' : (owner
        ? (isRail ? money(RICH_ENGINE.railroadRent(game, tile)) : `骰点 ×${count >= 2 ? 1000 : 400}`)
        : '未售出');
      return `<div class="deed" style="--c:${tone[0]};--c2:${tone[1]}">
        <div class="deed__band"><b>${tile.name}</b><span>¥${tile.price}</span></div>
        <div class="deed__body">
          <div class="deed__row"><span>类型</span><b>${isRail ? '铁路站' : '公用事业'}</b></div>
          ${rentRows}
          <div class="deed__row"><span>当前持有</span><b>${count} ${isRail ? '条' : '家'}</b></div>
          <div class="deed__row"><span>当前租金</span><b>${current}</b></div>
          <div class="deed__row"><span>抵押可得</span><b>${money(RICH_ENGINE.mortgageValue(tile))}</b></div>
          <div class="deed__row"><span>赎回费用</span><b>${money(RICH_ENGINE.redeemCost(tile))}</b></div>
          <div class="deed__row"><span>抵押状态</span><b>${mortgage ? '已抵押' : '未抵押'}</b></div>
          <div class="deed__row"><span>持有者</span><b>${owner ? esc(owner.name) : '银行'}</b></div>
        </div>
        <div class="deed__seal">${tile.seal}</div>
      </div>`;
    }

    const dist = D.DISTRICTS[tile.district];
    const full = game.owners[tile.id] != null && RICH_ENGINE.ownsFullSet(game, game.owners[tile.id], tile.district);
    const level = game.houses[tile.id] || 0;
    const rent = RICH_ENGINE.rentFor(game, tile);
    const cost = RICH_ENGINE.buildCost(tile);
    const labels = ['空地', '小屋', '洋楼', '大厦', '旅馆'];
    return `<div class="deed" style="--c:${dist.color};--c2:${dist.deep}">
      <div class="deed__band"><b>${tile.name}</b><span>¥${tile.price}</span></div>
      <div class="deed__body">
        <div class="deed__row"><span>所属地区</span><b>${dist.name}</b></div>
        <div class="deed__row"><span>基础地租</span><b>${money(RICH_ENGINE.baseRent(tile))}</b></div>
        <div class="deed__row"><span>集齐色组</span><b>租金 ×2</b></div>
        <div class="deed__row"><span>当前建筑</span><b>${labels[level] || '空地'}</b></div>
        <div class="deed__row"><span>当前租金</span><b>${mortgage ? '已抵押 · 0' : (owner ? money(rent) : '未售出')}</b></div>
        <div class="deed__row"><span>建造费用</span><b>${money(cost)} / 级</b></div>
        <div class="deed__row"><span>抵押可得</span><b>${money(RICH_ENGINE.mortgageValue(tile))}</b></div>
        <div class="deed__row"><span>赎回费用</span><b>${money(RICH_ENGINE.redeemCost(tile))}</b></div>
        <div class="deed__row"><span>抵押状态</span><b>${mortgage ? '已抵押' : '未抵押'}</b></div>
        <div class="deed__row"><span>持有者</span><b>${owner ? esc(owner.name) : '银行'}</b></div>
      </div>
      <div class="deed__seal">${full ? '满' : tile.seal}</div>
    </div>`;
  }

  function promptBid(opts) {
    const o = opts || {};
    const min = Math.max(0, Math.round((o.min || 0) / 10) * 10);
    const max = Math.max(min, Math.floor((o.max || min) / 10) * 10);
    const suggest = Math.min(max, Math.max(min, Math.round((o.suggest || min) / 10) * 10));
    return modal({
      kicker: o.kicker || 'AUCTION',
      title: o.title || '拍卖',
      desc: o.desc || '',
      dismissible: false,
      body: `<div class="bid-box">
        <div class="bid-box__row"><span>起拍价</span><b>${money(min)}</b></div>
        <div class="bid-box__row"><span>你的现金</span><b>${money(o.cash || max)}</b></div>
        <label class="bid-box__label" for="bidInput">输入你的最高暗标</label>
        <input class="bid-box__input" id="bidInput" type="number" min="${min}" max="${max}" step="10" value="${suggest}" />
        <p class="bid-box__hint">暗标拍卖：出价最高者得地，同价按座次先后判定。</p>
      </div>`,
      actions: [
        {
          label: '确认出价',
          read: (root) => {
            const input = root.querySelector('#bidInput');
            const value = Math.round(Number(input && input.value) / 10) * 10;
            if (!Number.isFinite(value) || value < min) {
              toast(`出价不能低于 ${money(min)}`, 'bad');
              return false;
            }
            if (value > max) {
              toast(`出价不能超过现金 ${money(max)}`, 'bad');
              return false;
            }
            return value;
          }
        },
        { label: '放弃竞拍', value: null, kind: 'ghost' }
      ]
    });
  }

  /* ---------------- 初始化 ---------------- */
  function init() {
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => placeTokens(), 120);
    });
  }

  return {
    init,
    esc,
    money,
    play,
    setSound,
    renderBoard,
    sync,
    updateTurn,
    setDice,
    animateDice,
    placeTokens,
    animateMove,
    modal,
    closeModal,
    toast,
    floatCash,
    deedHTML,
    promptBid,
    sleep
  };
})();
