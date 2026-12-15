// One row per theme: name, background, panel, primary, secondary, gradient end.
(() => {
  const themes = [
    ['Midnight Mint','#031523','#10283b','#69f5d5','#d69aff','#56dccf'],
    ['Electric Blue','#071831','#122f50','#5dbaff','#ff9985','#54d3ff'],
    ['Graphite Gold','#111110','#252421','#ffb951','#c3a0ff','#ffda83'],
    ['Mulberry Rose','#230f20','#3f1d34','#ff87ae','#d5f887','#ffacc7'],
    ['Alpine Pine','#041f19','#11382d','#80e89b','#ffaa78','#60e6bb'],
    ['Solar Flare','#0b0f17','#141b2b','#ffa232','#ffc24b','#ff704d'],
    ['Polar Fire','#101d30','#1c3049','#72e4ff','#ff964f','#64bcff'],
    ['Royal Citrus','#19132a','#2c2041','#bf9bff','#ffdb64','#dfaeff'],
    ['Arctic','#172b3c','#294257','#c1efff','#ffb9dc','#9fd6ff']
  ];
  const key = 'cb.portfolio.theme';
  const root = document.documentElement;
  let saved;
  try { saved = localStorage.getItem(key); } catch {}
  const defaultTheme = themes.find(t => t[0] === 'Solar Flare');
  let active = themes.find(t => t[0] === saved) || defaultTheme;
  function paint([name, bg, panel, primary, secondary, end]) {
    root.dataset.theme = name;
    const colors = {bg, card:panel, accent:primary, 'accent-2':secondary, 'accent-3':end};
    for (const [token,value] of Object.entries(colors)) root.style.setProperty('--'+token, value);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  }
  paint(active);
  document.addEventListener('DOMContentLoaded', () => {
    const picker = document.getElementById('palette');
    const trigger = document.getElementById('choose-theme');
    if (!picker.showPopover) picker.hidden = true;
    trigger.hidden = !picker.showPopover;
    function mark() {
      trigger.title = 'Change theme · ' + active[0];
      for (const b of picker.querySelectorAll('button'))
        b.setAttribute('aria-pressed', String(b.textContent === active[0]));
    }
    for (const theme of themes) {
      const [name,bg,panel,primary,secondary] = theme;
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = name;
      b.style.cssText = '--sample:'+bg+';--swatch:'+primary+';--detail:'+secondary+';--panel:'+panel;
      b.onpointerenter = e => { if (e.pointerType === 'mouse') paint(theme); };
      b.onpointerleave = () => paint(active);
      b.onclick = () => {
        active = theme;
        paint(active);
        try { localStorage.setItem(key, name); } catch {}
        mark();
        picker.hidePopover();
        trigger.focus({preventScroll:true});
      };
      picker.querySelector('.choices').append(b);
    }
    mark();
    picker.addEventListener('toggle', e => {
      if (e.newState === 'closed') paint(active);
      else picker.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    });
    const nav = document.querySelector('header.nav');
    const menu = nav.querySelector('#navToggle');
    function toggle(open) {
      nav.classList.toggle('open',open);
      menu.setAttribute('aria-expanded',String(open));
    }
    menu.onclick = () => toggle(!nav.classList.contains('open'));
    document.addEventListener('click', e => {
      if (!menu.contains(e.target)) toggle(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        toggle(false);
        menu.focus();
      }
    });
  });
})();
