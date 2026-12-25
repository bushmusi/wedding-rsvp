# Wedding RSVP site

A bilingual (English / Amharic) wedding invitation and RSVP site. Built with React, Vite, Tailwind and Framer Motion.

**Sections:** envelope that opens with a wax seal → hero → welcome verse → countdown with a "Save the Date" calendar (Gregorian or Ethiopian) → schedule with a rose that follows your scroll → map → Telegram photo sharing → RSVP form (with an optional voice note) → photo gallery → guest wishes carousel → FAQ → footer. A YouTube song starts when the envelope is tapped (guests can pause it).

## Run it

```bash
export PATH=$HOME/.local/node/bin:$PATH   # Linux Node installed for WSL
npm install
npm run dev        # http://localhost:5173
npm run build      # production build → dist/
```

## Customize

1. **`src/config.js`**: names, the program and places, the three kinds of guest, Telegram bot, contacts, music, photo paths.
   The Ethiopian date and calendar are calculated automatically from each kind's `date`.
2. **Photos**: put your images in `public/assets/photos/` (`.jpg` or `.webp` work best) and update the paths in `config.js`.
3. **Music**: in `src/config.js` set `music.youtube` to a YouTube video id (the part after `watch?v=`; the video must allow embedding), or put an mp3 in `public/assets/` and set `music.file: '/assets/song.mp3'`. The wedding-day contact (`dayContact`) and the footer credit (`developer`) are there too.
4. **Wording**: everything else is in `src/locales/en.js` and `src/locales/am.js`.

## Photos

The couple's original photos live in `photos-original/`. That folder is not published, because the originals are about 10 MB each.
Run `npm run photos` to make web copies in `public/assets/photos/couple/`. Each copy is at most 2000px, roughly 150–300 KB, with camera and GPS data removed.
Then choose which copies to use in `src/config.js` (`heroImage`, `countdownImage`, `gallery`).

## Run it

```bash
export PATH=$HOME/.local/node/bin:$PATH   # WSL: Linux Node 22+
npm install
cp .env.example .env                      # then set ADMIN_PASSWORD
npm run dev                               # site on :5173, API on :3001
```

- Guest site: http://localhost:5173
- Admin dashboard: http://localhost:5173/admin (password from `.env`)

Data is stored in SQLite at `data/wedding.db` and voice notes in `data/voice/`. Back up the `data/` folder.

## Three kinds of guest

Each personal link belongs to one kind of invitation (`guestKinds` in `src/config.js`):

| Kind | Day | Program | Places shown | Photo sharing |
|---|---|---|---|---|
| **Full program** | Sun, Jan 17 | Bride's home → Church → Dinner | Church + dinner venue | yes |
| **Bride's home + church** | Sun, Jan 17 | Bride's home → Church | Church | yes |
| **Lunch · Jan 21** | Thu, Jan 21 | Lunch | Yohannes Kitfo | no |

The envelope, hero date, countdown, calendar, schedule, map, FAQ answer and the invitation message all follow the guest's kind.
Links look the same for every kind (`/abebe-kebede`); the kind is stored privately and only shown in admin, so guests can't see or change it.
The general link (the site without a name) shows the full program.
The church and the Jan 21 lunch place (name, address, Google Maps link) are set in **Admin → Settings → Places**; paste a Google Maps share link and the map pin is found automatically. Empty fields keep the defaults in `config.js`.
In **Admin → Guests**, the tabs at the top show each kind; a guest added or imported while a tab is open gets that kind. Change a guest's kind under **Edit**.

## How invitations work

1. In **Admin → Guests**, type guests into the top row of the table, or click **Import list** to upload an Excel (.xlsx) or CSV file.
   The import checks every row first (name, phone, language, duplicates) and shows any problems before anything is saved.
   **Download the Excel template** from the same dialog to get the right columns.
2. Click **Send** to open WhatsApp, Telegram or SMS with a ready-made message and the guest's personal link.
   Links are made from the guest's name, e.g. `/abebe-kebede` or `/dawit-tesfaye` (Amharic names are converted to Latin letters). You can change a link under **Edit**.
3. The link shows the guest's name on the invitation envelope, greets them by name, and lets them change their reply later.
4. Use **Remind** (or **Copy all reminders**) for guests who haven't replied.
5. The RSVP deadline, open/close switch, and whether people without a link may reply are in **Admin → Settings**.

Still to fill in: the Telegram bot token and chat id in `.env`.

## Guest photos (Telegram)

Guests can upload many photos at once in the **Share Your Photos** section, or send them straight to the bot.
The server delivers each photo to your Telegram chat as a file (full quality, in albums of up to 10) and **deletes it from the server as soon as Telegram confirms delivery**.
If Telegram is unreachable, photos wait on the server and are retried automatically. Failed uploads can be retried in **Admin → Photos**.
The server checks the first bytes of every file, so only real JPEG, PNG, WebP, HEIC and AVIF images are accepted. Limits: 30 photos per upload, 20 MB per photo, and 2 GB waiting in total.

Setup:
1. In Telegram, message **@BotFather** and send `/newbot`. Copy the token into `.env` as `TELEGRAM_BOT_TOKEN=`.
2. Restart (`npm run dev`), open your bot in Telegram and send `/chatid`. To deliver to a group, add the bot to the group and send `/chatid` there.
3. Put the number into `.env` as `TELEGRAM_CHAT_ID=` and restart. **Admin → Photos** should show "Connected", and **Send test message** checks delivery.

The bot uses long polling, so it needs no public URL. Only one copy of the server should run with the same token at a time.
Until both values are set, the upload box is hidden from guests. In development it shows with a note instead.

## Deploy

The site now has a server and a SQLite file, so it needs a host with **persistent disk**.
Vercel and Netlify serverless functions lose files between requests, so they won't work for the database.
Good options: a small VPS, Railway or Render (with a volume mounted at `data/`), or Fly.io.

```bash
npm install && npm run build
ADMIN_PASSWORD=... SESSION_SECRET=... PORT=8080 npm start   # serves the site and API together
```

Put it behind HTTPS (the voice recorder requires it). To move to Postgres later, only `server/db.js` and the SQL in `server/index.js` need to change.

## Docker

GitHub builds the image on every push to `main` and publishes it to GitHub Container Registry as **`ghcr.io/bushmusi/wedding-rsvp`** (tags `latest` and `sha-<commit>`). The image works on normal (amd64) and ARM (arm64, for example Oracle's free servers) machines. The workflow is in `.github/workflows/docker.yml` and needs no secrets.

After the first build, make sure the package is public: on GitHub open **your profile → Packages → wedding-rsvp → Package settings → Change visibility → Public**. Then servers can pull it without logging in.

**Building and pushing by hand** (when GitHub Actions isn't available). Log in once with a classic token that has `write:packages` (`docker login ghcr.io -u bushmusi`), then run:

```bash
TAG=sha-$(git rev-parse --short HEAD)
docker buildx build --platform linux/amd64 --load -t ghcr.io/bushmusi/wedding-rsvp:latest -t ghcr.io/bushmusi/wedding-rsvp:$TAG .
docker push ghcr.io/bushmusi/wedding-rsvp:$TAG && docker push ghcr.io/bushmusi/wedding-rsvp:latest
```

This builds for normal (amd64) servers only. An ARM server would also need an arm64 image.

**On the server** you need only `docker-compose.yml`, `Caddyfile`, `.env` and the `data/` folder:

```bash
docker compose pull && docker compose up -d                                   # http://SERVER:3001
docker compose --profile https pull && docker compose --profile https up -d   # public HTTPS
docker compose logs -f app                                                    # watch the logs
```

- `.env` holds the app settings (see `.env.example`), plus `DOMAIN=wedding.example.com` for HTTPS.
- **Updating:** push to GitHub, wait for the "Docker image" action to finish, then run the same pull + up commands on the server.
- **HTTPS:** point the domain's DNS (an A record) at the server and open ports 80 and 443. Caddy gets and renews the certificate automatically.
- The database, voice notes and photos waiting for Telegram are kept in `./data` on the server. **Back up that folder.**
- Run only **one** copy with the Telegram token at a time (for example, stop `npm run dev` locally). Two copies fight over the bot's messages.
- To build from source instead of pulling: `docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build`.
