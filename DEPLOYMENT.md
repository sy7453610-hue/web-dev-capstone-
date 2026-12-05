# Vibeo deployment

Deploy the client to Vercel, the API to Render, and use a dedicated MongoDB Atlas database. Never run the demo seed against production data: `npm run seed` deletes all users, events, and bookings in its configured database.

## 1. Prepare MongoDB Atlas

1. Create a production cluster and a database user with only the permissions the app needs.
2. Add the Render service's outbound IPs to Atlas Network Access when available. If the deployment plan does not provide stable outbound IPs, choose an appropriate restricted network strategy rather than committing credentials or leaving the cluster unrestricted.
3. Copy the application connection string into Render as `MONGO_URI`. URL-encode special characters in the database password.

## 2. Deploy the API to Render

The root `render.yaml` describes the service. In Render, connect the repository and create the Blueprint service, or configure these values manually:

| Setting | Value |
|---|---|
| Root directory | `server` |
| Runtime | Node |
| Build command | `npm install` |
| Start command | `npm start` |
| Health check path | `/health` |

Set these Render environment variables; never commit their values:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGO_URI` | Atlas connection string |
| `JWT_SECRET` | Long, unique, random secret |
| `CLIENT_URL` | Canonical deployed Vercel origin, with no path |
| `CLIENT_URLS` | Comma-separated Vercel origins allowed by CORS |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Optional GitHub OAuth app credentials |
| `GITHUB_CALLBACK_URL` | `https://<render-host>/api/auth/github/callback` |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM` | Optional SMTP settings |

Render provides `PORT`; do not hard-code it. After deployment, verify `https://<render-host>/health` returns `{"status":"ok"}` and `https://<render-host>/api/events` returns the event-list response.

GitHub OAuth is optional. To enable it, configure the GitHub OAuth app's callback URL to exactly match `GITHUB_CALLBACK_URL` and set all three GitHub variables. Check `/api/auth/github/status` before directing users to OAuth.

## 3. Deploy the client to Vercel

1. Import the repository in Vercel.
2. Set the project root directory to `client`; use the detected Vite settings or set the build command to `npm run build` and output directory to `dist`.
3. Add these Vercel environment variables for **Production** and any Preview environment that should connect to the API:

   ```text
   VITE_API_URL=https://<render-host>/api
   VITE_SOCKET_URL=https://<render-host>
   ```

4. Deploy and copy the canonical Vercel origin into Render's `CLIENT_URL` and `CLIENT_URLS`. Include preview origins only if those deployments need API access.
5. Redeploy the API after changing its CORS values, and redeploy the client after changing its `VITE_*` values.

`client/vercel.json` sends client-side routes to the Vite entry point so direct links and refreshes work.

## 4. Production verification

- Check `/health` and `/api/events` on the deployed API.
- Open the client, create or log into a test account, and verify event browsing.
- Verify a seat lock, booking, QR e-ticket, and cancellation using a disposable test event.
- Verify organizer/admin access with separate test accounts.
- Check the browser console and Render logs for failed requests or Socket.IO connections.
- Confirm HTTPS origins are exact in `CLIENT_URL` and `CLIENT_URLS`.
- Keep `server/.env`, `client/.env`, demo credentials, and production secrets private.
