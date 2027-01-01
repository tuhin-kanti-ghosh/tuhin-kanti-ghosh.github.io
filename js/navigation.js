// Card deck, vertical stack navigation, horizontal shelf, dialog FLIP and deep links.
import { mod } from './lib/util.js';
import { TYPES } from './lib/model.js';
import { motion, syncVideos } from './animations.js';
import { renderCoverHtml } from './lib/model.js';
import { renderSkillCoverHtml } from './skills.js';

const $ = (s) => document.querySelector(s);

export function createNavigation(ctx) {
  const deck = $('#deck'), nav = $('#filters'), modal = $('dialog');
  const shelf = $('#shelf'), rack = $('#rack'), dots = $('#dots');
  const status = $('#status');
  const { getWork, getSkillSheets, getCertSheets, getStats, getContact, getProfile, renderDetails, onShelfRender, onLayoutChange } = ctx;

  let filters = new Set(), work = [], feed = [], pos = 0, goal = 0, raf = 0;
  let drag = null, skip = false, opening = null, active = null;
  let section = '', index = 0, hand = null, ignoreTap = false;
  let wheel = 0, when = 0, lock = 0;
  const nodes = new Map();

  const video = (parent = document) => syncVideos(parent, modal.open, deck.contains(parent.querySelector?.('video')) || deck.contains(document.querySelector('dialog')));

  function tile(a, i) {
    const el = document.createElement('button');
    el.className = 'tile';
    el.setAttribute('aria-label', `${a.title}, ${TYPES[a.type] || 'Card'}`);
    el.innerHTML = `<span class="inset">${renderCoverHtml(a, { art: a.art, color: a.coverColor, artwork: a.coverArtwork, backgroundColor: a.backgroundColor, title: a.title, lang: a.lang || 'Tuhin', typeName: TYPES[a.type] })}</span>`;
    el.onclick = (e) => {
      if (skip && e.detail) return;
      if (i !== Math.round(goal)) { moveTo(i); return; }
      show(a, el);
    };
    deck.append(el);
    syncVideos(el);
    return el;
  }

  function layout() {
    if (section) return;
    const h = deck.clientHeight, w = Math.min(innerWidth - 34, h / 1.705, 612);
    const cardH = w / 1.4666667, travel = h - cardH, base = Math.floor(pos), keep = new Set();
    const num = 6;
    for (let i = base - 1; i <= base + num; i++) {
      const depth = i - pos;
      if (depth <= -1 || depth >= num || !feed.length) continue;
      const a = feed[mod(i, feed.length)];
      let el = nodes.get(i);
      if (!el) { el = tile(a, i); nodes.set(i, el); }
      keep.add(i);
      const scale = 1 - .10 * depth;
      let y = depth < 0 ? travel - depth * (cardH + 110) : travel * (Math.max(0, 5 - depth) * Math.max(0, 6 - depth) / 30);
      if (depth > 5) y = (5 - depth) * 12;
      const fade = depth < 0 ? Math.max(0, 1 + depth * 1.25) : Math.min(1, num - depth);
      el.style.cssText = `width:${w}px;z-index:${100 + base - i};opacity:${fade};transform:translate3d(-50%,${y}px,0) scale(${scale})`;
      el.tabIndex = i === Math.round(pos) ? 0 : -1;
    }
    for (const [i, el] of nodes) if (!keep.has(i)) { el.remove(); nodes.delete(i); }
    onLayoutChange?.();
  }

  let last = 0;
  function frame(t) {
    const dt = Math.min(54, t - last || 16); last = t;
    pos += (goal - pos) * (1 - Math.exp(-dt / 85));
    if (motion.matches || Math.abs(pos - goal) < .001) pos = goal;
    layout();
    if (pos !== goal) raf = requestAnimationFrame(frame);
    else { raf = 0; if (feed.length) status.textContent = feed[mod(goal, feed.length)].title; }
  }
  function moveTo(n) {
    if (!feed.length) return;
    goal = n;
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  function sheetElement(data, i, total) {
    const el = document.createElement('section');
    el.className = 'sheet' + (data.name.length > 20 ? ' long' : '');
    el.style.setProperty('--bg', data.background || '#fffaf0');
    el.style.setProperty('--fg', data.foreground || '#1d2bbc');
    const label = String(i + 1).padStart(2, '0');
    el.innerHTML = `<div class="spine" aria-hidden="true">${label}<b>${data.name ? escape(data.name) : 'Upcoming'}</b></div>`;
    el.onclick = () => { if (!ignoreTap && index !== i) slide(i); };
    rack.append(el);
    const dot = document.createElement('button');
    dot.setAttribute('aria-label', data.name || 'Upcoming');
    dot.onclick = () => slide(i);
    dots.append(dot);
    return { el, label, total };
  }
  const escape = (s) => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const pad = (n) => String(n).padStart(2, '0');

  function renderShelfData() {
    if (section === 'skills') {
      const data = getSkillSheets();
      data.forEach((s, i) => {
        const { el, label } = sheetElement(s, i, data.length);
        const icons = s.skills.map((sk) => {
          const color = sk.iconColor ? ` style="color:${escape(sk.iconColor)}"` : '';
          const symbol = sk.customSvg && /^<svg[\s\S]*<\/svg>$/.test(sk.customSvg)
            ? sk.customSvg
            : `<svg aria-hidden="true"${color}><use href="#tech-${escape(sk.iconId || 'sbom')}"/></svg>`;
          return `<li role="button" tabindex="0" data-skill="${escape(sk.id)}">${symbol}${escape(sk.name)}</li>`;
        }).join('');
        el.innerHTML += `<div class="inside"><header>Skills <span>${label} / ${pad(data.length)}</span></header><h2>${escape(s.name)}</h2><ul class="glyphs n${s.skills.length}">${icons}</ul></div>`;
        el.querySelectorAll('[data-skill]').forEach((li) => {
          const open = (e) => {
            e.stopPropagation();
            const sk = s.skills.find((x) => x.id === li.dataset.skill);
            if (sk) show({ id: 'skill:' + sk.id, type: 5, title: sk.name, skill: sk }, li);
          };
          li.onclick = open;
          li.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e); } };
        });
      });
    } else if (section === 'certifications') {
      const data = getCertSheets();
      data.forEach((c, i) => {
        const { el } = sheetElement(c, i, data.length);
        el.classList.add('certificate');
        const cdata = c.cert;
        const isUpcoming = !cdata || cdata.status === 'upcoming';
        const seal = isUpcoming
          ? '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 2h14M5 22h14M6 2v4q0 3 6 6-6 3-6 6v4M18 2v4q0 3-6 6 6 3 6 6v4M8 7h8M9 19l3-2 3 2"/></svg>'
          : '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="9" r="6"/><path d="m8.5 14-1 8 4.5-2.5L16.5 22l-1-8"/></svg>';
        el.innerHTML += `<div class="inside"><header>Certifications <span>${escape((cdata?.issuer || 'Tuhin').slice(0, 24))}</span></header><div class="seal">${seal}</div><h2>${escape(c.name || 'Upcoming')}</h2>${cdata?.description ? `<p>${escape(cdata.description)}</p>` : ''}${cdata?.progress ? `<p>${escape(String(cdata.progress))}%</p>` : ''}</div>`;
        el.onclick = () => {
          if (ignoreTap) return;
          if (index !== i) { slide(i); return; }
          if (cdata && cdata.status === 'completed') show({ id: 'cert:' + cdata.id, type: 6, title: cdata.title || cdata.name, cert: cdata }, el);
        };
      });
    }
  }

  function slide(n) {
    const count = rack.children.length;
    if (!count) return;
    index = mod(n, count);
    Array.from(rack.children).forEach((el, i) => {
      let dist = mod(i - index, count);
      if (dist > count / 2) dist -= count;
      const depth = Math.abs(dist);
      if (depth) el.dataset.side = dist > 0 ? 'right' : 'left';
      else delete el.dataset.side;
      el.dataset.depth = depth;
      el.toggleAttribute('data-far', depth > 2);
      el.style.zIndex = 5 - depth;
      el.style.setProperty('--depth', depth);
      el.style.setProperty('--shift', `calc(${Math.sign(dist)} * (var(--step) + ${Math.max(0, depth - 1)} * var(--size) * .155))`);
      el.setAttribute('aria-hidden', depth !== 0);
      if (!depth) {
        status.textContent = el.querySelector('.inside')?.innerText || el.getAttribute('aria-label') || '';
        dots.children[i]?.setAttribute('aria-current', 'true');
      } else dots.children[i]?.removeAttribute('aria-current');
    });
  }

  function collection(next) {
    hand = null; ignoreTap = false; section = next;
    shelf.hidden = !next; deck.hidden = !!next;
    rack.replaceChildren(); dots.replaceChildren();
    rack.classList.remove('moving'); rack.style.removeProperty('--swipe');
    $('#contactCard')?.remove();
    shelf.classList.toggle('contact', next === 'contact');
    shelf.scrollTop = 0;
    if (!next) return;
    if (next === 'contact') {
      shelf.setAttribute('aria-label', 'Contact');
      shelf.removeAttribute('aria-roledescription');
      onShelfRender?.('contact', shelf);
      status.textContent = 'Contact';
      return;
    }
    shelf.setAttribute('aria-roledescription', 'carousel');
    shelf.setAttribute('aria-label', next === 'skills' ? 'Skills by category' : 'Certifications');
    const count = next === 'skills' ? getSkillSheets().length : getCertSheets().length;
    shelf.classList.toggle('single', count < 2);
    renderShelfData();
    slide(0);
    if (!motion.matches) rack.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 360, easing: 'ease-out' });
    onLayoutChange?.();
  }

  function paintNav() {
    nav.replaceChildren();
    const visible = ctx.getVisibleSections();
    const buttons = [];
    TYPES.forEach((name, k) => {
      if (k && !visible[name.toLowerCase()]) return;
      if (k === 5) { const gap = document.createElement('span'); gap.className = 'break'; nav.append(gap); }
      const btn = document.createElement('button');
      const on = section ? name.toLowerCase() === section : k === 0 ? !filters.size : filters.has(k);
      btn.setAttribute('aria-pressed', on);
      btn.textContent = name;
      if (on && k && k !== 2 && k < 5) btn.innerHTML += `<sup>${work.filter((a) => a.type === k).length}</sup>`;
      btn.onclick = (e) => {
        if (location.hash) history.replaceState(null, '', location.pathname + location.search);
        if (k === 2 || k >= 5) {
          filters.clear(); collection(name.toLowerCase());
          if (location.protocol !== 'file:') history.replaceState(null, '', '#' + section);
        } else {
          if (section) collection('');
          if (!k) filters.clear(); else if (on) filters.delete(k); else filters.add(k);
        }
        rebuild();
        if (!e.detail) buttons[buttons.indexOf(btn)]?.focus();
      };
      buttons.push(btn);
      nav.append(btn);
    });
  }

  function rebuild() {
    cancelAnimationFrame(raf); raf = 0; drag = null;
    work = getWork();
    feed = work.filter((a) => !filters.size || filters.has(a.type));
    pos = goal = 0;
    nodes.clear(); deck.replaceChildren(); paintNav();
    if (section) return;
    layout();
    if (!motion.matches) for (const el of nodes.values()) el.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 325, easing: 'ease-out' });
    if (feed.length) status.textContent = feed[0].title;
  }

  function show(a, origin) {
    active = a; opening = origin;
    if (location.protocol !== 'file:' && a.id) history.replaceState(null, '', '#' + encodeURIComponent(a.id));
    $('.big').innerHTML = a.skill
      ? renderSkillCoverHtml(a.skill)
      : renderCoverHtml(a, {
        art: a.art || 'paper',
        color: a.coverColor ?? true,
        artwork: a.coverArtwork || '',
        backgroundColor: a.backgroundColor || '',
        title: a.title, lang: a.lang || 'Tuhin', typeName: TYPES[a.type] || 'Details'
      });
    renderDetails(a, $('.copy'), { stats: getStats(), profile: getProfile(), show, collection, nav, modal, status });
    modal.showModal();
    modal.scrollTop = 0;
    syncVideos(document, true, true);
    const start = origin?.getBoundingClientRect(), rect = $('article').getBoundingClientRect();
    if (!motion.matches && start) {
      $('article').animate([
        { transformOrigin: '0 0', transform: `translate(${start.left - rect.left}px,${start.top - rect.top}px) scale(${start.width / rect.width})`, opacity: .45 },
        { transformOrigin: '0 0', transform: 'translate(0,0) scale(1)', opacity: 1 }
      ], { duration: 470, easing: 'cubic-bezier(.2,.78,.2,1)' });
    }
  }

  $('#prev').onclick = () => slide(index - 1);
  $('#next').onclick = () => slide(index + 1);
  shelf.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('#paging') || rack.children.length < 2) return;
    ignoreTap = false; hand = { id: e.pointerId, x: e.clientX };
  };
  shelf.onpointermove = (e) => {
    if (hand?.id !== e.pointerId) return;
    const dx = e.clientX - hand.x;
    if (Math.abs(dx) < 6 && !ignoreTap) return;
    ignoreTap = true; shelf.setPointerCapture(e.pointerId);
    rack.classList.add('moving');
    rack.style.setProperty('--swipe', Math.max(-85, Math.min(85, dx * .52)) + 'px');
  };
  shelf.onpointerup = shelf.onpointercancel = (e) => {
    if (hand?.id !== e.pointerId) return;
    const dx = e.clientX - hand.x;
    hand = null; rack.classList.remove('moving'); rack.style.removeProperty('--swipe');
    if (e.type === 'pointerup' && Math.abs(dx) > 32) slide(index - Math.sign(dx));
  };

  window.addEventListener('wheel', (e) => {
    if (modal.open || e.ctrlKey || drag || section === 'contact') return;
    e.preventDefault();
    const t = performance.now();
    if (t - when > 160) wheel = 0;
    when = t;
    if (t < lock) return;
    wheel += (section && Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 18 : 1);
    if (Math.abs(wheel) >= 36) { section ? slide(index + Math.sign(wheel)) : moveTo(goal + Math.sign(wheel)); wheel = 0; lock = t + 200; }
  }, { passive: false });

  deck.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    skip = false; drag = { y: e.clientY, from: pos, t: performance.now(), id: e.pointerId };
  };
  deck.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const diff = drag.y - e.clientY;
    if (Math.abs(diff) < 7 && !skip) return;
    if (!skip) { deck.setPointerCapture(e.pointerId); cancelAnimationFrame(raf); raf = 0; }
    skip = true; goal = pos = drag.from + diff / Math.max(100, deck.clientHeight * .23); layout();
  };
  const release = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (skip) {
      const v = (drag.y - e.clientY) / Math.max(90, performance.now() - drag.t);
      moveTo(Math.round(pos + Math.min(1, Math.max(-1, v * .8))));
    }
    drag = null;
  };
  deck.onpointerup = deck.onpointercancel = release;

  document.addEventListener('keydown', (e) => {
    if (modal.open || e.metaKey || e.ctrlKey || e.altKey) return;
    const d = ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1, PageDown: 1, PageUp: -1 })[e.key];
    if (section) {
      if (e.key === 'Escape') { nav.firstElementChild?.click(); nav.firstElementChild?.focus(); return; }
      if (section === 'contact') return;
      if (d || e.key === 'Home' || e.key === 'End') {
        e.preventDefault(); slide(d ? index + d : e.key === 'Home' ? 0 : rack.children.length - 1);
      }
      return;
    }
    if (d) { e.preventDefault(); moveTo(goal + d); }
    if (e.key === 'Home') moveTo(0);
    if ((e.key === 'Enter' || e.key === ' ') && !nav.contains(e.target) && !e.target.closest('.brand')) {
      e.preventDefault(); nodes.get(Math.round(goal))?.click();
    }
  });

  $('.brand').onclick = (e) => show(work[0], e.currentTarget);
  $('#close').onclick = () => modal.close();
  modal.onclick = (e) => { if (e.target === modal) modal.close(); };
  modal.onclose = () => {
    active = null; $('.big').replaceChildren();
    syncVideos(deck);
    if (opening?.isConnected && !document.activeElement?.closest('#contactCard')) opening.focus({ preventScroll: true });
    if (location.hash) history.replaceState(null, '', location.pathname + location.search + (section ? '#' + section : ''));
  };
  window.addEventListener('resize', layout);
  document.addEventListener('visibilitychange', () => syncVideos(document));
  motion.addEventListener('change', () => syncVideos(document));

  function openLink() {
    let target = location.hash.slice(1);
    if (modal.open) return;
    if (target === 'contact' || target === 'skills' || target === 'certifications') {
      filters.clear(); collection(target); rebuild(); return;
    }
    if (section) { collection(''); rebuild(); }
    if (!target) return;
    if (target === 'projects') { filters = new Set([1]); rebuild(); return; }
    if (target === 'stats') target = 'activity';
    const hit = work.find((a) => a.id === target);
    if (!hit) return;
    if (!feed.includes(hit)) { filters.clear(); rebuild(); }
    goal = pos = feed.indexOf(hit); layout();
    show(hit, nodes.get(goal));
  }
  window.addEventListener('hashchange', openLink);

  return { rebuild, collection, show, openLink, relayout: layout, getSection: () => section, getWork: () => work };
}
