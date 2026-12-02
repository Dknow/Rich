/* =========================================================
   RICH · 规则引擎（纯逻辑，不触碰 DOM）
   ========================================================= */
window.RICH_ENGINE = (function () {
  'use strict';

  const D = window.RICH_DATA;
  const CFG = D.CONFIG;
  const JAIL_INDEX = D.JAIL_INDEX;

  const RENT_MULT = [1, 3, 6, 10, 15];
  const RAILROAD_RENT = [250, 500, 1000, 2000];
  const UTILITY_MULT = [400, 1000];
  const HOUSE_LABELS = ['空地', '小屋', '洋楼', '大厦', '旅馆'];
  const OWNABLE = ['property', 'railroad', 'utility'];

  const DIFFICULTY = {
    easy:   { reserve: 2600, buyBonus: -400, auctionScale: 0.85, jailPay: 9000, redeemFloor: 9500, tradeMargin: 1.28 },
    normal: { reserve: 1500, buyBonus: 0,    auctionScale: 1,    jailPay: 8000, redeemFloor: 7000, tradeMargin: 1.12 },
    hard:   { reserve: 700,  buyBonus: 600,  auctionScale: 1.15, jailPay: 6000, redeemFloor: 5000, tradeMargin: 1.05 }
  };

  function difficultyOf(game) {
    return DIFFICULTY[game && game.difficulty] || DIFFICULTY.normal;
  }

  function isOwnable(tile) {
    return !!tile && OWNABLE.indexOf(tile.type) !== -1;
  }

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
      version: 3,
      mapId: mapId || 'rich',
      difficulty: setup.difficulty || 'normal',
      createdAt: Date.now(),
      players,
      owners: {},
      houses: {},
      mortgaged: {},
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
    return D.BOARD.filter(t => isOwnable(t) && game.owners[t.id] === pid);
  }

  function countOwnedType(game, pid, type) {
    return D.BOARD.filter(t => t.type === type && game.owners[t.id] === pid).length;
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

  function isMortgaged(game, tileId) {
    return !!(game.mortgaged && game.mortgaged[tileId]);
  }

  function mortgageValue(tile) { return round10(tile.price * CFG.mortgageRate); }

  function redeemCost(tile) { return round10(mortgageValue(tile) * CFG.redeemRate); }

  function houseSellValue(tile) { return round10(buildCost(tile) * CFG.sellRate); }

  function propertySellValue(tile) { return round10(tile.price * CFG.sellRate); }

  function groupHasBuildings(game, district) {
    return districtTiles(district).some(t => (game.houses[t.id] || 0) > 0);
  }

  function railroadRent(game, tile) {
    const ownerId = game.owners[tile.id];
    if (ownerId == null || isMortgaged(game, tile.id)) return 0;
    const n = countOwnedType(game, ownerId, 'railroad');
    return RAILROAD_RENT[Math.max(0, Math.min(RAILROAD_RENT.length - 1, n - 1))] || 0;
  }

  function utilityRent(game, tile, diceSum) {
    const ownerId = game.owners[tile.id];
    if (ownerId == null || isMortgaged(game, tile.id)) return 0;
    const n = countOwnedType(game, ownerId, 'utility');
    const mult = n >= 2 ? UTILITY_MULT[1] : UTILITY_MULT[0];
    return (diceSum || 7) * mult;
  }

  function rentFor(game, tile, diceSum) {
    if (tile.type === 'railroad') return railroadRent(game, tile);
    if (tile.type === 'utility') return utilityRent(game, tile, diceSum);
    if (tile.type !== 'property') return 0;
    const ownerId = game.owners[tile.id];
    if (ownerId == null) return 0;
    if (isMortgaged(game, tile.id)) return 0;
    const level = game.houses[tile.id] || 0;
    const full = ownsFullSet(game, ownerId, tile.district);
    let mult = 1;
    if (level > 0) mult = RENT_MULT[level] || RENT_MULT[1];
    else if (full) mult = 2;
    return round10(baseRent(tile) * mult);
  }

  function canBuild(game, pid, tileId) {
    const tile = tileById(tileId);
    if (!tile || tile.type !== 'property') return false;
    if (game.owners[tile.id] !== pid) return false;
    if (isMortgaged(game, tile.id)) return false;
    if (!ownsFullSet(game, pid, tile.district)) return false;
    const level = game.houses[tile.id] || 0;
    if (level >= CFG.maxHouses) return false;
    const group = districtTiles(tile.district);
    if (group.some(t => isMortgaged(game, t.id))) return false;
    const lowest = Math.min.apply(null, group.map(t => game.houses[t.id] || 0));
    if (level !== lowest) return false;
    const p = playerById(game, pid);
    return !!p && p.cash >= buildCost(tile);
  }

  function canSellHouse(game, pid, tileId) {
    const tile = tileById(tileId);
    if (!tile || tile.type !== 'property') return false;
    if (game.owners[tile.id] !== pid) return false;
    const level = game.houses[tile.id] || 0;
    if (level <= 0) return false;
    const group = districtTiles(tile.district);
    const highest = Math.max.apply(null, group.map(t => game.houses[t.id] || 0));
    return level === highest;
  }

  function sellHouse(game, pid, tileId) {
    if (!canSellHouse(game, pid, tileId)) return false;
    const tile = tileById(tileId);
    const p = playerById(game, pid);
    const level = game.houses[tile.id] || 0;
    const value = houseSellValue(tile);
    if (level <= 1) delete game.houses[tile.id];
    else game.houses[tile.id] = level - 1;
    p.cash += value;
    addLog(game, `<b>${p.name}</b> 拆除 ${tile.name} 的${HOUSE_LABELS[level]}，回收 ¥${value}`, 'bad');
    return true;
  }

  function canMortgage(game, pid, tileId) {
    const tile = tileById(tileId);
    if (!tile || !isOwnable(tile)) return false;
    if (game.owners[tile.id] !== pid) return false;
    if (isMortgaged(game, tile.id)) return false;
    if ((game.houses[tile.id] || 0) > 0) return false;
    if (groupHasBuildings(game, tile.district)) return false;
    return true;
  }

  function mortgageProperty(game, pid, tileId) {
    if (!canMortgage(game, pid, tileId)) return false;
    const tile = tileById(tileId);
    const p = playerById(game, pid);
    const value = mortgageValue(tile);
    p.cash += value;
    game.mortgaged[tile.id] = true;
    addLog(game, `<b>${p.name}</b> 抵押 ${tile.name}，获得 ¥${value}`, 'gold');
    return true;
  }

  function canRedeem(game, pid, tileId) {
    const tile = tileById(tileId);
    if (!tile || !isOwnable(tile)) return false;
    if (game.owners[tile.id] !== pid) return false;
    if (!isMortgaged(game, tile.id)) return false;
    const p = playerById(game, pid);
    return !!p && p.cash >= redeemCost(tile);
  }

  function redeemProperty(game, pid, tileId) {
    if (!canRedeem(game, pid, tileId)) return false;
    const tile = tileById(tileId);
    const p = playerById(game, pid);
    const cost = redeemCost(tile);
    p.cash -= cost;
    delete game.mortgaged[tile.id];
    addLog(game, `<b>${p.name}</b> 赎回 ${tile.name}，支出 ¥${cost}`, 'gold');
    return true;
  }

  function sellProperty(game, pid, tileId) {
    const tile = tileById(tileId);
    if (!tile || !isOwnable(tile)) return false;
    if (game.owners[tile.id] !== pid) return false;
    if ((game.houses[tile.id] || 0) > 0) return false;
    if (isMortgaged(game, tile.id)) return false;
    const p = playerById(game, pid);
    const value = propertySellValue(tile);
    delete game.owners[tile.id];
    delete game.houses[tile.id];
    delete game.mortgaged[tile.id];
    p.properties = p.properties.filter(id => id !== tile.id);
    p.cash += value;
    addLog(game, `<b>${p.name}</b> 变卖 ${tile.name}，得到 ¥${value}`, 'bad');
    return true;
  }

  function buyProperty(game, pid, tileId) {
    const tile = tileById(tileId);
    const p = playerById(game, pid);
    if (!tile || !p || !isOwnable(tile)) return false;
    if (game.owners[tile.id] != null) return false;
    if (p.cash < tile.price) return false;
    p.cash -= tile.price;
    game.owners[tile.id] = pid;
    if (!p.properties.includes(tile.id)) p.properties.push(tile.id);
    addLog(game, `<b>${p.name}</b> 买下了 ${tile.name}，支出 ¥${tile.price}`, 'gold');
    return true;
  }

  function awardProperty(game, pid, tileId, price) {
    const tile = tileById(tileId);
    const p = playerById(game, pid);
    if (!tile || !p || !isOwnable(tile)) return false;
    if (game.owners[tile.id] != null) return false;
    const pay = Math.min(p.cash, Math.max(0, price));
    p.cash -= pay;
    game.owners[tile.id] = pid;
    if (!p.properties.includes(tile.id)) p.properties.push(tile.id);
    addLog(game, `<b>${p.name}</b> 以 ¥${pay} 拍下 ${tile.name}`, 'gold');
    return true;
  }

  function buildHouse(game, pid, tileId) {
    if (!canBuild(game, pid, tileId)) return false;
    const tile = tileById(tileId);
    const p = playerById(game, pid);
    const cost = buildCost(tile);
    p.cash -= cost;
    game.houses[tile.id] = (game.houses[tile.id] || 0) + 1;
    addLog(game, `<b>${p.name}</b> 在 ${tile.name} 建成${HOUSE_LABELS[game.houses[tile.id]]}，支出 ¥${cost}`, 'gold');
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
      .filter(t => (game.houses[t.id] || 0) > 0 && !isMortgaged(game, t.id))
      .sort((a, b) => (game.houses[a.id] - game.houses[b.id]) || (a.price - b.price));

    if (withHouses.length) {
      const tile = withHouses[0];
      const level = game.houses[tile.id];
      const value = houseSellValue(tile);
      if (level <= 1) delete game.houses[tile.id];
      else game.houses[tile.id] = level - 1;
      p.cash += value;
      addLog(game, `<b>${p.name}</b> 变卖 ${tile.name} 的一层建筑，得到 ¥${value}`, 'bad');
      return { kind: 'house', name: tile.name, value };
    }

    const sortable = props
      .filter(t => !isMortgaged(game, t.id))
      .sort((a, b) => a.price - b.price);
    if (!sortable.length) return null;
    const tile = sortable[0];
    const value = propertySellValue(tile);
    delete game.owners[tile.id];
    delete game.houses[tile.id];
    delete game.mortgaged[tile.id];
    p.properties = p.properties.filter(id => id !== tile.id);
    p.cash += value;
    addLog(game, `<b>${p.name}</b> 变卖 ${tile.name}，得到 ¥${value}`, 'bad');
    return { kind: 'property', name: tile.name, value };
  }

  /** AI / 兜底：优先抵押，再拆房、卖地，直到凑够现金。 */
  function autoRaise(game, p, amount) {
    let guard = 0;
    while (p.cash < amount && guard < 80) {
      guard += 1;
      const target = ownedProperties(game, p.id).find(t => canMortgage(game, p.id, t.id));
      if (target) { mortgageProperty(game, p.id, target.id); continue; }
      if (!sellOneAsset(game, p)) break;
    }
    return p.cash >= amount;
  }

  function payTo(game, payer, amount, creditorId) {
    const paid = Math.min(payer.cash, Math.max(0, amount));
    payer.cash -= paid;
    if (creditorId != null) {
      const creditor = playerById(game, creditorId);
      if (creditor && creditor.id !== payer.id && !creditor.bankrupt) creditor.cash += paid;
      else game.pool += paid;
    } else {
      game.pool += paid;
    }
    return paid;
  }

  function declareBankrupt(game, payer, creditorId) {
    if (payer.bankrupt) return payer;
    payer.bankrupt = true;
    payer.cash = 0;
    payer.inJail = false;
    payer.jailTurns = 0;
    const creditor = creditorId != null ? playerById(game, creditorId) : null;
    const validCreditor = creditor && !creditor.bankrupt && creditor.id !== payer.id ? creditor : null;

    const props = ownedProperties(game, payer.id);
    let salvage = 0;
    props.forEach(tile => {
      const level = game.houses[tile.id] || 0;
      if (level > 0) {
        salvage += level * houseSellValue(tile);
        delete game.houses[tile.id];
      }
    });
    if (salvage > 0) {
      if (validCreditor) validCreditor.cash += salvage;
      else game.pool += salvage;
    }

    props.forEach(tile => {
      if (validCreditor) {
        game.owners[tile.id] = validCreditor.id;
        if (!validCreditor.properties.includes(tile.id)) validCreditor.properties.push(tile.id);
      } else {
        delete game.owners[tile.id];
        delete game.houses[tile.id];
        delete game.mortgaged[tile.id];
      }
    });

    if (validCreditor) validCreditor.jailCards = (validCreditor.jailCards || 0) + (payer.jailCards || 0);
    else if (payer.jailCards > 0) returnJailCard(game);
    payer.properties = [];
    payer.jailCards = 0;
    addLog(game, `<b>${payer.name}</b> 宣告破产，退出对局`, 'bad');
    return payer;
  }

  /**
   * 先由调用方完成抵押 / 变卖决策，再结算欠款。
   * 现金仍不足则破产，资产按规则移交债主或银行。
   */
  function settleDebt(game, payer, amount, creditorId) {
    if (amount <= 0) return { paid: 0, sold: [], bankrupt: false, shortfall: 0 };
    const paid = payTo(game, payer, amount, creditorId);
    if (paid < amount) {
      declareBankrupt(game, payer, creditorId);
      return { paid, sold: [], bankrupt: true, shortfall: amount - paid };
    }
    return { paid, sold: [], bankrupt: false, shortfall: 0 };
  }

  function netWorth(game, p) {
    let total = p.cash;
    ownedProperties(game, p.id).forEach(t => {
      if (!isMortgaged(game, t.id)) total += propertySellValue(t);
      total += (game.houses[t.id] || 0) * houseSellValue(t);
    });
    return total;
  }

  function totalValue(game, p) {
    let total = p.cash;
    ownedProperties(game, p.id).forEach(t => {
      total += t.price + (game.houses[t.id] || 0) * buildCost(t);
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

  /** 免罪符用完后放回命运牌堆，避免长局枯竭。 */
  function returnJailCard(game) {
    const idx = D.CHANCE_CARDS.findIndex(c => c.effect && c.effect.jailCard);
    if (idx < 0) return false;
    if (!Array.isArray(game.chanceDeck)) game.chanceDeck = [];
    if (!game.chanceDeck.includes(idx)) game.chanceDeck.push(idx);
    return true;
  }

  /* ---------------- AI ---------------- */
  function aiWantsBuy(game, p, tile) {
    const diff = difficultyOf(game);
    const price = tile.price;
    if (p.cash - price < diff.reserve) return false;
    if (tile.type !== 'property') {
      const owned = countOwnedType(game, p.id, tile.type);
      return owned > 0 || price <= 2000 + diff.buyBonus || p.cash - price >= 6000 - diff.buyBonus;
    }
    const set = districtTiles(tile.district);
    const completes = set.every(t => t.id === tile.id || game.owners[t.id] === p.id);
    if (completes) return true;
    if (price <= 2000 + diff.buyBonus) return true;
    return p.cash - price >= 5000 - diff.buyBonus;
  }

  function aiBuildChoice(game, p) {
    const candidates = ownedProperties(game, p.id)
      .filter(t => canBuild(game, p.id, t.id))
      .sort((a, b) => (game.houses[a.id] || 0) - (game.houses[b.id] || 0) || a.price - b.price);
    if (!candidates.length) return null;
    return candidates[0];
  }

  function aiAuctionValue(game, p, tile) {
    if (!p || p.bankrupt) return 0;
    const diff = difficultyOf(game);
    const reserve = Math.max(200, diff.reserve - 200);
    if (p.cash - reserve < CFG.auctionMin) return 0;
    let base;
    if (tile.type === 'property') {
      const set = districtTiles(tile.district);
      const completes = set.every(t => t.id === tile.id || game.owners[t.id] === p.id);
      base = completes ? tile.price * 1.5 : (tile.price <= 2000 ? tile.price : tile.price * 0.85);
    } else {
      const owned = countOwnedType(game, p.id, tile.type);
      base = tile.price * (1 + 0.2 * owned);
    }
    const cap = p.cash - reserve;
    let value = Math.min(base, cap) * diff.auctionScale;
    value = round10(value * (0.9 + Math.random() * 0.2));
    return value >= CFG.auctionMin ? value : 0;
  }

  function aiJailChoice(game, p) {
    const diff = difficultyOf(game);
    if (p.jailCards > 0) return 'card';
    if (p.cash >= diff.jailPay) return 'pay';
    return 'roll';
  }

  function aiRedeemChoice(game, p) {
    const diff = difficultyOf(game);
    if (p.cash < diff.redeemFloor) return null;
    const target = ownedProperties(game, p.id)
      .filter(t => isMortgaged(game, t.id))
      .sort((a, b) => redeemCost(a) - redeemCost(b))[0];
    if (!target) return null;
    return p.cash - redeemCost(target) >= Math.round(diff.redeemFloor * 0.55) ? target : null;
  }

  /* ---------------- 玩家间交易 ---------------- */
  function tradeTileValid(game, pid, tileId) {
    const tile = tileById(tileId);
    if (!tile || !isOwnable(tile)) return false;
    if (game.owners[tile.id] !== pid) return false;
    if ((game.houses[tile.id] || 0) > 0) return false; // 有建筑须先拆除
    if (tile.type === 'property' && groupHasBuildings(game, tile.district)) return false; // 同色组仍有建筑时不可交易
    return true;
  }

  function normalizeTiles(list) {
    const seen = {};
    return (Array.isArray(list) ? list : []).filter((id) => {
      if (seen[id]) return false;
      seen[id] = true;
      return true;
    });
  }

  function canTrade(game, fromId, toId, offer) {
    if (!game || fromId == null || toId == null || fromId === toId) return false;
    const from = playerById(game, fromId);
    const to = playerById(game, toId);
    if (!from || !to || from.bankrupt || to.bankrupt) return false;
    const give = (offer && offer.give) || {};
    const want = (offer && offer.want) || {};
    const giveCash = Math.max(0, Math.round(give.cash || 0));
    const wantCash = Math.max(0, Math.round(want.cash || 0));
    if (giveCash > from.cash || wantCash > to.cash) return false;
    const giveTiles = normalizeTiles(give.tiles);
    const wantTiles = normalizeTiles(want.tiles);
    if (!giveTiles.every(id => tradeTileValid(game, fromId, id))) return false;
    if (!wantTiles.every(id => tradeTileValid(game, toId, id))) return false;
    return !!(giveCash || wantCash || giveTiles.length || wantTiles.length);
  }

  function moveOwnership(game, pid, tileId) {
    game.owners[tileId] = pid;
    const p = playerById(game, pid);
    if (p && !p.properties.includes(tileId)) p.properties.push(tileId);
  }

  function executeTrade(game, fromId, toId, offer) {
    if (!canTrade(game, fromId, toId, offer)) return false;
    const from = playerById(game, fromId);
    const to = playerById(game, toId);
    const give = offer.give || {};
    const want = offer.want || {};
    const giveCash = Math.max(0, Math.round(give.cash || 0));
    const wantCash = Math.max(0, Math.round(want.cash || 0));
    const giveTiles = normalizeTiles(give.tiles);
    const wantTiles = normalizeTiles(want.tiles);

    from.cash -= giveCash;
    to.cash += giveCash;
    to.cash -= wantCash;
    from.cash += wantCash;

    giveTiles.forEach(id => moveOwnership(game, toId, id));
    wantTiles.forEach(id => moveOwnership(game, fromId, id));
    from.properties = ownedProperties(game, fromId).map(t => t.id);
    to.properties = ownedProperties(game, toId).map(t => t.id);

    const parts = [];
    if (giveCash) parts.push(`¥${giveCash}`);
    if (giveTiles.length) parts.push(giveTiles.map(id => tileById(id).name).join('、'));
    const parts2 = [];
    if (wantCash) parts2.push(`¥${wantCash}`);
    if (wantTiles.length) parts2.push(wantTiles.map(id => tileById(id).name).join('、'));
    addLog(game, `<b>${from.name}</b> 与 <b>${to.name}</b> 达成交易：付出 ${parts.join('、') || '无'}，换得 ${parts2.join('、') || '无'}`, 'gold');
    return true;
  }

  function tradeTileValue(game, pid, tileId) {
    const tile = tileById(tileId);
    if (!tile) return 0;
    if (tile.type !== 'property') {
      return tile.price * (1 + 0.2 * countOwnedType(game, pid, tile.type));
    }
    const set = districtTiles(tile.district);
    const ownedOthers = set.filter(t => t.id !== tile.id && game.owners[t.id] === pid).length;
    const missing = set.length - 1 - ownedOthers;
    let value = tile.price;
    if (missing === 0) value *= 1.6;
    else if (missing === 1) value *= 1.25;
    return value;
  }

  /** AI 视角：offer.give 是对方送给 AI 的筹码，offer.want 是 AI 要付出的筹码。 */
  function aiEvaluateTrade(game, aiId, offer) {
    const ai = playerById(game, aiId);
    if (!ai || ai.bankrupt) return false;
    const give = (offer && offer.give) || {};
    const want = (offer && offer.want) || {};
    const gainCash = Math.max(0, Math.round(give.cash || 0));
    const costCash = Math.max(0, Math.round(want.cash || 0));
    if (costCash > ai.cash) return false;
    const gain = gainCash + normalizeTiles(give.tiles).reduce((s, id) => s + tradeTileValue(game, aiId, id), 0);
    const cost = costCash + normalizeTiles(want.tiles).reduce((s, id) => s + tradeTileValue(game, aiId, id), 0);
    if (gain <= 0 && cost <= 0) return false;
    return gain >= cost * difficultyOf(game).tradeMargin;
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
    /* 40 格棋盘上线后，旧的 28 格存档（version < 3）布局不兼容，直接拒绝而非错乱加载 */
    if ((data.version || 2) < 3) return null;
    data.houses = data.houses || {};
    data.mortgaged = data.mortgaged && typeof data.mortgaged === 'object' ? data.mortgaged : {};
    data.chanceDeck = Array.isArray(data.chanceDeck) ? data.chanceDeck : [];
    data.newsDeck = Array.isArray(data.newsDeck) ? data.newsDeck : [];
    data.round = data.round || 1;
    data.difficulty = data.difficulty || 'normal';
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
    isOwnable,
    countOwnedType,
    baseRent,
    buildCost,
    isMortgaged,
    mortgageValue,
    redeemCost,
    houseSellValue,
    propertySellValue,
    rentFor,
    railroadRent,
    utilityRent,
    canBuild,
    canSellHouse,
    sellHouse,
    canMortgage,
    mortgageProperty,
    canRedeem,
    redeemProperty,
    sellProperty,
    buyProperty,
    awardProperty,
    buildHouse,
    movePlayer,
    teleportToStart,
    sendToJail,
    autoRaise,
    settleDebt,
    declareBankrupt,
    netWorth,
    totalValue,
    ranking,
    advanceTurn,
    checkGameOver,
    drawCard,
    returnJailCard,
    aiWantsBuy,
    aiBuildChoice,
    aiAuctionValue,
    aiJailChoice,
    aiRedeemChoice,
    tradeTileValid,
    canTrade,
    executeTrade,
    tradeTileValue,
    aiEvaluateTrade,
    serialize,
    deserialize
  };
})();
