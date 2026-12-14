# Kusina by the Lake — Filipino home cooking ordering site

A simple, fast website where customers in and around Lake Elsinore, CA can browse the menu,
build an order, pick delivery or pickup and a day/time, and send the order to you.

**Live site:** https://byqush.github.io/kusina/

## How ordering works

1. Customers add dishes to their order (plates, party trays, lumpia by the piece, desserts…).
2. At checkout they choose **delivery or pickup**, a **day and time window**, and enter their details.
3. For delivery, the site checks the address: Lake Elsinore is always in the zone, and other
   addresses must be within a **15-minute drive** (checked with OpenStreetMap).
4. The order opens in the customer's **text messages, already typed out** and addressed to your
   phone. They hit Send, and you text back to confirm. Customers pay at delivery or pickup
   (cash, Venmo or Zelle — nothing is charged online).

Orders also include an order number (like `KBL-4821`) so you can refer to them easily.

## Making changes (no coding needed)

All the settings are in two files. On GitHub, open the file, click the ✏️ pencil icon, make your
change, and click **Commit changes**. The live site updates in about a minute.

| What to change | File |
| --- | --- |
| Business name, **your phone number**, email, Instagram/Facebook, permit number | `config.js` |
| Cooking days, time windows, order cut-off time, holidays, payment methods | `config.js` → `ordering` |
| Delivery fee, free-delivery amount, minimum, 15-minute zone, ZIP codes, areas | `config.js` → `delivery` |
| Top banner message (e.g. holiday specials) | `config.js` → `announcement` |
| Dishes, descriptions, prices, sizes, "sold out", best-seller tags | `menu.js` |

**Before you share the site, change the phone number** in `config.js` (`phoneDisplay` and
`phoneNumber`) — it's a placeholder right now. If you rename the business, also update the
name in the `<title>` and `og:` lines at the top of `index.html` (that's what shows up when the
link is shared on Facebook or in a text).

### Adding food photos

Photos of your own dishes make a big difference. Upload them to a `photos` folder in this
repository (Add file → Upload files), then add a `photo` line to the dish in `menu.js`:

```js
photo: "photos/adobo.jpg",
```

Square-ish photos around 800×800 px work best. Dishes without a photo show a drawing instead.

### Getting orders by email instead (optional)

If you'd rather receive orders in your inbox, create a free form at
[formspree.io](https://formspree.io), copy its link (looks like `https://formspree.io/f/abcdwxyz`)
and paste it into `orderFormEndpoint` in `config.js`. Customers then tap **Place order** and you
get an email with everything — no texting step. If the form ever fails, the site falls back to
text-message ordering automatically.

## Running it on your computer

It's a plain static site (HTML, CSS, JavaScript — no build step). Open a terminal in this folder
and run `python -m http.server 8000`, then visit http://localhost:8000.

## Credits

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
Maps by [Leaflet](https://leafletjs.com). Drive times by [OSRM](https://project-osrm.org).
