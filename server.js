import "dotenv/config";
import express from "express";
import { answer } from "./ai.js";

const app=express();
app.use(express.json({limit:"2mb"}));
app.use(express.static("public"));

app.get("/health",(_,res)=>res.json({ok:true,service:"MK Family AI Guide"}));
app.post("/api/chat",async(req,res)=>{
  const message=String(req.body?.message||"").slice(0,2000);
  if(!message.trim()) return res.status(400).json({error:"Введите сообщение"});
  try { res.json({reply:await answer(message)}); }
  catch(e) { console.error(e); res.status(500).json({reply:"Возникла ошибка. Попробуйте ещё раз."}); }
});

// WhatsApp Cloud API webhook verification
app.get("/webhook",(req,res)=>{
  const ok=req.query["hub.mode"]==="subscribe" && req.query["hub.verify_token"]===process.env.WHATSAPP_VERIFY_TOKEN;
  return ok ? res.status(200).send(req.query["hub.challenge"]) : res.sendStatus(403);
});

// Incoming WhatsApp webhook: demo logging. Connect outbound send API before live use.
app.post("/webhook",(req,res)=>{
  const entry=req.body?.entry?.[0]?.changes?.[0]?.value;
  const msg=entry?.messages?.[0];
  if(msg?.text?.body) console.log("WhatsApp incoming",msg.from,msg.text.body);
  res.sendStatus(200);
});

const port=process.env.PORT||3000;
app.listen(port,()=>console.log(`MK Family bot running: http://localhost:${port}`));