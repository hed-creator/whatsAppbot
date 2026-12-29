import fs from "node:fs";

const db = JSON.parse(fs.readFileSync(new URL("./menu.json", import.meta.url), "utf8"));
const norm = s => String(s ?? "").toLowerCase().replaceAll("ё","е").replace(/[^\p{L}\p{N}\s-]/gu," ").replace(/\s+/g," ").trim();

export function getRestaurants() { return db.restaurants; }
export function getDeliveryRules() { return db.delivery; }

export function searchMenu({ query="", restaurant="", budget=Infinity, spicy=null, limit=8 }={}) {
  const q = norm(query);
  const r = norm(restaurant);
  let rows = db.menu.filter(x => Number(x.price_kzt) <= budget);
  if (r) rows = rows.filter(x => norm(x.restaurant).includes(r));
  if (spicy === true) rows = rows.filter(x => x.spiciness === "острое");
  if (spicy === false) rows = rows.filter(x => x.spiciness === "неострое");
  if (q) {
    const terms = q.split(" ").filter(t => t.length > 2);
    rows = rows.map(x => {
      const hay = norm([x.name,x.category,x.restaurant,x.description,x.composition,x.main_protein_auto].join(" "));
      const score = terms.reduce((n,t) => n + (hay.includes(t) ? 1 : 0), 0);
      return { ...x, _score: score };
    }).filter(x => x._score > 0).sort((a,b) => b._score-a._score || a.price_kzt-b.price_kzt);
  } else {
    rows.sort((a,b) => a.price_kzt-b.price_kzt);
  }
  return rows.slice(0,limit).map(({_score,...x})=>x);
}

export function recommend({ cuisine="", budget=Infinity, people=1, spicy=null, query="" }={}) {
  const c = norm(cuisine);
  const aliases = [
    ["казах", "sarqyt"], ["узбек","afsona"], ["восточ","afsona"],
    ["турец","taksim"], ["фастфуд","friday"], ["паназиат","wok point"],
    ["кофе","traveler"], ["выпеч","nan cakes"]
  ];
  let restaurant = "";
  for (const [key,val] of aliases) if (c.includes(key)) restaurant = val;
  let rows = searchMenu({query, restaurant, budget, spicy, limit:30});
  // Prefer combos for multi-person requests, otherwise choose a balanced range.
  if (people > 1) rows.sort((a,b) => (b.category==="Комбо")-(a.category==="Комбо") || a.price_kzt-b.price_kzt);
  return rows.slice(0,5);
}

export function restaurantByName(name="") {
  const q=norm(name);
  return db.restaurants.find(r=>norm(r.name).includes(q)) || null;
}

export function formatItem(x) {
  return `• ${x.name} — ${Number(x.price_kzt).toLocaleString("ru-RU")} ₸ (${x.restaurant})${x.portion ? ", "+x.portion : ""}`;
}