// Rendering layer: builds DOM with textContent only (OSM data is untrusted). Icon markup is static.
const list = document.getElementById('results');
const statusEl = document.getElementById('status');
const sortedEl = document.getElementById('sorted');
const h = (tag, cls, text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const svg = (d, size = 14) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  'Wi-Fi': svg('<path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19.5" r=".8"/>'),
  'Outdoor': svg('<path d="M12 21v-8M12 13c0-4-3-6-7-6 0 4 3 6 7 6zM12 13c0-3 2-5 6-5 0 3-2 5-6 5z"/>'),
  cup: svg('<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><path d="M6 2v3M10 2v3M14 2v3"/>', 22),
};

export function setStatus(msg, kind = 'info', note = '') {
  statusEl.textContent = msg;
  statusEl.dataset.kind = kind;
  sortedEl.textContent = note;
}

export function formatDistance(m) {
  const km = m >= 1000;
  return {
    value: km ? (m / 1000).toFixed(1) : String(Math.round(m / 10) * 10),
    unit: km ? 'km' : 'm',
  };
}

function distanceBadge(m) {
  const { value, unit } = formatDistance(m);
  const d = h('span', 'dist');
  d.append(h('b', '', value), h('small', '', unit));
  return d;
}

export function renderList(cafes, selected, onSelect) {
  list.replaceChildren(...cafes.map((c, i) => {
    const b = h('button', 'row');
    const body = h('span', 'body');
    const tags = h('span', 'tags');
    b.type = 'button';
    b.dataset.id = c.id;
    b.setAttribute('aria-pressed', String(c.id === selected));

    [c.wifi && 'Wi-Fi', c.outdoor && 'Outdoor'].filter(Boolean).forEach(name => {
      const tag = h('span', 'tag');
      tag.insertAdjacentHTML('afterbegin', ICONS[name]);
      tag.append(h('span', '', name));
      tags.append(tag);
    });

    body.append(h('span', 'name', c.name), h('span', 'addr', c.address || 'Address not listed'));
    if (tags.children.length) body.append(tags);

    b.append(body, distanceBadge(c.distance));
    b.onclick = () => onSelect(c.id);

    const li = document.createElement('li');
    li.style.setProperty('--i', i);
    li.append(b);
    return li;
  }));
}

export function renderEmpty({ title, description, actionLabel, onAction }) {
  const li = h('li', 'empty-item');
  const ico = h('div', 'empty-ico');
  ico.innerHTML = ICONS.cup;
  li.append(ico, h('p', 'empty-title', title), h('p', 'empty-desc', description));
  if (actionLabel && onAction) {
    const btn = h('button', 'empty-btn', actionLabel);
    btn.type = 'button';
    btn.onclick = onAction;
    li.append(btn);
  }
  list.replaceChildren(li);
}

export function markCard(id, scroll) {
  const key = id == null ? '' : String(id);
  list.querySelectorAll('.row').forEach(b => {
    const on = b.dataset.id === key;
    b.setAttribute('aria-pressed', String(on));
    if (on && scroll) b.scrollIntoView({ block: 'nearest' });
  });
}
