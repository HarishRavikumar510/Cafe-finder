// UI state + wiring between data, map and rendering.
import { geocode, fetchCafes } from './api.js';
import { initMap, focusOrigin, drawMarkers, focusMarker } from './map.js';
import { renderList, renderEmpty, markCard, setStatus } from './ui.js';

const $ = id => document.getElementById(id);
const s = { origin: null, label: '', cafes: [], selected: null };
let reqId = 0;
let activeCtrl = null;

initMap($('map'));

function showWelcome() {
  setStatus('Ready to search');
  renderEmpty({
    title: 'Discover cafes nearby',
    description: 'Search a city, neighborhood, or address—or jump straight to your current location.',
    actionLabel: 'Use my location',
    onAction: locateMe,
  });
}

showWelcome();

const byName = (a, b) => a.name.localeCompare(b.name);
const byDist = (a, b) => a.distance - b.distance;

function nextSignal() {
  activeCtrl?.abort();
  activeCtrl = new AbortController();
  return activeCtrl.signal;
}

function render() {
  const list = s.cafes
    .filter(c => (!$('wifi').checked || c.wifi) && (!$('outdoor').checked || c.outdoor))
    .sort($('sort').value === 'name' ? byName : byDist);
  if (!list.some(c => c.id === s.selected)) s.selected = null;

  drawMarkers(list, s.origin, s.selected, id => pick(id, true));

  if (list.length) {
    renderList(list, s.selected, id => pick(id, false));
    setStatus(
      `${list.length} cafe${list.length > 1 ? 's' : ''} near ${s.label}`,
      'info',
      $('sort').value === 'name' ? 'Sorted A–Z' : 'Nearest first',
    );
    return;
  }

  if (s.cafes.length) {
    setStatus(`0 of ${s.cafes.length} cafes match filters`, 'empty');
    renderEmpty({
      title: 'No cafes match your filters',
      description: 'Clear Wi-Fi or Outdoor filters to see all nearby cafes.',
      actionLabel: 'Clear filters',
      onAction: () => {
        $('wifi').checked = false;
        $('outdoor').checked = false;
        render();
      },
    });
    return;
  }

  const radiusSel = $('radius');
  const nextOption = radiusSel.options[radiusSel.selectedIndex + 1];
  setStatus(`No cafes found ${radiusSel.selectedOptions[0].text.toLowerCase()}`, 'empty');
  renderEmpty({
    title: 'No cafes found here',
    description: `Nothing was listed ${radiusSel.selectedOptions[0].text.toLowerCase()} of ${s.label}.`,
    actionLabel: nextOption ? `Expand to ${nextOption.text}` : '',
    onAction: nextOption ? () => {
      radiusSel.value = nextOption.value;
      load(s.origin, s.label);
    } : null,
  });
}

function pick(id, scroll) {
  s.selected = id;
  if (innerWidth <= 760) snap('half');
  markCard(id, scroll);
  focusMarker(id);
}

async function load(origin, label, signal = nextSignal()) {
  Object.assign(s, { origin, label, selected: null, cafes: [] });
  const id = ++reqId;
  focusOrigin(origin);
  $('results').replaceChildren();
  setStatus(`Finding cafes near ${label}…`, 'loading');
  try {
    const cafes = await fetchCafes(origin, +$('radius').value, signal);
    if (id === reqId) {
      s.cafes = cafes;
      render();
      snap('half');
    }
  } catch (e) {
    if (e.name === 'AbortError' || id !== reqId) return;
    setStatus(e.message, 'error');
    renderEmpty({
      title: 'Could not load cafes',
      description: 'Check your connection and try searching again.',
      actionLabel: 'Retry',
      onAction: () => load(origin, label),
    });
  }
}

$('search').onsubmit = async e => {
  e.preventDefault();
  const query = $('q').value.trim();
  if (!query) return $('q').focus();
  const signal = nextSignal();
  setStatus('Searching location…', 'loading');
  try {
    const g = await geocode(query, signal);
    await load({ lat: g.lat, lon: g.lon }, g.label, signal);
  } catch (err) {
    if (err.name === 'AbortError') return;
    setStatus(err.message, 'error');
  }
};

function locateMe() {
  if (!navigator.geolocation) {
    return setStatus('This browser can’t share your location. Search for a place instead.', 'error');
  }
  const btn = $('locate');
  const locReq = ++reqId;
  btn.setAttribute('aria-busy', 'true');
  btn.disabled = true;
  setStatus('Getting your location…', 'loading');
  navigator.geolocation.getCurrentPosition(
    p => {
      btn.removeAttribute('aria-busy');
      btn.disabled = false;
      if (locReq !== reqId) return;
      load({ lat: p.coords.latitude, lon: p.coords.longitude, you: true }, 'you');
    },
    err => {
      btn.removeAttribute('aria-busy');
      btn.disabled = false;
      if (locReq !== reqId) return;
      setStatus(
        err.code === 1
          ? 'Location access is blocked. Allow it in site settings, or search for a place.'
          : 'Couldn’t get your location. Search for a place instead.',
        'error',
      );
      $('q').focus();
    },
    { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
  );
}

$('locate').onclick = locateMe;
$('radius').onchange = () => s.origin && load(s.origin, s.label);
['sort', 'wifi', 'outdoor'].forEach(id => $(id).onchange = () => s.cafes.length && render());

// Mobile bottom sheet: peek → half → full (CSS ignores this on desktop)
const panel = document.querySelector('aside');
const snaps = ['peek', 'half', 'full'];
const snap = v => { panel.dataset.snap = v; };
$('handle').onclick = () => snap(snaps[(snaps.indexOf(panel.dataset.snap) + 1) % 3]);
$('q').addEventListener('focus', () => {
  if (innerWidth <= 760 && panel.dataset.snap === 'peek') snap('half');
});
