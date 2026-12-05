# Vibeo

Vibeo — Feel the vibe. Book the moment.

Vibeo is a full-stack event discovery and ticket-booking capstone project. Users can browse events, select seats with temporary live locks, confirm e-tickets, and manage bookings. Organizers can manage events and view attendee and revenue data; admins can manage user roles.

## Features

- Event discovery with search, category/city/date filters, sorting, and pagination
- JWT authentication, user/organizer/admin roles, optional GitHub OAuth
- Live event viewer counts, seat updates, booking notifications, and five-minute seat locks
- QR e-tickets, booking cancellation, and optional Nodemailer confirmations
- Organizer event management, attendee lists, revenue and occupancy analytics
- Admin dashboard for users, events, bookings, analytics, activity logs, and CSV exports
- Responsive React client with a cinematic dark theme

## Tech stack

- **Client:** React, Vite, React Router, Axios, Socket.IO Client, Recharts, Framer Motion
- **Server:** Node.js, Express, Mongoose, MongoDB, Socket.IO
- **Authentication/security:** JWT, bcryptjs, Passport GitHub OAuth, Helmet, express-rate-limit, express-validator
- **Deployment:** Vercel (client), Render (server), MongoDB Atlas

## Project layout

```text
./
├── client/                 # React/Vite application
├── server/                 # Express API and Socket.IO server
├── docs/                   # API reference, Postman collection, viva and screenshot notes
├── DEPLOYMENT.md           # Vercel, Render, and Atlas deployment guide
└── README.md
```

## Local setup

Requirements: Node.js 22.12 or newer, npm, and MongoDB (local or Atlas).

1. Configure the backend:

   ```powershell
   cd server
   Copy-Item .env.example .env
   ```

   Set `MONGO_URI` and a long random `JWT_SECRET` in `server/.env`. GitHub OAuth and SMTP values are optional for local development.

2. Install and start the backend in one terminal:

   ```powershell
   cd server
   npm install
   npm run seed
   npm run dev
   ```

   Seeding **clears and recreates the users, events, and bookings in the configured database**. Use only a development database.

3. Configure and start the client in a second terminal:

   ```powershell
   cd client
   Copy-Item .env.example .env
   npm install
   npm run dev -- --host 0.0.0.0 --port 5174
   ```

4. Open `http://localhost:5174`. The backend health endpoint is `http://localhost:5000/health`.

Run the API regression check with the backend running:

```powershell
cd server
npm run smoke
```

Create a production client bundle with:

```powershell
cd client
npm run build
```

## Demo accounts

The seed script creates these accounts; each has the password `Test@1234`.

| Role | Email |
|---|---|
| Admin | `admin@ticketpop.com` |
| Organizer | `organizer1@ticketpop.com` |
| Organizer | `organizer2@ticketpop.com` |
| User | `user1@ticketpop.com` |
| User | `user2@ticketpop.com` |
| User | `user3@ticketpop.com` |

Change demo passwords and use a separate database before any public deployment.

## Admin module

The admin dashboard is available at `/admin` to authenticated admin accounts. It includes overview metrics, user blocking and role management, event status and featured controls, booking cancellation, 30-day and category analytics, an audit log, and CSV exports. Every `/api/admin` endpoint requires a valid JWT and the `admin` role; the server also prevents administrators from changing or deleting their own account and protects the last active administrator.

The seed creates the local demo admin `admin@ticketpop.com` with the shared demo password above. These existing demo login addresses are retained for compatibility. To create or promote an administrator in another database, configure that database's `MONGO_URI` and provide an admin name, email, and password:

```powershell
$env:ADMIN_NAME = "Vibeo Admin"
$env:ADMIN_EMAIL = "admin@example.com"
$env:ADMIN_PASSWORD = "Use-a-long-unique-password"
npm run create-admin
```

The command hashes the password and creates or promotes the matching account. It can also receive `--name=... --email=... --password=...` arguments. Never use demo credentials in a deployed environment.

## Documentation

- [Deployment guide](./DEPLOYMENT.md)
- [API documentation](./docs/api-docs.md)
- [Postman collection](./docs/postman_collection.json)
- [Capstone rubric map](./docs/rubric-map.md)
- [Viva preparation notes](./docs/viva-notes.md)
- [Screenshot checklist](./docs/screenshot-checklist.md)
- [Suggested milestone commits](./docs/milestone-commits.md)

## Screenshots

Add reviewed project screenshots under `docs/screenshots/` and link them here:

| Screen | Screenshot |
|---|---|
| Home and event discovery | _Add `docs/screenshots/home.png`_ |
| Event details and live seat map | _Add `docs/screenshots/event-details.png`_ |
| Confirmed QR e-ticket | _Add `docs/screenshots/e-ticket.png`_ |
| Organizer analytics | _Add `docs/screenshots/organizer-dashboard.png`_ |
| Admin user management | _Add `docs/screenshots/admin-dashboard.png`_ |

## Live links

- **Client:** _Add the deployed Vercel URL_
- **API:** _Add the deployed Render URL_
- **API health:** _Add the Render URL followed by `/health`_

Do not publish environment files, access tokens, database credentials, or real user information.
