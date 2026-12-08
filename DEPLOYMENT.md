# Deployment Guide — Face Recognition Security Camera

This guide covers deploying the MERN app using **MongoDB Atlas** (database), **Render** (Express backend), and **Vercel** (React + Vite frontend).

---

## 1. MongoDB Atlas (Database)

1. Create a free cluster at [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with a strong password (**Database Access**).
3. Under **Network Access**, allow access from Render (or `0.0.0.0/0` if Render uses dynamic outbound IPs).
4. Copy the connection string (`mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/face_security?retryWrites=true&w=majority`).

---

## 2. Render (Backend — `server/`)

1. Push your repository to GitHub (verify `.env` and `uploads/` are ignored via `.gitignore`).
2. In Render, click **New + → Web Service** and connect your repository.
3. Configure the service:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. Add **Environment Variables** in Render:
   - `NODE_ENV` = `production`
   - `PORT` = `5000` (Render also injects `PORT` automatically)
   - `MONGO_URI` = `<your MongoDB Atlas connection string>`
   - `CLIENT_URL` = `https://your-app.vercel.app` (comma-separated if multiple origins)
   - `JWT_SECRET` = `<random 32+ character secret>`
   - `JWT_EXPIRES_IN` = `8h`
   - `ADMIN_EMAIL` = `<your-admin-email>`
   - `ADMIN_PASSWORD` = `<strong-admin-password>`
   - `WHATSAPP_COOLDOWN_SECONDS` = `60`
   - `AWS_REGION` = `<your AWS region, e.g. ap-southeast-2>`
   - `S3_BUCKET` = `<your private S3 bucket name>`
   - `AWS_ACCESS_KEY_ID` = `<your IAM access key ID>`
   - `AWS_SECRET_ACCESS_KEY` = `<your IAM secret access key>`
   - `TWILIO_ACCOUNT_SID` = `<your Twilio Account SID>`
   - `TWILIO_AUTH_TOKEN` = `<your Twilio Auth Token>`
   - `TWILIO_WHATSAPP_FROM` = `whatsapp:+14155238886`
   - `WHATSAPP_TO` = `whatsapp:+91XXXXXXXXXX`
5. Deploy and verify `GET https://your-backend.onrender.com/api/health` returns `{ "status": "ok", "db": "connected", "readyState": 1 }`.

---

## 3. Seed the Admin User in Production

1. Open the **Render Shell** for your backend service (or run locally once with production `MONGO_URI` in a temporary command, without committing it).
2. Run:
   ```bash
   node seedAdmin.js
   ```
3. Confirm it prints `Admin created: <ADMIN_EMAIL>`.
4. (Optional) Remove `ADMIN_PASSWORD` from Render env vars after seeding if you do not need to re-run the seed script.

---

## 4. Vercel (Frontend — `client/`)

1. In Vercel, click **Add New → Project** and import your repository.
2. Configure the project:
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add **Environment Variables** in Vercel:
   - `VITE_API_URL` = `https://your-backend.onrender.com/api`
4. Deploy. `client/vercel.json` ensures refreshing `/live`, `/people`, `/register-person`, and `/alerts` rewrites cleanly to `/index.html`.
5. Make sure `CLIENT_URL` in Render matches your exact Vercel URL (e.g. `https://face-security.vercel.app`, no trailing slash).

---

## 5. How to Change the Admin Password

1. Open the **Render Shell** for your backend service (in `server/`).
2. Run a one-off ESM Node command using your `User` model (so the `pre('save')` hook hashes the new password with `bcryptjs`):
   ```bash
   node -e "import('dotenv/config').then(async () => { const { default: connectDB } = await import('./config/db.js'); const { default: User } = await import('./models/User.js'); await connectDB(); const user = await User.findOne({ email: process.env.ADMIN_EMAIL }); user.password = 'YourNewStrongPassword123!'; await user.save(); console.log('Password updated'); process.exit(0); })"
   ```
3. Update `ADMIN_PASSWORD` in Render env vars (or remove it if you don't need `seedAdmin.js` again).

---

## 6. Rotating Secrets

- **`JWT_SECRET`**: Generate a new 32+ char random string (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`), update it in Render, and redeploy. Existing tokens will immediately expire and admins will re-login.
- **`AWS_SECRET_ACCESS_KEY` / `TWILIO_AUTH_TOKEN`**: Regenerate in the AWS IAM / Twilio console, update in Render, and redeploy.
- **`MONGO_URI` password**: Update the user password in MongoDB Atlas **Database Access**, update `MONGO_URI` in Render, and redeploy.
