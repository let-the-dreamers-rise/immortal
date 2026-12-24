# Running Immortal on AWS

One CloudFront address serves both the web app (S3) and the API (Lambda), with
MongoDB Atlas Free as the database. It starts empty: no Google data is copied.

| Part | What it is | Free allowance |
|---|---|---|
| Server | Lambda, Python 3.12, behind a function URL | 1M requests and 400,000 GB-seconds a month |
| Web app and address | S3 and CloudFront | see [AWS Free Tier](https://aws.amazon.com/free/) |
| Database | Atlas Free (M0), AWS us-east-1 | 0.5 GB; pauses after 30 days without connections |

Amazon DocumentDB is not used: it bills by the hour even when idle.

## Steps

1. `aws login --profile NAME`
2. Atlas: create a **Free** cluster on AWS `us-east-1` and a database user. Under
   Network Access allow `0.0.0.0/0`: Lambda has no fixed address, so the
   database is protected by its password and TLS alone. Use a long generated one.
3. Save the connection string, typed at the hidden prompt so it never lands in
   chat, git or shell history: `powershell -File deploy/aws/set-database.ps1 -Profile NAME`
4. `sh deploy/aws/build.sh OUT` makes `OUT/server.zip` and `OUT/web`.
5. Zip the contents of `OUT/web` as `web.zip`, and put it, `server.zip` and
   `template.yaml` in one folder. Then `powershell -File deploy/aws/deploy.ps1 -Profile NAME -Release FOLDER`.
   It prints the live address. Run it again for each release.
6. A new AWS account's Free plan ends after 6 months or when its credits run out.
   AWS then suspends the account and erases it 90 days later unless it is upgraded.
7. Check `ADDRESS/api/health` and `ADDRESS/api/practices`.

Phone builds need `EXPO_PUBLIC_BACKEND_URL` and `EXPO_PUBLIC_APP_URL` set to
`Address` in `frontend/eas.json`.

## Good to know

- `aws_app.py` refuses calls that skip CloudFront.
- Lambda pauses between requests, so work started in the background at startup
  finishes during later requests. Run a few requests after the first deploy, then
  check that the unique indexes exist.
- Nothing calls `/api/internal/reminders/send` yet: email reminders need SMTP and a schedule.
