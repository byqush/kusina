/* ==================================================================
   MENU  —  add, remove or change dishes here.
   ------------------------------------------------------------------
   A dish looks like this (only id, category, name and a price are required):

   {
     id: "chicken-adobo",            // unique name, no spaces
     category: "ulam",               // one of the category ids below
     name: "Chicken Adobo",
     local: "Adobong Manok",         // Filipino name (optional)
     description: "…",
     price: 14,                      // EITHER one price …
     sizes: [                        // … OR several sizes, each with its own price
       { label: "Plate", detail: "1 serving with rice", price: 14 },
       { label: "Half tray", detail: "serves 8–10", price: 65, noticeDays: 2 },
     ],
     choice: { label: "Noodles", options: ["Bihon", "Canton"] },  // optional pick-one
     tags: ["bestseller", "spicy", "vegetarian", "new"],           // optional
     allergens: "soy, wheat",        // optional
     featured: 1,                    // show in "Everyone's favorites" (1-4 = position)
     short: "…",                     // one-line blurb for the favorites row
     photo: "photos/adobo.jpg",      // optional: upload a photo and put its path here
     icon: "bowl",                   // drawing used when there's no photo:
                                     // bowl, lumpia, skewer, noodles, flan, egg, rice, drink
     soldOut: true,                  // optional: shows "Sold out" and can't be ordered
   }

   noticeDays: 2 on a size (or a dish) means it must be ordered 2 days ahead.
   ================================================================== */
window.MENU = {
  categories: [
    { id: "ulam", name: "Rice Plates & Trays", local: "Ulam", icon: "bowl",
      blurb: "Plates come with steamed jasmine rice. Feeding a crowd? Half trays serve 8–10 and full trays serve 15–20." },
    { id: "silog", name: "All-Day Breakfast", local: "Silog", icon: "egg",
      blurb: "Garlic fried rice (sinangag) + a sunny-side-up egg (itlog) + your favorite — with atchara on the side." },
    { id: "pancit", name: "Noodles", local: "Pancit", icon: "noodles",
      blurb: "Long noodles for a long life. No Filipino party is complete without a tray." },
    { id: "pica", name: "Lumpia & BBQ", local: "Pica-Pica", icon: "lumpia",
      blurb: "Crispy, saucy and made for sharing — fried and grilled fresh the day you get them." },
    { id: "dessert", name: "Desserts", local: "Panghimagas", icon: "flan",
      blurb: "Save room for something sweet." },
    { id: "sides", name: "Rice, Sides & Drinks", local: "Kanin at Inumin", icon: "drink",
      blurb: "Extra rice, tangy atchara and refreshing Filipino drinks." },
  ],

  items: [
    /* ---------------------------- ULAM ---------------------------- */
    {
      id: "chicken-adobo", category: "ulam", name: "Chicken Adobo", local: "Adobong Manok", icon: "bowl",
      description: "The Filipino classic: bone-in chicken braised low and slow in soy sauce, cane vinegar, lots of garlic, bay leaves and cracked black pepper.",
      sizes: [
        { label: "Plate", detail: "1 serving with rice", price: 14 },
        { label: "Half tray", detail: "serves 8–10", price: 65, noticeDays: 2 },
        { label: "Full tray", detail: "serves 15–20", price: 120, noticeDays: 2 },
      ],
      tags: ["bestseller"], allergens: "soy, wheat",
      featured: 2, short: "Slow-braised in soy, vinegar, garlic & bay leaf.",
    },
    {
      id: "lechon-kawali", category: "ulam", name: "Lechon Kawali", local: "Crispy Pork Belly", icon: "bowl",
      description: "Pork belly simmered with garlic and peppercorns, then fried until the skin crackles. Served with lechon sauce and spiced vinegar for dipping.",
      sizes: [
        { label: "Plate", detail: "1 serving with rice", price: 16 },
        { label: "Half tray", detail: "serves 8–10", price: 80, noticeDays: 2 },
        { label: "Full tray", detail: "serves 15–20", price: 150, noticeDays: 2 },
      ],
      allergens: "soy, wheat",
    },
    {
      id: "kare-kare", category: "ulam", name: "Kare-Kare", local: "Oxtail Peanut Stew", icon: "bowl",
      description: "Oxtail and tender beef simmered in a rich toasted peanut sauce with bok choy, eggplant and long beans. Bagoong (sautéed shrimp paste) on the side.",
      sizes: [
        { label: "Plate", detail: "1 serving with rice", price: 21 },
        { label: "Half tray", detail: "serves 8–10", price: 105, noticeDays: 2 },
        { label: "Full tray", detail: "serves 15–20", price: 195, noticeDays: 2 },
      ],
      allergens: "peanuts, shellfish",
    },
    {
      id: "beef-caldereta", category: "ulam", name: "Beef Caldereta", local: "Kalderetang Baka", icon: "bowl",
      description: "Beef chuck stewed until tender in a savory tomato sauce with potatoes, carrots, bell peppers and green olives, finished with liver spread and a little cheese.",
      sizes: [
        { label: "Plate", detail: "1 serving with rice", price: 17 },
        { label: "Half tray", detail: "serves 8–10", price: 85, noticeDays: 2 },
        { label: "Full tray", detail: "serves 15–20", price: 160, noticeDays: 2 },
      ],
      allergens: "dairy",
    },
    {
      id: "bicol-express", category: "ulam", name: "Bicol Express", local: "Spicy Coconut Pork", icon: "bowl",
      description: "Pork simmered in coconut milk with shrimp paste, garlic, ginger and plenty of chilies. Rich, creamy and properly spicy.",
      sizes: [
        { label: "Plate", detail: "1 serving with rice", price: 15 },
        { label: "Half tray", detail: "serves 8–10", price: 75, noticeDays: 2 },
        { label: "Full tray", detail: "serves 15–20", price: 140, noticeDays: 2 },
      ],
      tags: ["spicy"], allergens: "shellfish",
    },
    {
      id: "sinigang", category: "ulam", name: "Pork Sinigang", local: "Sinigang na Baboy", icon: "bowl",
      description: "Comforting sour tamarind soup with pork spare ribs, radish, long beans, eggplant, okra and kangkong (water spinach).",
      sizes: [
        { label: "Bowl", detail: "1 serving with rice", price: 16 },
        { label: "Family pot", detail: "serves 4–5, rice not included", price: 55 },
      ],
      allergens: "fish sauce",
    },
    {
      id: "chicken-inasal", category: "ulam", name: "Chicken Inasal", local: "Bacolod-Style Grilled Chicken", icon: "skewer",
      description: "A chicken leg quarter marinated in lemongrass, calamansi, ginger and garlic, grilled and basted with annatto oil. Comes with spiced vinegar.",
      sizes: [
        { label: "Plate", detail: "1 piece with rice", price: 15 },
        { label: "Family pack", detail: "6 pieces, rice not included", price: 65 },
      ],
    },
    {
      id: "ginataang-kalabasa", category: "ulam", name: "Ginataang Kalabasa", local: "Squash in Coconut Milk", icon: "bowl",
      description: "Kabocha squash and long beans simmered in coconut milk with garlic, ginger and onion. Made without meat or shrimp paste.",
      sizes: [
        { label: "Plate", detail: "1 serving with rice", price: 13 },
        { label: "Half tray", detail: "serves 8–10", price: 60, noticeDays: 2 },
      ],
      tags: ["vegetarian"],
    },

    /* ---------------------------- SILOG ---------------------------- */
    {
      id: "tapsilog", category: "silog", name: "Tapsilog", local: "Beef Tapa", icon: "egg",
      description: "Thin-sliced beef cured in garlic, soy and a touch of sugar, seared until caramelized. With garlic rice, a fried egg and atchara.",
      price: 14, tags: ["bestseller"], allergens: "soy, wheat, egg",
    },
    {
      id: "longsilog", category: "silog", name: "Longsilog", local: "Longganisa Sausage", icon: "egg",
      description: "Sweet, garlicky Filipino pork sausages pan-fried until sticky. With garlic rice, a fried egg and atchara.",
      price: 13, allergens: "egg",
    },
    {
      id: "tocilog", category: "silog", name: "Tocilog", local: "Sweet Pork Tocino", icon: "egg",
      description: "Sweet cured pork, caramelized in the pan. With garlic rice, a fried egg and atchara.",
      price: 13, allergens: "egg",
    },

    /* ---------------------------- PANCIT ---------------------------- */
    {
      id: "pancit", category: "pancit", name: "Pancit Bihon or Canton", local: "Stir-Fried Noodles", icon: "noodles",
      description: "Noodles stir-fried with chicken, shrimp, cabbage, carrots, snow peas and celery in a savory soy-garlic sauce. Calamansi on the side.",
      sizes: [
        { label: "Small", detail: "serves 2–3", price: 16 },
        { label: "Half tray", detail: "serves 8–10", price: 50, noticeDays: 2 },
        { label: "Full tray", detail: "serves 15–20", price: 90, noticeDays: 2 },
      ],
      choice: { label: "Noodles", options: ["Bihon (rice noodles)", "Canton (egg noodles)", "Half & half"] },
      tags: ["bestseller"], allergens: "shellfish, soy, wheat (canton)",
      featured: 4, short: "Party-size noodles with chicken & shrimp.",
    },
    {
      id: "palabok", category: "pancit", name: "Pancit Palabok", local: "Shrimp Sauce Noodles", icon: "noodles",
      description: "Rice noodles smothered in a garlicky shrimp-and-annatto sauce, topped with shrimp, crushed chicharrón, sliced egg, smoked fish flakes, scallions and fried garlic.",
      sizes: [
        { label: "Small", detail: "serves 2–3", price: 18 },
        { label: "Half tray", detail: "serves 8–10", price: 60, noticeDays: 2 },
        { label: "Full tray", detail: "serves 15–20", price: 110, noticeDays: 2 },
      ],
      allergens: "shellfish, fish, egg",
    },

    /* ---------------------------- LUMPIA & BBQ ---------------------------- */
    {
      id: "lumpia-shanghai", category: "pica", name: "Lumpiang Shanghai", local: "Crispy Pork Spring Rolls", icon: "lumpia",
      description: "Our most-ordered item: thin, crackly spring rolls filled with seasoned ground pork, carrots, onion and garlic. With sweet chili sauce.",
      sizes: [
        { label: "12 pieces", price: 12 },
        { label: "25 pieces", price: 22 },
        { label: "50 pieces", price: 40 },
        { label: "100 pieces", detail: "party size", price: 75, noticeDays: 2 },
      ],
      tags: ["bestseller"], allergens: "wheat, egg, soy",
      featured: 1, short: "Crispy pork spring rolls, rolled by hand.",
    },
    {
      id: "lumpia-gulay", category: "pica", name: "Vegetable Lumpia", local: "Lumpiang Gulay", icon: "lumpia",
      description: "Crispy rolls packed with sweet potato, green beans, carrots, cabbage and tofu. With garlic-vinegar dip.",
      sizes: [
        { label: "6 pieces", price: 10 },
        { label: "12 pieces", price: 18 },
      ],
      tags: ["vegetarian"], allergens: "wheat, soy",
    },
    {
      id: "pork-bbq", category: "pica", name: "Pork BBQ Skewers", local: "Inihaw na Baboy", icon: "skewer",
      description: "Filipino-style barbecue: pork shoulder marinated in soy, calamansi, garlic and banana ketchup, grilled and glazed until sticky and charred.",
      sizes: [
        { label: "5 skewers", price: 15 },
        { label: "10 skewers", price: 28 },
        { label: "25 skewers", detail: "party size", price: 65, noticeDays: 2 },
      ],
      tags: ["bestseller"], allergens: "soy, wheat",
      featured: 3, short: "Sweet, smoky, charred pork on a stick.",
    },

    /* ---------------------------- DESSERTS ---------------------------- */
    {
      id: "leche-flan", category: "dessert", name: "Leche Flan", local: "Caramel Custard", icon: "flan",
      description: "Silky, dense custard made with egg yolks and milk under a layer of golden caramel. One llanera serves 4–6.",
      sizes: [
        { label: "1 llanera", price: 14 },
        { label: "3 llaneras", price: 39 },
      ],
      tags: ["bestseller"], allergens: "egg, dairy",
    },
    {
      id: "ube-halaya", category: "dessert", name: "Ube Halaya", local: "Purple Yam Jam", icon: "flan",
      description: "Purple yam slow-cooked with coconut milk, butter and condensed milk until thick and creamy. Eat it by the spoonful. 12 oz tub.",
      price: 14, allergens: "dairy",
    },
    {
      id: "turon", category: "dessert", name: "Turon", local: "Banana Spring Rolls", icon: "lumpia",
      description: "Saba banana and ripe jackfruit wrapped in lumpia wrapper and fried with brown sugar until it forms a crackly caramel shell.",
      sizes: [
        { label: "6 pieces", price: 10 },
        { label: "12 pieces", price: 18 },
      ],
      allergens: "wheat",
    },
    {
      id: "cassava-cake", category: "dessert", name: "Cassava Cake", local: "Bibingkang Kamoteng Kahoy", icon: "flan",
      description: "Grated cassava baked with coconut milk, eggs and condensed milk, finished with a broiled custard topping. 8×8 pan, serves 9–12.",
      price: 22, allergens: "egg, dairy",
    },

    /* ---------------------------- SIDES & DRINKS ---------------------------- */
    {
      id: "steamed-rice", category: "sides", name: "Steamed Jasmine Rice", local: "Kanin", icon: "rice",
      sizes: [
        { label: "1 serving", price: 2 },
        { label: "Half tray", detail: "10–12 servings", price: 20 },
      ],
    },
    {
      id: "garlic-rice", category: "sides", name: "Garlic Fried Rice", local: "Sinangag", icon: "rice",
      description: "Jasmine rice fried with plenty of toasted garlic.",
      sizes: [
        { label: "1 serving", price: 3 },
        { label: "Half tray", detail: "10–12 servings", price: 30 },
      ],
    },
    {
      id: "atchara", category: "sides", name: "Atchara", local: "Pickled Green Papaya", icon: "rice",
      description: "Tangy-sweet pickled green papaya with carrots, bell pepper, ginger and raisins — the perfect partner for anything fried. 8 oz jar.",
      price: 7, tags: ["vegetarian"],
    },
    {
      id: "calamansi-juice", category: "sides", name: "Calamansi Juice", local: "Philippine Lime", icon: "drink",
      description: "Fresh-squeezed calamansi, lightly sweetened. 16 oz.",
      price: 5,
    },
    {
      id: "sago-gulaman", category: "sides", name: "Sago't Gulaman", local: "Brown Sugar Pearl Drink", icon: "drink",
      description: "Brown-sugar syrup drink with chewy tapioca pearls and gulaman jelly, served cold. 16 oz.",
      price: 5,
    },
  ],
};
