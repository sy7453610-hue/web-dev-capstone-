# Viva preparation notes

## Project summary

Vibeo is a MERN event platform with three roles. Users discover events and book seats; organizers publish events and inspect sales; admins manage user roles. The main technical challenge is keeping seat availability consistent while several users browse and reserve seats.

## Architecture

- React/Vite provides the single-page client. Axios adds the JWT to protected requests; React context manages authentication.
- Express routes validate and authorize requests before controllers apply business rules.
- Mongoose stores users, events, embedded seat inventory, and bookings in MongoDB.
- Socket.IO rooms broadcast event-specific seat/viewer changes. Authenticated sockets join private user rooms for booking notifications.
- The client and API are deployed separately; environment variables connect the Vercel client to the Render API and MongoDB Atlas.

## Common questions

**How do seat locks prevent a double booking?** The server updates an event only when every requested seat is available, expired, or already locked by the same user. The lock includes an expiry time. Booking confirmation checks that each seat is still locked by that user before marking it booked.

**What if the browser closes before confirmation?** The user can release the lock when leaving/changing selection. A periodic server cleanup releases expired locks if the client does not.

**Why use Socket.IO rooms?** Rooms scope broadcasts to clients watching one event. The private `user:<id>` room delivers booking notifications to a verified JWT session without sending them to other users.

**How is access controlled?** JWT middleware resolves the account on each protected API request. Role middleware protects organizer/admin capabilities, while event and booking controllers additionally check ownership.

**How are passwords handled?** Passwords are hashed with bcryptjs. The model excludes the password field by default; only login explicitly selects it for comparison.

**Is payment processed?** No. Payment is simulated; a successful booking creates a confirmed ticket. No card data is collected. A real payment provider and webhook verification would be a future extension.

**What is tested?** `npm run smoke` exercises registration, login, `/me`, role denial, event creation/search, competing locks, booking, history, organizer analytics/attendees, cancellation, seat release, and cleanup.

## Admin module viva questions

1. **How is admin access enforced?** Every `/api/admin` route runs JWT verification first and then `authorize("admin")`. The backend checks this independently of the React route guard, so manually calling an API does not bypass role checks.
2. **Why protect the last administrator?** Demoting, blocking, or deleting the final admin could permanently lock the project out of management. The API checks remaining admin accounts before those actions, and it also forbids self-demotion, self-blocking, and self-deletion.
3. **How does account blocking work?** An admin changes `isActive`. Login checks the field before issuing a JWT, and `protect` reloads the account on every request and rejects a blocked account, including an already-issued token.
4. **How are the analytics produced?** MongoDB aggregation groups confirmed bookings by UTC date and event category, joins events for category/name data, totals ticket counts and revenue, and ranks the best-selling events. The API fills missing dates/weeks with zero values for stable charts.
5. **How does event cancellation keep seats in sync?** The existing event update flow marks confirmed bookings cancelled, resets each seat and its lock fields, then emits `seatsUpdated` to the event's Socket.IO room.
6. **What does the audit log contain?** Each administrator action stores the acting admin, action name, target type and ID, relevant details, and timestamp. The dashboard reads this newest-first through a paginated endpoint.
7. **How is a CSV export safe to open?** The export endpoint emits a CSV content type and attachment filename, and each cell is quoted with embedded quotes doubled so commas and quotes in user content do not break columns.
8. **How are organizer deletions handled safely?** Deletion is refused if the organizer has an upcoming event with confirmed bookings. Otherwise, their events are reassigned to the acting admin, and their confirmed bookings are cancelled with the booked seats released.

## Demo setup

Use the development accounts and password documented in the root README. Seed only a disposable local/development database: the seed script resets its users, events, and bookings.

## Limitations and future work

- Integrate a payment provider with idempotent webhooks and refunds.
- Add automated frontend component/end-to-end tests and broader API tests.
- Add observability, production email delivery checks, and backups/retention policies.
- For multi-instance deployments, use a shared Socket.IO adapter and distributed viewer counts.
- Replace demo credentials and use dedicated production secrets before launch.
