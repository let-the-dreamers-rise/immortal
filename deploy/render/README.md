# Running the Immortal server on Render

A second home for the server, with MongoDB Atlas as its database. It uses no
Google Cloud service except Firebase Hosting, which keeps serving the web link.
Nothing here is live. Prices and limits were read on 24 December 2026.

## What it costs

| Part | Free | Paid step |
|---|---|---|
| Server ([Render](https://render.com/docs/free)) | $0. Sleeps after 15 idle minutes and takes about a minute to wake. 750 hours a month. Outgoing mail ports are blocked. Render says not to use it for production. | [$7 a month](https://render.com/pricing): always on, mail allowed |
| Database ([Atlas Free](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/)) | $0. 0.5 GB, 100 operations a second. Pauses after 30 days without a connection. | not needed for the first members |
| Web link ([Firebase Hosting](https://firebase.google.com/pricing)) | $0. 10 GB stored, 360 MB a day | not needed for the first members |

**The sleep matters.** The app gives up on a request after 20 seconds, so a
newcomer who wakes a sleeping server sees "Could not reach Immortal". Before
sharing the link on the free plan, set an uptime monitor to open `/api/health`
every 10 minutes: it keeps the server awake and reports outages. One service
awake all month uses 744 of the 750 hours, so keep no other free web service in
that Render workspace. The paid plan needs no such trick: change `plan` in
`render.yaml` to `0.5c-512mb`.

## Order of work

Do steps 1 and 2 before step 3. The server fills an empty database with its own
practices and lineages, and the copy refuses a database that already holds data.

### 1. Database

1. In Atlas, create a **Free** cluster on AWS, `us-east-1` (next to Render's
   Virginia region).
2. Create a database user, and copy the connection string.

### 2. Bring the members across

Skip this only if the old data is gone or has nobody in it. If the new server
opens with an empty database, everyone has to sign up again, and accounts made
since would have to be merged by hand if the old data came back.

The old server must be stopped, or the last few changes can be missed. Add your
own address to Atlas under Network Access. Then, with `gcloud` signed in:

```sh
gcloud firestore databases list --project PROJECT
gcloud firestore databases describe --project PROJECT --database=OLD_DB --format='yaml(locationId, uid)'

export SOURCE_URL="mongodb://access_token:$(gcloud auth print-access-token)@UID.LOCATION.firestore.goog:443/OLD_DB?loadBalanced=true&tls=true&authMechanism=PLAIN&authSource=\$external&retryWrites=false"
export SOURCE_DB=OLD_DB
export TARGET_URL='the Atlas connection string'
export TARGET_DB=immortal

pip install "pymongo>=4.9,<5" dnspython
python deploy/render/copy_database.py          # counts, writes nothing
python deploy/render/copy_database.py --write  # copies, then compares
```

The token lasts an hour. The script only reads from the old database. Passwords
and sessions come across, so members keep their accounts. This has been tested
between two MongoDB databases, not yet against Firestore.

### 3. Server

1. In Render: New > Blueprint, pick this repository and the branch to run.
2. Enter `MONGO_URL` (the Atlas string) and `ADMIN_EMAILS` when asked. Any other
   variable the old server had, from `backend/.env.example`, goes in the
   service's Environment page.
3. Copy the service's [outbound addresses](https://render.com/docs/outbound-ip-addresses)
   into Atlas under Network Access, then press Manual Deploy.
4. Check that `/api/health` answers `{"ok":true}` and `/api/practices` lists 28.
   Sign in once, and look in the logs: "No CF-Connecting-IP header" means the
   sign-in limit is being shared by all members and must be fixed first.

### 4. Point the apps at it

The server's address is built into each app, so both need a new build.

- **Web link** (same link as today): in `frontend/`,
  `EXPO_PUBLIC_BACKEND_URL=NEW_ADDRESS npx expo export -p web --clear --output-dir dist-web`,
  then `firebase deploy --only hosting`.
- **Android**: put NEW_ADDRESS in both places in `frontend/eas.json`, make a
  production build and upload it. Installed copies keep calling the old address
  until they update. A `run.app` address belongs to Google and can't be
  redirected.

A domain of our own for the server (such as `api.` on a domain we own) would
make the next move a DNS change with no new builds. Set it up before step 4.

## Why Render

- **Vercel**: wakes faster, but its free plan is for
  [non-commercial, personal use](https://vercel.com/legal/terms), and Immortal
  sells a membership. Pro is $20 a month.
- **Koyeb**: [asks for a card and defaults to a $29 plan](https://www.koyeb.com/docs/faqs/pricing).
- **Fly.io**: [no free plan for new accounts](https://render.com/articles/platforms-with-a-real-free-tier-for-developers-in-2026).

## Try it on your own machine

```sh
docker network create immortal
docker run -d --name mongo --network immortal mongo:8.0
docker build -t immortal-api backend
docker run --rm --network immortal -p 10000:10000 -e PORT=10000 \
  -e MONGO_URL=mongodb://mongo:27017 -e DB_NAME=immortal immortal-api python render_app.py
```
