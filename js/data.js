/* =========================================================
   RICH · 数据层
   棋盘 / 角色 / 地区 / 命运卡 / 新闻事件
   ========================================================= */
window.RICH_DATA = (function () {
  'use strict';

  const CONFIG = {
    startCash: 15000,
    passStart: 3000,
    jailFine: 1500,
    maxHouses: 4,
    startBonus: 1000,
    sellRate: 0.5,
    buildRate: 0.4,
    mortgageRate: 0.5,
    redeemRate: 1.1,
    auctionMin: 50
  };

  const SLOGAN = '掷出野望 · 买下整座城';

  const DISTRICTS = {
    jade:    { name: '翡翠区', color: '#2f9e74', deep: '#1a6249' },
    rose:    { name: '玫瑰区', color: '#b8435c', deep: '#7d2a3c' },
    amber:   { name: '琥珀区', color: '#c4893a', deep: '#8a5a1e' },
    azure:   { name: '天青区', color: '#3f7fb3', deep: '#26577d' },
    violet:  { name: '紫檀区', color: '#8763a8', deep: '#553a70' },
    crimson: { name: '丹霞区', color: '#b04a3f', deep: '#762b25' },
    gold:    { name: '鎏金区', color: '#d9a441', deep: '#9c7430' },
    ink:     { name: '玄墨区', color: '#4a5568', deep: '#2d3748' }
  };

  /* ---------------- 角色立绘 ---------------- */
  const CHARACTERS = {
    jin: {
      id: 'jin',
      name: '金先生',
      title: '鎏金地产掌门人',
      color: '#d9a441',
      quote: '这城里的每一块砖，都该有我的名字。',
      svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="jin-bg" cx="50%" cy="30%" r="80%">
            <stop offset="0%" stop-color="#3d5f4c"/><stop offset="100%" stop-color="#0b211a"/>
          </radialGradient>
          <linearGradient id="jin-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fbeec4"/><stop offset="48%" stop-color="#d9ad5f"/><stop offset="100%" stop-color="#9c7430"/>
          </linearGradient>
          <radialGradient id="jin-skin" cx="38%" cy="30%" r="80%">
            <stop offset="0%" stop-color="#ffe3c6"/><stop offset="72%" stop-color="#f0c39b"/><stop offset="100%" stop-color="#d8a578"/>
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="58" fill="url(#jin-bg)"/>
        <g opacity=".2" stroke="#f0d79a" stroke-width=".8">
          <path d="M60 4v112M4 60h112M20 20l80 80M100 20l-80 80"/>
        </g>
        <circle cx="60" cy="60" r="52" fill="none" stroke="#f0d79a" stroke-opacity=".32"/>
        <path d="M17 118c2-19 19-30 43-30s41 11 43 30z" fill="#123a2e"/>
        <path d="M46 90l14 28 14-28z" fill="#f7eeda"/>
        <path d="M60 93l7 9-7 16-7-16z" fill="url(#jin-gold)"/>
        <path d="M46 90l14 15-7 13-9-18z" fill="#0d2c22"/>
        <path d="M74 90L60 105l7 13 9-18z" fill="#0d2c22"/>
        <path d="M50 88l10 10 10-10" fill="none" stroke="#f7eeda" stroke-width="2"/>
        <path d="M52 72h16v14c0 6-16 6-16 0z" fill="#e3b088"/>
        <ellipse cx="60" cy="53" rx="26" ry="28" fill="url(#jin-skin)"/>
        <ellipse cx="34" cy="56" rx="4.5" ry="6.5" fill="#e9b78b"/>
        <ellipse cx="86" cy="56" rx="4.5" ry="6.5" fill="#e9b78b"/>
        <path d="M32 50c-2-19 12-31 29-31s30 12 27 31c-2-12-11-17-27-17s-26 5-29 17z" fill="#241a12"/>
        <path d="M37 39c5-9 13-13 23-13s19 4 24 12" fill="none" stroke="#c9a15c" stroke-width="1.1" opacity=".55"/>
        <path d="M44 47c3-2 7-2 10-.5" fill="none" stroke="#3a2a1b" stroke-width="2" stroke-linecap="round"/>
        <path d="M66 46.5c3-1.5 7-1.5 10 .5" fill="none" stroke="#3a2a1b" stroke-width="2" stroke-linecap="round"/>
        <ellipse cx="49" cy="55" rx="2.6" ry="3.2" fill="#241a12"/>
        <ellipse cx="71" cy="55" rx="2.6" ry="3.2" fill="#241a12"/>
        <circle cx="50" cy="54" r=".9" fill="#fff" opacity=".85"/>
        <circle cx="72" cy="54" r=".9" fill="#fff" opacity=".85"/>
        <path d="M60 56v6h4" fill="none" stroke="#c9905f" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M52 68c2.5-2 5-2 8 0 3-2 5.5-2 8 0" fill="none" stroke="#33241a" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M55 74c3 3 7 3 10 0" fill="none" stroke="#a8564a" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="71" cy="55" r="9.5" fill="rgba(240,215,154,.13)" stroke="#f0d79a" stroke-width="1.3"/>
        <path d="M80 62l9 11" stroke="#f0d79a" stroke-width="1.1" stroke-linecap="round"/>
        <circle cx="60" cy="98" r="2.2" fill="url(#jin-gold)"/>
        <ellipse cx="48" cy="34" rx="14" ry="6" fill="#fff" opacity=".07"/>
      </svg>`
    },

    mo: {
      id: 'mo',
      name: '墨小姐',
      title: '夜行资本操盘手',
      color: '#c05470',
      quote: '看不透的牌，才最值钱。',
      svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="mo-bg" cx="50%" cy="28%" r="82%">
            <stop offset="0%" stop-color="#5a2434"/><stop offset="100%" stop-color="#180b11"/>
          </radialGradient>
          <linearGradient id="mo-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fbeec4"/><stop offset="55%" stop-color="#d9ad5f"/><stop offset="100%" stop-color="#a3792f"/>
          </linearGradient>
          <linearGradient id="mo-skin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ffe9d8"/><stop offset="70%" stop-color="#f6cdb6"/><stop offset="100%" stop-color="#e7b49b"/>
          </linearGradient>
          <linearGradient id="mo-dress" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#3a1f2b"/><stop offset="100%" stop-color="#150a10"/>
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="58" fill="url(#mo-bg)"/>
        <g opacity=".18" stroke="#f3c7d2" stroke-width=".8">
          <path d="M60 4v112M4 60h112M20 20l80 80M100 20l-80 80"/>
        </g>
        <circle cx="60" cy="60" r="52" fill="none" stroke="#f3c7d2" stroke-opacity=".3"/>
        <path d="M22 118c2-20 18-31 38-31s36 11 38 31z" fill="url(#mo-dress)"/>
        <path d="M45 91c4 10 10 17 15 27 5-10 11-17 15-27-9 4-21 4-30 0z" fill="#241119"/>
        <path d="M60 96c-3 4-5 8-6 13" fill="none" stroke="#c9a15c" stroke-width=".9" opacity=".45"/>
        <path d="M36 55c-3-25 10-39 24-39s27 14 24 39c-1 9-3 15-5 19H41c-2-4-4-10-5-19z" fill="#1d1016"/>
        <circle cx="60" cy="15" r="10.5" fill="#1d1016"/>
        <path d="M51 13c4-3 14-3 18 0" fill="none" stroke="#3a2030" stroke-width="1.2"/>
        <rect x="64" y="6" width="14" height="3" rx="1.5" fill="url(#mo-gold)" transform="rotate(24 64 6)"/>
        <path d="M52 72h16v13c0 6-16 6-16 0z" fill="#e8b79c"/>
        <ellipse cx="60" cy="54" rx="24" ry="27" fill="url(#mo-skin)"/>
        <ellipse cx="35" cy="57" rx="4" ry="6" fill="#eec2a7"/>
        <ellipse cx="85" cy="57" rx="4" ry="6" fill="#eec2a7"/>
        <path d="M36 47c2-15 11-24 24-24s22 9 24 24c-5-10-13-14-24-14s-19 4-24 14z" fill="#211219"/>
        <path d="M37 44c-2 10-1 20 3 28-6-3-9-11-9-19 0-4 3-7 6-9z" fill="#1d1016"/>
        <path d="M83 44c2 10 1 20-3 28 6-3 9-11 9-19 0-4-3-7-6-9z" fill="#1d1016"/>
        <path d="M45 48c3-1.5 6-1.5 9-.3" fill="none" stroke="#3a2428" stroke-width="1.7" stroke-linecap="round"/>
        <path d="M66 47.7c3-1.2 6-1.2 9 .3" fill="none" stroke="#3a2428" stroke-width="1.7" stroke-linecap="round"/>
        <path d="M45 55c2.5-3 6-3 8.5 0-2.5 3-6 3-8.5 0z" fill="#241016"/>
        <path d="M66.5 55c2.5-3 6-3 8.5 0-2.5 3-6 3-8.5 0z" fill="#241016"/>
        <circle cx="49.5" cy="55" r="1.4" fill="#f6e2ae"/>
        <circle cx="71" cy="55" r="1.4" fill="#f6e2ae"/>
        <path d="M47 51c1.5-1.5 4-2 6-1" fill="none" stroke="#3a2428" stroke-width="1" stroke-linecap="round"/>
        <path d="M67 50c2-1 4.5-.5 6 1" fill="none" stroke="#3a2428" stroke-width="1" stroke-linecap="round"/>
        <path d="M60 58v5h3" fill="none" stroke="#d09a7f" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M55 69c2 1.5 3.5 2 5 2s3-.5 5-2c-1.5 4-8 4-10 0z" fill="#b23c4e"/>
        <path d="M56 69.5c2.5 1 5.5 1 8 0" fill="none" stroke="#8e2a3a" stroke-width=".8"/>
        <circle cx="35" cy="64" r="2.2" fill="#f6e8d8"/>
        <circle cx="85" cy="64" r="2.2" fill="#f6e8d8"/>
        <path d="M40 94l6 18M80 94l-6 18" stroke="#c9a15c" stroke-width="1" opacity=".5"/>
        <circle cx="60" cy="104" r="2" fill="url(#mo-gold)"/>
        <ellipse cx="48" cy="35" rx="12" ry="5" fill="#fff" opacity=".06"/>
      </svg>`
    },

    fu: {
      id: 'fu',
      name: '阿福',
      title: '锦鲤附体小财迷',
      color: '#4f9e6f',
      quote: '运气这种东西，我从来不带怕的。',
      svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="fu-bg" cx="50%" cy="28%" r="82%">
            <stop offset="0%" stop-color="#2c5a45"/><stop offset="100%" stop-color="#071c14"/>
          </radialGradient>
          <linearGradient id="fu-hat" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#e0913f"/><stop offset="100%" stop-color="#a85f22"/>
          </linearGradient>
          <radialGradient id="fu-skin" cx="40%" cy="32%" r="78%">
            <stop offset="0%" stop-color="#ffe6cb"/><stop offset="72%" stop-color="#f5c9a4"/><stop offset="100%" stop-color="#e0ac82"/>
          </radialGradient>
          <linearGradient id="fu-coat" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2d7a58"/><stop offset="100%" stop-color="#124433"/>
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="58" fill="url(#fu-bg)"/>
        <g opacity=".18" stroke="#d8f0e0" stroke-width=".8">
          <path d="M60 4v112M4 60h112M20 20l80 80M100 20l-80 80"/>
        </g>
        <circle cx="60" cy="60" r="52" fill="none" stroke="#d8f0e0" stroke-opacity=".28"/>
        <path d="M20 118c2-19 18-30 40-30s38 11 40 30z" fill="url(#fu-coat)"/>
        <path d="M42 92c6 6 12 9 18 9s12-3 18-9" fill="none" stroke="#0e3527" stroke-width="2"/>
        <path d="M44 92c4 8 9 13 16 13s12-5 16-13z" fill="url(#fu-hat)"/>
        <path d="M44 96c5 3 11 4 16 4s11-1 16-4" fill="none" stroke="#7d4517" stroke-width="1"/>
        <path d="M53 74h14v14c0 5-14 5-14 0z" fill="#e7b58f"/>
        <ellipse cx="60" cy="56" rx="28" ry="27" fill="url(#fu-skin)"/>
        <ellipse cx="32" cy="59" rx="4.5" ry="6" fill="#eec09b"/>
        <ellipse cx="88" cy="59" rx="4.5" ry="6" fill="#eec09b"/>
        <path d="M32 50c0-19 12-30 28-30s28 11 28 30c0 2-.3 4-.8 5.5C85 44 74 40 60 40s-25 4-27.2 15.5C32.3 54 32 52 32 50z" fill="url(#fu-hat)"/>
        <path d="M30 50c1 5 3 7 7 7h46c4 0 6-2 7-7z" fill="#c97a2e"/>
        <circle cx="60" cy="16" r="7" fill="#f3d9a4"/>
        <path d="M57 14c2-1 4-1 6 0" fill="none" stroke="#c9a15c" stroke-width="1"/>
        <path d="M38 47c4-3 9-4 13-2" fill="none" stroke="#7a4618" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M69 45c4-2 9-1 13 2" fill="none" stroke="#7a4618" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="48" cy="58" r="8.6" fill="rgba(255,252,240,.35)" stroke="#6b4a1c" stroke-width="1.8"/>
        <circle cx="72" cy="58" r="8.6" fill="rgba(255,252,240,.35)" stroke="#6b4a1c" stroke-width="1.8"/>
        <path d="M56.6 58h6.8" stroke="#6b4a1c" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M39.4 58l-4.4-1" stroke="#6b4a1c" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M80.6 58l4.4-1" stroke="#6b4a1c" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M44.5 57c2-2.5 5-2.5 7 0" fill="none" stroke="#2c1a10" stroke-width="2" stroke-linecap="round"/>
        <path d="M68.5 57c2-2.5 5-2.5 7 0" fill="none" stroke="#2c1a10" stroke-width="2" stroke-linecap="round"/>
        <circle cx="42" cy="67" r="1" fill="#dd9a72"/><circle cx="47" cy="69" r=".9" fill="#dd9a72"/>
        <circle cx="78" cy="67" r="1" fill="#dd9a72"/><circle cx="73" cy="69" r=".9" fill="#dd9a72"/>
        <path d="M60 61v4h3" fill="none" stroke="#d49c76" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M53 72c2.5 3 4.5 4 7 4s4.5-1 7-4" fill="none" stroke="#a8574a" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="60" cy="102" r="2" fill="#f3d9a4"/>
      </svg>`
    },

    zero: {
      id: 'zero',
      name: '零号',
      title: '量子算力管家',
      color: '#4a90c8',
      quote: '计算完毕：你有 87% 的概率破产。',
      svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="zero-bg" cx="50%" cy="28%" r="82%">
            <stop offset="0%" stop-color="#1f4a63"/><stop offset="100%" stop-color="#06141d"/>
          </radialGradient>
          <linearGradient id="zero-metal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#e8eef2"/><stop offset="45%" stop-color="#a9bcc8"/><stop offset="100%" stop-color="#61788a"/>
          </linearGradient>
          <linearGradient id="zero-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fbeec4"/><stop offset="55%" stop-color="#d9ad5f"/><stop offset="100%" stop-color="#a3792f"/>
          </linearGradient>
          <linearGradient id="zero-visor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0d2b33"/><stop offset="100%" stop-color="#061820"/>
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="58" fill="url(#zero-bg)"/>
        <g opacity=".2" stroke="#9fe0ef" stroke-width=".8">
          <path d="M60 4v112M4 60h112M20 20l80 80M100 20l-80 80"/>
        </g>
        <circle cx="60" cy="60" r="52" fill="none" stroke="#9fe0ef" stroke-opacity=".3"/>
        <path d="M60 22v-8" stroke="url(#zero-metal)" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="60" cy="11" r="4.4" fill="url(#zero-gold)"/>
        <circle cx="60" cy="11" r="7" fill="none" stroke="#9fe0ef" stroke-opacity=".35"/>
        <path d="M24 118c2-18 17-29 36-29s34 11 36 29z" fill="url(#zero-metal)"/>
        <path d="M40 96h40v10H40z" fill="#7c93a3" opacity=".5"/>
        <path d="M52 92h16v10H52z" fill="#5d7383"/>
        <rect x="30" y="30" width="60" height="48" rx="16" fill="url(#zero-metal)" stroke="#dce6ec" stroke-width="1"/>
        <rect x="36" y="42" width="48" height="22" rx="11" fill="url(#zero-visor)"/>
        <circle cx="49" cy="53" r="4.6" fill="#7ef0d8"/>
        <circle cx="71" cy="53" r="4.6" fill="#7ef0d8"/>
        <circle cx="49" cy="53" r="7.5" fill="#7ef0d8" opacity=".16"/>
        <circle cx="71" cy="53" r="7.5" fill="#7ef0d8" opacity=".16"/>
        <path d="M55 58c2-1.5 8-1.5 10 0" fill="none" stroke="#7ef0d8" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M30 46h-5M30 58h-5M90 46h5M90 58h5" stroke="url(#zero-gold)" stroke-width="2.4" stroke-linecap="round"/>
        <rect x="57" y="74" width="6" height="5" rx="1.5" fill="#5d7383"/>
        <path d="M60 98l7 7-7 7-7-7z" fill="url(#zero-gold)"/>
        <text x="60" y="107.5" text-anchor="middle" font-family="Georgia,serif" font-size="7" fill="#3a2a0c" font-weight="bold">R</text>
        <path d="M35 36c3-4 8-6 13-6" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="60" cy="104" r="1.6" fill="#7ef0d8" opacity=".7"/>
      </svg>`
    }
  };

  const CHARACTER_ORDER = ['jin', 'mo', 'fu', 'zero'];

  /* ---------------- 棋盘 ---------------- */
  const BOARD = [
    { id: 0,  type: 'start',    name: '起点',     corner: true, edge: 'corner', desc: '经过或停留可领取 ¥3000 薪水' },
    { id: 1,  type: 'property', name: '铜锣湾',   edge: 'bottom', district: 'jade',    price: 500,  seal: '湾' },
    { id: 2,  type: 'news',     name: '新闻',     edge: 'bottom', desc: '一条全城新闻，影响所有玩家' },
    { id: 3,  type: 'property', name: '旺角',     edge: 'bottom', district: 'jade',    price: 600,  seal: '角' },
    { id: 4,  type: 'tax',      name: '税务局',   edge: 'bottom', amount: 500, mode: 'income', desc: '缴纳固定税额，或按总资产 10% 缴纳，款项汇入免费停车奖池' },
    { id: 5,  type: 'railroad', name: '港铁',     edge: 'bottom', price: 2000, seal: '铁', desc: '铁路站：持有越多，过路费越高' },
    { id: 6,  type: 'property', name: '中环',     edge: 'bottom', district: 'rose',    price: 900,  seal: '环' },
    { id: 7,  type: 'chance',   name: '命运',     edge: 'bottom', desc: '抽一张命运卡，听天由命' },
    { id: 8,  type: 'property', name: '外滩',     edge: 'bottom', district: 'rose',    price: 1000, seal: '滩' },
    { id: 9,  type: 'property', name: '南京路',   edge: 'bottom', district: 'rose',    price: 1100, seal: '路' },
    { id: 10, type: 'jail',     name: '探监处',   corner: true, edge: 'corner', desc: '路过看看，别住进来' },
    { id: 11, type: 'property', name: '陆家嘴',   edge: 'left',   district: 'amber',   price: 1300, seal: '嘴' },
    { id: 12, type: 'utility',  name: '电力公司', edge: 'left',   price: 1500, seal: '电', desc: '公用事业：租金为骰子点数 ×400，持有两家时 ×1000' },
    { id: 13, type: 'property', name: '静安寺',   edge: 'left',   district: 'amber',   price: 1400, seal: '寺' },
    { id: 14, type: 'property', name: '曾厝垵',   edge: 'left',   district: 'amber',   price: 1500, seal: '厝' },
    { id: 15, type: 'railroad', name: '城际铁路', edge: 'left',   price: 2000, seal: '城', desc: '铁路站：持有越多，过路费越高' },
    { id: 16, type: 'property', name: '西湖',     edge: 'top',    district: 'azure',   price: 1700, seal: '湖' },
    { id: 17, type: 'news',     name: '新闻',     edge: 'top',    desc: '一条全城新闻，影响所有玩家' },
    { id: 18, type: 'property', name: '钱塘江',   edge: 'top',    district: 'azure',   price: 1800, seal: '江' },
    { id: 19, type: 'property', name: '鼓浪屿',   edge: 'top',    district: 'azure',   price: 1900, seal: '屿' },
    { id: 20, type: 'free',     name: '免费停车', corner: true, edge: 'corner', desc: '拿走奖池里的全部现金' },
    { id: 21, type: 'property', name: '太古里',   edge: 'right',  district: 'violet',  price: 2100, seal: '里' },
    { id: 22, type: 'chance',   name: '命运',     edge: 'right',  desc: '抽一张命运卡，听天由命' },
    { id: 23, type: 'property', name: '春熙路',   edge: 'right',  district: 'violet',  price: 2200, seal: '熙' },
    { id: 24, type: 'property', name: '宽窄巷',   edge: 'right',  district: 'violet',  price: 2300, seal: '巷' },
    { id: 25, type: 'railroad', name: '高铁',     edge: 'right',  price: 2000, seal: '高', desc: '铁路站：持有越多，过路费越高' },
    { id: 26, type: 'property', name: '后海',     edge: 'right',  district: 'crimson', price: 2500, seal: '海' },
    { id: 27, type: 'property', name: '三里屯',   edge: 'right',  district: 'crimson', price: 2600, seal: '屯' },
    { id: 28, type: 'utility',  name: '自来水厂', edge: 'right',  price: 1500, seal: '水', desc: '公用事业：租金为骰子点数 ×400，持有两家时 ×1000' },
    { id: 29, type: 'property', name: '长安街',   edge: 'right',  district: 'crimson', price: 2700, seal: '安' },
    { id: 30, type: 'gotojail', name: '入狱',     corner: true, edge: 'corner', desc: '立刻移入监狱，不发薪水' },
    { id: 31, type: 'property', name: '王府井',   edge: 'right',  district: 'gold',    price: 2900, seal: '井' },
    { id: 32, type: 'property', name: '金融街',   edge: 'right',  district: 'gold',    price: 3000, seal: '金' },
    { id: 33, type: 'news',     name: '新闻',     edge: 'right',  desc: '一条全城新闻，影响所有玩家' },
    { id: 34, type: 'property', name: '中关村',   edge: 'right',  district: 'gold',    price: 3100, seal: '关' },
    { id: 35, type: 'railroad', name: '机场快线', edge: 'right',  price: 2000, seal: '机', desc: '铁路站：持有越多，过路费越高' },
    { id: 36, type: 'chance',   name: '命运',     edge: 'right',  desc: '抽一张命运卡，听天由命' },
    { id: 37, type: 'property', name: '香山',     edge: 'right',  district: 'ink',     price: 3600, seal: '香' },
    { id: 38, type: 'tax',      name: '城市维护费', edge: 'right', amount: 1000, desc: '缴纳 ¥1000，款项汇入免费停车奖池' },
    { id: 39, type: 'property', name: '雁栖湖',   edge: 'right',  district: 'ink',     price: 4000, seal: '雁' }
  ];

  const JAIL_INDEX = 10;
  const GOTOJAIL_INDEX = 30;

  /* ---------------- 命运卡 ---------------- */
  const CHANCE_CARDS = [
    { title: '彩票开奖', text: '你随手买的彩票中了大奖，税后到手 ¥2000。', effect: { money: 2000 }, tone: 'good' },
    { title: '股市高歌', text: '科技股一路狂飙，你的账户水涨船高，进账 ¥1500。', effect: { money: 1500 }, tone: 'good' },
    { title: '豪宅税单', text: '税务局寄来一封你不想拆的信，缴纳 ¥1000。', effect: { money: -1000 }, tone: 'bad' },
    { title: '超速罚单', text: '跑车很爽，罚单很痛，缴纳 ¥600。', effect: { money: -600 }, tone: 'bad' },
    { title: '顺风快车', text: '搭上顺风车，向前疾驰三格。', effect: { move: 3 }, tone: 'good' },
    { title: '导航失灵', text: '导航把你带进了死胡同，后退两格。', effect: { move: -2 }, tone: 'bad' },
    { title: '私人医生', text: '一场小病，医药费 ¥1200。身体才是本钱。', effect: { money: -1200 }, tone: 'bad' },
    { title: '慈善晚宴', text: '你在晚宴上慷慨致辞，每位对手向你献上 ¥500 敬意。', effect: { collectEach: 500 }, tone: 'good' },
    { title: '东窗事发', text: '有人举报了你的避税手法，去监狱冷静一下。', effect: { jail: true }, tone: 'bad' },
    { title: '回到起点', text: '你被请回起点重新出发，顺便领一份薪水。', effect: { toStart: true }, tone: 'neutral' },
    { title: '出狱许可证', text: '一位神秘朋友送来一张免罪符，留着关键时刻用。', effect: { jailCard: true }, tone: 'good' },
    { title: '旧仓库拆迁', text: '你遗忘多年的旧仓库被高价收走，入账 ¥2400。', effect: { money: 2400 }, tone: 'good' },
    { title: '顺路搭车', text: '一位铁路大亨邀你同行，前往最近的铁路站；若是他人产业，需支付双倍过路费。', effect: { nearestRailroad: true, doubleRent: true }, tone: 'neutral' },
    { title: '公用事业巡检', text: '你被派去巡检最近的公用事业，落地后按骰点结算租金。', effect: { nearestUtility: true }, tone: 'neutral' },
    { title: '城市维修基金', text: '名下每级建筑需缴纳 ¥150 维修费。', effect: { payPerHouse: 150 }, tone: 'bad' },
    { title: '专车直达', text: '朋友的专车把你直接送到免费停车场。', effect: { moveToTile: 20 }, tone: 'neutral' }
  ];

  /* ---------------- 新闻事件 ---------------- */
  const NEWS_CARDS = [
    { title: '经济繁荣', text: '全城消费升温，每位玩家收入 ¥800。', effect: { allMoney: 800 }, tone: 'good' },
    { title: '市场回调', text: '泡沫破裂，每位玩家损失 ¥500。', effect: { allMoney: -500 }, tone: 'bad' },
    { title: '房产税改革', text: '有房一族按每处地产缴纳 ¥120 税费。', effect: { perProperty: -120 }, tone: 'bad' },
    { title: '城市庆典', text: '市长向免费停车奖池注入 ¥1500。', effect: { pool: 1500 }, tone: 'neutral' },
    { title: '神秘富豪', text: '一位匿名富豪随机资助了一位玩家 ¥3000。', effect: { random: 3000 }, tone: 'good' },
    { title: '扶贫计划', text: '资产最少的玩家获得 ¥1800 补贴。', effect: { poorest: 1800 }, tone: 'neutral' },
    { title: '基建狂潮', text: '城市大兴土木，每位玩家按建筑每级缴纳 ¥100 维护费。', effect: { payPerHouse: 100 }, tone: 'bad' },
    { title: '股市分红', text: '上市公司集体派息，每位玩家获得 ¥600。', effect: { allMoney: 600 }, tone: 'good' },
    { title: '地价评估', text: '资产最少的玩家获得 ¥2000 估值补贴。', effect: { poorest: 2000 }, tone: 'neutral' },
    { title: '城市规划', text: '政府向免费停车奖池注入 ¥2000。', effect: { pool: 2000 }, tone: 'neutral' },
    { title: '通胀压力', text: '物价上涨，每位玩家支出 ¥400。', effect: { allMoney: -400 }, tone: 'bad' },
    { title: '旅游旺季', text: '游客涌入，抽卡者向每位对手收取 ¥300。', effect: { collectEach: 300 }, tone: 'good' },
    { title: '慈善义卖', text: '全城义卖，每位玩家向奖池捐出 ¥300。', effect: { allMoney: -300 }, tone: 'neutral' },
    { title: '富豪榜', text: '一位匿名富豪随机资助一位玩家 ¥2500。', effect: { random: 2500 }, tone: 'good' },
    { title: '利息上调', text: '银行加息，有地一族每处地产缴纳 ¥100。', effect: { perProperty: -100 }, tone: 'bad' },
    { title: '城市嘉年华', text: '全城狂欢，每位玩家获得 ¥500。', effect: { allMoney: 500 }, tone: 'good' }
  ];

  /* =========================================================
     地图扩展：东京 · 失落三十年（1989 — 2026）
     40 格结构：22 处地产 + 4 条铁路 + 2 家公用事业
     ========================================================= */

  const TOKYO_DISTRICTS = {
    shitamachi: { name: '东部下町', color: '#2f9e74', deep: '#1a6249' },
    nishi:       { name: '西部住宅', color: '#6b7fb3', deep: '#3e4f73' },
    takyu:       { name: '高级住宅', color: '#c4893a', deep: '#8a5a1e' },
    fukutoshin:  { name: '三大副都心', color: '#b8435c', deep: '#7d2a3c' },
    tobu:        { name: '东部再开发', color: '#3f7fb3', deep: '#26577d' },
    toshin:      { name: '都心金融', color: '#d9a441', deep: '#9c7430' },
    bay:         { name: '湾岸新区', color: '#3f8f9e', deep: '#1f5b66' },
    yamanote:    { name: '山手核心', color: '#8a5a9e', deep: '#553070' }
  };

  const TOKYO_BOARD = [
    { id: 0,  type: 'start',    name: '起点',       corner: true, edge: 'corner', desc: '1989 年末日经站上 38915 点，泡沫顶点。经过或停留可领取薪水。' },
    { id: 1,  type: 'property', name: '足立区',     edge: 'bottom', district: 'shitamachi', price: 600,  seal: '足' },
    { id: 2,  type: 'news',     name: '新闻',       edge: 'bottom', desc: '一条全城新闻，影响所有玩家' },
    { id: 3,  type: 'property', name: '葛饰区',     edge: 'bottom', district: 'shitamachi', price: 700,  seal: '葛' },
    { id: 4,  type: 'tax',      name: '固定资产税', edge: 'bottom', amount: 500, mode: 'income', desc: '缴纳固定税额，或按总资产 10% 缴纳，款项汇入免费停车奖池' },
    { id: 5,  type: 'railroad', name: '山手线',     edge: 'bottom', price: 2000, seal: '山', desc: '铁路站：持有越多，过路费越高' },
    { id: 6,  type: 'property', name: '中野',       edge: 'bottom', district: 'nishi',       price: 900,  seal: '中' },
    { id: 7,  type: 'chance',   name: '命运',       edge: 'bottom', desc: '抽一张命运卡，听天由命' },
    { id: 8,  type: 'property', name: '板桥',       edge: 'bottom', district: 'nishi',       price: 1000, seal: '板' },
    { id: 9,  type: 'property', name: '练马',       edge: 'bottom', district: 'nishi',       price: 1100, seal: '練' },
    { id: 10, type: 'jail',     name: '探监处',     corner: true, edge: 'corner', desc: '90 年代不良债清理的缩影，路过看看' },
    { id: 11, type: 'property', name: '世田谷',     edge: 'left',   district: 'takyu',       price: 1300, seal: '世' },
    { id: 12, type: 'utility',  name: '东京电力',   edge: 'left',   price: 1500, seal: '电', desc: '公用事业：租金为骰子点数 ×400，持有两家时 ×1000' },
    { id: 13, type: 'property', name: '目黑',       edge: 'left',   district: 'takyu',       price: 1400, seal: '目' },
    { id: 14, type: 'property', name: '二子玉川',   edge: 'left',   district: 'takyu',       price: 1500, seal: '二' },
    { id: 15, type: 'railroad', name: '京滨东北线', edge: 'left',   price: 2000, seal: '京', desc: '铁路站：持有越多，过路费越高' },
    { id: 16, type: 'property', name: '新宿',       edge: 'top',    district: 'fukutoshin',  price: 1700, seal: '新' },
    { id: 17, type: 'news',     name: '新闻',       edge: 'top',    desc: '一条全城新闻，影响所有玩家' },
    { id: 18, type: 'property', name: '池袋',       edge: 'top',    district: 'fukutoshin',  price: 1800, seal: '池' },
    { id: 19, type: 'property', name: '涩谷',       edge: 'top',    district: 'fukutoshin',  price: 1900, seal: '渋' },
    { id: 20, type: 'free',     name: '免费停车',   corner: true, edge: 'corner', desc: '零利率年代的休眠存款，停在这里拿走奖池全部现金' },
    { id: 21, type: 'property', name: '上野',       edge: 'right',  district: 'tobu',        price: 2100, seal: '上' },
    { id: 22, type: 'chance',   name: '命运',       edge: 'right',  desc: '抽一张命运卡，听天由命' },
    { id: 23, type: 'property', name: '浅草',       edge: 'right',  district: 'tobu',        price: 2200, seal: '浅' },
    { id: 24, type: 'property', name: '秋叶原',     edge: 'right',  district: 'tobu',        price: 2300, seal: '秋' },
    { id: 25, type: 'railroad', name: '总武线',     edge: 'right',  price: 2000, seal: '总', desc: '铁路站：持有越多，过路费越高' },
    { id: 26, type: 'property', name: '银座',       edge: 'right',  district: 'toshin',      price: 2500, seal: '銀' },
    { id: 27, type: 'property', name: '丸之内',     edge: 'right',  district: 'toshin',      price: 2600, seal: '丸' },
    { id: 28, type: 'utility',  name: '东京水道',   edge: 'right',  price: 1500, seal: '水', desc: '公用事业：租金为骰子点数 ×400，持有两家时 ×1000' },
    { id: 29, type: 'property', name: '日本桥',     edge: 'right',  district: 'toshin',      price: 2700, seal: '橋' },
    { id: 30, type: 'gotojail', name: '入狱',       corner: true, edge: 'corner', desc: '企业破产整顿，立刻移入监狱，不发薪水' },
    { id: 31, type: 'property', name: '台场',       edge: 'right',  district: 'bay',         price: 2900, seal: '台' },
    { id: 32, type: 'property', name: '丰洲',       edge: 'right',  district: 'bay',         price: 3000, seal: '豊' },
    { id: 33, type: 'news',     name: '新闻',       edge: 'right',  desc: '一条全城新闻，影响所有玩家' },
    { id: 34, type: 'property', name: '晴海',       edge: 'right',  district: 'bay',         price: 3100, seal: '晴' },
    { id: 35, type: 'railroad', name: '临海线',     edge: 'right',  price: 2000, seal: '臨', desc: '铁路站：持有越多，过路费越高' },
    { id: 36, type: 'chance',   name: '命运',       edge: 'right',  desc: '抽一张命运卡，听天由命' },
    { id: 37, type: 'property', name: '六本木',     edge: 'right',  district: 'yamanote',    price: 3600, seal: '六' },
    { id: 38, type: 'tax',      name: '都市计划税', edge: 'right',  amount: 1000, desc: '缴纳 ¥1000，款项汇入免费停车奖池' },
    { id: 39, type: 'property', name: '麻布台',     edge: 'right',  district: 'yamanote',    price: 4000, seal: '麻' }
  ];

  const TOKYO_CHANCE_CARDS = [
    { title: '总量规制', text: '1990 年大藏省限制房地产贷款，地价应声下跌，损失 ¥1000。', effect: { money: -1000 }, tone: 'bad' },
    { title: '日银加息', text: '央行连续加息，你的融资成本上升，缴纳 ¥600。', effect: { money: -600 }, tone: 'bad' },
    { title: '不良债权', text: '银行催讨不良债权，补缴 ¥1200。', effect: { money: -1200 }, tone: 'bad' },
    { title: '雷曼冲击', text: '2008 年金融危机引爆，资产减值 ¥1500。', effect: { money: -1500 }, tone: 'bad' },
    { title: '东日本大震灾', text: '2011 年 3·11 大地震冲击经济，灾后支出 ¥1000。', effect: { money: -1000 }, tone: 'bad' },
    { title: '企业破产', text: '资金链断裂，你被请去配合调查，去监狱冷静一下。', effect: { jail: true }, tone: 'bad' },
    { title: '安倍经济学', text: '三支箭落地，股市与地价回升，进账 ¥1500。', effect: { money: 1500 }, tone: 'good' },
    { title: '黑田火箭炮', text: '央行空前宽松，资产价格水涨船高，到手 ¥2000。', effect: { money: 2000 }, tone: 'good' },
    { title: '东京奥运', text: '2021 奥运带动再开发与旅游，进账 ¥1800。', effect: { money: 1800 }, tone: 'good' },
    { title: '入境游热潮', text: '访日游客激增，你抛出早年囤积的资产，每位对手献上 ¥500 敬意。', effect: { collectEach: 500 }, tone: 'good' },
    { title: '日经新高', text: '指数刷新历史高位，市场情绪高涨，向前疾驰三格。', effect: { move: 3 }, tone: 'good' },
    { title: '政策逆转', text: '2024 年央行终结负利率，市场剧烈震荡，后退两格。', effect: { move: -2 }, tone: 'bad' },
    { title: '央行援手', text: '央行向你伸出援手，送来一张免罪符，留着关键时刻用。', effect: { jailCard: true }, tone: 'good' },
    { title: '新干线直达', text: '你搭上新干线前往最近的铁路站；若是他人产业，需支付双倍过路费。', effect: { nearestRailroad: true, doubleRent: true }, tone: 'neutral' },
    { title: '电力不足', text: '你被派去最近的公用事业处理供电问题，落地后按骰点结算租金。', effect: { nearestUtility: true }, tone: 'neutral' },
    { title: '大楼检修', text: '名下每级建筑需缴纳 ¥150 检修费。', effect: { payPerHouse: 150 }, tone: 'bad' }
  ];

  const TOKYO_NEWS_CARDS = [
    { title: '泡沫破裂', text: '1991 年地价泡沫破裂，每位玩家资产减值 ¥500。', effect: { allMoney: -500 }, tone: 'bad' },
    { title: '量化宽松', text: '央行启动量化宽松，市场流动性注入，每位玩家收入 ¥800。', effect: { allMoney: 800 }, tone: 'good' },
    { title: '固定资产税改革', text: '有房一族按每处地产缴纳 ¥120 税费。', effect: { perProperty: -120 }, tone: 'bad' },
    { title: '申奥成功', text: '2013 年东京申奥成功，政府向免费停车奖池注入 ¥1500。', effect: { pool: 1500 }, tone: 'neutral' },
    { title: '神秘买家', text: '一位匿名海外买家随机收购了一处资产，随机玩家获得 ¥3000。', effect: { random: 3000 }, tone: 'good' },
    { title: '地方创生', text: '地方创生补贴，资产最少的玩家获得 ¥1800。', effect: { poorest: 1800 }, tone: 'neutral' },
    { title: '地价公示', text: '地价公示，有地一族每处地产缴纳 ¥100。', effect: { perProperty: -100 }, tone: 'bad' },
    { title: '泡沫余温', text: '资产价格短暂回升，每位玩家获得 ¥600。', effect: { allMoney: 600 }, tone: 'good' },
    { title: '失去的十年', text: '经济长期停滞，每位玩家损失 ¥400。', effect: { allMoney: -400 }, tone: 'bad' },
    { title: '公共事业投资', text: '政府向免费停车奖池注入 ¥2000。', effect: { pool: 2000 }, tone: 'neutral' },
    { title: '观光立国', text: '访日游客回升，抽卡者向每位对手收取 ¥300。', effect: { collectEach: 300 }, tone: 'good' },
    { title: '地方振兴债', text: '资产最少的玩家获得 ¥2000 振兴补贴。', effect: { poorest: 2000 }, tone: 'neutral' },
    { title: '匿名财团', text: '匿名财团随机资助一位玩家 ¥2500。', effect: { random: 2500 }, tone: 'good' },
    { title: '建筑维护', text: '名下每级建筑需缴纳 ¥100 维护费。', effect: { payPerHouse: 100 }, tone: 'bad' },
    { title: '消费税上调', text: '消费税上调，每位玩家向奖池支付 ¥300。', effect: { allMoney: -300 }, tone: 'bad' },
    { title: '城市更新', text: '再开发工程启动，每位玩家获得 ¥500。', effect: { allMoney: 500 }, tone: 'good' }
  ];

  const MAPS = {
    rich: {
      id: 'rich',
      name: '鎏金之城',
      subtitle: '经典地产复刻',
      slogan: SLOGAN,
      themeColor: '#d6ae63',
      districts: DISTRICTS,
      board: BOARD,
      chanceCards: CHANCE_CARDS,
      newsCards: NEWS_CARDS
    },
    tokyo: {
      id: 'tokyo',
      name: '东京 · 失落三十年',
      subtitle: '1989 — 2026',
      slogan: '泡沫破了又圆，地价沉了又浮',
      themeColor: '#c4893a',
      districts: TOKYO_DISTRICTS,
      board: TOKYO_BOARD,
      chanceCards: TOKYO_CHANCE_CARDS,
      newsCards: TOKYO_NEWS_CARDS
    }
  };

  let activeMapId = 'rich';
  const activeMap = () => MAPS[activeMapId] || MAPS.rich;

  const api = {
    CONFIG,
    CHARACTERS,
    CHARACTER_ORDER,
    MAPS,
    JAIL_INDEX,
    GOTOJAIL_INDEX,
    getMap: (id) => MAPS[id] || null,
    getActiveMapId: () => activeMapId,
    getActiveMap: () => activeMap(),
    setActiveMap: (id) => { if (MAPS[id]) activeMapId = id; }
  };

  const getterFields = {
    BOARD: 'board',
    DISTRICTS: 'districts',
    CHANCE_CARDS: 'chanceCards',
    NEWS_CARDS: 'newsCards',
    SLOGAN: 'slogan'
  };
  Object.keys(getterFields).forEach((key) => {
    const field = getterFields[key];
    Object.defineProperty(api, key, { get: () => activeMap()[field], configurable: true });
  });

  return api;
})();
