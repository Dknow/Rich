/* =========================================================
   RICH · 规则引擎（纯逻辑，不触碰 DOM）
   ========================================================= */
window.RICH_ENGINE = (function () {
  'use strict';

  const D = window.RICH_DATA;
  const CFG = D.CONFIG;
  const JAIL_INDEX = D.JAIL_INDEX;

  /* ---------------- 基础工具 ---------------- */
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function round10(n) { return Math.round(n / 10) * 10; }

  function addLog(game, text, type) {
    game.log.push({ text, type: type || 'info', round: game.round, ts: Date.now() });
    if (game.log.length > 120) game.log.splice(0, game.log.length - 120);
  }

  function createGame(setup, mapId) {
    const players = setup.players.map((cfg, i) => ({
      id: i,
      name: cfg.name,
      charId: cfg.charId,
      isAI: !!cfg.isAI,
      color: D.CHARACTERS[cfg.charId].color,
      cash: CFG.startCash,
      pos: 0,
      inJail: false,
      jailTurns: 0,
      jailCards: 0,
      doubles: 0,
      bankrupt: false,
      properties: []
    }));

    return {
      version: 1,
      mapId: mapId || 'rich',
      createdAt: Date.now(),
      players,
      owners: {},
      houses: {},
      current: 0,
      round: 1,
      pool: 0,
      log: [],
      lastDice: [1, 1],
      turnCount: 0,
      phase: 'idle',
      over: false,
      winner: null,
      chanceDeck: [],
      newsDeck: []
    };
  }

  function alivePlayers(game) { return game.players.filter(p => !p.bankrupt); }

  function currentPlayer(game) { return game.players[game.current]; }

  function playerById(game, id) { return game.players.find(p => p.id === id) || null; }

  function tileById(id) { return D.BOARD.find(t => t.id === id) || null; }

  function ownedProperties(game, pid) {
    return D.BOARD.filter(t => t.type === 'property' && game.owners[t.id] === pid);
  }

  function districtTiles(district) {
    return D.BOARD.filter(t => t.type === 'property' && t.district === district);
  }

  function ownsFullSet(game, pid, district) {
    if (pid == null) return false;
    const list = districtTiles(district);
    return list.length > 0 && list.every(t => game.owners[t.id] === pid);
  }

  function baseRent(tile) { return round10(tile.price * 0.1); }

  function buildCost(tile) { return round10(tile.price * CFG.buildRate); }

  function rentFor(game, tile) {
    if (tile.type !== 'property') return 0;
    const ownerId = game.owners[tile.id];
    if (ownerId == null) return 0;
    const level = game.houses[tile.id] || 0;
    const full = ownsFullSet(game, ownerId, tile.district);
    let mult = 1;
    if (level > 0) mult = [1, 3, 6, 10][level] || 1;
    else if (full) mult = 2;
    return round10(baseRent(tile) * mult);
  }

  function canBuild(game, pid, tileId) {
    const tile = tileById(tileId);
    if (!tile || tile.type !== 'property') return false;
    if (game.owners[tile.id] !== pid) return false;
    if (!ownsFullSet(game, pid, tile.district)) return false;
    const level = game.houses[tile.id] || 0;
    if (level >= CFG.maxHouses) return false;
    const p = playerById(game, pid);
    return !!p && p.cash >= buildCost(tile);
  }

  function buyProperty(game, pid, tileId) {
    const tile = tileById(tileId);
    const p = playerById(game, pid);
    if (!tile || !p || tile.type !== 'property') return false;
    if (game.owners[tile.id] != null) return false;
    if (p.cash < tile.price) return false;
    p.cash -= tile.price;
    game.owners[tile.id] = pid;
    if (!p.properties.includes(tile.id)) p.properties.push(tile.id);
    addLog(game, `<b>${p.name}</b> 买下了 ${tile.name}，支出 ¥${tile.price}`, 'gold');
    return true;
  }

  function buildHouse(game, pid, tileId) {
    if (!canBuild(game, pid, tileId)) return false;
    const tile = tileById(tileId);
    const p = playerById(game, pid);
    const cost = buildCost(tile);
    p.cash -= cost;
    game.houses[tile.id] = (game.houses[tile.id] || 0) + 1;
    const labels = ['', '小屋', '洋楼', '大厦'];
    addLog(game, `<b>${p.name}</b> 在 ${tile.name} 建成${labels[game.houses[tile.id]]}，支出 ¥${cost}`, 'gold');
    return true;
  }

  /* ---------------- 移动 ---------------- */
  function movePlayer(game, p, steps, opts) {
    const giveSalary = !opts || opts.salary !== false;
    const path = [];
    let passedStart = false;
    if (steps > 0) {
      for (let i = 0; i < steps; i++) {
        p.pos = (p.pos + 1) % D.BOARD.length;
        path.push(p.pos);
        if (p.pos === 0) {
          passedStart = true;
          if (giveSalary) p.cash += CFG.passStart;
        }
      }
    } else if (steps < 0) {
      for (let i = 0; i < -steps; i++) {
        p.pos = (p.pos - 1 + D.BOARD.length) % D.BOARD.length;
        path.push(p.pos);
      }
    }
    return { path, passedStart, salary: passedStart && giveSalary ? CFG.passStart : 0 };
  }

  function teleportToStart(game, p) {
    p.pos = 0;
    p.cash += CFG.passStart;
    return CFG.passStart;
  }

  function sendToJail(game, p) {
    p.pos = JAIL_INDEX;
    p.inJail = true;
    p.jailTurns = 0;
    p.doubles = 0;
    addLog(game, `<b>${p.name}</b> 被送进了监狱`, 'bad');
  }

  /* ---------------- 资产与破产 ---------------- */
  function sellOneAsset(game, p) {
    const props = ownedProperties(game, p.id);
    const withHouses = props
      .filter(t => (game.houses[t.id] || 0) > 0)
      .sort((a, b) => (game.houses[a.id] - game.houses[b.id]) || (a.price - b.price));

    if (withHouses.length) {
      const tile = withHouses[0];
      const level = game.houses[tile.id];
      const value = round10(buildCost(tile) * CFG.sellRate);
      if (level <= 1) delete game.houses[tile.id];
      else game.houses[tile.id] = level - 1;
      p.cash += value;
      addLog(game, `<b>${p.name}</b> 变卖 ${tile.name} 的一层建筑，得到 ¥${value}`, 'bad');
      return { kind: 'house', name: tile.name, value };
    }

    const sortable = props.slice().sort((a, b) => a.price - b.price);
    if (!sortable.length) return null;
    const tile = sortable[0];
    const value = round10(tile.price * CFG.sellRate);
    delete game.owners[tile.id];
    delete game.houses[tile.id];
    p.properties = p.properties.filter(id => id !== tile.id);
    p.cash += value;
    addLog(game, `<b>${p.name}</b> 变卖 ${tile.name}，得到 ¥${value}`, 'bad');
    return { kind: 'property', name: tile.name, value };
  }

  function declareBankrupt(game, payer, creditorId) {
    payer.bankrupt = true;
    payer.cash = 0;
    payer.inJail = false;
    payer.jailCards = 0;
    const creditor = creditorId != null ? playerById(game, creditorId) : null;

    ownedProperties(game, payer.id).forEach(tile => {
      if (creditor && !creditor.bankrupt && creditor.id !== payer.id) {
        game.owners[tile.id] = creditor.id;
        if (!creditor.properties.includes(tile.id)) creditor.properties.push(tile.id);
      } else {
        delete game.owners[tile.id];
        delete game.houses[tile.id];
      }
    });
    payer.properties = [];
    addLog(game, `<b>${payer.name}</b> 宣告破产，退出对局`, 'bad');
    return payer;
  }

  /**
   * 支付一笔钱（给玩家或银行）。
   * 现金不足会自动变卖资产；仍然不足则破产。
   */
  function requirePayment(game, payer, amount, creditorId) {
    const sold = [];
    if (amount <= 0) return { paid: 0, sold, bankrupt: false, shortfall: 0 };

    while (payer.cash < amount) {
      const s = sellOneAsset(game, payer);
      if (!s) break;
      sold.push(s);
    }

    const paid = Math.min(payer.cash, amount);
    payer.cash -= paid;

    if (creditorId != null) {
      const creditor = playerById(game, creditorId);
      if (creditor && creditor.id !== payer.id && !creditor.bankrupt) creditor.cash += paid;
      else game.pool += paid;
    } else {
      game.pool += paid;
    }

    let bankrupt = false;
    if (paid < amount) {
      declareBankrupt(game, payer, creditorId);
      bankrupt = true;
    }
    return { paid, sold, bankrupt, shortfall: amount - paid };
  }

  function netWorth(game, p) {
    let total = p.cash;
    ownedProperties(game, p.id).forEach(t => {
      total += round10(t.price * CFG.sellRate);
      total += (game.houses[t.id] || 0) * round10(buildCost(t) * CFG.sellRate);
    });
    return total;
  }

  function ranking(game) {
    return game.players.slice().sort((a, b) => {
      if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
      return netWorth(game, b) - netWorth(game, a);
    });
  }

  /* ---------------- 回合 ---------------- */
  function advanceTurn(game) {
    const start = game.current;
    let next = start;
    for (let i = 0; i < game.players.length; i++) {
      next = (next + 1) % game.players.length;
      if (!game.players[next].bankrupt) break;
    }
    if (next <= start) game.round += 1;
    game.current = next;
    game.turnCount += 1;
    return game.players[next];
  }

  function checkGameOver(game) {
    const alive = alivePlayers(game);
    if (alive.length <= 1) {
      game.over = true;
      game.winner = alive.length === 1 ? alive[0].id : null;
      if (game.winner != null) {
        addLog(game, `<b>${game.players[game.winner].name}</b> 成为鎏金之城最后的赢家`, 'gold');
      }
      return true;
    }
    return false;
  }

  /* ---------------- 卡牌 ---------------- */
  function drawCard(game, kind) {
    const isChance = kind === 'chance';
    const cards = isChance ? D.CHANCE_CARDS : D.NEWS_CARDS;
    const key = isChance ? 'chanceDeck' : 'newsDeck';
    if (!Array.isArray(game[key]) || game[key].length === 0) {
      game[key] = shuffle(Array.from({ length: cards.length }, (_, i) => i));
    }
    const id = game[key].pop();
    return { id, card: cards[id] };
  }

  /* ---------------- AI ---------------- */
  function aiWantsBuy(game, p, tile) {
    const price = tile.price;
    if (p.cash - price < 1500) return false;
    const set = districtTiles(tile.district);
    const completes = set.every(t => t.id === tile.id || game.owners[t.id] === p.id);
    if (completes) return true;
    if (price <= 2000) return true;
    return p.cash - price >= 5000;
  }

  function aiBuildChoice(game, p) {
    const candidates = ownedProperties(game, p.id)
      .filter(t => ownsFullSet(game, p.id, t.district))
      .filter(t => (game.houses[t.id] || 0) < CFG.maxHouses)
      .sort((a, b) => (game.houses[a.id] || 0) - (game.houses[b.id] || 0) || a.price - b.price);
    if (!candidates.length) return null;
    const tile = candidates[0];
    if (p.cash - buildCost(tile) < 3000) return null;
    return tile;
  }

  function aiJailChoice(game, p) {
    if (p.jailCards > 0) return 'card';
    if (p.cash >= 8000) return 'pay';
    return 'roll';
  }

  /* ---------------- 存档 ---------------- */
  function serialize(game) {
    return JSON.stringify(game);
  }

  function validateState(raw) {
    if (!raw || typeof raw !== 'object') return false;
    if (!Array.isArray(raw.players) || raw.players.length < 2) return false;
    if (!raw.owners || typeof raw.owners !== 'object') return false;
    if (typeof raw.current !== 'number') return false;
    if (!Array.isArray(raw.log)) return false;
    return true;
  }

  function deserialize(json) {
    let data;
    try { data = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { return null; }
    if (!validateState(data)) return null;
    data.houses = data.houses || {};
    data.chanceDeck = Array.isArray(data.chanceDeck) ? data.chanceDeck : [];
    data.newsDeck = Array.isArray(data.newsDeck) ? data.newsDeck : [];
    data.round = data.round || 1;
    data.pool = data.pool || 0;
    data.turnCount = data.turnCount || 0;
    data.over = !!data.over;
    data.phase = 'idle';
    data.lastDice = Array.isArray(data.lastDice) ? data.lastDice : [1, 1];
    data.players.forEach(p => {
      p.properties = Array.isArray(p.properties) ? p.properties : [];
      p.jailCards = p.jailCards || 0;
      p.jailTurns = p.jailTurns || 0;
      p.doubles = p.doubles || 0;
      p.inJail = !!p.inJail;
      p.bankrupt = !!p.bankrupt;
    });
    return data;
  }

  return {
    CFG,
    addLog,
    createGame,
    alivePlayers,
    currentPlayer,
    playerById,
    tileById,
    ownedProperties,
    districtTiles,
    ownsFullSet,
    baseRent,
    buildCost,
    rentFor,
    canBuild,
    buyProperty,
    buildHouse,
    movePlayer,
    teleportToStart,
    sendToJail,
    requirePayment,
    netWorth,
    ranking,
    advanceTurn,
    checkGameOver,
    drawCard,
    aiWantsBuy,
    aiBuildChoice,
    aiJailChoice,
    serialize,
    deserialize
  };
})();
