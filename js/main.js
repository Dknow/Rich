/* =========================================================
   RICH · 主控制器
   屏幕切换 / 回合流程 / AI / 存档
   ========================================================= */
(function () {
  'use strict';

  const D = window.RICH_DATA;
  const E = window.RICH_ENGINE;
  const UI = window.RICH_UI;
  const CFG = D.CONFIG;

  const AUTO_KEY = 'rich.autosave.v1';
  const SLOT_KEY = 'rich.slot.v1.';
  const SOUND_KEY = 'rich.sound.v1';
  const CONFIG_KEY = 'rich.setup.v1';
  const SLOT_COUNT = 3;

  let game = null;
  let busy = false;
  let finishing = false;
  let session = 0;

  const setupState = {
    mapId: 'rich',
    difficulty: 'normal',
    count: 4,
    rows: [
      { charId: 'jin', name: '金先生', isAI: false },
      { charId: 'mo', name: '墨小姐', isAI: true },
      { charId: 'fu', name: '阿福', isAI: true },
      { charId: 'zero', name: '零号', isAI: true }
    ]
  };

  const sleep = UI.sleep;

  /* ---------------- 屏幕 ---------------- */
  function showScreen(name) {
    document.getElementById('cover').classList.toggle('hidden', name !== 'cover');
    document.getElementById('setup').classList.toggle('hidden', name !== 'setup');
  }

  function goHome() {
    if (game) autosave();
    UI.closeModal();
    session += 1;
    game = null;
    busy = false;
    finishing = false;
    showScreen('cover');
    refreshCover();
  }

  /* ---------------- 存档 ---------------- */
  function buildPayload() {
    return JSON.stringify({ savedAt: Date.now(), game });
  }

  function writeSave(key) {
    if (!game) return false;
    try {
      localStorage.setItem(key, buildPayload());
      return true;
    } catch (e) {
      UI.toast('存档失败：浏览器存储空间不足', 'bad');
      return false;
    }
  }

  function autosave() {
    if (!game) return;
    try { localStorage.setItem(AUTO_KEY, buildPayload()); } catch (e) { /* ignore */ }
  }

  function readSave(key) {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    try {
      const data = JSON.parse(raw);
      const g = E.deserialize(data && data.game ? data.game : data);
      if (!g) return null;
      return { game: g, savedAt: (data && data.savedAt) || g.createdAt || 0 };
    } catch (e) {
      return null;
    }
  }

  function hasSave(key) { return !!localStorage.getItem(key); }

  function fmtTime(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function saveDesc(key) {
    const rec = readSave(key);
    if (!rec) return null;
    const g = rec.game;
    const alive = g.players.filter((p) => !p.bankrupt).length;
    return {
      time: fmtTime(rec.savedAt),
      round: g.round,
      names: g.players.map((p) => p.name).join(' / '),
      over: g.over,
      alive
    };
  }

  function refreshCover() {
    const btn = document.getElementById('btnContinue');
    if (!btn) return;
    const desc = saveDesc(AUTO_KEY);
    btn.disabled = !desc;
    btn.textContent = desc ? `继续上局 · 第 ${desc.round} 回合` : '暂无存档';
  }

  /* 存档管理弹窗 */
  function renderSaveModal(mode) {
    const rows = [];
    const keys = [AUTO_KEY].concat(Array.from({ length: SLOT_COUNT }, (_, i) => SLOT_KEY + i));
    const labels = ['自动存档'].concat(Array.from({ length: SLOT_COUNT }, (_, i) => `存档位 ${i + 1}`));

    keys.forEach((key, idx) => {
      const desc = saveDesc(key);
      rows.push(`<div class="save-row">
        <div>
          <div class="save-row__name">${labels[idx]}${desc && desc.over ? ' · 已结束' : ''}</div>
          <div class="save-row__meta">${desc ? `第 ${desc.round} 回合 · ${desc.time}<br>${UI.esc(desc.names)}` : '空存档位'}</div>
        </div>
        <div class="save-row__actions">
          ${game && idx > 0 ? `<button class="mini-btn" data-save="${key}" type="button">保存</button>` : ''}
          ${desc ? `<button class="mini-btn" data-load="${key}" type="button">读取</button>` : ''}
          ${desc && idx > 0 ? `<button class="mini-btn" data-del="${key}" type="button">删除</button>` : ''}
        </div>
      </div>`);
    });

    UI.closeModal();
    UI.modal({
      kicker: 'ARCHIVE',
      title: '进度存档',
      desc: '每次回合结束都会自动存档；也可以手动写入三个存档位。数据保存在本机浏览器中。',
      body: `<div class="save-list">${rows.join('')}</div>`,
      actions: [{ label: '关闭', value: 'close', kind: 'ghost' }],
      dismissible: true
    }).then(() => refreshCover());

    const root = document.getElementById('modalRoot');

    root.querySelectorAll('[data-save]').forEach((btn) => {
      btn.onclick = () => {
        if (writeSave(btn.dataset.save)) {
          UI.toast('已保存到存档位', 'good');
          renderSaveModal(mode);
        }
      };
    });

    root.querySelectorAll('[data-load]').forEach((btn) => {
      btn.onclick = () => {
        const rec = readSave(btn.dataset.load);
        if (!rec) { UI.toast('存档读取失败', 'bad'); return; }
        loadGame(rec.game);
      };
    });

    root.querySelectorAll('[data-del]').forEach((btn) => {
      btn.onclick = async () => {
        const ok = await confirmDialog('删除存档', '删除后无法恢复，确定吗？', '确认删除');
        if (!ok) { renderSaveModal(mode); return; }
        localStorage.removeItem(btn.dataset.del);
        UI.toast('存档已删除', '');
        renderSaveModal(mode);
      };
    });
  }

  function confirmDialog(title, desc, okLabel) {
    return UI.modal({
      kicker: 'PLEASE CONFIRM',
      title,
      desc,
      actions: [
        { label: okLabel || '确认', value: true, kind: 'danger' },
        { label: '取消', value: false, kind: 'ghost' }
      ],
      dismissible: true
    }).then((v) => v === true);
  }

  function loadGame(g) {
    session += 1;
    D.setActiveMap(g.mapId || 'rich');
    game = g;
    game.players.forEach((p) => {
      if (!D.CHARACTERS[p.charId]) p.charId = 'jin';
      p.name = sanitizeName(p.name) || D.CHARACTERS[p.charId].name;
      p.color = D.CHARACTERS[p.charId].color;
      p.doubles = 0;
    });
    if (!game.players[game.current] || game.players[game.current].bankrupt) {
      const idx = game.players.findIndex((p) => !p.bankrupt);
      game.current = idx >= 0 ? idx : 0;
    }
    finishing = false;
    busy = false;
    UI.closeModal();
    showScreen('game');
    UI.renderBoard(game);
    UI.sync(game);
    UI.updateTurn(game, { disabled: true, label: '载入中…', hint: '' });
    UI.toast('存档已读取，继续你的地产帝国', 'good');

    if (game.over) {
      finishGame();
      return;
    }
    const p = E.currentPlayer(game);
    if (p && p.isAI) {
      busy = true;
      UI.updateTurn(game, { disabled: true, label: '对手思考中…', hint: 'AI 接管中' });
      const s = session;
      setTimeout(() => {
        if (s !== session || !game) return;
        aiTurn(p);
      }, 900);
    } else {
      beginTurn();
    }
  }

  /* ---------------- 开局设置 ---------------- */
  function renderSetup() {
    const box = document.getElementById('playerSetup');
    box.innerHTML = setupState.rows.map((row, i) => {
      const ch = D.CHARACTERS[row.charId];
      const disabled = i >= setupState.count;
      return `<div class="setup-row${disabled ? ' disabled' : ''}" data-row="${i}" style="--pc:${ch.color}">
        <div class="setup-row__avatar">${ch.svg}</div>
        <div class="setup-row__main">
          <input class="setup-row__name" data-name="${i}" value="${UI.esc(row.name)}" maxlength="8" />
          <div class="setup-row__title">${i === 0 ? '你 · 人类玩家' : (row.isAI ? 'AI 对手' : '人类玩家')} · ${ch.title}</div>
        </div>
        <div class="setup-row__right">
          <div class="char-picker">
            ${D.CHARACTER_ORDER.map((id) => `<button class="char-chip${id === row.charId ? ' on' : ''}" data-pick="${i}:${id}" title="${D.CHARACTERS[id].name}" type="button">${D.CHARACTERS[id].svg}</button>`).join('')}
          </div>
          ${i > 0 ? `<label class="ai-toggle"><input type="checkbox" data-ai="${i}" ${row.isAI ? 'checked' : ''} />AI 托管</label>` : ''}
        </div>
      </div>`;
    }).join('');

    const seg = document.getElementById('segmented');
    Array.from(seg.children).forEach((btn) => {
      btn.classList.toggle('on', Number(btn.dataset.count) === setupState.count);
    });

    const mapSeg = document.getElementById('mapSegmented');
    if (mapSeg) {
      Array.from(mapSeg.children).forEach((btn) => {
        btn.classList.toggle('on', btn.dataset.map === setupState.mapId);
      });
    }

    const diffSeg = document.getElementById('difficultySegmented');
    if (diffSeg) {
      Array.from(diffSeg.children).forEach((btn) => {
        btn.classList.toggle('on', btn.dataset.diff === setupState.difficulty);
      });
    }

    const m = D.getMap(setupState.mapId);
    const startBtn = document.getElementById('btnStart');
    if (m && startBtn) startBtn.textContent = `进入${m.name}`;
  }

  function bindSetup() {
    const box = document.getElementById('playerSetup');

    box.addEventListener('input', (e) => {
      const idx = e.target.dataset.name;
      if (idx != null) setupState.rows[Number(idx)].name = e.target.value;
    });

    box.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-pick]');
      if (!chip) return;
      const [rowIdx, charId] = chip.dataset.pick.split(':');
      const idx = Number(rowIdx);
      const row = setupState.rows[idx];
      if (!row || charId === row.charId) return;

      const other = setupState.rows.findIndex((r, i) => i !== idx && i < setupState.count && r.charId === charId);
      const oldChar = D.CHARACTERS[row.charId];
      if (other !== -1) {
        const otherRow = setupState.rows[other];
        const targetChar = charId;
        otherRow.charId = row.charId;
        if (!otherRow.name || otherRow.name === D.CHARACTERS[targetChar].name) {
          otherRow.name = D.CHARACTERS[otherRow.charId].name;
        }
      }
      row.charId = charId;
      if (!row.name || row.name === oldChar.name) row.name = D.CHARACTERS[charId].name;
      renderSetup();
    });

    box.addEventListener('change', (e) => {
      const idx = e.target.dataset.ai;
      if (idx != null) {
        setupState.rows[Number(idx)].isAI = e.target.checked;
        renderSetup();
      }
    });

    document.getElementById('segmented').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-count]');
      if (!btn) return;
      setupState.count = Number(btn.dataset.count);
      renderSetup();
    });

    const mapSeg = document.getElementById('mapSegmented');
    if (mapSeg) {
      mapSeg.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-map]');
        if (!btn) return;
        const id = btn.dataset.map;
        if (D.getMap(id)) {
          setupState.mapId = id;
          renderSetup();
        }
      });
    }

    const diffSeg = document.getElementById('difficultySegmented');
    if (diffSeg) {
      diffSeg.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-diff]');
        if (!btn) return;
        setupState.difficulty = btn.dataset.diff;
        renderSetup();
      });
    }
  }

  function saveSetup() {
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(setupState));
    } catch (e) { /* ignore */ }
  }

  function loadSetup() {
    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && Array.isArray(saved.rows) && saved.rows.length === 4 &&
          saved.count >= 2 && saved.count <= 4) {
        setupState.count = saved.count;
        if (saved.mapId && D.getMap(saved.mapId)) setupState.mapId = saved.mapId;
        if (saved.difficulty && ['easy', 'normal', 'hard'].indexOf(saved.difficulty) !== -1) {
          setupState.difficulty = saved.difficulty;
        }
        setupState.rows = saved.rows.map((r, i) => ({
          charId: D.CHARACTERS[r.charId] ? r.charId : D.CHARACTER_ORDER[i],
          name: String(r.name || ''),
          isAI: i === 0 ? false : !!r.isAI
        }));
      }
    } catch (e) { /* ignore */ }
  }

  function sanitizeName(name) {
    return String(name == null ? '' : name).replace(/[<>&"']/g, '').trim().slice(0, 8);
  }

  function startNewGame() {
    const players = setupState.rows.slice(0, setupState.count).map((r, i) => ({
      name: sanitizeName(r.name) || D.CHARACTERS[r.charId].name,
      charId: r.charId,
      isAI: i === 0 ? false : !!r.isAI
    }));

    session += 1;
    finishing = false;
    busy = false;
    D.setActiveMap(setupState.mapId);
    game = E.createGame({ players, difficulty: setupState.difficulty }, setupState.mapId);
    const diffLabel = { easy: '休闲', normal: '标准', hard: '硬核' }[setupState.difficulty] || '标准';
    E.addLog(game, `对局开始（AI ${diffLabel}）。每人携带 ¥15,000 入场，愿你的骰子永远顺遂。`, 'gold');
    saveSetup();
    showScreen('game');
    UI.renderBoard(game);
    UI.sync(game);
    autosave();
    beginTurn();
  }

  /* ---------------- 回合主流程 ---------------- */
  function beginTurn() {
    if (!game || game.over) return;
    const p = E.currentPlayer(game);
    if (!p || p.bankrupt) { endTurn(); return; }
    game.phase = 'idle';
    UI.sync(game);

    if (p.isAI) {
      busy = true;
      UI.updateTurn(game, { disabled: true, label: '对手思考中…', hint: 'AI 正在计算胜率…' });
      const s = session;
      setTimeout(() => {
        if (s !== session || !game || game.over) return;
        aiTurn(p);
      }, 850);
    } else {
      busy = false;
      UI.updateTurn(game, {
        disabled: false,
        label: '掷 骰 子',
        hint: p.inJail ? '你在监狱中，点击掷骰碰碰运气' : '点击掷骰子，或按空格键'
      });
    }
  }

  async function onRoll() {
    if (busy || !game || game.over) return;
    const p = E.currentPlayer(game);
    if (!p || p.isAI) return;
    busy = true;
    UI.updateTurn(game, { disabled: true, label: '行动中…', hint: '' });
    const s = session;
    await takeTurn(p, s);
  }

  async function aiTurn(p) {
    if (!game || game.over || p.bankrupt) return;
    const s = session;
    busy = true;
    UI.updateTurn(game, { disabled: true, label: '对手思考中…', hint: '' });
    await sleep(420);
    if (s !== session || !game || game.over) return;
    const redeem = E.aiRedeemChoice(game, p);
    if (redeem && E.redeemProperty(game, p.id, redeem.id)) {
      UI.toast(`${p.name} 赎回了 ${redeem.name}`, '');
      UI.sync(game);
      await sleep(260);
    }
    await takeTurn(p, s);
  }

  async function takeTurn(p, s) {
    let extra = true;
    let guard = 0;

    while (extra && guard < 4) {
      guard += 1;
      if (s !== session || !game || game.over || p.bankrupt) return;

      if (p.inJail) {
        const freed = await jailPhase(p, s);
        if (s !== session || !game || game.over) return;
        if (!freed) break;
      }

      const r = await rollAndMove(p, s);
      if (s !== session || !game || game.over) return;
      if (r.jailed) break;

      if (r.doubles && !p.bankrupt) {
        E.addLog(game, `<b>${p.name}</b> 掷出双数，获得额外一次投掷`, 'gold');
        UI.sync(game);
        if (p.isAI) {
          UI.toast('双数！AI 再掷一次', 'gold');
          await sleep(650);
          continue;
        }
        UI.toast('双数！再掷一次', 'gold');
        busy = false;
        game.phase = 'idle';
        UI.updateTurn(game, { disabled: false, label: '再掷一次', hint: '双数奖励：再掷一次' });
        return;
      }
      extra = false;
    }

    if (!game || game.over) return;
    await endTurn();
  }

  async function rollAndMove(p, s) {
    const a = 1 + Math.floor(Math.random() * 6);
    const b = 1 + Math.floor(Math.random() * 6);
    game.lastDice = [a, b];
    await UI.animateDice(a, b);
    if (s !== session || !game) return { jailed: false, doubles: false };

    if (a === b) p.doubles = (p.doubles || 0) + 1;
    else p.doubles = 0;

    if (p.doubles >= 3) {
      E.addLog(game, `<b>${p.name}</b> 连续三次掷出双数，被直接押入监狱`, 'bad');
      E.sendToJail(game, p);
      UI.toast('连续三次双数，入狱！', 'bad');
      UI.play('jail');
      UI.sync(game);
      return { jailed: true, doubles: false };
    }

    const res = E.movePlayer(game, p, a + b, { salary: true });
    await UI.animateMove(p, res.path);
    if (s !== session || !game) return { jailed: false, doubles: false };

    if (res.passedStart) {
      UI.floatCash(p.id, CFG.passStart);
      UI.toast(`${p.name} 经过起点，领取 ¥${CFG.passStart}`, 'good');
      UI.play('cash');
      E.addLog(game, `<b>${p.name}</b> 经过起点，领取薪水 ¥${CFG.passStart}`, 'good');
    }

    UI.sync(game);
    await resolveTile(p, 0, s);
    UI.sync(game);
    autosave();
    return { jailed: false, doubles: a === b };
  }

  function maybeEnd() {
    if (!game || game.over) return true;
    const humans = game.players.filter((p) => !p.isAI);
    if (humans.length && humans.every((h) => h.bankrupt)) {
      game.over = true;
      if (game.winner == null) {
        const top = E.ranking(game)[0];
        game.winner = top ? top.id : null;
      }
      return true;
    }
    return E.checkGameOver(game);
  }

  async function endTurn() {
    if (!game || game.over) return;
    const next = E.advanceTurn(game);
    game.phase = 'idle';
    UI.sync(game);
    autosave();
    await sleep(280);
    if (!game || game.over) return;
    if (next) beginTurn();
  }

  /* ---------------- 落地结算 ---------------- */
  async function resolveTile(p, depth, s) {
    if (s !== session || !game || game.over || p.bankrupt) return;
    const tile = D.BOARD[p.pos];
    if (!tile) return;

    if (tile.type === 'start') {
      p.cash += CFG.startBonus;
      E.addLog(game, `<b>${p.name}</b> 恰好停在起点，额外奖励 ¥${CFG.startBonus}`, 'good');
      UI.toast(`恰好停在起点，额外 ¥${CFG.startBonus}`, 'good');
      UI.floatCash(p.id, CFG.startBonus);
      UI.play('cash');
      UI.sync(game);
      return;
    }

    if (tile.type === 'jail') {
      E.addLog(game, `<b>${p.name}</b> 路过探监处`, '');
      UI.sync(game);
      return;
    }

    if (tile.type === 'free') {
      const pool = game.pool;
      if (pool > 0) {
        game.pool = 0;
        p.cash += pool;
        E.addLog(game, `<b>${p.name}</b> 拿走免费停车奖池 ¥${pool}`, 'gold');
        UI.toast(`领走奖池 ¥${pool}`, 'gold');
        UI.floatCash(p.id, pool);
        UI.play('cash');
      } else {
        E.addLog(game, `<b>${p.name}</b> 在免费停车场休息片刻`, '');
      }
      UI.sync(game);
      return;
    }

    if (tile.type === 'gotojail') {
      E.sendToJail(game, p);
      UI.toast(`${p.name} 被送进监狱`, 'bad');
      UI.play('jail');
      UI.sync(game);
      return;
    }

    if (tile.type === 'tax') {
      let amount = tile.amount;
      if (tile.mode === 'income') {
        const percent = Math.max(10, Math.round(E.totalValue(game, p) * 0.1 / 10) * 10);
        if (p.isAI) {
          amount = Math.min(tile.amount, percent);
          E.addLog(game, `<b>${p.name}</b> 选择${percent < tile.amount ? '按资产 10%' : '固定税额'}，缴纳 ¥${amount}`, 'bad');
        } else {
          const choice = await UI.modal({
            kicker: 'INCOME TAX',
            title: '所得税',
            desc: `税务局给你两个选择：固定税额，或按总资产的 10% 缴纳。当前资产估值 ${UI.money(E.totalValue(game, p))}。`,
            dismissible: false,
            actions: [
              { label: `固定 ${UI.money(tile.amount)}`, value: 'flat' },
              { label: `按资产 10% · ${UI.money(percent)}`, value: 'percent', kind: percent < tile.amount ? 'primary' : 'ghost' }
            ]
          });
          amount = choice === 'percent' ? percent : tile.amount;
          E.addLog(game, `<b>${p.name}</b> 选择缴纳所得税 ¥${amount}`, 'bad');
        }
      } else {
        E.addLog(game, `<b>${p.name}</b> 缴纳 ${tile.name} ¥${amount}`, 'bad');
      }
      await settlePayment(p, amount, null, '税款');
      UI.sync(game);
      if (maybeEnd()) await finishGame();
      return;
    }

    if (tile.type === 'chance') {
      await resolveChance(p, depth, s);
      return;
    }

    if (tile.type === 'news') {
      await resolveNews(p, s);
      return;
    }

    if (tile.type === 'property' || tile.type === 'railroad' || tile.type === 'utility') {
      await resolveProperty(p, tile, s);
    }
  }

  function fundsHTML(p, shortfall) {
    const owned = E.ownedProperties(game, p.id);
    if (!owned.length) {
      return `<div class="funds-empty">你已没有可变卖的资产。现金 ${UI.money(p.cash)}，还差 ${UI.money(shortfall)}。</div>`;
    }
    const labels = ['空地', '小屋', '洋楼', '大厦', '旅馆'];
    const groups = {};
    owned.forEach((t) => {
      groupedPush(groups, t.type === 'property' ? t.district : '__transit', t);
    });
    return Object.keys(groups).map((district) => {
      const dist = D.DISTRICTS[district] || { name: '交通与公用', color: '#4a5568' };
      const items = groups[district].map((t) => {
        const level = game.houses[t.id] || 0;
        const mortgaged = E.isMortgaged(game, t.id);
        const actions = [];
        if (level > 0 && E.canSellHouse(game, p.id, t.id)) {
          actions.push(`<button class="mini-btn" data-sellhouse="${t.id}" type="button">拆房 +${UI.money(E.houseSellValue(t))}</button>`);
        }
        if (E.canMortgage(game, p.id, t.id)) {
          actions.push(`<button class="mini-btn" data-mortgage="${t.id}" type="button">抵押 +${UI.money(E.mortgageValue(t))}</button>`);
        }
        if (level === 0 && !mortgaged) {
          actions.push(`<button class="mini-btn" data-sellprop="${t.id}" type="button">变卖 +${UI.money(E.propertySellValue(t))}</button>`);
        }
        const status = mortgaged ? '已抵押' : (t.type === 'property' ? (labels[level] || '空地') : (t.type === 'railroad' ? '铁路站' : '公用事业'));
        return `<div class="asset-item">
          <div>
            <div class="asset-item__name"><span class="asset-dot" style="--c:${dist.color};background:${dist.color}"></span>${t.name}</div>
            <div class="asset-item__sub">${status} · 租金 ${t.type === 'utility' ? `骰点 ×${E.countOwnedType(game, p.id, 'utility') >= 2 ? 1000 : 400}` : UI.money(E.rentFor(game, t))}</div>
          </div>
          <div class="asset-item__actions">${actions.join('') || '<span class="asset-chip">不可周转</span>'}</div>
        </div>`;
      }).join('');
      return `<div class="asset-group">
        <div class="asset-group__title"><span>${dist.name}</span><span>${groups[district].length} 处</span></div>
        ${items}
      </div>`;
    }).join('');
  }

  function groupedPush(groups, key, value) {
    if (!groups[key]) groups[key] = [];
    groups[key].push(value);
  }

  async function raiseFundsDialog(p, amount, creditorId, label) {
    while (game && p.cash < amount) {
      const shortfall = amount - p.cash;
      const pr = UI.modal({
        kicker: 'SHORT OF FUNDS',
        title: '资金不足',
        desc: `${label || '欠款'}共 ${UI.money(amount)}，现金还差 ${UI.money(shortfall)}。抵押地产、拆房或变卖来周转；无力偿还只能宣告破产。`,
        body: fundsHTML(p, shortfall),
        dismissible: false,
        actions: [{ label: '宣告破产', value: 'bankrupt', kind: 'danger' }]
      });

      const root = document.getElementById('modalRoot');
      let acted = false;
      const bind = (attr, fn) => {
        root.querySelectorAll(`[data-${attr}]`).forEach((btn) => {
          btn.onclick = () => {
            if (fn(Number(btn.dataset[attr]))) {
              acted = true;
              autosave();
              UI.sync(game);
              UI.closeModal();
            } else {
              UI.toast('当前无法执行该操作', 'bad');
            }
          };
        });
      };
      bind('sellhouse', (id) => E.sellHouse(game, p.id, id));
      bind('mortgage', (id) => E.mortgageProperty(game, p.id, id));
      bind('sellprop', (id) => E.sellProperty(game, p.id, id));

      const choice = await pr;
      if (!game) return false;
      if (choice === 'bankrupt') return false;
      if (!acted) return false;
    }
    return !!game && p.cash >= amount;
  }

  async function settlePayment(payer, amount, creditorId, label) {
    if (!game || amount <= 0) return { paid: 0, sold: [], bankrupt: false, shortfall: 0 };

    if (payer.cash < amount) {
      if (payer.isAI) {
        E.autoRaise(game, payer, amount);
        UI.sync(game);
      } else {
        const ok = await raiseFundsDialog(payer, amount, creditorId, label);
        if (!game) return { paid: 0, sold: [], bankrupt: false, shortfall: 0 };
        if (!ok) {
          const res = E.settleDebt(game, payer, amount, creditorId);
          UI.sync(game);
          UI.toast(`${payer.name} 宣告破产，退出对局`, 'bad');
          UI.play('lose');
          return res;
        }
      }
    }

    const creditor = creditorId != null ? game.players[creditorId] : null;
    const res = E.settleDebt(game, payer, amount, creditorId);
    UI.sync(game);
    if (res.paid > 0) {
      UI.floatCash(payer.id, -res.paid);
      if (creditor && creditor.id !== payer.id && !creditor.bankrupt) UI.floatCash(creditor.id, res.paid);
    }
    if (res.bankrupt) {
      UI.toast(`${payer.name} 破产，退出对局`, 'bad');
      UI.play('lose');
    } else {
      UI.play('rent');
    }
    return res;
  }

  async function runAuction(tile, s) {
    if (!game || game.over) return;
    const minBid = Math.max(10, Math.round((CFG.auctionMin || 50) / 10) * 10);
    const alive = game.players.filter((p) => !p.bankrupt);
    const bids = [];

    for (const p of alive) {
      if (s !== session || !game) return;
      if (p.cash < minBid) continue;
      if (p.isAI) {
        const value = E.aiAuctionValue(game, p, tile);
        if (value >= minBid) bids.push({ p, value });
      } else {
        const value = await UI.promptBid({
          kicker: 'AUCTION',
          title: `拍卖 · ${tile.name}`,
          desc: '无人竞买的地产进入拍卖。出价最高者按自己的暗标价从银行买下它。',
          min: minBid,
          max: p.cash,
          cash: p.cash,
          suggest: Math.min(p.cash, Math.max(minBid, Math.round(tile.price * 0.6 / 10) * 10))
        });
        if (value != null && value >= minBid) bids.push({ p, value });
      }
    }

    if (!game) return;
    if (!bids.length) {
      E.addLog(game, `${tile.name} 无人出价，流拍`, '');
      UI.toast(`${tile.name} 流拍`, '');
      UI.sync(game);
      return;
    }

    bids.sort((a, b) => b.value - a.value || a.p.id - b.p.id);
    const top = bids[0];
    if (E.awardProperty(game, top.p.id, tile.id, top.value)) {
      UI.toast(`${top.p.name} 以 ${UI.money(top.value)} 拍下 ${tile.name}`, 'gold');
      UI.play('buy');
    } else {
      E.addLog(game, `${tile.name} 拍卖未能成交`, 'bad');
    }
    UI.sync(game);
    autosave();
  }

  async function resolveProperty(p, tile, s) {
    const ownerId = game.owners[tile.id];

    /* --- 无主 --- */
    if (ownerId == null) {
      if (p.isAI) {
        await sleep(480);
        const wants = E.aiWantsBuy(game, p, tile);
        if (wants && E.buyProperty(game, p.id, tile.id)) {
          UI.toast(`${p.name} 买下了 ${tile.name}`, 'gold');
          UI.play('buy');
        } else {
          E.addLog(game, `<b>${p.name}</b> 放弃了 ${tile.name}，进入拍卖`, '');
          await runAuction(tile, s);
        }
        UI.sync(game);
        return;
      }

      const afford = p.cash >= tile.price;
      const choice = await UI.modal({
        kicker: 'AVAILABLE PROPERTY',
        title: tile.name,
        desc: '这块地的地契正等待新的主人。买下它，向路过的每一位客人收租。',
        body: UI.deedHTML(game, tile),
        dismissible: false,
        actions: [
          { label: afford ? `买下 ${UI.money(tile.price)}` : `现金不足（差 ${UI.money(tile.price - p.cash)}）`, value: 'buy', disabled: !afford },
          { label: '放弃', value: 'skip', kind: 'ghost' }
        ]
      });
      if (choice === 'buy') {
        if (E.buyProperty(game, p.id, tile.id)) {
          UI.floatCash(p.id, -tile.price);
          UI.toast(`买下 ${tile.name}，开始收租吧`, 'good');
          UI.play('buy');
        }
      } else if (choice === 'skip') {
        E.addLog(game, `<b>${p.name}</b> 放弃了 ${tile.name}，进入拍卖`, '');
        await runAuction(tile, s);
      }
      UI.sync(game);
      autosave();
      return;
    }

    /* --- 自有 --- */
    if (ownerId === p.id) {
      if (tile.type !== 'property') {
        E.addLog(game, `<b>${p.name}</b> 巡视自己的 ${tile.name}`, '');
        UI.toast(`${tile.name} 是你名下的产业`, 'gold');
        UI.sync(game);
        return;
      }
      if (!E.ownsFullSet(game, p.id, tile.district)) {
        E.addLog(game, `<b>${p.name}</b> 回到自己的 ${tile.name}`, '');
        UI.toast('集齐同色地区全部地产后，才能在这里建造', '');
        UI.sync(game);
        return;
      }
      const level = game.houses[tile.id] || 0;
      if (level >= CFG.maxHouses) {
        UI.toast(`${tile.name} 已是顶级旅馆`, 'gold');
        E.addLog(game, `<b>${p.name}</b> 巡视自己的顶级旅馆 ${tile.name}`, '');
        UI.sync(game);
        return;
      }

      const cost = E.buildCost(tile);
      if (p.isAI) {
        await sleep(420);
        const target = E.aiBuildChoice(game, p);
        if (target && E.buildHouse(game, p.id, target.id)) {
          UI.toast(`${p.name} 在 ${target.name} 新建了建筑`, 'gold');
          UI.play('build');
        }
        UI.sync(game);
        return;
      }

      const labels = ['', '小屋', '洋楼', '大厦', '旅馆'];
      const canBuild = E.canBuild(game, p.id, tile.id);
      const group = E.districtTiles(tile.district);
      const groupMortgaged = group.some((t) => E.isMortgaged(game, t.id));
      const lowest = Math.min.apply(null, group.map((t) => game.houses[t.id] || 0));
      const reason = canBuild
        ? `建造${labels[level + 1]} ${UI.money(cost)}`
        : groupMortgaged ? '同色组抵押中，无法建造'
          : level !== lowest ? '需先补齐同级建筑'
            : `现金不足（差 ${UI.money(cost - p.cash)}）`;
      const choice = await UI.modal({
        kicker: 'BUILDING PERMIT',
        title: `${tile.name} · 建造`,
        desc: `你已集齐${D.DISTRICTS[tile.district].name}，可以把这里建成${labels[level + 1]}，租金将大幅提升。`,
        body: UI.deedHTML(game, tile),
        dismissible: false,
        actions: [
          { label: reason, value: 'build', disabled: !canBuild },
          { label: '暂不建造', value: 'skip', kind: 'ghost' }
        ]
      });
      if (choice === 'build' && E.buildHouse(game, p.id, tile.id)) {
        UI.floatCash(p.id, -cost);
        UI.toast(`${tile.name} 升级为${labels[level + 1]}`, 'gold');
        UI.play('build');
      }
      UI.sync(game);
      autosave();
      return;
    }

    /* --- 他人地产，付租 --- */
    const owner = game.players[ownerId];
    const diceSum = (game.lastDice && game.lastDice[0] + game.lastDice[1]) || 7;
    const boost = game.rentBoost || 1;
    game.rentBoost = 1;
    const rent = Math.round(E.rentFor(game, tile, diceSum) * boost / 10) * 10;
    if (rent <= 0 && E.isMortgaged(game, tile.id)) {
      E.addLog(game, `<b>${p.name}</b> 踩中 ${owner.name} 已抵押的 ${tile.name}，无需付租`, '');
      UI.toast(`${tile.name} 处于抵押状态，免租`, '');
      UI.sync(game);
      return;
    }
    if (p.isAI) {
      await sleep(520);
      E.addLog(game, `<b>${p.name}</b> 踩中 ${owner.name} 的 ${tile.name}，支付租金 ¥${rent}`, 'bad');
      await settlePayment(p, rent, ownerId, '租金');
      UI.sync(game);
      if (maybeEnd()) await finishGame();
      return;
    }

    const choice = await UI.modal({
      kicker: 'RENT DUE',
      title: `踩中 ${tile.name}`,
      desc: `这里是 <b>${UI.esc(owner.name)}</b> 的地盘，需要支付租金。现金不足时可以抵押或变卖资产。`,
      body: UI.deedHTML(game, tile),
      dismissible: false,
      actions: [{ label: `支付租金 ${UI.money(rent)}`, value: 'pay' }]
    });
    if (choice === 'pay') {
      E.addLog(game, `<b>${p.name}</b> 向 ${owner.name} 支付租金 ¥${rent}`, 'bad');
      await settlePayment(p, rent, ownerId, '租金');
      UI.sync(game);
      if (maybeEnd()) await finishGame();
    }
    autosave();
  }

  /* ---------------- 命运 / 新闻 ---------------- */
  async function resolveChance(p, depth, s) {
    const { card } = E.drawCard(game, 'chance');
    E.addLog(game, `<b>${p.name}</b> 抽到命运卡「${card.title}」`, 'card');

    if (p.isAI) {
      UI.toast(`${p.name} 的命运：${card.title}`, 'gold');
      await sleep(900);
    } else {
      await UI.modal({
        kicker: 'FATE CARD',
        title: '命运',
        body: `<div class="fate-card">
          <div class="fate-card__kind">FATE · ${String(card.tone).toUpperCase()}</div>
          <div class="fate-card__title">${UI.esc(card.title)}</div>
          <div class="fate-card__text">${UI.esc(card.text)}</div>
          <div class="fate-card__mark">命</div>
        </div>`,
        actions: [{ label: '接受命运', value: 'ok' }],
        dismissible: false
      });
    }
    await applyEffect(p, card.effect, depth, s);
  }

  async function resolveNews(p, s) {
    const { card } = E.drawCard(game, 'news');
    E.addLog(game, `全城新闻「${card.title}」：${card.text}`, 'card');

    if (p.isAI) {
      UI.toast(`全城新闻：${card.title}`, 'gold');
      await sleep(900);
    } else {
      await UI.modal({
        kicker: 'CITY NEWS',
        title: '新闻',
        body: `<div class="fate-card fate-card--news">
          <div class="fate-card__kind">DAILY NEWS</div>
          <div class="fate-card__title">${UI.esc(card.title)}</div>
          <div class="fate-card__text">${UI.esc(card.text)}</div>
          <div class="fate-card__mark">闻</div>
        </div>`,
        actions: [{ label: '看看结果', value: 'ok' }],
        dismissible: false
      });
    }
    await applyEffect(p, card.effect, 0, s);
  }

  async function applyEffect(p, effect, depth, s) {
    await sleep(200);
    if (s !== session || !game) return;

    if (effect.money) {
      if (effect.money > 0) {
        p.cash += effect.money;
        UI.floatCash(p.id, effect.money);
        UI.play('cash');
      } else {
        await settlePayment(p, -effect.money, null, '罚金');
      }
      UI.sync(game);
      if (maybeEnd()) { await finishGame(); return; }
      return;
    }

    if (effect.move) {
      const res = E.movePlayer(game, p, effect.move, { salary: effect.move > 0 });
      await UI.animateMove(p, res.path);
      if (res.passedStart) {
        UI.floatCash(p.id, CFG.passStart);
        UI.toast('经过起点，领取薪水', 'good');
      }
      UI.sync(game);
      if (depth < 2) await resolveTile(p, depth + 1, s);
      else UI.sync(game);
      return;
    }

    if (effect.jail) {
      E.sendToJail(game, p);
      UI.toast(`${p.name} 被送进监狱`, 'bad');
      UI.play('jail');
      UI.sync(game);
      return;
    }

    if (effect.toStart) {
      const gained = E.teleportToStart(game, p);
      UI.placeTokens(game);
      UI.floatCash(p.id, gained);
      UI.toast('回到起点，并领取薪水', 'good');
      UI.play('cash');
      UI.sync(game);
      return;
    }

    if (effect.jailCard) {
      p.jailCards += 1;
      UI.toast('获得一张免罪符', 'good');
      UI.play('card');
      UI.sync(game);
      return;
    }

    if (effect.collectEach) {
      const others = game.players.filter((o) => o.id !== p.id && !o.bankrupt);
      for (const o of others) {
        await settlePayment(o, effect.collectEach, p.id, '份子钱');
        await sleep(180);
      }
      E.addLog(game, `<b>${p.name}</b> 从每位对手处收取 ¥${effect.collectEach}`, 'gold');
      UI.sync(game);
      if (maybeEnd()) { await finishGame(); return; }
      return;
    }

    if (effect.allMoney) {
      const amount = effect.allMoney;
      for (const o of game.players.filter((x) => !x.bankrupt)) {
        if (amount > 0) {
          o.cash += amount;
          UI.floatCash(o.id, amount);
        } else {
          await settlePayment(o, -amount, null, '市场波动');
          await sleep(160);
        }
      }
      UI.play(amount > 0 ? 'cash' : 'rent');
      UI.sync(game);
      if (maybeEnd()) { await finishGame(); return; }
      return;
    }

    if (effect.perProperty) {
      for (const o of game.players.filter((x) => !x.bankrupt)) {
        const count = E.ownedProperties(game, o.id).length;
        if (count > 0) {
          await settlePayment(o, count * -effect.perProperty, null, '房产税');
          await sleep(160);
        }
      }
      E.addLog(game, '房产税结算完毕', 'bad');
      UI.sync(game);
      if (maybeEnd()) { await finishGame(); return; }
      return;
    }

    if (effect.pool) {
      game.pool += effect.pool;
      UI.toast(`奖池增加 ¥${effect.pool}`, 'gold');
      UI.sync(game);
      return;
    }

    if (effect.random) {
      const alive = game.players.filter((x) => !x.bankrupt);
      const lucky = alive[Math.floor(Math.random() * alive.length)];
      if (lucky) {
        lucky.cash += effect.random;
        UI.floatCash(lucky.id, effect.random);
        E.addLog(game, `<b>${lucky.name}</b> 获得神秘富豪资助 ¥${effect.random}`, 'gold');
        UI.toast(`${lucky.name} 获得 ¥${effect.random} 资助`, 'gold');
        UI.play('cash');
      }
      UI.sync(game);
      return;
    }

    if (effect.poorest) {
      const alive = game.players.filter((x) => !x.bankrupt);
      if (alive.length) {
        const poorest = alive.slice().sort((a, b) => E.netWorth(game, a) - E.netWorth(game, b))[0];
        poorest.cash += effect.poorest;
        UI.floatCash(poorest.id, effect.poorest);
        E.addLog(game, `<b>${poorest.name}</b> 作为资产最少的玩家获得 ¥${effect.poorest} 补贴`, 'good');
        UI.toast(`${poorest.name} 获得 ¥${effect.poorest} 补贴`, 'good');
        UI.play('cash');
      }
      UI.sync(game);
      return;
    }

    if (effect.moveToTile != null) {
      const target = Number(effect.moveToTile);
      const n = D.BOARD.length;
      const steps = (target - p.pos + n) % n;
      if (steps > 0) {
        const res = E.movePlayer(game, p, steps, { salary: true });
        await UI.animateMove(p, res.path);
        if (res.passedStart) {
          UI.floatCash(p.id, CFG.passStart);
          UI.toast('经过起点，领取薪水', 'good');
        }
      }
      UI.sync(game);
      if (depth < 2) await resolveTile(p, depth + 1, s);
      else UI.sync(game);
      return;
    }

    if (effect.nearestRailroad || effect.nearestUtility) {
      const type = effect.nearestRailroad ? 'railroad' : 'utility';
      const n = D.BOARD.length;
      let steps = 0;
      for (let i = 1; i <= n; i++) {
        const idx = (p.pos + i) % n;
        if (D.BOARD[idx].type === type) { steps = i; break; }
      }
      if (steps > 0) {
        const res = E.movePlayer(game, p, steps, { salary: true });
        await UI.animateMove(p, res.path);
        if (res.passedStart) {
          UI.floatCash(p.id, CFG.passStart);
          UI.toast('经过起点，领取薪水', 'good');
        }
      }
      game.rentBoost = effect.doubleRent ? 2 : 1;
      UI.sync(game);
      if (depth < 2) await resolveTile(p, depth + 1, s);
      game.rentBoost = 1;
      return;
    }

    if (effect.payPerHouse) {
      const rate = effect.payPerHouse;
      for (const o of game.players.filter((x) => !x.bankrupt)) {
        const levels = E.ownedProperties(game, o.id).reduce((sum, t) => sum + (game.houses[t.id] || 0), 0);
        if (levels > 0) {
          await settlePayment(o, levels * rate, null, '建筑维修费');
          await sleep(160);
        }
      }
      E.addLog(game, `全城建筑维修，每级缴纳 ¥${rate}`, 'bad');
      UI.sync(game);
      if (maybeEnd()) { await finishGame(); return; }
      return;
    }

    UI.sync(game);
  }

  /* ---------------- 监狱 ---------------- */
  async function jailPhase(p, s) {
    if (p.isAI) {
      await sleep(450);
      if (s !== session || !game) return false;
      const choice = E.aiJailChoice(game, p);
      if (choice === 'card') {
        p.jailCards -= 1;
        E.returnJailCard(game);
        p.inJail = false;
        p.jailTurns = 0;
        E.addLog(game, `<b>${p.name}</b> 使用免罪符离开监狱`, 'good');
        UI.toast(`${p.name} 使用了免罪符`, 'gold');
        UI.play('card');
        UI.sync(game);
        return true;
      }
      if (choice === 'pay') {
        const res = await settlePayment(p, CFG.jailFine, null, '保释金');
        if (res.bankrupt) { UI.sync(game); await finishGame(); return false; }
        p.inJail = false;
        p.jailTurns = 0;
        E.addLog(game, `<b>${p.name}</b> 缴纳 ¥${CFG.jailFine} 保释金，重获自由`, 'bad');
        UI.toast(`${p.name} 缴纳保释金出狱`, '');
        UI.sync(game);
        return true;
      }
      return await jailRoll(p, s);
    }

    const choice = await UI.modal({
      kicker: 'IN JAIL',
      title: '监狱',
      desc: `你还需要在这里待 ${Math.max(0, 3 - (p.jailTurns || 0))} 个回合才会被释放。支付保释金或使用免罪符可以立刻出去。`,
      body: `<div class="deed">
        <div class="deed__band" style="--c:#4a5a52;--c2:#2c3a34"><b>监狱</b><span>JAIL</span></div>
        <div class="deed__body">
          <div class="deed__row"><span>保释金</span><b>${UI.money(CFG.jailFine)}</b></div>
          <div class="deed__row"><span>免罪符</span><b>${p.jailCards} 张</b></div>
          <div class="deed__row"><span>已服刑</span><b>${p.jailTurns || 0} / 3</b></div>
        </div>
      </div>`,
      dismissible: false,
      stack: true,
      actions: [
        { label: `支付保释金 ${UI.money(CFG.jailFine)}`, value: 'pay' },
        { label: p.jailCards > 0 ? `使用免罪符（${p.jailCards}）` : '没有免罪符', value: 'card', disabled: p.jailCards <= 0 },
        { label: '掷骰求双', value: 'roll', kind: 'ghost' }
      ]
    });

    if (choice === 'pay') {
      const res = await settlePayment(p, CFG.jailFine, null, '保释金');
      if (res.bankrupt) { UI.sync(game); await finishGame(); return false; }
      p.inJail = false;
      p.jailTurns = 0;
      E.addLog(game, `<b>${p.name}</b> 缴纳 ¥${CFG.jailFine} 保释金，重获自由`, 'bad');
      UI.toast('保释成功，掷骰继续', 'good');
      UI.sync(game);
      return true;
    }

    if (choice === 'card') {
      p.jailCards -= 1;
      p.inJail = false;
      p.jailTurns = 0;
      E.addLog(game, `<b>${p.name}</b> 使用免罪符离开监狱`, 'good');
      UI.toast('免罪符生效，重获自由', 'gold');
      UI.play('card');
      UI.sync(game);
      return true;
    }

    if (choice === 'roll') {
      return await jailRoll(p, s);
    }

    /* 弹窗被关闭的兜底 */
    return await jailRoll(p, s);
  }

  async function jailRoll(p, s) {
    const a = 1 + Math.floor(Math.random() * 6);
    const b = 1 + Math.floor(Math.random() * 6);
    game.lastDice = [a, b];
    await UI.animateDice(a, b);
    if (s !== session || !game) return false;

    if (a === b) {
      p.inJail = false;
      p.jailTurns = 0;
      E.addLog(game, `<b>${p.name}</b> 掷出双数，越狱成功`, 'good');
      UI.toast('双数！越狱成功', 'good');
      UI.play('cash');
      UI.sync(game);
      const res = E.movePlayer(game, p, a + b, { salary: true });
      await UI.animateMove(p, res.path);
      if (res.passedStart) {
        UI.floatCash(p.id, CFG.passStart);
        UI.toast('经过起点，领取薪水', 'good');
      }
      UI.sync(game);
      await resolveTile(p, 0, s);
      UI.sync(game);
      if (maybeEnd()) await finishGame();
      return false;
    }

    p.jailTurns = (p.jailTurns || 0) + 1;
    if (p.jailTurns >= 3) {
      E.addLog(game, `<b>${p.name}</b> 三次未掷出双数，强制缴纳保释金`, 'bad');
      UI.toast('三次未掷出双数，强制缴纳保释金', 'bad');
      const res = await settlePayment(p, CFG.jailFine, null, '保释金');
      if (res.bankrupt) { UI.sync(game); await finishGame(); return false; }
      p.inJail = false;
      p.jailTurns = 0;
      UI.sync(game);
      const move = E.movePlayer(game, p, a + b, { salary: true });
      await UI.animateMove(p, move.path);
      UI.sync(game);
      await resolveTile(p, 0, s);
      UI.sync(game);
      if (maybeEnd()) await finishGame();
      return false;
    }

    E.addLog(game, `<b>${p.name}</b> 未掷出双数，继续服刑（${p.jailTurns}/3）`, '');
    UI.toast('没掷出双数，继续服刑', 'bad');
    UI.sync(game);
    return false;
  }

  /* ---------------- 结束 ---------------- */
  function finishGame() {
    if (!game || finishing) return;
    finishing = true;
    game.over = true;
    game.phase = 'over';
    if (game.winner == null) {
      const top = E.ranking(game)[0];
      game.winner = top ? top.id : null;
    }
    autosave();
    UI.sync(game);
    UI.updateTurn(game, { disabled: true, label: '对局结束', hidden: true, hint: '' });

    const winner = game.winner != null ? game.players[game.winner] : null;
    if (winner) UI.play(winner.isAI ? 'lose' : 'win');

    const ranks = E.ranking(game);
    const rows = ranks.map((p, i) => {
      const props = E.ownedProperties(game, p.id).map((t) => `<span class="asset-chip">${t.name}</span>`).join('');
      return `<div class="rank-row${i === 0 ? ' first' : ''}">
        <div class="rank-row__no">${i + 1}</div>
        <div class="rank-row__avatar">${D.CHARACTERS[p.charId].svg}</div>
        <div>
          <div class="rank-row__name">${UI.esc(p.name)} ${p.isAI ? '<span class="player__tag player__tag--ai">AI</span>' : '<span class="player__tag">YOU</span>'}</div>
          <div class="asset-chips">${props || '<span class="asset-chip">无地产</span>'}</div>
        </div>
        <div class="rank-row__cash">${UI.money(E.netWorth(game, p))}</div>
      </div>`;
    }).join('');

    UI.modal({
      kicker: 'FINAL TABLE',
      title: winner ? `${UI.esc(winner.name)} 赢下了这座城` : '对局结束',
      desc: '资产按现金与地产清算价合计。今晚的鎏金之城，记住了每一个敢下注的人。',
      body: `<div class="rank-list">${rows}</div>`,
      dismissible: false,
      actions: [
        { label: '再来一局', value: 'again' },
        { label: '返回封面', value: 'home', kind: 'ghost' }
      ]
    }).then((choice) => {
      finishing = false;
      if (choice === 'again') {
        session += 1;
        game = null;
        busy = false;
        localStorage.removeItem(AUTO_KEY);
        refreshCover();
        showScreen('setup');
        renderSetup();
      } else {
        goHome();
        localStorage.removeItem(AUTO_KEY);
        refreshCover();
      }
    });
  }

  /* ---------------- 地产管理 ---------------- */
  function openAssets() {
    if (!game) { UI.toast('请先开始一局游戏', ''); return; }
    if (busy) { UI.toast('请等当前行动结束', ''); return; }
    const p = E.currentPlayer(game);
    if (!p) return;
    if (p.isAI) { UI.toast('现在不是你的回合', ''); return; }
    if (game.over) { UI.toast('对局已经结束', ''); return; }

    const owned = E.ownedProperties(game, p.id);
    if (!owned.length) {
      UI.toast('你还没有地产，先去买一块吧', '');
      return;
    }

    const labels = ['空地', '小屋', '洋楼', '大厦', '旅馆'];
    const grouped = {};
    owned.forEach((t) => {
      const key = t.type === 'property' ? t.district : '__transit';
      grouped[key] = grouped[key] || [];
      grouped[key].push(t);
    });

    const rentText = (t) => {
      if (t.type === 'utility') return `骰点 ×${E.countOwnedType(game, p.id, 'utility') >= 2 ? 1000 : 400}`;
      return UI.money(E.rentFor(game, t));
    };

    const body = Object.keys(grouped).map((district) => {
      const dist = D.DISTRICTS[district] || { name: '交通与公用', color: '#4a5568' };
      const full = E.ownsFullSet(game, p.id, district);
      const levels = grouped[district].map((t) => game.houses[t.id] || 0);
      const lowest = Math.min.apply(null, levels);
      const groupMortgaged = grouped[district].some((t) => E.isMortgaged(game, t.id));
      const tiles = grouped[district].map((t) => {
        const isProp = t.type === 'property';
        const level = game.houses[t.id] || 0;
        const cost = E.buildCost(t);
        const mortgaged = E.isMortgaged(game, t.id);
        const actions = [];

        if (isProp && level < CFG.maxHouses) {
          const can = E.canBuild(game, p.id, t.id);
          const label = !full ? '需集齐色组'
            : mortgaged ? '抵押中'
            : groupMortgaged ? '同色组抵押中'
            : level !== lowest ? '需均衡建造'
            : can ? `升级 ${UI.money(cost)}` : '现金不足';
          actions.push(`<button class="mini-btn" data-build="${t.id}" ${can ? '' : 'disabled'} type="button">${label}</button>`);
        }
        if (isProp && level > 0) {
          const canSell = E.canSellHouse(game, p.id, t.id);
          actions.push(`<button class="mini-btn" data-sellhouse="${t.id}" ${canSell ? '' : 'disabled'} type="button">拆房 +${UI.money(E.houseSellValue(t))}</button>`);
        }
        if (mortgaged) {
          const canRedeem = E.canRedeem(game, p.id, t.id);
          actions.push(`<button class="mini-btn" data-redeem="${t.id}" ${canRedeem ? '' : 'disabled'} type="button">赎回 -${UI.money(E.redeemCost(t))}</button>`);
        } else if (level === 0) {
          const canMortgage = E.canMortgage(game, p.id, t.id);
          actions.push(`<button class="mini-btn" data-mortgage="${t.id}" ${canMortgage ? '' : 'disabled'} type="button">抵押 +${UI.money(E.mortgageValue(t))}</button>`);
        }

        const status = mortgaged ? '已抵押' : (isProp ? labels[level] : (t.type === 'railroad' ? '铁路站' : '公用事业'));
        return `<div class="asset-item">
          <div>
            <div class="asset-item__name"><span class="asset-dot" style="--c:${dist.color};background:${dist.color}"></span>${t.name}</div>
            <div class="asset-item__sub">${status} · 租金 ${rentText(t)} · 持有 ${p.name}</div>
          </div>
          <div class="asset-item__actions">${actions.join('') || '<span class="asset-chip">不可操作</span>'}</div>
        </div>`;
      }).join('');
      return `<div class="asset-group">
        <div class="asset-group__title"><span>${dist.name} ${full ? '· 已集齐' : ''}</span><span>${grouped[district].length} 处</span></div>
        ${tiles}
      </div>`;
    }).join('');

    UI.closeModal();
    UI.modal({
      kicker: 'PORTFOLIO',
      title: '我的地产',
      desc: `现金 ${UI.money(p.cash)} · 集齐同色后需均衡建造；抵押可快速周转，赎回需多付 10%。`,
      body: body,
      actions: [{ label: '关闭', value: 'close', kind: 'ghost' }],
      dismissible: true
    });

    const root = document.getElementById('modalRoot');
    const refresh = () => { UI.sync(game); autosave(); openAssets(); };

    root.querySelectorAll('[data-build]').forEach((btn) => {
      btn.onclick = () => {
        const tileId = Number(btn.dataset.build);
        if (E.buildHouse(game, p.id, tileId)) {
          const tile = E.tileById(tileId);
          UI.floatCash(p.id, -E.buildCost(tile));
          UI.toast(`${tile.name} 建造完成`, 'gold');
          UI.play('build');
          refresh();
        } else {
          UI.toast('现金不足或条件不满足', 'bad');
        }
      };
    });

    root.querySelectorAll('[data-sellhouse]').forEach((btn) => {
      btn.onclick = () => {
        const tileId = Number(btn.dataset.sellhouse);
        if (E.sellHouse(game, p.id, tileId)) {
          const tile = E.tileById(tileId);
          UI.floatCash(p.id, E.houseSellValue(tile));
          UI.toast(`${tile.name} 已拆除一层建筑`, '');
          UI.play('cash');
          refresh();
        } else {
          UI.toast('需要先拆除更高的建筑', 'bad');
        }
      };
    });

    root.querySelectorAll('[data-mortgage]').forEach((btn) => {
      btn.onclick = () => {
        const tileId = Number(btn.dataset.mortgage);
        if (E.mortgageProperty(game, p.id, tileId)) {
          const tile = E.tileById(tileId);
          UI.floatCash(p.id, E.mortgageValue(tile));
          UI.toast(`${tile.name} 已抵押`, 'gold');
          UI.play('cash');
          refresh();
        } else {
          UI.toast('有建筑或同色组未清理时不能抵押', 'bad');
        }
      };
    });

    root.querySelectorAll('[data-redeem]').forEach((btn) => {
      btn.onclick = () => {
        const tileId = Number(btn.dataset.redeem);
        if (E.redeemProperty(game, p.id, tileId)) {
          const tile = E.tileById(tileId);
          UI.floatCash(p.id, -E.redeemCost(tile));
          UI.toast(`${tile.name} 已赎回`, 'gold');
          UI.play('cash');
          refresh();
        } else {
          UI.toast('现金不足以赎回', 'bad');
        }
      };
    });
  }

  /* ---------------- 玩家交易 ---------------- */
  function tradeTileLabel(t) {
    if (t.type === 'property') return `${D.DISTRICTS[t.district].name} · ¥${t.price}`;
    return `${t.type === 'railroad' ? '铁路' : '公用事业'} · ¥${t.price}`;
  }

  function tradePickHTML(t, key, disabled) {
    return `<label class="trade-pick${disabled ? ' is-disabled' : ''}">
      <input type="checkbox" data-${key}="${t.id}" ${disabled ? 'disabled' : ''}>
      <span class="trade-pick__name">${t.name}</span>
      <span class="trade-pick__meta">${tradeTileLabel(t)}</span>
    </label>`;
  }

  function openTrade(targetId) {
    if (!game) { UI.toast('请先开始一局游戏', ''); return; }
    if (busy) { UI.toast('请等当前行动结束', ''); return; }
    const me = E.currentPlayer(game);
    if (!me) return;
    if (me.isAI) { UI.toast('现在不是你的回合', ''); return; }
    if (game.over) { UI.toast('对局已经结束', ''); return; }
    const others = game.players.filter((p) => p.id !== me.id && !p.bankrupt);
    if (!others.length) { UI.toast('没有可交易的对手', ''); return; }

    const you = others.find((p) => p.id === targetId) || others[0];
    const myTiles = E.ownedProperties(game, me.id);
    const theirTiles = E.ownedProperties(game, you.id);
    const oppBtns = others.map((o) => `<button class="trade-opp${o.id === you.id ? ' on' : ''}" data-opp="${o.id}" type="button">${UI.esc(o.name)}</button>`).join('');
    const mine = myTiles.length
      ? myTiles.map((t) => tradePickHTML(t, 'givetile', !E.tradeTileValid(game, me.id, t.id))).join('')
      : '<p class="trade-empty">暂无可交易资产</p>';
    const theirs = theirTiles.length
      ? theirTiles.map((t) => tradePickHTML(t, 'wanttile', !E.tradeTileValid(game, you.id, t.id))).join('')
      : '<p class="trade-empty">对方暂无可交易资产</p>';

    UI.closeModal();
    const s = session;
    const promise = UI.modal({
      kicker: 'TRADE',
      title: '发起交易',
      desc: `与 <b>${UI.esc(you.name)}</b> 交换地产或现金。带建筑的产业需先拆除后才能交易；AI 会按资产价值决定是否接受。`,
      body: `<div class="trade">
        <div class="trade-opps">${oppBtns}</div>
        <div class="trade-cols">
          <section class="trade-col">
            <h4>你付出</h4>
            ${mine}
            <label class="trade-cash">现金 <input type="number" id="tradeGiveCash" min="0" step="100" value="0" ${me.cash <= 0 ? 'disabled' : ''}></label>
            <div class="trade-cash__hint">可用现金 ${UI.money(me.cash)}</div>
          </section>
          <section class="trade-col">
            <h4>你得到</h4>
            ${theirs}
            <label class="trade-cash">现金 <input type="number" id="tradeWantCash" min="0" step="100" value="0" ${you.cash <= 0 ? 'disabled' : ''}></label>
            <div class="trade-cash__hint">对方现金 ${UI.money(you.cash)}</div>
          </section>
        </div>
        <p class="trade-hint">勾选地块、填写现金后提交；对方拒绝则交易取消。</p>
      </div>`,
      actions: [
        {
          label: '提出交易',
          value: 'submit',
          read: (root) => {
            const giveTiles = Array.from(root.querySelectorAll('[data-givetile]:checked')).map((el) => Number(el.dataset.givetile));
            const wantTiles = Array.from(root.querySelectorAll('[data-wanttile]:checked')).map((el) => Number(el.dataset.wanttile));
            const giveCash = Math.max(0, Math.round(Number(root.querySelector('#tradeGiveCash').value) || 0));
            const wantCash = Math.max(0, Math.round(Number(root.querySelector('#tradeWantCash').value) || 0));
            if (!giveTiles.length && !wantTiles.length && !giveCash && !wantCash) {
              UI.toast('至少选择一项筹码', 'bad');
              return false;
            }
            if (giveCash > me.cash) { UI.toast('你付出的现金不足', 'bad'); return false; }
            if (wantCash > you.cash) { UI.toast('对方现金不足', 'bad'); return false; }
            return { giveTiles, wantTiles, giveCash, wantCash };
          }
        },
        { label: '取消', value: null, kind: 'ghost' }
      ],
      dismissible: true
    });

    const root = document.getElementById('modalRoot');
    root.querySelectorAll('[data-opp]').forEach((btn) => {
      btn.onclick = () => openTrade(Number(btn.dataset.opp));
    });

    promise.then(async (offer) => {
      if (!offer || typeof offer !== 'object' || s !== session || !game) return;
      const engineOffer = {
        give: { cash: offer.giveCash, tiles: offer.giveTiles },
        want: { cash: offer.wantCash, tiles: offer.wantTiles }
      };
      if (!E.canTrade(game, me.id, you.id, engineOffer)) {
        UI.toast('交易条件不合法', 'bad');
        return;
      }
      if (you.isAI) {
        await sleep(520);
        if (s !== session || !game) return;
        if (!E.aiEvaluateTrade(game, you.id, engineOffer)) {
          E.addLog(game, `<b>${you.name}</b> 拒绝了 <b>${me.name}</b> 的交易提议`, '');
          UI.toast(`${you.name} 拒绝了这笔交易`, 'bad');
          UI.sync(game);
          return;
        }
      } else {
        const ok = await UI.modal({
          kicker: 'TRADE OFFER',
          title: '确认交易',
          desc: `<b>${UI.esc(me.name)}</b> 想与你交易。对方将付出 ${offer.giveTiles.length} 处地产及 ${UI.money(offer.giveCash)}，换取你的 ${offer.wantTiles.length} 处地产及 ${UI.money(offer.wantCash)}。`,
          actions: [
            { label: '接受', value: 'accept' },
            { label: '拒绝', value: 'reject', kind: 'ghost' }
          ],
          dismissible: false
        });
        if (ok !== 'accept') {
          E.addLog(game, `<b>${you.name}</b> 拒绝了 <b>${me.name}</b> 的交易提议`, '');
          UI.sync(game);
          return;
        }
      }
      if (E.executeTrade(game, me.id, you.id, engineOffer)) {
        UI.toast('交易达成', 'gold');
        UI.play('cash');
        UI.sync(game);
        autosave();
      } else {
        UI.toast('交易失败', 'bad');
      }
    });
  }

  /* ---------------- 地产详情 ---------------- */
  function openTileInfo(tileId) {
    if (!game || busy) return;
    const tile = D.BOARD[tileId];
    if (!tile) return;

    if (tile.type === 'property' || tile.type === 'railroad' || tile.type === 'utility') {
      UI.modal({
        kicker: 'TITLE DEED',
        title: tile.name,
        body: UI.deedHTML(game, tile),
        actions: [{ label: '关闭', value: 'close', kind: 'ghost' }],
        dismissible: true
      });
      return;
    }

    const names = {
      start: '起点', jail: '探监处', free: '免费停车', gotojail: '入狱',
      chance: '命运', news: '新闻', tax: tile.name
    };
    UI.modal({
      kicker: 'CITY GUIDE',
      title: names[tile.type] || tile.name,
      desc: tile.desc || '城市的一角。',
      body: tile.type === 'free' ? `<div class="deed"><div class="deed__band" style="--c:#8a6a2e;--c2:#5c4318"><b>奖池</b><span>${UI.money(game.pool)}</span></div></div>` : '',
      actions: [{ label: '关闭', value: 'close', kind: 'ghost' }],
      dismissible: true
    });
  }

  /* ---------------- 规则 ---------------- */
  function openRules() {
    const body = `<div class="rules">
      <p><b>目标</b>：让其他玩家全部破产，成为鎏金之城最后的赢家。</p>
      <ul>
        <li>每回合掷两颗骰子，按点数沿棋盘前进；掷出双数可以再掷一次，连续三次双数会被直接送进监狱。</li>
        <li>经过或停在<b>起点</b>领取 ¥3,000 薪水；恰好停在起点额外奖励 ¥1,000。</li>
        <li>落在无主地产可以按标价买下；<b>放弃购买会立即进入暗标拍卖</b>，出价最高者得地。</li>
        <li>落在他人地产需支付租金；已抵押的地产不收租。</li>
        <li>集齐同一地区全部地产后，租金翻倍，并可依次建造小屋、洋楼、大厦、旅馆，租金最高提升至 15 倍。</li>
        <li><b>铁路与公用事业</b>：铁路按持有数量收租 ¥250 / ¥500 / ¥1,000 / ¥2,000；公用事业按骰子点数计费（一家 ×400，两家 ×1,000）。两者可抵押、可变卖，不能建造。</li>
        <li><b>均衡建造</b>：同色组内必须按最低等级逐级建造，拆房也必须从最高等级开始。</li>
        <li><b>玩家交易</b>：可用现金 + 地产与任意对手交换筹码；带建筑的产业需先拆除，AI 会按资产价值决定是否接受。</li>
        <li><b>抵押</b>：空地可抵押获得地价 50% 现金，赎回需支付 110%；抵押期间不收租，同色组有建筑时不能抵押。</li>
        <li><b>所得税</b>：可选择固定税额，或按总资产 10% 缴纳（AI 会自动选较低的一项）。</li>
        <li>命运卡与新闻事件会带来收入、罚金、位移甚至牢狱之灾；免罪符用完后会放回牌堆。</li>
        <li>税费与罚金会进入<b>免费停车</b>奖池，停在那一格即可全部拿走。</li>
        <li>现金不足时需要自行<b>抵押、拆房或变卖</b>周转；仍无法支付则宣告破产，剩余资产移交给债主。</li>
        <li>每次回合结束自动存档；也可以手动保存到三个存档位，随时继续。</li>
      </ul>
      <p><b>操作</b>：点击中央「掷骰子」或按空格键掷骰；点击棋盘上的地产查看地契；侧边「我的资产」可建造、抵押、赎回与拆房。</p>
    </div>`;
    UI.modal({
      kicker: 'HOW TO PLAY',
      title: '玩法说明',
      body,
      actions: [{ label: '明白了', value: 'close', kind: 'ghost' }],
      dismissible: true
    });
  }

  /* ---------------- 音效开关 ---------------- */
  function refreshSoundBtn() {
    const btn = document.getElementById('btnSound');
    if (!btn) return;
    const on = localStorage.getItem(SOUND_KEY) !== 'off';
    btn.textContent = `音效 ${on ? '开' : '关'}`;
  }

  function toggleSound() {
    const on = localStorage.getItem(SOUND_KEY) !== 'off';
    const next = !on;
    localStorage.setItem(SOUND_KEY, next ? 'on' : 'off');
    UI.setSound(next);
    refreshSoundBtn();
    if (next) UI.play('cash');
  }

  /* ---------------- 事件绑定 ---------------- */
  function bindEvents() {
    document.getElementById('btnNew').addEventListener('click', () => {
      showScreen('setup');
      renderSetup();
    });
    document.getElementById('btnContinue').addEventListener('click', () => {
      const rec = readSave(AUTO_KEY);
      if (!rec) { UI.toast('没有可继续的存档', 'bad'); return; }
      loadGame(rec.game);
    });
    document.getElementById('btnCoverSaves').addEventListener('click', () => renderSaveModal('cover'));
    document.getElementById('btnCoverRules').addEventListener('click', openRules);
    document.getElementById('btnSetupBack').addEventListener('click', () => showScreen('cover'));
    document.getElementById('btnStart').addEventListener('click', startNewGame);

    document.getElementById('btnRules').addEventListener('click', openRules);
    document.getElementById('btnSaves').addEventListener('click', () => renderSaveModal('game'));
    document.getElementById('btnSound').addEventListener('click', toggleSound);
    document.getElementById('btnHome').addEventListener('click', goHome);
    document.getElementById('btnAssets').addEventListener('click', openAssets);
    document.getElementById('btnTrade').addEventListener('click', () => openTrade());

    document.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && game && !game.over) {
        const coverHidden = document.getElementById('cover').classList.contains('hidden');
        const setupHidden = document.getElementById('setup').classList.contains('hidden');
        if (!coverHidden || !setupHidden) return;
        const isModalOpen = !!document.querySelector('#modalRoot .modal-backdrop');
        if (isModalOpen) return;
        e.preventDefault();
        onRoll();
      }
    });

    window.addEventListener('pagehide', () => { if (game) autosave(); });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && game) autosave();
    });
  }

  function renderCast() {
    const box = document.getElementById('coverCast');
    if (!box) return;
    box.innerHTML = D.CHARACTER_ORDER.map((id) => {
      const c = D.CHARACTERS[id];
      return `<div class="cast">
        <div class="cast__avatar">${c.svg}</div>
        <span class="cast__name">${UI.esc(c.name)}</span>
      </div>`;
    }).join('');
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    UI.init();
    UI.onRoll = onRoll;
    UI.onTileClick = openTileInfo;

    const savedSound = localStorage.getItem(SOUND_KEY);
    UI.setSound(savedSound !== 'off');
    refreshSoundBtn();

    renderCast();
    loadSetup();
    bindSetup();
    bindEvents();
    renderSetup();
    refreshCover();
    showScreen('cover');
  }

  boot();
})();
