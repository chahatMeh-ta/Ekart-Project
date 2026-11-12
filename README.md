# Ekart-Project

## Authentication setup

Email verification and password recovery send one-time codes through the SMTP settings in `backend/.env` (`EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, and `EMAIL_PASS`). The current `.env.example` values are placeholders and must be replaced. For Gmail, turn on 2-Step Verification, create a Google App Password in your Google Account security settings, put your Gmail address in `EMAIL_USER` and that App Password in `EMAIL_PASS`, then restart the backend. Do not use or share your normal Gmail password. Never commit the real `.env` file.

The password entered on DESIRE is a separate password for the shopping account. Signup verifies mailbox ownership using the emailed OTP; login checks the DESIRE password. The app must never ask for or check your Gmail password.

To enable Google sign-in, create a Google OAuth client ID for a Web application, allow the storefront origin (for local development, `http://localhost:5173`), and set the same client ID in both:

- `backend/.env` as `GOOGLE_CLIENT_ID`
- `frontend/.env` as `VITE_GOOGLE_CLIENT_ID` (copy `frontend/.env.example`)

Restart both development servers after changing environment settings. The frontend client ID is public; do not put a Google client secret in frontend configuration.