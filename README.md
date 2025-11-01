# Bitespeed Backend Task: Identity Reconciliation

Node.js + TypeScript + Express + Prisma (SQLite) implementation for the `/identify` endpoint.

## Tech
- Node 18+
- TypeScript
- Express
- Prisma ORM
- SQLite (local dev). You can swap to Postgres/MySQL by updating `DATABASE_URL` and `schema.prisma`.

## Getting Started

1. Install dependencies
```
npm i
npm i -D typescript ts-node-dev @types/node @types/express
npm i express prisma @prisma/client dotenv
```

2. Generate Prisma client and create DB
```
npx prisma generate
npx prisma migrate dev --name init
```

3. Run the dev server
```
npm run dev
```
Server will start at `http://localhost:3000`.

Health check:
```
GET /health -> { "ok": true }
```

## API

POST `/identify`
```
{
  "email"?: string | null,
  "phoneNumber"?: string | null
}
```

Response
```
{
  "contact":{
    "primaryContatctId": number,
    "emails": string[],
    "phoneNumbers": string[],
    "secondaryContactIds": number[]
  }
}
```

Notes
- At least one of `email` or `phoneNumber` must be provided.
- Primary is the oldest contact in the connected set (by `createdAt`).
- New info with matching email/phone creates a secondary linked to the primary.
- If multiple primaries are connected, the newer ones are demoted to secondary and linked to the oldest primary.

## Deploy (Render.com example)
1. Push this repo to GitHub.
2. Create a new Render Web Service
   - Build command: `npm i && npx prisma generate && npm run build`
   - Start command: `node dist/server.js`
   - Add environment variables:
     - `DATABASE_URL` (e.g., `file:./prisma/dev.db` for SQLite or use a managed Postgres connection string)
     - `PORT` (Render provides one; Express reads `process.env.PORT`)
3. If using Postgres, update `prisma/schema.prisma` datasource provider and `DATABASE_URL` accordingly, then run
   - `npx prisma migrate deploy` in a deploy hook or build step.

## Project Scripts
- `npm run dev` – Start TS dev server with reload
- `npm run build` – Compile to `dist/`
- `npm start` – Start compiled server
- `npm run migrate` – Create initial migration in dev
- `npm run generate` – Generate Prisma client

## Folder Structure
```
prisma/
  schema.prisma
src/
  prisma.ts
  identify.ts
  server.ts
```
Note: Example scripts are available in `scripts/`test_identity.sh