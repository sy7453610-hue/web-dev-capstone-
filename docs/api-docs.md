<!-- Purpose: Document Vibeo's API endpoints and request/response formats. -->

# Vibeo API reference

Base URL for local development: `http://localhost:5000/api`

Protected routes use `Authorization: Bearer <JWT>`. JSON request bodies use `Content-Type: application/json`. Validation failures return `400` with a `message` and an `errors` array. The API also uses `401` for missing/invalid authentication, `403` for insufficient permissions, `404` for missing resources, and `409` for seat-lock conflicts.

## Authentication

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Create a user or organizer account |
| POST | `/auth/login` | Public | Return a JWT and account |
| GET | `/auth/me` | User | Return the current account |
| PUT | `/auth/profile` | User | Update `name` and/or `avatar` |
| GET | `/auth/github/status` | Public | Return `{ "configured": boolean }` |
| GET | `/auth/github` | Public | Begin GitHub OAuth when configured |

Registration body:

```json
{
  "name": "Asha Rao",
  "email": "asha@example.com",
  "password": "example-password",
  "role": "user"
}
```

Only `user` and `organizer` can be selected at registration; the server does not allow self-registration as an admin. Login and registration return `{ "message", "token", "user" }`. Profile accepts one or both fields, for example `{ "name": "Asha Rao" }`.

## Events

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/events` | Public | Search and browse upcoming events |
| GET | `/events/:id` | Public | Event details and seat map |
| GET | `/events/my/list` | Organizer/admin | List managed events |
| POST | `/events` | Organizer/admin | Create an event |
| PUT | `/events/:id` | Owner organizer/admin | Update an event |
| DELETE | `/events/:id` | Owner organizer/admin | Delete an event and cancel its bookings |

`GET /events` supports `search`, `category`, `city`, `dateStart`, `dateEnd`, `sort`, `page`, and `limit`. Date filters must be supplied together as ISO 8601 timestamps; the range includes `dateStart` and excludes `dateEnd`. `sort` accepts `date`, `featured`, `trending`, `price_low`, `price_high`, or `newest`; limit is capped at 50. Featured events sort before other upcoming events for `sort=featured`. Response shape: `{ "total", "page", "pages", "count", "events" }`. Event-list items include `availableSeats`; the detail response is `{ "event" }` and its seat items expose only seat number and status.

Event creation requires `title`, `description`, `category`, `venue`, `city`, future `date`, `price`, and `totalSeats` (1–260); `posterUrl` is optional. Categories are `Movie`, `Concert`, `Comedy`, `Workshop`, `Sports`, and `Other`. The organizer is set from the authenticated account.

## Bookings and seat locking

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/bookings/lock` | User | Temporarily lock selected seats for five minutes |
| POST | `/bookings/release` | User | Release the current user's selected seat locks |
| POST | `/bookings` | User | Confirm a booking for seats locked by that user |
| GET | `/bookings/my` | User | List the current user's bookings |
| PUT | `/bookings/:id/cancel` | Owner/admin | Cancel a confirmed booking and release its seats |
| GET | `/bookings/event/:eventId` | Owner organizer/admin | List confirmed attendees |
| GET | `/bookings/organizer/stats` | Organizer/admin | Return revenue, bookings, tickets, and occupancy |

Lock, release, and confirmation use the same body:

```json
{
  "eventId": "<MongoDB event ID>",
  "seats": ["A1", "A2"]
}
```

Locking returns `lockedUntil`. Confirmation succeeds only when each requested seat is still locked by the requesting user; a conflict returns `409`. Payment is simulated; no card details or payment processor are used. A successful response contains `{ "message", "emailSent", "booking" }`.

Organizer statistics return `{ "totals", "byEvent" }`. Attendee results include confirmed bookings and ticket counts; only an event's organizer or an admin can access them.

## Administrator

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/admin/stats` | Admin | Counts, sales totals, today's activity, latest bookings, and attention counts |
| GET | `/admin/analytics` | Admin | Daily revenue/bookings, category totals, top events, and weekly new users |
| GET | `/admin/users` | Admin | Search/filter and paginate users |
| GET | `/admin/users/:id` | Admin | User details, booking summary, and recent bookings |
| PUT | `/admin/users/:id/role` | Admin | Change a user's role |
| PUT | `/admin/users/:id/status` | Admin | Block or unblock a user |
| DELETE | `/admin/users/:id` | Admin | Delete a user, cancel confirmed bookings, and release seats |
| GET | `/admin/events` | Admin | Search/filter and paginate all events with organizer and sales metrics |
| PUT | `/admin/events/:id/featured` | Admin | Set the event's `featured` flag |
| PUT | `/admin/events/:id/status` | Admin | Change event status; cancellation cancels confirmed bookings and releases seats |
| DELETE | `/admin/events/:id` | Admin | Delete an event and cancel its bookings |
| GET | `/admin/bookings` | Admin | Search/filter and paginate bookings with populated user/event details |
| PUT | `/admin/bookings/:id/cancel` | Admin | Cancel a booking and release its seats |
| GET | `/admin/export/users.csv` | Admin | Download users as escaped CSV |
| GET | `/admin/export/bookings.csv` | Admin | Download bookings as escaped CSV |
| GET | `/admin/audit-logs` | Admin | Paginated newest-first administrator activity |

User list filters: `search` (name/email), `role` (`user`, `organizer`, `admin`), `status` (`active`, `blocked`), `page`, and `limit` (maximum 100). Event filters: `search`, `category`, `status`, `page`, and `limit`. Booking filters: `status`, `event`, `user`, `from`, `to`, `search` (booking code), `page`, and `limit`.

Request bodies:

```json
{ "role": "organizer" }
```

```json
{ "isActive": false }
```

```json
{ "featured": true }
```

```json
{ "status": "cancelled" }
```

List responses include `users`, `events`, `bookings`, or `logs` plus `total`, `page`, `limit`, and `pages`. Event results add organizer name, confirmed tickets sold, and revenue. User deletion is refused when an organizer has upcoming events with confirmed bookings; otherwise, their events are transferred to the acting admin before account removal. An admin cannot change, block, or delete their own account, and the last administrator cannot be demoted, blocked, or deleted. Admin actions are recorded in the audit log. When event or booking cancellation frees seats, clients in that event's Socket.IO room receive `seatsUpdated`.

To create or promote an admin for the database in `MONGO_URI`, configure `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`, then run `npm run create-admin` from `server/`. Public signup remains limited to `user` and `organizer`.

## Health and real-time events

- `GET /health` (outside `/api`) returns `{ "status": "ok" }`.
- Connect Socket.IO to the API origin. `joinEvent` accepts an event ID and joins `event:<id>`; `leaveEvent` leaves it. `viewerCount` reports the number of connected sockets in that event room.
- `seatsUpdated` carries `{ "eventId", "seats", "status" }`. Booking confirmation is delivered as a `notification` to the authenticated user's `user:<id>` room.
- Socket authentication is optional for public event rooms. Send a JWT in Socket.IO auth as `{ "token": "<JWT>" }` to join the private user room.

## Seeded demo accounts

After running `npm run seed` against a development database, all accounts use `Test@1234`: `admin@ticketpop.com`, `organizer1@ticketpop.com`, `organizer2@ticketpop.com`, `user1@ticketpop.com`, `user2@ticketpop.com`, and `user3@ticketpop.com`.
