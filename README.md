# ☕ Cafe Finder

**Find your next cup — fast.**  
A lightweight, zero-build cafe discovery web app powered by **Leaflet** and **OpenStreetMap**, built with vanilla HTML, CSS, and ES modules.

> 🔗 **Live site (once GitHub Pages is enabled):** `https://harishravikumar510.github.io/Cafe-finder/`

---

## ✨ Features

- **Search or locate instantly** — Search any city, neighborhood, or address, or jump straight to your current GPS position (`Use my location`).
- **Fast parallel lookups** — Races **Photon** and **Nominatim** for geocoding, races **Overpass API** mirrors (`out center qt`) for cafe data, and caches recent results locally so shrinking or re-checking a radius feels instant.
- **Smart filtering & sorting** — Filter by **Wi-Fi** and **Outdoor** seating, adjust search radius (`500 m` – `5 km`), and sort by **Nearest** or **Name A–Z**.
- **Synced map & list** — Clicking a cafe card flies to its pin on the muted OpenStreetMap canvas, and clicking a pin highlights and scrolls to its card.
- **Responsive everywhere** — Floating sidebar on desktop and a 3-step bottom sheet (`peek` → `half` → `full`) on mobile.
- **Accessible by design** — High-contrast light-blue & ink palette, keyboard-focusable map markers, `aria-live` status feedback, and `prefers-reduced-motion` support.

---

## 🗂️ Project Structure

```text
Cafe-finder/
├── index.html   # App shell, controls, and Leaflet CDN links
├── styles.css   # Responsive layout, light-blue theme, mobile sheet
├── main.js      # App state, search/geolocation orchestration, filter wiring
├── api.js       # Geocoding (Photon + Nominatim) & Overpass cafe lookup + cache
├── map.js       # Leaflet map initialization, markers, tooltips, and fly-to
└── ui.js        # Safe DOM rendering (textContent), distance badges, empty states
```

---

## 🚀 Run Locally

No dependencies or build step required — just serve the folder over HTTP (for ES modules and browser geolocation):

```bash
python -m http.server 8080
```

Then open **http://localhost:8080** in your browser.

---

## 🌐 Host on GitHub Pages

1. Push this repository to GitHub (`main` branch).
2. Go to **Settings → Pages** in your repository.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**.
4. Select **`main`** and **`/ (root)`**, then click **Save**.

---

## 🙏 Data & Credits

- Map tiles & cafe data from [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors via [Overpass API](https://overpass-api.de/)
- Geocoding via [Photon](https://photon.komoot.io/) & [Nominatim](https://nominatim.openstreetmap.org/)
- Interactive maps powered by [Leaflet](https://leafletjs.com/)
