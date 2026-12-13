# Ekart-Project

## Authentication setup

Email verification, password recovery, and every password or Google sign-in require one-time codes sent through the SMTP settings in `backend/.env` (`EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, and `EMAIL_PASS`). The current `.env.example` values are placeholders and must be replaced. For Gmail, turn on 2-Step Verification, create a Google App Password in your Google Account security settings, put your Gmail address in `EMAIL_USER` and that App Password in `EMAIL_PASS`, then restart the backend. Do not use or share your normal Gmail password. Never commit the real `.env` file.

The password entered on DESIRE is a separate password for the shopping account. Signup verifies mailbox ownership using the emailed OTP; sign-in checks the DESIRE password or Google identity and then requires an emailed OTP before issuing a session. The app must never ask for or check your Gmail password.

To enable Google sign-in, create a Google OAuth client ID for a Web application, allow the storefront origin (for local development, `http://localhost:5173`), and set the same client ID in both:

- `backend/.env` as `GOOGLE_CLIENT_ID`
- `frontend/.env` as `VITE_GOOGLE_CLIENT_ID` (copy `frontend/.env.example`)

Restart both development servers after changing environment settings. The frontend client ID is public; do not put a Google client secret in frontend configuration.

For local frontend development, `frontend/.env.development` points API calls to `http://localhost:5000`. Vite loads this file for `npm run dev`; the API helper appends `/api`, and the local file is git-ignored.

For production, set `VITE_API_BASE_URL` in the frontend host's production environment to the deployed backend origin (without `/api`), and set `VITE_GOOGLE_CLIENT_ID` there as well. Vite embeds these `VITE_` values into the frontend build, so redeploy after changing them. Do not put backend secrets in frontend environment variables. `frontend/.env.production.example` documents the required production variables without containing a provider-specific URL. The local `frontend/.env.production` is git-ignored; fill it only after the backend has a public URL. Hosting platforms such as Vercel must also receive the production variables in their dashboard.

## Razorpay payments

Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `backend/.env`, then restart the backend. Use a matching pair of Razorpay test-mode keys while testing; live-mode payments can charge real money. Keep the secret key on the backend, do not share it, and never commit `.env`.

The checkout sends the cart and delivery address to the authenticated backend. The backend calculates the total from its product catalog, creates the Razorpay order, and verifies the returned payment signature and captured payment before sending the order confirmation email. Razorpay Checkout also needs an internet connection in the browser.