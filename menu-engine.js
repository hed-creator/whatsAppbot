import fs from "node:fs";

const db = JSON.parse(fs.readFileSync(new URL("./menu.json", import.meta.url), "utf8"));
const norm = value => String(value ?? "").toLocaleLowerCase("ru").replaceAll("ё","е").normalize("NFKD").replace(/\p{M}/gu,"").replace(/[^a-zа-яәіңғүұқөһ0-9\s-]/giu," ").replace(/[\s-]+/g," ").trim();
const translit = s => norm(s).replace(/shch/g,"щ").replace(/zh/g,"ж").replace(/ch/g,"ч").replace(/sh/g,"ш").replace(/kh/g,"х").replace(/gh/g,"ғ").replace(/ng/g,"ң").replace(/ya/g,"я").replace(/yu/g,"ю").replace(/yo/g,"ё").replace(/a/g,"а").replace(/b/g,"б").replace(/v/g,"в").replace(/g/g,"г").replace(/d/g,"д").replace(/e/g,"е").replace(/z/g,"з").replace(/i/g,"и").replace(/y/g,"ы").replace(/k/g,"к").replace(/l/g,"л").replace(/m/g,"м").replace(/n/g,"н").replace(/o/g,"о").replace(/p/g,"п").replace(/r/g,"р").replace(/s/g,"с").replace(/t/g,"т").replace(/u/g,"у").replace(/f/g,"ф").replace(/h/g,"х").replace(/c/g,"к");
const aliases = [
  ["sarqyt","сарқыт саркыт казах qazaq қазақ ұлттық бешбармак ет бауырсақ қазы"],
  ["afsona family","afsona family афсона family отбасылық семейный восточная"],
  ["afsona","afsona афсона узбек өзбек восточная плов"],
  ["taksim fast food","taksim taksim fast food таксим турецкая донер dürüm"],
  ["wok point","wok wokpoint вок паназиатская азиатская"],
  ["friday","friday фрайдей фастфуд"],
  ["nan cakes bakes","nan cakes nan cakes bakes нан пекарня bakery выпечка торт"],
  ["travelers coffee","travelers traveler coffee кофе кофейня"]
];
const cuisineWords = [
  ["казахская","казах қазақ qazaq казахская ұлттық"],
  ["узбекская","узбек өзбек узбекская плов"],
  ["турецкая","турец түрік турецкая"],
  ["паназиатская","азиат азия паназиат wok вок рамен суши"],
  ["фастфуд","фастфуд бургер донер fastfood"],
  ["кофейня","кофе кофейня coffee десерт торт"],
  ["восточная","восточная afsona узбекская"]
];
export const getRestaurants=()=>db.restaurants;
export const getDeliveryRules=()=>db.delivery;
export const getMenu=()=>db.menu;
export function findRestaurant(text=""){
  const q=norm(text), tq=translit(text);
  return db.restaurants.find(r=>{
    const a=aliases.find(x=>norm(x[0])===norm(r.name));
    const hay=norm([r.name,r.cuisine,a?.[1]||""].join(" "));
    return q && (hay.includes(q)||q.includes(norm(r.name))||hay.includes(tq)||tq.includes(hay));
  })||null;
}
export function searchRestaurants({cuisine="",query=""}={}){
  const q=norm([cuisine,query].join(" "));
  if(!q) return db.restaurants;
  const matched=db.restaurants.filter(r=>{
    const alias=aliases.find(a=>norm(a[0])===norm(r.name))?.[1]||"";
    const hay=norm([r.name,r.cuisine,alias].join(" "));
    return q.split(" ").some(t=>t.length>2&&hay.includes(t));
  });
  return matched;
}
function tokens(s){const stop=new Set(["хочу","хотим","что","чего","какие","какой","есть","меню","блюдо","блюда","для","нас","человек","адам","гостей","гостя","из","на","по","это","мне","можно","пожалуйста","подскажите","найди","найти","заказ","оформить","купить","нужно","надо","которое","который","которые","не","или","and","the","please","want"]);return norm(s).split(" ").filter(t=>t.length>2&&!stop.has(t));}
export function searchMenu({query="",restaurant="",budget=Infinity,spicy=null,limit=12,cuisine=""}={}){
  const q=tokens(query), r=norm(restaurant), c=norm(cuisine);
  if(norm(query)&&q.length===0)return [];
  let rows=db.menu.filter(x=>Number.isFinite(Number(x.price_kzt))&&Number(x.price_kzt)<=budget);
  if(r) rows=rows.filter(x=>norm(x.restaurant).includes(r));
  if(c){
    const matched=searchRestaurants({cuisine:c});
    if(matched.length) rows=rows.filter(x=>matched.some(y=>y.name===x.restaurant));
  }
  if(spicy!==null) rows=rows.filter(x=>spicy ? x.spiciness==="острое" : x.spiciness==="неострое");
  if(q.length){
    rows=rows.map(x=>{
      const hay=norm([x.name,x.category,x.restaurant,x.description,x.composition,x.main_protein_auto].join(" "));
      const transHay=translit([x.name,x.category,x.restaurant].join(" "));
      const score=q.reduce((n,t)=>n+(hay.includes(t)||transHay.includes(translit(t))?3:0),0);
      return {...x,_score:score};
    }).filter(x=>x._score>0).sort((a,b)=>b._score-a._score||a.price_kzt-b.price_kzt);
  } else rows.sort((a,b)=>a.price_kzt-b.price_kzt);
  return rows.slice(0,limit).map(({_score,...x})=>x);
}
export function recommend({cuisine="",budget=Infinity,people=1,spicy=null,query="",restaurant=""}={}){
  let rows=searchMenu({query,restaurant,budget,spicy,cuisine,limit:80});
  if(people>1) rows.sort((a,b)=>(b.category==="Комбо")-(a.category==="Комбо")||a.price_kzt-b.price_kzt);
  return rows.slice(0,8);
}
export function findMenuItem(query,{restaurant="",budget=Infinity}={}){
  const q=norm(query);
  if(!q)return null;
  const rows=searchMenu({query:q,restaurant,budget,limit:30});
  if(!rows.length)return null;
  const exact=rows.find(x=>norm(x.name)===q);
  if(exact)return exact;
  const terms=tokens(q);
  return rows.find(x=>terms.length&&terms.every(t=>norm(x.name).includes(t)||translit(x.name).includes(translit(t))))||null;
}
export function formatItem(x){return "• "+x.name+" — "+Number(x.price_kzt).toLocaleString("ru-RU")+" ₸ ("+x.restaurant+")"+(x.portion?", "+x.portion:"");}
export function restaurantInfo(r){
  return r.name+" — "+r.cuisine+". "+r.branches.map(b=>b.address+"; "+b.opens+"–"+b.closes).join(" / ");
}
export function isRestaurantOpen(r,now=new Date()){
  const minutes=now.getHours()*60+now.getMinutes();
  return r.branches.some(b=>{
    const [oh,om]=b.opens.split(":").map(Number),[ch,cm]=b.closes.split(":").map(Number);
    const start=oh*60+om,end=(ch===24?1440:ch*60+cm);
    return end>start ? minutes>=start&&minutes<end : minutes>=start||minutes<end;
  });
}
export function menuStats(){return {restaurants:db.restaurants.length,items:db.menu.length,delivery:db.delivery};}
