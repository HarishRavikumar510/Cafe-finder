// Fast geocoding (Photon + Nominatim race) and cafe lookup (Overpass mirrors + cache).
const NOMINIM_URL = 'https://nominatim.openstreetmap.org/search';
const PHOTON_URL = 'https://photon.komoot.io/api/';
const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const geoCache = new Map();
const cafeCache = []; // { lat, lon, radius, cafes, at }
const CACHE_TTL = 5 * 60 * 1000;

function haversine(a, b) {
  const toRad = d => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const s = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function formatAddress(tags = {}) {
  const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
  const area = tags['addr:suburb'] || tags['addr:neighbourhood'] || tags['addr:city'] || '';
  return [street, area].filter(Boolean).join(', ');
}

function hasWifi(tags = {}) {
  const net = (tags.internet_access || '').toLowerCase();
  const wifi = (tags.wifi || '').toLowerCase();
  return ['wlan', 'yes', 'free', 'customers'].includes(net) || ['yes', 'free'].includes(wifi);
}

function linkSignal(externalSignal, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs);
  const onAbort = () => ctrl.abort(externalSignal?.reason);
  externalSignal?.addEventListener('abort', onAbort, { once: true });
  return {
    signal: ctrl.signal,
    abort: () => ctrl.abort(),
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onAbort);
    },
  };
}

async function raceFetch(tasks, externalSignal, timeoutMs = 8000) {
  const controllers = [];
  const wrapped = tasks.map(fn => {
    const sub = linkSignal(externalSignal, timeoutMs);
    controllers.push(sub);
    return fn(sub.signal).then(res => {
      controllers.forEach(c => {
        if (c !== sub) c.abort();
      });
      return res;
    }).finally(sub.cleanup);
  });

  try {
    return await Promise.any(wrapped);
  } catch (err) {
    if (externalSignal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const first = err?.errors?.find(e => e?.name !== 'AbortError');
    throw first || new Error('Network request failed. Please try again.');
  }
}

async function geocodePhoton(query, signal) {
  const res = await fetch(`${PHOTON_URL}?limit=1&q=${encodeURIComponent(query)}`, { signal });
  if (!res.ok) throw new Error('Location search failed.');
  const data = await res.json();
  const hit = data.features?.[0];
  if (!hit) throw new Error(`No place found for “${query}”. Try a broader area or city.`);
  const [lon, lat] = hit.geometry.coordinates;
  const p = hit.properties || {};
  const label = [p.name, p.city || p.state || p.country].filter(Boolean).slice(0, 2).join(', ') || query;
  return { lat: Number(lat), lon: Number(lon), label };
}

async function geocodeNominatim(query, signal) {
  const res = await fetch(`${NOMINIM_URL}?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) throw new Error('Location search failed.');
  const data = await res.json();
  if (!data.length) throw new Error(`No place found for “${query}”. Try a broader area or city.`);
  const hit = data[0];
  const label = hit.display_name.split(',').slice(0, 2).join(',').trim() || query;
  return { lat: Number(hit.lat), lon: Number(hit.lon), label };
}

export async function geocode(query, signal) {
  if (!query) throw new Error('Enter a city, area, or address to search.');
  const key = query.toLowerCase();
  if (geoCache.has(key)) return geoCache.get(key);

  const hit = await raceFetch([
    s => geocodePhoton(query, s),
    s => geocodeNominatim(query, s),
  ], signal, 7000);

  geoCache.set(key, hit);
  return hit;
}

function findCachedCafes(origin, radius) {
  const now = Date.now();
  for (const entry of cafeCache) {
    if (now - entry.at > CACHE_TTL) continue;
    const shift = haversine(origin, entry);
    if (entry.radius >= radius + shift) {
      return entry.cafes
        .map(c => ({ ...c, distance: haversine(origin, c) }))
        .filter(c => c.distance <= radius);
    }
  }
  return null;
}

function parseOverpass(data, origin) {
  const seen = new Set();
  const cafes = [];
  for (const el of data.elements || []) {
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    const tags = el.tags || {};
    if (lat == null || lon == null || !tags.name) continue;
    const id = `${el.type}/${el.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    cafes.push({
      id,
      name: tags.name,
      lat,
      lon,
      distance: haversine(origin, { lat, lon }),
      address: formatAddress(tags),
      wifi: hasWifi(tags),
      outdoor: (tags.outdoor_seating || '').toLowerCase() === 'yes',
    });
  }
  return cafes;
}

export async function fetchCafes(origin, radius, signal) {
  const cached = findCachedCafes(origin, radius);
  if (cached) return cached;

  const q = `[out:json][timeout:8];(node["amenity"="cafe"](around:${radius},${origin.lat},${origin.lon});way["amenity"="cafe"](around:${radius},${origin.lat},${origin.lon}););out center tags qt;`;
  const body = `data=${encodeURIComponent(q)}`;

  const data = await raceFetch(
    OVERPASS_MIRRORS.map(url => async s => {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body,
        signal: s,
      });
      if (!res.ok) throw new Error('Could not load cafes right now. Please try again in a moment.');
      const json = await res.json();
      if (json.remark && !json.elements?.length) {
        throw new Error('Map data server was busy. Please try again.');
      }
      return json;
    }),
    signal,
    9000,
  );

  const cafes = parseOverpass(data, origin);
  cafeCache.unshift({ lat: origin.lat, lon: origin.lon, radius, cafes, at: Date.now() });
  if (cafeCache.length > 8) cafeCache.pop();
  return cafes;
}
