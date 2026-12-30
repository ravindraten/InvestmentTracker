# Investment Tracker Setup

## Orbit UI (Live App)

**`index.html`** now uses the **Orbit** design — a soft sage-and-cream, card-based tracker with the original Supabase login, email-based roles, test-user demo mode and cloud sync fully wired in.

- **Combined** is overview-only and hides the assets section entirely; both Ravindra's and Supriya's real totals stay visible.
- Holdings appear only when **Ravindra** or **Supriya** is selected (or automatically for a single-owner viewer / test user).
- Asset rows show native amounts as entered — EUR holdings in euros, INR holdings in rupees — with no per-row conversion. Overview totals, shares and metal values use the FX and metal rates.
- **Test user:** sign in with `testuser@gmail.com` and any password to load `dummy_data.json` locally.
- **Read-only roles:** `` sees only Ravindra's portfolio; any other email sees only Supriya's.

## Other Redesign Concepts (Prototypes)

Open **`redesigns/index.html`** in a browser to compare the three UI directions side by side:

- **01 Quiet Ledger** (`redesigns/ledger.html`) — calm, light and editorial; one unified holdings ledger with rates tucked into a drawer.
- **02 Night Pulse** (`redesigns/pulse.html`) — dark sidebar dashboard; net worth, allocation, owner split, currency mix and market rates in one bento grid.
- **03 Orbit** (`redesigns/orbit.html`) — the design now live in `index.html`; standalone interactive prototype with its own local demo data.

The standalone prototypes use `redesigns/shared.js` with public dummy demo data only (the values from `dummy_data.json`), and store their demo copies under separate `rs_concept_*` localStorage keys, so they never touch Supabase or real portfolio data. The gallery screenshots and mobile previews are generated from this dummy data only.

## Supabase Auth Setup (Required for invest_shared.html)

### 1. Enable Authentication

1. Go to your [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project: `XXX`
3. Go to **Authentication** → **Providers** → **Email**
4. Enable **Email** provider

### 2. Create Users

1. Go to **Authentication** → **Users**
2. Click **Add user**
3. Enter email and password for each user (e.g., ravi@example.com)

### 3. Test User (No Auth Required)

The app includes a special **Test User** (`testuser@gmail.com`) that bypasses Supabase authentication entirely:

- **No setup required** - just login with `testuser@gmail.com` (any password works)
- **Dummy data** - pre-loaded with sample investments from `dummy_data.json`
- **Local storage** - data is saved to browser localStorage, not Supabase
- **Edit access** - test user can add/edit/delete their own dummy investments
- **Isolated view** - only sees the "Test User" tab with their own data

To customize the dummy data, edit `dummy_data.json` before logging in as test user.

### 3. Enable Row Level Security (Recommended)

1. Go to **SQL Editor**
2. Run this query:

```sql
-- Enable RLS on the table
ALTER TABLE portfolio_state ENABLE ROW LEVEL SECURITY;

-- Allow only authenticated users to access their data
CREATE POLICY "Auth users can access" ON portfolio_state
FOR ALL USING (auth.uid() IS NOT NULL);
```

### 4. Deploy to GitHub Pages

1. Create a `docs` folder in your repo
2. Copy `invest_shared.html` to `docs/index.html`
3. Go to repo **Settings** → **Pages**
4. Select `docs` folder as source
5. Your site will be at: `https://username.github.io/repo-name/`

## Features

- **Real authentication** - Not just a PIN, actual Supabase Auth
- **Cloud sync** - Data syncs across devices
- **Multiple users** - Can create separate accounts for Ravi and Supriya
- **Test User mode** - No-auth demo user with dummy data, perfect for testing

## Troubleshooting

### "Login failed" error
- Check email/password is correct
- Verify Email provider is enabled in Supabase

### "Sync Error" on login
- Check RLS policy is set correctly
- Verify `portfolio_state` table exists

### Data not loading
- Check browser console (F12) for errors
- Verify Supabase project is not paused