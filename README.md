# E-FC website

Booking site for Eman's Footwear Cleaning, Durban. Customers choose services, see the price, book a drop-off or pickup, and track their order. The owner manages orders at `/admin/`.

**The published site is in test mode.** Bookings stay in the visitor's own browser and don't reach the shop. [SETUP.md](SETUP.md) explains how to go live.

## Where to change things

| What | File |
|---|---|
| Prices, hours, slots, closed dates, pickup note, address, phone | `src/config/business.ts` |
| Questions, reviews, before/after photos | `src/config/content.ts` |
| WhatsApp messages | `src/lib/whatsapp.ts` |

Every push to `main` is checked and published automatically.

## Running it

```sh
npm install
npm run dev         # test mode on your computer
npm test            # booking rules and database security
npm run build:demo  # what gets published now
npm run build       # live version, needs .env (see .env.example)
```

React, TypeScript, Vite and Tailwind, with Supabase for the live database.
