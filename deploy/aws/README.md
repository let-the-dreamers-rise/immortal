# Running Immortal on AWS

The web app is on Amplify Hosting and the API on Lambda, with MongoDB Atlas Free
as the database. It starts empty: no Google data is copied.

| Part | What it is | Free allowance |
|---|---|---|
| Server | Lambda, Python 3.12, behind a function URL | 1M requests and 400,000 GB-seconds a month |
| Web app | Amplify Hosting | see [AWS Free Tier](https://aws.amazon.com/free/) |
| Database | Atlas Free (M0), AWS us-east-1 | 0.5 GB; pauses after 30 days without connections |

Amazon DocumentDB is not used: it bills by the hour even when idle.

## Steps

1. `aws login --profile NAME`
2. `atlas auth login` ([Atlas CLI](https://www.mongodb.com/docs/atlas/cli/current/install-atlas-cli/))
3. `powershell -File deploy/aws/create-database.ps1 -Profile NAME` makes the free
   cluster and a random password that goes straight into Parameter Store. Running it
   again changes the password. The database accepts connections from any address,
   because Lambda has no fixed one: the password and TLS protect it.
4. `sh deploy/aws/build.sh OUT` makes `OUT/server.zip` and `OUT/web.zip`.
5. Put `web.zip`, `server.zip` and `template.yaml` in one folder. Then `powershell -File deploy/aws/deploy.ps1 -Profile NAME -Release FOLDER`.
   It prints both live addresses. Run it again for each release.
6. A new AWS account's Free plan ends after 6 months or when its credits run out.
   AWS then suspends the account and erases it 90 days later unless it is upgraded.
7. Check `SERVER/api/health` and `SERVER/api/practices`.

Phone builds need, in `frontend/eas.json`, `EXPO_PUBLIC_BACKEND_URL` set to the
server address and `EXPO_PUBLIC_APP_URL` set to the web address.

## Good to know

- A new AWS account can't create CloudFront distributions until AWS Support verifies
  it, and runs at most 10 server requests at the same moment. That is why the web
  app's files are not served by Lambda or our own CloudFront.
- Lambda pauses between requests, so work started in the background at startup
  finishes during later requests. Run a few requests after the first deploy, then
  check the indexes with `python deploy/aws/check_database.py NAME` (needs pymongo).
- Nothing calls `/api/internal/reminders/send` yet: email reminders need SMTP and a schedule.
