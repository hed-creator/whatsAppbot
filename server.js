import "dotenv/config";
import express from "express";
import crypto from "node:crypto";
import {answer} from "./ai.js";
import {menuStats} from "./menu-engine.js";

const app=express();
app.use("/webhook",express.raw({type:"application/json",limit:"1mb"}));
app.use(express.json({limit:"1mb"}));
app.use(express.static("public"));
const sessions=new Map();
const rate=new Map();
const MAX_SESSIONS=5000;
function sessionFor(id){if(!sessions.has(id)){if(sessions.size>=MAX_SESSIONS)sessions.delete(sessions.keys().next().value);sessions.set(id,{id});}return sessions.get(id);}
function limited(key){const now=Date.now(),v=rate.get(key)||{n:0,at:now};if(now-v.at>60000){v.n=0;v.at=now;}v.n++;rate.set(key,v);return v.n>35;}
function verifySignature(req){const secret=process.env.WHATSAPP_APP_SECRET;if(!secret)return process.env.NODE_ENV!=="production";const sig=req.get("x-hub-signature-256")||"";const raw=Buffer.isBuffer(req.body)?req.body:Buffer.from(JSON.stringify(req.body||{}));const expected="sha256="+crypto.createHmac("sha256",secret).update(raw).digest("hex");try{return crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(expected));}catch{return false;}}
app.get("/health",(_,res)=>res.json({ok:true,service:"MK Family AI Guide",...menuStats()}));
app.post("/api/chat",async(req,res)=>{
 const message=String(req.body?.message||"").trim().slice(0,2000),id=String(req.body?.sessionId||"web-demo").slice(0,100);
 if(!message)return res.status(400).json({error:"Введите сообщение"});
 if(limited("web:"+id))return res.status(429).json({error:"Слишком много сообщений. Попробуйте позже."});
 try{const session=sessionFor(id),result=await answer(message,session,{from:id});let reply=result.reply;if(result.action&&!await handoff(result.action.text,id))reply="Передача оператору пока не настроена. Администратор должен указать OPERATOR_WHATSAPP_NUMBER и WhatsApp Cloud API credentials.";res.json({reply,sessionId:id});}
 catch(e){console.error("chat error",e);res.status(500).json({reply:"Возникла ошибка. Попробуйте ещё раз."});}
});
app.get("/webhook",(req,res)=>{
 const ok=req.query["hub.mode"]==="subscribe"&&req.query["hub.verify_token"]===process.env.WHATSAPP_VERIFY_TOKEN;
 return ok?res.status(200).send(req.query["hub.challenge"]):res.sendStatus(403);
});
async function sendWhatsApp(to,text){
 if(!process.env.WHATSAPP_TOKEN||!process.env.WHATSAPP_PHONE_NUMBER_ID)throw new Error("WhatsApp credentials are not configured");
 const version=process.env.WHATSAPP_API_VERSION||"v23.0";
 const response=await fetch("https://graph.facebook.com/"+version+"/"+process.env.WHATSAPP_PHONE_NUMBER_ID+"/messages",{method:"POST",headers:{Authorization:"Bearer "+process.env.WHATSAPP_TOKEN,"Content-Type":"application/json"},body:JSON.stringify({messaging_product:"whatsapp",recipient_type:"individual",to,type:"text",text:{preview_url:false,body:String(text).slice(0,4000)}})});
 const data=await response.json();if(!response.ok)throw new Error("WhatsApp send failed "+response.status+": "+JSON.stringify(data));return data;
}
async function handoff(text,customer){
 const operator=process.env.OPERATOR_WHATSAPP_NUMBER;
 if(!operator){console.warn("Operator handoff requested but OPERATOR_WHATSAPP_NUMBER is not set",text);return false;}
 await sendWhatsApp(operator,text);return true;
}
app.post("/webhook",async(req,res)=>{
 if(!verifySignature(req))return res.sendStatus(401);
 // Acknowledge quickly; process messages without blocking Meta's webhook response.
 res.sendStatus(200);
 let body;try{body=Buffer.isBuffer(req.body)?JSON.parse(req.body.toString("utf8")):req.body;}catch{return;}
 const value=body?.entry?.flatMap(e=>e.changes||[])?.map(c=>c.value)?.find(v=>v?.messages?.length);
 for(const msg of value?.messages||[]){
  if(msg.type!=="text"||!msg.text?.body)continue;
  const from=String(msg.from||"");if(!from||limited("wa:"+from))continue;
  try{
   const session=sessionFor("wa:"+from),result=await answer(msg.text.body,session,{from});
   let reply=result.reply;if(result.action&&!await handoff(result.action.text,from))reply="Передача оператору пока не настроена. Пожалуйста, свяжитесь с рестораном напрямую.";
   await sendWhatsApp(from,reply);
  }catch(e){console.error("WhatsApp processing error",e);try{await sendWhatsApp(from,"Извините, возникла техническая ошибка. Напишите «оператор», чтобы передать запрос менеджеру.");}catch(sendErr){console.error("WhatsApp error reply failed",sendErr.message);}}
 }
});
const port=Number(process.env.PORT||3000);
app.listen(port,()=>console.log("MK Family AI Guide listening on "+port));
