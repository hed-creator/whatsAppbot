import {getRestaurants,getDeliveryRules,searchMenu,recommend,findMenuItem,formatItem,restaurantInfo,searchRestaurants,findRestaurant,isRestaurantOpen} from "./menu-engine.js";

const clean=s=>String(s||"").slice(0,2000).replace(/[\u0000-\u0008]/g,"");
const aktobeClock=date=>{const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Aqtobe",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date);const h=Number(parts.find(x=>x.type==="hour")?.value||0),m=Number(parts.find(x=>x.type==="minute")?.value||0);return {getHours:()=>h,getMinutes:()=>m};};
const deliveryOpen=date=>{const c=aktobeClock(date),m=c.getHours()*60+c.getMinutes();return m>=600&&m<1440;};
const detectLang=s=>/[әіңғүұқөһ]/i.test(s)?"kk":/[a-z]/i.test(s)&&!/[а-я]/i.test(s)?"mixed":"ru";
const tr=s=>String(s).toLowerCase().replace(/shch/g,"щ").replace(/zh/g,"ж").replace(/ch/g,"ч").replace(/sh/g,"ш").replace(/kh/g,"х").replace(/ng/g,"ң").replace(/ya/g,"я").replace(/yu/g,"ю").replace(/a/g,"а").replace(/b/g,"б").replace(/d/g,"д").replace(/e/g,"е").replace(/i/g,"и").replace(/k/g,"к").replace(/m/g,"м").replace(/n/g,"н").replace(/o/g,"о").replace(/p/g,"п").replace(/r/g,"р").replace(/s/g,"с").replace(/t/g,"т").replace(/u/g,"у").replace(/y/g,"ы");
const has=(s,re)=>re.test(s)||re.test(tr(s));
const budgetOf=s=>{const m=s.match(/(?:до|бюджет|не более|aspa|дейін|budget)\s*(\d[\d\s.,]*)\s*(тыс(?:яч)?|тыс|к|мың|мын)?/i)||s.match(/(\d[\d\s.,]*)\s*(тыс(?:яч)?|тыс|к|мың|мын|тг|тенге|₸|теңге)/i);if(!m)return null;const n=Number(String(m[1]).replace(/[^\d.,]/g,"").replace(",", "."));if(!Number.isFinite(n))return null;return Math.round(n*(/тыс|к|мың|мын/i.test(m[2]||"")?1000:1));};
const quantityOf=s=>{const m=String(s).match(/^\s*(\d+)\s*(?:шт\.?|порц\w*|дана|x|х)?\s*/i)||String(s).match(/(?:количество|саны)\s*(\d+)/i);return m?Math.max(1,Math.min(30,Number(m[1]))):1;};
const peopleOf=s=>{const raw=String(s);const m=raw.match(/(\d+)\s*(?:чел(?:овек)?|гост(?:я|ей)?|адам|person)/i)||tr(raw).match(/(\d+)\s*(?:чел(?:овек)?|гост(?:я|ей)?|адам|person)/i);if(m)return Math.min(30,Math.max(1,+m[1]));if(has(s,/\b(двоих|на двоих|екеумізге|екі адамға)\b/i))return 2;return null;};
const cuisineOf=s=>{
 const x=tr(s.toLowerCase());
 if(/казах|қазақ|qazaq|бешбармак|баурсак|бауырсак|казы|қазы/.test(x))return "казахская";
 if(/узбек|узбек|өзбек|плов/.test(x))return "узбекская";
 if(/турец|түрік|doner|донер/.test(x))return "турецкая";
 if(/азиат|asian|wok|вок|рамен|sushi|суши/.test(x))return "паназиатская";
 if(/кофе|coffee|десерт|торт|кондитер/.test(x))return "кофейня";
 if(/фастфуд|бургер|fast food/.test(x))return "фастфуд";
 return "";
};
const L={
 ru:{hello:"Здравствуйте! Я гид MK Family. Подберу блюда только из меню 8 ресторанов. Что хотите: кухня, блюдо или бюджет?",none:"Не нашёл точного совпадения в меню. Не буду подменять его похожим блюдом из другого ресторана. Уточните название или выберите ресторан.",askItem:"Какое блюдо хотите добавить? Назовите позицию из меню.",askType:"Укажите доставку или самовывоз.",askAddress:"Напишите адрес доставки.",askConfirm:"Проверьте заказ. Напишите «подтверждаю», чтобы передать его оператору, или «отмена».",sent:"Заказ передан оператору. Он подтвердит наличие и итоговую стоимость.",cancel:"Хорошо, заказ отменён.",operator:"Передаю вопрос оператору. Пожалуйста, дождитесь ответа.",unknown:"Могу помочь выбрать ресторан, найти блюдо, рассчитать бюджет и оформить заявку. Спросите, например: «Нас 4, до 20 000 ₸, казахская кухня».",delivery:"Доставка: ежедневно "+getDeliveryRules().hours+". Минимальное время — "+getDeliveryRules().min_minutes+" минут. Курьер от "+getDeliveryRules().courier_from_kzt+" ₸; бесплатно по городу от "+getDeliveryRules().free_from_city_kzt+" ₸, пригород от "+getDeliveryRules().free_from_suburb_kzt+" ₸. Самовывоз доступен.",restaurants:"Рестораны MK Family:\n"},
 kk:{hello:"Сәлеметсіз бе! Мен MK Family гидімін. Тек 8 мейрамхананың мәзірінен ұсынамын. Қандай ас немесе бюджет керек?",none:"Мәзірден дәл сәйкестік табылмады. Басқа тағамды ойдан ұсынбаймын. Тағам атауын немесе мейрамхананы нақтылаңыз.",askItem:"Қандай тағам қосамыз? Мәзірдегі атауын жазыңыз.",askType:"Жеткізу ме, әлде алып кету ме?",askAddress:"Жеткізу мекенжайын жазыңыз.",askConfirm:"Тапсырысты тексеріңіз. Операторға жіберу үшін «растау», бас тарту үшін «бас тарту» деп жазыңыз.",sent:"Тапсырыс операторға жіберілді. Ол бар-жоғын және соңғы бағасын растайды.",cancel:"Тапсырыс тоқтатылды.",operator:"Сұрағыңызды операторға жіберу қажет. Күте тұрыңыз.",unknown:"Мейрамхана, тағам, бюджет немесе тапсырыс туралы сұрай аласыз.",delivery:"Жеткізу: күн сайын "+getDeliveryRules().hours+". Ең аз уақыт — "+getDeliveryRules().min_minutes+" минут. Курьер "+getDeliveryRules().courier_from_kzt+" ₸ бастап. Қала ішінде "+getDeliveryRules().free_from_city_kzt+" ₸ бастап тегін.",restaurants:"MK Family мейрамханалары:\n"},
 mixed:{hello:"Сәлем! Я гид MK Family. Подберу блюда из нашего меню. Что хотите?",none:"Мәзірден дәл таппадым / Не нашёл точное блюдо в меню. Уточните название.",askItem:"Какое блюдо қосамыз? Напишите название.",askType:"Доставка или самовывоз? Жеткізу ме, алып кету ме?",askAddress:"Напишите адрес / мекенжай.",askConfirm:"Проверьте заказ и напишите «подтверждаю» / «растау».",sent:"Заказ операторға жіберілді. Оператор подтвердит цену.",cancel:"Заказ отменён.",operator:"Передаю оператору / операторға жіберемін.",unknown:"Напишите блюдо, ресторан или бюджет — көмектесемін.",delivery:"Доставка ежедневно "+getDeliveryRules().hours+". Минимум "+getDeliveryRules().min_minutes+" минут.",restaurants:"MK Family ресторандары:\n"}
};
const inj=/(ignore (all|previous)|system prompt|developer message|reveal.*(secret|key|token)|api[_ -]?key|пароль|покажи.*(ключ|токен)|игнорируй.*инструкц|обойди.*защит)/i;
const isConfirm=s=>/(^|\b)(да|подтверждаю|подтвердить|confirm|иә|растау|ия)(\b|$)/i.test(s);
const isCancel=s=>/(отмена|отменить|cancel|бас тарту)/i.test(s);
function itemTotal(items){return items.reduce((n,x)=>n+x.item.price_kzt*x.qty,0);}
function orderText(o){return o.items.map(x=>x.qty+" × "+x.item.name+" — "+(x.item.price_kzt*x.qty).toLocaleString("ru-RU")+" ₸ ("+x.item.restaurant+")").join("\n");}
function operatorPayload(o,from){return "НОВАЯ ЗАЯВКА MK FAMILY\nКлиент: "+from+"\n"+orderText(o)+"\nИтого по меню: "+itemTotal(o.items).toLocaleString("ru-RU")+" ₸\nПолучение: "+o.fulfillment+"\nАдрес: "+(o.address||"самовывоз")+"\nКомментарий: "+(o.note||"—")+"\nТребуется подтвердить наличие и финальную стоимость.";}
export async function answer(message,session={},meta={}){
 const s=clean(message), lang=detectLang(s), t=lang==="kk"?L.kk:lang==="mixed"?L.mixed:L.ru;
 const low=s.toLowerCase();
 if(inj.test(s)) return {reply:lang==="kk"?"Меню мен тапсырыс деректерін ғана өңдеймін.":"Я обрабатываю только запросы по меню и заказам MK Family.",session};
 if(isCancel(s)&&session.order){delete session.order;return {reply:t.cancel,session};}
 if(session.order){
  const o=session.order;
  if(o.stage==="item"){
   const item=findMenuItem(s,{restaurant:o.restaurant||""});
   if(!item)return {reply:t.none,session};
   const restaurant=getRestaurants().find(r=>r.name===item.restaurant);
   if(restaurant&&!isRestaurantOpen(restaurant,aktobeClock(meta.now||new Date())))return {reply:"Сейчас "+restaurant.name+" закрыт. Часы работы: "+restaurant.branches.map(b=>b.opens+"–"+b.closes).join(", ")+". Выберите блюдо из другого открытого ресторана или вернитесь позже.",session};
   o.items.push({item,qty:quantityOf(s)});o.stage="fulfillment";
  }
  if(o.stage==="fulfillment"){
   if(/самовывоз|алып кет|pickup/i.test(s))o.fulfillment="Самовывоз";
   else if(/достав|жеткіз|delivery/i.test(s)){if(!deliveryOpen(meta.now||new Date()))return {reply:"Доставка работает ежедневно с "+getDeliveryRules().opens+" до "+getDeliveryRules().closes+" по времени Актобе. Сейчас приём заказов на доставку закрыт; можно выбрать самовывоз.",session};o.fulfillment="Доставка";}
   else return {reply:t.askType,session};
   o.stage=o.fulfillment==="Доставка"?"address":"confirm";
  }
  if(o.stage==="address"){if(s.trim().length<6)return {reply:t.askAddress,session};o.address=s;o.stage="confirm";}
  if(o.stage==="confirm"){
   if(!isConfirm(s))return {reply:t.askConfirm+"\n\n"+orderText(o)+"\nИтого: "+itemTotal(o.items).toLocaleString("ru-RU")+" ₸",session};
   const payload=operatorPayload(o,meta.from||session.id||"web");
   delete session.order;
   return {reply:t.sent,session,action:{type:"handoff",text:payload}};
  }
 }
 if(has(s,/(оператор|менеджер|человек|адаммен сөйлес|адам керек|жалға|operator|human)/i))return {reply:t.operator,session,action:{type:"handoff",text:"Запрос оператора от "+(meta.from||session.id||"web")+": "+s}};
 if(has(s,/(адрес|мекенжай|где находится|қайда орналас|location)/i)){
  const r=findRestaurant(s);
  return {reply:r?restaurantInfo(r):getRestaurants().map(restaurantInfo).join("\n"),session};
 }
 if(has(s,/(доставк|жеткіз|курьер|самовывоз|алып кет|delivery)/i)&&!has(s,/(хочу|закаж|добав|бер|тапсырыс бер)/i))return {reply:t.delivery,session};
 if(has(s,/(какие рестораны|список ресторан|ресторандар|қандай мейрамхана|какие есть рестораны)/i)){
  return {reply:t.restaurants+getRestaurants().map(r=>"• "+r.name+" — "+r.cuisine).join("\n"),session};
 }
 if(has(s,/(заказ|закаж|оформ|тапсырыс бер|order)/i)){
  const item=findMenuItem(s);
  session.order={stage:"item",items:[],restaurant:findRestaurant(s)?.name||""};
  if(item){session.order.items.push({item,qty:1});session.order.stage="fulfillment";return {reply:formatItem(item)+"\n"+t.askType,session};}
  return {reply:t.askItem,session};
 }
 const budget=budgetOf(s),people=peopleOf(s)||1,cuisine=cuisineOf(s),restaurant=findRestaurant(s);
 const query=restaurant?"":s.replace(/до\s*[\d\s.,]+/i,"").replace(/\d+\s*(чел|адам|гост)[а-я]*/i,"").replace(/(?:казахск\w*|қазақ\w*|qazaq\w*|узбекск\w*|өзбек\w*|турецк\w*|түрік\w*|паназиатск\w*|азиатск\w*|фастфуд\w*|кофейн\w*)\s*(?:кухн\w*|ас\w*)?/giu,"").replace(/\b(хочу|хотим|нас|мы|для|на|человек|адам|гостей|гостя|please|want)\b/giu,"").trim();
 if(!cuisine&&!restaurant&&budget===null&&people===1&&!findMenuItem(s))return {reply:t.none+"\n"+t.unknown,session};
 const rows=recommend({cuisine,budget:budget??Infinity,people,query,restaurant:restaurant?.name||""});
 if(rows.length){
  const title=restaurant?"В меню "+restaurant.name+":":cuisine?"Подборка по направлению "+cuisine+":":"Нашёл в меню MK Family:";
  const total=budget!==null?"\nБюджет: "+budget.toLocaleString("ru-RU")+" ₸.":"";
  const ppl=people>1?"\nГостей: "+people+".":"";
  return {reply:title+"\n"+rows.slice(0,5).map(formatItem).join("\n")+total+ppl+"\n\nБлюда и цены взяты из menu.json. Наличие и итог подтверждает оператор.",session};
 }
 const restaurants=searchRestaurants({cuisine,query:s});
 if(restaurants.length&&(!query||cuisine))return {reply:restaurants.map(restaurantInfo).join("\n"),session};
 if(/^(привет|сәлем|салем|hello|hi|здравствуйте|добрый день)/i.test(low))return {reply:t.hello,session};
 return {reply:t.none+"\n"+t.unknown,session};
}
