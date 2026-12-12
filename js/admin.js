// Partner management (OMG owner / shop manager) — static demo.
// State lives in localStorage; in WordPress the same screens read the
// referral module tables. Rules: 10% shopper discount, 5% partner credit on
// the amount after discount (no VAT, no shipping), 14-day hold, 12 months.
(() => {
  const root = document.querySelector('[data-adm]');
  if (!root) return;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const KEY = 'omg-admin-demo-v1';
  const DAY = 864e5;
  const iso = (daysAgo) => new Date(Date.now() - daysAgo * DAY).toISOString().slice(0, 10);
  const eur = (n) => `${n < 0 ? '−' : ''}${Math.abs(n).toFixed(2).replace('.', ',')}€`;
  const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const seed = () => ({
    partners: [
      { id: 1, name: 'Maria Ivanova', email: 'maria@example.com', country: 'Estonia', code: 'MARIA10', since: iso(260), status: 'active' },
      { id: 2, name: 'Studio Brow Lab', email: 'hello@browlab.example', country: 'Latvia', code: 'BROWLAB', since: iso(190), status: 'active' },
      { id: 3, name: 'Anna Kowalska', email: 'anna.k@example.com', country: 'Poland', code: 'ANNAPMU', since: iso(120), status: 'active' },
      { id: 4, name: 'Lena Schmidt', email: 'lena@example.com', country: 'Germany', code: 'LENA5', since: iso(75), status: 'suspended' },
    ],
    apps: [
      { id: 11, name: 'Olga Petrova', email: 'olga@example.com', country: 'Lithuania', link: '@olga.brows', date: iso(2), note: 'PMU artist, 6 years, teaches brow courses.' },
      { id: 12, name: 'Ink & Line Salon', email: 'team@inkline.example', country: 'Finland', link: 'inkline.example', date: iso(5), note: 'Salon with 4 artists, wants a code for students.' },
    ],
    orders: [
      { no: 10421, date: iso(3), pid: 1, via: 'Link', eligible: 186.3, status: 'Pending' },
      { no: 10417, date: iso(6), pid: 2, via: 'Code', eligible: 92.4, status: 'Under review', flag: 'Same delivery address as partner' },
      { no: 10398, date: iso(19), pid: 1, via: 'Code', eligible: 75.6, status: 'Available' },
      { no: 10377, date: iso(27), pid: 3, via: 'Link', eligible: 240.0, status: 'Available' },
      { no: 10362, date: iso(41), pid: 2, via: 'Code', eligible: 54.0, status: 'Reduced', flag: 'Partial return' },
      { no: 10340, date: iso(58), pid: 1, via: 'Link', eligible: 130.5, status: 'Available' },
      { no: 10311, date: iso(83), pid: 4, via: 'Code', eligible: 62.1, status: 'Cancelled' },
      { no: 10288, date: iso(140), pid: 3, via: 'Code', eligible: 310.2, status: 'Available' },
      { no: 10230, date: iso(210), pid: 1, via: 'Code', eligible: 98.0, status: 'Available' },
    ],
    ledger: [
      { date: iso(30), pid: 1, entry: 'Credit used on order #10402', amount: -8.5 },
      { date: iso(90), pid: 2, entry: 'Goodwill for delayed parcel', amount: 5 },
    ],
  });

  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { db = seed(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* private mode */ } };

  const partner = (id) => db.partners.find((p) => p.id === id);
  const credit = (o) => (o.status === 'Cancelled' ? 0 : Math.round(o.eligible * 5) / 100);
  const ago = (d) => (Date.now() - new Date(d)) / DAY;
  const stats = (pid) => {
    const os = db.orders.filter((o) => o.pid === pid);
    const earned = os.filter((o) => o.status === 'Available' || o.status === 'Reduced').reduce((s, o) => s + credit(o), 0);
    const adj = db.ledger.filter((l) => l.pid === pid).reduce((s, l) => s + l.amount, 0);
    return { orders: os.length, balance: earned + adj, pending: os.filter((o) => o.status === 'Pending').reduce((s, o) => s + credit(o), 0) };
  };
  const badge = (status) => `<span class="adm-badge adm-badge--${status.toLowerCase().replace(/\s+/g, '-')}">${esc(status)}</span>`;

  const toastEl = $('[data-adm-toast]');
  let toastTimer;
  const toast = (msg) => {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2400);
  };

  // --- Tabs --------------------------------------------------------------
  const show = (name) => {
    $$('[data-adm-tab]').forEach((t) => {
      const on = t.dataset.admTab === name;
      t.classList.toggle('is-active', on);
      if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    $$('[data-adm-panel]').forEach((p) => { p.hidden = p.dataset.admPanel !== name; });
    if (location.hash.slice(1) !== name) history.replaceState(null, '', `#${name}`);
  };
  root.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-adm-tab], [data-adm-go]');
    if (tab) show(tab.dataset.admTab || tab.dataset.admGo);
  });

  // --- Render ------------------------------------------------------------
  const renderOverview = () => {
    const active = db.partners.filter((p) => p.status === 'active').length;
    const recent = db.orders.filter((o) => ago(o.date) <= 30 && o.status !== 'Cancelled');
    const revenue = recent.reduce((s, o) => s + o.eligible, 0);
    const outstanding = db.partners.reduce((s, p) => s + stats(p.id).balance, 0);
    const review = db.orders.filter((o) => o.status === 'Under review').length;
    $('[data-adm-kpis]').innerHTML = [
      ['Active partners', active, `${db.partners.length - active} suspended`],
      ['Referral revenue, 30 days', eur(revenue), `${recent.length} orders`],
      ['Credit outstanding', eur(outstanding), 'available to partners'],
      ['Waiting for you', db.apps.length + review, `${db.apps.length} applications · ${review} orders`],
    ].map(([label, value, note]) => `<article class="dash-card adm-kpi"><p class="adm-kpi__label">${label}</p><p class="adm-kpi__value">${value}</p><p class="adm-kpi__note">${note}</p></article>`).join('');

    const top = db.partners.map((p) => {
      const os = db.orders.filter((o) => o.pid === p.id && ago(o.date) <= 90 && o.status !== 'Cancelled');
      return { p, n: os.length, rev: os.reduce((s, o) => s + o.eligible, 0), cr: os.reduce((s, o) => s + credit(o), 0) };
    }).filter((r) => r.n).sort((a, b) => b.rev - a.rev).slice(0, 5);
    $('[data-adm-top]').innerHTML = top.map((r) => `<tr><td>${esc(r.p.name)}</td><td><code>${esc(r.p.code)}</code></td><td class="is-num">${r.n}</td><td class="is-num">${eur(r.rev)}</td><td class="is-num">${eur(r.cr)}</td></tr>`).join('')
      || '<tr><td colspan="5">No referral orders in the last 90 days.</td></tr>';

    const todo = [];
    if (db.apps.length) todo.push(`<li><button type="button" data-adm-go="applications">${db.apps.length} partner application${db.apps.length > 1 ? 's' : ''} to review</button></li>`);
    if (review) todo.push(`<li><button type="button" data-adm-go="orders">${review} order${review > 1 ? 's' : ''} held for anti-fraud review</button></li>`);
    const susp = db.partners.filter((p) => p.status === 'suspended').length;
    if (susp) todo.push(`<li><button type="button" data-adm-go="partners">${susp} suspended partner${susp > 1 ? 's' : ''}</button></li>`);
    $('[data-adm-todo]').innerHTML = todo.join('') || '<li class="adm-todo__done">All clear.</li>';
  };

  const renderPartners = () => {
    const q = $('[data-adm-search]').value.trim().toLowerCase();
    const st = $('[data-adm-pstatus]').value;
    const rows = db.partners.filter((p) => (!st || p.status === st)
      && (!q || [p.name, p.email, p.code].some((v) => v.toLowerCase().includes(q))));
    $('[data-adm-partners]').innerHTML = rows.map((p) => {
      const s = stats(p.id);
      const toggle = p.status === 'active'
        ? `<button type="button" data-adm-act="suspend" data-id="${p.id}">Suspend</button>`
        : `<button type="button" data-adm-act="activate" data-id="${p.id}">Reactivate</button>`;
      return `<tr><td><b>${esc(p.name)}</b><span class="adm-sub">${esc(p.email)} · ${esc(p.country)}</span></td>
        <td><code>${esc(p.code)}</code></td><td>${fmtDate(p.since)}</td><td class="is-num">${s.orders}</td>
        <td class="is-num">${eur(s.balance)}${s.pending ? `<span class="adm-sub">+${eur(s.pending)} pending</span>` : ''}</td>
        <td>${badge(p.status === 'active' ? 'Active' : 'Suspended')}</td>
        <td><div class="adm-actions"><button type="button" data-adm-act="copy" data-id="${p.id}">Copy link</button>${toggle}<button type="button" class="is-danger" data-adm-act="remove" data-id="${p.id}">Remove</button></div></td></tr>`;
    }).join('');
    $('[data-adm-partners-empty]').hidden = rows.length > 0;
  };

  const renderApps = () => {
    $('[data-adm-apps]').innerHTML = db.apps.map((a) => `<li class="adm-app">
        <div><b>${esc(a.name)}</b><span class="adm-sub">${esc(a.email)} · ${esc(a.country)} · ${esc(a.link)}</span><p>${esc(a.note)}</p><span class="adm-sub">Applied ${fmtDate(a.date)}</span></div>
        <div class="adm-actions"><button type="button" class="is-primary" data-adm-act="approve" data-id="${a.id}">Approve</button><button type="button" class="is-danger" data-adm-act="decline" data-id="${a.id}">Decline</button></div>
      </li>`).join('');
    $('[data-adm-apps-empty]').hidden = db.apps.length > 0;
  };

  const filteredOrders = () => {
    const pid = Number($('[data-adm-opartner]').value) || 0;
    const st = $('[data-adm-ostatus]').value;
    const per = Number($('[data-adm-operiod]').value) || 0;
    return db.orders.filter((o) => (!pid || o.pid === pid) && (!st || o.status === st) && (!per || ago(o.date) <= per))
      .sort((a, b) => b.date.localeCompare(a.date));
  };

  const renderOrders = () => {
    const rows = filteredOrders();
    $('[data-adm-orders]').innerHTML = rows.map((o) => {
      const p = partner(o.pid);
      let acts = '';
      if (o.status === 'Under review') acts = `<button type="button" class="is-primary" data-adm-act="o-approve" data-no="${o.no}">Approve</button><button type="button" class="is-danger" data-adm-act="o-reject" data-no="${o.no}">Reject</button>`;
      else if (o.status === 'Pending') acts = `<button type="button" data-adm-act="o-release" data-no="${o.no}">Release now</button><button type="button" class="is-danger" data-adm-act="o-reject" data-no="${o.no}">Cancel</button>`;
      return `<tr><td>#${o.no}${o.flag ? `<span class="adm-sub">${esc(o.flag)}</span>` : ''}</td><td>${fmtDate(o.date)}</td>
        <td>${p ? esc(p.name) : '<i>Removed partner</i>'}<span class="adm-sub">${p ? esc(p.code) : ''}</span></td><td>${o.via}</td>
        <td class="is-num">${eur(o.eligible)}</td><td class="is-num">${eur(credit(o))}</td><td>${badge(o.status)}</td><td><div class="adm-actions">${acts}</div></td></tr>`;
    }).join('');
    $('[data-adm-orders-empty]').hidden = rows.length > 0;
    const live = rows.filter((o) => o.status !== 'Cancelled');
    $('[data-adm-orders-sum]').textContent = rows.length
      ? `${rows.length} orders · eligible ${eur(live.reduce((s, o) => s + o.eligible, 0))} · credit ${eur(live.reduce((s, o) => s + credit(o), 0))}`
      : '';
  };

  const renderLedger = () => {
    const entries = [
      ...db.ledger,
      ...db.orders.filter((o) => o.status === 'Available' || o.status === 'Reduced')
        .map((o) => ({ date: o.date, pid: o.pid, entry: `5% credit from order #${o.no}`, amount: credit(o) })),
    ].sort((a, b) => b.date.localeCompare(a.date));
    $('[data-adm-ledger]').innerHTML = entries.map((l) => `<tr><td>${fmtDate(l.date)}</td><td>${esc(partner(l.pid)?.name || 'Removed partner')}</td><td>${esc(l.entry)}</td><td class="is-num">${eur(l.amount)}</td></tr>`).join('');
  };

  const fillPartnerSelects = () => {
    const opts = db.partners.map((p) => `<option value="${p.id}">${esc(p.name)} · ${esc(p.code)}</option>`).join('');
    const op = $('[data-adm-opartner]');
    const keep = op.value;
    op.innerHTML = `<option value="">All partners</option>${opts}`;
    op.value = keep;
    $('[data-adm-apartner]').innerHTML = `<option value="">Choose partner</option>${opts}`;
  };

  const counts = () => {
    const set = (k, n) => { const el = $(`[data-adm-count="${k}"]`); el.textContent = n; el.hidden = !n; };
    set('applications', db.apps.length);
    set('orders', db.orders.filter((o) => o.status === 'Under review').length);
  };

  const render = () => { renderOverview(); renderPartners(); renderApps(); renderOrders(); renderLedger(); fillPartnerSelects(); counts(); };

  // --- Actions -----------------------------------------------------------
  const uniqueCode = (name, wanted) => {
    const base = (wanted || name.split(/\s+/)[0]).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'OMG';
    let code = base;
    let n = 10;
    while (db.partners.some((p) => p.code === code)) code = `${base}${n++}`;
    return code;
  };
  const addPartner = ({ name, email, country, code }) => {
    const p = { id: Date.now(), name, email, country, code: uniqueCode(name, code), since: iso(0), status: 'active' };
    db.partners.push(p);
    return p;
  };

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-adm-act]');
    if (!b) return;
    const id = Number(b.dataset.id);
    const no = Number(b.dataset.no);
    const p = partner(id);
    const o = db.orders.find((x) => x.no === no);
    switch (b.dataset.admAct) {
      case 'copy': {
        const link = `${location.origin}/?ref=${p.code}`;
        try { await navigator.clipboard.writeText(link); toast(`Link copied: ${link}`); } catch { toast(link); }
        return;
      }
      case 'suspend': p.status = 'suspended'; toast(`${p.name} suspended — the code stops working at checkout.`); break;
      case 'activate': p.status = 'active'; toast(`${p.name} is active again.`); break;
      case 'remove':
        if (!confirm(`Remove ${p.name}? The code stops working; past orders stay in the history.`)) return;
        db.partners = db.partners.filter((x) => x.id !== id);
        toast(`${p.name} removed.`);
        break;
      case 'approve': {
        const a = db.apps.find((x) => x.id === id);
        const np = addPartner(a);
        db.apps = db.apps.filter((x) => x.id !== id);
        toast(`${np.name} approved with code ${np.code}.`);
        break;
      }
      case 'decline':
        db.apps = db.apps.filter((x) => x.id !== id);
        toast('Application declined.');
        break;
      case 'o-approve': o.status = 'Pending'; delete o.flag; toast(`Order #${no} approved — credit pending for 14 days.`); break;
      case 'o-release': o.status = 'Available'; toast(`Credit from #${no} is available.`); break;
      case 'o-reject': o.status = 'Cancelled'; toast(`Order #${no} earns no credit.`); break;
      default: return;
    }
    save();
    render();
  });

  ['[data-adm-search]', '[data-adm-pstatus]'].forEach((s) => $(s).addEventListener('input', renderPartners));
  $('[data-adm-pstatus]').addEventListener('change', renderPartners);
  ['[data-adm-opartner]', '[data-adm-ostatus]', '[data-adm-operiod]'].forEach((s) => $(s).addEventListener('change', renderOrders));

  const check = (f) => {
    const fields = [...f.querySelectorAll('[required]')];
    fields.forEach((el) => el.classList.toggle('is-invalid', !el.checkValidity()));
    const bad = fields.find((el) => !el.checkValidity());
    bad?.focus();
    return !bad;
  };

  $('[data-adm-adjust]').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    if (!check(f)) return;
    db.ledger.push({ date: iso(0), pid: Number(f.partner.value), entry: f.reason.value.trim(), amount: Number(f.amount.value) });
    save();
    f.reset();
    render();
    toast('Adjustment saved.');
  });

  $('[data-adm-export]').addEventListener('click', () => {
    const head = ['Order', 'Date', 'Partner', 'Code', 'Via', 'Eligible EUR', 'Credit EUR', 'Status'];
    const lines = filteredOrders().map((o) => {
      const p = partner(o.pid);
      return [o.no, o.date, p?.name || 'Removed', p?.code || '', o.via, o.eligible.toFixed(2), credit(o).toFixed(2), o.status];
    });
    const csv = [head, ...lines].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `omg-referral-orders-${iso(0)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  const dialog = $('[data-adm-add]');
  $('[data-adm-open-add]').addEventListener('click', () => dialog.showModal());
  $('[data-adm-close]').addEventListener('click', () => dialog.close());
  $('[data-adm-add-form]').addEventListener('submit', (e) => {
    const f = e.target;
    if (!check(f)) { e.preventDefault(); return; }
    const np = addPartner({ name: f.elements.name.value.trim(), email: f.email.value.trim(), country: f.country.value.trim(), code: f.code.value.trim() });
    save();
    f.reset();
    render();
    show('partners');
    toast(`${np.name} added with code ${np.code}.`);
  });

  $('[data-adm-reset]').addEventListener('click', () => {
    if (!confirm('Reset the demo data?')) return;
    db = seed();
    save();
    render();
    toast('Demo data reset.');
  });

  render();
  const start = location.hash.slice(1);
  show($(`[data-adm-panel="${start}"]`) ? start : 'overview');
})();
