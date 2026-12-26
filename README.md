# E-FC website

Booking site for Eman's Footwear Cleaning, Durban. Customers choose services, see the price, book a drop-off or pickup, and track their order. The owner manages orders at `/admin/`.

**The published site is live.** Bookings are saved in the Supabase project "E-FC website" and show on the dashboard at `/admin/`. [SETUP.md](SETUP.md) explains how it is connected and how to go back to practice mode.

## Where to change things

| What | File |
|---|---|
| Prices, hours, slots, closed dates, pickup note, address, phone | `src/config/business.ts` |
| Service photos | Put a square picture in `public/services`, then add `photo: 'name.webp'` to the service in `src/config/business.ts` |
| Questions, reviews, before/after photos | `src/config/content.ts` |
| WhatsApp messages | `src/lib/whatsapp.ts` |

### Editing without any tools

1. Open the file on github.com while signed in and press the pencil (**Edit this file**).
2. Change only the part you need. Keep the quotes and commas.
3. Press **Commit changes**. The site updates by itself in about two minutes.

The **Actions** tab shows a green tick when it's published. A red cross means there is a mistake in the edit, and the site stays as it was. To undo a change, open the file's **History**.

Prices and hours must also be changed in the database. See [SETUP.md](SETUP.md).

## Running it

```sh
npm install
npm run dev         # test mode on your computer
npm test            # booking rules and database security
npm run build:demo  # practice version, bookings stay in the browser
npm run build       # live version, what gets published
```

React, TypeScript, Vite and Tailwind, with Supabase for the live database.
