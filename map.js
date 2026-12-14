// Map layer: full-bleed Leaflet map, muted OSM tiles, dot pins (keyboard-focusable).
let map, layer, current;
const markers = new Map();
const wide = () => innerWidth > 760;
const icon = (cls, size) => L.divIcon({
  className: '',
  html: `<span class="${cls}"></span>`,
  iconSize: [size, size],
  iconAnchor: [size / 2, size / 2],
  tooltipAnchor: [0, -14],
});
const pin = icon('pin', 36);
const me = icon('me', 24);
const tip = text => Object.assign(document.createElement('span'), { textContent: text }); // safe from markup in names
const dot = m => m?.getElement()?.firstChild;

export function initMap(el) {
  map = L.map(el, { zoomControl: false, attributionControl: false }).setView([20, 0], 2);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
  L.control.attribution({ position: wide() ? 'bottomright' : 'topleft', prefix: false })
    .addAttribution('&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors').addTo(map);
  if (wide()) L.control.zoom({ position: 'bottomright' }).addTo(map);
  layer = L.layerGroup().addTo(map);
}

export function focusOrigin(origin) {
  if (!origin || !map) return;
  layer.clearLayers();
  markers.clear();
  current = null;
  L.marker([origin.lat, origin.lon], { icon: me, interactive: false, keyboard: false }).addTo(layer);
  const zoom = 15;
  const shift = wide() ? [-198, 0] : [0, innerHeight * 0.27];
  const target = map.unproject(map.project([origin.lat, origin.lon], zoom).add(shift), zoom);
  map.setView(target, zoom);
}

export function drawMarkers(cafes, origin, selected, onPick) {
  layer.clearLayers();
  markers.clear();
  current = null;
  if (!origin) return;
  const pts = [[origin.lat, origin.lon]];
  L.marker(pts[0], { icon: me, interactive: false, keyboard: false }).addTo(layer);
  for (const c of cafes) {
    const m = L.marker([c.lat, c.lon], { icon: pin })
      .bindTooltip(tip(c.name), { direction: 'top' })
      .on('click', () => onPick(c.id))
      .addTo(layer);
    m.getElement()?.setAttribute('aria-label', c.name);
    markers.set(c.id, m);
    pts.push([c.lat, c.lon]);
  }
  // keep pins clear of the panel (left on desktop, bottom sheet on mobile)
  map.fitBounds(pts, {
    maxZoom: 16,
    paddingTopLeft: [wide() ? 430 : 28, 32],
    paddingBottomRight: [32, wide() ? 32 : innerHeight * 0.54],
  });
  if (selected) focusMarker(selected);
}

export function focusMarker(id) {
  const prev = markers.get(current);
  dot(prev)?.classList.remove('on');
  prev?.setZIndexOffset(0);
  const m = markers.get(id);
  if (!m) return;
  current = id;
  dot(m)?.classList.add('on');
  m.setZIndexOffset(1000);
  m.openTooltip();
  const zoom = Math.max(map.getZoom(), 16);
  const shift = wide() ? [-198, 0] : [0, innerHeight * 0.27]; // centre in the visible area
  const target = map.unproject(map.project(m.getLatLng(), zoom).add(shift), zoom);
  matchMedia('(prefers-reduced-motion: reduce)').matches ? map.setView(target, zoom) : map.flyTo(target, zoom);
}
