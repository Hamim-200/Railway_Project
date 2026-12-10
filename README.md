# Railway Express Tickets

Two deployables: Next.js in `web/` and an Express + Better Auth API in `api/`. Architecture and behavior live in `docs/`; see `docs/architecture/ADR/`.

## Roles

There are exactly **3 roles**, stored on the account and enforced on the server:

| Role | Can do |
| --- | --- |
| `PASSENGER` | Search trains, book seats, pay, and read only their own bookings |
| `OPERATOR` | Everything a passenger can open in the console, plus create trains and view every booking. Can update/delete trains they created |
| `ADMIN` | Everything an operator can do for **every** train, plus list accounts and change roles |

Signing up always creates a `PASSENGER`. Only an Admin can change a role from **Users & roles**.

## Demo accounts

Running `npm run seed` in `api/` creates these idempotent demo accounts:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@railway.com` | `Admin@1234` |
| Operator | `operator@railway.com` | `Operator@1234` |
| Passenger | `passenger@railway.com` | `Passenger@1234` |

Existing demo accounts keep their current password; the seed only fixes a missing role.

## Demo data

The seed also inserts 16 Bangladesh Railway routes (Dhaka to Chattogram, Sylhet, Khulna, Rajshahi, Cox's Bazar, Dinajpur, Rangpur, Mymensingh, Jamalpur, Benapole and back). Every train starts at capacity 100 with 0 confirmed seats.

## Local development

Run **both** servers, each in its own terminal.

**Terminal 1 — API** (port 5000)

```bash
cd api
cp .env.example .env   # first time only; fill in the values
npm install
npm run seed           # create demo users, trains, and indexes
npm run dev
```

You should see `You successfully connected to MongoDB!` and `API listening on http://localhost:5000`.

**Terminal 2 — web** (port 3000)

```bash
cd web
cp .env.example .env.local   # first time only
npm install
npm run dev
```

Open http://localhost:3000 and sign in with one of the demo accounts.

## How the two talk

The web app rewrites `/api/*` to `API_URL` (default `http://localhost:5000`), so the browser only ever talks to port 3000. That keeps Better Auth cookies same-origin, and is why `BETTER_AUTH_URL` is the web origin (`http://localhost:3000`).

If the API is not running, the rewrite cannot connect and Next returns **500** for `/api/auth/*` — for example in the sign-up form. Check the API terminal before debugging auth.

## Payments

Payment is protected by the session and by booking ownership. Two modes are supported:

- **Demo mode** (`DEMO_PAYMENT=true`, the default in `.env.example`): the Pay now button opens `/payment/demo/[bookingId]`, which confirms the booking through the same capacity guard and transaction as a real provider success. No money moves and no gateway credentials are needed.
- **SSLCommerz**: set `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASS`, `SSLCOMMERZ_STORE_IS_LIVE`, and set `DEMO_PAYMENT=false`. The provider redirects to `/api/v1/payments/success|failure`; only a verified `VALID`/`VALIDATED` payment changes the booking.

Only payment success changes state. Booking becomes `CONFIRMED` when `confirmedCount + quantity <= capacity`, otherwise `PAID_UNCONFIRMED` with the approved 48-hour refund notice.

## Build

```bash
cd api && npm run build && npm start   # tsc -> dist/, then node dist/server.js
cd web && npm run build                # Next.js production build
```

## Environment

- `api/.env` — either `DB_USER` + `DB_PASS`, or a full `MONGODB_URI` (overrides both); `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BETTER_AUTH_TRUSTED_ORIGINS`; payment settings `DEMO_PAYMENT`, `SERVER_HOST_URL`, `CLIENT_HOST_URL`, `SSLCOMMERZ_*`
- `web/.env.local` — `API_URL`

`.env` files are gitignored; only `.env.example` files are committed. Never commit real secrets.

## Troubleshooting MongoDB

If the API fails with `SSL alert number 80` or `MongoServerSelectionError`, the TLS handshake is rejected before login. In MongoDB Atlas:

1. **Network Access** → add your current IP (or `0.0.0.0/0` for local learning).
2. Make sure the cluster is **Active**, not paused.
3. Copy a fresh connection string from **Connect → Drivers** into `MONGODB_URI`.
