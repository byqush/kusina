/* ==================================================================
   SITE SETTINGS  —  this is the main file to edit.
   ------------------------------------------------------------------
   Change the text between the quotes. Keep the quotes and commas.
   Dishes and prices live in menu.js.
   ================================================================== */
window.SITE_CONFIG = {
  /* ---------- Your business ---------- */
  businessName: "Kusina by the Lake",
  tagline: "Filipino home cooking",

  /* Customers text their order to this number.            ← CHANGE ME */
  phoneDisplay: "(951) 555-0142",   // how the number is shown on the site
  phoneNumber: "+19515550142",      // the same number: +1 followed by 10 digits

  /* Optional extras — leave "" to hide them */
  email: "",          // e.g. "kusinabythelake@gmail.com" → adds an "Email my order" button
  instagram: "",      // full link, e.g. "https://instagram.com/yourpage"
  facebook: "",       // full link
  permitNumber: "",   // your Riverside County MEHKO permit number (shown in the footer)

  /* Optional: receive orders straight in your email inbox instead of by text.
     Make a free form at https://formspree.io and paste its link here,
     e.g. "https://formspree.io/f/abcdwxyz". Leave "" to keep text-message ordering. */
  orderFormEndpoint: "",

  /* Banner across the top of the site. It hides itself after "showUntil".
     Set text to "" to turn it off. */
  announcement: {
    text: "🎄 Now taking Noche Buena & New Year's party-tray orders — trays need 2 days' notice!",
    showUntil: "2026-12-31",
  },

  /* ---------- Ordering ---------- */
  ordering: {
    openDays: ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],   // days you cook & deliver
    timeSlots: ["11:30 AM – 1:00 PM", "5:00 PM – 7:00 PM"], // delivery / pickup windows
    cutoffHour: 20,       // next-day orders close at 8 PM (24-hour clock: 20 = 8 PM)
    noticeDays: 1,        // order at least 1 day ahead (party trays ask for 2 — see menu.js)
    daysAhead: 14,        // how far ahead customers can schedule
    closedDates: ["2026-12-25", "2027-01-01"],              // days off, as "YYYY-MM-DD"
    payments: ["Cash", "Venmo", "Zelle"],                   // paid at delivery or pickup
    orderPrefix: "KBL",   // order numbers look like KBL-4821
    timeZone: "America/Los_Angeles",
  },

  /* ---------- Delivery ---------- */
  delivery: {
    enabled: true,
    fee: 5,               // delivery fee in dollars
    freeOver: 75,         // free delivery when the food total reaches this (0 = never free)
    minimum: 25,          // smallest food total we deliver
    maxDriveMinutes: 15,  // delivery zone = this many minutes' drive from the kitchen
    trafficFactor: 1.2,   // drive times are estimated for empty roads; 1.2 adds 20% for traffic

    /* Starting point for the drive-time check: downtown Lake Elsinore, so your home
       address never appears on the site. If you change it, use a nearby landmark —
       this file is public. */
    origin: { lat: 33.6681, lng: -117.3273 },
    mapRadiusMiles: 9,    // size of the shaded circle on the map (a visual guide only)

    /* ZIP codes, used when an exact street address can't be checked */
    alwaysDeliverZips: ["92530", "92532"],        // Lake Elsinore — always delivered
    nearbyZips: {                                  // fully inside the zone
      "92595": "Wildomar",
      "92587": "Canyon Lake & Quail Valley",
      "92883": "Temescal Valley",
    },
    partialZips: {                                 // only partly inside the zone
      "92562": "Murrieta",
      "92584": "Menifee",
      "92570": "Perris & Meadowbrook",
    },

    /* Neighborhoods listed on the site */
    areas: [
      "Lake Elsinore", "Wildomar", "Canyon Lake", "Lakeland Village", "Tuscany Hills",
      "Alberhill", "Horsethief Canyon", "Temescal Valley", "Meadowbrook", "Quail Valley",
    ],
  },

  /* ---------- Pickup ---------- */
  pickup: {
    enabled: true,
    note: "Pick up in Lake Elsinore. We'll text you the address when we confirm your order.",
  },
};
