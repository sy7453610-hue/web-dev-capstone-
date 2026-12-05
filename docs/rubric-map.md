# Capstone rubric map

| Common evaluation area | Vibeo evidence |
|---|---|
| Frontend framework and responsive design | React/Vite pages, shared responsive styles, event search and booking flows |
| Backend architecture | Express MVC controllers, models, modular routes, validation middleware, centralized errors |
| Database design | Mongoose `User`, `Event` with embedded seats, and `Booking` schemas |
| Authentication and authorization | JWT, bcrypt password hashes, protected routes, and user/organizer/admin roles |
| Core business workflow | Event creation and discovery, seat locking, booking confirmation, cancellation, e-ticket QR |
| Real-time features | Socket.IO event rooms, live seat updates and viewer counts, private booking notifications |
| Analytics and administration | Organizer attendee/revenue/occupancy dashboards; admin user and role management |
| Security and reliability | Helmet, API/auth rate limits, CORS allowlist, request validation, password-field exclusion, smoke tests |
| Deployment readiness | Vercel and Render configuration, environment templates, Atlas setup guide, health endpoint |
| Testing and documentation | `npm run smoke`, API reference, Postman collection, setup and viva notes |

For assessment evidence, capture the screens listed in [the screenshot checklist](./screenshot-checklist.md) after deploying with test data.
