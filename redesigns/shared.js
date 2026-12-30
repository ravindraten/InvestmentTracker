/*
 * Shared data + logic for the three Investment Tracker redesign concepts.
 * The concepts are standalone prototypes: they never touch the live app's
 * Supabase project or its localStorage keys.
 */
(function () {
  'use strict';

  const CATEGORIES = {
    stocks: { label: 'Stocks', icon: 'trend' },
    mf: { label: 'Mutual funds', icon: 'layers' },
    gold: { label: 'Gold', icon: 'coin' },
    crypto: { label: 'Crypto', icon: 'hex' },
    savings: { label: 'Savings & FD', icon: 'bank' },
    epf: { label: 'EPF & NPS', icon: 'shield' },
    loan: { label: 'Money lent', icon: 'hand' },
    stamps: { label: 'Collectibles', icon: 'stamp' },
    silver: { label: 'Silver', icon: 'medal' },
    other: { label: 'Other', icon: 'box' }
  };

  const OWNERS = {
    ravi: { label: 'Ravindra', short: 'Ravindra', initial: 'R' },
    supriya: { label: 'Supriya', short: 'Supriya', initial: 'S' }
  };

  // Public demo data only (values from dummy_data.json) so prototypes and
  // screenshots never expose real portfolio holdings.
  const DEFAULT_STATE = {
    ravi: [
      { id: 'demo-r1', place: 'Test Trading 212', category: 'stocks', eur: 10000, inr: 0, notes: 'Demo · tech stocks' },
      { id: 'demo-r2', place: 'Test Coinbase', category: 'crypto', eur: 2000, inr: 0, notes: 'Demo · Bitcoin & Ethereum' },
      { id: 'demo-r3', place: 'Test NPS', category: 'epf', eur: 0, inr: 1000000, notes: 'Demo · National Pension System' },
      { id: 'demo-r4', place: 'Test GoldRepublic', category: 'gold', eur: 150, inr: 0, notes: 'Demo · 150 units gold' }
    ],
    supriya: [
      { id: 'demo-s1', place: 'Test HDFC NRO', category: 'savings', eur: 0, inr: 1200000, notes: 'Demo · savings account' },
      { id: 'demo-s2', place: 'Test Solid Gold', category: 'gold', eur: 100, inr: 0, notes: 'Demo · 100g solid gold' },
      { id: 'demo-s3', place: 'Test ABN AMRO', category: 'savings', eur: 3000, inr: 0, notes: 'Demo · Dutch savings' }
    ],
    lastUpdated: '2026-05-04T10:00:00.000Z',
    fxRate: 92.5,
    rates: { gold: 80, silver: 0.85 }
  };

  const memoryStore = {};

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function defaultState() {
    return clone(DEFAULT_STATE);
  }

  function normalizeState(raw) {
    const base = defaultState();
    if (!raw || typeof raw !== 'object') return base;
    const out = {
      ravi: Array.isArray(raw.ravi) ? raw.ravi : [],
      supriya: Array.isArray(raw.supriya) ? raw.supriya : [],
      lastUpdated: raw.lastUpdated || base.lastUpdated,
      fxRate: Number(raw.fxRate) > 0 ? Number(raw.fxRate) : base.fxRate,
      rates: {
        gold: Number(raw.rates && raw.rates.gold) > 0 ? Number(raw.rates.gold) : base.rates.gold,
        silver: Number(raw.rates && raw.rates.silver) > 0 ? Number(raw.rates.silver) : base.rates.silver
      }
    };
    ['ravi', 'supriya'].forEach(function (owner) {
      out[owner] = out[owner].filter(function (i) { return i && typeof i === 'object'; }).map(function (i) {
        const item = {
          id: String(i.id || uid()),
          place: String(i.place || 'Untitled'),
          category: CATEGORIES[i.category] ? i.category : 'other',
          eur: Number(i.eur) || 0,
          inr: Number(i.inr) || 0,
          notes: String(i.notes || '')
        };
        if (Number(i.grams) > 0) item.grams = Number(i.grams);
        return item;
      });
    });
    return out;
  }

  function load(concept) {
    const key = 'rs_concept_' + concept + '_v1';
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) return normalizeState(JSON.parse(raw));
    } catch (e) {
      if (memoryStore[key]) return normalizeState(memoryStore[key]);
    }
    return defaultState();
  }

  function save(concept, state) {
    const key = 'rs_concept_' + concept + '_v1';
    state.lastUpdated = new Date().toISOString();
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch (e) {
      memoryStore[key] = clone(state);
    }
    return state;
  }

  function reset(concept) {
    const key = 'rs_concept_' + concept + '_v1';
    try { window.localStorage.removeItem(key); } catch (e) { /* ignore */ }
    delete memoryStore[key];
    return defaultState();
  }

  function uid() {
    return Math.random().toString(36).slice(2, 9);
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  /* ── Value calculations (same rules as the live app) ─────────────── */

  function parseGrams(item) {
    if (Number(item.grams) > 0) return Number(item.grams);
    const src = (item.place || '') + ' ' + (item.notes || '');
    const patterns = [
      /(\d+(?:\.\d+)?)\s*g\b/i,
      /\((\d+(?:\.\d+)?)\)/,
      /(\d+(?:\.\d+)?)\s*units/i,
      /(\d+(?:\.\d+)?)\s*grams?/i,
      /\b(\d+(?:\.\d+)?)$/,
      /^(\d+(?:\.\d+)?)\b/
    ];
    for (let k = 0; k < patterns.length; k++) {
      const m = src.match(patterns[k]);
      if (m) return parseFloat(m[1]);
    }
    return 0;
  }

  function isMetal(item) {
    return item.category === 'gold' || item.category === 'silver';
  }

  function metalPrice(state, item) {
    return item.category === 'silver' ? Number(state.rates.silver) || 0 : Number(state.rates.gold) || 0;
  }

  function metalValue(state, item) {
    if (!isMetal(item)) return null;
    const grams = parseGrams(item);
    const price = metalPrice(state, item);
    return grams > 0 && price > 0 ? grams * price : null;
  }

  function eurVal(state, item) {
    if (isMetal(item)) {
      const mv = metalValue(state, item);
      return mv !== null ? mv : (Number(item.eur) || 0);
    }
    return Number(item.eur) || 0;
  }

  function inrVal(item) {
    return Number(item.inr) || 0;
  }

  function fx(state) {
    return Number(state.fxRate) > 0 ? Number(state.fxRate) : 90.5;
  }

  function eurEq(state, item) {
    return eurVal(state, item) + inrVal(item) / fx(state);
  }

  function inrEq(state, item) {
    return eurEq(state, item) * fx(state);
  }

  function gramsOf(state, rows, category) {
    return rows.reduce(function (sum, row) {
      if (row.item.category !== category) return sum;
      return sum + parseGrams(row.item);
    }, 0);
  }

  function currencyOf(state, item) {
    const e = eurVal(state, item);
    const i = inrVal(item);
    if (e > 0 && i > 0) return 'MIXED';
    if (e > 0) return 'EUR';
    if (i > 0) return 'INR';
    return 'ZERO';
  }

  /* ── Queries ─────────────────────────────────────────────────────── */

  function rowsFor(state, scope) {
    if (scope === 'ravi' || scope === 'supriya') {
      return (state[scope] || []).map(function (item) { return { item: item, owner: scope }; });
    }
    return []
      .concat((state.ravi || []).map(function (item) { return { item: item, owner: 'ravi' }; }))
      .concat((state.supriya || []).map(function (item) { return { item: item, owner: 'supriya' }; }));
  }

  function statsFor(state, scope) {
    const rate = fx(state);
    const rows = rowsFor(state, scope);
    const activeRows = rows.filter(function (r) { return eurEq(state, r.item) > 0.004; });
    const zeroRows = rows.filter(function (r) { return eurEq(state, r.item) <= 0.004; });

    const byOwner = {
      ravi: { eurOnly: 0, inrOnly: 0, totalEur: 0, count: 0, active: 0 },
      supriya: { eurOnly: 0, inrOnly: 0, totalEur: 0, count: 0, active: 0 }
    };
    const byCategory = {};
    let eurOnly = 0;
    let inrOnly = 0;

    rows.forEach(function (row) {
      const item = row.item;
      const e = eurVal(state, item);
      const i = inrVal(item);
      const t = e + i / rate;
      const o = byOwner[row.owner];
      o.eurOnly += e;
      o.inrOnly += i;
      o.totalEur += t;
      o.count += 1;
      if (t > 0.004) o.active += 1;
      eurOnly += e;
      inrOnly += i;
      if (!byCategory[item.category]) {
        byCategory[item.category] = { key: item.category, eurEq: 0, eurDirect: 0, inr: 0, count: 0 };
      }
      byCategory[item.category].eurEq += t;
      byCategory[item.category].eurDirect += e;
      byCategory[item.category].inr += i;
      byCategory[item.category].count += 1;
    });

    const totalEur = eurOnly + inrOnly / rate;
    const categories = Object.keys(byCategory).map(function (k) { return byCategory[k]; })
      .filter(function (c) { return c.eurEq > 0.004; })
      .sort(function (a, b) { return b.eurEq - a.eurEq; });

    return {
      rows: rows,
      activeRows: activeRows,
      zeroRows: zeroRows,
      count: rows.length,
      activeCount: activeRows.length,
      totalEur: totalEur,
      totalInr: totalEur * rate,
      eurOnly: eurOnly,
      inrOnly: inrOnly,
      inrInEur: inrOnly / rate,
      fx: rate,
      byOwner: byOwner,
      byCategory: byCategory,
      categories: categories,
      goldGrams: gramsOf(state, rows, 'gold'),
      silverGrams: gramsOf(state, rows, 'silver')
    };
  }

  /* ── Formatting ──────────────────────────────────────────────────── */

  const eur0 = new Intl.NumberFormat('en-IE', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const eur2 = new Intl.NumberFormat('en-IE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const eur3 = new Intl.NumberFormat('en-IE', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const inr0 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function fmtEur(value, decimals) {
    const n = Number(value) || 0;
    const fmt = decimals === 2 ? eur2 : decimals === 3 ? eur3 : eur0;
    return '€' + fmt.format(n);
  }
  function fmtInr(value, decimals) {
    const n = Number(value) || 0;
    return '₹' + (decimals === 2 ? inr2 : inr0).format(n);
  }
  function fmtNative(value, currency) {
    const n = Number(value) || 0;
    const needsCents = Math.abs(n * 100 - Math.round(n * 100)) > 0.001;
    return currency === 'INR' ? fmtInr(n, needsCents ? 2 : undefined) : fmtEur(n, needsCents ? 2 : undefined);
  }
  function fmtNum(value, decimals) {
    return (decimals === 2 ? eur2 : eur0).format(Number(value) || 0);
  }
  function fmtPct(value, decimals) {
    const n = Number(value) || 0;
    return n.toFixed(decimals == null ? 0 : decimals) + '%';
  }
  function fmtGrams(value) {
    const n = Number(value) || 0;
    return (Math.round(n * 1000) / 1000).toLocaleString('en-IE') + 'g';
  }
  function fmtDate(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function fmtDateTime(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' +
      d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }

  /* ── CRUD ────────────────────────────────────────────────────────── */

  function addItem(state, owner, data) {
    if (owner !== 'ravi' && owner !== 'supriya') return null;
    const category = CATEGORIES[data.category] ? data.category : 'other';
    const item = {
      id: uid(),
      place: data.place,
      category: category,
      eur: Number(data.eur) || 0,
      inr: Number(data.inr) || 0,
      notes: data.notes || ''
    };
    if ((category === 'gold' || category === 'silver') && Number(data.grams) > 0) item.grams = Number(data.grams);
    state[owner].push(item);
    return item;
  }

  function updateItem(state, owner, id, data) {
    if (owner !== 'ravi' && owner !== 'supriya') return null;
    const item = (state[owner] || []).find(function (i) { return i.id === id; });
    if (!item) return null;
    item.place = data.place;
    item.category = CATEGORIES[data.category] ? data.category : 'other';
    item.eur = Number(data.eur) || 0;
    item.inr = Number(data.inr) || 0;
    item.notes = data.notes || '';
    if ((item.category === 'gold' || item.category === 'silver') && Number(data.grams) > 0) {
      item.grams = Number(data.grams);
    } else {
      delete item.grams;
    }
    return item;
  }

  function deleteItem(state, owner, id) {
    if (owner !== 'ravi' && owner !== 'supriya') return false;
    const before = state[owner].length;
    state[owner] = state[owner].filter(function (i) { return i.id !== id; });
    return state[owner].length !== before;
  }

  /* ── Rates, import / export ──────────────────────────────────────── */

  function withTimeout(url, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, ms || 8000);
    return fetch(url, { signal: ctrl.signal }).finally(function () { clearTimeout(timer); });
  }

  async function refreshRates(state) {
    const results = await Promise.allSettled([
      withTimeout('https://open.er-api.com/v6/latest/EUR').then(function (r) { return r.json(); }),
      withTimeout('https://api.gold-api.com/price/XAU/EUR').then(function (r) { return r.json(); }),
      withTimeout('https://api.gold-api.com/price/XAG/EUR').then(function (r) { return r.json(); })
    ]);
    const messages = [];
    let updated = 0;

    if (results[0].status === 'fulfilled' && results[0].value && results[0].value.rates && results[0].value.rates.INR) {
      state.fxRate = Number((results[0].value.rates.INR * 1.02).toFixed(2));
      updated++;
      messages.push('FX');
    }
    if (results[1].status === 'fulfilled' && results[1].value && Number(results[1].value.price) > 0) {
      state.rates.gold = Number((Number(results[1].value.price) / 31.1035).toFixed(2));
      updated++;
      messages.push('Gold');
    }
    if (results[2].status === 'fulfilled' && results[2].value && Number(results[2].value.price) > 0) {
      state.rates.silver = Number((Number(results[2].value.price) / 31.1035).toFixed(3));
      updated++;
      messages.push('Silver');
    }
    return { updated: updated, messages: messages };
  }

  function exportData(state) {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rs_investments_' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function importData() {
    return new Promise(function (resolve, reject) {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.addEventListener('change', function () {
        const file = input.files && input.files[0];
        if (!file) { reject(new Error('No file selected')); return; }
        const reader = new FileReader();
        reader.onload = function (ev) {
          try {
            const parsed = JSON.parse(ev.target.result);
            if (!Array.isArray(parsed.ravi) || !Array.isArray(parsed.supriya)) {
              throw new Error('This file does not look like a portfolio export.');
            }
            const base = defaultState();
            if (!parsed.rates && parsed.goldPerGram) {
              parsed.rates = { gold: parsed.goldPerGram, silver: parsed.silverPerGram || base.rates.silver };
            }
            resolve(normalizeState(parsed));
          } catch (err) {
            reject(err);
          }
        };
        reader.onerror = function () { reject(new Error('Could not read that file.')); };
        reader.readAsText(file);
      });
      input.click();
    });
  }

  /* ── Icons ───────────────────────────────────────────────────────── */

  const ICON_PATHS = {
    trend: '<polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M14.8 9.2c-.5-.8-1.5-1.3-2.8-1.3-1.7 0-2.9.9-2.9 2.2 0 1.3 1.1 1.9 2.9 2.2 1.8.3 2.9.9 2.9 2.2 0 1.3-1.2 2.2-2.9 2.2-1.3 0-2.3-.5-2.8-1.3M12 6.5v11"/>',
    hex: '<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/><path d="M9.4 8.3h4.3a2 2 0 010 4H9.6m0 0h4.4a2 2 0 010 4H9.4M11.2 6.8v10.4"/>',
    bank: '<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/>',
    shield: '<path d="M12 3l7 3v5.2c0 4.5-2.9 7.8-7 9.8-4.1-2-7-5.3-7-9.8V6z"/><polyline points="9 12 11 14 15 10"/>',
    hand: '<path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14"/>',
    stamp: '<path d="M6 3h12v4.5a3 3 0 01-3 3h-1.5V13H16a3 3 0 013 3v2H5v-2a3 3 0 013-3h2.5v-2.5H9a3 3 0 01-3-3z"/><path d="M5 21h14"/>',
    medal: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14.2L7 22l5-3 5 3-1.5-7.8"/>',
    box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    refresh: '<path d="M20 11a8 8 0 10-2.3 6.3M20 4v7h-7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    pencil: '<path d="M4 20h4l11-11-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
    chevron: '<polyline points="9 6 15 12 9 18"/>',
    chevronDown: '<polyline points="6 9 12 15 18 9"/>',
    arrow: '<path d="M7 17L17 7M8 7h9v9"/>',
    download: '<path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14"/>',
    upload: '<path d="M12 16V4m0 0L8 8m4-4l4 4M5 21h14"/>',
    check: '<polyline points="5 12.5 10 17.5 19 7"/>',
    wallet: '<path d="M4 7a2 2 0 012-2h12v4M4 7v10a2 2 0 002 2h13v-4M20 11h-5a2 2 0 000 4h5z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 2.6 4 5.6 4 9s-1.2 6.4-4 9c-2.8-2.6-4-5.6-4-9s1.2-6.4 4-9z"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    sparkle: '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>'
  };

  function icon(name, size) {
    const body = ICON_PATHS[name] || ICON_PATHS.box;
    const s = size || 20;
    return '<svg class="ico ico-' + name + '" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }

  window.Portfolio = {
    CATEGORIES: CATEGORIES,
    OWNERS: OWNERS,
    defaultState: defaultState,
    normalizeState: normalizeState,
    load: load,
    save: save,
    reset: reset,
    uid: uid,
    esc: esc,
    parseGrams: parseGrams,
    isMetal: isMetal,
    metalPrice: metalPrice,
    metalValue: metalValue,
    eurVal: eurVal,
    inrVal: inrVal,
    fx: fx,
    eurEq: eurEq,
    inrEq: inrEq,
    currencyOf: currencyOf,
    rowsFor: rowsFor,
    statsFor: statsFor,
    fmtEur: fmtEur,
    fmtInr: fmtInr,
    fmtNative: fmtNative,
    fmtNum: fmtNum,
    fmtPct: fmtPct,
    fmtGrams: fmtGrams,
    fmtDate: fmtDate,
    fmtDateTime: fmtDateTime,
    addItem: addItem,
    updateItem: updateItem,
    deleteItem: deleteItem,
    refreshRates: refreshRates,
    exportData: exportData,
    importData: importData,
    icon: icon
  };
})();
