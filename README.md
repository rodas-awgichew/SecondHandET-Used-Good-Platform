# SecondHand ET

A web marketplace for buying and selling second-hand goods in urban Ethiopia — built to replace the fragmented, hard-to-search world of Telegram groups and Facebook posts with a single trustworthy platform where listings are searchable, sellers are accountable, and payment is handled properly.

## What problem this solves

Right now, most second-hand trade in cities like Addis Ababa happens through informal channels: Telegram groups with no search, no filters, and no way to tell a serious seller from a scammer. SecondHand ET gives buyers real search and filtering, gives sellers a proper storefront for their listings, and gives both sides trust signals (verified sellers, ratings, a reporting system) that informal channels can't offer.

## Core features

**For buyers**
- Keyword search with filters for price, condition, city, and category
- Listing detail pages with photo galleries, seller info, and a rating history
- Save listings to favorites
- Direct in-app messaging with sellers, plus one-tap call/contact
- Rate sellers after a transaction

**For sellers**
- Post listings with multiple photos, category, condition, and location
- Two listing tiers — **Basic** and **Featured** — each paid for via Chapa; featured listings are boosted to the top of search results for a set period
- A seller dashboard showing every listing they've posted, including ones still awaiting payment, with the ability to retry a failed payment without redoing the whole form
- Submit a National ID for manual verification to earn a "verified seller" badge
- Google sign-in, in addition to phone/email + password

**Trust & safety**
- Users can report listings; a listing is automatically hidden pending review once it accumulates enough reports
- Admins can review reports, verify or reject ID submissions, and suspend accounts that violate the rules
- Password reset via email, with old sessions automatically invalidated the moment a password changes

**Payments**
- Every listing requires payment before it goes live — there's no free tier
- Chapa handles the actual checkout; the backend verifies payment both via webhook and by checking directly with Chapa when a buyer returns from checkout, so a listing never goes live without confirmed payment
- Sellers who choose the Featured tier get top placement in search for a limited window, not indefinitely

**Admin**
- A dedicated admin view into every listing, every payment, and every report — independent of what buyers and sellers can see
- Tools to update a listing's status, remove a listing outright, resolve reports, review ID verifications, and ban or unban accounts

## Tech stack

- **Backend:** FastAPI (Python), PostgreSQL, SQLAlchemy + Alembic for migrations
- **Frontend:** Next.js (React), Tailwind CSS, React Query for data fetching, React Hook Form + Zod for forms
- **Payments:** Chapa
- **Images:** Cloudinary (uploaded directly from the browser — the backend never handles image files)
- **Auth:** JWT (access + refresh tokens), with Google OAuth as an alternative to password login

## Getting started

### Prerequisites
- Docker and Docker Compose
- A Chapa account (test/sandbox mode is fine for development)
- A Cloudinary account
- A Resend account with a verified sending domain (needed for password reset emails to reach anyone other than your own account)

### 1. Clone and configure

```bash
git clone <repo-url>
cd secondhand-et/backend
cp .env.example .env
```

Fill in `.env` with your own values — database connection, JWT secret, Cloudinary credentials, Chapa keys, and Resend credentials. See the comments in `.env.example` for what each one does.

A couple worth calling out specifically:
- **`BACKEND_PUBLIC_URL`** needs to be an address Chapa's servers can actually reach from the open internet — `localhost` won't work. Use a tunneling tool like `ngrok` while developing locally.

- **`ENVIRONMENT`** should stay `development` locally and be set to `production` on a real deployment — it controls whether the password-reset flow is allowed to fall back to returning the reset link directly (useful for local testing, never appropriate in production).

### 2. Start the backend

```bash
docker compose up --build -d
docker compose exec api alembic upgrade head
docker compose exec api python -m scripts.seed_categories
```

The API is now running at `http://localhost:8000`. Interactive API documentation (every endpoint, with the ability to try requests directly) is available at `http://localhost:8000/docs`.

### 3. Create an admin account (optional)

Register a normal account through the app first, then grant it admin access:

```bash
docker compose exec api python -m scripts.make_admin <phone-number>
```

There's no way to become an admin through the API itself — it's deliberately only possible this way.

### 4. Start the frontend

```bash
cd ../frontend
npm install
cp .env.local.example .env.local   # set NEXT_PUBLIC_API_URL to your backend URL
npm run dev
```

The app is now running at `http://localhost:3000`.

## How a listing goes live, end to end

1. A seller fills out the listing form and picks Basic or Featured.
2. The listing is created immediately behind the scenes, but stays invisible to buyers — it's marked as awaiting payment.
3. The seller is redirected to Chapa to pay.
4. Once payment completes, Chapa confirms it back to the backend (via a webhook, and independently re-checked when the seller's browser returns from checkout), and the listing goes live in search.
5. If payment fails or is abandoned, the seller can retry it later from their dashboard without re-entering any listing details.

## Project structure

```
backend/
  app/
    api/v1/       — route handlers, one file per resource
    models/       — database tables (SQLAlchemy)
    schemas/      — request/response shapes (Pydantic)
    services/     — integrations with Chapa, Cloudinary, email, OAuth
    core/         — config, database connection, auth/security helpers
  alembic/        — database migration history
  scripts/        — one-off maintenance scripts (seeding categories, granting admin)

frontend/
  app/            — pages, organized by route
  components/     — shared UI pieces
  hooks/          — data-fetching and mutation logic
  lib/            — API client, validation schemas
```

## API reference

The full, always-current list of endpoints — with request/response shapes and the ability to try them directly — lives at `/docs` once the backend is running. That's the source of truth.

## 🤝 Contributing

Contributions are welcome! Here's how you can help:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

Please ensure your code follows the project's coding standards and includes appropriate documentation.


## 📧 Contact & Support

For questions, suggestions, or support:
- Open an issue on GitHub
- Contact the project maintainer

## 🙏 Acknowledgments

- Thanks to all contributors


