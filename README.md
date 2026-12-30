# APIWatch

APIWatch checks your APIs on a schedule and emails you when one fails. It also warns you when an API becomes unusually slow, which often happens before it fails.

**Live: https://apiwatch-wsu8.onrender.com** (choose "Try the demo", no account needed)

![The dashboard: the Payments API is slowing down, with a forecast of when it will pass its limit](apps/web/public/dashboard.png)

**Why I built it.** Most simple uptime checkers only ask "is it up?". A payment API that suddenly takes three times as long is already hurting customers, but it still counts as "up". I wanted a tool that learns the normal speed of each API and speaks up when that changes.

## What it does

- Checks each API every minute, or less often if you choose
- Detects when an API is down or slowing, and forecasts when it will pass your limit
- Records each incident with a chart and a timeline
- Emails you when an API goes down, slows down or recovers
- Suggests a likely cause with AI, shows the evidence behind it, and drafts an incident report
- Gives you a public status page for your customers
- Has a demo API that you can slow down, break and fix with a button

## Run it

You need Node 24 and Docker.

```
git clone https://github.com/SaketJ3003/apiwatch.git
cd apiwatch
npm install
cp .env.example .env
npm run dev
```

In a second terminal, create the demo account with 7 days of sample data:

```
npm run seed
```

| Open | What it is |
|---|---|
| http://localhost:5174 | The app. Choose "Try the demo" |
| http://localhost:8025 | Mailpit, which catches every email the app sends |

The AI part is optional. To turn it on, put a free key from [console.groq.com](https://console.groq.com) in `.env` as `GROQ_API_KEY`. Everything else works without it.

`npm run services:down` stops the database, Redis and Mailpit.

## How it is built

```mermaid
flowchart LR
  Browser["Web app<br/>React"] -->|every 10 s| API["API<br/>NestJS"]
  API --> DB[("PostgreSQL")]
  API -->|add or remove schedules| Redis[("Redis<br/>BullMQ")]
  Redis -->|due checks and emails| Worker["Worker<br/>NestJS"]
  Worker --> DB
  Worker -->|checks| Targets["Your APIs"]
  Worker -->|alerts| Mail["Mail server"]
```

The API and the worker share one codebase but run as separate processes. A slow check can't slow down the website.

**One check, step by step**

1. Redis holds one repeating job per monitor. The worker picks it up when it is due.
2. The worker looks up the address and refuses private ones, so nobody can use APIWatch to reach an internal network.
3. It sends the request and measures the time.
4. In one database transaction, it saves the result, runs the detection rules, and opens or closes incidents.
5. New alerts go into a separate email queue, which tries again if the mail server fails.

## How slowdown detection works

- **Normal** is the median response time of the past 7 days, without checks made during incidents.
- **Recent** is the median of the last 10 successful checks.
- A slowdown opens when recent is more than **2 times** normal and at least 100 ms higher.
- It closes when recent drops below **1.5 times** normal. The gap stops it from flickering on and off.
- It needs 100 successful checks before it starts to judge.

The forecast fits a straight line through the last 20 checks. It appears only when the line rises and fits well (R squared of at least 0.6).

The rules are plain functions without database access, in [`apps/api/src/detection`](apps/api/src/detection).

**Measured on my laptop with the demo API, checked every 5 seconds:** 16 seconds from "Break it" to the email, and 29 seconds from "Make it slow" to the warning.

## How the AI suggestion works

APIWatch sees an API only from outside. To look for a cause, you add your release times and paste error logs.

1. Passwords, keys, emails and IP addresses are removed before anything is saved or sent. This finds common formats, so it can miss an unusual one.
2. Ordinary code turns the facts into a short numbered list: when the trouble began, releases near that time, the most common error lines with their counts, and whether other monitors had trouble too.
3. The AI gets only that list. It answers in JSON with a cause, what to check first, and the numbers of the evidence it used. It may also say that there is not enough evidence.
4. The code refuses an answer that is not valid JSON, names evidence that doesn't exist, or contains a number that is not in the evidence.
5. You see it as a suggestion and mark it as right or wrong.

Logs are treated as untrusted text and are never part of the instructions. The incident report is filled in by code from saved facts, so the AI can't add events that didn't happen.

`npm run ai:samples` asks the real AI about [10 made-up incidents with known causes](apps/api/src/ai/samples/incidents.ts) and counts the right answers. Two of them have no real clue, so the right answer there is "not enough evidence". One log tries to give the AI orders.

**Measured on 30 December 2026 with `openai/gpt-oss-120b` on Groq: 10 of 10 right.** This is a small test. I wrote the samples myself, most have a clear clue in the logs, and an answer counts as right when it contains the expected key words. Real incidents are messier, so expect a lower score there.

## Main decisions

| Decision | Why | What it costs |
|---|---|---|
| Median instead of average | One very slow reply doesn't cause a false alarm | A real slowdown takes a few checks to show |
| Alert after 3 failures in a row | One lost request is not an outage | With checks every minute, you hear about it after about 2 to 3 minutes |
| The database prevents duplicates with unique rules | A job may run twice, but it can't create a second result, incident or alert | A few more indexes |
| Sessions in the database, not JWTs | Logging out really ends the session | One small query per request |
| The page asks every 10 seconds, no WebSockets | Checks run once a minute, so live updates would add little | Results can be up to 10 seconds old |
| My own SVG chart | Small, and shows exactly what I need | Fewer features than a chart library |

## Hosting

The live version runs on free plans: Render for the app and the queue, Supabase for PostgreSQL, and Brevo for email. A free Render account can keep only one service awake all month, so [`deploy/start.mjs`](deploy/start.mjs) runs the API, the worker and the demo API as separate processes in one container. [`render.yaml`](render.yaml) describes the setup.

I tested the container with the free plan's limits (512 MB of memory and 0.1 CPU). It used 177 MB after starting, and "Break it" led to an email in 17 seconds. When I wiped the queue, checks started again within 50 seconds.

## Known limits

- It can't predict sudden crashes. The forecast only sees a steady rise.
- The live version has no email domain of its own, so alerts may land in spam. The free email plan allows 300 emails a day. The demo's emails go to a test address.
- It doesn't check that people own the email address they sign up with.
- On free hosting, a shared CPU can make some response times look longer than they were.
- It checks from one place. A network problem near APIWatch can look like a problem with your API.
- If an API becomes slower for good, its incident stays open until you pause and resume the monitor.
- In a rare crash between sending an email and saving that it was sent, the email can arrive twice.
- It sees APIs only from outside. The AI can suggest a cause only from the releases and logs you add, and it can be wrong.

## Tests

```
npm test            # API, web and demo API tests. Docker must be running
npm run test:e2e    # one browser test. Run npm run seed first
npm run lint
```

There are 174 tests and one browser test. The API tests use a real PostgreSQL database and Redis. They cover every detection rule, blocked private addresses, duplicate jobs, a worker restart, the removal of secrets from logs, bad AI answers, and that users can't reach each other's data. They never call the real AI. The browser test breaks the demo API, waits for the incident, and fixes it again. GitHub Actions runs everything on each pull request.
