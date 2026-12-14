/* ==================================================================
   Kusina by the Lake — ordering logic
   ------------------------------------------------------------------
   Plain JavaScript, no build step. Business settings live in
   config.js and dishes in menu.js, so you shouldn't need to edit
   this file.
   ================================================================== */
(() => {
  "use strict";

  const C = window.SITE_CONFIG;
  const MENU = window.MENU;
  if (!C || !MENU) {
    console.error("config.js or menu.js didn't load.");
    (window.__kErrors = window.__kErrors || []).push("the settings or menu file didn't load");
    return;
  }

  const O = C.ordering || {};
  const D = C.delivery || {};
  const P = C.pickup || {};
  const TZ = O.timeZone || "America/Los_Angeles";
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const OPEN_DAYS = (O.openDays || DAYS)
    .map((d) => DAYS.findIndex((x) => x.toLowerCase() === String(d).trim().slice(0, 3).toLowerCase()))
    .filter((i) => i >= 0);
  const DELIVERY_ON = D.enabled !== false;
  const PICKUP_ON = P.enabled !== false || !DELIVERY_ON;
  const BASE_NOTICE = Math.max(0, O.noticeDays == null ? 1 : Number(O.noticeDays));
  const CUTOFF = O.cutoffHour == null || O.cutoffHour === "" ? null : Number(O.cutoffHour);
  const MAX_MIN = Number(D.maxDriveMinutes) || 15;
  const ONLINE = /^https:\/\//.test(C.orderFormEndpoint || "");
  const CART_KEY = "kusina-cart-v1";
  const INFO_KEY = "kusina-customer-v1";

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const money = (n) => "$" + (Number.isInteger(n) ? n : Number(n).toFixed(2));
  const money2 = (n) => "$" + Number(n).toFixed(2);
  const digits = (s) => String(s || "").replace(/\D/g, "");
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const icon = (name) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const art = (name, cls = "") => `<svg class="${cls}" viewBox="0 0 120 120" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };
  const forget = (k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } };
  const hourLabel = (h) => `${h % 12 || 12} ${h % 24 < 12 ? "AM" : "PM"}`;
  const joinOr = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} or ${a[a.length - 1]}`);
  const phone10 = (s) => digits(s).replace(/^1(?=\d{10}$)/, "");
  const fmtPhone = (d) => `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  const SMS_NUM = (() => {
    const d = digits(C.phoneNumber || C.phoneDisplay);
    return d.length === 10 ? "+1" + d : (d ? "+" + d : "");
  })();
  const smsHref = (body) => `sms:${SMS_NUM}${body ? `?&body=${encodeURIComponent(body)}` : ""}`;

  /* ---------- menu data ---------- */
  const ITEMS = new Map(MENU.items.map((it) => [it.id, it]));
  const CATS = MENU.categories.filter((c) => MENU.items.some((it) => it.category === c.id));
  const catOf = (it) => MENU.categories.find((c) => c.id === it.category) || {};
  const sizesOf = (it) => (it.sizes && it.sizes.length ? it.sizes : [{ label: "", price: Number(it.price) || 0 }]);
  const fromPrice = (it) => Math.min(...sizesOf(it).map((s) => s.price));
  const needsChoice = (it) => sizesOf(it).length > 1 || !!(it.choice && it.choice.options && it.choice.options.length);
  const noticeOf = (it, size) => Math.max(BASE_NOTICE, Number(it.noticeDays) || 0, Number(size && size.noticeDays) || 0);
  const iconOf = (it) => it.icon || catOf(it).icon || "bowl";
  const photoOK = (it) => typeof it.photo === "string" && it.photo.trim() !== "";

  /* ---------- DOM ---------- */
  const itemDlg = $("#itemDialog");
  const cartDlg = $("#cartDialog");
  const coDlg = $("#checkoutDialog");
  const form = $("#checkoutForm");
  const F = form.elements;

  /* ================================================================
     CART
     ================================================================ */
  let cart = (load(CART_KEY) || []).map(revive).filter(Boolean);

  function revive(l) {
    const it = l && ITEMS.get(l.id);
    if (!it || it.soldOut) return null;
    const size = sizesOf(it).find((s) => s.label === (l.size || ""));
    if (!size) return null;
    const choice = l.choice || "";
    if (choice && !(it.choice && (it.choice.options || []).includes(choice))) return null;
    return { id: it.id, size: size.label, choice, qty: Math.min(99, Math.max(1, parseInt(l.qty, 10) || 1)), price: size.price };
  }
  const keyOf = (l) => `${l.id}|${l.size}|${l.choice}`;
  const variantOf = (l) => [l.size, l.choice].filter(Boolean).join(" · ");
  const count = () => cart.reduce((n, l) => n + l.qty, 0);
  const subtotal = () => cart.reduce((s, l) => s + l.qty * l.price, 0);
  const cartNotice = () => cart.reduce((m, l) => {
    const it = ITEMS.get(l.id);
    return Math.max(m, noticeOf(it, sizesOf(it).find((s) => s.label === l.size)));
  }, BASE_NOTICE);
  const feeFor = (sub) => (D.freeOver && sub >= D.freeOver ? 0 : Number(D.fee) || 0);

  function commit() { save(CART_KEY, cart); renderCartUI(); }

  function addLine(id, sizeLabel, choice, qty) {
    const it = ITEMS.get(id);
    if (!it || it.soldOut) return;
    const size = sizesOf(it).find((s) => s.label === sizeLabel) || sizesOf(it)[0];
    const line = { id, size: size.label, choice: choice || "", qty, price: size.price };
    const same = cart.find((l) => keyOf(l) === keyOf(line));
    if (same) same.qty = Math.min(99, same.qty + qty); else cart.push(line);
    commit();
    toast(`Added ${qty > 1 ? qty + " × " : ""}${it.name}${size.label ? ` (${size.label})` : ""}`);
    const b = $("#cartBtn");
    b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
  }

  function changeQty(key, delta) {
    const l = cart.find((x) => keyOf(x) === key);
    if (!l) return;
    l.qty += delta;
    if (l.qty <= 0) cart = cart.filter((x) => x !== l); else l.qty = Math.min(99, l.qty);
    commit();
  }

  /* ================================================================
     DATES (always in the kitchen's time zone)
     ================================================================ */
  function laNow() {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hourCycle: "h23",
    }).formatToParts(new Date());
    const g = (t) => Number((parts.find((p) => p.type === t) || {}).value);
    return { date: new Date(Date.UTC(g("year"), g("month") - 1, g("day"))), hour: g("hour") % 24 };
  }
  const addDays = (d, n) => new Date(d.getTime() + n * 864e5);
  const isoDay = (d) => d.toISOString().slice(0, 10);
  const fmtDay = (d, opts) => d.toLocaleDateString("en-US", Object.assign({ timeZone: "UTC" }, opts));
  const longDay = (d) => fmtDay(d, { weekday: "long", month: "short", day: "numeric" });
  const isOpen = (d) => OPEN_DAYS.includes(d.getUTCDay()) && !(O.closedDates || []).includes(isoDay(d));

  function availableDates(notice) {
    const now = laNow();
    const late = CUTOFF != null && now.hour >= CUTOFF ? 1 : 0;
    let d = addDays(now.date, notice + late);
    const last = addDays(now.date, (Number(O.daysAhead) || 14) + notice);
    const out = [];
    while (d <= last && out.length < 14) { if (isOpen(d)) out.push(d); d = addDays(d, 1); }
    return out;
  }

  function dayRanges() {
    const order = [1, 2, 3, 4, 5, 6, 0];
    const on = order.map((d) => OPEN_DAYS.includes(d));
    if (on.every(Boolean)) return "Every day";
    const out = [];
    for (let i = 0; i < 7; i++) {
      if (!on[i]) continue;
      let j = i;
      while (j < 6 && on[j + 1]) j++;
      out.push(i === j ? DAYS[order[i]] : `${DAYS[order[i]]}–${DAYS[order[j]]}`);
      i = j;
    }
    return out.join(", ");
  }

  /* ================================================================
     DELIVERY ZONE CHECK
     Address → map point (OpenStreetMap Nominatim) → drive time from the
     kitchen (OSRM). Falls back to straight-line distance, then ZIP codes.
     ================================================================ */
  const geoCache = new Map();
  let lastGeo = 0;

  async function getJSON(url, ms) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ms || 8000);
    try {
      const res = await fetch(url, { signal: ctl.signal, headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.json();
    } finally { clearTimeout(timer); }
  }

  async function geocode(q) {
    const wait = 1100 - (Date.now() - lastGeo); // OpenStreetMap asks for at most 1 request per second
    if (wait > 0) await sleep(wait);
    lastGeo = Date.now();
    const o = D.origin;
    const params = new URLSearchParams({
      q, format: "jsonv2", addressdetails: "1", limit: "1", countrycodes: "us",
      viewbox: `${o.lng - 0.45},${o.lat + 0.3},${o.lng + 0.45},${o.lat - 0.3}`, bounded: "0",
    });
    const res = await getJSON("https://nominatim.openstreetmap.org/search?" + params);
    if (!Array.isArray(res) || !res.length) return null;
    const r = res[0];
    const a = r.address || {};
    return {
      lat: Number(r.lat), lng: Number(r.lon),
      zip: String(a.postcode || "").slice(0, 5),
      place: a.city || a.town || a.village || a.hamlet || a.suburb || "",
    };
  }

  async function driveMinutes(p) {
    const o = D.origin;
    const j = await getJSON(`https://router.project-osrm.org/route/v1/driving/${o.lng},${o.lat};${p.lng},${p.lat}?overview=false`, 7000);
    if (!j || j.code !== "Ok" || !j.routes || !j.routes.length) throw new Error("no route");
    // Route times assume empty roads, so pad them for real-world traffic and stoplights.
    const factor = Number(D.trafficFactor) || 1;
    return Math.max(1, Math.round((j.routes[0].duration / 60) * factor));
  }

  function milesBetween(a, b) {
    const R = 3958.8;
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  const PICKUP_TIP = PICKUP_ON ? " Pickup in Lake Elsinore is always available!" : "";

  function zipVerdict(zip) {
    if (!/^\d{5}$/.test(zip)) return null;
    if ((D.alwaysDeliverZips || []).includes(zip)) return { status: "ok", msg: `Yes, we deliver to Lake Elsinore (${zip})!` };
    const near = (D.nearbyZips || {})[zip];
    if (near) return { status: "ok", msg: `Yes, we deliver to ${near} (${zip})!` };
    const part = (D.partialZips || {})[zip];
    if (part) return { status: "maybe", msg: `Parts of ${part} are within our ${MAX_MIN}-minute zone. Add your street address and we'll check.` };
    return { status: "no", msg: `Sorry, ${zip} looks outside our delivery area.${PICKUP_TIP}` };
  }

  async function checkAddress(street, city, zip) {
    street = String(street || "").trim();
    city = String(city || "").trim();
    zip = digits(zip).slice(0, 5);
    const key = [street, city, zip].join("|").toLowerCase().replace(/\s+/g, " ");
    if (geoCache.has(key)) return geoCache.get(key);

    let r;
    let cacheable = true;
    if (street.length < 3) {
      r = zipVerdict(zip) || { status: "maybe", msg: "Add your street address and ZIP code so we can check." };
    } else {
      const q = (s) => [s, city, "CA", zip].filter(Boolean).join(", ");
      let place = null;
      try {
        place = await geocode(q(street));
        const bare = street.replace(/^\s*\d+[a-z]?\s+/i, "");
        if (!place && bare !== street) place = await geocode(q(bare));
      } catch (e) { place = null; cacheable = false; }

      if (!place) {
        const z = zipVerdict(zip);
        if (z && z.status === "ok") r = { status: "ok", msg: `${z.msg} We couldn't pinpoint the street, so we'll double-check when we confirm.` };
        else if (z && z.status === "no") r = z;
        else r = { status: "maybe", msg: "We couldn't find that address on the map. You can still order, and we'll confirm delivery by text." };
      } else {
        const where = place.place || "you";
        let minutes = null;
        try { minutes = await driveMinutes(place); } catch (e) { minutes = null; }
        const miles = milesBetween(D.origin, place);
        const radius = Number(D.mapRadiusMiles) || 9;
        const inTown = (D.alwaysDeliverZips || []).includes(place.zip || zip) || /lake elsinore/i.test(place.place);
        const away = minutes != null
          ? (minutes <= 2 ? "just a couple of minutes away" : `about ${minutes} minutes away`)
          : `about ${miles.toFixed(1)} miles away`;
        if (inTown || (minutes != null ? minutes <= MAX_MIN : miles <= radius)) {
          r = { status: "ok", msg: `Great news, we deliver to ${where}! You're ${away}.`, point: place };
        } else if (minutes == null && miles <= radius * 1.3) {
          r = { status: "maybe", msg: `You're right at the edge of our delivery area (${away}). Place your order and we'll confirm by text.`, point: place };
        } else {
          r = { status: "no", msg: `Sorry, ${where === "you" ? "this address" : where} is ${away}, outside our ${MAX_MIN}-minute delivery zone.${PICKUP_TIP}`, point: place };
        }
      }
    }
    if (cacheable) geoCache.set(key, r);
    return r;
  }

  function showResult(el, r, extra) {
    if (!r) { el.hidden = true; el.innerHTML = ""; return; }
    const ic = r.status === "loading"
      ? '<span class="spinner" aria-hidden="true"></span>'
      : icon({ ok: "check", no: "close", maybe: "info" }[r.status] || "info");
    el.hidden = false;
    el.className = `check-result is-${r.status}`;
    el.innerHTML = `${ic}<span>${esc(r.msg)}${extra || ""}</span>`;
  }

  /* ---------- map (Leaflet + OpenStreetMap, loaded when scrolled near) ---------- */
  let mapApi = null;

  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (loadLeaflet.p) return loadLeaflet.p;
    loadLeaflet.p = new Promise((resolve, reject) => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      css.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
      css.crossOrigin = "";
      document.head.appendChild(css);
      const js = document.createElement("script");
      js.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      js.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
      js.crossOrigin = "";
      js.onload = () => resolve(window.L);
      js.onerror = reject;
      document.head.appendChild(js);
    });
    return loadLeaflet.p;
  }

  function initMap() {
    const el = $("#map");
    if (!el || !D.origin) return;
    const start = () => Promise.race([
      loadLeaflet(),
      sleep(15000).then(() => { throw new Error("the map library took too long to load"); }),
    ]).then(buildMap).catch((err) => {
      console.warn("Map could not be shown:", err);
      el.parentElement.classList.add("map-failed");
      const fb = $("#mapFallback");
      if (fb) fb.hidden = false;
    });
    if (!("IntersectionObserver" in window)) { start(); return; }
    const io = new IntersectionObserver((ents) => {
      if (ents.some((e) => e.isIntersecting)) { io.disconnect(); start(); }
    }, { rootMargin: "500px" });
    io.observe(el);
  }

  function buildMap(L) {
    const o = [D.origin.lat, D.origin.lng];
    const meters = (Number(D.mapRadiusMiles) || 9) * 1609.34;
    const map = L.map("map", { scrollWheelZoom: false, dragging: !L.Browser.mobile, zoomSnap: 0.25 });
    map.fitBounds(L.latLng(o).toBounds(meters * 2), { padding: [12, 12] }); // set the view before adding layers
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    L.circle(o, {
      radius: meters, color: "#C2412D", weight: 2, dashArray: "6 8",
      fillColor: "#F2B33D", fillOpacity: 0.16, interactive: false,
    }).addTo(map);
    const pot = L.divIcon({ className: "pot-pin", html: '<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#i-pot"/></svg>', iconSize: [44, 44], iconAnchor: [22, 40] });
    L.marker(o, { icon: pot, keyboard: false, title: C.businessName }).addTo(map)
      .bindTooltip(`${C.businessName} · Lake Elsinore`, { direction: "top", offset: [0, -34] });
    mapApi = {
      pin: null,
      show(p, status) {
        if (this.pin) this.pin.remove();
        const col = { ok: "#2F6B3B", no: "#C2412D" }[status] || "#E0A02B";
        this.pin = L.circleMarker([p.lat, p.lng], { radius: 9, color: "#fff", weight: 3, fillColor: col, fillOpacity: 1 }).addTo(map);
        map.fitBounds(L.latLngBounds([o, [p.lat, p.lng]]).pad(0.35), { maxZoom: 13 });
      },
    };
  }

  /* ================================================================
     MENU RENDERING
     ================================================================ */
  const TAGS = {
    bestseller: ["star", "Best seller"], spicy: ["chili-line", "Spicy"],
    vegetarian: ["leaf", "Vegetarian"], new: ["spark", "New"],
  };
  const tagHTML = (t) => {
    const [ic, label] = TAGS[t] || [null, t];
    return `<span class="tag tag--${esc(t)}">${ic ? icon(ic) : ""}${esc(label)}</span>`;
  };
  const priceHTML = (it) => `${sizesOf(it).length > 1 ? "<small>from</small>" : ""}${money(fromPrice(it))}`;

  function itemCard(it) {
    const trays = sizesOf(it).some((s) => /tray/i.test(s.label));
    const tags = (it.tags || []).map(tagHTML).join("") + (trays ? '<span class="tag tag--tray">Party trays</span>' : "");
    return `<article class="item${it.soldOut ? " is-soldout" : ""}">
      <div class="item__main">
        <h4 class="item__name"><button type="button" class="item__link" data-open="${esc(it.id)}">${esc(it.name)}</button></h4>
        ${it.local ? `<p class="item__local">${esc(it.local)}</p>` : ""}
        ${it.description ? `<p class="item__desc">${esc(it.description)}</p>` : ""}
        <div class="tags">${tags}</div>
        <div class="item__foot">
          <span class="item__price">${priceHTML(it)}</span>
          <span class="item__count" data-count="${esc(it.id)}" hidden></span>
          ${it.soldOut
            ? '<span class="soldout">Sold out</span>'
            : `<button type="button" class="add-btn" data-add="${esc(it.id)}" aria-label="Add ${esc(it.name)}">${icon("plus")}<span>Add</span></button>`}
        </div>
      </div>
      ${photoOK(it) ? `<img class="item__photo" src="${esc(it.photo)}" alt="" loading="lazy" decoding="async">` : ""}
    </article>`;
  }

  function featCard(it, i) {
    const pic = photoOK(it)
      ? `<img class="feat__img feat__img--photo" src="${esc(it.photo)}" alt="" loading="lazy" decoding="async">`
      : art(iconOf(it), "feat__img");
    return `<article class="feat feat--${i % 4}">
      <div class="feat__art">${pic}</div>
      <h3 class="feat__name"><button type="button" class="item__link" data-open="${esc(it.id)}">${esc(it.name)}</button></h3>
      <p class="feat__short">${esc(it.short || it.local || "")}</p>
      <div class="feat__foot">
        <span class="item__price">${priceHTML(it)}</span>
        <button type="button" class="add-btn add-btn--solid" data-add="${esc(it.id)}" aria-label="Add ${esc(it.name)}">${icon("plus")}<span>Add</span></button>
      </div>
    </article>`;
  }

  function renderMenu() {
    $("#catNav").innerHTML = CATS
      .map((c) => `<a class="chip" href="#cat-${esc(c.id)}" data-cat="${esc(c.id)}">${esc(c.name)}</a>`).join("");
    $("#menuSections").innerHTML = CATS.map((c) => `
      <section class="cat" id="cat-${esc(c.id)}" aria-labelledby="cat-${esc(c.id)}-t">
        <header class="cat__head">
          ${art(c.icon || "bowl", "cat__icon")}
          <div>
            ${c.local ? `<p class="cat__local">${esc(c.local)}</p>` : ""}
            <h3 class="cat__title" id="cat-${esc(c.id)}-t">${esc(c.name)}</h3>
            ${c.blurb ? `<p class="cat__blurb">${esc(c.blurb)}</p>` : ""}
          </div>
        </header>
        <div class="items">${MENU.items.filter((it) => it.category === c.id).map(itemCard).join("")}</div>
      </section>`).join("");

    const rank = (it) => (typeof it.featured === "number" ? it.featured : 50);
    const feat = MENU.items.filter((it) => it.featured && !it.soldOut).sort((a, b) => rank(a) - rank(b)).slice(0, 4);
    if (feat.length) $("#featGrid").innerHTML = feat.map(featCard).join("");
    else $("#featGrid").closest("section").hidden = true;
  }

  /* ================================================================
     DIALOGS
     ================================================================ */
  const DIALOGS = [itemDlg, cartDlg, coDlg];
  const anyOpen = () => DIALOGS.some((d) => d.open);
  function openDlg(d) {
    if (typeof d.showModal !== "function") d.setAttribute("open", "");
    else if (!d.open) d.showModal();
    document.body.classList.add("modal-open");
  }
  function closeDlg(d) { if (d.open) d.close(); }
  DIALOGS.forEach((d) => {
    d.addEventListener("click", (e) => {
      if (e.target !== d && !e.target.closest("[data-close]")) return;
      d.close();
      const go = e.target.closest && e.target.closest("[data-goto]");
      if (go) { const t = $(go.dataset.goto); if (t) t.scrollIntoView({ behavior: "smooth" }); }
    });
    d.addEventListener("close", () => { if (!anyOpen()) document.body.classList.remove("modal-open"); });
  });

  /* ---------- dish sheet ---------- */
  let sheet = null;

  function openItem(it) {
    sheet = { it, qty: 1 };
    const artEl = $("#itemArt");
    artEl.className = `sheet__art sheet__art--${esc(it.category)}`;
    artEl.innerHTML = photoOK(it) ? `<img src="${esc(it.photo)}" alt="">` : art(iconOf(it));
    $("#itemLocal").textContent = it.local || "";
    $("#itemTitle").textContent = it.name;
    $("#itemTags").innerHTML = (it.tags || []).map(tagHTML).join("");
    $("#itemDesc").textContent = it.description || "";
    $("#itemAllergens").hidden = !it.allergens;
    $("#itemAllergens").textContent = it.allergens ? `Contains: ${it.allergens}` : "";

    const sizes = sizesOf(it);
    let html = "";
    if (sizes.length > 1) {
      html += `<fieldset class="opt-group"><legend>Choose a size</legend>${sizes.map((s, i) => `
        <label class="opt">
          <input type="radio" name="size" value="${i}"${i === 0 ? " checked" : ""}>
          <span class="opt__label"><strong>${esc(s.label)}</strong>${s.detail ? `<span>${esc(s.detail)}</span>` : ""}${noticeOf(it, s) > BASE_NOTICE ? `<span class="opt__notice">Order ${noticeOf(it, s)} days ahead</span>` : ""}</span>
          <span class="opt__price">${money(s.price)}</span>
        </label>`).join("")}</fieldset>`;
    }
    const ch = it.choice && it.choice.options && it.choice.options.length ? it.choice : null;
    if (ch) {
      html += `<fieldset class="opt-group"><legend>${esc(ch.label || "Choose one")}</legend><div class="pill-row">${ch.options.map((o, i) => `
        <label class="pill"><input type="radio" name="choice" value="${esc(o)}"${i === 0 ? " checked" : ""}><span>${esc(o)}</span></label>`).join("")}</div></fieldset>`;
    }
    $("#itemOptions").innerHTML = html;
    updateSheet();
    openDlg(itemDlg);
    $(".sheet__body", itemDlg).scrollTop = 0;
  }

  const sheetSize = () => {
    const r = $('#itemForm input[name="size"]:checked');
    return sizesOf(sheet.it)[r ? Number(r.value) : 0];
  };

  function updateSheet() {
    if (!sheet) return;
    $("#itemQty").textContent = sheet.qty;
    $('#itemForm [data-step="-1"]').disabled = sheet.qty <= 1;
    const btn = $("#itemAddBtn");
    btn.disabled = !!sheet.it.soldOut;
    btn.textContent = sheet.it.soldOut ? "Sold out" : `Add to order · ${money2(sheetSize().price * sheet.qty)}`;
  }

  $("#itemForm").addEventListener("change", updateSheet);
  $("#itemForm").addEventListener("click", (e) => {
    const b = e.target.closest("[data-step]");
    if (!b || !sheet) return;
    sheet.qty = Math.min(99, Math.max(1, sheet.qty + Number(b.dataset.step)));
    updateSheet();
  });
  $("#itemForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!sheet || sheet.it.soldOut) return;
    const ch = $('#itemForm input[name="choice"]:checked');
    addLine(sheet.it.id, sheetSize().label, ch ? ch.value : "", sheet.qty);
    closeDlg(itemDlg);
  });

  document.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add]");
    if (add) {
      const it = ITEMS.get(add.dataset.add);
      if (it) { if (needsChoice(it)) openItem(it); else addLine(it.id, sizesOf(it)[0].label, "", 1); }
      return;
    }
    const open = e.target.closest("[data-open]");
    if (open) { const it = ITEMS.get(open.dataset.open); if (it) openItem(it); }
  });

  /* ---------- toast ---------- */
  let toastTimer = 0;
  function toast(msg) {
    $("#toastMsg").textContent = msg;
    $("#toastBtn").hidden = !cart.length;
    const t = $("#toast");
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
  }
  $("#toastBtn").addEventListener("click", () => { $("#toast").classList.remove("show"); openDlg(cartDlg); });

  /* ================================================================
     CART DRAWER
     ================================================================ */
  function renderCartUI() {
    const n = count();
    const sub = subtotal();
    $("#cartCount").textContent = n;
    const btn = $("#cartBtn");
    btn.classList.toggle("has-items", n > 0);
    btn.setAttribute("aria-label", `Your order, ${n} item${n === 1 ? "" : "s"}`);
    $("#cartBar").hidden = n === 0;
    document.body.classList.toggle("has-cart", n > 0);
    $("#cartBarCount").textContent = n;
    $("#cartBarTotal").textContent = money2(sub);

    const per = {};
    cart.forEach((l) => { per[l.id] = (per[l.id] || 0) + l.qty; });
    $$("[data-count]").forEach((el) => {
      const c = per[el.dataset.count] || 0;
      el.hidden = !c;
      el.innerHTML = c ? `${icon("check")}${c} in order` : "";
    });

    renderDrawer();
    if (coDlg.open && !form.hidden) {
      if (!cart.length) closeDlg(coDlg);
      else { renderWhen(); renderSummary(); }
    }
  }

  function renderDrawer() {
    const body = $("#cartBody");
    const foot = $("#cartFoot");
    if (!cart.length) {
      body.innerHTML = `<div class="empty">${art("rice", "empty__art")}<h3>Your order is empty</h3>
        <p>Add a few favorites from the menu. Lumpia is always a good start!</p>
        <button type="button" class="btn btn--primary" data-close data-goto="#menu">Browse the menu</button></div>`;
      foot.hidden = true;
      return;
    }
    const sub = subtotal();
    const notice = cartNotice();
    body.innerHTML = cart.map((l) => {
      const it = ITEMS.get(l.id);
      const k = esc(keyOf(l));
      return `<div class="line">
        <div><p class="line__name">${esc(it.name)}</p>${variantOf(l) ? `<p class="line__variant">${esc(variantOf(l))}</p>` : ""}</div>
        <p class="line__price">${money2(l.qty * l.price)}</p>
        <div class="line__actions">
          <div class="stepper stepper--sm" role="group" aria-label="Quantity of ${esc(it.name)}">
            <button type="button" data-line="${k}" data-d="-1" aria-label="${l.qty === 1 ? "Remove" : "One less"} ${esc(it.name)}">${icon(l.qty === 1 ? "trash" : "minus")}</button>
            <output>${l.qty}</output>
            <button type="button" data-line="${k}" data-d="1" aria-label="One more ${esc(it.name)}">${icon("plus")}</button>
          </div>
          <span class="line__each">${money(l.price)} each</span>
        </div>
      </div>`;
    }).join("") + (notice > BASE_NOTICE
      ? `<p class="note">${icon("clock")}<span>Party trays and large orders need ${notice} days' notice. You'll see the earliest day at checkout.</span></p>`
      : "");

    let promo = "";
    if (DELIVERY_ON && D.freeOver) {
      const left = D.freeOver - sub;
      promo = left > 0
        ? `<div class="promo"><p><span>Add <strong>${money2(left)}</strong> more for free delivery</span></p><div class="progress"><span style="width:${Math.min(100, (sub / D.freeOver) * 100).toFixed(1)}%"></span></div></div>`
        : `<div class="promo promo--ok"><p>${icon("check")}<span>You've unlocked <strong>free delivery!</strong></span></p></div>`;
    }
    foot.hidden = false;
    foot.innerHTML = `${promo}
      <div class="summary-row"><span>Subtotal</span><strong>${money2(sub)}</strong></div>
      <button type="button" class="btn btn--primary btn--lg btn--block" id="toCheckout">Checkout · ${money2(sub)}</button>
      <p class="fineprint center">Next: delivery or pickup, and a day &amp; time.</p>`;
  }

  $("#cartBody").addEventListener("click", (e) => {
    const b = e.target.closest("[data-line]");
    if (!b) return;
    const key = b.dataset.line;
    const d = b.dataset.d;
    changeQty(key, Number(d));
    const again = $$("#cartBody [data-line]").find((x) => x.dataset.line === key && x.dataset.d === d);
    (again || $("#cartTitle")).focus();
  });
  $("#cartFoot").addEventListener("click", (e) => {
    if (e.target.closest("#toCheckout")) { closeDlg(cartDlg); openCheckout(); }
  });
  $("#cartBtn").addEventListener("click", () => openDlg(cartDlg));
  $("#cartBarBtn").addEventListener("click", () => openDlg(cartDlg));

  /* ================================================================
     CHECKOUT
     ================================================================ */
  let addr = { key: "", result: null, pending: null };
  let addrTimer = 0;
  let busy = false;

  const orderType = () => {
    const r = form.querySelector('input[name="type"]:checked');
    return r ? r.value : DELIVERY_ON ? "delivery" : "pickup";
  };
  const checkedVal = (name) => (form.querySelector(`input[name="${name}"]:checked`) || {}).value || "";

  function openCheckout() {
    if (!cart.length) return;
    form.hidden = false;
    $("#sendView").hidden = true;
    $("#doneView").hidden = true;
    $("#checkoutTitle").textContent = "Checkout";
    $("#checkoutBack").style.visibility = "";
    $("#formErr").hidden = true;
    renderWhen();
    syncType();
    openDlg(coDlg);
    form.scrollTop = 0;
    if (orderType() === "delivery") scheduleAddr(true);
  }
  $("#checkoutBack").addEventListener("click", () => { closeDlg(coDlg); openDlg(cartDlg); });

  function syncType() {
    const del = orderType() === "delivery";
    $("#addrSec").hidden = !del;
    ["street", "unit", "city", "zip"].forEach((n) => { F[n].disabled = !del; });
    $("#pickupNote").hidden = del;
    let i = 0;
    $$(".fsec", form).forEach((s) => { const n = $(".n", s); if (n && !s.hidden) n.textContent = ++i; });
    renderSummary();
  }

  function renderWhen() {
    const notice = cartNotice();
    const dates = availableDates(notice);
    const prev = checkedVal("date");
    $("#dateChips").innerHTML = dates.length
      ? dates.map((d) => `<label class="dchip"><input type="radio" name="date" value="${isoDay(d)}"${prev === isoDay(d) ? " checked" : ""}><span><small>${fmtDay(d, { weekday: "short" })}</small><strong>${fmtDay(d, { day: "numeric" })}</strong><small>${fmtDay(d, { month: "short" })}</small></span></label>`).join("")
      : '<p class="hint">No open days in the next two weeks. Please text us!</p>';
    const prevSlot = checkedVal("slot");
    $("#slotChips").innerHTML = (O.timeSlots || [])
      .map((s) => `<label class="pill"><input type="radio" name="slot" value="${esc(s)}"${prevSlot === s ? " checked" : ""}><span>${icon("clock")}${esc(s)}</span></label>`).join("");
    const first = dates[0] ? longDay(dates[0]) : "";
    $("#noticeHint").innerHTML = notice > BASE_NOTICE
      ? `${icon("clock")}<span>Your order has party-size items, so the earliest day is <strong>${first}</strong>.</span>`
      : `${icon("clock")}<span>${CUTOFF != null ? `Order by ${hourLabel(CUTOFF)} for the next day. ` : ""}Earliest: <strong>${first}</strong>.</span>`;
  }

  function renderSummary() {
    if (!cart.length) return;
    const sub = subtotal();
    const del = orderType() === "delivery";
    const fee = del ? feeFor(sub) : 0;
    const total = sub + fee;
    let h = `<ul class="sum-lines">${cart.map((l) => `<li><span><b>${l.qty}×</b> ${esc(ITEMS.get(l.id).name)}${variantOf(l) ? ` <small>${esc(variantOf(l))}</small>` : ""}</span><span>${money2(l.qty * l.price)}</span></li>`).join("")}</ul>
      <div class="summary-row"><span>Subtotal</span><span>${money2(sub)}</span></div>`;
    if (del) h += `<div class="summary-row"><span>Delivery</span><span>${fee ? money2(fee) : '<b class="free">FREE</b>'}</span></div>`;
    h += `<div class="summary-row total"><span>Total</span><span>${money2(total)}</span></div>`;
    if (del && D.minimum && sub < D.minimum) {
      h += `<p class="note note--warn">${icon("info")}<span>Delivery orders need at least ${money2(D.minimum)} of food. Add ${money2(D.minimum - sub)} more, or choose pickup.</span></p>`;
    } else if (del && fee && D.freeOver && D.freeOver - sub <= 20) {
      h += `<p class="note">${icon("info")}<span>Add ${money2(D.freeOver - sub)} more for free delivery.</span></p>`;
    }
    $("#coSummary").innerHTML = h;
    if (!busy) $("#placeBtn").textContent = `${ONLINE ? "Place order" : "Send my order"} · ${money2(total)}`;
  }

  /* address check inside checkout */
  const addrKey = () => [F.street.value, F.city.value, digits(F.zip.value).slice(0, 5)].map((v) => v.trim().toLowerCase()).join("|");

  function scheduleAddr(now) {
    clearTimeout(addrTimer);
    if (orderType() !== "delivery") return;
    if (F.street.value.trim().length < 4 || digits(F.zip.value).length < 5) {
      addr = { key: "", result: null, pending: null };
      showResult($("#addrResult"), null);
      return;
    }
    addrTimer = setTimeout(runAddr, now ? 0 : 1000);
  }

  const switchBtn = () => (PICKUP_ON ? ' <button type="button" class="link-btn" data-switch-pickup>Switch to pickup</button>' : "");

  function runAddr() {
    const key = addrKey();
    if (addr.key === key && (addr.pending || addr.result)) return addr.pending || Promise.resolve(addr.result);
    addr = { key, result: null, pending: null };
    showResult($("#addrResult"), { status: "loading", msg: "Checking your address…" });
    const p = checkAddress(F.street.value, F.city.value, F.zip.value).then((r) => {
      if (addr.key === key) {
        addr.result = r;
        addr.pending = null;
        showResult($("#addrResult"), r, r.status === "no" ? switchBtn() : "");
      }
      return r;
    });
    addr.pending = p;
    return p;
  }

  form.addEventListener("change", (e) => {
    if (e.target.name === "type") { syncType(); $("#formErr").hidden = true; scheduleAddr(true); }
    if (e.target.name === "date" || e.target.name === "slot") $("#whenErr").hidden = true;
  });
  form.addEventListener("input", (e) => {
    if (e.target.getAttribute("aria-invalid") === "true") setErr(e.target, "");
    if (["street", "city", "zip"].includes(e.target.name)) scheduleAddr(false);
  });
  ["street", "city", "zip"].forEach((n) => F[n].addEventListener("blur", () => scheduleAddr(true)));
  F.phone.addEventListener("blur", () => { const d = phone10(F.phone.value); if (d.length === 10) F.phone.value = fmtPhone(d); });
  coDlg.addEventListener("click", (e) => {
    if (!e.target.closest("[data-switch-pickup]")) return;
    const r = form.querySelector('input[name="type"][value="pickup"]');
    if (!r) return;
    r.checked = true;
    syncType();
    $("#formErr").hidden = true;
    r.focus();
  });

  /* validation */
  function setErr(input, msg) {
    const field = input.closest(".field");
    if (!field) return;
    let p = $(".err", field);
    if (!p) { p = document.createElement("p"); p.className = "err"; p.id = `${input.id}-err`; field.appendChild(p); }
    if (msg) {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", p.id);
      p.textContent = msg;
      p.hidden = false;
    } else {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
      p.hidden = true;
    }
  }

  function validate() {
    const bad = [];
    const need = (el, ok, msg) => { setErr(el, ok ? "" : msg); if (!ok) bad.push(el); };
    need(F.name, F.name.value.trim().length >= 2, "Please enter your name.");
    need(F.phone, phone10(F.phone.value).length === 10, "Please enter a 10-digit mobile number so we can text you.");
    const em = F.email.value.trim();
    need(F.email, !em || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em), "That email address doesn't look right.");
    if (orderType() === "delivery") {
      need(F.street, F.street.value.trim().length >= 4, "Please enter your street address.");
      need(F.city, F.city.value.trim().length >= 2, "Please enter your city.");
      need(F.zip, /^\d{5}$/.test(digits(F.zip.value).slice(0, 5)), "Please enter a 5-digit ZIP code.");
    }
    const date = checkedVal("date");
    const slot = checkedVal("slot");
    const we = $("#whenErr");
    we.textContent = !date ? "Please choose a day." : !slot ? "Please choose a time." : "";
    we.hidden = !!(date && slot);
    if (!date) bad.push(form.querySelector('input[name="date"]') || we);
    else if (!slot) bad.push(form.querySelector('input[name="slot"]') || we);
    return bad.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  }

  function setBusy(on, label) {
    busy = on;
    const b = $("#placeBtn");
    b.disabled = on;
    if (on) b.innerHTML = `<span class="spinner" aria-hidden="true"></span> ${esc(label)}`;
    else renderSummary();
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy || !cart.length) return;
    const err = $("#formErr");
    err.hidden = true;
    const bad = validate();
    if (bad.length) {
      bad[0].focus({ preventScroll: true });
      bad[0].scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    const del = orderType() === "delivery";
    const sub = subtotal();
    if (del && D.minimum && sub < D.minimum) {
      err.textContent = `Delivery orders need at least ${money2(D.minimum)} of food. Add a little more, or choose pickup.`;
      err.hidden = false;
      return;
    }
    let check = null;
    if (del) {
      setBusy(true, "Checking your address…");
      check = await Promise.race([runAddr(), sleep(12000).then(() => ({ status: "maybe" }))]);
      setBusy(false);
      if (check.status === "no") {
        err.innerHTML = `This address is outside our delivery area.${switchBtn()}`;
        err.hidden = false;
        $("#addrResult").scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }
    }
    const order = buildOrder(check);
    rememberCustomer();
    if (ONLINE) {
      setBusy(true, "Sending your order…");
      try {
        await postOrder(order);
        setBusy(false);
        finish(order, true);
      } catch (e2) {
        setBusy(false);
        showSend(order, "We couldn't send your order online just now, so please text it to us instead.");
      }
    } else {
      showSend(order);
    }
  });

  function rememberCustomer() {
    if (!$("#fRemember").checked) { forget(INFO_KEY); return; }
    save(INFO_KEY, {
      name: F.name.value.trim(), phone: F.phone.value.trim(), email: F.email.value.trim(),
      street: F.street.value.trim(), unit: F.unit.value.trim(), city: F.city.value.trim(), zip: F.zip.value.trim(),
      type: orderType(), payment: checkedVal("payment"),
    });
  }

  function prefill() {
    const s = load(INFO_KEY);
    if (!s) return;
    ["name", "phone", "email", "street", "unit", "city", "zip"].forEach((k) => { if (s[k]) F[k].value = s[k]; });
    const t = form.querySelector(`input[name="type"][value="${s.type === "pickup" ? "pickup" : "delivery"}"]`);
    if (t && !t.closest("[hidden]")) t.checked = true;
    const pay = $$('input[name="payment"]', form).find((r) => r.value === s.payment);
    if (pay) pay.checked = true;
  }

  function buildOrder(check) {
    const del = orderType() === "delivery";
    const sub = subtotal();
    const fee = del ? feeFor(sub) : 0;
    const dateVal = checkedVal("date");
    const unit = F.unit.value.trim();
    return {
      id: `${O.orderPrefix || "ORDER"}-${Math.floor(1000 + Math.random() * 9000)}`,
      type: del ? "delivery" : "pickup",
      day: longDay(new Date(dateVal + "T00:00:00Z")),
      slot: checkedVal("slot"),
      name: F.name.value.trim(),
      phone: fmtPhone(phone10(F.phone.value)),
      email: F.email.value.trim(),
      address: del ? `${F.street.value.trim()}${unit ? `, ${unit}` : ""}, ${F.city.value.trim()}, CA ${digits(F.zip.value).slice(0, 5)}` : "",
      verified: !del || !!(check && check.status === "ok"),
      payment: checkedVal("payment"),
      notes: F.notes.value.trim(),
      lines: cart.map((l) => ({ qty: l.qty, name: ITEMS.get(l.id).name, variant: [l.size, l.choice].filter(Boolean).join(", "), total: l.qty * l.price })),
      subtotal: sub, fee, total: sub + fee,
    };
  }

  function orderText(o) {
    const L = [
      `Hi ${C.businessName}! I'd like to place an order.`, "",
      `ORDER ${o.id}`,
      `${o.type === "delivery" ? "Delivery" : "Pickup"}: ${o.day}, ${o.slot}`, "",
    ];
    o.lines.forEach((l) => L.push(`${l.qty} x ${l.name}${l.variant ? ` (${l.variant})` : ""} - ${money2(l.total)}`));
    L.push("", `Subtotal: ${money2(o.subtotal)}`);
    if (o.type === "delivery") L.push(`Delivery: ${o.fee ? money2(o.fee) : "FREE"}`);
    L.push(`Total: ${money2(o.total)}`);
    if (o.payment) L.push(`Paying with: ${o.payment}`);
    L.push("", `Name: ${o.name}`, `Phone: ${o.phone}`);
    if (o.email) L.push(`Email: ${o.email}`);
    if (o.type === "delivery") L.push(`Address: ${o.address}${o.verified ? "" : " (please confirm delivery)"}`);
    if (o.notes) L.push(`Notes: ${o.notes}`);
    return L.join("\n").replace(/[\u2013\u2014]/g, "-").replace(/[\u2018\u2019]/g, "'");
  }

  const mailHref = (o, body) => `mailto:${C.email}?subject=${encodeURIComponent(`New order ${o.id} from ${o.name}`)}&body=${encodeURIComponent(body.replace(/\n/g, "\r\n"))}`;

  async function postOrder(o) {
    const items = o.lines.map((l) => `${l.qty} x ${l.name}${l.variant ? ` (${l.variant})` : ""} - ${money2(l.total)}`).join("\n");
    const body = Object.assign({
      _subject: `New order ${o.id} from ${o.name}`,
      subject: `New order ${o.id} from ${o.name}`,
      order: o.id, name: o.name, phone: o.phone, type: o.type, when: `${o.day}, ${o.slot}`,
      address: o.address || "Pickup", items, total: money2(o.total), payment: o.payment, notes: o.notes || "-",
      message: orderText(o),
    }, o.email ? { email: o.email } : {}, C.orderFormFields || {});
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const res = await fetch(C.orderFormEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
        signal: ctl.signal,
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
    } finally { clearTimeout(timer); }
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fall back below */ }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
      ($("dialog[open]") || document.body).appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  function showSend(o, warn) {
    const msg = orderText(o);
    form.hidden = true;
    $("#doneView").hidden = true;
    $("#checkoutBack").style.visibility = "hidden";
    $("#checkoutTitle").textContent = "Send your order";
    const v = $("#sendView");
    v.hidden = false;
    v.innerHTML = `<div class="send">
      ${warn ? `<p class="note note--warn">${icon("info")}<span>${esc(warn)}</span></p>` : ""}
      <div class="send__head">
        <span class="send__icon">${icon("chat")}</span>
        <div>
          <h3>Last step: text us your order</h3>
          <p>Tap the button and your messages app opens with your order to <strong class="nowrap">${esc(C.phoneDisplay)}</strong> already typed out. Just hit <strong>Send</strong> and we'll text back to confirm.</p>
        </div>
      </div>
      <div class="ticket">
        <div class="ticket__row"><span>Order</span><strong>${esc(o.id)}</strong></div>
        <div class="ticket__row"><span>${o.type === "delivery" ? "Delivery" : "Pickup"}</span><strong>${esc(o.day)}, ${esc(o.slot)}</strong></div>
        <div class="ticket__row"><span>Total${o.payment ? ` (${esc(o.payment)})` : ""}</span><strong>${money2(o.total)}</strong></div>
      </div>
      <a class="btn btn--primary btn--lg btn--block" id="smsBtn" href="${esc(smsHref(msg))}">${icon("chat")} Text my order</a>
      ${C.email ? `<a class="btn btn--soft btn--block" id="mailBtn" href="${esc(mailHref(o, msg))}">${icon("mail")} Email it instead</a>` : ""}
      <button type="button" class="btn btn--soft btn--block" id="copyBtn">${icon("copy")} <span>Copy order details</span></button>
      <details class="send__preview"><summary>Preview the message</summary><pre>${esc(msg)}</pre></details>
      <p class="fineprint">On a computer? Copy your order and text it to <span class="nowrap">${esc(C.phoneDisplay)}</span>${C.email ? `, or email it to ${esc(C.email)}` : ""}.</p>
      <hr>
      <button type="button" class="btn btn--outline btn--block" id="sentBtn">${icon("check")} I've sent my order</button>
      <button type="button" class="link-btn" id="editBtn">Go back and edit</button>
    </div>`;
    const sent = $("#sentBtn", v);
    $$("#smsBtn, #mailBtn", v).forEach((a) => a.addEventListener("click", () => setTimeout(() => sent.classList.add("pulse"), 1200)));
    $("#copyBtn", v).addEventListener("click", async (e) => {
      const label = $("span", e.currentTarget);
      const ok = await copyText(msg);
      label.textContent = ok ? "Copied! Paste it into a text to us" : "Couldn't copy. Use the preview below";
      if (ok) sent.classList.add("pulse");
    });
    sent.addEventListener("click", () => finish(o, false));
    $("#editBtn", v).addEventListener("click", () => {
      v.hidden = true;
      form.hidden = false;
      $("#checkoutTitle").textContent = "Checkout";
      $("#checkoutBack").style.visibility = "";
    });
    v.scrollTop = 0;
    $("#smsBtn", v).focus({ preventScroll: true });
  }

  function finish(o, online) {
    form.hidden = true;
    $("#sendView").hidden = true;
    $("#checkoutBack").style.visibility = "hidden";
    $("#checkoutTitle").textContent = "Salamat po!";
    F.notes.value = "";
    cart = [];
    commit();
    const v = $("#doneView");
    v.hidden = false;
    v.innerHTML = `<div class="done">
      <svg class="done__art" viewBox="0 0 64 64" aria-hidden="true"><use href="#i-pot"/></svg>
      <h3>${online ? "Order received!" : "Thank you!"}</h3>
      <p>${online
        ? `Your order <strong>${esc(o.id)}</strong> is in. We'll text you at <strong>${esc(o.phone)}</strong> to confirm your ${o.type} on <strong>${esc(o.day)}, ${esc(o.slot)}</strong>.`
        : `Once your text is sent, we'll reply to confirm your ${o.type} on <strong>${esc(o.day)}, ${esc(o.slot)}</strong>.`}</p>
      <p class="fineprint">Questions? Text us at <a class="nowrap" href="${esc(smsHref(""))}">${esc(C.phoneDisplay)}</a>.</p>
      <button type="button" class="btn btn--primary btn--lg" data-close>Back to the menu</button>
    </div>`;
    v.scrollTop = 0;
    $("button", v).focus({ preventScroll: true });
  }

  /* ================================================================
     STANDALONE "DO WE DELIVER TO YOU?" CHECKER
     ================================================================ */
  $("#checker").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = $("#checkInput");
    const out = $("#checkResult");
    const raw = input.value.trim();
    if (!raw) { input.focus(); return; }
    // The ZIP is the last 5-digit number that isn't the house number at the start.
    const all = Array.from(raw.matchAll(/\b(\d{5})(?:-\d{4})?\b/g));
    let zm = all.length ? all[all.length - 1] : null;
    if (zm && zm.index === 0 && raw.slice(zm[0].length).trim()) zm = null;
    const zip = zm ? zm[1] : "";
    let street = zm ? raw.slice(0, zm.index) + raw.slice(zm.index + zm[0].length) : raw;
    street = street.replace(/\b(CA|Calif|California)\b\.?/gi, " ").replace(/\s{2,}/g, " ").replace(/^[\s,]+|[\s,]+$/g, "");
    showResult(out, { status: "loading", msg: "Checking…" });
    const r = await checkAddress(street, "", zip);
    showResult(out, r, r.status === "ok" ? ` <a class="link-arrow" href="#menu">Start your order ${icon("arrow")}</a>` : "");
    if (r.point && mapApi) mapApi.show(r.point, r.status);
  });

  /* ================================================================
     SETTINGS → PAGE
     ================================================================ */
  function fillConfig() {
    const pays = O.payments || [];
    const payLower = joinOr(pays.map((p) => (/^(cash|card|check|credit card|debit card)$/i.test(p) ? p.toLowerCase() : p)));
    const vals = {
      businessName: C.businessName,
      tagline: C.tagline,
      phone: C.phoneDisplay,
      cutoff: CUTOFF != null ? hourLabel(CUTOFF) : "",
      paymentsLower: payLower,
      minutes: String(MAX_MIN),
      fee: money(Number(D.fee) || 0),
      freeOver: D.freeOver ? `${money(D.freeOver)}+` : "—",
      minimum: D.minimum ? money(D.minimum) : "None",
      openDays: dayRanges(),
      slots: (O.timeSlots || []).join(" · "),
    };
    $$("[data-cfg]").forEach((el) => { const v = vals[el.dataset.cfg]; if (v) el.textContent = v; });
    $$('[data-href="sms"]').forEach((a) => { a.href = smsHref(""); });

    const A = C.announcement || {};
    if (A.text && (!A.showUntil || isoDay(laNow().date) <= A.showUntil)) {
      const a = $("#announce");
      a.textContent = A.text;
      a.hidden = false;
    }

    const next = availableDates(BASE_NOTICE)[0];
    if (next) {
      $("#nextAvail").innerHTML = `${icon("calendar")}<span>Next available: <strong>${longDay(next)}</strong>${CUTOFF != null ? ` · order by ${hourLabel(CUTOFF)} the day before` : ""}</span>`;
    }

    $("#areas").innerHTML = (D.areas || []).map((a) => `<li>${icon("pin")}${esc(a)}</li>`).join("");
    if ((O.timeSlots || []).length) $("#footerSlots").innerHTML = O.timeSlots.map(esc).join("<br>");
    $("#year").textContent = new Date().getFullYear();
    if (C.permitNumber) { $("#permit").textContent = `MEHKO permit #${C.permitNumber}`; $("#permit").hidden = false; }
    const soc = [["instagram", "Instagram"], ["facebook", "Facebook"]].filter(([k]) => C[k]);
    if (soc.length) {
      $("#social").innerHTML = soc.map(([k, l]) => `<a href="${esc(C[k])}" target="_blank" rel="noopener">${l}</a>`).join(" · ");
      $("#social").hidden = false;
    }
    if (C.email) {
      $("#footerEmail").innerHTML = `<a href="mailto:${esc(C.email)}">${esc(C.email)}</a>`;
      $("#footerEmail").hidden = false;
    }

    $("#feeNote").textContent = D.fee
      ? `${money(D.fee)} fee${D.freeOver ? ` · free over ${money(D.freeOver)}` : ""}`
      : "Free delivery";
    $("#pickupNote").textContent = P.note || "";
    $("#payChips").innerHTML = pays
      .map((p, i) => `<label class="pill"><input type="radio" name="payment" value="${esc(p)}"${i === 0 ? " checked" : ""}><span>${esc(p)}</span></label>`).join("");
    if (!pays.length) $("#payChips").closest(".fsec").hidden = true;
    if (!DELIVERY_ON) {
      $("#optDelivery").hidden = true;
      form.querySelector('input[name="type"][value="pickup"]').checked = true;
      $(".seg", form).style.gridTemplateColumns = "1fr";
    }
    if (!PICKUP_ON) { $("#optPickup").hidden = true; $(".seg", form).style.gridTemplateColumns = "1fr"; }

    const url = location.origin + location.pathname;
    const ld = {
      "@context": "https://schema.org", "@type": "FoodEstablishment",
      name: C.businessName, description: "Filipino home cooking in Lake Elsinore, CA", servesCuisine: "Filipino",
      telephone: SMS_NUM, url, hasMenu: url + "#menu", priceRange: "$$",
      address: { "@type": "PostalAddress", addressLocality: "Lake Elsinore", addressRegion: "CA", addressCountry: "US" },
      areaServed: (D.areas || []).map((a) => ({ "@type": "Place", name: `${a}, CA` })),
    };
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(ld);
    document.head.appendChild(s);
  }

  /* ---------- category chips follow the scroll ---------- */
  function initScrollSpy() {
    const nav = $("#catNav");
    const chips = $$(".chip", nav);
    if (!chips.length || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((ents) => {
      ents.forEach((en) => {
        if (!en.isIntersecting) return;
        const id = en.target.id.slice(4);
        chips.forEach((c) => {
          const on = c.dataset.cat === id;
          c.classList.toggle("is-active", on);
          if (on) {
            c.setAttribute("aria-current", "true");
            nav.scrollTo({ left: c.offsetLeft - (nav.clientWidth - c.clientWidth) / 2, behavior: "smooth" });
          } else c.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-35% 0px -60% 0px" });
    $$(".cat").forEach((sec) => io.observe(sec));
  }

  const header = $("#siteHeader");
  const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 4);
  window.addEventListener("scroll", onScroll, { passive: true });

  // keep several open tabs in sync
  window.addEventListener("storage", (e) => {
    if (e.key !== CART_KEY) return;
    cart = (load(CART_KEY) || []).map(revive).filter(Boolean);
    renderCartUI();
  });

  /* ---------- start: each part on its own, so one problem can't break the rest ---------- */
  const failed = [];
  const step = (name, fn) => {
    try { fn(); } catch (err) {
      console.error(`[kusina] ${name} failed:`, err);
      failed.push(`${name} failed (${err && err.message})`);
    }
  };
  step("menu", renderMenu);
  step("settings", fillConfig);
  step("saved details", prefill);
  step("checkout", syncType);
  step("cart", renderCartUI);
  step("menu tabs", initScrollSpy);
  step("map", initMap);
  step("header", onScroll);
  step("link", () => { if (/^#cat-/.test(location.hash)) { const t = $(location.hash); if (t) t.scrollIntoView(); } });
  if (failed.length) (window.__kErrors = window.__kErrors || []).push(...failed);
  else window.__kReady = true;
})();
