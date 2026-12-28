# BidLive – Backend API

A real-time auction platform backend built with **Node.js, Express, MongoDB and Socket.io**.
Sellers list items, an admin approves them, and bidders compete live — prices update instantly for everyone watching, and auctions start and end automatically.

> **Live API:** https://bidlive-backend-sf2w.onrender.com/api/health · **Frontend:** _coming soon_
>
> Hosted on Render's free plan — the first request after a period of inactivity can take up to a minute while the server wakes up.

---

## Features

- **Authentication & roles** — signup/login with JWT and bcrypt; three roles: `bidder`, `seller`, `admin`
- **Auctions** — sellers create auctions with up to 5 photos (stored on Cloudinary), edit or delete them while pending
- **Admin approval** — every auction is reviewed before going public; admins can approve, reject (with a reason) and block users
- **Race-condition-safe bidding** — every bid is checked and saved in a single atomic database operation
- **Real-time updates (Socket.io)** — live price and bid history per auction, watcher count, and personal notifications (*outbid*, *won*, *sold*)
- **Automatic scheduling** — a background job starts auctions at their start time, ends them at their end time and declares the winner
- **Dashboards** — "my bids" (winning / outbid / won / lost), auctions won, seller's auctions with status counts, admin stats
- **Browse & search** — public list with category filter, text search, sorting and pagination
- **Security** — input validation, Helmet security headers, rate limiting, request size limits and consistent error handling

---

## Tech stack

| Area | Tools |
|---|---|
| Runtime / framework | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Auth | JSON Web Tokens, bcryptjs |
| Real-time | Socket.io |
| File uploads | Multer (memory storage), Cloudinary |
| Scheduling | node-cron |
| Validation | express-validator |
| Security | helmet, express-rate-limit |

---

## Key design decisions

### 1. Atomic bidding (no race conditions)
Two bidders can click "Place bid" at the same moment. A naive *read → check → write* lets the lower bid overwrite the higher one.
BidLive puts **every bidding rule in the filter of one `findOneAndUpdate`**, so the check and the update happen as a single atomic step:

```js
Auction.findOneAndUpdate(
  {
    _id: auctionId,
    status: 'live',
    startTime: { $lte: now },
    endTime: { $gt: now },
    seller: { $ne: userId },          // can't bid on your own item
    highestBidder: { $ne: userId },   // can't outbid yourself
    $or: [
      { bidCount: 0, startingPrice: { $lte: amount } },
      { bidCount: { $gt: 0 }, $expr: { $lte: [{ $add: ['$currentPrice', '$minIncrement'] }, amount] } },
    ],
  },
  { $set: { currentPrice: amount, highestBidder: userId }, $inc: { bidCount: 1 } }
);
```
If the auction changed in the meantime, the filter simply doesn't match and the bid is rejected with a clear reason.

### 2. Auction lifecycle (state machine)
```
pending ──(admin approves)──▶ approved ──(start time)──▶ live ──(end time)──▶ ended
   └──(admin rejects)──▶ rejected
```
The scheduler moves auctions between states every minute. Its updates also include the expected status in the filter, so an auction can never be started or ended twice — even if several server instances run the job.

### 3. Data modelling
- **Bids live in their own collection**, not inside the auction document — a popular auction can receive hundreds of bids, and MongoDB documents are limited to 16 MB.
- **`currentPrice` and `bidCount` are stored on the auction** (denormalised) so listing pages don't have to count bids on every request.
- **Indexes match real queries**, e.g. `{ status, endTime }` for the scheduler and `{ auction, createdAt }` for bid history.

### 4. Real-time rooms
- `auction:<id>` — everyone viewing an auction page (guests included)
- `user:<id>` — every open tab of one logged-in user, used for personal notifications

---

## Getting started

### Prerequisites
- Node.js 18+
- MongoDB (local or MongoDB Atlas)
- A free Cloudinary account

### Installation
```bash
git clone <your-repo-url>
cd bidlive-backend
npm install
```

### Environment variables
Copy `.env.example` to `.env` and fill in the values:

| Variable | Description | Example |
|---|---|---|
| `PORT` | Port the server listens on | `8000` |
| `MONGO_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/bidlive` |
| `CLIENT_URL` | Frontend URL allowed by CORS and Socket.io | `http://localhost:5173` |
| `NODE_ENV` | `development` or `production` | `development` |
| `JWT_SECRET` | Long random string used to sign tokens | — |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name | — |
| `CLOUDINARY_API_KEY` | Cloudinary API key | — |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | — |
| `ADMIN_NAME` | Name of the first admin (seed script only) | `Admin` |
| `ADMIN_EMAIL` | Email of the first admin (seed script only) | `admin@example.com` |
| `ADMIN_PASSWORD` | Password of the first admin (seed script only) | — |

Generate a strong JWT secret with:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### Create the first admin
Admins can't sign up through the API (for security). Create the first one with the seed script:
```bash
npm run seed:admin
```

### Run
```bash
npm run dev     # development, auto-restarts with nodemon
npm start       # production
```
The API runs at `http://localhost:8000/api` — check `GET /api/health`.

---

## API reference

Protected routes expect the header `Authorization: Bearer <token>`.

### Auth
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/api/auth/signup` | Public | Create an account (`bidder` or `seller`) |
| POST | `/api/auth/signin` | Public | Log in, returns a JWT |
| GET | `/api/auth/me` | Logged in | Current user |

### Auctions
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/api/auctions` | Public | List auctions — `status`, `category`, `search`, `sort`, `page`, `limit` |
| GET | `/api/auctions/:id` | Public* | One auction (*pending/rejected only for owner or admin) |
| POST | `/api/auctions` | Seller | Create an auction (multipart form with `images`) |
| PATCH | `/api/auctions/:id` | Seller (owner) | Edit while pending |
| DELETE | `/api/auctions/:id` | Seller (owner) / Admin | Delete (not while live or ended) |

### Bids
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/api/auctions/:id/bids` | Public | Bid history, newest first |
| POST | `/api/auctions/:id/bids` | Bidder | Place a bid `{ "amount": 5000 }` |

### My dashboard
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/api/me/bids` | Bidder | Auctions I bid on, with my status |
| GET | `/api/me/won` | Bidder | Auctions I won |
| GET | `/api/me/auctions` | Seller | My auctions with counts per status |

### Admin
| Method | Route | Description |
|---|---|---|
| GET | `/api/admin/auctions?status=pending` | Review queue |
| PATCH | `/api/admin/auctions/:id/approve` | Approve an auction |
| PATCH | `/api/admin/auctions/:id/reject` | Reject with `{ "reason": "..." }` |
| GET | `/api/admin/users` | List users — `role`, `status`, `search` |
| PATCH | `/api/admin/users/:id/block` | Block / unblock a user |
| GET | `/api/admin/stats` | Dashboard counts |

### Error format
Every error uses the same shape:
```json
{ "success": false, "message": "Your bid must be at least ₹5500" }
```

---

## Socket.io events

Connect with `io(SERVER_URL, { auth: { token } })`. Guests may connect without a token to watch auctions.

| Direction | Event | Payload |
|---|---|---|
| Client → Server | `auction:join` | `auctionId` (with acknowledgement) |
| Client → Server | `auction:leave` | `auctionId` |
| Server → Auction room | `auction:watchers` | `{ auctionId, count }` |
| Server → Auction room | `bid:new` | `{ auctionId, bid, currentPrice, bidCount, minimumNextBid }` |
| Server → Auction room | `auction:started` | `{ auctionId, status, endTime }` |
| Server → Auction room | `auction:ended` | `{ auctionId, winner, finalPrice }` |
| Server → User | `notify:outbid` | `{ auctionId, auctionTitle, newPrice, message }` |
| Server → User | `notify:won` | `{ auctionId, auctionTitle, finalPrice, message }` |
| Server → User | `notify:auction-ended` | `{ auctionId, auctionTitle, sold, finalPrice, message }` |

---

## Project structure

```
bidlive-backend/
├── config/          # Database and Cloudinary setup
├── controllers/     # Route logic (auth, auctions, bids, me, admin)
├── jobs/            # Auction scheduler (node-cron)
├── middleware/      # auth, authorize, upload, validate, rate limiters, errors
├── models/          # User, Auction, Bid
├── routes/          # Express routers
├── scripts/         # seedAdmin.js
├── sockets/         # Socket.io setup, auth and auction room handlers
├── utils/           # ApiError, token and Cloudinary helpers
├── validators/      # express-validator rules
└── server.js        # App entry point
```

---

## Testing

All routes were tested with a Postman collection (58 requests covering success and error cases), and the real-time events with Postman's Socket.IO client.

---

## Possible improvements

- MongoDB **transactions** to make the bid update and bid history write all-or-nothing
- **Redis** for shared rate-limit counters and the Socket.io adapter, to run several server instances
- Automated tests (Jest + Supertest)
- Payments for winners and email notifications