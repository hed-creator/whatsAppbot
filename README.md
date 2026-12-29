# MK Family AI Guide — MVP

## Run
1. Install Node.js 20+.
2. In this folder run `npm install`.
3. Copy `.env.example` to `.env`.
4. Add `OPENAI_API_KEY` if you want LLM intent parsing. The demo still works without it using deterministic parsing.
5. Run `npm start`.
6. Open http://localhost:3000

## What works
- Uses all 763 menu records from `menu.json` and 8 restaurant entries.
- Searches real menu records and displays stored prices.
- Basic budget, cuisine, people and spicy preference extraction.
- Delivery and restaurant address answers.
- LLM is used only to extract intent; recommendations are selected from JSON.
- Basic WhatsApp webhook verification/incoming event logging scaffold.

## Important
The WhatsApp webhook currently logs inbound messages only. To reply in WhatsApp, implement the Cloud API send-message call using `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID`, then expose `/webhook` over HTTPS and configure it in Meta. Never commit `.env`.

This is a demo, not a real ordering system. It does not submit orders or accept payments. Allergens and full ingredients are not guaranteed by the source data; refer those questions to a human operator.