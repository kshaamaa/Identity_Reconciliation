# Bitespeed Identity Reconciliation

A Node.js + TypeScript REST API service that identifies and consolidates customer contacts across multiple purchases, even when different email addresses or phone numbers are used.

## Live Endpoint

```
POST https://identity-reconciliation-kygv.onrender.com/identify
```

---

## DashBoard

https://identity-reconciliation-kygv.onrender.com


## Tech Stack

| Layer     | Choice                       |
|-----------|------------------------------|
| Runtime   | Node.js 20                   |
| Language  | TypeScript 5                 |
| Framework | Express 4                    |
| ORM       | Prisma 5                     |
| Database  | PostgreSQL                   |
| Hosting   | Render.com                   |

---

## Local Development

### Prerequisites

- Node.js 18+
- PostgreSQL running locally (or a free Neon / Supabase instance)

### Setup

```bash
# 1. Clone the repo
git clone https://github.com/<your-username>/identity-reconciliation.git
cd identity-reconciliation

# 2. Install dependencies
npm install

# 3. Copy and fill in your environment variables
cp .env.example .env
# Edit .env with your DATABASE_URL

# 4. Run Prisma migrations
npm run prisma:migrate:dev -- --name init

# 5. Start the dev server
npm run dev
```

The server starts on `http://localhost:3000`.

---

## API Reference

### `POST /identify`

Identifies a customer across contacts and consolidates them.

**Request Body** (JSON):

```json
{
  "email": "lorraine@hillvalley.edu",
  "phoneNumber": "123456"
}
```

Both fields are optional, but **at least one must be provided**.  
`phoneNumber` can be sent as a string or number.

**Response** `200 OK`:

```json
{
  "contact": {
    "primaryContatctId": 1,
    "emails": ["lorraine@hillvalley.edu", "mcfly@hillvalley.edu"],
    "phoneNumbers": ["123456"],
    "secondaryContactIds": [23]
  }
}
```

---

## Business Logic

1. **No existing match** → create a new `primary` Contact, return it with empty `secondaryContactIds`.

2. **Partial match** (email or phone already exists, but the request contains new info) → create a new `secondary` Contact linked to the existing primary.

3. **Two separate primaries linked** (request bridges two previously unrelated clusters) → the older cluster stays `primary`; the newer cluster's root is demoted to `secondary` and all its children are re-parented.

4. **Exact match** → no new row is created; just return the consolidated response.

---

## Health Check

```
GET /health
```

Returns `{ "status": "ok", "timestamp": "..." }`.

---

## Project Structure

```
identity-reconciliation/
├── prisma/
│   ├── schema.prisma          # Database schema & Prisma config
│   ├── seed.ts                # Database seeding script
│   └── migrations/            # Auto-generated migration files
│       └── 20260302124639_init/
│           └── migration.sql  # Initial database schema migration
├── src/
│   ├── index.ts               # Express app bootstrap & server setup
│   ├── controllers/
│   │   ├── identityController.ts  # Request validation & response handling
│   │   └── adminController.ts     # Admin endpoints
│   ├── routes/
│   │   └── identityRoutes.ts  # API route definitions
│   └── services/
│       └── identityService.ts # Core contact reconciliation business logic
├── public/
│   └── index.html             # Frontend entry point
├── .env.example               # Environment variable template
├── .env                       # Environment variables (local only)
├── .gitignore                 # Git ignore rules
├── tsconfig.json              # TypeScript configuration
├── package.json               # Project dependencies & scripts
├── package-lock.json          # Locked dependency versions
├── render.yaml                # Render deployment configuration
├── run_tests.py               # Python test runner script
├── test.sh                    # Shell test script
└── README.md                  # This file
```

---

## License

MIT
