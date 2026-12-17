// ============================================================
// UI — Character (Fight/Gear/Attributes/Skills/Talents), Kingdom, Crafting
// ============================================================

const UI = (() => {
  const $ = id => document.getElementById(id);
  const R = CONFIG.resources;
  const STAT_LABEL = { attack: 'Damage', hp: 'Max HP', armor: 'Armor', speed: 'Atk speed', drop: 'Drops', crit: 'Crit', regen: 'Regen', dodge: 'Dodge', xp: 'XP' };
  const isPct = k => ['drop', 'crit', 'dodge', 'xp'].includes(k);
  // v0.3 gear readout: slot value (tier.level) and what it gives
  const fs = (k, v) => k === 'attack' ? v.toFixed(1) : k === 'speed' ? (1 + v).toFixed(2) + '/s' : k === 'hp' ? Math.round(v) + '' : k === 'armor' ? '−' + v.toFixed(2) + '/hit' : isPct(k) ? Game.pct(v, 0) : Game.fmt(v);
  let welcomeData = null;
  // Sprite icon: [row,col] on the icon sheet. size in px (16/24/32).
  const ico = (rc, size = 16, cls = '') => { if (!rc) return ''; if (typeof rc === 'string') return `<span class="ico ico-img ${cls}" style="width:${size}px;height:${size}px"><img src="${rc}" alt="" loading="lazy" decoding="async"></span>`; const sc = size / CONFIG.iconSheet.cell; return `<span class="ico ${cls}" style="width:${size}px;height:${size}px;background-position:-${rc[1] * size}px -${rc[0] * size}px;background-size:${512 * sc}px auto"></span>`; };
  // Painted gear / tool icons by tier (gear: bare, t0..t5; tools: t0..t2)
  const gearIcon = (kind, slot, it) => kind === 'gear' ? `assets/gear/${slot}_${it ? 't' + Math.min(it.tier, 5) : 'bare'}.webp` : `assets/gear/${slot}_t${it ? Math.min(it.tier, 2) : 0}.webp`;
  // Painted resource icons: resources, the hand boxes and kingdom buildings use them (drawn a little larger than their box)
  (() => { const RS = CONFIG.resources, IM = CONFIG.resImages || {}; for (const k in IM) if (RS[k]) RS[k].icon = IM[k];
    for (const h of CONFIG.hand) if (IM[h.gives]) h.icon = IM[h.gives];
    for (const lid in CONFIG.kingdom.lines) for (const st of CONFIG.kingdom.lines[lid].steps) if (IM[st.make]) st.icon = IM[st.make]; })();

  const costHtml = cost => !cost ? '<span class="dim">max level</span>' : Object.entries(cost).map(([k, v]) => `<span class="costitem ${(Game.S.res[k] || 0) >= v ? '' : 'lack'}" title="${Game.fmt(v)} ${R[k].name} (have ${Game.fmt(Game.S.res[k] || 0)})">${ico(R[k].icon, 16)}${Game.fmt(v)}<span class="cost-name">${R[k].name}</span></span>`).join(' ');
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  // DOM writes only when content changes — rewriting a button's children mid-click eats the click.
  const setHtml = (e, v) => { if (e.__h !== v) { e.innerHTML = v; e.__h = v; } };
  const setText = (e, v) => { if (e.__t !== v) { e.textContent = v; e.__t = v; } };
  const flash = row => { row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash'); };

  // In-game confirmation (no browser popups)
  let confirmCb = null;
  let infoFlag = null, marketMode = 'sell';
  function showInfo(label, title, html, flag, btn = 'Rule ▶') { infoFlag = flag; setText($('demo-continue'), btn); setText($('demo-label'), label); setText($('demo-title'), title); $('demo-text').innerHTML = html; $('demo-modal').classList.remove('hidden'); }
  function ask(title, text, yesLabel, cb) { setText($('confirm-title'), title); setText($('confirm-text'), text); setText($('confirm-yes'), yesLabel || 'Yes'); confirmCb = cb; $('confirm-modal').classList.remove('hidden'); }
  function confirmReset() {
    const uid = window.Cloud?.user?.uid || null;
    const scope = uid ? 'on this device and in your signed-in cloud account' : 'on this device';
    ask('Reset all progress?', `This replaces your active save ${scope}. You lose your hero, kingdom, Crowns and trophies. Export a backup first if you want to keep them.`, 'Wipe everything', async () => {
      const buttons = [$('set-reset'), $('dev-reset')];
      buttons.forEach(b => { b.disabled = true; });
      setText(buttons[0], 'Resetting…');
      try { await Game.debug.resetAll(uid); }
      catch (e) { alert(e.message); }
      finally {
        buttons.forEach(b => { b.disabled = false; });
        setText(buttons[0], 'Reset all progress');
      }
    });
  }
  function closeAsk() { confirmCb = null; $('confirm-modal').classList.add('hidden'); }
  function init() {
    try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('portrait').catch(() => {}); } catch (e) {}
    $('celebrate').addEventListener('click', () => cbDone());
    document.querySelectorAll('[data-tithe]').forEach(b => b.addEventListener('click', () => { Game.S.legacy.tithe = +b.dataset.tithe; render(true); }));
    $('path-stars-box').addEventListener('click', showStarInfo);
    document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('.req-src[data-item]'); if (t) { e.stopPropagation(); openItem(t.dataset.item); } }, true);
    $('confirm-no').addEventListener('click', closeAsk); $('confirm-modal').addEventListener('click', e => { if (e.target === $('confirm-modal')) closeAsk(); });
    $('confirm-yes').addEventListener('click', () => { const cb = confirmCb; closeAsk(); if (cb) cb(); });
    $('story-go').addEventListener('click', () => { const st = Game.S.settings.story = Game.S.settings.story || {}; if (storyOpen) st[storyOpen] = true; const was = storyOpen; storyOpen = null; $('story').classList.add('hidden'); Game.save(); if (was === 'charter' && guidePending) showGuide(); });
    $('version').textContent = CONFIG.version;
    // Resource chips: icon · amount · name · rate, in config order; a good appears once first gained.
    const rb = $('res-bar'); rb.innerHTML = '';
    for (const k in R) {
      const d = el('div', 'res hidden'); d.id = 'res-' + k; d.title = `${R[k].name} — ${R[k].desc || ''}`;
      d.innerHTML = `${ico(R[k].icon, 22)}<div class="res-txt"><b data-f="amt">0</b><span class="res-name">${R[k].name}</span></div><span class="rrate" data-f="rate"></span>`;
      d.addEventListener('click', () => { if (Game.phase() !== 3 && k !== 'soldiers') return; const go = { soldiers: 'prod', gold: 'lands' }[k]; if (!go) return; const t = document.querySelector('[data-tab=kingdom]'); if (t && !t.disabled) t.click(); const b = document.querySelector(`[data-ksub=${go}]`); if (b && !b.disabled) b.click(); const r = document.querySelector('[data-rtab=kingdom]'); if (r && desktop) r.click(); });
      rb.appendChild(d);
    }
    for (const wk of Game.WAR_KEYS) { const W = CONFIG.kingdom.army.lines[wk], d = el('div', 'res inc-chip hidden'); d.id = 'inc-' + wk; d.title = `${W.name} income per minute vs what the army uses`;
      d.innerHTML = `${ico(R[W.good].icon, 18)}<div class="inc-txt"><span class="res-name">${W.name}</span><span class="inc-nums"><b data-f="in"></b><span data-f="out"></span></span><span class="inc-meter"><i data-f="m"></i></span></div>`;
      d.addEventListener('click', () => { const t = document.querySelector('[data-tab=kingdom]'); if (t && !t.disabled) t.click(); const b = document.querySelector(`[data-ksub=${W.line}]`); if (b && !b.disabled) b.click(); });
      rb.appendChild(d); }
    document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('active', x === b));
      if (desktop) return;
      document.querySelectorAll('.tab').forEach(t => t.classList.toggle('hidden', t.id !== 'tab-' + b.dataset.tab));
      placeSubtabs();
    }));
    document.querySelectorAll('[data-asub]').forEach(b => b.addEventListener('click', () => setAsub(b.dataset.asub)));
    document.querySelectorAll('[data-sub]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-sub]').forEach(x => x.classList.toggle('active', x === b));
      const subs = desktop ? document.querySelectorAll('#tab-hero > .sub') : document.querySelectorAll('.sub');
      subs.forEach(t => t.classList.toggle('hidden', t.id !== 'sub-' + b.dataset.sub));
    }));
    $('advance-btn').addEventListener('click', () => Game.advance());
    $('mini-advance').addEventListener('click', () => Game.advance());
    $('auto-adv').addEventListener('change', e => { Game.S.settings.autoAdvance = e.target.checked; });
    $('auto-march').addEventListener('change', e => { Game.S.settings.autoMarch = e.target.checked; });
    $('retreat-x').addEventListener('click', () => { if (Game.S.hero.retreatNote) Game.S.hero.retreatNote.seen = true; });
    $('retreat-btn').addEventListener('click', () => Game.retreat());
    $('respec-btn').addEventListener('click', () => ask('Respec', 'Reset the points in Logging, Mining and Foraging? Capstones are kept. Costs ' + Game.fmt(Game.respecCost()) + ' gold.', 'Respec', () => Game.respec()));
    $('path-reset').addEventListener('click', () => ask('Reset Paths', 'Take every point back out of your Paths so you can spend them again? Costs ' + Game.fmt(Game.respecCost()) + ' gold.', 'Reset', () => Game.resetPaths()));
    document.querySelectorAll('#skill-seg [data-sk]').forEach(b => b.addEventListener('click', () => setSkillView(b.dataset.sk)));
    $('wb-claim').addEventListener('click', () => claimWelcome(1));
    $('wb-ad').disabled = true; $('wb-ad').innerHTML = '▶ Watch ad ×2 <span class="small dim">· coming soon</span>';
    $('dev-toggle').addEventListener('click', () => $('dev-panel').classList.toggle('hidden'));
    $('dev-close').addEventListener('click', () => $('dev-panel').classList.add('hidden'));
    $('item-close').addEventListener('click', closeItem); $('item-modal').addEventListener('click', e => { if (e.target === $('item-modal')) closeItem(); });
    $('item-s1').addEventListener('click', () => invItem && Game.sell(invItem, 1)); $('item-s10').addEventListener('click', () => invItem && Game.sell(invItem, 10)); $('item-sall').addEventListener('click', () => invItem && Game.sell(invItem, 'all'));
    document.querySelectorAll('[data-speed]').forEach(b => b.addEventListener('click', () => { Game.S.settings.devSpeed = +b.dataset.speed; document.querySelectorAll('[data-speed]').forEach(x => x.classList.toggle('active', x === b)); }));
    $('dev-offline').addEventListener('click', () => { const d = Game.applyOffline(4 * 3600); Game.claimOffline(d, 1); showWelcomeBack(d); });
    const devN = () => +$('dev-n').value || 0;
    for (const k in R) { const o = document.createElement('option'); o.value = k; o.textContent = R[k].name; $('dev-res').appendChild(o); }
    $('dev-give-all').addEventListener('click', () => Game.debug.giveAll(devN()));
    $('dev-give-one').addEventListener('click', () => Game.debug.give($('dev-res').value, devN()));
    $('dev-lvl').addEventListener('click', () => Game.debug.levels(5));
    $('dev-stage10').addEventListener('click', () => Game.debug.setStage(Game.S.hero.stage + 10));
    $('dev-know').addEventListener('click', () => Game.debug.knowledge(50));
    $('dev-klvl').addEventListener('click', () => { Game.debug.kingdomLevel(1); buildLists(); });
    $('dev-tech').addEventListener('click', () => Game.debug.techAll());
    $('dev-qskip').addEventListener('click', () => Game.debug.questSkip());
    $('set-log').addEventListener('change', e => { Game.S.settings.showLog = e.target.checked; });
    $('set-preview').addEventListener('change', e => { Game.S.settings.fightPreview = e.target.checked; Game.S.settings.previewTip = true; render(true); });
    $('quest-toggle').addEventListener('click', () => { const S = Game.S; S.settings.questCollapsed = !S.settings.questCollapsed; applyQuestCollapse(); });
    $('quest-claim').addEventListener('click', () => { if (Game.questClaim()) flash($('quest-card')); });
    $('dev-export').addEventListener('click', () => { $('dev-io').value = Game.exportSave(); $('dev-io').select(); });
    $('dev-import').addEventListener('click', () => { if (Game.importSave($('dev-io').value)) { buildLists(); alert('Imported.'); } else alert('Bad save string.'); });
    $('dev-reset-run').addEventListener('click', () => ask('Reset this run', 'Reset this run? Kingdom level, Crowns, perks and workers are kept.', 'Reset run', () => { { Game.debug.resetRun(); buildLists(); } }));
    $('dev-reset').addEventListener('click', confirmReset);
    // Kingdom sub-tabs
    document.querySelectorAll('[data-ksub]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-ksub]').forEach(x => x.classList.toggle('active', x === b));
      document.querySelectorAll('.ksub').forEach(t => t.classList.toggle('hidden', t.id !== 'ksub-' + b.dataset.ksub));
      if (b.dataset.ksub === 'prod' && bldOpen) { closeBld(); window.scrollTo(0, 0); } // Beta 0.1.18: the Production button always leads back to all the buildings
    }));
    document.querySelectorAll('[data-msub]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-msub]').forEach(x => x.classList.toggle('active', x === b));
      document.querySelectorAll('.msub').forEach(t => t.classList.toggle('hidden', t.id !== 'msub-' + b.dataset.msub));
    }));
    $('pick-cancel').addEventListener('click', () => $('pick-modal').classList.add('hidden'));
    $('pick-modal').addEventListener('click', e => { if (e.target.id === 'pick-modal') $('pick-modal').classList.add('hidden'); });
    document.querySelectorAll('[data-csub]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-csub]').forEach(x => x.classList.toggle('active', x === b));
      document.querySelectorAll('.csub').forEach(t => t.classList.toggle('hidden', t.id !== 'csub-' + b.dataset.csub));
    }));
    $('set-reload').addEventListener('click', async () => { Game.save(); try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } } catch (e) {} location.replace(location.pathname + '?v=' + Date.now()); });
    $('set-reset').addEventListener('click', confirmReset);
    $('tech-hide-known').addEventListener('change', e => { Game.S.settings.techHideKnown = e.target.checked; render(true); });
    $('avatar-btn').addEventListener('click', () => $('dev-toggle').click());
    $('cloud-guest').addEventListener('click', () => { Game.S.settings.guest = true; Game.save(); render(true); });
    $('cloud-signin').addEventListener('click', () => window.Cloud && Cloud.signIn());
    $('cloud-signout').addEventListener('click', () => window.Cloud && Cloud.signOut());
    $('cloud-now').addEventListener('click', () => window.Cloud && Cloud.push());
    $('cloud-delete').addEventListener('click', () => ask('Delete cloud save?', 'Your progress stays on this device. The copy in the cloud is deleted and you are signed out.', 'Delete cloud save', () => Cloud.deleteCloud()));
    $('cloud-restore').addEventListener('click', () => ask('Restore previous save?', 'The save that was set aside comes back, and the one you are playing now is set aside instead.', 'Restore', () => Cloud.restoreBackup()));
    $('settle-pay').addEventListener('click', () => { if (Game.contribute()) render(true); });
    $('settle-raise').addEventListener('click', () => { const nx = CONFIG.kingdom.tiers[Game.kTier() + 1]; ask(`Raise to ${nx.name}?`, `Your settlement becomes a ${nx.name}. Nothing is lost: new buildings unlock, the Storehouse holds ${nx.cap} of each good and each building takes ${nx.slots} worker${nx.slots > 1 ? 's' : ''}.`, `Raise to ${nx.name}`, () => { if (Game.raiseTier()) { for (const l in lineKey) lineKey[l] = ''; render(true); } }); });
    $('offer-refresh').addEventListener('click', () => { if (Game.refreshOffers(true)) { $('hire-list').__h = ''; render(true); } });
    $('store-up').addEventListener('click', () => { if (Game.upgradeStore()) render(true); });
    $('item-pin').addEventListener('click', () => { if (invItem) { Game.togglePin(invItem); openItem(invItem); } });
    // Founding
    $('found-btn').addEventListener('click', openFound);
    $('build-cancel').addEventListener('click', () => $('build-modal').classList.add('hidden'));
    $('slot-close').addEventListener('click', closeSlot);
    $('doll').addEventListener('click', e => { const s = e.target.closest('.doll-slot'); if (s && s.dataset.slot) openSlot(s.dataset.kind, s.dataset.slot); });
    $('hand-toggle').addEventListener('click', () => { const S = Game.S; S.settings.handCollapsed = !handCollapsed(); });
    // By hand
    const hb = $('hand-bar'); hb.innerHTML = ''; rows.hand = {};
    for (const hd of CONFIG.hand) {
      const b = el('button', 'hand-btn', `${ico(hd.icon, 26)}<span>${hd.name}</span><span class="hand-sub" data-f="sub"></span>`);
      b.title = hd.desc;
      b.addEventListener('click', e => { if (Game.grab(hd.id)) { const r = b.getBoundingClientRect(); const p = el('div', 'pop loot', `${ico(R[hd.gives].icon, 16)} +1`); p.style.left = (r.left + r.width / 2) + 'px'; p.style.top = (r.top + 8) + 'px'; document.body.appendChild(p); setTimeout(() => p.remove(), 900); } });
      rows.hand[hd.id] = b; hb.appendChild(b);
    }
    // Activities
    const ab = $('activity-bar'); ab.innerHTML = ''; rows.act = {};
    for (const id in CONFIG.activities) {
      const a = CONFIG.activities[id], b = el('button', 'act-btn', `${ico(a.icon, 24)}<span>${a.name}</span><span class="act-sub" data-f="sub"></span>`);
      b.addEventListener('click', () => { if (Game.setActivity(id)) flash(b); });
      rows.act[id] = b; ab.appendChild(b);
    }
    const gb = $('ground-bar'); gb.innerHTML = ''; rows.ground = {};
    for (const id in CONFIG.grounds) {
      const G = CONFIG.grounds[id], b = el('button', 'ground-btn', `${ico(G.icon, 18)}<span class="g-txt"><span class="g-name">${G.name}</span><span class="g-stage" data-f="st"></span></span>`);
      b.addEventListener('click', () => { Game.setGround(id); });
      rows.ground[id] = b; gb.appendChild(b);
    }
    // Desktop right-panel tabs
    document.querySelectorAll('[data-rtab]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-rtab]').forEach(x => x.classList.toggle('active', x === b));
      rightShow(b.dataset.rtab);
    }));
    const mq = window.matchMedia('(min-width: 1024px)'); mq.addEventListener('change', applyLayout); applyLayout();
    initBackButton();
    $('fm-cancel').addEventListener('click', () => $('found-modal').classList.add('hidden'));
    $('fm-confirm').addEventListener('click', () => {
      const gain = Game.found(fmPick.hero, fmPick.kingdom);
      if (gain === false) return;
      $('found-modal').classList.add('hidden'); buildLists(); for (const l in lineKey) lineKey[l] = '';
      document.querySelector('[data-tab=hero]').click();
      if (Game.S.legacy.foundings === 1 && !Game.S.settings.demoSeen) guidePending = true; // shown after the Charter story
    });
    $('demo-continue').addEventListener('click', () => { if (infoFlag) Game.S.settings[infoFlag] = true; Game.save(); $('demo-modal').classList.add('hidden'); });
    if (Game.S.migrated03 && !Game.S.settings.migSeen) showInfo('Alpha 0.3', 'The kingdom has been rebuilt.', '<p class="small">Combat, gear and the whole kingdom were redesigned for 0.3, so your old run could not carry over. Your <b>Crowns, Legacy perks and Bestiary kills</b> are kept.</p><p class="small">The wild now starts with bare fists, a 100-item pack and a tribute to the Empire. Past it lies a new idle kingdom of production lines, thralls and Imperial Orders.</p>', 'migSeen');
    buildLists();
  }

  // ---- Static lists ----
  const rows = { gear: {}, attr: {}, skill: {}, talent: {}, sbar: {}, market: {}, plot: [], tool: {}, act: {} };
  function buildLists() {
    const sb = $('skill-bar'); sb.innerHTML = ''; rows.sbar = {};
    rows.basic = el('button', 'skill-btn basic', `<span class="sk-ico">${ico([5, 0], 24)}</span><span class="sk-name">Attack</span><span class="sk-cd" data-f="dps"></span>`);
    rows.basic.disabled = true; sb.appendChild(rows.basic);
    for (let i = 0; i < CONFIG.skillSlots; i++) {
      const b = el('button', 'skill-btn empty', '<span class="sk-ico"></span><span class="sk-name">—</span><span class="sk-cd"></span>');
      b.addEventListener('click', () => { const id = b.dataset.id; if (id) Game.castSkill(id, true); });
      rows.sbar[i] = b; sb.appendChild(b);
    }
    const gl = $('gear-list'); gl.innerHTML = '';
    for (const slot in CONFIG.slots) {
      const row = el('div', 'row gear-row');
      row.innerHTML = `
        <span data-f="ico">${ico(gearIcon('gear', slot, null), 32, 'rowico')}</span>
        <div class="row-main">
          <div class="row-title" data-f="title"></div>
          <div class="row-sub" data-f="stats"></div>
          <div class="row-sub dim small" data-f="next"></div>
        </div>
        <div class="btn-col">
          <button class="buy" data-f="up"><span class="small">Upgrade</span><br><span class="cost" data-f="upcost"></span></button>
          <button class="buy maxbtn" data-f="max"><span class="small">Max</span><br><span class="cost" data-f="maxn"></span></button>
          <button class="buy shard" data-f="forge"><span class="small" data-f="forgelbl">Forge</span><br><span class="cost" data-f="forgecost"></span></button>
        </div>`;
      row.querySelector('[data-f=up]').addEventListener('click', () => { if (Game.upgradeGear(slot)) flash(row); });
      row.querySelector('[data-f=max]').addEventListener('click', () => { if (Game.upgradeMax('gear', slot)) flash(row); });
      row.querySelector('[data-f=forge]').addEventListener('click', () => { if (Game.craftGear(slot)) flash(row); });
      rows.gear[slot] = row; gl.appendChild(row);
    }
    const tl = $('tool-list'); tl.innerHTML = ''; rows.tool = {};
    for (const slot in CONFIG.toolSlots) {
      const row = el('div', 'row gear-row');
      row.innerHTML = `<span data-f="ico">${ico(gearIcon('tool', slot, null), 32, 'rowico')}</span><div class="row-main"><div class="row-title" data-f="title"></div><div class="row-sub" data-f="stats"></div></div>
        <div class="btn-col"><button class="buy" data-f="up"><span class="small">Upgrade</span><br><span class="cost" data-f="upcost"></span></button><button class="buy maxbtn" data-f="max"><span class="small">Max</span><br><span class="cost" data-f="maxn"></span></button><button class="buy shard" data-f="forge"><span class="small" data-f="forgelbl">Make</span><br><span class="cost" data-f="forgecost"></span></button></div>`;
      row.querySelector('[data-f=up]').addEventListener('click', () => { if (Game.upgradeTool(slot)) flash(row); });
      row.querySelector('[data-f=max]').addEventListener('click', () => { if (Game.upgradeMax('tool', slot)) flash(row); });
      row.querySelector('[data-f=forge]').addEventListener('click', () => { if (Game.craftTool(slot)) flash(row); });
      rows.tool[slot] = row; tl.appendChild(row);
    }
    buildDiscBar(); buildPaths(); buildTechs(); setSkillView(skView);
    const pl = $('perk-list'); pl.innerHTML = ''; rows.perk = {};
    const treeBox = {}; for (const t of CONFIG.legacy.trees) { const hd = el('div', 'perk-tree-head', `<b>${t.name}</b> <span class="dim small">· ${t.desc}</span>`); pl.appendChild(hd); treeBox[t.id] = el('div', 'list perk-tree'); pl.appendChild(treeBox[t.id]); }
    for (const p of CONFIG.legacy.perks) {
      const row = el('div', 'row');
      row.innerHTML = `${ico(p.icon, 32, 'rowico')}<div class="row-main"><div class="row-title">${p.name} <span class="owned"><b data-f="rank">0</b>/${p.max}</span></div><div class="row-sub">${p.desc}</div></div><button class="buy shard" data-f="btn"><span class="small">Learn</span><br><span class="cost" data-f="cost"></span></button>`;
      row.querySelector('[data-f=btn]').addEventListener('click', () => { if (Game.buyPerk(p.id)) flash(row); });
      rows.perk[p.id] = row; (treeBox[p.tree] || pl).appendChild(row);
    }
    const tx = $('tech-tree'); tx.innerHTML = ''; rows.tech = {};
    CONFIG.techTiers.forEach((name, tier) => {
      const wrap = el('div', 'tech-tier'); wrap.appendChild(el('div', 'cat-title', `Tier ${tier} — ${name}`));
      const list = el('div', 'list');
      for (const t of CONFIG.techs.filter(t => t.tier === tier)) {
        const row = el('div', 'row tech');
        row.innerHTML = `${ico(t.icon, 32, 'rowico')}<div class="row-main"><div class="row-title">${t.name}</div><div class="row-sub">${t.desc}</div><div class="req" data-f="req"></div></div>
          <button class="buy shard" data-f="btn"><span class="small">Research</span><br><span class="cost" data-f="cost"></span></button>`;
        row.querySelector('[data-f=btn]').addEventListener('click', () => { if (Game.research(t.id)) { flash(row); } });
        rows.tech[t.id] = row; list.appendChild(row);
      }
      wrap.appendChild(list); tx.appendChild(wrap);
    });
    document.querySelectorAll('#market-mode [data-mm]').forEach(b => b.onclick = () => { marketMode = b.dataset.mm; document.querySelectorAll('#market-mode [data-mm]').forEach(x => x.classList.toggle('active', x === b)); render(true); });
    const ml = $('market-list'); ml.innerHTML = ''; rows.market = {};
    for (const k in R) {
      if (!R[k].sell) continue;
      const row = el('div', 'row market-row hidden');
      row.innerHTML = `${ico(R[k].icon, 32, 'rowico')}<div class="row-main"><div class="row-title">${R[k].name} <span class="owned">×<b data-f="have">0</b></span></div><div class="row-sub"><span data-f="verb">Sells for</span> <span class="sellprice" data-f="price"></span> gold each · ${R[k].desc}</div></div>
        <div class="btn-col-h mm-sell"><button class="buy" data-f="s1">1</button><button class="buy" data-f="s10">10</button><button class="buy" data-f="sall">All</button></div>
        <div class="btn-col-h mm-buy hidden"><button class="buy" data-f="b1">+1</button><button class="buy" data-f="b10">+10</button><button class="buy" data-f="bmax">Max</button></div>`;
      row.querySelector('[data-f=b1]').addEventListener('click', () => { if (Game.buyRes(k, 1)) flash(row); });
      row.querySelector('[data-f=b10]').addEventListener('click', () => { if (Game.buyRes(k, 10)) flash(row); });
      row.querySelector('[data-f=bmax]').addEventListener('click', () => { if (Game.buyRes(k, 'max')) flash(row); });
      row.querySelector('[data-f=s1]').addEventListener('click', () => { if (Game.sell(k, 1)) flash(row); });
      row.querySelector('[data-f=s10]').addEventListener('click', () => { if (Game.sell(k, 10)) flash(row); });
      row.querySelector('[data-f=sall]').addEventListener('click', () => { if (Game.sell(k, 'all')) flash(row); });
      rows.market[k] = row; ml.appendChild(row);
    }
  }

  // ---- Ordering: actionable rows first, then pending, then done. Only touches the DOM when the order changes. ----
  function orderRows(container, items) { // items: [{el, rank}] lower rank first; rows moved elsewhere (e.g. into a popup) are left alone
    const want = items.filter(i => i.el && i.el.parentNode === container).sort((a, b) => a.rank - b.rank || 0).map(i => i.el);
    const cur = [...container.children].filter(e => want.includes(e));
    if (cur.length === want.length && cur.every((e, i) => e === want[i])) return;
    want.forEach(e => container.appendChild(e));
  }

  // By-hand row: auto-collapses once the hero can do anything on his own; the player can override either way.
  function handCollapsed() {
    const S = Game.S; if (typeof S.settings.handCollapsed === 'boolean') return S.settings.handCollapsed;
    if (questWantsHand()) return false; // a quest is pointing at a hand box: keep it open
    return !!S.hero.gear.weapon || Object.values(S.hero.tools).some(Boolean);
  }
  function questWantsHand() {
    const q = Game.questCurrent(); if (!q || !q.steps) return false;
    const pr = Game.questProgress(q); if (pr.done) return false;
    const i = pr.parts.findIndex(st => !st.done), F = (i >= 0 && q.steps[i].focus) || q.focus;
    return !!(F && ((F.el || '').startsWith('hand:') || (F.el2 || '').startsWith('hand:')));
  }

  // ---- Tab unlocks: screens appear when the quests / game state first need them ----
  const qIdx = id => CONFIG.quests.findIndex(q => q.id === id);
  const reached = id => Game.S.quests.index >= qIdx(id);
  function tabUnlocked(key) {
    const S = Game.S;
    switch (key) {
      case 'kingdom': return reached('f02') || S.legacy.foundings > 0;
      case 'tech': return reached('f02');
      case 'forest': case 'farm': case 'mine': return Game.lineUnlocked(key);
      case 'prod': return Game.kingdomNo() > 0;
      case 'war': case 'lands': return Game.phase() === 3;
      case 'halls': return false; // Beta 0.4.6: the Halls are gone
      case 'tavern': return false;
      case 'keep': return reached('q17') || S.legacy.foundings > 0;
      case 'legacy': return false; // 0.11.1: Legacy lives in the Crown Tree now
      case 'gear': return reached('f03');
      case 'skills': return reached('q02b');
      case 'market': return reached('q14') || S.legacy.foundings > 0;
      case 'trade': return true;
      case 'tavern': return Game.kingdomNo() > 0;
      case 'inventory': case 'inv': return reached('q05b');
      case 'best': return reached('q13x');
      case 'troph': return reached('q16b');
      case 'sk-paths': return reached('q02b');
      case 'sk-gather': return reached('q06c');
      case 'sk-tech': return reached('q13c');
      default: return true;
    }
  }
  const TABKEY = b => b.dataset.tab || b.dataset.sub || b.dataset.ksub || b.dataset.msub || b.dataset.rtab || b.dataset.csub;
  function applyTabLocks() {
    document.querySelectorAll('[data-tab],[data-sub],[data-ksub],[data-msub],[data-rtab],[data-csub]').forEach(b => {
      const key = TABKEY(b), ok = tabUnlocked(key);
      b.disabled = !ok; b.classList.toggle('locked-tab', !ok);
    });
    $('kline-row').classList.toggle('hidden', Game.kingdomNo() < 1);
    { const ma = document.querySelector('[data-msub].active'); if (ma && !tabUnlocked(ma.dataset.msub)) document.querySelector('[data-msub=trade]').click(); }
    document.querySelectorAll('#skill-seg [data-sk]').forEach(b => { const ok = tabUnlocked('sk-' + b.dataset.sk); b.disabled = !ok; b.classList.toggle('locked-tab', !ok); });
    if (!tabUnlocked('sk-' + skView)) { const first = ['paths', 'gather', 'tech'].find(k => tabUnlocked('sk-' + k)); if (first && first !== skView) setSkillView(first); }
    { const ca = document.querySelector('[data-csub].active'); if (ca && !tabUnlocked(ca.dataset.csub)) document.querySelector('[data-csub=inv]').click(); }
    { // screens a quest asks you to look at: count them as seen once they are on screen
      const inv = $('tab-inventory'); if (inv && inv.offsetParent) { const ca = document.querySelector('[data-csub].active'), k = ca ? { inv: 'inventory', best: 'bestiary', troph: 'trophies' }[ca.dataset.csub] : null; if (k) Game.markViewed(k); if (k !== 'inventory') Game.markViewed('inventory'); } }
    // hide content behind a locked active tab
    const ra = document.querySelector('[data-rtab].active'), rlocked = desktop && ra && !tabUnlocked(ra.dataset.rtab);
    $('right-locked').classList.toggle('hidden', !rlocked);
    if (desktop) for (const k in RIGHT) $(RIGHT[k]).classList.toggle('hidden', rlocked || (ra && k !== ra.dataset.rtab));
    const ka = document.querySelector('[data-ksub].active'), klocked = ka && !tabUnlocked(ka.dataset.ksub);
    $('ksub-locked').classList.toggle('hidden', !klocked);
    document.querySelectorAll('.ksub').forEach(t => t.classList.toggle('hidden', klocked || (ka && t.id !== 'ksub-' + ka.dataset.ksub)));
    if (!desktop) { const ma = document.querySelector('[data-tab].active'); if (ma && !tabUnlocked(ma.dataset.tab)) document.querySelector('[data-tab=hero]').click(); }
  }

  // ---- Quest glow: highlight navigation + the exact control the current quest needs ----
  let glowKey = '';
  function applyQuestGlow(q) {
    const isQuest = q && q.id, pr = isQuest ? Game.questProgress(q) : null;
    // a step may carry its own focus; the first unfinished step wins
    let stepF = null, stepIdx = -1;
    if (isQuest && q.steps && pr && pr.parts) { stepIdx = pr.parts.findIndex(st => !st.done); if (stepIdx >= 0 && q.steps[stepIdx].focus) stepF = q.steps[stepIdx].focus; }
    const key = q ? (isQuest ? q.id + ':' + stepIdx + (pr.done ? ':done' : '') : 'goal:' + q.name) : '';
    if (key === glowKey) return; glowKey = key;
    document.querySelectorAll('.quest-glow').forEach(e => e.classList.remove('quest-glow')); ctGlow = null; ctKey = '';
    if (!q || !(q.focus || stepF) || (isQuest && pr.done)) { if (isQuest && q && pr.done) $('quest-claim').classList.add('quest-glow'); return; }
    const F = stepF || q.focus, add = e => e && e.classList.add('quest-glow');
    if (F.tab && !desktop) add(document.querySelector(`[data-tab=${F.tab}]`));
    if (F.sub) add(document.querySelector(`[data-sub=${F.sub}]`));
    if (F.ksub) add(document.querySelector(`[data-ksub=${F.ksub}]`));
    if (F.msub) add(document.querySelector(`[data-msub=${F.msub}]`));
    if (F.rtab && desktop) add(document.querySelector(`[data-rtab=${F.rtab}]`));
    for (const sel of [F.el, F.el2]) {
      if (!sel) continue; const ci = sel.indexOf(':'), kind = sel.slice(0, ci), id = sel.slice(ci + 1);
      if (kind === 'tech') add(rows.tech[id]); else if (kind === 'tool') { add(rows.tool[id]); add(document.querySelector(`.doll-slot[data-slot=${id}]`)); } else if (kind === 'gear') { add(rows.gear[id]); add(document.querySelector(`.doll-slot[data-slot=${id}]`)); }
      else if (kind === 'act') add(rows.act[id]); else if (kind === 'id') add($(id));
      else if (kind === 'step') { add(document.querySelector(`#prod-grid [data-card="${id}"]`)); if (bldOpen === id) add($('bld-view').querySelector('.belt-ups')); }
      else if (kind === 'market') add($('market-list'));
      else if (kind === 'ground') { add(rows.ground[id]); add(rows.act.fight); }
      else if (kind === 'perk') add(rows.perk[id]);
      else if (kind === 'path') { if (skView !== 'paths') setSkillView('paths'); ctGlow = id; ctTab = id[0]; ctKey = ''; add(document.querySelector('#skill-seg [data-sk=paths]')); add(document.querySelector(`#ct-tabs [data-b=${id[0]}]`)); }
      else if (kind === 'technique') { if (skView !== 'tech') setSkillView('tech'); add(techEls[id] && techEls[id].card); add(document.querySelector('#skill-seg [data-sk=tech]')); }
      else if (kind === 'node') { if (skView !== 'gather') setSkillView('gather'); const [d, nid] = id.split(':'); if (curDisc !== d) { curDisc = d; buildTree(); } add(rows.node[nid]); add(rows.disc[d]); }
      else if (kind === 'hand') add(rows.hand[id]);
      else if (kind === 'asub') add(document.querySelector(`[data-asub=${id}]`));
    }
  }
  // plots are rebuilt often; re-apply glow after rebuild

  // ---- Desktop layout: dock panels left/right; mobile: everything back under tabs ----
  const HOME = {}; // id -> {parent, next}
  function remember(id) { const e = $(id); if (!HOME[id]) HOME[id] = { parent: e.parentNode, next: e.nextSibling }; }
  function dock(id, dockId) { remember(id); $(dockId).appendChild($(id)); }
  function undock(id) { const h = HOME[id]; if (!h) return; h.parent.insertBefore($(id), h.next); }
  const RIGHT = { kingdom: 'tab-kingdom', skills: 'sub-skills', inventory: 'tab-inventory', market: 'tab-market' };
  let desktop = false;
  // Mobile: the active tab's sub-tab strip sits directly under the main tabs (in the sticky header)
  const SUBNAV = { hero: 'hero-subtabs', kingdom: 'kingdom-subtabs', inventory: 'csub-tabs', market: 'market-subtabs' };
  function placeSubtabs() {
    for (const k in SUBNAV) undock(SUBNAV[k]); undock('army-subtabs');
    if (desktop) return;
    const t = document.querySelector('[data-tab].active'); const id = t && (t.dataset.tab === 'hero' && document.body.classList.contains('army') ? 'army-subtabs' : SUBNAV[t.dataset.tab]);
    if (id) { $(id).classList.remove('hidden'); dock(id, 'subtab-dock'); }
    document.documentElement.style.setProperty('--headh', document.querySelector('.sticky-head').offsetHeight + 'px');
  }
  function applyLayout() {
    glowKey = '';
    document.documentElement.style.setProperty('--headh', document.querySelector('.sticky-head').offsetHeight + 'px');
    desktop = window.matchMedia('(min-width: 1024px)').matches;
    document.body.classList.toggle('desktop', desktop);
    if (desktop) {
      dock('sub-gear', 'dock-left'); $('sub-gear').classList.remove('hidden'); dock('stat-card', 'sub-fight');
      $('gear-lists').classList.add('hidden'); dock('quest-card', 'dock-left'); dock('quest-done', 'dock-left');
      for (const k in RIGHT) dock(RIGHT[k], 'dock-right');
      // center shows only the hero's activity panel
      document.querySelectorAll('.tab').forEach(t => t.classList.toggle('hidden', t.id !== 'tab-hero'));
      $('sub-fight').classList.remove('hidden');
      $('hero-subtabs').classList.add('hidden');
      const cur = document.querySelector('[data-rtab].active'); rightShow(cur ? cur.dataset.rtab : 'kingdom');
    } else {
      $('gear-lists').classList.remove('hidden'); undock('stat-card'); undock('quest-card'); undock('quest-done'); undock('sub-gear'); for (const k in RIGHT) undock(RIGHT[k]);
      $('hero-subtabs').classList.remove('hidden');
      const t = document.querySelector('[data-tab].active') || document.querySelector('[data-tab]');
      document.querySelectorAll('.tab').forEach(x => x.classList.toggle('hidden', x.id !== 'tab-' + t.dataset.tab));
      const s = document.querySelector('[data-sub].active') || document.querySelector('[data-sub]');
      document.querySelectorAll('.sub').forEach(x => x.classList.toggle('hidden', x.id !== 'sub-' + s.dataset.sub));
    }
    placeSubtabs();
  }
  // ---------- Back button: returns to the previous in-game tab; closes an open popup first ----------
  const NAV_KEYS = ['tab', 'sub', 'rtab', 'ksub', 'msub', 'csub'];
  function navSnap() { const s = {}; for (const k of NAV_KEYS) { const b = document.querySelector(`[data-${k}].active`); if (b) s[k] = b.dataset[k]; } return s; }
  const navSame = (a, b) => NAV_KEYS.every(k => (a || {})[k] === (b || {})[k]);
  // popups the Back button may close (Welcome Back and cloud choice must be answered, so they stay)
  const BACK_CLOSE = [
    ['confirm-modal', () => closeAsk()], ['item-modal', () => closeItem()], ['slot-modal', () => closeSlot()],
    ['pick-modal', () => $('pick-cancel').click()], ['build-modal', () => $('build-cancel').click()],
    ['found-modal', () => $('fm-cancel').click()], ['demo-modal', () => $('demo-continue').click()],
    ['dev-panel', () => $('dev-panel').classList.add('hidden')],
  ];
  function initBackButton() {
    if (!window.history || !history.pushState) return;
    try { history.replaceState({ ctcNav: navSnap() }, ''); } catch (e) { return; }
    // after any real tap on a tab button, record the new place
    document.addEventListener('click', e => {
      if (!e.isTrusted || !e.target.closest(NAV_KEYS.map(k => `[data-${k}]`).join(','))) return;
      setTimeout(() => { const s = navSnap(), cur = (history.state || {}).ctcNav; if (!navSame(s, cur)) try { history.pushState({ ctcNav: s }, ''); } catch (x) {} }, 0);
    });
    window.addEventListener('popstate', e => {
      const open = BACK_CLOSE.find(([id]) => $(id) && !$(id).classList.contains('hidden'));
      const blocking = ['welcome', 'cloud-modal'].some(id => $(id) && !$(id).classList.contains('hidden'));
      const here = navSnap();
      if (open || blocking) { if (open) open[1](); try { history.pushState({ ctcNav: here }, ''); } catch (x) {} return; }
      const st = e.state && e.state.ctcNav;
      if (!st) return;
      for (const k of NAV_KEYS) { if (!st[k] || st[k] === here[k]) continue; const b = document.querySelector(`[data-${k}="${st[k]}"]`); if (b && !b.disabled && !b.classList.contains('locked')) b.click(); }
    });
  }
  function rightShow(key) { for (const k in RIGHT) $(RIGHT[k]).classList.toggle('hidden', k !== key); }

  // ---- Paper doll ----
  const DOLL = [['', 'helm', ''], ['weapon', 'chest', 'gloves'], ['trinket', 'boots', '']];
  function renderDoll() {
    const S = Game.S, d = $('doll'), IS = desktop ? 22 : 28;
    let html = '<div class="doll-tools">';
    for (const s in CONFIG.toolSlots) { const def = CONFIG.toolSlots[s], it = S.hero.tools[s];
      html += `<div class="doll-wrap"><div class="doll-slot tool ${it ? 'filled' : 'empty'}" data-kind="tool" data-slot="${s}" title="${it ? CONFIG.toolTiers[it.tier].name + ' ' : ''}${def.name}">${ico(gearIcon('tool', s, it), IS, it ? '' : 'ghost')}<div class="doll-name">${def.name === 'Skinning Knife' ? 'Knife' : def.name}</div>${it ? `<div class="doll-tier">${CONFIG.toolTiers[it.tier].name}</div>` : ''}</div><div class="doll-lvl">${it ? 'Lv' + it.level : ''}</div></div>`; }
    html += '</div><div class="doll-gear">';
    for (const rowSlots of DOLL) { html += '<div class="doll-row">'; for (const s of rowSlots) {
      if (!s) { html += '<div class="doll-wrap"><div class="doll-slot blank"></div></div>'; continue; }
      const def = CONFIG.slots[s], it = S.hero.gear[s];
      html += `<div class="doll-wrap"><div class="doll-slot ${it ? 'filled' : 'empty'}" data-kind="gear" data-slot="${s}" title="${it ? Game.tierName(s, it.tier) + ' ' : ''}${def.name}">${ico(gearIcon('gear', s, it), IS, it ? '' : 'bare')}<div class="doll-name">${def.name}</div>${it ? `<div class="doll-tier">${Game.tierName(s, it.tier)}</div>` : ''}</div><div class="doll-lvl">${it ? 'Lv' + it.level : ''}</div></div>`;
    } html += '</div>'; }
    html += '</div>';
    if (d.__h !== html) { setHtml(d, html); glowKey = ''; }
  }
  // Stats summary: each combat stat, which gear drives it, and the next thing to do for it
  const STAT_ROWS = [
    { slot: 'weapon',  label: 'Attack power', val: st => Game.fmt(st.attack) + ' per hit' },
    { slot: 'gloves',  label: 'Attack speed', val: st => st.speed.toFixed(2) + ' hits/s' },
    { slot: 'trinket', label: 'Crit chance',  val: st => Math.round(st.crit * 100) + '%' },
    { slot: 'chest',   label: 'Max HP',       val: st => Game.fmt(st.maxHp) },
    { slot: 'helm',    label: 'Armor',        val: st => '−' + st.armor.toFixed(1) + ' per hit taken' },
    { slot: 'boots',   label: 'Dodge',        val: st => Math.round(st.dodge * 100) + '%' },
  ];
  function gearAdvice(s) {
    const S = Game.S, it = S.hero.gear[s], nm = s === 'weapon' ? 'Sword' : CONFIG.slots[s].name;
    if (Game.crafting() && Game.crafting().slot === s) return { txt: 'Forging now…', ready: false };
    if (!it) return Game.canTierUp(s) ? { txt: `Forge ${Game.tierName(s, 0)} ${nm}`, ready: Game.canCover(Game.gearCraftCost(s)) } : { txt: `Research a ${nm.toLowerCase()} in Tech`, ready: false, locked: true };
    if (it.level < CONFIG.tierUpAt) return { txt: `Upgrade ${nm} (Lv ${it.level} → ${CONFIG.tierUpAt})`, ready: Game.canAfford(Game.gearUpgradeCost(s)) };
    if (Game.canTierUp(s)) return { txt: `Forge ${Game.tierName(s, it.tier + 1)} ${nm}`, ready: Game.canCover(Game.gearCraftCost(s)) };
    return { txt: `Maxed for now — research the next tier`, ready: false, locked: true };
  }
  function renderStats() {
    const box = $('stat-list'); if (!box) return;
    $('stat-card').classList.toggle('hidden', !tabUnlocked('gear'));
    const S = Game.S, st = Game.stats();
    // the weakest piece (lowest gear value) is the best next upgrade
    const cand = STAT_ROWS.map(r => r.slot).filter(s => !gearAdvice(s).locked);
    const best = cand.sort((a, b) => Game.slotValue(a) - Game.slotValue(b) || (a === 'weapon' ? -1 : b === 'weapon' ? 1 : 0))[0];
    let h = `<div class="stat-top"><div><span class="dim small">Damage per second</span><b>${Game.fmt(st.dps)}</b></div><div><span class="dim small">Heal per second</span><b>${st.regen.toFixed(1)}</b></div></div>`;
    for (const r of STAT_ROWS) {
      const it = S.hero.gear[r.slot], a = gearAdvice(r.slot);
      const sn = r.slot === 'weapon' ? 'Sword' : CONFIG.slots[r.slot].name, src = it ? `${Game.tierName(r.slot, it.tier)} ${sn} Lv ${it.level}` : (r.slot === 'weapon' ? 'Fists' : `No ${sn.toLowerCase()}`);
      h += `<button class="stat-row ${r.slot === best ? 'best' : ''}" data-stat="${r.slot}">
        <span class="stat-ic">${ico(gearIcon('gear', r.slot, it), 22, it ? '' : 'bare')}</span>
        <span class="stat-main"><span class="stat-k">${r.label}</span><span class="stat-src">${src}</span></span>
        <span class="stat-v">${r.val(st)}</span>
        <span class="stat-tip ${a.locked ? 'dim' : ''}">${r.slot === best ? '<b class="stat-best">Best next</b> ' : ''}${a.txt}${a.ready ? ' <span class="stat-ready">ready</span>' : ''}</span>
      </button>`;
    }
    if (box.__h !== h) { box.__h = h; box.innerHTML = h; box.querySelectorAll('[data-stat]').forEach(b => b.onclick = () => openSlot('gear', b.dataset.stat)); }
  }
  let slotOpen = null; // {row, home, next}
  function openSlot(kind, slot) {
    closeSlot();
    const row = kind === 'gear' ? rows.gear[slot] : rows.tool[slot]; if (!row) return;
    slotOpen = { row, home: row.parentNode, next: row.nextSibling };
    setText($('slot-title'), (kind === 'gear' ? CONFIG.slots[slot].name : CONFIG.toolSlots[slot].name));
    $('slot-holder').appendChild(row); $('slot-modal').classList.remove('hidden');
  }
  function closeSlot() { if (!slotOpen) return; slotOpen.home.insertBefore(slotOpen.row, slotOpen.next); slotOpen = null; $('slot-modal').classList.add('hidden'); }

  // ---- Kingdom v0.3: production line screens + Keep ----
  let kBuy = 1; const lineKey = {}; rows.step = {};
  const TRACK = { rate: 'Work', cart: 'Cart', haul: 'Haul' };
  const PH = ['Work', 'Cart', 'Haul'];
  const ROLE = { foreman: 'Foreman · speeds up Work', carter: 'Carter · speeds up Haul', packer: 'Packer · speeds up Cart' };
  const roleShort = r => r[0].toUpperCase() + r.slice(1);
  const stars = n => '★'.repeat(n);
  function kbarHtml() { return `<div class="row-between"><span class="small dim">Upgrade by</span><span class="seg kbuy">${[1, 10, 'max'].map(v => `<button data-kbuy="${v}" class="${String(v) === String(kBuy) ? 'active' : ''}">${v === 'max' ? 'Max' : '×' + v}</button>`).join('')}</span></div>`; }
  function thrallOptions(sel, filterPost) {
    const S = Game.S; let o = `<option value="">— choose —</option>`;
    S.kingdom.thralls.forEach((t, i) => { const p = Game.thrallPost(i); o += `<option value="${i}" ${sel === i ? 'selected' : ''}>${t.name} ${stars(t.stars)} ${roleShort(t.role)}${p ? ' (at ' + Game.stepDef(p.id).name + ')' : ''}</option>`; });
    return o;
  }
  function buildLine(lid) {
    const S = Game.S, L = CONFIG.kingdom.lines[lid], box = $('line-' + lid); if (!box) return;
    let h = '';
    L.steps.forEach((st, i) => {
      const open = Game.stepUnlocked(st.id);
      if (i > 0) h += `<div class="kflow">▼ ${R[L.steps[i - 1].make].name}${open ? ' feed the ' + st.name : ''}</div>`;
      if (!open) {
        const avail = Game.stepAvailable(st.id);
        if (!avail) { h += `<div class="card kstep locked-step"><div class="kstep-head">${ico(st.icon, 24)}<div><div class="kstep-name">${st.name}</div><div class="tiny dim">Makes ${R[st.make].name}${st.from ? ' from ' + R[st.from].name : ''}</div></div><div class="kout dim small">Unlocks at<br><b>${CONFIG.kingdom.tiers[st.tier].name}</b></div></div></div>`; return; }
        h += `<div class="card kstep kbuild" data-build="${st.id}"><div class="kstep-head">${ico(st.icon, 24)}<div><div class="kstep-name">${st.name}</div><div class="tiny dim">Makes ${R[st.make].name}${st.from ? ' from ' + R[st.from].name : ''}</div></div></div><button class="buy wide" data-f="build"><span class="small">Build the ${st.name}</span><br><span class="cost" data-f="bcost"></span></button></div>`; return;
      }
      h += `<div class="card kstep" data-step="${st.id}">
        <div class="kstep-head">${ico(st.icon, 24)}<div><div class="kstep-name" data-f="name">${st.name}</div><div class="tiny dim">${st.from ? `${st.ratio} ${R[st.from].name} → 1 ${R[st.make].name}` : 'Gathers ' + R[st.make].name}</div></div><div class="kout"><b data-f="out"></b> <span class="small dim">/s</span><div class="tiny" data-f="lim"></div></div></div>
        ${st.from ? `<div class="kin"><span class="small dim">${R[st.from].name} in</span><div class="bar green-bar"><div data-f="inbar"></div><span data-f="inlab"></span></div></div>` : ''}
        <div class="klevel"><div class="klv"><div class="klv-top"><b>Lv <span data-f="lv"></span></b><span class="small dim" data-f="ms"></span></div><div class="bar gold-bar klv-bar"><div data-f="msbar"></div></div></div>
          <button class="buy" data-f="up"><span class="small" data-f="uplab">Upgrade</span><br><span class="cost" data-f="cost"></span></button></div>
        <div class="kcycle">${[0, 1, 2].map(i => `<div class="kseg kseg${i}" data-seg="${i}"><div class="kfill"></div><span>${i === 0 && st.from ? "Craft" : PH[i]}</span></div>`).join("")}</div><div class="tiny dim kcyc-lab" data-f="cartlab"></div>
        <div class="kslow hidden" data-f="slow">▲ Slowest in this chain — upgrading it speeds up everything after it</div>
        ${L.steps[i + 1] && Game.stepBuilt(L.steps[i + 1].id) ? `<div class="kstock"><div class="kstock-head"><span>Keep ${R[st.make].name.toLowerCase()} in stock</span><span class="kstock-n" data-f="stn"></span></div><div class="seg kstock-seg">${Game.STOCK_MODES.map(m => `<button data-stock="${m}">${m === 'auto' ? 'Auto' : m === 0 ? '0' : m === 1 ? 'Full' : m === 0.5 ? '½' : '¼'}</button>`).join('')}</div><div class="tiny kstock-why" data-f="stwhy"></div></div>` : ''}
      </div>`;
    });
    const steps = Game.lineSteps(lid), last = steps[steps.length - 1];
    if (last) h += `<div class="kflow">▼ ${R[last.make].name} to the ${Game.phase() === 3 && CONFIG.kingdom.war.quartermaster[last.make] ? 'army (' + R[CONFIG.kingdom.war.quartermaster[last.make]].name + ')' : 'Storehouse'}</div>`;
    box.innerHTML = h; rows.step[lid] = {};
    box.querySelectorAll('[data-build]').forEach(card => { const id = card.dataset.build; rows.step[lid][id] = card; card.querySelector('[data-f=build]').addEventListener('click', () => { if (Game.buildStep(id)) { lineKey[lid] = ''; render(true); } }); });
    box.querySelectorAll('[data-step]').forEach(card => {
      const id = card.dataset.step; rows.step[lid][id] = card;
      card.querySelector('[data-f=up]').addEventListener('click', () => { if (Game.upgradeStep(id, null, kBuy)) { flash(card.querySelector('.klevel')); render(true); } });
      card.querySelectorAll('[data-stock]').forEach(b => b.addEventListener('click', () => { const v = b.dataset.stock; if (Game.setStockMode(Game.stepDef(id).make, v === 'auto' ? 'auto' : +v)) { Game.save(); render(true); } }));
    });
    box.closest('.ksub').querySelector('[data-kbar]').innerHTML = kbarHtml();
    box.closest('.ksub').querySelectorAll('[data-kbuy]').forEach(b => b.addEventListener('click', () => { kBuy = b.dataset.kbuy === 'max' ? 'max' : +b.dataset.kbuy; for (const l in lineKey) lineKey[l] = ''; render(true); }));
    glowKey = '';
  }
  // the chain's slowest building: its output in final-good terms is the lowest
  function slowestInLine(lid) {
    const steps = Game.lineSteps(lid); if (steps.length < 2) return null; let best = null, min = Infinity;
    steps.forEach((st, i) => { let cap = Game.stepOutput(st.id); for (let j = i + 1; j < steps.length; j++) cap /= steps[j].ratio; if (cap < min - 1e-9) { min = cap; best = st.id; } });
    return best;
  }
  function renderLine(lid) {
    const S = Game.S, f = Game.fmt;
    const key = Game.kingdomNo() + '|' + Game.kTier() + '|' + Game.phase() + '|' + JSON.stringify(S.kingdom.built || {}) + '|' + kBuy;
    if (lineKey[lid] !== key) { lineKey[lid] = key; buildLine(lid); }
    let anyUp = false;
    for (const st of CONFIG.kingdom.lines[lid].steps) { const bc = rows.step[lid] && rows.step[lid][st.id]; if (!bc || !bc.dataset.build) continue; setHtml(bc.querySelector('[data-f=bcost]'), costHtml(st.build)); const cb = Game.canBuild(st.id); bc.querySelector('[data-f=build]').disabled = !cb; if (cb) anyUp = true; }
    const slow = slowestInLine(lid);
    for (const st of Game.lineSteps(lid)) {
      const card = rows.step[lid] && rows.step[lid][st.id]; if (!card) continue;
      const s = Game.stepState(st.id), lim = Game.stepLimit(st.id), lv = Game.stepLv(st.id), nm = Game.nextMilestone(lv), prev = [0, ...CONFIG.kingdom.milestones].filter(m => m <= lv).pop();
      setText(card.querySelector('[data-f=name]'), Game.stepName(st.id));
      setText(card.querySelector('[data-f=out]'), Game.stepOutput(st.id).toFixed(2));
      setHtml(card.querySelector('[data-f=lim]'), lim === 'starved' ? `<span class="warn">Waiting for ${R[st.from].name.toLowerCase()}</span>` : '');
      setText(card.querySelector('[data-f=lv]'), lv);
      const cap = Game.levelCap();
      setText(card.querySelector('[data-f=ms]'), lv >= cap ? `max for a ${Game.tierDef().name}` : '');
      card.querySelector('[data-f=msbar]').style.width = (nm ? 100 * (lv - prev) / (nm - prev) : 100) + '%';
      const p = Game.stepUpPlan(st.id, null, kBuy), btn = card.querySelector('[data-f=up]');
      setText(card.querySelector('[data-f=uplab]'), lv >= cap ? 'Max level' : p.n > 1 ? `Upgrade +${p.n}` : 'Upgrade');
      setHtml(card.querySelector('[data-f=cost]'), lv >= cap ? `<span class="dim small">raise the settlement</span>` : costHtml(p.n ? p.cost : Game.stepUpCost(st.id)));
      btn.disabled = !p.n; if (p.n) anyUp = true;
      card.querySelector('[data-f=slow]').classList.toggle('hidden', st.id !== slow); card.classList.toggle('slowest', st.id === slow);
      { const PHS = Game.stepPhases(st.id), cyc = PHS[0] + PHS[1] + PHS[2];
        card.querySelectorAll('[data-seg]').forEach(seg => { const i = +seg.dataset.seg; seg.style.flexGrow = (PHS[i] / cyc).toFixed(4); const fill = i < s.phase ? 100 : i > s.phase ? 0 : 100 * Math.min(1, s.t / PHS[i]); seg.firstChild.style.width = fill + '%'; seg.classList.toggle('on', i === s.phase); });
        setText(card.querySelector('[data-f=cartlab]'), `${Game.stepBatch(st.id)} ${R[st.make].name.toLowerCase()} every ${cyc.toFixed(1)}s · now: ${[st.from ? 'crafting' : 'working', 'loading the cart', 'hauling'][s.phase]}${s.phase === 0 && lim === 'starved' ? ' (waiting for ' + R[st.from].name.toLowerCase() + ')' : ''}`); }
      if (card.querySelector('[data-f=stn]')) { const k = st.make, T = Game.stockTarget(k), have = Math.floor(S.res[k] || 0), nx = Game.nextStep(st.id), nxn = nx ? nx.name : 'next building';
        card.querySelectorAll('[data-stock]').forEach(b => b.classList.toggle('active', String(T.mode) === b.dataset.stock));
        setText(card.querySelector('[data-f=stn]'), `${f(Math.min(have, T.target))} / ${f(T.target)}`);
        const why = card.querySelector('[data-f=stwhy]');
        if (T.target <= 0) { setHtml(why, `<span class="dim">Nothing needed — every ${R[k].name.toLowerCase()} feeds the ${nxn}.</span>`); }
        else if (have < T.target) setHtml(why, `<span class="kstock-fill">${T.share < 1 ? 'Half to the Storehouse' : 'Storehouse first'}${T.why.length ? ' for the ' + T.why.join(', the ').replace(/the orders$/, 'Keep orders') : ''}${T.share < 1 ? ', half to the ' + nxn : ', then the ' + nxn}.</span>`);
        else setHtml(why, `<span class="dim">Stock is full${T.why.length ? ' (' + T.why.join(', ') + ')' : ''} — the rest feeds the ${nxn}.</span>`); }
      if (st.from) { card.querySelector('[data-f=inbar]').style.width = Math.min(100, 100 * s.inBuf / (st.ratio * Game.stepBatch(st.id) * 2)) + '%'; setText(card.querySelector('[data-f=inlab]'), `${Math.floor(s.inBuf)} waiting`); }
    }
    return anyUp;
  }

  // ---- 0.12: Kingdom → Production — three chains feed the Barracks ----
  const PROD_COLS = ['forest', 'mine', 'farm'], PROD_HEAD = { forest: 'Wood', mine: 'Arms', farm: 'Food' };
  const artOf = st => `assets/buildings/${st.art || st.id}.webp`;
  let prodKey = '', bldOpen = null, bldKey = '';
  function openBld(id) { dock('barracks-card', 'bld-barracks-host'); bldOpen = id; bldKey = ''; Game.markViewed('bld:' + id); $('prod-view').classList.add('hidden'); $('bld-view').classList.remove('hidden'); render(true); window.scrollTo(0, 0); }
  function closeBld() { undock('barracks-card'); bldOpen = null; $('bld-view').classList.add('hidden'); $('prod-view').classList.remove('hidden'); render(true); }
  function partBtn(id, p, small, d = 1) { return `<button class="buy pbtn" data-part="${p}" data-id="${id}" data-d="${d}"><span class="${small ? 'tiny' : 'small'}" data-f="pl${p}">${Game.partName(id, p)}</span>${small ? '' : ' <span class="small dim" data-f="plv' + p + '"></span>'}<br><span class="cost" data-f="pc${p}"></span></button>`; }
  function wirePartBtns(root) { root.querySelectorAll('[data-part]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); if (Game.upgradeStep(b.dataset.id, b.dataset.part, kBuy, +b.dataset.d || 1)) { flash(b); render(true); } })); }
  // Beta 0.1.19: a building short of input isn't its own bottleneck — the building that starves it is
  function starvedBy(id) { const st = Game.stepDef(id); if (!st || !st.from) return null; const CF = Game.chainFlow(st.line), me = CF.findIndex(c => c.id === id); if (me < 1) return null; const c = CF[me]; if (!(c.supply < c.use - 1e-6)) return null;
    let root = me - 1; while (root > 0 && CF[root].out < CF[root].cap - 1e-6) root--; return CF[root].name; }
  function fillPartBtn(root, id, p, small, d = 1) {
    const b = root.querySelector(`[data-part="${p}"][data-id="${id}"][data-d="${d}"]`); if (!b) return false;
    const cap = Game.levelCap(), lv = Game.partLv(id, p, d), plan = Game.stepUpPlan(id, p, kBuy, d), lim = Game.limitParts(id, d).includes(p) && !starvedBy(id);
    b.classList.toggle('hot', lim); b.classList.toggle('alarm', Game.bottleneckPart(id) === p && lv < 10); b.disabled = !plan.n;
    if (!small) setText(b.querySelector(`[data-f=plv${p}]`), `Lv ${lv}${plan.n > 1 ? ' → ' + (lv + plan.n) : ''}`);
    else setText(b.querySelector(`[data-f=pl${p}]`), `${Game.partName(id, p)} ${lv}`);
    setHtml(b.querySelector(`[data-f=pc${p}]`), lv >= 10 || Game.effLv(id, p) >= cap ? '<span class="dim tiny">max</span>' : costHtml(plan.n ? plan.cost : Game.stepUpCost(id, p, null, d)).replace(/<span class="cost-name">[^<]*<\/span>/g, ''));
    return !!plan.n;
  }
  function buildProd() {
    const S = Game.S, T = CONFIG.kingdom.tiers; let h = '';
    for (let r = 0; r < 3; r++) {
      if (r) h += `<div class="prod-arrows">${PROD_COLS.map(() => '<span>▼</span>').join('')}</div>`;
      h += '<div class="prod-row">';
      for (const lid of PROD_COLS) { const st = CONFIG.kingdom.lines[lid].steps[r], built = Game.stepBuilt(st.id), avail = Game.stepAvailable(st.id);
        if (built) h += `<div class="pcard" data-card="${st.id}" data-glow="step:${st.id}"><img class="part-art" src="${artOf(st)}" alt=""><span class="ptag" data-f="lv"></span><span class="pslow hidden" data-f="slow">slowest</span><div class="pname">${st.name}</div><div class="prate" data-f="rate"></div><div class="pload"><i data-f="load"></i></div><div class="pparts">${Game.PARTS.map(p => partBtn(st.id, p, true, Game.depthCount(st.id))).join('')}</div><button class="penter" data-enter="${st.id}">Enter ›</button></div>`;
        else if (avail) h += `<div class="pcard pbuild" data-card="${st.id}" data-glow="step:${st.id}"><img class="part-art dimart" src="${artOf(st)}" alt=""><div class="pname">${st.name}</div><div class="pdesc">${st.from ? `${R[st.from].name} → ${R[st.make].name}` : 'Makes ' + R[st.make].name.toLowerCase()}</div><button class="buy wide" data-build="${st.id}"><span class="small">Build</span><br><span class="cost" data-f="bcost"></span></button></div>`;
        else h += `<div class="pcard plock"><img class="part-art lockart" src="${artOf(st)}" alt=""><div class="pname">${st.name}</div><div class="pdesc">🔒 ${T[st.tier].name}</div></div>`; }
      h += '</div>';
    }
    setHtml($('prod-grid'), h);
    $('prod-grid').querySelectorAll('[data-build]').forEach(b => b.addEventListener('click', () => { if (Game.buildStep(b.dataset.build)) { prodKey = ''; render(true); } }));
    $('prod-grid').querySelectorAll('[data-enter]').forEach(b => b.addEventListener('click', () => openBld(b.dataset.enter)));
    $('prod-grid').querySelectorAll('.pcard[data-card] .part-art').forEach(im => im.addEventListener('click', () => { const id = im.closest('[data-card]').dataset.card; if (Game.stepBuilt(id)) openBld(id); }));
    wirePartBtns($('prod-grid'));
    $('prod-kbar').innerHTML = kbarHtml(); $('prod-kbar').querySelectorAll('[data-kbuy]').forEach(b => b.addEventListener('click', () => { kBuy = b.dataset.kbuy === 'max' ? 'max' : +b.dataset.kbuy; prodKey = ''; bldKey = ''; render(true); }));
    glowKey = '';
  }
  function rateTxt(st) { const out = Game.stepOutput(st.id); return `${out < 10 ? out.toFixed(2) : Game.fmt(out)}<small>/s ${R[st.make].name.toLowerCase()}</small>`; }
  function renderProd() {
    const S = Game.S, f = Game.fmt; if (Game.kingdomNo() < 1) return false;
    const key = Game.kTier() + '|' + Game.phase() + '|' + JSON.stringify(S.kingdom.built || {}) + '|' + kBuy + '|' + Game.allSteps().map(x => Game.depthCount(x.id)).join();
    if (prodKey !== key) { prodKey = key; buildProd(); }
    let any = false; const slow = {}; for (const lid of PROD_COLS) slow[Game.slowestInLine(lid)] = true;
    for (const lid of PROD_COLS) for (const st of CONFIG.kingdom.lines[lid].steps) { const card = $('prod-grid').querySelector(`[data-card="${st.id}"]`); if (!card) continue;
      if (card.classList.contains('pbuild')) { setHtml(card.querySelector('[data-f=bcost]'), costHtml(st.build)); const cb = Game.canBuild(st.id); card.querySelector('[data-build]').disabled = !cb; if (cb) any = true; continue; }
      { const P = Game.pipe(st.id, 1), T = Game.tripTime(st.id, 'H', 1); card.querySelector('[data-f=load]').style.width = (P.h > 1e-9 ? 100 * Math.min(1, P.th / T) : 0) + '%'; }
      { const dc = Game.depthOf(st.id); setText(card.querySelector('[data-f=lv]'), `${Game.unitName(st.id)} ${dc}`); } setHtml(card.querySelector('[data-f=rate]'), rateTxt(st));
      const sl = !!slow[st.id]; card.classList.toggle('slowest', sl); card.querySelector('[data-f=slow]').classList.toggle('hidden', !sl);
      for (const p of Game.PARTS) if (fillPartBtn(card, st.id, p, true, Game.depthCount(st.id))) any = true; }
    renderTown(); renderBarracks(); renderProdTip();
    if (bldOpen) renderBld();
    return any;
  }
  function renderTown() { $('prod-town').classList.add('hidden'); } // Beta 0.2.0: no town — people and houses are gone
  function renderBarracks() {
    const S = Game.S, f = Game.fmt, card = $('barracks-card'), av = Game.barracksAvailable(), built = Game.barracksBuilt();
    const c = Game.nextSoldierCost(), bl = Game.trainBlocker(), rate = Game.trainPerMin(), p3 = Game.phase() === 3, held = Game.landsHeld(), nx = Math.min(held + 1, CONFIG.ages.lands), rec = Game.recArmy(nx), sol = Game.soldiers();
    const sp = Game.soldiersPerMin(), why = { lumber: 'as fast as lumber arrives — grow the Wood chain', swords: 'as fast as arms arrive — grow the Mine chain', bread: 'as fast as bread arrives — grow the Farm chain', barracks: 'at the Barracks\' full pace — upgrade it to go faster' }[sp.by];
    const k = [av, built, Game.barracksLv(), bl, sol, Math.ceil(c.lumber), Math.ceil(c.swords), Math.ceil(c.bread), sp.rate.toFixed(1), sp.by, p3, held, S.res.gold > 0 && Game.canUpBarracks()].join('|');
    if (card.__k !== k) { card.__k = k;
      setHtml(card, `<div class="bk-top"><img src="assets/buildings/barracks.webp" alt=""><div><div class="pname pname-lg">Barracks ${built ? '<span class="dim small">Lv ' + Game.barracksLv() + '</span>' : ''}</div><div class="tiny dim">lumber + arms + bread → 1 soldier</div></div><div class="bk-sol"><b>${f(sol)}</b><span class="tiny dim">soldiers</span></div></div>
        ${!av ? `<div class="small dim">🔒 The Barracks is built in a City.</div>` : `
        ${built ? `<div class="bk-row"><span>Next soldier</span><span>${costHtml({ lumber: Math.ceil(c.lumber), swords: Math.ceil(c.swords), bread: Math.ceil(c.bread) }).replace(/<span class="cost-name">[^<]*<\/span>/g, '')}</span></div>
        <div class="bk-row"><span>Training</span><span class="${sp.rate > 0 ? 'good' : 'warn'}">+${sp.rate.toFixed(1)} / min</span></div><div class="tiny dim bk-why">Training ${why}.</div>
        <div class="tiny dim">A soldier costs the same however big your army is; each new land costs more. Goods kept for building are never used.</div>` : ''}
        ${p3 ? `<div class="bk-rec small"><b>${f(Game.marching())}</b> soldiers at the front${Game.attritionPerMin() > 0 ? ` · <span class="bad">${Game.attritionPerMin().toFixed(1)}/min fall</span> as the siege gains ground` : ''}. <span class="dim">Soldiers are the fuel of conquest: the faster you train them, the faster the front moves.</span></div>` : ''}
        <button class="buy wide" id="barracks-up"><span class="small">${built ? 'Upgrade the Barracks (faster training)' : 'Build the Barracks'}</span><br><span class="cost">${costHtml(Game.barracksCost())}</span></button>`}`);
      const b = $('barracks-up'); if (b) { b.disabled = !Game.canUpBarracks(); b.addEventListener('click', () => { if (Game.upgradeBarracks()) { card.__k = ''; render(true); } }); } }
    else { const b = $('barracks-up'); if (b) b.disabled = !Game.canUpBarracks(); }
    return av && !built && Game.canUpBarracks();
  }
  function renderProdTip() {
    const tip = $('prod-tip'); let t = '';
    if (Game.barracksBuilt()) { const bl = Game.trainBlocker();
      if (bl === 'lumber') t = `<b>Lumber is holding the army back.</b> Grow the Wood chain — start with its slowest building.`;
      else if (bl === 'swords') t = `<b>Arms are holding the army back.</b> Grow the Arms chain — start with its slowest building.`;
      else if (bl === 'bread') t = `<b>Bread is holding the army back.</b> Grow the Food chain — start with its slowest building.`; }
    if (!t) { const sl = PROD_COLS.map(l => Game.slowestInLine(l)).filter(Boolean); if (sl.length) t = `Each chain's <b>slowest</b> building is marked — upgrading it speeds up everything after it. Inside a building, the part with the <b>gold</b> bar is the one holding it back.`; }
    setHtml(tip, t); tip.classList.toggle('hidden', !t);
  }
  // Beta 0.1.7: the flow view — overview strip, a card per step, and the piles between them
  const ART_V = 3; // bump when step/pile art is replaced
  const artSlot = (src, cls, label) => `<div class="art-slot ${cls}"><span class="art-ph">${label}</span><img src="${src}?v=${ART_V}" alt="" onerror="this.remove()"></div>`;
  function levelHtml(st, d) {
    const id = st.id, key = st.art || id, P = Game.PARTS, nm = p => Game.partName(id, p);
    const stepCard = (p, i) => `<div class="step-card" data-step="${p}"><div class="step-art">${artSlot(`assets/steps/${key}_${p.toLowerCase()}.webp`, 'step-img', `${key}_${p.toLowerCase()}.webp`)}</div>
      <div class="step-body"><div class="step-h"><b>${nm(p)}</b> <span class="dim small" data-f="lv"></span><span class="bn-tag hidden" data-f="bn">⚠ Bottleneck</span></div><div class="tiny dim">${(st.stepDesc || [])[i] || ''}</div>
      <div class="bar step-bar"><div data-f="bar"></div><span data-f="rate"></span></div><div class="tiny dim" data-f="sub"></div><div class="tiny step-gain hidden" data-f="gain"></div></div>${partBtn(id, p, false, d)}</div>`;
    const pileCard = n => `<div class="flow-arrow">↓</div><div class="pile-card" data-pile="${n}">${artSlot(`assets/piles/${key}_${n}.webp`, 'pile-img', `${key}_${n}.webp`)}<div class="pile-main"><b data-f="amt"></b><span class="tiny dim" data-f="lab"></span></div><div class="pile-gauge" data-f="gauge">${'<i></i>'.repeat(10)}</div><div class="pile-net"><b data-f="net"></b><span class="tiny dim" data-f="why"></span></div></div><div class="flow-arrow">↓</div>`;
    return `<div class="card level-card" data-depth="${d}">
      <div class="flow-head"><div class="fh-l"><small>${Game.unitName(id).toUpperCase()}</small><b>${d}</b><img src="${artOf(st)}" alt=""><em>×${Game.depthYield(d) < 10 ? Game.depthYield(d).toFixed(1) : Game.fmt(Game.depthYield(d))}</em></div>
        <div class="fh-mid"><div class="fh-title">Flow overview · <span data-f="dout"></span></div><div class="fh-bars">${P.map((p, i) => `${i ? '<span class="fh-ar">→</span>' : ''}<div class="fh-b" data-fb="${p}"><span class="tiny">${nm(p)}</span><div class="bar"><div></div></div><span class="tiny" data-f="r"></span></div>`).join('')}</div></div>
        <div class="fh-warn" data-f="bnote"></div></div>
      ${stepCard('W', 0)}${pileCard(1)}${stepCard('C', 1)}${pileCard(2)}${stepCard('H', 2)}</div>`;
  }
  function renderLevel(dc, st, d, dest) {
    const id = st.id, f = Game.fmt, fo = v => v < 10 ? v.toFixed(2) : f(v), P = Game.pipe(id, d), caps = Game.PARTS.map(p => Game.partCap(id, p, d)), mx = Math.max(...caps), lim = Game.limitPart(id, d), dout = Game.depthOutput(id, d), gd = R[st.make].name.toLowerCase();
    setText(dc.querySelector('[data-f=dout]'), `${fo(dout)} ${gd}/s`);
    const starved = starvedBy(id);
    const tied = Game.limitParts(id, d), tn = tied.map(p => Game.partName(id, p));
    setHtml(dc.querySelector('[data-f=bnote]'), starved ? `Waiting on<br><b>the ${starved}</b>` : tied.length === 3 ? `Balanced —<br><b>raise all three</b>` : tied.length === 2 ? `⚠ Tied:<br><b>${tn.join(' & ')}</b>` : `⚠ Bottleneck at<br><b>${tn[0]}</b>`); dc.querySelector('[data-f=bnote]').classList.toggle('calm', !!starved);
    const prog = { W: [P.w, P.tw], C: [P.c, P.tc], H: [P.h, P.th] };
    Game.PARTS.forEach((p, i) => { const lv = Game.partLv(id, p, d), nm = Game.nextMilestone(lv), T = Game.tripTime(id, p, d), L = Game.tripLoad(id, p, d), [carry, t] = prog[p], isLim = tied.includes(p) && !starved;
      const fb = dc.querySelector(`[data-fb="${p}"]`); fb.classList.toggle('lim', isLim); fb.querySelector('.bar > div').style.width = (100 * caps[i] / mx) + '%'; setText(fb.querySelector('[data-f=r]'), `${fo(caps[i])}/s`);
      const sc = dc.querySelector(`[data-step="${p}"]`); sc.classList.toggle('bottleneck', isLim); sc.querySelector('[data-f=bn]').classList.toggle('hidden', !isLim); setText(sc.querySelector('[data-f=bn]'), tied.length > 1 ? '⚠ Tied' : '⚠ Bottleneck');
      setText(sc.querySelector('[data-f=lv]'), 'Lv ' + lv);
      const bar = sc.querySelector('[data-f=bar]'); bar.style.width = (carry > 1e-9 ? 100 * Math.min(1, t / T) : 0) + '%'; bar.parentElement.classList.toggle('lim', isLim);
      setText(sc.querySelector('[data-f=rate]'), carry > 1e-9 ? `${fo(carry)} ${gd} · ${fo(caps[i])} ${gd} / s` : (p === 'W' && st.from ? `waiting for ${R[st.from].name.toLowerCase()}` : 'waiting'));
      setText(sc.querySelector('[data-f=sub]'), `${fo(L)} per trip · ${T.toFixed(1)}s${isLim ? (tied.length > 1 ? ' — tied for slowest' : ' — slowest') : nm ? ' · ×2 at Lv ' + nm : ''}`);
      { const gEl = sc.querySelector('[data-f=gain]'), solo = isLim && tied.length === 1; gEl.classList.toggle('hidden', !solo);
        if (solo) { const n = Math.max(1, Game.stepUpPlan(id, p, kBuy, d).n || 1), others = Game.PARTS.filter(x => x !== p), next = Math.min(...others.map(x => Game.partCap(id, x, d))), after = Math.min(Game.partCap(id, p, d, lv + n), next), gain = after - caps[i], nx = others.find(x => Game.partCap(id, x, d) === next);
          setHtml(gEl, `Upgrade${n > 1 ? ' ×' + n : ''} → <b>+${fo(gain)} ${gd}/s</b>${(ca => ca > next * 1.005 ? `, then ${Game.partName(id, nx)} is the limit` : ca >= next * 0.995 ? `, then tied with ${Game.partName(id, nx)}` : '')(Game.partCap(id, p, d, lv + n))}`); } }
      fillPartBtn(sc, id, p, false, d); });
    [1, 2].forEach(n => { const pc = dc.querySelector(`[data-pile="${n}"]`), up = n === 1 ? 'W' : 'C', down = n === 1 ? 'C' : 'H', amt = n === 1 ? P.a : P.b;
      const inflow = Math.min(...Game.PARTS.slice(0, n).map(p => Game.partCap(id, p, d))), outCap = Game.partCap(id, down, d), net = inflow - outCap, trip = Game.tripLoad(id, down, d), fill = Math.min(10, Math.round(10 * amt / Math.max(1e-9, trip * 3)));
      setText(pc.querySelector('[data-f=amt]'), `${fo(amt)} ${gd}`); setText(pc.querySelector('[data-f=lab]'), `waiting to ${Game.partName(id, down).toLowerCase()}`);
      pc.querySelectorAll('.pile-gauge i').forEach((g, k) => g.classList.toggle('on', k < fill));
      const even = Math.abs(net) <= Math.max(inflow, outCap) * 0.005;
      setText(pc.querySelector('[data-f=net]'), even ? `±0/s` : net > 0 ? `+${fo(net)}/s` : `+${fo(inflow)}/s`);
      setText(pc.querySelector('[data-f=why]'), even ? `${Game.partName(id, down).toLowerCase()} keeps pace` : net > 0 ? 'building up' : `limited by ${Game.partName(id, lim === 'H' ? up : (Game.PARTS.indexOf(lim) < n ? lim : up)).toLowerCase()}`);
      pc.classList.toggle('jam', net > 0 && !even && !starved); });
  }
  // ===== Beta 0.4.1: the building as a belt — one big slot per level in each part, belt cells between them, a mine cart per load =====
  const BV = { id: null, raf: 0 };
  const BELT_COL = ['#e8603c', '#f2a33a', '#bcd44a', '#38c9b4'];
  function beltView(cv, id) {
    const ctx = cv.getContext('2d'), st = Game.stepDef(id), feed = !!st.from, LANE = 5, SPEED = 170, T = 2.0;
    const PAD = 12, CELL = 11, CG = 3, SLOTH = 30, SG = 3, BEND = 16, ROWH = 78;
    let W = 0, H = 0, rows = [], SLOTW = 22, ores = [], lanes, slots, pops = [], laneT = 0, clock = 0, inAcc = 0, popT = 0, agg = {}, lastD = Game.depthOf(id);
    const lvOf = k => Game.partLv(id, Game.PARTS[k]);
    const unit = () => Game.partCap(id, 'W') / Math.max(1, lvOf(0)) * T; // what one cart carries: a slot's work for one turn
    const colAfter = k => feed ? BELT_COL[k + 1] : [BELT_COL[0], BELT_COL[1], BELT_COL[2]][k];
    function layout() {
      W = cv.clientWidth || 340; const Y1 = feed ? 30 + 44 : 34; H = Y1 + 2 * ROWH + 38;
      const dpr = devicePixelRatio || 1; cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const laneW = LANE * CELL + (LANE - 1) * CG, gap = 8;
      SLOTW = Math.max(12, Math.min(24, Math.floor((W - 2 * PAD - 30 - laneW - gap - 9 * SG) / 10)));
      const inner = laneW + gap + 10 * SLOTW + 9 * SG, x0 = Math.max(PAD + 15, (W - inner) / 2);
      rows = []; rows.x0 = x0; rows.top = 30;
      for (let k = 0; k < 3; k++) { const y = Y1 + k * ROWH, ltr = k % 2 === 0, cells = [], sl = [];
        if (k > 0 || feed) for (let i = 0; i < LANE; i++) { const off = i * (CELL + CG); cells.push(ltr ? { x: x0 + off, y: y - CELL / 2 } : { x: x0 + inner - CELL - off, y: y - CELL / 2 }); }
        for (let i = 0; i < 10; i++) { const off = laneW + gap + i * (SLOTW + SG); sl.push(ltr ? { x: x0 + off, y: y - SLOTH / 2 } : { x: x0 + inner - SLOTW - off, y: y - SLOTH / 2 }); }
        rows.push({ y, ltr, cells, slots: sl }); }
      ores = []; lanes = [0, 1, 2].map(() => Array(LANE).fill(null)); slots = [0, 1, 2].map(() => Array(10).fill(null));
    }
    const cellC = (k, i) => { const c = rows[k].cells[i]; return { x: c.x + CELL / 2, y: c.y + CELL / 2 }; };
    const slotC = (k, j) => { const s = rows[k].slots[j]; return { x: s.x + SLOTW / 2, y: s.y + SLOTH / 2 }; };
    function bendPts(side, y1, y2) { const x = side === 'r' ? W - PAD : PAD, e = side === 'r' ? x - BEND : x + BEND, m = (y1 + y2) / 2, out = [];
      const q = (a, c, b, t) => ({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });
      for (let i = 0; i <= 10; i++) out.push(q({ x: e, y: y1 }, { x, y: y1 }, { x, y: m }, i / 10)); for (let i = 1; i <= 10; i++) out.push(q({ x, y: m }, { x, y: y2 }, { x: e, y: y2 }, i / 10)); return out; }
    const moving = o => o.wp.length > 0;
    const pop = (x, y, text, color) => pops.push({ x, y, text, color, t: 0 });
    const tally = (key, n, x, y, color, unitTxt) => { const a = agg[key] || (agg[key] = { n: 0 }); a.n += n; a.x = x; a.y = y; a.color = color; a.unit = unitTxt; };
    function toLane(k, o, path) { o.wp = path; o.onArrive = () => { if (lanes[k][0]) o.dead = true; else lanes[k][0] = o; }; } // the real sale is counted by the game; the picture just drops the cart
    function tick(dt) {
      clock += dt;
      if (Game.depthOf(id) !== lastD) { lastD = Game.depthOf(id); layout(); pop(W / 2, rows[0].y - 4, `${Game.unitName(id)} ${lastD} opened`, '#7fd28f'); }
      for (const o of ores) { let left = SPEED * dt;
        while (left > 0 && o.wp.length) { const t = o.wp[0], dx = t.x - o.pos.x, dy = t.y - o.pos.y, d = Math.hypot(dx, dy);
          if (d <= left) { o.pos = { x: t.x, y: t.y }; o.wp.shift(); left -= d; } else { o.pos = { x: o.pos.x + dx / d * left, y: o.pos.y + dy / d * left }; left = 0; } }
        if (!o.wp.length && o.onArrive) { const f = o.onArrive; o.onArrive = null; f(); } }
      if (!feed) { const S = slots[0]; for (let j = 0; j < lvOf(0); j++) if (!S[j]) { const p = slotC(0, j), o = { pos: { x: p.x, y: p.y }, wp: [], r: 1, c: BELT_COL[0] }; ores.push(o); S[j] = { o, p: 0 }; } }
      else { const cf = Game.chainFlow(st.line).find(c => c.id === id), rate = cf ? cf.supply / st.ratio : 0; inAcc += rate * dt / Math.max(1e-9, unit());
        while (inAcc >= 1) { inAcc -= 1; if (lanes[0].filter(c => !c).length > ores.filter(o => o.incoming).length) { const o = { pos: { x: PAD, y: rows[0].y }, wp: [], c: BELT_COL[0], incoming: true }; ores.push(o); toLane(0, o, [cellC(0, 0)]); const f = o.onArrive; o.onArrive = () => { o.incoming = false; f(); }; } } }
      laneT += dt;
      if (laneT >= 0.06) { laneT = 0;
        for (let k = 0; k < 3; k++) { const L = lanes[k]; if (!rows[k].cells.length) continue;
          for (let i = LANE - 2; i >= 0; i--) if (L[i] && !moving(L[i]) && !L[i + 1]) { L[i + 1] = L[i]; L[i] = null; L[i + 1].wp = [cellC(k, i + 1)]; }
          const f = L[LANE - 1], S = slots[k]; if (f && !moving(f)) { const j = S.findIndex((s, i) => i < lvOf(k) && !s); if (j >= 0) { L[LANE - 1] = null; S[j] = { o: f, p: 0 }; f.wp = [slotC(k, j)]; } } } }
      for (let k = 0; k < 3; k++) { const S = slots[k], row = rows[k];
        for (let j = 0; j < 10; j++) { const s = S[j]; if (!s) continue; if (j >= lvOf(k)) { S[j] = null; s.o.dead = true; continue; } s.p += dt / T; if (moving(s.o)) { s.p = Math.min(s.p, 0.95); continue; } /* work starts as the cart is sent to the slot */
          if (k === 0 && !feed) s.o.r = 1.2 + 3 * Math.min(1, s.p);
          if (s.p < 1) continue; S[j] = null; const o = s.o, from = slotC(k, j); o.c = colAfter(k);
          if (k < 2) toLane(k + 1, o, [...bendPts(row.ltr ? 'r' : 'l', row.y, rows[k + 1].y), cellC(k + 1, 0)]);
          else { tally('made', unit(), from.x, from.y + 2, o.c, R[st.make].name.toLowerCase()); o.wp = [{ x: W - PAD - 2, y: row.y }]; o.onArrive = () => { o.dead = true; }; } } }
      ores = ores.filter(o => !o.dead);
      // the game's own sales at a full belt pop up where the goods pile up
      popT += dt; if (popT >= 1) { popT = 0; const r = Game.beltRate(id); for (const [p, k] of [['C', 1], ['H', 2]]) if (r[p] && r[p].g > 0) { const c = cellC(k, 0); tally('sold' + p, r[p].g, c.x, c.y - 12, '#e8c06a', 'gold'); } }
      if ((agg.t = (agg.t || 0) + dt) >= 0.6) { for (const key in agg) { const a = agg[key]; if (key !== 't' && a.n > 0) pop(a.x, a.y, `+${Game.fmt(a.n)} ${a.unit}`, a.color); } agg = {}; }
      for (const p of pops) p.t += dt; pops = pops.filter(p => p.t < 1.2);
    }
    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function cart(x, y, r, c) { const k = r / 4.2 * 0.8, w = 8 * k, h = 4.5 * k; ctx.fillStyle = c; ctx.shadowColor = c + 'cc'; ctx.shadowBlur = 7;
      ctx.beginPath(); ctx.moveTo(x - w, y - h); ctx.lineTo(x + w, y - h); ctx.lineTo(x + w * .8, y + h * .6); ctx.lineTo(x - w * .8, y + h * .6); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#0d0a08'; ctx.beginPath(); ctx.arc(x - w * .5, y + h * .9, 1.8 * k, 0, 7); ctx.arc(x + w * .5, y + h * .9, 1.8 * k, 0, 7); ctx.fill();
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x - w * .5, y + h * .9, 1.1 * k, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x + w * .5, y + h * .9, 1.1 * k, 0, 7); ctx.fill(); }
    function draw() {
      ctx.clearRect(0, 0, W, H); const hot = Game.bottleneckPart(id), hotK = hot === 'W' ? 0 : hot === 'C' ? 1 : hot === 'H' ? 2 : -1, f = Game.fmt;
      ctx.strokeStyle = '#3a2e24'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (let r = 0; r < 2; r++) { const pts = bendPts(rows[r].ltr ? 'r' : 'l', rows[r].y, rows[r + 1].y); ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); }
      ctx.lineWidth = 4; ctx.strokeStyle = '#1a1411';
      for (let r = 0; r < 3; r++) { const y = rows[r].y; ctx.beginPath(); ctx.moveTo(r === 0 && feed ? PAD : PAD + BEND, y); ctx.lineTo(r === 2 ? W - PAD : W - PAD - BEND, y); ctx.stroke(); }
      ctx.textAlign = 'left';
      if (feed) { const cf = Game.chainFlow(st.line).find(c => c.id === id), prev = Game.stepDef(Game.lineSteps(st.line)[Game.lineSteps(st.line).findIndex(x => x.id === id) - 1].id);
        ctx.font = '600 12px Inter, system-ui, sans-serif'; ctx.fillStyle = '#e8c06a'; const lab = `From the ${prev.name}`; ctx.fillText(lab, PAD + 4, rows.top); const lw = ctx.measureText(lab).width;
        ctx.font = '11px Inter, system-ui, sans-serif'; ctx.fillStyle = '#9c8f7c'; ctx.fillText(cf ? `${f(cf.supply)} ${R[st.from].name.toLowerCase()}/s in · uses ${f(cf.use)}/s` : '', PAD + 12 + lw, rows.top);
        ctx.font = '600 11px Inter, system-ui, sans-serif'; ctx.fillStyle = '#e8c06a'; ctx.fillText('› in', PAD, rows[0].y + 22); }
      { const nx = Game.nextStep(id); ctx.textAlign = 'right'; ctx.font = '600 11px Inter, system-ui, sans-serif'; ctx.fillStyle = '#e8c06a'; ctx.fillText(nx ? `to the ${nx.name} ›` : 'to the Storehouse ›', W - PAD - 2, rows[2].y + 26); }
      rows.forEach((row, k) => { const p = Game.PARTS[k], lv = lvOf(k), lx = rows.x0, ly = row.y - SLOTH / 2 - 13, isHot = k === hotK;
        ctx.textAlign = 'left'; ctx.font = '600 12.5px Inter, system-ui, sans-serif'; ctx.fillStyle = '#ede4d3'; const title = Game.partName(id, p) + (row.ltr ? '  →' : '  ←'); ctx.fillText(title, lx, ly); const tw = ctx.measureText(title).width;
        const busy = slots[k].filter((s, i) => s && i < lv && !moving(s.o)).length, cap = Game.partCap(id, p);
        ctx.font = isHot ? '700 11px Inter, system-ui, sans-serif' : '11px Inter, system-ui, sans-serif'; ctx.fillStyle = isHot ? '#ff8a6a' : '#9c8f7c';
        ctx.fillText(isHot ? `Lv ${lv} / 10 · ${f(cap)}/s · bottleneck, selling` : `Lv ${lv} / 10 · ${f(cap)}/s · ${busy}/${lv} busy`, lx + tw + 8, ly);
        if (isHot) { const pulse = 0.35 + 0.35 * Math.sin(clock * 6), a = row.slots[0], z = row.slots[lv - 1], x1 = Math.min(a.x, z.x) - 4, x2 = Math.max(a.x, z.x) + SLOTW + 4;
          ctx.save(); ctx.shadowColor = '#ff5a3c'; ctx.shadowBlur = 16 * pulse; ctx.strokeStyle = `rgba(255,90,60,${0.45 + pulse})`; ctx.lineWidth = 2; rr(x1, a.y - 4, x2 - x1, SLOTH + 8, 7); ctx.stroke(); ctx.restore(); }
        row.cells.forEach(c => { rr(c.x, c.y, CELL, CELL, 3); ctx.fillStyle = '#211a14'; ctx.fill(); ctx.strokeStyle = '#3a2e24'; ctx.lineWidth = 1; ctx.stroke(); });
        row.slots.forEach((s, i) => { rr(s.x, s.y, SLOTW, SLOTH, 4);
          if (i < lv) { ctx.fillStyle = '#2b2014'; ctx.fill(); ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 1.2; ctx.stroke(); } else { ctx.fillStyle = '#120e0b'; ctx.fill(); ctx.setLineDash([3, 3]); ctx.strokeStyle = '#3a2e24'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
          const sl = slots[k][i]; if (sl && !moving(sl.o)) { const h = (SLOTH - 4) * Math.min(1, sl.p); rr(s.x + 2, s.y + SLOTH - 2 - h, SLOTW - 4, h, 2); ctx.fillStyle = '#8a5a22'; ctx.fill(); } }); });
      for (const o of ores) cart(o.pos.x, o.pos.y, o.r && o.r < 4.2 ? o.r : 4.2, o.c);
      ctx.textAlign = 'center';
      for (const p of pops) { const u = p.t / 1.2; ctx.globalAlpha = 1 - u * u; ctx.font = '700 12px Inter, system-ui, sans-serif'; ctx.fillStyle = p.color; ctx.strokeStyle = '#0d0a08'; ctx.lineWidth = 3; ctx.strokeText(p.text, p.x, p.y - 22 * u); ctx.fillText(p.text, p.x, p.y - 22 * u); ctx.globalAlpha = 1; }
    }
    layout(); for (let i = 0; i < 60 * 20; i++) tick(1 / 60); pops = []; agg = {};
    return { tick, draw, layout, get w() { return W; } };
  }
  function beltLoop(t) {
    const cv = document.getElementById('belt-cv'); if (!BV.v || !cv || !cv.isConnected || !bldOpen || cv.offsetParent === null) { BV.raf = 0; return; }
    const dt = Math.min(0.05, (t - (BV.last || t)) / 1000); BV.last = t;
    if (cv.clientWidth && Math.abs(cv.clientWidth - BV.v.w) > 2) BV.v.layout();
    BV.v.tick(dt); BV.v.draw(); BV.raf = requestAnimationFrame(beltLoop);
  }
  function ensureBelt(id) { const cv = document.getElementById('belt-cv'); if (!cv) return; if (BV.id !== id || BV.cv !== cv) { BV.id = id; BV.cv = cv; BV.v = beltView(cv, id); BV.v.draw(); } if (!BV.raf) { BV.last = 0; BV.raf = requestAnimationFrame(beltLoop); } }
  // ===== Beta 0.4.3: the whole chain on one screen — every built building of the line as one snaking belt =====
  const CV = { lid: null, raf: 0 };
  const RAIN = ['#e8433c', '#ef6a3a', '#f2923a', '#f2c63a', '#d2dc48', '#86d44a', '#44c98c', '#38c4d0', '#4a92ea', '#8c6aea'];
  // Beta 0.4.7: upgrade buttons read "Upgrade" and the gold it costs; a ×1 / Max toggle sits at the top of the column
  const storeFull = k => (Game.S.res[k] || 0) >= Game.resCap(k) * 0.999; // nowhere left to go: sold where it waits (read from the Storehouse now, not a running average)
  const upMode = () => Game.S.settings.upBuy === 'max' ? 'max' : 1;
  const buyToggle = () => `<div class="vseg upseg" role="group" aria-label="Upgrade amount"><button data-upbuy="1" aria-pressed="${upMode() === 1}">×1</button><button data-upbuy="max" aria-pressed="${upMode() === 'max'}">Max</button></div>`;
  function wireBuyToggle(root) { root.querySelectorAll('[data-upbuy]').forEach(b => b.addEventListener('click', () => { Game.S.settings.upBuy = b.dataset.upbuy === 'max' ? 'max' : '1'; root.querySelectorAll('[data-upbuy]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); render(true); })); }
  function upBtnHtml(id, p) {
    const f = Game.fmt, lv = Game.partLv(id, p);
    if (lv >= 10) return `<span class="pu-l">Max level</span><span class="pu-c done">Lv 10</span>`;
    const plan = Game.stepUpPlan(id, p, upMode()), capped = !plan.n && Game.effLv(id, p) >= Game.levelCap();
    if (capped) return `<span class="pu-l">Upgrade</span><span class="pu-c small">bigger settlement</span>`;
    const cost = plan.n ? plan.cost.gold : Game.stepUpCost(id, p).gold;
    return `<span class="pu-l">${upMode() === 'max' && plan.n > 1 ? 'Upgrade ×' + plan.n : 'Upgrade'}</span><span class="pu-c${plan.n ? '' : ' poor'}">${ico(R.gold.icon, 13)}${f(cost)}</span>`;
  }
  function chainView(cv, stage, lid) {
    const ctx = cv.getContext('2d'), LANE = 4, SPEED = 170, T = 2.0, PAD = 12, CELL = 10, CG = 3, SLOTH = 24, SG = 3, BEND = 14, ROWH = 58, HEAD = 58, GUT = 70;
    const B = Game.lineSteps(lid).filter(st => Game.stepBuilt(st.id)).map((st, bi) => { const im = new Image(); im.src = artOf(st); return { st, id: st.id, bi, img: im, feed: !!st.from }; });
    let W = 0, H = 0, BW = 0, BR = 0, SLOTW = 20, ores = [], pops = [], clock = 0, agg = {}, x0 = 0;
    const lvOf = (b, k) => Game.partLv(b.id, Game.PARTS[k]);
    const unit = b => Game.partCap(b.id, 'W') / Math.max(1, lvOf(b, 0)) * T;
    const bh = HEAD + 3 * ROWH;
    function layout() {
      W = cv.clientWidth || 340; BW = W - GUT; BR = BW - PAD; H = B.length * bh + 14;
      const dpr = devicePixelRatio || 1; cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const laneW = LANE * CELL + (LANE - 1) * CG, gap = 6; SLOTW = Math.max(10, Math.min(22, Math.floor((BW - 2 * PAD - 28 - laneW - gap - 9 * SG) / 10)));
      const inner = laneW + gap + 10 * SLOTW + 9 * SG; x0 = Math.max(PAD + 14, (BW - inner) / 2);
      B.forEach((b, bi) => { const top = bi * bh; b.top = top; b.mirror = bi % 2 === 1; // the middle building runs the other way, so the belt snakes straight on
        b.rows = [0, 1, 2].map(k => { const y = top + HEAD + 20 + k * ROWH, ltr = (k % 2 === 0) !== b.mirror, cells = [], slots = [];
          if (k > 0 || b.feed) for (let i = 0; i < LANE; i++) { const off = i * (CELL + CG); cells.push(ltr ? { x: x0 + off, y: y - CELL / 2 } : { x: x0 + inner - CELL - off, y: y - CELL / 2 }); }
          for (let i = 0; i < 10; i++) { const off = laneW + gap + i * (SLOTW + SG); slots.push(ltr ? { x: x0 + off, y: y - SLOTH / 2 } : { x: x0 + inner - SLOTW - off, y: y - SLOTH / 2 }); }
          return { y, ltr, cells, slots }; });
        b.lanes = [0, 1, 2].map(() => Array(LANE).fill(null)); b.slots = [0, 1, 2].map(() => Array(10).fill(null)); b.laneT = 0; b.inAcc = 0; b.debt = 0; b.queue = []; b.D = Game.depthOf(b.id); });
      B.forEach((b, bi) => { const nb = B[bi + 1]; if (!nb) return; /* the transfer belt into the next building: carts wait here when it can't keep up */
        const pts = [...bend(b.rows[2].ltr ? 'r' : 'l', b.rows[2].y, nb.rows[0].y), cellC(nb, 0, 0)], cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
        nb.tr = { pts, cum, len: cum[cum.length - 1] }; nb.qMax = Math.max(3, Math.min(9, Math.floor(nb.tr.len / 13) - 1)); });
      ores = []; placeControls();
    }
    const cellC = (b, k, i) => { const c = b.rows[k].cells[i]; return { x: c.x + CELL / 2, y: c.y + CELL / 2 }; };
    const slotC = (b, k, j) => { const s = b.rows[k].slots[j]; return { x: s.x + SLOTW / 2, y: s.y + SLOTH / 2 }; };
    function bend(side, y1, y2) { const x = side === 'r' ? BR : PAD, e = side === 'r' ? x - BEND : x + BEND, m = (y1 + y2) / 2, out = [];
      const q = (a, c, d, t) => ({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * d.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * d.y });
      for (let i = 0; i <= 10; i++) out.push(q({ x: e, y: y1 }, { x, y: y1 }, { x, y: m }, i / 10)); for (let i = 1; i <= 10; i++) out.push(q({ x, y: m }, { x, y: y2 }, { x: e, y: y2 }, i / 10)); return out; }
    const moving = o => o.wp.length > 0;
    function trAt(tr, d) { d = Math.max(0, Math.min(tr.len, d)); let i = 1; while (i < tr.cum.length - 1 && tr.cum[i] < d) i++; const a = tr.pts[i - 1], z = tr.pts[i], u = (d - tr.cum[i - 1]) / Math.max(1e-9, tr.cum[i] - tr.cum[i - 1]); return { x: a.x + (z.x - a.x) * u, y: a.y + (z.y - a.y) * u }; }
    function trPath(tr, d) { const out = []; for (let i = 1; i < tr.pts.length && tr.cum[i] < d; i++) out.push(tr.pts[i]); out.push(trAt(tr, d)); return out; }
    const qDist = (nb, i) => nb.tr.len - 12 - i * 13; /* queue spot i, counted back from the building's door */
    function restack(nb) { nb.queue.forEach((q, i) => { q.spot = i; if (q.o.onArrive) return; const want = trAt(nb.tr, qDist(nb, i)); if (Math.abs(q.o.pos.x - want.x) > 0.5 || Math.abs(q.o.pos.y - want.y) > 0.5) q.o.wp = [want]; }); }
    const tally = (key, n, x, y, color, u) => { const a = agg[key] || (agg[key] = { n: 0 }); a.n += n; a.x = x; a.y = y; a.color = color; a.unit = u; };
    function toLane(b, k, o, path) { o.wp = path; o.onArrive = () => { if (b.lanes[k][0]) o.dead = true; else b.lanes[k][0] = o; }; }
    const hotK = b => { const p = Game.bottleneckPart(b.id); return p === 'W' ? 0 : p === 'C' ? 1 : p === 'H' ? 2 : -1; };
    let fitT = 0;
    function tick(dt) {
      clock += dt;
      { const grown = B.find(b => Game.depthOf(b.id) !== b.D); if (grown) { const D = Game.depthOf(grown.id); layout(); for (let i = 0; i < 60 * 20; i++) tick(1 / 60); pops = []; agg = {}; pops.push({ x: BW / 2, y: grown.rows[0].y - 4, text: `${Game.unitName(grown.id)} ${D} opened`, color: '#7fd28f', t: 0 }); } } /* Beta 0.4.7: a new depth rebuilds the belt, so no cart is left stranded */
      if ((fitT += dt) >= 0.25) { fitT = 0; const CF = Game.chainFlow(lid); /* the waiting line follows the numbers at once: once the next building can take everything, the backlog clears */
        B.forEach((b, bi) => { if (!b.tr || !b.queue.length) return; const up = CF.find(c => c.id === B[bi - 1].id); if (up && up.out > 1e-9 && up.spare / up.out <= 0.03) { if (b.queue.length > 1) { if (!b.debt) b.debt = unit(b) * b.st.ratio; b.queue.splice(1).forEach(q => { q.o.dead = true; b.debt = Math.max(1e-9, b.debt - q.left); }); restack(b); } } }); } /* their goods go straight in */
      for (const o of ores) { let left = SPEED * dt;
        while (left > 0 && o.wp.length) { const t = o.wp[0], dx = t.x - o.pos.x, dy = t.y - o.pos.y, d = Math.hypot(dx, dy);
          if (d <= left) { o.pos = { x: t.x, y: t.y }; o.wp.shift(); left -= d; } else { o.pos = { x: o.pos.x + dx / d * left, y: o.pos.y + dy / d * left }; left = 0; } }
        if (!o.wp.length && o.onArrive) { const f = o.onArrive; o.onArrive = null; f(); } }
      B.forEach((b, bi) => {
        if (!b.feed) { const S = b.slots[0]; for (let j = 0; j < lvOf(b, 0); j++) if (!S[j]) { const p = slotC(b, 0, j), o = { pos: { ...p }, wp: [], r: 1, c: RAIN[0] }; ores.push(o); S[j] = { o, p: 0 }; } }
        else if (b.tr && !b.lanes[0][0]) { /* the next cart in takes what it needs from the carts waiting on the transfer belt */
          if (!b.debt) b.debt = unit(b) * b.st.ratio;
          while (b.debt > 1e-9 && b.queue.length) { const q = b.queue[0]; if (q.o.onArrive || moving(q.o)) break; const d = Math.min(b.debt, q.left); q.left -= d; b.debt -= d; if (q.left <= 1e-9) { q.o.dead = true; b.queue.shift(); restack(b); } }
          if (b.debt <= 1e-9) { b.debt = 0; const e = cellC(b, 0, 0), o = { pos: { x: e.x, y: e.y }, wp: [], c: RAIN[bi * 3] }; ores.push(o); b.lanes[0][0] = o; } }
        b.laneT += dt;
        if (b.laneT >= 0.06) { b.laneT = 0;
          for (let k = 0; k < 3; k++) { const L = b.lanes[k]; if (!b.rows[k].cells.length) continue;
            for (let i = LANE - 2; i >= 0; i--) if (L[i] && !moving(L[i]) && !L[i + 1]) { L[i + 1] = L[i]; L[i] = null; L[i + 1].wp = [cellC(b, k, i + 1)]; }
            const f = L[LANE - 1], S = b.slots[k]; if (f && !moving(f)) { const j = S.findIndex((s, i) => i < lvOf(b, k) && !s); if (j >= 0) { L[LANE - 1] = null; S[j] = { o: f, p: 0 }; f.wp = [slotC(b, k, j)]; } } } }
        for (let k = 0; k < 3; k++) { const S = b.slots[k], row = b.rows[k];
          for (let j = 0; j < 10; j++) { const s = S[j]; if (!s) continue; if (j >= lvOf(b, k)) { S[j] = null; s.o.dead = true; continue; } s.p += dt / (T * (0.88 + 0.024 * j)); if (moving(s.o)) { s.p = Math.min(s.p, 0.95); continue; }
            if (k === 0 && !b.feed) s.o.r = 1.2 + 3 * Math.min(1, s.p);
            if (s.p < 1) continue; S[j] = null; const o = s.o, from = slotC(b, k, j); o.c = RAIN[Math.min(RAIN.length - 1, bi * 3 + k + 1)];
            if (k < 2) toLane(b, k + 1, o, [...bend(row.ltr ? 'r' : 'l', row.y, b.rows[k + 1].y), cellC(b, k + 1, 0)]);
            else { tally(b.id + 'm', unit(b), from.x, from.y + 2, o.c, R[b.st.make].name.toLowerCase());
              const nb = B[bi + 1]; if (nb && nb.tr) { if (nb.queue.length >= nb.qMax) { /* the next building is full: this cart goes to the Storehouse, or is sold where it waits */
                  const tail = qDist(nb, nb.qMax), at = trAt(nb.tr, tail), amt = unit(b), mk = b.st.make; o.wp = trPath(nb.tr, tail); /* it rolls to the back of the queue: sold right there if the Storehouse is full too */
                  o.onArrive = () => { o.dead = true; const sold2 = storeFull(mk), g = amt * ((CONFIG.resources[mk] || {}).sell || 0) * (CONFIG.kingdom.autoSell || 0.25);
                    if (sold2) tally(nb.id + 'sell', g, at.x - 70, at.y + 4, '#e8c06a', 'gold'); else tally(nb.id + 'store', amt, at.x - 90, at.y + 4, '#9c8f7c', `${R[mk].name.toLowerCase()} stored`); }; }
                else { const q = { o, left: unit(b), spot: nb.queue.length }; nb.queue.push(q); o.wp = trPath(nb.tr, qDist(nb, q.spot)); o.onArrive = () => { restack(nb); }; } } /* it waits on the transfer belt until the next building takes it */
              else { o.wp = [{ x: BR, y: row.y }]; o.onArrive = () => { o.dead = true; }; } } } } });
      ores = ores.filter(o => !o.dead);
      if ((agg.t = (agg.t || 0) + dt) >= 0.8) { B.forEach(b => { const r = Game.beltRate(b.id); for (const [p, k] of [['C', 1], ['H', 2]]) if (r[p] && r[p].g * 0.8 >= 0.05) { const c = b.rows[k].cells[0]; if (c) tally(b.id + p, r[p].g * 0.8, c.x, c.y - 10, '#e8c06a', 'gold'); } });
        for (const key in agg) { const a = agg[key]; if (key !== 't' && a.n > 0) pops.push({ x: a.x, y: a.y, text: `+${Game.fmt(a.n)} ${a.unit}`, color: a.color, t: 0 }); } agg = {}; }
      for (const p of pops) p.t += dt; pops = pops.filter(p => p.t < 1.2);
    }
    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function cart(x, y, r, c) { const k = r / 4.2 * 0.75, w = 8 * k, h = 4.5 * k; ctx.fillStyle = c; ctx.shadowColor = c + 'cc'; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.moveTo(x - w, y - h); ctx.lineTo(x + w, y - h); ctx.lineTo(x + w * .8, y + h * .6); ctx.lineTo(x - w * .8, y + h * .6); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#0d0a08'; ctx.beginPath(); ctx.arc(x - w * .5, y + h * .9, 1.7 * k, 0, 7); ctx.arc(x + w * .5, y + h * .9, 1.7 * k, 0, 7); ctx.fill(); }
    function draw() {
      ctx.clearRect(0, 0, W, H); const f = Game.fmt, CF = Game.chainFlow(lid);
      B.forEach((b, bi) => { const cf = CF.find(c => c.id === b.id), hk = hotK(b);
        if (bi) { ctx.strokeStyle = '#2a211a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(PAD, b.top + 2); ctx.lineTo(W - PAD, b.top + 2); ctx.stroke(); }
        if (b.img.complete && b.img.naturalWidth) ctx.drawImage(b.img, PAD + 20, b.top + 6, 40, 30);
        ctx.textAlign = 'left'; ctx.font = '700 15px Cinzel, Georgia, serif'; ctx.fillStyle = '#e8c06a'; ctx.fillText(b.st.name, PAD + 66, b.top + 22);
        ctx.font = '11px Inter, system-ui, sans-serif'; ctx.fillStyle = '#9c8f7c'; const sub = `${Game.unitName(b.id)} ${Game.depthOf(b.id)} · ${f(cf ? cf.out : Game.stepOutput(b.id))} ${R[b.st.make].name.toLowerCase()}/s`; ctx.fillText(sub, PAD + 66, b.top + 36);
        if (B.length > 1 && Game.slowestInLine(lid) === b.id) { const sw = ctx.measureText(sub).width; ctx.font = '700 10.5px Inter, system-ui, sans-serif'; ctx.fillStyle = '#ffb347'; ctx.fillText('· slowest', PAD + 66 + sw + 5, b.top + 36); }
        if (bi) { const up = CF.find(c => c.id === B[bi - 1].id); if (up && up.out > 1e-9) { const took = up.out - up.spare, pct = took / up.out; /* what the transfer belt carries on, and what it can't */
          ctx.textAlign = 'right'; ctx.font = '600 10.5px Inter, system-ui, sans-serif'; const gd = R[B[bi - 1].st.make].name.toLowerCase();
          if (pct < 0.97) { const sold = storeFull(B[bi - 1].st.make), y = B[bi - 1].rows[2].y + 27; ctx.fillStyle = '#ffb347'; ctx.fillText(`${b.st.name} takes ${f(took)} of ${f(up.out)} ${gd}/s · rest ${sold ? 'sold' : 'stored'}`, BR - BEND - 6, y); }
          ctx.textAlign = 'left'; } }
        ctx.strokeStyle = '#3a2e24'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        for (let r = 0; r < 2; r++) { const pts = bend(b.rows[r].ltr ? 'r' : 'l', b.rows[r].y, b.rows[r + 1].y); ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); }
        if (B[bi + 1]) { const pts = bend(b.rows[2].ltr ? 'r' : 'l', b.rows[2].y, B[bi + 1].rows[0].y); ctx.strokeStyle = '#4a3a2a'; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); }
        ctx.lineWidth = 3; ctx.strokeStyle = '#1a1411';
        for (let r = 0; r < 3; r++) { const y = b.rows[r].y; ctx.beginPath(); ctx.moveTo(PAD + BEND, y); ctx.lineTo(BR - BEND, y); ctx.stroke(); }
        b.rows.forEach((row, k) => { const lv = lvOf(b, k), isHot = k === hk, lx = x0, ly = row.y - SLOTH / 2 - 11;
          ctx.textAlign = 'left'; ctx.font = '600 11.5px Inter, system-ui, sans-serif'; ctx.fillStyle = '#ede4d3'; const t = Game.partName(b.id, Game.PARTS[k]) + (row.ltr ? ' →' : ' ←'); ctx.fillText(t, lx, ly); const tw = ctx.measureText(t).width;
          ctx.font = isHot ? '700 10.5px Inter, system-ui, sans-serif' : '10.5px Inter, system-ui, sans-serif'; ctx.fillStyle = isHot ? '#ff8a6a' : '#9c8f7c'; ctx.fillText(isHot ? `Lv ${lv} · bottleneck, selling` : `Lv ${lv} / 10 · ${f(Game.partCap(b.id, Game.PARTS[k]))}/s`, lx + tw + 6, ly);
          if (isHot) { const p = 0.35 + 0.35 * Math.sin(clock * 6), a = row.slots[0], z = row.slots[lv - 1], x1 = Math.min(a.x, z.x) - 3, x2 = Math.max(a.x, z.x) + SLOTW + 3;
            ctx.save(); ctx.shadowColor = '#ff5a3c'; ctx.shadowBlur = 14 * p; ctx.strokeStyle = `rgba(255,90,60,${0.45 + p})`; ctx.lineWidth = 2; rr(x1, a.y - 3, x2 - x1, SLOTH + 6, 6); ctx.stroke(); ctx.restore(); }
          row.cells.forEach(c => { rr(c.x, c.y, CELL, CELL, 3); ctx.fillStyle = '#211a14'; ctx.fill(); ctx.strokeStyle = '#3a2e24'; ctx.lineWidth = 1; ctx.stroke(); });
          row.slots.forEach((s, i) => { rr(s.x, s.y, SLOTW, SLOTH, 4);
            if (i < lv) { ctx.fillStyle = '#2b2014'; ctx.fill(); ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 1.1; ctx.stroke(); } else { ctx.fillStyle = '#120e0b'; ctx.fill(); ctx.setLineDash([3, 3]); ctx.strokeStyle = '#3a2e24'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
            const sl = b.slots[k][i]; if (sl && !moving(sl.o)) { const h = (SLOTH - 4) * Math.min(1, sl.p); rr(s.x + 2, s.y + SLOTH - 2 - h, SLOTW - 4, h, 2); ctx.fillStyle = '#8a5a22'; ctx.fill(); } }); }); });
      { const last = B[B.length - 1]; if (last) { const nx = Game.nextStep(last.id); ctx.textAlign = 'right'; ctx.font = '600 11px Inter, system-ui, sans-serif'; ctx.fillStyle = '#e8c06a'; ctx.fillText(nx ? `to the ${nx.name} ›` : 'to the Storehouse ›', BR, last.rows[2].y + 24); } }
      for (const o of ores) { if (o.fade) ctx.globalAlpha = Math.max(0.15, 1 - ((o.fadeT = (o.fadeT || 0) + 1 / 60) * 3)); cart(o.pos.x, o.pos.y, o.r && o.r < 4.2 ? o.r : 4.2, o.c); ctx.globalAlpha = 1; }
      ctx.textAlign = 'center';
      for (const p of pops) { const u = p.t / 1.2; ctx.globalAlpha = 1 - u * u; ctx.font = '700 11.5px Inter, system-ui, sans-serif'; ctx.fillStyle = p.color; ctx.strokeStyle = '#0d0a08'; ctx.lineWidth = 3; ctx.strokeText(p.text, p.x, p.y - 20 * u); ctx.fillText(p.text, p.x, p.y - 20 * u); ctx.globalAlpha = 1; }
    }
    // upgrade buttons beside each row; the next-depth button beside the building's name once all three are Lv 10
    function placeControls() {
      stage.querySelectorAll('.pup,.pdeep,.pname-go').forEach(e => e.remove());
      B.forEach(b => {
        b.ups = b.rows.map((row, k) => { const el = document.createElement('button'), p = Game.PARTS[k]; el.className = 'pup'; el.style.left = (BW + 2) + 'px'; el.style.width = (GUT - 6) + 'px'; el.style.top = (row.y - 19) + 'px'; el.style.height = '38px';
          el.setAttribute('aria-label', `Upgrade ${b.st.name} ${Game.partName(b.id, p)}`); el.addEventListener('click', () => { if (Game.upgradeStep(b.id, p, upMode())) { flash(el); render(true); } }); stage.appendChild(el); return el; });
        const d = document.createElement('button'); d.className = 'pdeep'; d.style.right = '4px'; d.style.top = (b.top + 6) + 'px'; d.addEventListener('click', () => { if (Game.dig(b.id)) { prodKey = ''; render(true); } }); b.deep = d; stage.appendChild(d);
        const go = document.createElement('button'); go.className = 'pname-go'; go.style.left = (PAD + 16) + 'px'; go.style.top = (b.top + 4) + 'px'; go.style.width = '160px'; go.style.height = '38px'; go.setAttribute('aria-label', `Open the ${b.st.name} on its own`);
        go.addEventListener('click', () => { Game.S.settings.chainView = 'one'; bldKey = ''; openBld(b.id); }); stage.appendChild(go); });
      sync();
    }
    function sync() { const f = Game.fmt; B.forEach(b => { if (!b.ups) return; const maxed = Game.depthMaxed(b.id), hk = hotK(b);
      b.ups.forEach((el, k) => { const p = Game.PARTS[k], lv = Game.partLv(b.id, p), plan = Game.stepUpPlan(b.id, p, upMode());
        el.hidden = maxed; el.disabled = !plan.n; el.classList.toggle('alarm', k === hk && lv < 10);
        const html = upBtnHtml(b.id, p); if (el.__h !== html) { el.innerHTML = html; el.__h = html; } });
      const room = Game.digRoom(b.id), dh = room ? `<b>${b.st.dig || 'Go deeper'}</b><small>${Game.unitName(b.id)} ${Game.depthOf(b.id) + 1} · ${f(Game.digCost(b.id).gold)} g</small>` : `<b>${Game.unitName(b.id)} ${Game.depthOf(b.id) + 1}</b><small>needs a bigger settlement</small>`;
      b.deep.hidden = !maxed; b.deep.disabled = !Game.canDig(b.id); b.deep.classList.toggle('ready', room); if (b.deep.__h !== dh) { b.deep.innerHTML = dh; b.deep.__h = dh; } }); }
    layout(); for (let i = 0; i < 60 * 30; i++) tick(1 / 60); pops = []; agg = {};
    return { tick, draw, layout, sync, get w() { return W; }, get n() { return B.length; }, get dbg() { return { ores: ores.length, lanes: B.map(b => b.lanes.map(l => l.filter(Boolean).length).join('/')), slots: B.map(b => b.slots.map(l => l.filter(Boolean).length).join('/')) }; } };
  }
  function chainLoop(t) {
    const cv = document.getElementById('chain-cv'); if (!CV.v || !cv || !cv.isConnected || cv.offsetParent === null) { CV.raf = 0; return; }
    const dt = Math.min(0.05, (t - (CV.last || t)) / 1000); CV.last = t;
    if (cv.clientWidth && Math.abs(cv.clientWidth - CV.v.w) > 2) CV.v.layout();
    CV.v.tick(dt); CV.v.draw(); if ((CV.st = (CV.st || 0) + dt) > 0.25) { CV.st = 0; CV.v.sync(); } CV.raf = requestAnimationFrame(chainLoop);
  }
  function ensureChain(lid) { const cv = document.getElementById('chain-cv'), stage = document.getElementById('chain-stage'); if (!cv) return;
    const n = Game.lineSteps(lid).filter(st => Game.stepBuilt(st.id)).length;
    if (CV.lid !== lid || CV.cv !== cv || !CV.v || CV.v.n !== n) { CV.lid = lid; CV.cv = cv; CV.v = chainView(cv, stage, lid); CV.v.draw(); } if (!CV.raf) { CV.last = 0; CV.raf = requestAnimationFrame(chainLoop); } }
  const viewToggle = mode => `<div class="vseg" role="group" aria-label="View"><button data-view="chain" aria-pressed="${mode === 'chain'}" title="The whole chain">Chain</button><button data-view="one" aria-pressed="${mode !== 'chain'}" title="One building">One</button></div>`;
  function wireToggle(box) { box.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { Game.S.settings.chainView = b.dataset.view; bldKey = ''; render(true); })); }
  function renderChainBld(id, st) {
    const S = Game.S, f = Game.fmt, box = $('bld-view'), lid = st.line, line = CONFIG.kingdom.lines[lid], steps = Game.lineSteps(lid), last = steps.filter(x => Game.stepBuilt(x.id)).pop() || st, key = 'chain|' + lid;
    if (bldKey !== key) { bldKey = key;
      setHtml(box, `<div class="card belt-card chain-card">
          <div class="belt-army hidden" data-f="army"></div>
          <div class="belt-head"><div class="belt-title"><div><h3>${{ forest: 'Wood', mine: 'Arms', farm: 'Food' }[lid] || line.name} chain</h3><p>${steps.map(x => R[x.make].name.toLowerCase()).join(' → ')}</p></div></div>
            <div class="belt-hr">${viewToggle('chain')}<div class="belt-out">Out<b><span data-f="outico"></span><span data-f="out"></span></b></div></div></div>
          <div class="up-bar"><span class="up-gold" data-f="ugold"></span><span>Upgrade</span>${buyToggle()}</div>
          <div class="chain-stage" id="chain-stage"><canvas id="chain-cv" aria-label="The whole ${line.name} as one belt"></canvas></div>
          <div class="tiny dim belt-note">Tap a building's name to open it on its own. Colours run red to violet along the whole chain.</div>
        </div>`);
      wireToggle(box); wireBuyToggle(box); setHtml(box.querySelector('[data-f=outico]'), ico(R[last.make].icon, 20)); CV.lid = null; glowKey = ''; }
    ensureChain(lid);
    { const cf = Game.chainFlow(lid).find(c => c.id === last.id), out = cf ? cf.out : 0; setText(box.querySelector('[data-f=out]'), `${out < 10 ? out.toFixed(2) : f(out)} ${R[last.make].name.toLowerCase()}/s`); }
    { const ab = box.querySelector('[data-f=army]'), bl = armyLimit(), W = bl && Object.values(CONFIG.kingdom.army.lines).find(x => x.good === bl), mine = W && W.line === lid, slow = mine ? Game.slowestInLine(lid) : null;
      ab.classList.toggle('hidden', !mine); if (mine) setHtml(ab, `<b>⚔ The army waits on ${R[bl].name.toLowerCase()}</b> — soldiers train as fast as it arrives (+${Game.soldiersPerMin().rate.toFixed(1)}/min). The slowest building here is the <b>${Game.stepDef(slow || st.id).name}</b> — upgrade its weakest part (<b>${Game.partName(slow || st.id, Game.limitPart(slow || st.id))}</b>).`); }
  }
  function armyLimit() { if (!Game.barracksBuilt() || Game.phase() !== 3) return null; const b = Game.soldiersPerMin().by; return b === 'barracks' ? null : b; } // Beta 0.4.4: steady, not the stock left this second
  function upGold(box) { const e = box.querySelector('[data-f=ugold]'); if (e) setHtml(e, `${ico(R.gold.icon, 15)} <b>${Game.fmt(Game.S.res.gold || 0)}</b>`); } // Beta 0.5.3: your gold, right above the upgrade buttons
  function renderBld() {
    const S = Game.S, f = Game.fmt, id = bldOpen, st = Game.stepDef(id), box = $('bld-view'); if (!st || !Game.stepBuilt(id)) { closeBld(); return; }
    if (S.settings.chainView === 'chain') { renderChainBld(id, st); upGold(box); return; }
    const nx = Game.nextStep(id), D = Game.depthOf(id), key = 'one|' + id + '|' + kBuy + '|' + (nx ? nx.id : '');
    if (bldKey !== key) { bldKey = key;
      const stock = nx ? `<div class="kstock"><div class="kstock-head"><span>Keep ${R[st.make].name.toLowerCase()} in stock</span><span class="kstock-n" data-f="stn"></span></div><div class="seg kstock-seg">${Game.STOCK_MODES.map(m => `<button data-stock="${m}">${m === 'auto' ? 'Auto' : m === 0 ? '0' : m === 1 ? 'Full' : m === 0.5 ? '½' : '¼'}</button>`).join('')}</div><div class="tiny kstock-why" data-f="stwhy"></div></div>` : '';
      setHtml(box, `<div class="card supply-card"><div class="chain-strip" data-f="chain"></div><div class="tiny oflow hidden" data-f="oflow"></div></div>
        <div class="card belt-card">
          <div class="belt-army hidden" data-f="army"></div>
          <div class="belt-head"><div class="belt-title"><img src="${artOf(st)}" srcset="${artOf(st)} 1x, assets/buildings/${st.art || st.id}@2x.webp 2x" alt=""><div><h3>${st.name}</h3><p><span data-f="depth"></span> · makes <b>${R[st.make].name.toLowerCase()}</b></p></div></div>
            <div class="belt-hr">${viewToggle('one')}<div class="belt-out">Output<b><span data-f="outico"></span><span data-f="out"></span></b></div></div></div>
          <canvas id="belt-cv" aria-label="${st.name}: goods move through ${Game.PARTS.map(p => Game.partName(id, p)).join(', ')}"></canvas>
          <div class="up-bar"><span class="up-gold" data-f="ugold"></span><span>Upgrade</span>${buyToggle()}</div>
          <div class="belt-ups">${Game.PARTS.map(p => `<button class="belt-up" data-part="${p}" data-id="${id}"><span class="pu-n"><span data-f="pn${p}">${Game.partName(id, p)}</span> <span data-f="pl${p}"></span></span><span class="pu-b" data-f="pc${p}"></span></button>`).join('')}
            <button class="belt-deeper hidden" data-dig><span data-f="dt"></span><small data-f="ds"></small><span class="cost" data-f="dc"></span></button></div>
          <div class="tiny dim belt-note" data-f="note"></div>
        </div>${stock}`);
      { const ch = box.querySelector('[data-f=chain]'); ch.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) openBld(g.dataset.go); });
        ch.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); openBld(g.dataset.go); } }); }
      box.querySelectorAll('.belt-up').forEach(b => b.addEventListener('click', () => { if (Game.upgradeStep(id, b.dataset.part, upMode())) { flash(b); render(true); } })); wireBuyToggle(box);
      box.querySelector('[data-dig]').addEventListener('click', () => { if (Game.dig(id)) { prodKey = ''; render(true); } });
      box.querySelectorAll('[data-stock]').forEach(b => b.addEventListener('click', () => { const v = b.dataset.stock; if (Game.setStockMode(st.make, v === 'auto' ? 'auto' : +v)) { Game.save(); render(true); } }));
      setHtml(box.querySelector('[data-f=outico]'), ico(R[st.make].icon, 20)); wireToggle(box);
      BV.id = null; glowKey = ''; }
    ensureBelt(id); upGold(box);
    const fo = v => v < 10 ? v.toFixed(2) : f(v), gd = R[st.make].name.toLowerCase(), cfo = Game.chainFlow(st.line).find(c => c.id === id), out = cfo ? cfo.out : Game.stepOutput(id); // what it turns out: its slowest part, or what reaches it
    setText(box.querySelector('[data-f=depth]'), `${Game.unitName(id)} ${D}`);
    setText(box.querySelector('[data-f=out]'), `${fo(out)} ${gd}/s`);
    { const maxed = Game.depthMaxed(id), hot = Game.bottleneckPart(id);
      Game.PARTS.forEach(p => { const b = box.querySelector(`.belt-up[data-part="${p}"]`), lv = Game.partLv(id, p), plan = Game.stepUpPlan(id, p, upMode());
        b.classList.toggle('hidden', maxed); b.disabled = !plan.n; b.classList.toggle('alarm', hot === p && lv < 10);
        setText(b.querySelector(`[data-f=pl${p}]`), `· Lv ${lv}`);
        setHtml(b.querySelector(`[data-f=pc${p}]`), upBtnHtml(id, p)); });
      const db = box.querySelector('[data-dig]'), room = Game.digRoom(id); db.classList.toggle('hidden', !maxed); db.disabled = !Game.canDig(id);
      if (maxed) { setText(db.querySelector('[data-f=dt]'), `${st.dig || 'Go deeper'} · ${Game.unitName(id)} ${D + 1}`);
        setText(db.querySelector('[data-f=ds]'), room ? `${Game.unitName(id)} ${D} folds away · ${Game.unitName(id)} ${D + 1} starts at Lv 1 making ${fo(Game.stepOutput(id))} ${gd}/s` : `A bigger settlement is needed before ${Game.unitName(id)} ${D + 1}`);
        setHtml(db.querySelector('[data-f=dc]'), room ? costHtml(Game.digCost(id)).replace(/<span class="cost-name">[^<]*<\/span>/g, '') : ''); }
      const cfN = Game.chainFlow(st.line).find(c => c.id === id), nxN = Game.nextStep(id), spill = cfN && nxN && Game.stepBuilt(nxN.id) && cfN.out > 1e-9 && cfN.spare / cfN.out > 0.03;
      setHtml(box.querySelector('[data-f=note]'), spill ? `<b class="warn">The ${nxN.name} takes only ${fo(cfN.out - cfN.spare)} of your ${fo(cfN.out)} ${gd}/s.</b> The rest goes to the Storehouse — upgrade the ${nxN.name} to use it. <button class="belt-go" data-go-next="${nxN.id}">Go to the ${nxN.name} ›</button>` : hot ? `<b class="warn">${Game.partName(id, hot)} can't keep up</b> — goods are sold cheap at its belt. Upgrade it.` : maxed ? '' : `Each level adds a slot. With all three at Lv 10, ${Game.unitName(id)} ${D + 1} opens and starts where this one ends.`);
      }
    { // the army's bottleneck, told where it can be fixed: in the chain that is short
      const ab = box.querySelector('[data-f=army]'), bl = armyLimit(), A = CONFIG.kingdom.army.lines, W = bl && Object.values(A).find(x => x.good === bl);
      const mine = W && W.line === st.line, slow = mine ? Game.slowestInLine(st.line) : null, lname = W ? { forest: 'Wood', mine: 'Arms', farm: 'Food' }[W.line] : '';
      ab.classList.toggle('hidden', !mine);
      if (mine) { const weak = Game.limitPart(id), me = slow === id || !slow;
        setHtml(ab, `<b>⚔ The army waits on ${R[bl].name.toLowerCase()}</b> — soldiers train as fast as it arrives (+${Game.soldiersPerMin().rate.toFixed(1)}/min). ${me ? `This is the slowest building in the ${lname} chain — upgrade <b>${Game.partName(id, weak)}</b> (its weakest part).` : `The ${lname} chain's slowest building is the <b>${Game.stepDef(slow).name}</b>.`}${me ? '' : ` <button class="belt-go" data-go-slow="${slow}">Go to the ${Game.stepDef(slow).name} ›</button>`}`);
        box.querySelectorAll('.belt-up').forEach(b => b.classList.toggle('army', me && b.dataset.part === weak && !b.classList.contains('alarm'))); }
      else box.querySelectorAll('.belt-up').forEach(b => b.classList.remove('army')); }
    { const o = Game.overflowRate(st.make), oe = box.querySelector('[data-f=oflow]'), su = o.u, sg = o.g; oe.classList.toggle('hidden', !(su > 1e-6));
      if (su > 1e-6) setHtml(oe, `<b>Storehouse full.</b> ${fo(su)} ${gd}/s is sold off cheap <b class="good">(+${fo(sg)} gold/s)</b> — expand the Storehouse in the Keep to keep it.`); }
    { const CF = Game.chainFlow(st.line), me = CF.findIndex(c => c.id === id), rn = k => R[k].name.toLowerCase();
      setHtml(box.querySelector('[data-f=chain]'), CF.map((c, i) => `${i ? '<span class="cs-ar">→</span>' : ''}<div class="cs-b${i === me ? ' me' : ' go'}"${i === me ? ' aria-current="true"' : ` data-go="${c.id}" role="button" tabindex="0" aria-label="Open the ${c.name}"`}><span class="tiny dim">${c.name}${i === me ? '' : ' ›'}</span><b>${fo(c.out)}</b><span class="tiny dim">${rn(c.make)}/s</span></div>`).join('')); }
    if (box.querySelector('[data-f=stn]')) { const k = st.make, T = Game.stockTarget(k), have = Math.floor(S.res[k] || 0), nxn = nx ? nx.name : 'next building';
      box.querySelectorAll('[data-stock]').forEach(b => b.classList.toggle('active', String(T.mode) === b.dataset.stock));
      setText(box.querySelector('[data-f=stn]'), `${f(Math.min(have, T.target))} / ${f(T.target)}`);
      const why = box.querySelector('[data-f=stwhy]');
      if (T.target <= 0) setHtml(why, `<span class="dim">Nothing needed — every ${R[k].name.toLowerCase()} feeds the ${nxn}.</span>`);
      else if (have < T.target) setHtml(why, `<span class="kstock-fill">${T.share < 1 ? 'Half to the Storehouse' : 'Storehouse first'}${T.why.length ? ' for the ' + T.why.join(', the ').replace(/the orders$/, 'Keep orders') : ''}${T.share < 1 ? ', half to the ' + nxn : ', then the ' + nxn}.</span>`);
      else setHtml(why, `<span class="dim">Stock is full${T.why.length ? ' (' + T.why.join(', ') + ')' : ''} — the rest feeds the ${nxn}.</span>`); }
  }

  // ---- 0.9: the army (Barracks tab) ----
  function renderArmy() {
    const S = Game.S, f = Game.fmt, p3 = Game.phase() === 3; if (!p3) return false;
    const sol = Game.soldiers(), lim = Game.armyLimit(), built = Game.barracksBuilt(), by = Game.armyLimitBy(), eff = Game.armyEff(), A = CONFIG.kingdom.army;
    const lname = W => CONFIG.kingdom.lines[W.line].name.replace('Grain ', '').replace('Iron ', '');
    if (!$('army-ico').__d) { setHtml($('army-ico'), ico(R.soldiers.icon, 20)); $('army-ico').__d = 1; }
    setText($('army-n'), f(sol)); setText($('army-lim'), built ? `/ ${f(lim)} soldiers` : 'soldiers');
    setText($('army-eff'), Math.round(eff * 100) + '%'); $('army-eff').className = 'army-eff ' + (eff < 1 ? 'bad' : 'good');
    setText($('army-status'), !built ? '· build the Barracks' : eff < 1 ? '· recruiting paused' : sol < lim ? `· +${Game.trainPerMin().toFixed(1)} joining / min` : '· at full strength');
    const lines = Game.WAR_KEYS.map(k => ({ k, W: A.lines[k], inc: Game.warIncome(k), dem: Game.warDemand(k), sup: Game.lineSupports(k), cov: Game.warCover(k) }));
    const pk = lines.map(L => [L.inc.toFixed(1), L.dem.toFixed(1), L.sup].join()).join('|') + by + sol;
    if ($('war-pipe').__k !== pk) { $('war-pipe').__k = pk;
      setHtml($('war-pipe'), lines.map((L, i) => { const stall = sol > 0 && L.cov < 1, diff = L.inc - L.dem;
        return `${i ? '<div class="pj">+</div>' : ''}<div class="pst${stall ? ' stall' : L.k === by ? ' lim' : ''}">${ico(R[L.W.good].icon, 26)}<div class="pn">${L.W.name}</div><div class="ps">${lname(L.W)}</div><div class="pp">${sol > 0 ? Math.round(Math.min(L.cov, 9.99) * 100) + '%' : f(L.sup)}</div><div class="ps">${sol > 0 ? (diff >= 0 ? '+' + diff.toFixed(1) + ' spare' : diff.toFixed(1) + ' short') : 'soldiers'}</div></div>`; }).join(''));
      setHtml($('war-flows'), lines.map(L => { const mx = Math.max(L.inc, L.dem, 1e-9) * 1.25, stall = sol > 0 && L.cov < 1;
        return `<div class="wf"><div class="row-between small"><span>${L.W.name} <span class="dim">· ${lname(L.W)} › ${R[L.W.good].name.toLowerCase()}</span></span><span class="tiny"><b class="${stall ? 'bad' : 'good'}">+${L.inc.toFixed(1)}</b> <span class="dim">/ uses ${L.dem.toFixed(1)}</span></span></div>
          <div class="wbar"><i class="w-${L.k}${stall ? ' stall' : ''}" style="width:${Math.min(100, 100 * L.inc / mx)}%"></i><b class="wdem" style="left:${Math.min(99, 100 * L.dem / mx)}%"></b></div></div>`; }).join('')); }
    { const L = lines.find(x => x.k === by), W = L && L.W, ln = W && CONFIG.kingdom.lines[W.line], last = ln && ln.steps[ln.steps.length - 1];
      setHtml($('war-tip'), !built ? 'Build the Barracks to start recruiting.' : !W ? '' : eff < 1 ? `<b>${W.name} is short by ${(L.dem - L.inc).toFixed(1)} / min.</b> Upgrade the ${lname(W)} line — start with its slowest building — to get back to 100% and recruit again.`
        : sol >= lim ? `<b>${W.name} sets your army size (${f(L.sup)}).</b> Grow the ${lname(W)} line (${last ? last.name : ''} first) to recruit more.` : `Soldiers are joining. <b>${W.name}</b> runs out first, at ${f(L.sup)} soldiers.`);
      $('war-tip').classList.toggle('stall', eff < 1); }
    setText($('army-split'), `${f(Game.marching())} march with the hero (hero damage ×${Game.armyMult().toFixed(2)}) · ${f(Game.garrisoned())} in garrisons`);
    setText($('barracks-lv'), built ? 'Lv ' + Game.barracksLv() : '');
    setText($('barracks-rate'), built ? `${Game.trainPerMin().toFixed(1)} soldiers join / min` : '');
    setHtml($('barracks-desc'), built ? `Soldiers join while the army has room. Each recruit needs <b>${Game.recruitCost().toFixed(1)} swords</b> to arm him, and every soldier needs Housing, Arms and Food each minute. A higher Barracks level means they join faster.` : `The Barracks recruits soldiers. Each recruit needs swords to arm him, and every soldier needs Housing, Arms and Food each minute.`);
    const B = S.kingdom.barracks || {}; $('train-bar').style.width = (built && sol < lim && eff >= 1 ? Math.min(100, 100 * (B.train || 0)) : built ? 100 : 0) + '%';
    setText($('train-txt'), !built ? '' : eff < 1 ? 'Paused — a line is short' : sol >= lim ? 'At full strength' : 'Recruiting…');
    const c = Game.barracksCost(); setText($('barracks-uplab'), built ? 'Upgrade the Barracks' : 'Build the Barracks'); setHtml($('barracks-cost'), costHtml(c)); $('barracks-up').disabled = !Game.canUpBarracks();
    { const loss = Game.lossPerMin(), c = Game.recruitCost(), spare = Game.spareArms(), sw = Math.floor(S.res.swords || 0), eta = Game.swordsLeftMin(), p = Game.battlePressure(), hold = Game.armyHold();
      const row = (l, v, cls, d) => `<div class="lrow"><span>${l}</span><span class="v ${cls}">${v}</span>${d ? `<span class="d">${d}</span>` : ''}</div>`;
      setHtml($('loss-rows'), row(`Fallen in battle <span class="dim">· ${p >= 0.5 ? 'brutal' : p >= 0.15 ? 'heavy' : p > 0.05 ? 'light' : 'no'} fighting</span>`, '−' + loss.toFixed(1), 'bad', `${(A.lossRate * p * 100).toFixed(1)}% of marching soldiers a minute here. Easy fights cost nothing; captains and rulers the most.`)
        + row(`Recruits <span class="dim">· Barracks can train ${Game.trainPerMin().toFixed(0)}</span>`, '+' + Game.recruitPerMin().toFixed(1), 'good', `Each recruit needs <b>${c.toFixed(1)} swords</b> to arm him.`)
        + row(`Spare swords <span class="dim">· Mine makes ${Game.warIncome('arms').toFixed(1)}, upkeep uses ${Game.warDemand('arms').toFixed(1)}</span>`, '+' + spare.toFixed(1), '', 'Only swords the army isn\'t already using can arm new recruits.')
        + row('Swords in store', sw < c ? 'empty' : f(sw) + (isFinite(eta) ? ` · lasts ${Math.max(1, Math.round(eta))} min` : ''), sw < c ? 'bad' : '', sw < c ? 'New recruits wait for spare swords from the Mine.' : '')
        + (p > 0.05 ? row('Your army holds here at', `${f(hold)} / ${f(lim)}`, hold < lim ? 'bad' : 'good', `Never below ${f(Game.armyFloor())} (half the limit).`) : '')); }
    setHtml($('need-row'), lines.map(L => `<span class="need${L.k === by ? ' lim' : ''}">${ico(R[L.W.good].icon, 16)} ${L.W.name} ${Game.perSoldier(L.k).toFixed(3)}</span>`).join(''));
    { const held = Game.landsHeld(), pct = Math.round(held * A.demandPerLand * 100), nx = Game.landDef(held + 1);
      setHtml($('demand-txt'), `${held} land${held === 1 ? '' : 's'} held: <b>+${pct}%</b>.${nx ? ` Conquering <b>${nx.name}</b> raises it to <b class="warn">+${pct + Math.round(A.demandPerLand * 100)}%</b> — every line will need a push.` : ''}`); }
    return !built && Game.canUpBarracks();
  }
  function renderFeeds() { // line tabs: what each line feeds, and whether it holds the army back
    const p3 = Game.phase() === 3 && Game.barracksBuilt(), A = CONFIG.kingdom.army, by = Game.armyLimitBy(), sol = Game.soldiers(), f = Game.fmt;
    { const ws = $('klsub-war'); if (ws) { ws.classList.toggle('hidden', !p3); if (p3) { setText(ws, `${f(sol)} / ${f(Game.armyLimit())}`); ws.className = 'kl-sub' + (Game.armyEff() < 1 ? ' bad' : ''); } } }
    for (const k of Game.WAR_KEYS) { const W = A.lines[k], ban = $('feed-' + W.line), sub = $('klsub-' + W.line); if (!ban) continue;
      ban.classList.toggle('hidden', !p3); if (sub) sub.classList.toggle('hidden', !p3); if (!p3) continue;
      const cov = Game.warCover(k), stall = sol > 0 && cov < 1, lim = k === by, sup = Game.lineSupports(k);
      ban.className = 'feed-banner' + (stall ? ' stall' : lim ? ' lim' : '');
      const key = [k, stall, lim, sup, Math.round(cov * 100)].join(); if (ban.__k !== key) { ban.__k = key;
        setHtml(ban, `${ico(R[W.good].icon, 28)}<div><b class="fh">${W.verb}</b><div class="small">${R[W.good].name} becomes <b>${W.name}</b> · ${f(Game.warIncome(k))} / min — ${stall ? `<b class="bad">short: the army fights at ${Math.round(cov * 100)}%</b>` : lim ? `<b class="bad">this sets your army size (${f(sup)})</b>` : `enough for ${f(sup)} soldiers`}</div></div>`); }
      if (sub) { const src = CONFIG.kingdom.lines[W.line].name.replace('Grain ', '').replace('Iron ', ''); setText(sub, sol > 0 ? `${src} ${Math.round(Math.min(cov, 9.99) * 100)}%` : `${src} · ${f(sup)}`); sub.className = 'kl-sub' + (stall || lim ? ' bad' : ''); } }
  }
  // ---- 0.9: lands, garrisons, taxes ----
  let landKey = '';
  let wonderKey = '';
  function renderWonders() { // 0.11: the Keep's Wonders
    const S = Game.S, f = Game.fmt, p3 = Game.phase() === 3; $('wonder-card').classList.toggle('hidden', !p3); if (!p3) return false;
    const best = S.legacy.eraBest || 0, show = []; for (let e = 1; e <= best; e++) show.push(e); show.push(best + 1);
    const k = show.join(','); if (wonderKey !== k) { wonderKey = k;
      $('wonder-list').innerHTML = show.map(e => `<div class="wonder-row" data-era="${e}"><div class="row-between"><b data-f="nm"></b><span class="small dim" data-f="tag"></span></div><div class="small" data-f="desc"></div><div data-f="cost" class="small"></div><div class="bar wbar-w"><div data-f="bar"></div></div><button class="buy" data-f="go">Contribute</button></div>`).join('');
      $('wonder-list').querySelectorAll('[data-era]').forEach(r => r.querySelector('[data-f=go]').onclick = () => { if (Game.contributeWonder(+r.dataset.era)) { flash(r); render(true); } }); }
    let built = 0, any = false;
    for (const e of show) { const r = $('wonder-list').querySelector(`[data-era="${e}"]`); if (!r) continue; const W = Game.wonderFor(e), un = Game.wonderUnlocked(e), done = Game.wonderBuilt(e), c = Game.wonderCost(e), st = Game.wonderState(e);
      if (done) built++;
      setText(r.querySelector('[data-f=nm]'), `${W.def.icon} ${W.name}`); setText(r.querySelector('[data-f=tag]'), done ? 'Built' : un ? `Era ${e}` : `Beat the Era Ruler of land ${e * CONFIG.eras.size}`);
      setText(r.querySelector('[data-f=desc]'), W.def.desc + (done ? ' — active.' : ''));
      setHtml(r.querySelector('[data-f=cost]'), done ? '' : Object.keys(c).map(k2 => { const have = st.paid[k2] || 0; return `<span class="costitem ${have >= c[k2] ? 'good' : ''}">${ico(R[k2].icon, 14)}${f(have)} / ${f(c[k2])}</span>`; }).join(' '));
      r.querySelector('[data-f=bar]').style.width = (done ? 100 : 100 * Game.wonderProgress(e)) + '%';
      const btn = r.querySelector('[data-f=go]'), can = un && !done && Object.keys(c).some(k2 => (st.paid[k2] || 0) < c[k2] && (S.res[k2] || 0) >= 1);
      btn.classList.toggle('hidden', done || !un); btn.disabled = !can; if (can) any = true;
      r.classList.toggle('locked', !un); r.classList.toggle('done', done); }
    setText($('wonder-n'), `${built} built`);
    document.querySelectorAll('[data-tithe]').forEach(b => b.classList.toggle('active', Math.abs(+b.dataset.tithe - Game.titheShare()) < 1e-9));
    return any;
  }
  function renderLands() {
    const S = Game.S, f = Game.fmt; if (Game.phase() !== 3) return false;
    const auto = true;
    setText($('tax-rate'), 'All lands · paid straight into your gold'); setHtml($('tax-total'), `${ico(R.gold.icon, 16)} +${f(Game.taxTotalPerHour())} / h`);
    const ns = Game.landsTouched().slice().reverse(); const k = ns.join(',') + '|' + Game.soldiers(); // newest land first
    if (landKey !== k) { landKey = k;
      $('land-list').innerHTML = ns.map(n => `<div class="land-row" data-land="${n}"><div class="lr-main"><div class="lr-name" data-f="nm"></div><div class="small dim" data-f="meta"></div></div><div class="lr-coffer"><b data-f="cof"></b><span class="small dim" data-f="rate"></span></div>
        <div class="lr-gar"><span data-f="gar"></span><span class="lr-btns"><button class="buy" data-g="-10">−10</button><button class="buy" data-g="10">+10</button><button class="buy" data-g="fill">Fill</button></span></div>
        <div class="lr-farm hidden" data-f="farm"><span data-f="farmtxt"></span><button class="buy" data-farm="1">Fight here</button></div></div>`).join('') || '<div class="dim small">Conquer your first land from the hero screen.</div>';
      $('land-list').querySelectorAll('[data-land]').forEach(row => { const n = +row.dataset.land; { const fb = row.querySelector('[data-farm]'); if (fb) fb.onclick = () => { if (Game.farmLand(n)) { landKey = ''; document.querySelector('[data-tab=hero]').click(); render(true); } }; }
        row.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const L = Game.landState(n), v = b.dataset.g; Game.setGarrison(n, v === 'fill' ? Game.garrisonNeed(n) : (L.garrison || 0) + +v); landKey = ''; render(true); }); });
    }
    let any = false;
    for (const n of ns) { const row = $('land-list').querySelector(`[data-land="${n}"]`); if (!row) continue; const G = Game.landDef(n), L = Game.landState(n), pct = Game.landPct(n), done = Game.landDone(n), need = Game.garrisonNeed(n), g = L.garrison || 0;
      row.classList.toggle('full', done); row.classList.toggle('front', !done && pct > 0 || (!done && Game.landOpen(n)));
      setHtml(row.querySelector('[data-f=nm]'), `${n} · ${G.name}`);
      const here = Game.heroInLand(n);
      setHtml(row.querySelector('[data-f=meta]'), (done ? `100% conquered · 👑 ${G.ruler}` : pct > 0 ? `${pct}% conquered · ${G.ruler} waits at stage ${G.stages}` : `Not yet attacked · ${G.terrain}`) + (here && pct > 50 ? ` <span class="warn">· pays 50% while your hero is here — move on to collect it all</span>` : ''));
      setHtml(row.querySelector('[data-f=cof]'), pct > 0 ? `${ico(R.gold.icon, 14)} ${f(Game.taxPerHour(n))}` : '');
      setText(row.querySelector('[data-f=rate]'), pct > 0 ? `/ hour${Game.garrisonFill(n) < 1 ? ` (full garrison: ${f(Game.taxFull(n) * Game.landShare(n))})` : ''}` : `~${f(Game.taxFull(n))} / h when conquered`);
      setHtml(row.querySelector('[data-f=gar]'), pct > 0 ? `🛡 Garrison <b class="${g >= need ? 'good' : 'warn'}">${g} / ${need}</b> <span class="${g >= need ? 'good' : 'warn'}">· ${Math.round(100 * Math.min(1, g / need))}% taxes</span>` : '<span class="dim">Garrison once you hold part of it</span>');
      row.querySelectorAll('[data-g]').forEach(b => b.disabled = pct <= 0);
      { const fr = row.querySelector('[data-f=farm]'); fr.classList.toggle('hidden', !done); if (done) { const dp = Game.endlessDepth(n), best = (S.legacy.depthBest || {})[n] || 0, farmingHere = Game.farming() && Game.landN() === n, L2 = Game.landState(n);
        setHtml(row.querySelector('[data-f=farmtxt]'), `∞ Endless Battle · depth <b>${dp}</b>${best > dp ? ` <span class="dim">(best ${best})</span>` : ''} · drops ${ico(R[G.spoil].icon, 14)} ${R[G.spoil].name}${farmingHere ? ` <span class="good">· fighting here · ${L2.wins || 0}/50 to the next depth</span>` : ''}`);
        const fb = row.querySelector('[data-farm]'); fb.disabled = farmingHere; fb.textContent = farmingHere ? 'Here' : 'Fight here'; } }
      if (pct > 0 && g < need && Game.marching() > 0) any = true; }
    return any;
  }
  // ---- 0.9: the hero's halls ----
  let hallKey = '';
  function renderHalls() {
    const S = Game.S, f = Game.fmt; if (Game.kingdomNo() < 1) return false;
    const hs = CONFIG.kingdom.halls, k = hs.map(h => Game.hallAvailable(h.id)).join(',');
    if (hallKey !== k) { hallKey = k; $('hall-list').innerHTML = hs.map(h => `<div class="card kstep hall" data-hall="${h.id}"><div class="kstep-head">${ico(h.icon, 24)}<div><div class="kstep-name">${h.name} <span class="dim small" data-f="lv"></span></div><div class="tiny dim">${h.desc}</div></div><div class="kout"><b data-f="eff"></b></div></div><button class="buy wide" data-f="up"><span class="small" data-f="lab"></span><br><span class="cost" data-f="cost"></span></button></div>`).join('');
      $('hall-list').querySelectorAll('[data-hall]').forEach(c => c.querySelector('[data-f=up]').onclick = () => { if (Game.upgradeHall(c.dataset.hall)) { flash(c); render(true); } }); }
    let any = false;
    for (const h of hs) { const c = $('hall-list').querySelector(`[data-hall="${h.id}"]`); if (!c) continue; const lv = Game.hallLv(h.id), av = Game.hallAvailable(h.id);
      setText(c.querySelector('[data-f=lv]'), lv ? 'Lv ' + lv : '');
      setText(c.querySelector('[data-f=eff]'), lv ? (h.effect === 'gearCost' ? '−' + Math.round(100 * Math.min(0.6, h.per * lv)) + '%' : '+' + Math.round(100 * h.per * lv) + '%') : '');
      setText(c.querySelector('[data-f=lab]'), !av ? `Unlocks at ${CONFIG.kingdom.tiers[h.tier].name}` : lv ? 'Upgrade' : `Build the ${h.name}`);
      setHtml(c.querySelector('[data-f=cost]'), av ? costHtml(Game.hallCost(h.id)) : '');
      const ok = Game.canHall(h.id); c.querySelector('[data-f=up]').disabled = !ok; c.classList.toggle('locked-step', !av); if (ok && !lv) any = true; }
    return any;
  }
  function buildKeepLists() {}
  // In-game picker for staffing a step (replaces native dropdowns)
  function openPicker(stepId, as, lid) {
    const S = Game.S, K = S.kingdom, st = Game.stepDef(stepId), ss = Game.stepState(stepId), list = $('pick-list');
    setText($('pick-title'), as === 'worker' ? `Worker for the ${st.name}` : as === 'accountant' ? `Accountant for the ${st.name}` : `Overseer for the ${st.name}`);
    setText($('pick-sub'), as === 'accountant' ? `An Accountant sells ${R[st.make].name.toLowerCase()} the Storehouse does not need (above a quarter of its cap), at half the Market price.` : as === 'worker' ? 'Workers run the step. Each worker speeds up Work and Cart by their stats. Thralls level up as they work.' : 'An Overseer reports the bottleneck and speeds up one part of the bar by role: Foreman → Work, Packer → Cart, Carter → Haul.');
    const close = () => { $('pick-modal').classList.add('hidden'); lineKey[lid] = ''; render(true); };
    let h = '';
    if (as === 'accountant' && ss.accountant != null) h += `<button class="pick-row danger-btn" data-pick="remove"><div class="row-main"><b>Remove ${K.thralls[ss.accountant].name}</b></div></button>`;
    if (as === 'overseer' && ss.overseer !== null) h += `<button class="pick-row danger-btn" data-pick="remove"><div class="row-main"><b>Remove ${K.thralls[ss.overseer].name}</b><div class="small dim">Leave the Overseer slot empty</div></div></button>`;
    const cand = K.thralls.map((t, i) => ({ t, i, p: Game.thrallPost(i) })).filter(c => as === 'worker' ? !ss.workers.includes(c.i) : as === 'accountant' ? c.i !== ss.accountant : c.i !== ss.overseer)
      .sort((a, b) => (!!a.p - !!b.p) || (b.t.stars - a.t.stars));
    for (const c of cand) {
      const where = c.p ? `${c.p.as === 'overseer' ? 'Overseer' : c.p.as === 'accountant' ? 'Accountant' : 'Worker'} at the ${Game.stepDef(c.p.id).name}` : 'Idle';
      const lm = 1 + CONFIG.kingdom.thrallLvBonus * (Game.thrallLevel(c.t) - 1), sp = CONFIG.kingdom.statPct;
      const perk = `Lv ${Game.thrallLevel(c.t)} · ` + (as === 'worker' ? `Work +${Math.round(100 * sp * c.t.spd * lm)}% · Cart +${Math.round(100 * sp * c.t.str * lm)}%` : as === 'accountant' ? `sells at ${Math.round(100 * CONFIG.kingdom.accountantShare * (1 + 0.02 * (Game.thrallLevel(c.t) - 1)))}% of Market price` : `${ROLE[c.t.role]} ×${CONFIG.kingdom.starMult[c.t.stars]}`);
      h += `<button class="pick-row" data-pick="${c.i}"><div class="row-main"><b>${c.t.name}</b> <span class="stars">${stars(c.t.stars)}</span> <span class="owned">${roleShort(c.t.role)}</span><div class="small dim">${perk}</div></div><span class="tag ${c.p ? '' : 'idle'}">${c.p ? 'Move from ' + Game.stepDef(c.p.id).name : 'Idle'}</span></button>`;
    }
    if (!cand.length) h += `<div class="dim small center" style="padding:8px 0">${K.thralls.length ? 'Every thrall is already here.' : 'You have no thralls yet.'}</div><button class="pick-row" data-pick="tavern"><div class="row-main"><b>Go to the Tavern</b><div class="small dim">Market → Tavern: hire a thrall</div></div><span class="tag">▶</span></button>`;
    list.innerHTML = h;
    list.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
      const v = b.dataset.pick;
      if (v === 'tavern') { $('pick-modal').classList.add('hidden'); goTavern(); return; }
      if (v === 'remove') { if (as === 'accountant') ss.accountant = null; else ss.overseer = null; }
      else if (as === 'worker') Game.assignWorker(stepId, +v); else if (as === 'accountant') Game.assignAccountant(stepId, +v); else Game.assignOverseer(stepId, +v);
      close();
    });
    $('pick-modal').classList.remove('hidden');
  }
  function goTavern() {
    if (desktop) { const r = document.querySelector('[data-rtab=market]'); if (r) r.click(); } else document.querySelector('[data-tab=market]').click();
    document.querySelector('[data-msub=tavern]').click();
  }
  let keepHint = false;
  function renderKeep() {
    keepHint = false;
    const S = Game.S, f = Game.fmt, K = S.kingdom, inK = Game.kingdomNo() > 0;
    $('keep-kingdom').classList.toggle('hidden', !inK); if (!inK) return false;
    { // settlement
      const T = CONFIG.kingdom.tiers, t = Game.kTier(), td = T[t], nx = T[t + 1], need = Game.tierNeed(), paid = Game.tierPaid();
      setText($('settle-name'), Game.phase() === 3 ? 'Capital' : td.name); setText($('settle-tier'), `${t + 1} of ${T.length}${nx ? ' · next: ' + nx.name : ''}`);
      let lh = '';
      if (nx) {
        const th = Game.tierThreat();
        setText($('settle-need'), `To become a ${nx.name}: ${td.need}${th ? ` The hero must defeat the ${th.name}.` : ''} Then pay in ${(() => { const nd = Game.tierNeed() || {}, ks = Object.keys(nd); return ks.length ? ks.map(k => `${Game.fmt(nd[k])} ${R[k].name.toLowerCase()}`).join(', ').replace(/, ([^,]*)$/, ' and $1') : 'your goods'; })()} — a little at a time; goods delivered in Orders count too. Nothing is lost.`);
        const stepsHere = Game.allSteps().filter(st => st.tier === t && !st.phase);
        lh += stepsHere.map(st => { const ok = Game.stepBuilt(st.id); return `<div class="row-between small"><span>${ok ? '✓' : '○'} ${st.name}</span><span class="${ok ? 'good' : 'dim'}">${ok ? 'built' : 'not built'}</span></div>`; }).join('');
        if (th) lh += `<div class="row-between small threat ${th.done ? '' : 'todo'}"><span>${th.done ? '✓' : '⚔'} Threat: <b>${th.name}</b></span><span class="${th.done ? 'good' : 'warn'}">${th.done ? 'defeated' : `Hero → ${th.where}, stage ${th.stage}`}</span></div>`;
        lh += Object.keys(need).map(k => { const g = Math.min(need[k], paid[k] || 0); return `<div class="bar kob"><div style="width:${100 * g / need[k]}%"></div><span>${R[k].name} ${f(g)} / ${f(need[k])}${g < need[k] ? ` · have ${f(Math.floor(S.res[k] || 0))}` : ' ✓'}</span></div>`; }).join('');
        const canPay = Object.keys(need).some(k => (paid[k] || 0) < need[k] && (S.res[k] || 0) >= 1);
        $('settle-pay').disabled = !canPay; $('settle-pay').classList.toggle('hidden', Game.tierPaidDone());
        const cr = Game.canRaise(); $('settle-raise').disabled = !cr; setText($('settle-raise'), `Raise to ${nx.name}`); $('settle-raise').classList.remove('hidden');
        if (cr) keepHint = true;
      } else {
        const p3 = Game.phase() === 3, need = CONFIG.kingdom.minLv;
        setText($('settle-need'), p3 ? 'Your City is the Capital. Keep upgrading: every part feeds the army and the conquest.' : `Build the Barracks and raise every part (Work, Cart, Haul) of every building to Lv ${need}, then proclaim the Kingdom.`);
        if (!p3) { const rowsL = Game.allSteps().filter(x => !x.phase).map(st => { const b = Game.stepBuilt(st.id), lv = b ? Game.stepLv(st.id) : 0, ok = lv >= need; return `<div class="row-between small"><span>${ok ? '✓' : '○'} ${st.name}</span><span class="${ok ? 'good' : 'dim'}">${b ? 'lowest part Lv ' + lv + ' / ' + need : 'not built'}</span></div>`; }); rowsL.push(`<div class="row-between small"><span>${Game.barracksBuilt() ? '✓' : '○'} Barracks</span><span class="${Game.barracksBuilt() ? 'good' : 'dim'}">${Game.barracksBuilt() ? 'built' : 'not built'}</span></div>`); lh += rowsL.join(''); }
        $('settle-pay').classList.add('hidden'); $('settle-raise').classList.add('hidden');
      }
      setHtml($('settle-list'), lh);
    }
    const ri = Game.rankInfo();
    setText($('rank-now'), `${ri.cur.name}${ri.next ? '' : ' (highest)'}`);
    $('rank-bar').style.width = (ri.next ? 100 * (ri.renown - ri.cur.renown) / (ri.next.renown - ri.cur.renown) : 100) + '%';
    setText($('rank-text'), ri.next ? `${f(ri.renown)} / ${f(ri.next.renown)} to ${ri.next.name}` : f(ri.renown));
    setText($('rank-next'), ri.next ? `${ri.next.name}: ${ri.next.perk}` : ri.cur.perk);
    // orders
    let anyOrder = false;
    const oh = (K.orders || []).map((o, i) => { const can = Game.canDeliver(i); if (can) anyOrder = true; const left = o.bonusBy - S.hero.time;
      return `<div class="korder"><div class="row-between"><b>${o.from}</b><span class="small ${left > 0 ? 'good' : 'dim'}">${left > 0 ? 'Speed bonus ' + Game.fmtTime(left) : 'No bonus'}</span></div>
      ${Object.entries(o.wants).map(([k, n]) => `<div class="bar kob"><div style="width:${Math.min(100, 100 * (S.res[k] || 0) / n)}%"></div><span>${R[k].name} ${f(Math.min(S.res[k] || 0, n))} / ${n}</span></div>`).join('')}
      ${Object.keys(o.wants).some(k => (S.res[k] || 0) >= o.wants[k] && (S.res[k] || 0) - o.wants[k] < Game.orderReserve(k)) ? `<div class="tiny dim">Waiting: ${Object.keys(o.wants).filter(k => (S.res[k] || 0) - o.wants[k] < Game.orderReserve(k)).map(k => `${f(Game.orderReserve(k))} ${R[k].name.toLowerCase()}`).join(', ')} kept for building.</div>` : ''}
      <div class="row-between"><span class="small">Pays <b class="accent-inline">${f(o.gold)} gold · ${o.renown} Renown</b></span><span style="display:flex;gap:6px"><button class="buy kswap" data-swap="${i}" ${Game.swapReady() ? '' : 'disabled'} title="Swap for a different order (every 2 min)">⇄</button><button class="buy" data-deliver="${i}" ${can ? '' : 'disabled'}><span class="small">Deliver</span></button></span></div></div>`; }).join('');
    const ol = $('order-list'); if (ol.__h !== oh) { ol.innerHTML = oh || '<div class="dim small">No orders yet — produce something first.</div>'; ol.__h = oh; ol.querySelectorAll('[data-deliver]').forEach(b => b.onclick = () => { if (Game.deliver(+b.dataset.deliver)) { ol.__h = ''; render(true); } }); ol.querySelectorAll('[data-swap]').forEach(b => b.onclick = () => { if (Game.swapOrder(+b.dataset.swap)) { ol.__h = ''; render(true); } }); }
    // hiring
    setText($('offer-timer'), Game.fmtTime(Math.max(0, K.offerTimer || 0))); setText($('refresh-cost'), CONFIG.kingdom.refreshCost); $('offer-refresh').disabled = (S.res.gold || 0) < CONFIG.kingdom.refreshCost;
    const hh = (K.offers || []).map((o, i) => `<div class="row koffer"><div class="row-main"><div class="row-title">${o.name} <span class="stars">${stars(o.stars)}</span></div><div class="row-sub">${ROLE[o.role]} ×${CONFIG.kingdom.starMult[o.stars]}</div><div class="row-sub dim">Work +${Math.round(100 * CONFIG.kingdom.statPct * o.spd)}% · Cart +${Math.round(100 * CONFIG.kingdom.statPct * o.str)}%</div></div><button class="buy" data-hire="${i}" ${(S.res.gold || 0) >= o.price && K.thralls.length < Game.thrallCap() ? '' : 'disabled'}><span class="small">${K.thralls.length >= Game.thrallCap() ? 'Full' : 'Hire'}</span><br><span class="cost">${costHtml({ gold: o.price })}</span></button></div>`).join('');
    const hl = $('hire-list'); if (hl.__h !== hh) { hl.innerHTML = hh; hl.__h = hh; hl.querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { if (Game.hire(+b.dataset.hire)) { hl.__h = ''; for (const l in lineKey) lineKey[l] = ''; render(true); } }); }
    // roster
    { const idle = K.thralls.filter((t, i) => !Game.thrallPost(i)).length, full = K.thralls.length >= Game.thrallCap();
      setText($('roster-count'), `${K.thralls.length} / ${Game.thrallCap()} · ${idle ? idle + ' idle' : 'all at work'}`);
      $('hire-full').classList.toggle('hidden', !full);
      if (full) setText($('hire-full'), `Your ${Game.tierDef().name} is full: ${K.thralls.length} / ${Game.thrallCap()} thralls.${idle ? ` ${idle} of them ${idle > 1 ? 'are' : 'is'} idle — put them to work first.` : ' Dismiss one below to hire someone better.'}`); }
    const rh = K.thralls.map((t, i) => { const p = Game.thrallPost(i); return `<div class="row"><div class="row-main"><div class="row-title">${t.name} <span class="stars">${stars(t.stars)}</span> <span class="owned">${roleShort(t.role)} · Lv ${Game.thrallLevel(t)}</span></div><div class="row-sub">${p ? (p.as === 'overseer' ? 'Overseer' : p.as === 'accountant' ? 'Accountant' : 'Worker') + ' at the ' + Game.stepDef(p.id).name : '<span class="warn">Idle — Kingdom → a line → + Add worker</span>'} · Str ${t.str} · Spd ${t.spd} · ${f(t.xp || 0)} loads hauled</div></div><button class="kx big-x" data-dis="${i}" aria-label="Dismiss">×</button></div>`; }).join('');
    const rl = $('roster'); if (rl.__h !== rh) { rl.innerHTML = rh || '<div class="dim small">Nobody yet. Hire someone above.</div>'; rl.__h = rh; rl.querySelectorAll('[data-dis]').forEach(b => b.onclick = () => { const t = K.thralls[+b.dataset.dis]; ask('Dismiss ' + t.name + '?', `${t.name} (Lv ${Game.thrallLevel(t)}) leaves for good. This frees a place for someone new.`, 'Dismiss', () => { Game.dismiss(+b.dataset.dis); rl.__h = ''; for (const l in lineKey) lineKey[l] = ''; render(true); }); }); }
    // storehouse
    setText($('store-lv'), K.storeLv || 0); setText($('store-cap'), f(Game.storeCap('wood')));
    const goods = Game.allSteps().filter(st => Game.stepUnlocked(st.id) && R[st.make].kind !== 'war').map(st => st.make);
    setHtml($('store-list'), goods.map(k => `<div class="row-between small"><span>${ico(R[k].icon, 14)} ${R[k].name}</span><span class="${Game.atCap(k) ? 'warn' : ''}">${f(S.res[k] || 0)} / ${f(Game.resCap(k))}</span></div>`).join(''));
    setHtml($('store-auto'), `Surplus that won't fit is sold to passing merchants at ¼ price${K.autoSold ? ` · <b>${f(K.autoSold)}</b> gold so far` : ''}. Gold holds up to ${f(Game.resCap('gold'))}.`);
    const sc = Game.storeUpCost(); setHtml($('store-cost'), costHtml(sc)); $('store-up').disabled = !Game.canAfford(sc);
    const canHire = (K.offers || []).some(o => (S.res.gold || 0) >= o.price) && K.thralls.length < Math.min(2, Game.thrallCap());
    $('badge-tavern').classList.toggle('hidden', !canHire);
    return anyOrder || keepHint;
  }


  const techHideKnown = () => Game.S.settings.techHideKnown !== false; // default on
  // ---- Quest card collapse: header, name, next step and Claim only ----
  function applyQuestCollapse() { const col = !!Game.S.settings.questCollapsed; $('quest-card').classList.toggle('collapsed', col); $('quest-toggle').setAttribute('aria-expanded', String(!col)); $('quest-toggle').title = col ? 'Expand' : 'Collapse'; }

  // ---- Forging progress: the forge button becomes a filling bar while the item is being made ----
  function forgeState(forge, kind, slot, label) {
    const cr = Game.crafting(), mine = cr && cr.kind === kind && cr.slot === slot;
    forge.classList.toggle('forging', !!mine); forge.classList.toggle('busy', !!cr && !mine);
    if (mine) { forge.style.setProperty('--p', (100 * cr.t / cr.total) + '%'); setHtml(forge, `<span class="small">${kind.endsWith('Up') ? 'Upgrading…' : 'Forging…'}</span><br><span class="cost">${(cr.total - cr.t).toFixed(1)}s</span>`); forge.disabled = true; return true; }
    const costF = kind.endsWith('Up') ? 'upcost' : 'forgecost';
    if (!forge.querySelector('[data-f=' + costF + ']')) { forge.innerHTML = kind.endsWith('Up') ? `<span class="small">${label}</span><br><span class="cost" data-f="upcost"></span>` : `<span class="small" data-f="forgelbl">${label}</span><br><span class="cost" data-f="forgecost"></span>`; }
    forge.style.removeProperty('--p'); return false;
  }


  // ---- Skills: Techniques (active) · Paths (passive) · Gathering ----
  let skView = 'paths', pathSel = null; const pathEls = {}, techEls = {};
  function setSkillView(v) { skView = v; document.querySelectorAll('#skill-seg [data-sk]').forEach(b => b.classList.toggle('active', b.dataset.sk === v)); for (const k of ['tech', 'paths', 'gather']) $('sk-' + k).classList.toggle('hidden', k !== v); try { glowKey = ''; } catch (e) {} if (typeof render === 'function') try { render(true); } catch (e) {} }
  const MOD_LABEL = { attackPct: 'attack', speedPct: 'attack speed', crit: 'crit chance', critDmg: 'crit damage', bossDmg: 'damage to bosses', hpPct: 'max HP', regenPct: 'HP regen', dr: 'damage taken', restSpeed: 'resting speed', goldPct: 'gold', dropPct: 'loot', skillPct: 'technique power', armyPct: 'army bonus', xpPct: 'XP', cdr: 'cooldowns' };
  const LESS_IS_GOOD = { dr: 1, cdr: 1 };
  function fmtMod(k, v) { const a = Math.abs(v) * 100, n = a >= 10 ? Math.round(a * 10) / 10 : a >= 1 ? Math.round(a * 100) / 100 : Math.round(a * 1000) / 1000, good = v >= 0; const sign = LESS_IS_GOOD[k] ? (good ? '−' : '+') : (good ? '+' : '−'); return `${sign}${n}% ${MOD_LABEL[k] || k}`; }
  function fmtMods(m) { return Object.entries(m).filter(([, v]) => v).map(([k, v]) => fmtMod(k, v)).join(' · '); }
  const PCOL = { M: [20, 61, 102], G: [143, 184, 225], C: [266, 307, 348] }, PY = t => 50 + t * 72, ROOT = { x: 184, y: 16 }, NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  // Beta 0.4.6: the Crown Tree — three branches (Hero · Army · Realm) as tiers of cards; every node says what one more rank does to the land you are fighting
  let ctTab = 'H', ctGlow = null, ctKey = '';
  const CT_TIER = ['Tier I', 'Tier II', 'Tier III', 'Keystone', 'Endless'];
  function buildPaths() {
    $('ct-tabs').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b) { if (b.dataset.b === 'R') Game.noteStat('realmViews'); ctTab = b.dataset.b; pathSel = null; ctKey = ''; render(true); } });
    $('ct-tree').addEventListener('click', e => {
      const buy = e.target.closest('[data-buy]'); if (buy) { if (Game.rankPath(buy.dataset.buy, buy.dataset.n === 'max' ? 999 : 1)) { flash(buy); ctKey = ''; render(true); } return; }
      const nd = e.target.closest('[data-node]'); if (nd) { pathSel = pathSel === nd.dataset.node ? null : nd.dataset.node; ctKey = ''; render(true); } });
  }
  function ctSpecial(n) {
    const p3 = Game.phase() === 3 && Game.barracksBuilt();
    if (n.perk === 'drill') return p3 && Game.soldiersPerMin().by !== 'barracks' ? '0% now: goods are your limit, not the Barracks' : null;
    if (n.perk === 'foundations') return 'Pays off after you pass the Crown or start a new Age';
    if (n.perk === 'royal') return 'More gold for upgrades';
    if (n.id === 'H3') return 'Forts fall faster · the siege between them is unchanged';
    return null;
  }
  function ctStatus(n) {
    const sp = ctSpecial(n); if (sp) return `<span class="ct-sp zero">${sp}</span>`;
    if (Game.pathMaxed(n.id)) return '<span class="ct-sp zero">Maxed</span>';
    const g = Game.pathGain(n.id); if (!g) return '';
    return g.pct >= 0.5 ? `<span class="ct-sp">Lands ${g.pct.toFixed(g.pct < 10 ? 1 : 0)}% faster</span>` : '<span class="ct-sp zero">Little change now</span>';
  }
  function renderPaths() {
    const S = Game.S, f = Game.fmt, nodes = Game.pathNodes(), cr = Game.crowns(), P = CONFIG.paths;
    const pr = Game.discProgress('combat');
    setText($('path-lv'), `Combat Lv ${pr.level}`); setText($('path-free'), `+${Math.round(Game.combatLevelBonus() * 100)}%`); setText($('path-free-lab'), 'attack & HP from Combat levels');
    setText($('path-spent'), f(Game.pathPointsSpent())); setText($('path-spent-of'), 'ranks bought');
    setText($('path-stars'), `${f(cr)} 👑`); $('path-xpbar').style.width = (100 * pr.have / pr.need) + '%'; setText($('path-xptext'), `${f(pr.have)} / ${f(pr.need)} XP to Combat Lv ${pr.level + 1}`);
    const canB = {}; let anyCan = false; for (const n of nodes) if (Game.canRankPath(n.id)) { canB[n.b] = true; if (!Game.pathRank(n.id)) anyCan = true; }
    const LN = Game.landN(), front = Game.phase() === 3 && Game.barracksBuilt() && LN && !Game.landDone(LN), fc = front ? Game.invasionForecast(LN) : null;
    const key = [ctTab, pathSel, ctGlow, JSON.stringify(S.hero.paths || {}), Math.floor(cr), front ? LN + ':' + S.hero.stage + ':' + Math.round((fc.eta || 0) / 60) : '-', Math.floor((S.hero.time || 0) / 5)].join('|');
    if (ctKey !== key) { ctKey = key;
      setHtml($('ct-front'), front && fc.rate > 0 ? `<div class="row-between"><span class="small dim">${Game.landDef(LN).name}</span><b>${fmtEta(fc.eta)}</b></div>
        <div class="ct-mults"><div class="h">Soldier worth<b>×${Game.soldierWorth().toFixed(1)}</b></div><div class="a">Army settles near<b>${f(fc.army)}</b></div><div class="r">Soldiers / min<b>${fc.rate.toFixed(1)}</b></div></div>
        <div class="small dim ct-note">Land time = siege ÷ (army × worth). Each node below shows how much faster one more rank makes this land fall.</div>`
        : `<div class="small dim">${Game.phase() === 3 ? 'Once your army besieges a land, every node shows how much faster it makes that land fall.' : 'Until you march on the lands, <b>Hero</b> nodes make your hero stronger and <b>Realm</b> nodes speed up every building. The Army branch pays off at the Front.'}</div>`);
      setHtml($('ct-tabs'), P.branches.map(b => `<button data-b="${b.id}" class="${ctTab === b.id ? 'on' : ''}" style="--c:${b.color}"><span>${b.name}</span><small>${b.desc}</small>${canB[b.id] ? '<i class="dot"></i>' : ''}</button>`).join(''));
      const br = P.branches.find(b => b.id === ctTab), mine = nodes.filter(n => n.b === ctTab), tiers = [];
      for (const n of mine) (tiers[n.t] = tiers[n.t] || []).push(n);
      const kt = Game.keyTaken();
      $('ct-tree').style.setProperty('--c', br.color);
      setHtml($('ct-tree'), tiers.map((row, t) => {
        const endless = row[0].kind === 'endless', cost = endless ? `${P.endlessBase}+` : Math.min(...row.map(n => Game.pathCost(n.id, 0)));
        const cards = row.map(n => { const r = Game.pathRank(n.id), open = Game.pathOpen(n.id), lockK = n.kind === 'key' && kt && kt !== n.id, maxed = Game.pathMaxed(n.id), d = P.nodes[n.b][mine.indexOf(n)];
          const pips = n.max ? `<span class="ct-pips">${Array.from({ length: n.max }, (_, k) => `<i class="${k < r ? 'f' : ''}"></i>`).join('')}</span>` : `<span class="small dim">Rank ${r}</span>`;
          return `<button class="ct-node${!open || lockK ? ' lock' : ''}${pathSel === n.id ? ' sel' : ''}${n.kind === 'key' ? ' key' : ''}${maxed ? ' maxed' : ''}${Game.canRankPath(n.id) ? ' can' : ''}${ctGlow === n.id ? ' quest-glow' : ''}" data-node="${n.id}">${n.kind === 'key' ? '<span class="ct-kb">pick 1</span>' : ''}<span class="ct-nm">${n.name}</span><span class="ct-ef">${d[5] || ''}</span>${open && !lockK ? ctStatus(n) : ''}${pips}</button>`; }).join('');
        const s = row.find(n => n.id === pathSel); let det = '';
        if (s) { const r = Game.pathRank(s.id), open = Game.pathOpen(s.id), lockK = s.kind === 'key' && kt && kt !== s.id, c = Game.pathCost(s.id), g = Game.pathGain(s.id), can = Game.canRankPath(s.id), maxed = Game.pathMaxed(s.id);
          const why = !open ? `🔒 Opens when you own a rank in ${CT_TIER[t - 1]}.` : lockK ? `You chose ${Game.pathNode(kt).name} — one keystone per tree.` : s.kind === 'key' ? 'Keystone: you may take only one of the three, and it is permanent.' : s.kind === 'endless' ? 'Never maxes · each rank costs 15% more.' : '';
          det = `<div class="ct-det"><div class="row-between"><b>${s.name}</b><span class="small dim">${s.max ? `Rank ${r} / ${s.max}` : `Rank ${r}`}</span></div>
            ${why ? `<div class="small dim">${why}</div>` : ''}${g && !maxed ? `<div class="ct-prev"><span>${Game.landDef(LN).name}</span><span>${fmtEta(g.t0)} → <b>${fmtEta(g.t1)}</b></span></div>` : ''}
            <div class="ct-btns"><button class="buy" data-buy="${s.id}" data-n="1" ${can ? '' : 'disabled'}>${maxed ? 'Maxed' : `Buy rank ${r + 1} · ${f(c)} 👑`}</button>${s.kind === 'endless' ? `<button class="buy" data-buy="${s.id}" data-n="max" ${can ? '' : 'disabled'}>Buy max</button>` : ''}</div></div>`; }
        return `<div class="ct-tier"><div class="ct-tl">${CT_TIER[t]}<b>${cost} 👑</b></div><div class="ct-nodes" style="--n:${row.length}">${cards}</div></div>${det}`; }).join(''));
    }
    { const m = Game.pathMods(), parts = [fmtMods(Object.fromEntries(Object.entries(m).filter(([k]) => !k.endsWith('X'))))].filter(Boolean);
      for (const n of nodes) { const r = Game.pathRank(n.id); if (r && (n.perk || Object.keys(n.per).some(k => k.endsWith('X')))) parts.push(`${n.name} ${n.max ? r + '/' + n.max : 'rank ' + r}`); }
      setText($('path-sum'), parts.join(' · ') || 'Nothing yet — beat a boss for a Crown and spend it on Sharpened Steel.'); }
    $('path-reset').classList.add('hidden');
    $('dot-sk-paths').classList.toggle('hidden', !anyCan); return anyCan;
  }
  function techDesc(id) { const d = Game.skillDef(id), p = Game.skillPower(id), dur = Game.skillDur(id); return d.desc.replace('{p%}', Math.round(p * 100) + '%').replace('{p}', p.toFixed(1)).replace('{d}', dur.toFixed(dur % 1 ? 1 : 0)) + ` · every ${Game.skillCdBase(id).toFixed(1)}s`; }
  function buildTechs() {
    const box = $('tech-cards'); box.innerHTML = '';
    for (const d of CONFIG.skills) {
      const c = el('div', 'tcard'); c.innerHTML = `<div class="tc-top"><span class="tc-ic">${ico(d.icon, 26)}</span><div class="tc-main"><div class="tc-row"><b>${d.name}</b><span class="tc-tag" data-f="tag"></span></div><div class="small dim" data-f="desc"></div></div><b class="tc-lv" data-f="lv"></b></div>
        <div data-f="unl" class="small tc-unl"></div>
        <div data-f="body"><div class="row-between small dim tc-mrow"><span>Mastery — levels by using it</span><span data-f="mx"></span></div><div class="bar tc-bar"><div data-f="mbar"></div></div>
        <div class="tc-mods" data-f="mods"></div>
        <div class="tc-act"><button class="buy" data-f="eq">Equip</button></div></div>`;
      c.querySelector('[data-f=eq]').addEventListener('click', () => { const on = Game.S.hero.loadout.includes(d.id); if (on ? Game.unequipTech(d.id) : Game.equipTech(d.id)) { flash(c); render(true); } });
      const mods = c.querySelector('[data-f=mods]'), chips = [];
      d.mods.forEach((tier, t) => { const row = el('div', 'tc-tier'); row.appendChild(el('span', 'tc-tlv', `Lv ${[5, 10][t]}`)); tier.forEach(m => { const b = el('button', 'mod', `<b>${m.name}</b> <span>${m.desc}</span>`); b.addEventListener('click', () => { if (Game.chooseMod(d.id, t, m.id)) { flash(b); render(true); } }); row.appendChild(b); chips.push({ b, t, m }); }); mods.appendChild(row); });
      techEls[d.id] = { card: c, chips }; box.appendChild(c);
    }
    const lo = $('loadout'); lo.innerHTML = ''; techEls._slots = [];
    for (let i = 0; i < CONFIG.techSlots.length; i++) { const s = el('div', 'lslot', `<span class="ls-ic"></span><span class="ls-n"></span><span class="ls-l small dim"></span><i class="ls-cd"></i>`); lo.appendChild(s); techEls._slots.push(s); }
  }
  function renderTechs() {
    const S = Game.S, h = S.hero, f = Game.fmt, slots = Game.techSlots(); let any = false;
    const stored = CONFIG.skills.some(d => Game.techUnlocked(d.id) && !h.loadout.includes(d.id));
    for (const d of CONFIG.skills) {
      const E = techEls[d.id], c = E.card, un = Game.techUnlocked(d.id), eq = h.loadout.includes(d.id), mp = Game.techMastery(d.id), pend = Game.modPending(d.id);
      c.classList.toggle('locked', !un); c.classList.toggle('eq', eq); if (pend) any = true;
      setText(c.querySelector('[data-f=tag]'), !un ? 'locked' : eq ? 'equipped' : 'stored'); c.querySelector('[data-f=tag]').className = 'tc-tag' + (eq ? ' on' : '');
      setText(c.querySelector('[data-f=desc]'), techDesc(d.id)); setText(c.querySelector('[data-f=lv]'), un ? `Lv ${mp.level}` : '—');
      setText(c.querySelector('[data-f=unl]'), un ? '' : 'Unlock: ' + Game.techUnlockLabel(d)); c.querySelector('[data-f=body]').classList.toggle('hidden', !un);
      if (!un) continue;
      c.querySelector('[data-f=mbar]').style.width = (100 * mp.have / mp.need) + '%'; setText(c.querySelector('[data-f=mx]'), `${f(mp.have)} / ${f(mp.need)}`);
      const st = (h.techs || {})[d.id] || {};
      for (const ch of E.chips) { const reached = mp.level >= [5, 10][ch.t], picked = (st.mods || [])[ch.t] === ch.m.id, none = !(st.mods || [])[ch.t]; ch.b.disabled = !reached; ch.b.classList.toggle('pick', reached && picked); ch.b.classList.toggle('choose', reached && none); }
      const b = c.querySelector('[data-f=eq]'); setText(b, eq ? 'Unequip' : h.loadout.length >= slots ? 'Slots full' : 'Equip'); b.disabled = !eq && h.loadout.length >= slots;
    }
    let nextShown = false;
    techEls._slots.forEach((s, i) => {
      const id = h.loadout[i], cdE = s.querySelector('.ls-cd');
      if (i < slots && id) { const d = Game.skillDef(id), cd = Math.max(0, (h.cds || {})[id] || 0); s.className = 'lslot on'; if (s.dataset.id !== id) { setHtml(s.querySelector('.ls-ic'), ico(d.icon, 24)); s.dataset.id = id; } setText(s.querySelector('.ls-n'), d.name); setText(s.querySelector('.ls-l'), `Lv ${Game.techLevelOf(id)}`); cdE.style.setProperty('--p', (cd > 0 ? 100 * cd / Game.skillCd(id) : 0) + '%'); }
      else if (i < slots) { s.className = 'lslot empty'; s.dataset.id = ''; setHtml(s.querySelector('.ls-ic'), ''); setText(s.querySelector('.ls-n'), 'empty'); setText(s.querySelector('.ls-l'), ''); cdE.style.setProperty('--p', '0%'); if (stored) any = true; }
      else if (!nextShown) { nextShown = true; const req = CONFIG.techSlots[i]; s.className = 'lslot lock'; s.dataset.id = ''; setHtml(s.querySelector('.ls-ic'), '🔒'); setText(s.querySelector('.ls-n'), `Slot ${i + 1}`); setText(s.querySelector('.ls-l'), req.combat ? `Combat Lv ${req.combat}` : 'Conquer a land'); cdE.style.setProperty('--p', '0%'); }
      else s.className = 'lslot hidden';
    });
    setText($('slot-note'), `${h.loadout.length} of ${slots} slots used. Swap any time — mastery is kept.`);
    $('dot-sk-tech').classList.toggle('hidden', !any); return any;
  }

  // ---- Skill trees (gathering) ----
  let curDisc = 'wood'; rows.disc = {}; rows.node = {}; let treeKey = '';
  function buildDiscBar() {
    const bar = $('disc-bar'); bar.innerHTML = ''; rows.disc = {};
    for (const d in CONFIG.disciplines) {
      if (d === 'combat') continue;
      const D = CONFIG.disciplines[d], b = el('button', 'disc-btn' + (d === curDisc ? ' active' : ''));
      b.innerHTML = `${ico(D.icon, 22)}<span>${D.name}<span class="dot hidden" data-f="dot"></span></span><span class="d-lvl" data-f="lvl">Lv1</span>`;
      b.addEventListener('click', () => { curDisc = d; buildDiscBar(); buildTree(); render(true); });
      rows.disc[d] = b; bar.appendChild(b);
    }
    buildTree();
  }
  function buildTree() {
    const nodes = CONFIG.trees[curDisc] || [], box = $('tree'); box.innerHTML = ''; rows.node = {}; treeKey = '';
    const rowsN = {}; for (const n of nodes) (rowsN[n.row] = rowsN[n.row] || []).push(n);
    const rowIdx = Object.keys(rowsN).map(Number).sort((a, b) => a - b);
    rowIdx.forEach((r, i) => {
      const list = rowsN[r];
      if (i > 0) { const link = el('div', 'tree-link'); link.style.gridTemplateColumns = `repeat(${list.length}, 1fr)`; link.innerHTML = list.map(n => `<i data-link="${n.id}"></i>`).join(''); box.appendChild(link); }
      const row = el('div', 'tree-row'); row.style.gridTemplateColumns = `repeat(${list.length}, 1fr)`;
      for (const n of list) {
        const d = el('div', 'node' + (n.capstone ? ' capstone' : '') + (n.tech ? ' tech' : ''));
        d.innerHTML = `${ico(n.icon, 24)}<div class="n-name">${n.name}</div><div class="n-rank" data-f="rank"></div><div class="n-desc">${n.desc}</div><div class="n-bar"><div data-f="bar"></div></div><div class="n-act" data-f="btn">+1</div>`;
        d.title = n.parent ? `Opens when ${(nodes.find(x => x.id === n.parent) || {}).name} is maxed` : '';
        d.setAttribute('role', 'button'); d.tabIndex = 0; const tap = () => { if (Game.rankNode(curDisc, n.id)) { flash(d); render(true); } }; d.addEventListener('click', tap); d.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
        rows.node[n.id] = d; row.appendChild(d);
      }
      box.appendChild(row);
    });
    glowKey = '';
  }
  function renderTrees() {
    const S = Game.S, f = Game.fmt; let any = false;
    for (const d in CONFIG.disciplines) { const b = rows.disc[d]; if (!b) continue; const pr = Game.discProgress(d), fr = Game.treePointsFree(d); setText(b.querySelector('[data-f=lvl]'), `Lv${pr.level}`); b.querySelector('[data-f=dot]').classList.toggle('hidden', fr <= 0); if (fr > 0) any = true; }
    const tfree = Game.talentPointsFree(); let capOpen = false; for (const d in CONFIG.trees) for (const n of CONFIG.trees[d]) if (n.capstone && Game.canRankNode(d, n.id)) capOpen = true; if (capOpen) any = true;
    const D = CONFIG.disciplines[curDisc], pr = Game.discProgress(curDisc);
    setText($('disc-name'), `${D.name} Lv${pr.level}`); setText($('disc-desc'), D.desc); setText($('disc-how'), `You get 1 every time ${D.name} levels up. XP comes from every swing of the tool.`);
    setText($('disc-pts'), Game.treePointsFree(curDisc)); setText($('talent-free'), tfree);
    $('disc-xpbar').style.width = (100 * pr.have / pr.need) + '%'; setText($('disc-xptext'), `${f(pr.have)} / ${f(pr.need)} XP`);
    for (const n of CONFIG.trees[curDisc] || []) {
      const d = rows.node[n.id]; if (!d) continue; const r = Game.nodeRank(curDisc, n.id), max = Game.nodeMax(n), open = Game.nodeOpen(curDisc, n.id), can = Game.canRankNode(curDisc, n.id);
      d.classList.toggle('locked', !open); d.classList.toggle('maxed', r >= max); d.classList.toggle('can', can);
      setText(d.querySelector('[data-f=rank]'), Game.nodeQuestLocked(curDisc, n.id) ? '🔒 Quest' : n.capstone ? (r ? 'Learned' : '1 ★') : `${r} / ${max}`);
      d.querySelector('[data-f=bar]').style.width = (100 * r / max) + '%';
      const b = d.querySelector('[data-f=btn]'); setText(b, r >= max ? '✓ Maxed' : !open ? '' : n.capstone ? (can ? '★ Learn' : 'needs a ★') : (can ? '+1' : 'no points'));
      const link = $('tree').querySelector(`[data-link="${n.id}"]`); if (link) link.classList.toggle('on', open);
    }
    $('dot-sk-gather').classList.toggle('hidden', !any);
    const pa = renderPaths(), te = renderTechs(); any = any || pa || te;
    $('badge-skills').classList.toggle('hidden', !any);
    return any;
  }

  // ---- Inventory ----
  let invKey = '', invItem = null;
  const rarityOf = k => Game.lootRarity(k);
  function renderInventory() {
    const S = Game.S, f = Game.fmt, keys = Object.keys(R).filter(k => S.lifetime[k] > 0);
    const key = keys.join(',');
    if (key !== invKey) {
      invKey = key; const g = $('inv-grid'); g.innerHTML = ''; rows.inv = {};
      for (const k of keys) {
        const d = el('div', 'inv-item loot-' + rarityOf(k)); d.title = R[k].name;
        d.innerHTML = `${ico(R[k].icon, 28)}<span class="inv-n" data-f="n">0</span><span class="inv-name">${R[k].name}</span>`;
        d.addEventListener('click', () => openItem(k)); rows.inv[k] = d; g.appendChild(d);
      }
      $('inv-empty').classList.toggle('hidden', keys.length > 0);
      renderBestiary();
    }
    const bKey = S.hero.ground + ':' + S.hero.bestStage + ':' + Object.keys(S.hero.bossesKilled).length + ':' + Object.values(S.hero.grounds).map(g => g.bestStage).join('/') + ':' + Math.floor(S.hero.totalKills / 10);
    if (bKey !== renderBestiary.key) { renderBestiary.key = bKey; renderBestiary(); }
    for (const k of keys) setText(rows.inv[k].querySelector('[data-f=n]'), f(Math.floor(S.res[k] || 0)));
    if (invItem) { setText($('item-have'), f(Math.floor(S.res[invItem] || 0))); const have = Math.floor(S.res[invItem] || 0); $('item-s1').disabled = have < 1; $('item-s10').disabled = have < 10; $('item-sall').disabled = have < 1; }
  }
  // Where does an item come from / what uses it — scanned from config so it stays true as the game changes.
  function sourceHint(k) { // 0.10.5: one short line of where a good comes from, shown next to requirements
    const L = Object.values(CONFIG.grounds).find(G => G.land && G.spoil === k); if (L) return `from ${L.name} (land ${L.land})`;
    const s = itemSources(k)[0]; return s ? s.replace(/^(By hand|Activity|City): /, 'from ').replace(/ \(.*\)$/, '') : 'see where it comes from';
  }
  function itemSources(k) {
    const out = [];
    for (const hb of CONFIG.hand) if (hb.gives === k) out.push(`By hand: ${hb.name}`);
    for (const a in CONFIG.activities) { const A = CONFIG.activities[a]; if (A.outputs && A.outputs[k]) out.push(`Activity: ${A.name}`); }
    const KC = CONFIG.kingdom, QM = (KC.war && KC.war.quartermaster) || {};
    for (const lid in KC.lines) for (const st of KC.lines[lid].steps) if (st.make === k) out.push(`City: ${st.name} (${KC.lines[lid].name})`);
    { const from = Object.keys(QM).filter(g => QM[g] === k); if (from.length) out.push(`Quartermaster: turns ${from.map(g => R[g].name).join(', ')} into ${R[k].name}`); }
    if (k === 'soldiers') out.push('Barracks: recruits them while Housing, Arms and Food income has room');
    { const ls = Object.values(CONFIG.grounds).filter(G => G.land && G.spoil === k).slice(0, 3); if (ls.length) out.push(`Lands: ${ls.map(G => `${G.name} (land ${G.land})`).join(', ')}… — enemies there drop it, and a garrisoned land sends it every hour`); }
    for (const gid in CONFIG.grounds) { const G = CONFIG.grounds[gid], names = []; if (G.land) continue; for (const T of G.line) { if (T.pool.some(p => p.k === k)) names.push(T.plural); if (T.unique === k) names.push(T.boss + ' (first kill)'); } if (names.length) out.push(`${G.name}: ${names.join(', ')}`); }
    if (k === 'gold') out.push('Market: selling anything', 'Bandits on the Roads, the dead in the Crypts');
    const gate = CONFIG.techs.find(t => t.unlocks.drop === k); if (gate) out.push(`Needs the ${gate.name} tech`);
    return out;
  }
  function itemUses(k) {
    const out = [];
    for (const t of CONFIG.techs) if (t.cost[k]) out.push(`Tech: ${t.name}`);
    CONFIG.tiers.forEach((t, i) => { const names = new Set(); if (t.craftCost[k] || t.upgradeCost[k]) names.add(t.name); if (t.perSlot) for (const sl in t.perSlot) { const ps = t.perSlot[sl]; if ((ps.craftCost && ps.craftCost[k]) || (ps.upgradeCost && ps.upgradeCost[k])) names.add(ps.name + ' ' + CONFIG.slots[sl].name.toLowerCase()); } if (names.size) out.push(`Gear: ${[...names].join(', ')}`); });
    for (const t of CONFIG.toolTiers) if (t.craftCost[k] || t.upgradeCost[k]) out.push(`Tools: ${t.name}`);
    const KC = CONFIG.kingdom, QM = (KC.war && KC.war.quartermaster) || {};
    for (const lid in KC.lines) for (const st of KC.lines[lid].steps) { if (st.build && st.build[k]) out.push(`Build: ${st.name}`); if (st.from === k) out.push(`${st.name} turns it into ${R[st.make].name}`); }
    for (const h of KC.halls || []) if (h.build && h.build[k]) out.push(`Build: ${h.name}`);
    if (KC.army && KC.army.build && KC.army.build[k]) out.push('Build: Barracks');
    if (KC.army && KC.army.cost && KC.army.cost[k]) out.push('Barracks: training soldiers (and feeding them)');
    if (QM[k]) out.push(`Quartermaster: turned into ${R[QM[k]].name} for the army`);
    if (Object.values(KC.lines).some(L => L.steps.some(st => st.make === k))) out.push('Raising your settlement to its next tier');
    if (k === 'gold') out.push('Upgrading buildings, halls, gear and tools; the Market');
    return out;
  }
  function openItem(k) {
    invItem = k; const S = Game.S, f = Game.fmt, rar = rarityOf(k);
    setHtml($('item-icon'), ico(R[k].icon, 40)); setText($('item-name'), R[k].name);
    setText($('item-rarity'), R[k].kind === 'loot' ? CONFIG.rarities[rar].name + ' loot' : `Tier ${R[k].tier} resource`); $('item-rarity').style.color = CONFIG.rarities[rar].color;
    setText($('item-desc'), R[k].desc || '');
    setHtml($('item-from'), itemSources(k).map(x => `<div>· ${x}</div>`).join('') || '<span class="dim">—</span>');
    setHtml($('item-uses'), itemUses(k).map(x => `<div>· ${x}</div>`).join('') || '<span class="dim">Sell it, or keep it as a trophy.</span>');
    $('item-sell').classList.toggle('hidden', !R[k].sell); if (R[k].sell) setText($('item-price'), f(Game.sellPrice(k)));
    const pinnable = R[k].kind !== 'loot'; $('item-pin').classList.toggle('hidden', !pinnable); if (pinnable) setText($('item-pin'), Game.pinned(k) ? 'Unpin from top bar' : 'Pin to top bar');
    renderInventory(); $('item-modal').classList.remove('hidden');
  }
  function closeItem() { invItem = null; $('item-modal').classList.add('hidden'); }
  function renderBestiary() {
    const S = Game.S, box = $('bestiary'), has = true; let html = '';
    if (has) for (const gid in CONFIG.grounds) {
      const G = CONFIG.grounds[gid], gs = gid === S.hero.ground ? { bestStage: S.hero.bestStage } : (S.hero.grounds[gid] || { bestStage: 0 });
      const best = gs.bestStage || 0; const seen = G.line.filter((T, i) => best >= i * CONFIG.stages.perType + 1 || Game.typeKills(gid + ':' + T.id) > 0);
      if (!seen.length) continue;
      html += `<div class="dim small" style="margin-top:8px">${G.name}</div>`;
      G.line.forEach((T, i) => {
        const key = gid + ':' + T.id, kills = Game.typeKills(key), first = i * CONFIG.stages.perType + 1; if (best < first && !kills) return;
        const bossStage = first + CONFIG.stages.perType - 1, bossDone = !!S.hero.bossesKilled[gid + ':' + bossStage];
        const pool = Game.stagePool(Math.max(first, Math.min(best, bossStage)), gid), bt = Game.bestiaryTier(key), tiers = CONFIG.bestiary.tiers, next = tiers[bt + 1];
        html += `<div class="bestiary-row"><div><div class="b-name">${T.name} <span class="dim small">× ${Game.fmt(kills)}</span></div><div class="b-sub">${bt >= 0 ? tiers[bt].name : 'Unknown'}${next ? ` · ${next.name} at ${Game.fmt(next.kills)}` : ''}${best >= bossStage ? ' · Boss: ' + T.boss + (bossDone ? ' ✓' : '') : ''}</div>${bt >= 0 ? `<div class="b-bonus">+${Math.round(tiers[bt].bonus * 100)}% damage dealt, −${Math.round(tiers[bt].bonus * 100)}% taken</div>` : ''}</div><div class="b-pool">${Object.keys(pool).map(k => `<span class="costitem loot-${rarityOf(k)}" title="${R[k].name} ${Math.round(pool[k] * 100)}%">${ico(R[k].icon, 12)}<span class="small">${Math.round(pool[k] * 100)}%</span></span>`).join('')}${T.unique ? `<span class="costitem loot-rare" title="${R[T.unique].name} — first boss kill">${ico(R[T.unique].icon, 12)}★</span>` : ''}</div></div>`;
      });
    }
    setHtml(box, html || '<span class="dim small">Fight something first.</span>');
    // Trophies
    const tg = $('trophy-grid'); let th = '', anyT = false;
    for (const gid in CONFIG.grounds) for (const T of CONFIG.grounds[gid].line) {
      const key = gid + ':' + T.id, kills = Game.typeKills(key); if (!kills) continue;
      const tt = Game.trophyTier(key), tiers = CONFIG.trophies.tiers, cur = tiers[tt], next = tiers[tt + 1]; if (tt >= 0) anyT = true;
      th += `<div class="trophy ${tt < 0 ? 'none' : ''}" title="${T.name}: ${Game.fmt(kills)} kills"><div class="t-head" style="border-color:${cur ? cur.color : 'var(--line2)'}">${ico([0,0], 24, tt < 0 ? 'ghost' : '')}</div><div class="t-name">${T.name}</div><div class="t-tier" style="color:${cur ? cur.color : 'var(--dim)'}">${cur ? cur.name + ' head' : 'No trophy'}</div><div class="t-sub">${next ? `${Game.fmt(kills)} / ${Game.fmt(next.kills)} for ${next.name}` : 'All trophies earned'}</div></div>`;
    }
    setHtml(tg, th); $('trophy-empty').classList.toggle('hidden', anyT || th.length > 0);
  }

  // ---- Render ----
  const WAR_CHIPS = ['gold', 'soldiers', 'lumber', 'swords', 'bread']; // Beta 0.2.0: gold, the army and the three goods a soldier is made of // Phase 3 header: gold, the army — and the three war incomes (built below)
  let lastRender = 0;
  // 0.12: story pop-ups, once per phase
  let storyOpen = null, guidePending = false;
  function showGuide() { guidePending = false; showInfo('Camp', 'Your kingdom begins.', '<p class="small">The wild is behind you. From here on your town works while you are away.</p><p class="small"><b>Kingdom → Production</b> — your buildings. Each works in three steps (the Farm Plants, Grows and Harvests); upgrade the slowest one — its bar turns gold and goods pile up in front of it. Tap <b>Enter</b> to look inside.</p><p class="small"><b>Keep</b> — fill Imperial Orders for gold and Renown, and grow your settlement: <b>Camp → Hamlet → Village → City</b>. Each step up costs goods, never your progress.</p><p class="small">Your hero keeps fighting — the bosses he beats open each new step.</p>' + (Game.S.settings.guest && window.Cloud && Cloud.available && !Cloud.user ? '<p class="small"><b>Your kingdom lives on this device.</b> Settings (⚙) → Sign in with Google to back it up and play anywhere.</p>' : ''), 'demoSeen'); }
  function checkStory() {
    if (storyOpen || !$('welcome').classList.contains('hidden')) return; const S = Game.S, st = S.settings.story = S.settings.story || {}, q = Game.questCurrent();
    const due = !st.beta && Game.hadAlpha && S.hero.totalKills === 0 ? 'beta' : !st.wild && S.hero.totalKills === 0 && q && q.id === 'f01' ? 'wild' : !st.charter && S.legacy.foundings > 0 ? 'charter' : !st.capital && Game.phase() === 3 ? 'capital' : !st.fallow && q && q.id === 'w05b' ? 'fallow' : null;
    if (!due) return; const T = CONFIG.story[due]; storyOpen = due;
    setText($('story-kicker'), T.kicker || 'From the Chronicle'); setText($('story-title'), T.title); setText($('story-text'), T.text); setText($('story-go'), T.go); $('story').classList.remove('hidden');
  }
  function render(force) {
    const now = performance.now(); if (!force && now - lastRender < 100) return; lastRender = now;
    const S = Game.S, f = Game.fmt, h = S.hero, st = Game.stats();

    const kr = Game.kingdomRates(true), hr = Game.heroFighting() ? Game.heroRates() : {}, hrv = Game.harvestRates();
    for (const k in R) {
      const e = $('res-' + k), wi = WAR_CHIPS.indexOf(k), p3 = Game.phase() === 3;
      const open = p3 ? wi >= 0 : (R[k].kind !== 'loot' && R[k].kind !== 'war' && S.lifetime[k] > 0 && Game.pinned(k)) || (k === 'soldiers' && Game.barracksBuilt());
      e.style.order = p3 ? String(wi) : ''; e.classList.toggle('war-chip', p3 && wi >= 0);
      e.classList.toggle('hidden', !open); if (!open) continue;
      e.querySelector('.rrate').classList.toggle('hidden', !Game.infoOn('almanac'));
      { const war = k === 'soldiers', cap = Game.resCap(k), full = k !== 'soldiers' && (S.res[k] || 0) >= cap - 1e-9; setHtml(e.querySelector('[data-f=amt]'), `${f(Math.floor((S.res[k] || 0) + 1e-6))}${k === 'soldiers' ? '' : `<span class="capn">/${f(cap)}</span>`}`); e.classList.toggle('full', full && !war); }
      let rate = (kr[k] || 0) + (hr[k] || 0) + (hrv[k] || 0);
      if (k === 'gold') rate += (Game.phase() === 3 ? Game.taxTotalPerHour() / 3600 : 0); else if (k === 'soldiers') rate = (Game.recruitPerMin() - Game.lossPerMin()) / 60; // taxes and recruits count too
      const re = e.querySelector('[data-f=rate]'); if (k === 'soldiers') { const pm = rate * 60; setText(re, (pm > 0 ? '+' : '') + (Math.abs(pm) < 10 ? pm.toFixed(1) : f(pm)) + '/m'); } else setText(re, (rate > 0 ? '+' + f(rate) : '0') + '/s'); re.classList.toggle('zero', !(rate > 0));
    }
    { const p3 = Game.phase() === 3 && Game.barracksBuilt(); Game.WAR_KEYS.forEach((wk, i) => { const e = $('inc-' + wk); e.classList.toggle('hidden', !p3); if (!p3) return; e.style.order = String(1 + i);
        const inc = Game.warIncome(wk), dem = Game.warDemand(wk), cov = Game.warCover(wk), stall = cov < 1 && Game.soldiers() > 0;
        setText(e.querySelector('[data-f=in]'), '+' + f(inc)); setText(e.querySelector('[data-f=out]'), '−' + f(dem)); e.classList.toggle('stall', stall);
        e.querySelector('[data-f=m]').style.width = Math.min(100, dem > 0 ? 100 * dem / Math.max(inc, 1e-9) : 0) + '%'; }); }
    if (desktop) { const hh = document.querySelector('.sticky-head').offsetHeight + 'px'; if (document.documentElement.style.getPropertyValue('--headh') !== hh) document.documentElement.style.setProperty('--headh', hh); }

    // Fight
    const eMax = Game.enemyMaxHp();
    setText($('stage'), Game.stageLabel()); setText($('best-stage'), Game.stageLabel(h.bestStage));
    setText($('age-tag'), Game.phase() === 3 ? `· ${Game.ageName()}` : '');
    for (const id in CONFIG.grounds) { const b = rows.ground[id], G = CONFIG.grounds[id], un = Game.groundUnlocked(id), gs = id === h.ground ? { stage: h.stage } : (h.grounds[id] || { stage: 1 });
      if (G.land) { const show = Game.phase() === 3 && G.land <= Game.landsHeld() + 2; b.classList.toggle('hidden', !show); if (!show) continue; b.classList.toggle('land-done', Game.landDone(G.land)); }
      b.classList.toggle('active', id === h.ground); b.disabled = !un; b.classList.toggle('locked', !un);
      setText(b.querySelector('[data-f=st]'), G.land ? (Game.landDone(G.land) ? '👑 100%' : un ? `${Game.landPct(G.land)}% · stage ${gs.stage}` : Game.landReqText(G.land)) : un ? Game.stageLabel(gs.stage, id) : G.reqText); }
    { const p3 = Game.phase() === 3, LN = Game.landN(), G = Game.ground();
      $('army-line').classList.toggle('hidden', !p3 || !Game.heroFighting()); if (!p3) { $('army-flow').classList.add('hidden'); $('strain-card').classList.add('hidden'); }
      if (p3) { const st2 = Game.stats(), rec = LN ? Game.recArmy(LN) : 0, mar = Game.marching();
        setHtml($('army-line'), `${ico(R.soldiers.icon, 18)} <b>${f(mar)}</b>&nbsp;soldiers march with you · hits <b>${f(st2.attack)}</b>&nbsp;<span class="dim">(${f(st2.gearAttack)} × army ×${st2.army.toFixed(2)}${st2.lap > 1 ? ' × victory lap ×' + st2.lap : ''})</span>`); $('army-line').classList.toggle('stall', !!LN && mar <= 0);
        { const loss = Game.lossPerMin(), rec2 = Game.recruitPerMin(), bl = Game.trainBlocker(), fshow = Game.heroFighting() && (loss > 0.05 || (bl && bl !== 'barracks')); $('army-flow').classList.toggle('hidden', !fshow);
          if (fshow) setHtml($('army-flow'), `<div class="fchip loss"><b>−${loss.toFixed(1)} / min</b>fall at the front</div><div class="fchip rec"><b>+${rec2.toFixed(1)} / min</b>${bl ? { lumber: 'short of lumber', swords: 'short of arms', bread: 'short of bread' }[bl] || 'trained' : 'trained'}</div>`);
          $('strain-card').classList.add('hidden'); }
        { const sn = S.kingdom.settleNote, show = false && !!sn; // Beta 0.2.0: no settlers $('demand-note').classList.toggle('hidden', !show);
          if (show) { setHtml($('demand-note'), `<b class="dh">${sn.name} conquered 👑</b><br>${f(sn.moved)} settlers moved to your Capital${sn.turned ? ` — <b class="bad">${f(sn.turned)} found no home</b> and turned back. Build houses (People chain) so the next wave stays.` : '.'} Every land you hold keeps sending more.<button class="retreat-x" aria-label="Dismiss" data-dn>×</button>`); const x = $('demand-note').querySelector('[data-dn]'); if (x) x.onclick = () => { sn.seen = true; }; } } }
      $('conquest-box').classList.toggle('hidden', !LN); renderFront(LN); renderWar();
      { const sg = !!LN && Game.siegeOn(); $('kills-bar').closest('.progress-row').classList.toggle('hidden', sg); $('auto-barbox').closest('.progress-row').classList.toggle('hidden', sg); if (sg) $('auto-why').classList.add('hidden'); }
      if (LN) { const pct = Game.landPct(LN); setText($('cq-name'), `Conquest of ${G.name}`); setText($('cq-pct'), pct + '%'); $('cq-bar').style.width = pct + '%'; setText($('cq-text'), Game.isEndless() ? `∞ Endless Battle · 👑 ${G.crown}` : Game.landDone(LN) ? `Conquered · 👑 ${G.crown}` : `Stage ${h.stage} / ${G.stages}`);
        const ck = LN + '|' + G.stages; if ($('cq-ticks').__k !== ck) { $('cq-ticks').__k = ck; setHtml($('cq-ticks'), `<span>Captains every 10 stages</span><span>👑 ${G.ruler} · stage ${G.stages}</span>`); } }
      }
    { const G = Game.ground(), drops = Game.groundDrops(), pool = Game.stagePool();
      const why = k => k === 'hide' ? (Game.dropUnlocked('hide') ? 'needs a Skinning Knife' : 'needs Skinning') : !Game.dropUnlocked(k) ? 'needs ' + (CONFIG.techs.find(t => t.unlocks.drop === k) || {}).name : '';
      const pills = Object.keys(pool).map(k => drops[k] !== undefined
        ? `<span class="costitem loot-${Game.lootRarity(k)}" title="${R[k].name} (${CONFIG.rarities[Game.lootRarity(k)].name})">${ico(R[k].icon, 14)}${drops[k] < 1 ? Math.round(drops[k] * 100) + '%' : f(drops[k])}</span>`
        : `<span class="costitem lack" title="${R[k].name}: ${why(k)}">${ico(R[k].icon, 14, 'ghost')}<span class="dim">${why(k)}</span></span>`).join(' ');
      setHtml($('ground-desc'), `${G.desc} <span class="dim">Loot per kill:</span> ${pills}` + (G.dropTool ? Object.entries(G.dropTool).filter(([k, t]) => S.hero.tools[t] && Game.dropUnlocked(k)).map(([k, t]) => ` <span class="dim">· ${t} ×${Game.dropToolMult(t).toFixed(1)}</span>`).join('') : '')); }
    $('boss-tag').classList.toggle('hidden', !Game.isBoss());
    setText($('hero-lvl'), h.level);
    $('hero-hpbar').style.width = (100 * h.hp / st.maxHp) + '%';
    setText($('hero-hptext'), `${f(h.hp)} / ${f(st.maxHp)}`);
    $('hero-xpbar').style.width = (100 * h.xp / CONFIG.hero.xpToLevel(h.level)) + '%';
    const buffs = Object.keys(Game.activeBuffs());
    setText($('hero-status'), (h.resting ? 'Resting…' : 'Fighting') + (buffs.length ? ' · ' + buffs.map(b => ({ attackPct: '⚔+', crit: '🎯+', dropPct: '💰+', dr: '🛡+' }[b] || b)).join(' ') : ''));
    setText($('enemy-name'), Game.enemyName()); renderArt();
    const eHp = h.enemyHp > 0 ? h.enemyHp : eMax;
    $('enemy-hpbar').style.width = (100 * eHp / eMax) + '%';
    setText($('enemy-hptext'), `${f(eHp)} / ${f(eMax)}`);
    setText($('enemy-dps'), f(Game.effectiveEnemyDps(st)));
    const need = Game.killsNeeded(), kt = killsLine(), at = autoLine();
    $('kills-bar').style.width = kt.pct + '%'; setText($('kills-text'), kt.text);
    $('auto-bar').style.width = at.pct + '%'; setText($('auto-text'), at.text); $('auto-barbox').className = 'bar autoadv ' + at.cls;
    $('auto-why').classList.toggle('hidden', !at.why || (Game.phase() === 3 && Game.siegeOn())); if (at.why) setText($('auto-why'), at.why);
    $('auto-adv').checked = S.settings.autoAdvance !== false; $('auto-adv').closest('.adv-row').classList.toggle('hidden', !!(Game.phase() === 3 && Game.landN())); // the Front moves the hero in a land
    { const p3 = Game.phase() === 3, m = p3 ? Game.marchReady() : null; $('march-row').classList.toggle('hidden', !p3); $('auto-march').checked = S.settings.autoMarch !== false;
      setText($('march-note'), m ? (m.ready ? `${Game.landDef(m.n).name}: ready` : `${Game.landDef(m.n).name}: ${Game.fmt(Game.marching())} / ${Game.fmt(m.need)} soldiers`) : ''); }
    { const rn = h.retreatNote, show = !!rn && !rn.seen && h.time - rn.t < 600; $('retreat-note').classList.toggle('hidden', !show);
      if (show) setText($('retreat-text'), rn.boss ? `The ${rn.foe} was too strong — your hero had to retreat to stage ${rn.to}. Upgrade your gear or raise his healing, then face it again.` : `${rn.away ? 'While you were away, your' : 'Your'} hero had to retreat to stage ${rn.to} — stage ${rn.from} hits harder than he can heal. Upgrade your armor or weapon (Gear), or raise his healing, to push deeper.`); }
    $('advance-btn').disabled = !Game.canAdvance();
    setText($('advance-btn'), Game.isBoss() ? `Hunt ${Game.nextTypeName()} ▶` : Game.isBoss(h.stage + 1) ? `Face the ${Game.enemyName(h.stage + 1)} ▶` : 'Advance ▶');
    $('retreat-btn').disabled = h.stage <= 1;
    const dNext = Game.stageDanger(h.stage + 1), dHere = Game.stageDanger();
    setText($('danger'), !Game.infoOn('danger') ? (dHere >= 1 ? '⚠ You cannot survive here.' : '') : dHere >= 1 ? '⚠ You cannot survive here. Retreat or gear up.'
      : Game.canAdvance() ? (dNext >= 1 ? '⚠ Next stage would kill you. Gear up first.' : dNext > 0.6 ? 'Next stage looks dangerous.' : 'Next stage looks fine.')
      : dHere > 0 ? `He loses ground here — about ${Math.round(dHere * 100)}% HP per fight after healing.` : 'He heals faster than he is hurt here.');
    setText(rows.basic.querySelector('[data-f=dps]'), `${f(st.attack)}/hit · ${f(st.dps)} DPS`);
    rows.basic.style.setProperty('--cd', h.resting ? 0 : Math.min(1, (h.atkTimer || 0) * st.speed));
    for (let i = 0; i < CONFIG.skillSlots; i++) {
      const b = rows.sbar[i], id = h.loadout[i];
      if (!id) { b.className = 'skill-btn empty hidden'; b.dataset.id = ''; b.dataset.icon = ''; setHtml(b.querySelector('.sk-ico'), ''); setText(b.querySelector('.sk-name'), '—'); setText(b.querySelector('.sk-cd'), ''); b.disabled = true; continue; }
      const d = Game.skillDef(id), cd = Math.max(0, h.cds[id] || 0), ready = cd <= 0 && !h.resting;
      b.dataset.id = id; b.disabled = !ready;
      b.className = 'skill-btn' + (ready ? ' ready' : '');
      setText(b.querySelector('.sk-name'), d.name);
      if (b.dataset.icon !== id) { setHtml(b.querySelector('.sk-ico'), ico(d.icon, 24)); b.dataset.icon = id; }
      setText(b.querySelector('.sk-cd'), ready ? 'TAP' : cd.toFixed(1) + 's');
      b.style.setProperty('--cd', ready ? 0 : (cd / Game.skillCd(id)));
    }
    $('stat-grid').parentElement.classList.toggle('hidden', !Game.infoOn('chronicler'));
    if (Game.infoOn('chronicler')) setHtml($('stat-grid'), [
      ['Attack', f(st.attack)], ['DPS', f(st.dps)], ['Atk speed', st.speed.toFixed(2) + '/s'],
      ['Crit', Game.pct(st.crit) + ' ×' + st.critDmg.toFixed(1)], ['Max HP', f(st.maxHp)], ['Regen', f(st.regen) + '/s'],
      ['Armor', f(st.armor) + (st.dr ? ' −' + Game.pct(st.dr) : '')], ['Drops', '×' + st.drop.toFixed(2)], ['Kills/s', Game.farmRate().toFixed(2)],
    ].map(([k, v]) => `<div><span class="dim">${k}</span><b>${v}</b></div>`).join(''));
    const showLog = S.settings.showLog !== false; $('log-card').classList.toggle('hidden', !showLog); if ($('set-log').checked !== showLog) $('set-log').checked = showLog;
    if (showLog) setHtml($('log'), S.log.slice(0, 8).map(l => `<div>${l}</div>`).join(''));
    checkStory();
    for (const ev of Game.drainEvents()) hitPop(ev);
    { const bg = Game.drainBig(); if (bg.length) celebrate(bg); }
    const eff = Game.afkEfficiency(), afkHr = Object.entries(hr).filter(([, v]) => v > 0), afkKr = Object.entries(kr).filter(([, v]) => v > 0);
    setHtml($('afk-info'), !Game.infoOn('ledger') ? '' : `AFK mode: ${Game.pct(eff)} of this rate while closed (max ${Game.fmtTime(Game.afkCap())})` + (afkHr.length ? ` → ${afkHr.map(([k, v]) => `${ico(R[k].icon, 14)}${f(v * eff * 3600)}/h`).join(' ')}` : ' → XP only here') + (afkKr.length ? `, kingdom ${afkKr.map(([k, v]) => `${ico(R[k].icon, 14)}${f(v * eff * 3600)}/h`).join(' ')}` : ''));

    // Gear
    let anyGear = false;
    for (const slot in CONFIG.slots) {
      const row = rows.gear[slot], def = CONFIG.slots[slot], it = h.gear[slot];
      setHtml(row.querySelector('[data-f=ico]'), ico(gearIcon('gear', slot, it), 32, 'rowico'));
      const up = row.querySelector('[data-f=up]'), forge = row.querySelector('[data-f=forge]');
      if (!it) {
        const bv = Game.slotValue(slot), bst = Game.itemStatPreview(slot, -1, 0); bst[def.primary] = CONFIG.slots[slot].per * bv;
        setHtml(row.querySelector('[data-f=title]'), `${def.bare} <span class="owned">${bv.toFixed(1)}</span>`);
        setText(row.querySelector('[data-f=stats]'), `${STAT_LABEL[def.primary]} ${fs(def.primary, bst[def.primary])}`);
        setText(row.querySelector('[data-f=next]'), slot === 'weapon' && bv < 1.9 ? `Fists grow +0.1 every ${CONFIG.fistKillsPerLevel} kills (${(Game.S.hero.fistKills || 0) % CONFIG.fistKillsPerLevel}/${CONFIG.fistKillsPerLevel})` : '');
        up.classList.add('hidden'); row.querySelector('[data-f=max]').classList.add('hidden');
      } else {
        const cur = Game.itemStatPreview(slot, it.tier, it.level), nxt = Game.itemStatPreview(slot, it.tier, it.level + 1);
        setHtml(row.querySelector('[data-f=title]'), `${Game.tierName(slot, it.tier)} ${def.name} <span class="owned">${Game.slotValue(slot).toFixed(1)} · Lv${it.level}</span>`);
        setText(row.querySelector('[data-f=stats]'), Object.entries(cur).map(([k, v]) => `${STAT_LABEL[k]} ${fs(k, v)}`).join(' · '));
        setText(row.querySelector('[data-f=next]'), it.level < CONFIG.tierUpAt ? 'Next: ' + Object.entries(nxt).map(([k, v]) => fs(k, v)).join(' · ') : `Lv${it.level} — forge the next tier to go higher`);
        up.classList.remove('hidden');
        if (!forgeState(up, 'gearUp', slot, 'Upgrade')) { const uc = Game.gearUpgradeCost(slot); up.classList.toggle('hidden', !uc); setHtml(up.querySelector('[data-f=upcost]'), costHtml(uc) + gapHtml(uc)); up.disabled = !uc || !Game.canCover(uc) || !!Game.crafting(); if (!up.disabled) anyGear = true; }
        { const mx = row.querySelector('[data-f=max]'), plan = Game.maxUpgradePlan('gear', slot); mx.classList.toggle('hidden', !it || !plan || plan.levels < 2); setText(mx.querySelector('[data-f=maxn]'), plan ? `+${plan.levels} → Lv${it.level + plan.levels}` : '—'); mx.disabled = !plan || plan.levels < 2 || !!Game.crafting(); }
      }
      const fc = Game.gearCraftCost(slot), can = Game.canTierUp(slot);
      if (!fc) forge.classList.add('hidden');
      else if (forgeState(forge, 'gear', slot, 'Forge')) { forge.classList.remove('hidden'); }
      else {
        forge.classList.remove('hidden');
        const nt0 = it ? it.tier + 1 : 0;
        setText(row.querySelector('[data-f=forgelbl]'), it ? `Forge ${Game.tierName(slot, nt0)}` : `Forge ${Game.tierName(slot, 0)}`);
        const nt = it ? it.tier + 1 : 0, techOk = Game.gearTierUnlocked(nt, slot);
        setHtml(forge.querySelector('[data-f=forgecost]'), can ? costHtml(fc) + gapHtml(fc) : techOk ? `<span class="dim">needs Lv${CONFIG.tierUpAt}</span>` : `<span class="dim">needs tech</span>`);
        forge.disabled = !can || !Game.canCover(fc) || !!Game.crafting(); if (!forge.disabled) anyGear = true;
      }
    }

    orderRows($('gear-list'), Object.keys(CONFIG.slots).map(s => ({ el: rows.gear[s], rank: (!rows.gear[s].querySelector('[data-f=up]').disabled || !rows.gear[s].querySelector('[data-f=forge]').disabled) ? 0 : 1 })));
    // Skill trees
    setText($('respec-cost'), f(Game.respecCost())); $('respec-btn').disabled = S.res.gold < Game.respecCost();
    const anySkill = renderTrees(), free = 0, tfree = Game.talentPointsFree();
    $('badge-gear').classList.toggle('hidden', !anyGear);
    $('badge-hero').classList.toggle('hidden', !(anyGear || anySkill));

    // Kingdom
    { const anyP = renderProd(); $('badge-prod').classList.toggle('hidden', !anyP); setText($('klsub-prod'), Game.barracksBuilt() ? `${Game.fmt(Game.soldiers())} ⚔` : ''); } $('badge-lands').classList.toggle('hidden', !renderLands()); renderWonders();
    const keepAct = renderKeep();
    renderThrone();

    // Tech
    let anyTech = false;
    const CNAME = { kills: 'Enemies slain', bossKills: 'Bosses slain', stage: 'Best stage', foundings: 'Foundings' };
    for (const t of CONFIG.techs) {
      const row = rows.tech[t.id], done = Game.hasTech(t.id), pr = Game.techProgress(t);
      row.classList.toggle('done', done); row.classList.toggle('gated', !done && !pr.ok); row.classList.toggle('hidden', done && techHideKnown());
      setHtml(row.querySelector('[data-f=req]'), done ? '' : pr.parts.map(p => `<div class="req-line"><span>${CNAME[p.k] || (R[p.k] ? R[p.k].name + ' gathered' : p.k)}${!CNAME[p.k] && R[p.k] && p.have < p.need ? `<small class="req-src" data-item="${p.k}"> · ${sourceHint(p.k)} ⓘ</small>` : ''}</span><span>${f(Math.min(p.have, p.need))} / ${f(p.need)}</span></div><div class="bar"><div style="width:${Math.min(100, 100 * p.have / p.need)}%"></div></div>`).join(''));
      const btn = row.querySelector('[data-f=btn]'), rs = Game.researching(), mine = rs && rs.id === t.id;
      btn.classList.toggle('forging', !!mine); btn.classList.toggle('busy', !!rs && !mine);
      if (mine) { btn.style.setProperty('--p', (100 * rs.t / rs.total) + '%'); setHtml(btn, `<span class="small">Researching…</span><br><span class="cost">${(rs.total - rs.t).toFixed(1)}s</span>`); btn.disabled = true; }
      else { if (!btn.querySelector('[data-f=cost]')) btn.innerHTML = `<span class="small">Research</span><br><span class="cost" data-f="cost"></span>`; btn.style.removeProperty('--p'); setHtml(btn.querySelector('[data-f=cost]'), done ? 'Known' : costHtml(t.cost)); btn.disabled = !Game.canResearch(t.id) || !!rs; if (!btn.disabled) anyTech = true; }
    }
    CONFIG.techTiers.forEach((name, tier) => {
      const list = rows.tech[CONFIG.techs.find(t => t.tier === tier).id].parentNode;
      orderRows(list, CONFIG.techs.filter(t => t.tier === tier).map(t => ({ el: rows.tech[t.id], rank: Game.hasTech(t.id) ? 2 : Game.canResearch(t.id) ? 0 : 1 })));
    });
    $('badge-tech').classList.toggle('hidden', !anyTech); if ($('tech-hide-known').checked !== techHideKnown()) $('tech-hide-known').checked = techHideKnown();
    $('badge-kingdom').classList.toggle('hidden', !(keepAct || anyTech || Game.canFound()));

    // Inventory (grid rebuilt only when the set of owned items changes; counts updated in place)
    renderInventory();
    // Market
    let anySell = false;
    for (const k in rows.market) {
      const row = rows.market[k], have = Math.floor(S.res[k] || 0);
      const buying = marketMode === 'buy';
      if (!(S.lifetime[k] > 0) || (buying && !Game.canBuyRes(k))) { row.classList.add('hidden'); continue; }
      row.classList.remove('hidden');
      row.querySelector('.mm-sell').classList.toggle('hidden', buying); row.querySelector('.mm-buy').classList.toggle('hidden', !buying);
      setText(row.querySelector('[data-f=verb]'), buying ? 'Costs' : 'Sells for');
      setText(row.querySelector('[data-f=have]'), f(have)); setText(row.querySelector('[data-f=price]'), f(buying ? Game.buyPrice(k) : Game.sellPrice(k)));
      if (buying) { const m = Game.buyMax(k); row.querySelector('[data-f=b1]').disabled = m < 1; row.querySelector('[data-f=b10]').disabled = m < 10; row.querySelector('[data-f=bmax]').disabled = m < 1; }
      row.querySelector('[data-f=s1]').disabled = have < 1; row.querySelector('[data-f=s10]').disabled = have < 10; row.querySelector('[data-f=sall]').disabled = have < 1;
      if (have >= 1 && R[k].tier >= 2 && k !== 'gold') anySell = true;
    }
    orderRows($('market-list'), Object.keys(rows.market).map(k => ({ el: rows.market[k], rank: (S.res[k] || 0) >= 1 ? (R[k].tier >= 2 ? 0 : 1) : 2 })));
    $('badge-market').classList.toggle('hidden', !anySell && $('badge-tavern').classList.contains('hidden'));

    applyTabLocks();
    // Quest
    let q = Game.questCurrent(), goal = null;
    if (!q) goal = Game.suggestGoal();
    const showQ = q || goal;
    $('quest-card').classList.toggle('hidden', !showQ); $('quest-done').classList.toggle('hidden', !!showQ);
    $('quest-card').classList.toggle('goal', !q && !!goal); applyQuestCollapse();
    const CN = { kills: 'Enemies slain', bossKills: 'Bosses slain', stage: 'Best stage', foundings: 'Foundings' };
    const partHtml = (p, i, arr) => { const lab = p.label || (CN[p.k] || (R[p.k] ? R[p.k].name + ' gathered' : '')); const single = p.need === 1 || p.simple; const current = !p.done && arr.slice(0, i).every(x => x.done);
      return `<div class="qstep ${p.done ? 'done' : ''} ${current ? 'current' : ''}"><span class="qbox">${p.done ? '✓' : ''}</span><span class="qtext">${lab}</span>${single ? '' : `<span class="qcount">${f(Math.min(p.have, p.need))} / ${f(p.need)}</span>`}${single ? '' : `<div class="bar"><div style="width:${Math.min(100, 100 * p.have / p.need)}%"></div></div>`}</div>`; };
    if (q) {
      const pr = Game.questProgress(q);
      if (q.dyn) setText($('quest-n'), `Deeds of the Dynasty · ${q.dyn}`); else { const chain = q.chain || (CONFIG.quests.slice(0, S.quests.index).reverse().find(x => x.chain) || {}).chain || ''; const inChain = CONFIG.quests.filter((x, i) => (x.chain || (CONFIG.quests.slice(0, i).reverse().find(y => y.chain) || {}).chain) === chain); setText($('quest-n'), `${chain} · ${inChain.indexOf(q) + 1} / ${inChain.length}`); }
      setText($('quest-name'), q.name); setText($('quest-text'), q.text); setText($('quest-hint'), q.hint || ''); $('quest-hint').classList.toggle('hidden', !q.hint);
      setHtml($('quest-obj'), pr.parts.map(partHtml).join(''));
      setHtml($('quest-reward'), 'Reward: ' + Object.entries(q.reward).map(([k, v]) => k === 'crystal' ? `<span class="costitem">👑 ${v} Crown${v === 1 ? '' : 's'}</span>` : k === 'talent' ? `<span class="costitem">👑 ${v} Crown${v === 1 ? '' : 's'}</span>` : `<span class="costitem">${ico(R[k].icon, 14)}${f(v)}</span>`).join(' '));
      $('quest-claim').classList.remove('hidden'); $('quest-claim').disabled = !pr.done; $('quest-card').classList.toggle('ready', pr.done);
    } else if (goal) {
      setText($('quest-n'), ''); setText($('quest-name'), goal.name); setText($('quest-text'), goal.text); setText($('quest-hint'), goal.hint); $('quest-hint').classList.remove('hidden');
      setHtml($('quest-obj'), goal.parts.map(partHtml).join('')); setHtml($('quest-reward'), ''); $('quest-claim').classList.add('hidden'); $('quest-card').classList.remove('ready');
    }
    applyQuestGlow(q || goal);

    { const col = handCollapsed(); $('hand-card').classList.toggle('collapsed', col); $('hand-toggle').setAttribute('aria-expanded', String(!col)); }
    { const p3 = Game.phase() === 3; $('hand-card').classList.toggle('hidden', p3 || Game.kTier() >= 3); $('activity-card').classList.toggle('hidden', p3); } // 0.10.6: by hand ends at the City, gathering at the Kingdom
    // By hand
    for (const hd of CONFIG.hand) { const b = rows.hand[hd.id], ok = Game.handUnlocked(hd.id); b.disabled = !ok; b.classList.toggle('locked', !ok); setText(b.querySelector('[data-f=sub]'), ok ? `+1 ${R[hd.gives].name}` : (hd.unlock.tech ? 'needs ' + Game.techDef(hd.unlock.tech).name : hd.unlock.gear ? 'needs clothing' : 'locked')); }
    // Activity
    const act = h.activity;
    for (const id in CONFIG.activities) {
      const b = rows.act[id], a = CONFIG.activities[id], ok = Game.activityAvailable(id);
      b.classList.toggle('active', act === id); b.disabled = !ok; if (id === 'idle') b.classList.toggle('hidden', !!S.hero.fightOn);
      setText(b.querySelector('[data-f=sub]'), id === 'idle' ? 'heals' : id === 'fight' ? (ok ? (Object.entries(hr).filter(([, v]) => v > 0).slice(0, 2).map(([k, v]) => `${f(v)} ${R[k].name}/s`).join(', ') || 'XP & loot') : 'needs a weapon') : ok ? Object.entries(Game.harvestRates(id)).map(([k, v]) => `${f(v)} ${R[k].name}/s`).join(', ') : `needs ${CONFIG.toolSlots[a.tool].name.toLowerCase()}`);
    }
    setText($('activity-hint'), act === 'fight' || act === 'idle' ? CONFIG.activities[act].desc + (Object.keys(Game.harvestRates()).length ? ' Your tools keep gathering in the background.' : '') : `Your ${CONFIG.toolSlots[CONFIG.activities[act].tool].name.toLowerCase()} works on its own — while you fight, and while you're away. Every level of it makes it much faster.`);
    const fighting = act === 'fight', idle = act === 'idle';
    $('fight-card').classList.toggle('hidden', !fighting); $('harvest-card').classList.toggle('hidden', fighting || idle);
    $('ground-card').classList.toggle('hidden', !S.hero.gear.weapon);
    if (!fighting && !idle) {
      const a = CONFIG.activities[act], t = Game.harvestTime(act), y = Game.harvestYield(act), tool = h.tools[a.tool];
      setText($('harvest-title'), a.name);
      setHtml($('harvest-icon'), ico(a.icon, 48));
      setHtml($('harvest-yield'), 'Each swing: ' + Object.entries(y).map(([k, v]) => `<span class="costitem">${ico(R[k].icon, 16)}${f(v)}</span>`).join(' '));
      $('harvest-bar').style.width = Math.min(100, 100 * ((h.gTimers || {})[act] || 0) / t) + '%';
      setText($('harvest-time'), Game.infoOn('surveyor') ? t.toFixed(1) + 's per swing' : '');
      $('harvest-yield').classList.toggle('hidden', !Game.infoOn('surveyor'));
      setText($('harvest-tool'), `${CONFIG.toolTiers[tool.tier].name} ${CONFIG.toolSlots[a.tool].name} Lv${tool.level} · gathering ${Math.round(Game.bgFactor(act) * 100)}% speed · in store: ${Object.keys(y).map(k => `${R[k].name} ${f(Math.floor(S.res[k] || 0))} / ${f(Game.resCap(k))}`).join(', ')}`);
      setText($('harvest-mastery'), `Mastery ${Game.masteryLevel(act)} (${h.mastery[act] || 0} swings)`);
      { const outs = Object.keys(y), full = outs.filter(k => Game.atCap(k)), open = outs.filter(k => !Game.atCap(k));
        $('harvest-full').classList.toggle('hidden', !full.length);
        if (full.length) setText($('harvest-full'), `${full.map(k => R[k].name).join(' and ')} ${full.length > 1 ? 'are' : 'is'} full (${f(Game.resCap(full[0]))}) — ${open.length ? 'only ' + open.map(k => R[k].name).join(' and ') + ' ' + (open.length > 1 ? 'are' : 'is') + ' being gathered' : 'nothing more can be gathered'}. Spend it on gear or sell it at the Market to make room.`); }
      const hrv = Game.harvestRates(act);
      setHtml($('harvest-afk'), !Game.infoOn('ledger') ? '' : `AFK: ${Game.pct(Game.afkEff())} of this while closed (max ${Game.fmtTime(Game.afkCap())}) → ` + Object.entries(hrv).map(([k, v]) => `<span class="costitem">${ico(R[k].icon, 14)}${f(v * Game.afkEff() * 3600)}/h</span>`).join(' '));
    }
    renderMini(Game.heroFighting(), idle && !Game.heroFighting(), act, st, eMax);
    // Tools
    for (const slot in CONFIG.toolSlots) {
      const row = rows.tool[slot], def = CONFIG.toolSlots[slot], it = h.tools[slot];
      setHtml(row.querySelector('[data-f=ico]'), ico(gearIcon('tool', slot, it), 32, it ? 'rowico' : 'rowico ghost'));
      const up = row.querySelector('[data-f=up]'), forge = row.querySelector('[data-f=forge]');
      if (!it) { setHtml(row.querySelector('[data-f=title]'), `${def.name} <span class="owned">none</span>`); setText(row.querySelector('[data-f=stats]'), def.activity ? `Needed to ${CONFIG.activities[def.activity].name.toLowerCase()}.` : `Needed to take ${R[def.boosts].name} in the Wilds. Better tool, better chance.`); up.classList.add('hidden'); row.querySelector('[data-f=max]').classList.add('hidden'); }
      else {
        setHtml(row.querySelector('[data-f=title]'), `${CONFIG.toolTiers[it.tier].name} ${def.name} <span class="owned">Lv${it.level}</span>`);
        setText(row.querySelector('[data-f=stats]'), def.activity ? `Power ×${Game.toolPower(slot).toFixed(2)} → ${CONFIG.activities[def.activity].name}: ${Object.entries(Game.harvestRates(def.activity)).map(([k, v]) => `${f(v)} ${R[k].name}/s`).join(', ')}` : `Power ×${Game.toolPower(slot).toFixed(2)} → ${R[def.boosts].name} chance ×${Game.dropToolMult(slot).toFixed(2)}`);
        up.classList.remove('hidden'); if (!forgeState(up, 'toolUp', slot, 'Upgrade')) { const uc = Game.toolUpgradeCost(slot); up.classList.toggle('hidden', !uc); setHtml(up.querySelector('[data-f=upcost]'), costHtml(uc)); up.disabled = !uc || !Game.canAfford(uc) || !!Game.crafting(); }
        { const mx = row.querySelector('[data-f=max]'), plan = Game.maxUpgradePlan('tool', slot); mx.classList.toggle('hidden', !plan || plan.levels < 2); setText(mx.querySelector('[data-f=maxn]'), plan ? `+${plan.levels} → Lv${it.level + plan.levels}` : '—'); mx.disabled = !plan || plan.levels < 2 || !!Game.crafting(); }
      }
      const fc = Game.toolCraftCost(slot), can = Game.canToolTierUp(slot), nt = it ? it.tier + 1 : 0;
      if (!fc) forge.classList.add('hidden');
      else if (forgeState(forge, 'tool', slot, 'Make')) { forge.classList.remove('hidden'); }
      else { forge.classList.remove('hidden'); setText(row.querySelector('[data-f=forgelbl]'), it ? `Make ${CONFIG.toolTiers[nt].name}` : 'Make'); setHtml(forge.querySelector('[data-f=forgecost]'), can ? costHtml(fc) : (Game.toolTierUnlocked(nt) && Game.toolSlotUnlocked(slot)) ? `<span class="dim">needs Lv${CONFIG.tierUpAt}</span>` : `<span class="dim">needs tech</span>`); forge.disabled = !can || !Game.canAfford(fc) || !!Game.crafting(); }
    }
    renderDoll(); renderStats();
  }

  const fmPick = { hero: null, kingdom: null };
  function openFound() {
    if (Game.phase() === 3) { if (!Game.canPassCrown()) return; const g = Game.crownsIfPass(), S = Game.S;
      if (S.kingdom.ageDone) { ask('Crown your heir?', `The Emperor has fallen. Your heir begins the ${Game.ageName(Game.ageNo() + 1)} with ${g} new Crown${g === 1 ? '' : 's'}: the same ten lands, far richer and far tougher. Lands, taxes, the army and your stores start over and the hero starts at level 1. The town is rebuilt too: every building goes back to one level with its parts at Lv 1${Game.perkRank('foundations') ? ` (Deep Foundations: +${Game.perkRank('foundations')} level${Game.perkRank('foundations') > 1 ? 's' : ''} already built)` : ''}, and the Barracks level starts over. His gear, Paths, Techniques, the buildings themselves, Wonders and every Crown stay, and the Halls keep part of their levels. Lands you know fall ${3 + Game.perkRank('lap')}× faster.`, 'Crown your heir', () => { if (Game.crownHeir()) { rebuild(); render(true); } }); return; }
      ask('Pass the Crown early?', `Your heir takes the throne with ${g} new Crown${g === 1 ? '' : 's'} and starts the ${Game.ageName()} again from land 1. Lands, taxes, the army and your stores start over and the hero starts at level 1; his gear, Paths, Techniques, the Capital, Wonders and Crowns stay. Lands you know fall ${3 + Game.perkRank('lap')}× faster. (Beat the Emperor at land ${CONFIG.ages.lands} to move on to the next Age instead.)`, 'Pass the Crown', () => { if (Game.passCrown()) { rebuild(); render(true); } }); return; }
    if (Game.S.legacy.foundings > 0) { if (!Game.canProclaim()) return;
      ask('Proclaim the Kingdom', `Your City becomes the Capital. Nothing is lost. You gain ${CONFIG.legacy.proclaimCrowns} Crowns, your army marches with the hero, and the lands beyond the hills open for conquest.`, 'Proclaim', () => { if (Game.proclaim()) { rebuild(); flash($('found-btn')); } }); return; }
    if (!Game.canFound()) return;
    const L = Game.S.legacy;
    fmPick.hero = L.heroPath || 'warrior'; fmPick.kingdom = L.kingdomPath || 'benevolent';
    { const g = Game.knowledgeGain(); setText($('fm-gain'), `${g} Crown${g === 1 ? '' : 's'}`); }
    { const first = Game.S.legacy.foundings === 0; setText($('fm-title'), first ? 'Found Your Kingdom' : 'Conquer New Lands'); setText($('fm-confirm'), first ? 'Found' : 'Ride out'); }
    setText($('fm-worker'), Game.S.legacy.foundings === 0 ? 'your first Camp' : 'a new Camp in new lands');
    const build = (holder, list, key) => {
      holder.innerHTML = '';
      for (const p of list) {
        const b = el('button', 'path' + (fmPick[key] === p.id ? ' active' : ''));
        const ok = Game.pathUnlocked(p); if (!ok) continue; // Beta 0.1.15: you found only once, so a locked choice could never open — don't show it
        b.innerHTML = `${ico(p.icon, 28)}<div><div class="path-name">${p.name}${ok ? '' : ` <span class="dim">(Kingdom Lv${p.unlock})</span>`}</div><div class="path-desc">${p.desc}</div></div>`;
        b.disabled = !ok;
        b.addEventListener('click', () => { fmPick[key] = p.id; holder.querySelectorAll('.path').forEach(x => x.classList.toggle('active', x === b)); $('fm-confirm').disabled = !(fmPick.hero && fmPick.kingdom); });
        holder.appendChild(b);
      }
    };
    build($('fm-hero'), CONFIG.legacy.heroPaths, 'hero'); build($('fm-kingdom'), CONFIG.legacy.kingdomPaths, 'kingdom');
    $('fm-confirm').disabled = false;
    $('found-modal').classList.remove('hidden');
  }
  function renderThrone() {
    const S = Game.S, L = S.legacy, f = Game.fmt;
    setText($('kingdom-level'), `Level ${L.kingdomLevel}`);
    const hp = Game.heroPath(), kp = Game.kingdomPath();
    setHtml($('paths-now'), hp || kp ? `${hp ? ico(hp.icon, 16) + ' ' + hp.name : ''} ${hp && kp ? '·' : ''} ${kp ? ico(kp.icon, 16) + ' ' + kp.name : ''}` : 'No path chosen yet — your first founding decides who you become.');
    $('crystal-chip').classList.toggle('hidden', !(L.knowledge > 0 || L.foundings > 0)); setText($('crystal-n'), L.knowledge);
    setText($('knowledge'), L.knowledge); setText($('knowledge2'), L.knowledge); setText($('foundings'), L.dynasty || 1); setText($('throne-best'), S.hero.bestStage);
    setText($('found-gain'), '+' + Game.knowledgeGain());
    const cost = Game.foundCost(); setHtml($('found-cost'), Object.keys(cost).length ? costHtml(cost) : '<span class="dim">free — Renown is the price</span>');
    const first = S.legacy.foundings === 0, p3 = Game.phase() === 3;
    const aDone = p3 && S.kingdom.ageDone; setText($('found-title'), first ? 'Pay Tribute to the Empire' : aDone ? `Crown Your Heir — the ${Game.ageName(Game.ageNo() + 1)}` : p3 ? `${Game.ageName()} · Pass the Crown` : 'Proclaim the Kingdom');
    setText($('found-text'), first ? 'Pay tribute and the Empire grants you land: your first kingdom, where you raise a Camp and grow it into a City. Your hero keeps everything.' : p3 ? (aDone ? `The Emperor has fallen. Crown your heir to begin the ${Game.ageName(Game.ageNo() + 1)}: the same ten lands, far richer and far tougher. Everything permanent stays.` : `Each Age is ${CONFIG.ages.lands} lands; beat the Emperor at land ${CONFIG.ages.lands} to crown your heir into the next Age. Stuck before then? Pass the Crown early: the heir starts this Age again, lands you know fall faster, and the Crowns from its rulers are yours to spend.`) : 'Once your City is complete, proclaim the Kingdom. Nothing is lost: your City becomes the Capital, and the war for new lands begins.');
    $('found-btn').textContent = first ? 'Pay Tribute' : aDone ? `👑 Crown your heir (+${Game.crownsIfPass()} 👑)` : p3 ? `Pass the Crown early (+${Game.crownsIfPass()} 👑)` : 'Proclaim the Kingdom'; $('found-btn').classList.toggle('quest-glow', !!aDone);
    if (first) { const reqStage = CONFIG.legacy.foundRequiresStage, okStage = Game.bestStageAll() >= reqStage; setText($('found-req'), okStage ? (Game.canAfford(cost) ? 'Ready.' : 'Gather the tribute: 100 gold.') : `Reach stage ${reqStage} to pay tribute (best: ${Game.bestStageAll()}).`); }
    else { setText($('found-req'), p3 ? (Game.canPassCrown() ? `Crowns this dynasty: ${Game.crownsIfPass()} · lands held: ${Game.landsHeld()}` : (Game.landsHeld() < 1 ? 'Conquer your first land to pass the crown.' : 'The quests will show you when to pass the crown.')) : Game.canProclaim() ? 'Ready. The City is complete.' : `Complete your City first (now: ${Game.tierDef().name}).`); }
    const can = first ? Game.canFound() : p3 ? Game.canPassCrown() : Game.canProclaim();
    setText($('found-gain-lab'), first ? 'Crowns on founding:' : 'Crowns when proclaimed:'); $('found-gain-row').classList.toggle('hidden', p3); $('found-cost-row').classList.toggle('hidden', !first);
    $('found-btn').disabled = !can;
    $('badge-throne').classList.toggle('hidden', !can || p3);
    let anyPerk = false;
    for (const p of CONFIG.legacy.perks) {
      const row = rows.perk[p.id], r = Game.perkRank(p.id), maxed = r >= p.max, c = Game.perkCost(p);
      setText(row.querySelector('[data-f=rank]'), r);
      setHtml(row.querySelector('[data-f=cost]'), maxed ? 'Max' : `${c} 👑`);
      const btn = row.querySelector('[data-f=btn]'); btn.disabled = maxed || L.knowledge < c; if (!btn.disabled) anyPerk = true;
    }
    $('badge-legacy').classList.toggle('hidden', !anyPerk);
    setHtml($('history'), L.history.length ? L.history.slice().reverse().map(h => h.dynasty ? `<div>Dynasty ${h.dynasty}: ${h.lands} land${h.lands === 1 ? '' : 's'} conquered, hero Lv ${h.heroLevel} → +${h.crowns} 👑</div>` : `<div>Kingdom ${h.level}: stage ${h.bestStage}, hero Lv${h.heroLevel} → +${h.knowledge} 👑</div>`).join('') : '<div class="dim">No dynasties yet.</div>');
    { const V = L.vault || {}, ks = Object.keys(V).sort((a, b) => a - b); setText($('vault-n'), `${ks.length} crown${ks.length === 1 ? '' : 's'}`); setHtml($('vault-list'), ks.length ? ks.map(n => `<span class="vault-crown" title="Land ${n}">👑 ${V[n]}</span>`).join('') : '<span class="dim small">Empty — defeat a land\'s ruler.</span>'); }
  }
  // ---- Mini hero strip: mirrors the fight/harvest screen when that screen is off-tab ----
  const lootTally = {}; let lootFresh = {};
  // "visible" = the full card's bars are actually inside the viewport, not just on the current tab

  // ===== Beta 0.4.0: The Front — the siege between forts, fed by soldiers =====
  const GO_SEL = '[data-go-bld],[data-go-slow],[data-go-next]', goKey = g => g.dataset.goBld ? 'b:' + g.dataset.goBld : g.dataset.goSlow ? 's:' + g.dataset.goSlow : 'n:' + g.dataset.goNext;
  let goDown = null; // Beta 0.4.7: live text around these buttons redraws them several times a second — match press and release by what they point at, not by the element
  function goAct(k) { const i = k.indexOf(':'), t = k.slice(0, i), id = k.slice(i + 1); if (t === 'b') goToBld(id); else openBld(id); }
  document.addEventListener('pointerdown', e => { const g = e.target.closest && e.target.closest(GO_SEL); goDown = g ? { k: goKey(g), x: e.clientX, y: e.clientY } : null; }, true);
  document.addEventListener('pointerup', e => { const d = goDown; goDown = null; if (!d) return; const g = e.target.closest && e.target.closest(GO_SEL); if (!g || goKey(g) !== d.k || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14) return; e.preventDefault(); goAct(d.k); }, true);
  document.addEventListener('click', e => { if (e.detail !== 0) return; const g = e.target.closest && e.target.closest(GO_SEL); if (g) goAct(goKey(g)); }, true); // keyboard
  function gapHtml(c) { if (!c || Game.canAfford(c)) return ''; const g = Game.costGap(c), ks = Object.keys(g.goods); if (!ks.length) return ''; // Beta 0.4.7: short goods are bought at the Market when you press
    return `<br><span class="gap-note ${g.ok ? '' : 'bad'}">${g.ok ? 'buys' : 'short'} ${ks.map(k => `${g.goods[k]} ${R[k].name.toLowerCase()}`).join(', ')}${g.ok ? ` · ${Game.fmt(g.gold)} g` : ''}</span>`; }
  // ======= Beta 0.5: the Army tab (Kingdom phase) =======
  let armyOn = null, asub = 'front', supKey = '';
  function setArmyMode(on) {
    if (armyOn === on) return; armyOn = on; document.body.classList.toggle('army', on);
    setText($('tab-hero-label'), on ? 'Army' : 'Hero'); $('army-view').classList.toggle('hidden', !on);
    if (on) { dock('conquest-box', 'army-front-host'); dock('front-box', 'army-front-host'); dock('sk-paths', 'asub-crowns'); $('sk-paths').classList.remove('hidden'); }
    else { undock('conquest-box'); undock('front-box'); undock('sk-paths'); }
    if (on && document.querySelector('[data-tab].active') && document.querySelector('[data-tab].active').dataset.tab === 'inventory') document.querySelector('[data-tab=hero]').click();
    placeSubtabs(); glowKey = '';
  }
  function setAsub(k) { asub = k; document.querySelectorAll('[data-asub]').forEach(b => b.classList.toggle('active', b.dataset.asub === k)); document.querySelectorAll('.asub').forEach(x => x.classList.toggle('hidden', x.id !== 'asub-' + k)); supKey = ''; }
  function renderCommander() { const f = Game.fmt, r = Game.commanderRank(), W = Game.warState(), need = Game.rankNeed(r);
    setHtml($('commander-card'), `<div class="face">👑</div><div class="cm-body"><div class="row-between"><b>Commander</b><span class="dim small">rank ${r}</span></div>
      <div class="bar"><div style="width:${(100 * Math.min(1, (W.xp || 0) / need)).toFixed(1)}%"></div></div>
      <div class="small dim">Your hero leads from the war tent: <b>+${Math.round(100 * (Game.commanderMult() - 1))}%</b> soldier worth (+0.5% per rank). Each stage the army takes gives ${10 * Game.ageNo()} XP · ${f(W.xp || 0)} / ${f(need)} to rank ${r + 1}.</div></div>`); }
  const SUP_EFF = { worth: v => `Soldier worth <b>×${v.toFixed(2)}</b>`, loss: v => `Losses <b>×${v.toFixed(2)}</b>`, fort: v => `Fort storming <b>×${v.toFixed(2)}</b>`, cost: v => `Siege cost <b>×${v.toFixed(2)}</b>`, train: v => `Training <b>×${v.toFixed(2)}</b>`, all: v => `All Supply <b>×${v.toFixed(2)}</b>` };
  function renderSupply() {
    const S = Game.S, f = Game.fmt, SUP = CONFIG.war.supply, rate = (Game.kingdomRates().swords || 0);
    if (supKey !== 'sup') { supKey = 'sup';
      setHtml($('sup-list'), Object.keys(SUP).map(k => `<div class="card sup" data-sup="${k}"><div class="ic">${SUP[k].icon}</div><div style="min-width:0"><div class="nm">${SUP[k].name} <span class="lv" data-f="lv"></span></div><div class="ef" data-f="ef"></div><div class="small dim">${SUP[k].desc}</div></div><button class="sbtn" data-f="b"></button></div>`).join(''));
      $('sup-list').querySelectorAll('[data-sup]').forEach(c => c.querySelector('[data-f=b]').addEventListener('click', () => { if (Game.upgradeSupply(c.dataset.sup, upMode())) { flash(c); render(true); } })); }
    setHtml($('sup-head'), `<div class="row-between"><span>${ico(R.swords.icon, 16)} Arms <b>${f(S.res.swords || 0)}</b> <span class="dim">+${f(rate)}/s</span></span>${buyToggle()}</div>
      <div class="small dim">Standard issue for every soldier, paid in <b>arms</b> and gold. Arms spent here are arms not turned into soldiers, so balance the two — the Front's forecast shows which is faster.</div>`);
    wireBuyToggle($('sup-head'));
    let any = false;
    for (const k in SUP) { const c = $('sup-list').querySelector(`[data-sup="${k}"]`), d = SUP[k], L = Game.supLv(k), p = Game.supPlan(k, upMode()), v = d.eff === 'all' ? Game.bannerX() : Math.pow(d.per, L);
      setText(c.querySelector('[data-f=lv]'), `Lv ${L}`); setHtml(c.querySelector('[data-f=ef]'), SUP_EFF[d.eff](v));
      const cost = p.n ? p.cost : Game.supCost(k), b = c.querySelector('[data-f=b]'); b.disabled = !p.n; if (p.n) any = true;
      setHtml(b, `<span class="pu-l">${upMode() === 'max' && p.n > 1 ? 'Upgrade ×' + p.n : 'Upgrade'}</span><span class="pu-c${p.n ? '' : ' poor'}">${ico(R.swords.icon, 12)}${f(cost.swords)}</span><span class="pu-c${p.n ? '' : ' poor'}">${ico(R.gold.icon, 12)}${f(cost.gold)}</span>`); }
    $('badge-supply').classList.toggle('hidden', !any); return any;
  }
  let cmdSel = 0, cmdKey = '';
  const fmtDur = sec => { sec = Math.max(0, Math.round(sec)); const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60); return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : m ? `${m} min` : `${sec} s`; };
  function cmdEffect(d, L) { if (d.mode === 'mul') return `×${Math.pow(d.per, L).toFixed(2)}`; if (d.eff === 'levy') return `+${Math.round(d.per * L * Game.ageNo())} soldiers per land`; return `+${Math.round(100 * d.per * L)}%`; }
  function renderCmds() {
    const f = Game.fmt, C = Game.cmdState(), n = Game.cmdSlots(), T = Game.cmdTraining(), list = CONFIG.war.commands, uc = Game.cmdUnlockCost();
    if (cmdSel >= n) cmdSel = Math.max(0, n - 1);
    const shown = Math.max(n + 1, Math.min(CONFIG.war.slotsAgeOne, 10));
    const key = [n, cmdSel, JSON.stringify(C.eq), JSON.stringify(C.lv), JSON.stringify(C.un), T ? T.id + T.to : '', Math.floor((Game.S.res.gold || 0) / Math.max(1, uc.gold) * 20)].join('|');
    if (cmdKey !== key) { cmdKey = key;
      const slots = Array.from({ length: shown }, (_, i) => { if (i >= n) return `<div class="cslot lock" title="Opens with the next land">🔒<small>${i === n ? (Game.ageNo() > 1 || n >= CONFIG.war.slotsAgeOne ? 'Era Ruler' : 'next land') : ''}</small></div>`; const id = C.eq[i], d = id && Game.cmdDef(id);
        return `<button class="cslot${d ? '' : ' open'}${cmdSel === i ? ' sel' : ''}" data-cslot="${i}" aria-label="${d ? d.name : 'Empty slot'}">${d ? d.icon : '+'}<small>${d ? 'Lv ' + Game.cmdLv(id) : 'empty'}</small></button>`; }).join('');
      const fams = [...new Set(list.map(d => d.fam))];
      const lib = fams.map(fm => `<div class="cfam">${fm}</div>` + list.filter(d => d.fam === fm).map(d => { const un = !!C.un[d.id], L = Game.cmdLv(d.id), eq = Game.cmdEquipped(d.id), tc = Game.cmdTrainCost(d.id), tt = Game.cmdTrainTime(d.id), me = T && T.id === d.id;
        const act = !un ? `<button class="cbtn" data-cun="${d.id}" ${Game.S.res.gold >= uc.gold ? '' : 'disabled'}><span class="pu-l">Unlock</span><span class="pu-c${Game.S.res.gold >= uc.gold ? '' : ' poor'}">${ico(R.gold.icon, 12)}${f(uc.gold)}</span></button>`
          : me ? `<button class="cbtn" disabled><span class="pu-l">Training…</span><span class="pu-c done">Lv ${T.to}</span></button>`
          : `<button class="cbtn" data-ctr="${d.id}" ${!T && Game.S.res.gold >= tc.gold ? '' : 'disabled'}><span class="pu-l">Train → Lv ${L + 1}</span><span class="pu-c${Game.S.res.gold >= tc.gold ? '' : ' poor'}">${ico(R.gold.icon, 12)}${f(tc.gold)} · ${fmtDur(tt)}</span></button>`;
        return `<div class="crow${un ? '' : ' locked'}${eq ? ' eq' : ''}"><div class="ci">${d.icon}</div><div class="cm"><div class="ct">${d.name}${un ? ` <span class="dim small">Lv ${L}</span>` : ''}${eq ? ' <span class="cpill on">equipped</span>' : un && n ? ` <button class="cpill" data-ceq="${d.id}">equip in slot ${cmdSel + 1}</button>` : ''}</div><div class="cd">${d.desc}${un ? ` · now <b>${cmdEffect(d, L)}</b>` : ''}</div></div>${act}</div>`; }).join('')).join('');
      setHtml($('cmd-root'), `<div class="card"><div class="row-between"><b>Command slots</b><span class="dim small">${n} open</span></div><div class="cslots">${slots}</div>
          <div class="small dim">${n ? 'Tap a slot, then equip a command into it. Only equipped commands work.' : 'Conquer a land to open your first slot.'} Every land of the first Age opens a slot; after that, each Era Ruler (lands 5 and 10) opens one more.</div></div>
        <div class="card ctrain" id="cmd-train"></div>
        <div class="card"><div class="row-between"><b>Commands</b><span class="dim small">unlock once · yours forever</span></div><div class="clib">${lib}</div></div>`);
      $('cmd-root').querySelectorAll('[data-cslot]').forEach(b => b.addEventListener('click', () => { cmdSel = +b.dataset.cslot; cmdKey = ''; render(true); }));
      $('cmd-root').querySelectorAll('[data-ceq]').forEach(b => b.addEventListener('click', () => { if (Game.cmdEquip(b.dataset.ceq, cmdSel)) { cmdKey = ''; render(true); } }));
      $('cmd-root').querySelectorAll('[data-cun]').forEach(b => b.addEventListener('click', () => { if (Game.cmdUnlock(b.dataset.cun)) { cmdKey = ''; render(true); } }));
      $('cmd-root').querySelectorAll('[data-ctr]').forEach(b => b.addEventListener('click', () => { if (Game.cmdTrain(b.dataset.ctr)) { cmdKey = ''; render(true); } }));
    }
    { const box = $('cmd-train'); if (T) { const d = Game.cmdDef(T.id); setHtml(box, `<div class="row-between small"><span>📜 Training <b>${d.name}</b> Lv ${T.to - 1} → ${T.to}</span><span class="dim">${fmtDur(T.total - T.t)} left</span></div><div class="bar ctbar"><div style="width:${(100 * T.t / T.total).toFixed(1)}%"></div></div><div class="small dim">One command trains at a time, and training keeps going while you are away. Each level takes ×${CONFIG.war.cmdTimeGrow} longer.</div>`); }
      else setHtml(box, `<div class="small">📜 <b>Nothing in training.</b> <span class="dim">Pick a command below and train it — one at a time, and it keeps going while you are away.</span></div>`); }
    const can = !T && list.some(d => C.un[d.id] && Game.S.res.gold >= Game.cmdTrainCost(d.id).gold) || (n > 0 && C.eq.slice(0, n).some(x => !x) && list.some(d => C.un[d.id] && !Game.cmdEquipped(d.id)));
    $('badge-cmds').classList.toggle('hidden', !can); return can;
  }
  // ---- Beta 0.5.1: the battle at the Front, in dots (every dot is 1%) ----
  const FB = { raf: 0, last: 0, t: 0, g: null, stage: 0, ground: '', lastLeft: 100, armyStart: 0, lastBlue: 100, bursts: [], pops: [], shots: [], hitT: 0, goldT: 0, volT: 0 };
  const WALL_ORDER = (() => { const o = []; for (let c = 0; c < 10; c++) for (let r = 0; r < 10; r++) o.push({ c, r }); return o.sort((a, b) => a.c - b.c || ((a.r * 7) % 10) - ((b.r * 7) % 10)); })();
  function fbDot(c, x, y, col, r) { if (r <= .2) return; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  function fbSize() { const cv = $('fb-cv'), r = cv.getBoundingClientRect(), d = devicePixelRatio || 1; if (!r.width) return null; cv.width = r.width * d; cv.height = r.height * d; const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); return { c, w: r.width, h: r.height }; }
  function fbBanner(txt) { const b = $('fb-ban'); b.textContent = txt; b.classList.add('on'); clearTimeout(b.__t); b.__t = setTimeout(() => b.classList.remove('on'), 1500); }
  function fbState() { const h = Game.S.hero, LN = Game.landN(); if (!Game.armyMode() || !LN || Game.isEndless()) return null; const G = Game.ground();
    return { s: h.stage, prog: h.stage < (h.bestStage || 1) ? 1 : Math.min(1, h.siege || 0), fort: Game.isBoss(h.stage), mar: Game.marching(), worth: Game.soldierWorth(), active: Game.siegeActive(), G, LN }; }
  function fbTick(now) {
    const box = $('front-battle'); if (!box || box.offsetParent === null) { FB.raf = 0; return; }
    const dt = Math.min(0.05, (now - (FB.last || now)) / 1000); FB.last = now; FB.t += dt;
    const st = fbState(); if (!st) { FB.raf = 0; return; }
    if (!FB.g || Math.abs(FB.g.w - $('fb-cv').getBoundingClientRect().width) > 2) FB.g = fbSize(); if (!FB.g) { FB.raf = requestAnimationFrame(fbTick); return; }
    const { c, w, h } = FB.g, f = Game.fmt, key = Game.S.hero.ground;
    if (FB.ground !== key || FB.stage !== st.s) { if (FB.stage && FB.ground === key && st.s > FB.stage) fbBanner(Game.isBoss(FB.stage) ? `🏰 Fort ${FB.stage} stormed!` : `Stage ${FB.stage} taken`); FB.ground = key; FB.stage = st.s; FB.lastLeft = Math.ceil(100 * (1 - st.prog)); FB.armyStart = Math.max(1, st.mar); FB.lastBlue = 100; }
    const left = Math.max(0, Math.ceil(100 * (1 - st.prog))), blue = Math.max(st.mar > 0 ? 1 : 0, Math.min(100, Math.round(100 * st.mar / Math.max(1, FB.armyStart))));
    c.clearRect(0, 0, w, h);
    const gap = Math.min(11.5, (h - 22) / 10), y0 = (h - gap * 9) / 2;
    if (st.fort) { // the fort: a wall of 100 yellow dots under volleys
      const wx = w - gap * 10 - 14; c.strokeStyle = 'rgba(217,96,76,.75)'; c.lineWidth = 1.5; c.strokeRect(wx - gap / 2 - 3, y0 - gap / 2 - 3, gap * 10 + 6, gap * 10 + 6);
      const gone = new Set(WALL_ORDER.slice(0, 100 - left).map(p => p.c * 10 + p.r));
      for (let cc = 0; cc < 10; cc++) for (let r = 0; r < 10; r++) { const x = wx + cc * gap, y = y0 + r * gap; if (gone.has(cc * 10 + r)) fbDot(c, x, y, '#2a2217', 1.5); else fbDot(c, x, y, '#f0c24c', 3.8); }
      if (left < FB.lastLeft) for (let k = 100 - FB.lastLeft; k < 100 - left; k++) { const p = WALL_ORDER[k]; if (p) FB.bursts.push({ x: wx + p.c * gap, y: y0 + p.r * gap, vx: 20 + Math.random() * 20, vy: -10, col: '#e8c06a', t: 0 }); }
      const bc = Math.ceil(blue / 10); for (let k = 0; k < blue; k++) fbDot(c, 16 + Math.floor(k / 10) * (gap - 1), y0 + (k % 10) * gap, '#6fa3d9', 3.1);
      if (st.active && (FB.volT += dt) >= 1.5) { FB.volT = 0; const face = WALL_ORDER[Math.min(99, 100 - left)] || { c: 0 }; for (let i = 0; i < 6; i++) FB.shots.push({ x0: 16 + bc * (gap - 1), y0: y0 + Math.random() * 9 * gap, x1: wx + face.c * gap, y1: y0 + Math.random() * 9 * gap, t: -i * .05, T: .6 });
        const dmg = st.mar * st.worth * 1.5 / 60; setTimeout(() => FB.pops.push({ x: wx + 4.5 * gap, y: y0 - 2, txt: '−' + f(dmg), c: '#e8c06a', t: 0 }), 600); }
    } else { // a stage: blue army against 100 red defenders
      const redCols = Math.ceil(left / 10), clash = w / 2 + (10 - redCols) * gap * .5 - 6;
      for (let k = 0; k < left; k++) { const col = redCols - 1 - Math.floor(k / 10); fbDot(c, clash + 12 + col * gap + Math.sin(FB.t * 3 + k) * .4, y0 + (k % 10) * gap, '#d9604c', 3.3); }
      for (let k = 0; k < blue; k++) fbDot(c, clash - 12 - Math.floor(k / 10) * gap + Math.sin(FB.t * 3 + k * 1.3) * .4, y0 + (k % 10) * gap, '#6fa3d9', 3.3);
      if (st.active) { const gr = c.createLinearGradient(clash - 10, 0, clash + 10, 0); gr.addColorStop(0, 'rgba(232,192,106,0)'); gr.addColorStop(.5, 'rgba(232,192,106,.22)'); gr.addColorStop(1, 'rgba(232,192,106,0)'); c.fillStyle = gr; c.fillRect(clash - 10, y0 - 8, 20, gap * 9 + 16); }
      if (left < FB.lastLeft) for (let k = left; k < FB.lastLeft; k++) FB.bursts.push({ x: clash + 12, y: y0 + (k % 10) * gap, vx: 14 + Math.random() * 10, vy: -16, col: '#d9604c', t: 0 });
      if (blue < FB.lastBlue) for (let k = blue; k < FB.lastBlue; k++) FB.bursts.push({ x: clash - 12, y: y0 + (k % 10) * gap, vx: -10, vy: -12, col: '#6fa3d9', t: 0 });
      if (st.active && (FB.hitT += dt) >= 2.5) { FB.hitT = 0; FB.pops.push({ x: clash + 34, y: y0 + 12 + Math.random() * 60, txt: '−' + f(st.mar * st.worth * 2.5 / 60), c: '#e8c06a', t: 0 }); }
      if (st.active && (FB.goldT += dt) >= 9) { FB.goldT = 0; const g = Game.attritionPerMin() * Game.goldPerFallen() * 9 / 60; if (g > 0) FB.pops.push({ x: clash + 64, y: y0 + gap * 8, txt: '+' + f(g) + ' gold', c: '#f3cf6b', t: 0 }); }
    }
    FB.lastLeft = left; FB.lastBlue = blue;
    FB.shots = FB.shots.filter(o => (o.t += dt) < o.T); for (const o of FB.shots) { if (o.t < 0) continue; const u = o.t / o.T; fbDot(c, o.x0 + (o.x1 - o.x0) * u, o.y0 + (o.y1 - o.y0) * u - Math.sin(u * Math.PI) * 36, '#9cc4ee', 2); }
    FB.bursts = FB.bursts.filter(b => (b.t += dt) < .6); for (const b of FB.bursts) { const u = b.t / .6; fbDot(c, b.x + b.vx * u, b.y + b.vy * u + 30 * u * u, b.col, 3.3 * (1 - u)); }
    FB.pops = FB.pops.filter(p => (p.t += dt) < 1.1); c.textAlign = 'center'; for (const p of FB.pops) { c.globalAlpha = 1 - (p.t / 1.1) ** 2; c.font = '800 12px Inter, system-ui, sans-serif'; c.lineWidth = 3; c.strokeStyle = '#0d0a08'; c.strokeText(p.txt, p.x, p.y - 22 * p.t); c.fillStyle = p.c; c.fillText(p.txt, p.x, p.y - 22 * p.t); c.globalAlpha = 1; }
    if (!st.active && st.mar <= 0) { c.textAlign = 'center'; c.font = '600 12px Inter, system-ui, sans-serif'; c.fillStyle = '#9c8f7c'; c.fillText('No soldiers at the front — the siege waits', w / 2, h - 8); }
    FB.raf = requestAnimationFrame(fbTick);
  }
  function renderBattle() {
    const st = fbState(), box = $('front-battle'); box.classList.toggle('hidden', !st); if (!st) return;
    setText($('fb-title'), st.fort ? `🏰 Storming the fort · stage ${st.s}` : `⚔ Siege of stage ${st.s} → ${st.s + 1}${Game.isBoss(st.s + 1) ? ' · 🏰' : ''}`); setText($('fb-pct'), Math.floor(st.prog * 100) + '%');
    const from = Math.floor((st.s - 1) / 10) * 10 + 1;
    setHtml($('fb-segs'), Array.from({ length: 10 }, (_, i) => { const s2 = from + i; return `<i class="${s2 < st.s ? 'done' : s2 === st.s ? 'now' : ''}${Game.isBoss(s2) ? ' fort' : ''}"${s2 === st.s ? ` style="--w:${Math.floor(st.prog * 100)}%"` : ''}></i>`; }).join(''));
    setText($('fb-from'), `stage ${from}`); setText($('fb-fort'), from + 9 >= st.G.stages ? `👑 ${st.G.ruler} · stage ${st.G.stages}` : `🏰 fort at stage ${from + 9}`);
    if (!FB.raf && box.offsetParent !== null) { FB.last = 0; FB.raf = requestAnimationFrame(fbTick); }
  }
  function renderWar() {
    const on = Game.armyMode(); setArmyMode(on); if (!on) return false;
    renderBattle(); renderCommander(); const a = renderSupply(), c = renderCmds(); $('badge-hero').classList.toggle('hidden', !(a || c)); return a || c;
  }
  function goToBld(id) { const t = document.querySelector('[data-tab=kingdom]'); if (t && !t.disabled) t.click(); const k = document.querySelector('[data-ksub=prod]'); if (k && !k.disabled) k.click(); const r = document.querySelector('[data-rtab=kingdom]'); if (r && desktop) r.click(); openBld(id); }
  function fmtEta(sec) { const m = Math.max(1, Math.round(sec / 60)); return m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${Math.round(m / 60)} h`; }
  // Beta 0.4.4: the invasion forecast — how long this land takes at today's pace, and what one change would make it faster
  function forecastHtml(LN, G) {
    const fc = Game.invasionForecast(LN), f = Game.fmt; if (!Game.barracksBuilt()) return '';
    if (!(fc.rate > 0)) return `<div class="fr-fc"><div>⏱ <b>No soldiers are training</b>, so ${G.name} can't be taken yet. The Barracks needs lumber, arms and bread coming in.</div></div>`;
    const faster = fc.room >= 1.15 ? ` — up to <b>×${fc.room.toFixed(1)}</b> faster before ${fc.nextBy === 'barracks' ? 'the Barracks' : R[fc.nextBy].name.toLowerCase()} becomes the limit` : ` — ${fc.nextBy === 'barracks' ? 'the Barracks' : R[fc.nextBy].name.toLowerCase()} is right behind it, so raise both`;
    const lname = { forest: 'Wood', mine: 'Arms', farm: 'Food' }[fc.line] || '';
    const tip = fc.by === 'barracks' ? `<b>Faster:</b> upgrade the <b>Barracks</b> — your goods arrive faster than it trains${faster}.`
      : `<b>Faster:</b> the army waits on <b>${R[fc.by].name.toLowerCase()}</b>. Upgrade the ${lname} chain's slowest building, the <b>${Game.stepDef(fc.slow).name}</b>${faster}. <button class="belt-go" data-go-bld="${fc.slow}">Go to the ${Game.stepDef(fc.slow).name} ›</button>`;
    return `<div class="fr-fc"><div>⏱ <b>${G.name}</b> falls in about <b>${fmtEta(fc.eta)}</b> at this pace <span class="dim">(plus the forts)</span>. Your army settles near <b>${f(fc.army)}</b>: +${fc.rate.toFixed(1)} trained / min, ${(100 * Game.siegeAttrition()).toFixed(1).replace(/\.0$/, "")}% fall each minute.</div>
      <div class="fr-tip">${tip} ${Game.armyMode() ? '<span class="dim">Better Supply (Blades) also makes every soldier count for more.</span>' : '<span class="dim">A stronger hero also makes every soldier count for more.</span>'}</div></div>`;
  }
  function renderFront(LN) {
    const box = $('front-box'), S = Game.S, h = S.hero, f = Game.fmt, G = Game.ground(), won = !!LN && Game.isEndless() && Game.landDone(LN), show = !!LN && (Game.armyMode() || Game.heroFighting()) && (!Game.isEndless() || won);
    box.classList.toggle('hidden', !show); if (!show) return;
    if (won) { const nx = Game.landDef(LN + 1), qid = nx ? Game.landQuestId(LN + 1) : null, q = qid && CONFIG.quests.find(x => x.id === qid), m = Game.marchReady();
      setHtml(box, `<div class="row-between small"><span>🏰 ${G.name} is yours — the Front rests here</span><b>100%</b></div><div class="fr-bar"><i style="width:100%"></i></div>
        <div class="fr-note">${!nx ? 'This was the last land of the Age.' : m ? (S.settings.autoMarch !== false ? `The army marches on to <b>${nx.name}</b> — the siege begins there.` : `<b>${nx.name}</b> is open. Choose it under Where to fight to start its siege (auto-march is off).`) : q ? `The Front moves on to <b>${nx.name}</b> once you reach the quest <b>${q.name}</b>. Until then your army rests (no one falls) and the hero farms the Endless Battle here.` : `${nx.name}: ${Game.landReqText(LN + 1)}.`}</div>
        <div class="fr-help dim">In an unconquered land, soldiers besiege each stage: the bar fills from soldiers × their worth${Game.armyMode() ? ', and every 10th stage is a fort the army storms' : ', and your hero duels the captain at every fort'}.</div>`); return; }
    const s = h.stage, boss = Game.isBoss(s), held = s < (h.bestStage || 1), mar = Game.marching(), w = Game.soldierWorth(LN, boss ? s - 1 : s), hold = Game.frontHold(), F = Game.frontState(), nx = s + 1;
    const army = Game.armyMode(), pct = boss && !army ? 1 : Math.min(1, h.siege || 0), fall = Game.attritionPerMin(), gp = Game.goldPerFallen(s), eta = Game.siegeEta();
    let head, note = '';
    if (boss && army) { head = `🏰 Storming the fort of <b>${Game.enemyName()}</b>`; note = s >= G.stages ? `Take this fort and ${G.name} is yours.` : `A fort is ${CONFIG.war.fortMult}× a normal stage, divided by your fort power (<b>×${Game.fortPower().toFixed(2)}</b> — Helmets and Crowns).`; }
    else if (boss) { head = `🏰 Fort — your hero duels <b>${Game.enemyName()}</b>`; note = s >= G.stages ? `Beat the ruler and ${G.name} is yours.` : `The army waits at the walls; when he falls, the siege moves on.`; }
    else if (hold === 'weak') { head = `🏰 The walls of stage ${nx} are breached`; note = `<b class="bad">${Game.enemyName(nx)}</b> is too strong for your hero, so the army holds the walls (no one falls). Strengthen the hero — gear, levels, Crowns — or tap <b>Advance</b> to attack anyway.`; }
    else if (hold === 'rest') { head = `🏰 The walls of stage ${nx} are breached`; note = `Your hero rests before facing ${Game.enemyName(nx)} again (${Math.ceil(h.bossWait - h.time)} s).`; }
    else if (held) { head = `Marching back to the front — stage ${h.bestStage}`; }
    else if (mar <= 0) { head = `⚔ Siege of stage ${s}`; note = `<b class="bad">No soldiers at the front.</b> The Barracks needs lumber, arms and bread — the siege waits, nothing is lost.`; }
    else head = `⚔ Siege of stage ${s} → ${nx}${Game.isBoss(nx) ? ' · 🏰 fort' : ''}`;
    const chips = (boss && !army) || held || hold ? '' : `<div class="fr-chips"><span><b>${f(mar)}</b> at the front</span><span>worth <b>×${w.toFixed(w < 10 ? 2 : 1)}</b> each</span><span class="bad">−${fall.toFixed(1)}/min</span>${gp > 0 ? `<span class="gold">+${f(fall * gp)}/min gold</span>` : ''}${eta < 1e6 ? `<span>next stage ${Game.fmtTime(eta)}</span>` : ''}</div>`;
    const last = F.last && h.time - F.last.t < 120 ? `<div class="fr-last">Last sortie: ${f(F.last.fell)} fell${F.last.gold > 0 ? `, +${f(F.last.gold)} gold` : ''} · siege ${Math.floor(100 * F.last.pct)}%</div>` : '';
    const fcH = held ? '' : forecastHtml(LN, G);
    setHtml(box, `<div class="row-between small"><span>${head}</span><b>${Math.floor(100 * pct)}%</b></div><div class="fr-bar"><i style="width:${(100 * pct).toFixed(1)}%"></i></div>${chips}${note ? `<div class="fr-note">${note}</div>` : ''}${fcH}${last}
      ${Game.armyMode() ? `<div class="fr-help dim">Each soldier is worth ×${w.toFixed(w < 10 ? 2 : 1)} — Supply (Blades), the Commander's rank and the Crown Tree raise it.</div>` : `<div class="fr-help dim">Your hero leads: each soldier is worth ×${w.toFixed(w < 10 ? 2 : 1)} here — a stronger hero makes every soldier count for more${w > (Game.LC_siege().worthKnee || 1e9) ? ' (past ×' + Game.LC_siege().worthKnee + ' it grows more slowly, but it never stops)' : ''}.</div>`}`);
  }
  function heroScreenVisible() {
    const c = $('fight-card').offsetParent ? $('fight-card') : (!Game.heroFighting() && $('harvest-card').offsetParent) ? $('harvest-card') : null; if (!c) return false; // 0.10.12: on a gathering screen the fight shows in the dock
    const r = c.getBoundingClientRect(), top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--headh')) || 0;
    return r.bottom - 40 > top && r.top + 120 < window.innerHeight;
  }
  // Beta 0.1.16: the fight preview on other screens — on while the hero is alone, off by default from the city phase on (Settings turns it back on)
  function previewOn() { const s = Game.S.settings; return s.fightPreview !== undefined ? s.fightPreview : (Game.S.legacy.foundings || 0) === 0; }
  function previewTip() { const S = Game.S, s = S.settings; if (s.previewTip || s.fightPreview !== undefined || (S.legacy.foundings || 0) === 0) return;
    if ([...document.querySelectorAll('.modal')].some(m => !m.classList.contains('hidden'))) return; // wait for the story pop-up to close
    s.previewTip = true; showInfo('Tip', 'Fight preview hidden', '<p class="small">Your town needs the screen now, so the little fight window at the bottom is hidden while you are away from the Hero screen. Your hero keeps fighting.</p><p class="small">Want it back? <b>Settings → Show fight preview on other screens</b>.</p>', null, 'Got it'); }
  function renderMini(fighting, idle, act, st, eMax) {
    const S = Game.S, h = S.hero, f = Game.fmt, show = !idle && !heroScreenVisible() && previewOn();
    { const cb = $('set-preview'); if (cb && cb.checked !== previewOn()) cb.checked = previewOn(); } previewTip();
    $('mini-hero').classList.toggle('hidden', !show); document.body.classList.toggle('has-dock', show); if (!show) return;
    const m = $('mini-hero');
    if (desktop) { const cr = document.querySelector('.panel-center').getBoundingClientRect(); m.style.left = cr.left + 'px'; m.style.right = (window.innerWidth - cr.right) + 'px'; }
    else { m.style.left = ''; m.style.right = ''; }
    $('mini-advance').classList.toggle('hidden', !(fighting && Game.canAdvance()));
    if (fighting && Game.canAdvance()) setText($('mini-advance'), Game.isBoss() ? `Hunt ${Game.nextTypeName()} ▶` : 'Advance ▶');
    $('mini-hero-hp').style.width = (100 * h.hp / st.maxHp) + '%'; setText($('mini-hero-hptext'), `${f(h.hp)} / ${f(st.maxHp)}`);
    if (fighting) {
      setText($('mini-title'), `${h.resting ? 'Resting' : 'Fighting'} · ${Game.stageLabel()}`); setText($('mini-sub'), `${Game.enemyName()} · ${Game.ground().name}`);
      const eHp = h.enemyHp > 0 ? h.enemyHp : eMax; $('mini-target').classList.add('enemy');
      $('mini-target-bar').style.width = (100 * eHp / eMax) + '%'; setText($('mini-target-text'), `${f(eHp)} / ${f(eMax)}`);
      const kt = killsLine(), at = autoLine(), ready = Game.canAdvance(); $('mini-action-bar').style.width = (ready ? at.pct : kt.pct) + '%'; setText($('mini-action-text'), ready ? at.text : kt.text);
    } else {
      const a = CONFIG.activities[act], t = Game.harvestTime(act), rates = Game.harvestRates(act);
      setText($('mini-title'), a.name); setText($('mini-sub'), Object.entries(rates).map(([k, v]) => `${f(v)} ${R[k].name}/s`).join(', '));
      $('mini-target').classList.remove('enemy'); const p = Math.min(1, h.harvestTimer / t);
      $('mini-target-bar').style.width = (100 * (1 - p)) + '%'; setText($('mini-target-text'), `${a.name} · ${Math.max(0, t - h.harvestTimer).toFixed(1)}s`);
      $('mini-action-bar').style.width = (100 * p) + '%'; setText($('mini-action-text'), `Mastery ${Game.masteryLevel(act)}`);
    }
    const keys = Object.keys(lootTally).filter(k => lootTally[k] > 0);
    setHtml($('mini-loot'), '<span class="dim small mini-loot-label">Gained</span>' + (keys.length ? keys.map(k => `<span class="costitem${lootFresh[k] ? ' fresh' : ''}" title="${R[k].name} gained since you opened the game">${ico(R[k].icon, 14)} ${f(lootTally[k])} ${R[k].name}</span>`).join('') : '<span class="dim small">nothing yet</span>'));
    lootFresh = {};
  }
  function tallyLoot(obj) { for (const k in obj) if (obj[k] > 0) { lootTally[k] = (lootTally[k] || 0) + obj[k]; lootFresh[k] = true; } }
  // 0.10.5: the big moments get a banner (tap to dismiss); small ones a short one
  const CBQ = []; let cbBusy = false, cbTimer = null;
  function celebrate(evs) {
    const lv = evs.filter(e => e.who === 'levelup').pop();
    if (lv) { const a = $('mini-hero') && $('mini-hero').offsetParent ? $('mini-hero') : document.querySelector('.top'); if (a) { const r = a.getBoundingClientRect(); const p = el('div', 'pop lvl', `▲ Level ${lv.lv}`); p.style.left = (r.left + r.width / 2) + 'px'; p.style.top = (r.top + 10) + 'px'; document.body.appendChild(p); setTimeout(() => p.remove(), 900); } }
    const ms = evs.filter(e => e.who === 'milestone');
    if (ms.length === 1) CBQ.push({ small: 1, ico: '⚒', kicker: 'All three parts at Lv 10', title: ms[0].name, sub: 'It can now open its next depth — see the gold button inside.' });
    else if (ms.length > 1) CBQ.push({ small: 1, ico: '⚒', kicker: 'Ready to go deeper', title: `${ms.length} buildings`, sub: ms.map(m => m.name).slice(0, 3).join(' · ') });
    for (const e of evs) {
      if (e.who === 'crown') { const G = Game.landDef(e.n); CBQ.push({ ico: '👑', kicker: 'Land conquered', title: G ? G.name : 'Conquered', sub: `You take ${G ? G.crown : 'a crown'} · +${e.v} Crown${e.v === 1 ? '' : 's'} when the crown passes${e.first ? ' · new in the Vault' : ''}` }); }
      else if (e.who === 'refund050') CBQ.push({ ico: '👑', kicker: 'The Crown Tree is rescaled', title: `+${e.crowns} Crowns refunded`, sub: 'Its effects are smaller now and its ranks deeper — built for a war of months. Spend them in Army → Crowns.' });
      else if (e.who === 'refund046') CBQ.push({ ico: '👑', kicker: 'The Crown Tree is rebuilt', title: `+${e.crowns} Crowns refunded`, sub: `${e.gold ? '+' + Game.fmt(e.gold) + ' gold from the Halls · ' : ''}Spend them in Skills → Crown Tree: Hero, Army and Realm` });
      else if (e.who === 'crownpass') CBQ.push({ ico: '👑', kicker: 'Long live the heir', title: `Dynasty ${Game.S.legacy.dynasty}`, sub: `+${e.gain} Crowns to spend in the Crown Tree · lands you know fall ${3 + Game.perkRank('lap')}× faster` });
      else if (e.who === 'dig') CBQ.push({ small: 1, ico: '⛏', kicker: 'Your town grows', title: `${e.name} · ${e.unit} ${e.d}`, sub: 'It starts small but can grow far bigger than the last — upgrade its three steps inside.' });
      else if (e.who === 'depth' && e.first && e.depth % 5 === 0) { const G = Game.landDef(e.n); CBQ.push({ small: 1, ico: '∞', kicker: 'Deeper than ever', title: `${G ? G.name : ''} · depth ${e.depth}`, sub: `Tougher foes, +10% ${G && R[G.spoil] ? R[G.spoil].name.toLowerCase() : 'spoils'}` }); }
      else if (e.who === 'pathrow') CBQ.push({ small: 1, ico: '✦', kicker: 'Paths', title: `Row ${e.t + 1} opens`, sub: 'Deeper ranks: stronger, and costlier.' });
      else if (e.who === 'emperor') CBQ.push({ ico: '👑', kicker: `The ${Game.ageName(e.a)} is won`, title: 'The Emperor has fallen', sub: 'Crown your heir in the Keep to begin the next Age.' });
      else if (e.who === 'newage') CBQ.push({ ico: '🏰', kicker: 'A new Age', title: Game.ageName(e.a), sub: `+${e.gain} Crowns · the ten lands, far richer and far tougher` });
      else if (e.who === 'era') { const W = Game.wonderFor(e.e); CBQ.push({ ico: '🏛', kicker: 'Era Ruler defeated', title: `Era ${e.e} complete`, sub: `The ${W.name} can now be built — Kingdom → Keep → Wonders` }); }
      else if (e.who === 'wonder') { const W = Game.wonderFor(e.e); CBQ.push({ ico: W.def.icon, kicker: 'Wonder complete', title: W.name, sub: W.def.desc }); }
      else if (e.who === 'proclaim') CBQ.push({ ico: '🏰', kicker: 'A kingdom is born', title: 'The Kingdom is proclaimed', sub: 'Build the Barracks and march on your first land.' });
      else if (e.who === 'tier') CBQ.push({ ico: '🏘', kicker: 'Your settlement grows', title: `A ${e.name}!`, sub: 'New buildings and a bigger Storehouse.' });
      else if (e.who === 'trophy') { const T = CONFIG.trophies.tiers[e.tier]; CBQ.push({ small: 1, ico: '🏆', kicker: 'Trophy', title: `${T ? T.name : ''} ${e.name || ''} head`, sub: `+${Math.round(CONFIG.trophies.lootPerTrophy * 100)}% loot and XP, for good` }); }
    }
    while (CBQ.length > 6) CBQ.splice(CBQ.findIndex(c => c.small) >= 0 ? CBQ.findIndex(c => c.small) : 0, 1);
    cbNext();
  }
  function cbNext() {
    if (cbBusy || !CBQ.length) return; cbBusy = true;
    const c = CBQ.shift(), b = $('celebrate');
    setText($('cb-ico'), c.ico); setText($('cb-kicker'), c.kicker); setText($('cb-title'), c.title); setText($('cb-sub'), c.sub || '');
    b.className = 'celebrate show' + (c.small ? ' small' : '');
    cbTimer = setTimeout(cbDone, c.small ? 2200 : 3800);
  }
  function cbDone() { clearTimeout(cbTimer); const b = $('celebrate'); if (!cbBusy) return; b.classList.add('out'); setTimeout(() => { b.className = 'celebrate hidden'; cbBusy = false; cbNext(); }, 330); }
  function showStarInfo() { // 0.11.1: where Crowns come from
    const C = CONFIG.ages.crowns, A = Game.ageNo();
    showInfo('Crowns', `You have ${Game.fmt(Game.crowns())} 👑`, `<p class="small">Crowns are forever: spend them in the Crown Tree (and on Gathering capstones, 1 each). You earn them by:</p>
      <div class="star-row"><b>Every boss in the Wild, the Roads and the Crypts</b><div class="small dim">+${C.boss} the first time</div></div>
      <div class="star-row"><b>Every land Captain</b><div class="small dim">+${C.captain * A} the first time each Age (× the Age number)</div></div>
      <div class="star-row"><b>Every land Ruler</b><div class="small dim">paid when the crown passes — more for later lands, × the Age</div></div>
      <div class="star-row"><b>Era Rulers (land 5) and the Emperor (land ${CONFIG.ages.lands})</b><div class="small dim">+${C.eraRuler * A} and +${C.emperor * A} more, when the crown passes</div></div>
      <p class="small dim" style="margin-top:8px">You are in the ${Game.ageName()}. Beat the Emperor, then crown your heir in the Keep to begin the next Age.</p>`);
  }
  function hitPop(ev) {
    if (ev.who === 'rest') { const a = $('hero-hpbar') && $('hero-hpbar').offsetParent ? $('hero-hpbar').parentElement : document.querySelector('.top'); const r = a.getBoundingClientRect(); const p = el('div', 'pop heal', '☾ Resting'); p.style.left = (r.left + r.width * 0.5) + 'px'; p.style.top = (r.top + 4) + 'px'; document.body.appendChild(p); setTimeout(() => p.remove(), 1600); return; }
    if (ev.who === 'retreat') { const a = $('hero-hpbar') && $('hero-hpbar').offsetParent ? $('hero-hpbar').parentElement : document.querySelector('.top'); const r = a.getBoundingClientRect(); const p = el('div', 'pop taken', `◀ Retreat to stage ${ev.to}`); p.style.left = (r.left + r.width * 0.5) + 'px'; p.style.top = (r.top + 4) + 'px'; document.body.appendChild(p); setTimeout(() => p.remove(), 1800); return; }
    if (ev.who === 'technique') { const a = document.querySelector('.top') || document.body; const r = a.getBoundingClientRect(); const p = el('div', 'pop craft', `⚔ ${ev.name}`); p.style.left = (r.left + r.width * 0.5) + 'px'; p.style.top = (Math.max(r.top, 80) + 20) + 'px'; document.body.appendChild(p); setTimeout(() => p.remove(), 1800); return; }
    if (ev.who === 'research') { const a = $('tech-tree').offsetParent ? $('tech-tree') : document.querySelector('.top'); const r = a.getBoundingClientRect(); const p = el('div', 'pop craft', `✦ ${ev.name} researched!`); p.style.left = (r.left + r.width * 0.5) + 'px'; p.style.top = (Math.max(r.top, 80) + 20) + 'px'; document.body.appendChild(p); setTimeout(() => p.remove(), 1400); return; }
    if (ev.who === 'craft') { const a = $('doll').offsetParent ? $('doll') : $('mini-hero').offsetParent ? $('mini-hero') : document.querySelector('.top'); const r = a.getBoundingClientRect(); const p = el('div', 'pop craft', `⚒ ${ev.name} forged!`); p.style.left = (r.left + r.width * 0.5) + 'px'; p.style.top = (r.top + Math.min(40, r.height * 0.3)) + 'px'; document.body.appendChild(p); setTimeout(() => p.remove(), 1400); return; }
    if (ev.who === 'loot') { tallyLoot(ev.loot); for (const b of [$('enemy-hpbar').parentElement, $('mini-target')]) { b.classList.remove('killed'); void b.offsetWidth; b.classList.add('killed'); setTimeout(() => b.classList.remove('killed'), 450); } }
    else if (ev.who === 'harvest') tallyLoot(ev.yield);
    if (!heroScreenVisible() && !$('mini-hero').classList.contains('hidden')) {
      // mini strip is what's on screen: float pops over it
      const a = ev.who === 'enemy' || ev.who === 'heal' ? $('mini-hero-hp').parentElement : $('mini-target'); const r = a.getBoundingClientRect(); if (!r.width) return;
      const txt = ev.who === 'loot' ? Object.entries(ev.loot).filter(([, v]) => v > 0).map(([k, v]) => `${ico(R[k].icon, 14)}+${Game.fmt(v)}`).join(' ')
        : ev.who === 'harvest' ? Object.entries(ev.yield).map(([k, v]) => `${ico(R[k].icon, 14)}+${Game.fmt(v)}`).join(' ')
        : (ev.who === 'heal' ? '+' : ev.who === 'enemy' ? '−' : '') + Game.fmt(ev.dmg) + (ev.crit ? '!' : '');
      if (!txt) return;
      const p = el('div', 'pop ' + (ev.who === 'loot' ? 'loot' : ev.who === 'hero' ? (ev.crit ? 'crit' : '') : ev.who === 'enemy' ? 'taken' : 'heal'), txt);
      p.style.left = (r.left + r.width * (0.3 + Math.random() * 0.4)) + 'px'; p.style.top = (r.top - 16) + 'px';
      document.body.appendChild(p); setTimeout(() => p.remove(), ev.who === 'loot' ? 1100 : 700); return;
    }
    if (ev.who === 'loot') {
      const a = $('enemy-hpbar').parentElement; if (!a.offsetParent) return; const r = a.getBoundingClientRect();
      let i = 0;
      for (const k in ev.loot) { const v = ev.loot[k]; if (!(v > 0)) continue;
        const p = el('div', 'pop loot loot-' + Game.lootRarity(k) + (ev.unique ? ' unique' : ''), `${ico(R[k].icon, 18)} +${Game.fmt(v)}${ev.unique ? ' ' + R[k].name : ''}`);
        p.style.left = (r.left + r.width * (0.35 + Math.random() * 0.3)) + 'px'; p.style.top = (r.top + 14 + i * 18) + 'px';
        document.body.appendChild(p); setTimeout(() => p.remove(), 1100); i++; }
      return;
    }
    if (ev.who === 'harvest') { const a = $('harvest-bar').parentElement; if (!a.offsetParent) return; const r = a.getBoundingClientRect(); const p = el('div', 'pop heal', Object.entries(ev.yield).map(([k, v]) => '+' + Game.fmt(v) + ' ' + R[k].name).join(' ')); p.style.left = (r.left + r.width * 0.5) + 'px'; p.style.top = (r.top - 4) + 'px'; document.body.appendChild(p); setTimeout(() => p.remove(), 700); return; }
    const anchor = ev.who === 'hero' ? $('enemy-hpbar').parentElement : $('hero-hpbar').parentElement;
    if (!anchor.offsetParent) return; const r = anchor.getBoundingClientRect(); if (!r.width) return;
    const p = el('div', 'pop ' + (ev.who === 'hero' ? (ev.crit ? 'crit' : ev.skill ? 'skill' : '') : ev.who === 'heal' ? 'heal' : 'taken'),
      (ev.who === 'heal' ? '+' : ev.who === 'enemy' ? '−' : '') + Game.fmt(ev.dmg) + (ev.crit ? '!' : '') + (ev.skill ? ' ' + ev.skill : ''));
    p.style.left = (r.left + r.width * (0.3 + Math.random() * 0.4)) + 'px'; p.style.top = (r.top - 4) + 'px';
    document.body.appendChild(p); setTimeout(() => p.remove(), 700);
  }
  function showWelcomeBack(data) {
    welcomeData = data;
    $('wb-time').textContent = Game.fmtTime(data.awaySeconds) + (data.counted < data.awaySeconds ? ` (capped ${Game.fmtTime(data.counted)})` : '');
    { const fr = data.people && data.people.front, f = Game.fmt, base = data.kills > 0 ? `Hero slew ${f(data.kills)} enemies.` : 'Your hero kept working.';
      if (!fr) $('wb-kills').textContent = base;
      else { const G = Game.landDef(fr.n), forts = fr.bosses.length, why = fr.done ? `<b class="good">${G.name} is yours!</b>` : fr.held ? `It holds at the walls of stage ${fr.held}: <b>${Game.enemyName(fr.held)}</b> is too strong for your hero — strengthen him to break through.` : 'It kept pushing the whole time.';
        $('wb-kills').innerHTML = `${base}<br><b>The Front:</b> the army pushed ${G.name} from stage ${fr.from} to ${fr.done ? 'its end' : fr.stage}${forts ? ` and took ${forts} fort${forts === 1 ? '' : 's'}` : ''} · ${f(fr.fell)} soldiers fell · +${f(fr.gold)} gold. ${why}`; } }
    $('wb-eff').textContent = Game.pct(Game.afkEfficiency()); $('wb-cap').textContent = Game.fmtTime(Game.afkCap());
    $('wb-gains').innerHTML = Object.entries(data.gains).filter(([, v]) => v > 0).map(([k, v]) => `<div class="costitem">${ico(R[k].icon, 24)} +${Game.fmt(v)}</div>`).join('');
    $('welcome').classList.remove('hidden');
  }
  function claimWelcome(mult) { welcomeData = null; /* Beta 0.1.15: already banked when you came back */ $('welcome').classList.add('hidden'); Game.save(); }

  // ---- Enemy art: place the image so the enemy's face sits just under its HP bar ----
  let artLast = 0;
  function enemyArtKey() { const S = Game.S; if (S.hero.activity !== 'fight') return null; const T = Game.enemyType ? Game.enemyType() : null; if (!T) return null; const k = Game.isBoss() ? T.id + '_boss' : T.id; return CONFIG.art.enemies[k] ? k : null; }
  function placeArt(card, wrap, img, bar, key, size, gap) {
    const g = card.querySelector('.ground-art'), gsrc = CONFIG.art.grounds[Game.S.hero.ground];
    if (g.__src !== gsrc) { g.__src = gsrc; g.style.backgroundImage = gsrc ? `url(${gsrc})` : 'none'; }
    g.classList.toggle('on', !!gsrc && Game.S.hero.activity === 'fight');
    if (!key) { img.classList.remove('on'); return; }
    const src = `assets/enemies/${key}.webp`; if (img.__src !== src) { img.__src = src; img.src = src; }
    const cr = card.getBoundingClientRect(), br = bar.getBoundingClientRect(); if (!cr.width || !br.width) return;
    const [fx, fy] = CONFIG.art.enemies[key];
    const tx = br.left + br.width / 2 - cr.left, ty = br.bottom + gap - cr.top;
    img.style.width = size + 'px'; img.style.height = size + 'px';
    img.style.left = Math.round(tx - fx * size) + 'px'; img.style.top = Math.round(ty - fy * size) + 'px';
    img.classList.add('on');
  }
  function renderArt(force) {
    const now = performance.now(); if (!force && now - artLast < 250) return; artLast = now;
    const key = enemyArtKey();
    placeArt($('fight-card'), $('enemy-art'), $('enemy-art-img'), $('enemy-hpbar').parentElement, key, 250, 26);
    const mh = $('mini-hero'); if (!mh.classList.contains('hidden')) placeArt(mh, $('mini-enemy-art'), $('mini-enemy-art-img'), $('mini-target'), key, 170, 22);
  }
  window.addEventListener('resize', () => renderArt(true));

  // ---- Cloud save UI ----
  function renderCloud() {
    const C = window.Cloud; if (!C) return;
    const u = C.user, pic = u && u.photoURL ? `<img src="${u.photoURL}" alt="" referrerpolicy="no-referrer">` : null;
    const sil = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="12" cy="8.5" r="4"/><path d="M4 20.5c.8-4 4.2-6 8-6s7.2 2 8 6z"/></svg>';
    const ai = $('avatar-img'); const want = pic || sil; if (ai.__h !== want) { ai.innerHTML = want; ai.__h = want; }
    const dot = $('avatar-dot'); dot.classList.toggle('hidden', !u); dot.className = 'avatar-dot ' + (u ? ({ ok: 'ok', syncing: 'busy', error: 'bad', offline: 'off', idle: 'off' }[C.status] || 'off') : 'hidden');
    $('cloud-out').classList.toggle('hidden', !!u); $('cloud-in').classList.toggle('hidden', !u);
    $('cloud-guest').classList.toggle('hidden', !!Game.S.settings.guest || !C.available);
    const sb = $('cloud-signin'); sb.disabled = !C.ready; sb.querySelector('span').textContent = !C.available ? 'Cloud saves — coming soon' : C.ready ? 'Sign in with Google' : C.status === 'error' ? 'Cloud unavailable right now' : 'Connecting…';
    if (u) { $('cloud-pic').innerHTML = pic || sil; setHtml($('cloud-name'), `<b>${(u.displayName || 'Signed in').replace(/</g, '&lt;')}</b>`);
      setText($('cloud-sync'), C.status === 'syncing' ? 'Syncing…' : C.status === 'offline' ? 'Offline — saved on this device' : C.lastSync ? `Synced ${C.ago(C.lastSync)}` : 'Signed in'); }
    const e = $('cloud-err'); e.classList.toggle('hidden', !C.error); setText(e, C.error || '');
    const b = C.backupInfo && C.backupInfo(), rb = $('cloud-restore'); rb.classList.toggle('hidden', !b);
    if (b && b.meta) setText(rb, `Restore previous save (${b.meta.place}, Hero Lv ${b.meta.heroLv}, set aside ${C.ago(b.at)})`);
  }
  // Kills bar = kills to unlock Advance. Auto bar = kills toward auto-advance, or why it is paused.
  function killsLine() {
    const h = Game.S.hero, need = Game.killsNeeded(), k = h.kills;
    if (Game.isEndless()) return { pct: 100, text: h.resting ? 'Resting — back at full health' : `∞ Endless Battle · ${Game.fmt(k)} kills` };
    return { pct: Math.min(100, 100 * k / need), text: `${Math.min(k, need)} / ${need} kills${Game.canAdvance() ? ' · Advance ready' : ''}` };
  }
  function autoLine() {
    const S = Game.S, h = S.hero, k = h.kills, an = Game.autoKillsNeeded(), block = Game.autoAdvanceBlock(), f = Game.fmt;
    const pct = Math.min(100, 100 * k / an), next = h.stage + 1;
    if (block === 'off') return { pct: 0, cls: 'off', text: 'Auto-advance is off', why: 'Tick “Auto-advance” below to let him push on by himself.' };
    if (block === 'endless') return { pct: 100, cls: 'endless', text: 'The land is yours · Endless Battle', why: `The richest fighting in ${Game.ground().name}. He fights here until you send him on — if he falls, he rests and returns. While he stays, this land pays only 50% taxes: choose the next land (Where to fight) to collect it all.` };
    if (block === 'end') return { pct: 100, cls: 'paused', text: 'Last stage of this ground', why: Game.isBoss() ? `Defeat the ${Game.enemyName()} to finish it.` : '' };
    if (Game.isBoss()) return { pct: 0, cls: '', text: 'Auto-advance: beat the boss', why: Game.ground().land && h.stage >= Game.ground().stages ? `Beat ${Game.enemyName()} to take the land — then the Endless Battle begins.` : `Once the ${Game.enemyName()} falls he moves on by himself.` };
    if (block === 'boss') return { pct, cls: 'paused', text: `Auto-advance paused · boss next`, why: `The ${Game.enemyName(next)} waits at stage ${next}. He won't face a boss on his own — tap Advance when you're ready.` };
    if (block === 'tough') { const d = Game.stageDanger(next);
      return { pct, cls: 'paused', text: 'Auto-advance paused · too tough ahead', why: d >= 1 ? `One fight at stage ${next} would beat him. Upgrade your armor or weapon (Gear) first.` : `At stage ${next} he would lose about ${Math.max(1, Math.round(d * 100))}% HP per fight after healing — he'd end up retreating. Upgrade your armor or weapon (Gear), or raise his healing.` }; }
    return { pct, cls: '', text: `Auto-advance · ${Math.min(k, an)} / ${an} kills`, why: '' };
  }
  function renderChangelog() { const el = $('whatsnew'); if (!el || el.__done) return; el.innerHTML = CONFIG.changelog.map(([v, t]) => `<div class="small"><b>${v}</b> <span class="dim">${t}</span></div>`).join(''); el.__done = true; }
  setTimeout(renderChangelog, 0);
  function rebuild() { buildLists(); for (const l in lineKey) lineKey[l] = ''; glowKey = ''; render(true); }
  setInterval(renderCloud, 15000);
  return { init, render, showWelcomeBack, renderCloud, rebuild };
})();

window.addEventListener('DOMContentLoaded', boot);
