# Bolo
# Bol Slip

**Speak, and your bank withdrawal slip fills itself.**
A voice-first prototype for people who cannot type well or read English: Telugu, Hindi and English (including mixed Hinglish).
Built for the *India Runs on Voice* hackathon (Scaler x Wispr Flow), Round 2.

## Run it (one command)

```bash
docker compose up --build
```

Open **http://localhost:3000**. That is all: no API keys, no `.env` file, no database.

No Docker? `node server.js` also works (Node 18+, zero npm packages).

## What to try

1. Press **Watch the demo (no mic needed)**: a scripted conversation fills a slip, catches a misheard amount (Rs 50,000 vs Rs 5,000), and fixes a field on request.
2. Or use your own voice: choose a language, press the mic, answer one question at a time. Use **Chrome** (desktop or Android) for speech.
3. Mic blocked or unsupported? Open "No mic? Type your answers instead" and type what you would say.

## How it works

One question at a time: name, branch, account number, amount, mobile. After every answer the app **reads it back** and writes it on the slip only after the person says yes.

| Situation | What the app does |
|---|---|
| Amount heard | Shows figures and words ("Rupees Five Thousand Only"), reads both back |
| Amount above Rs 10,000 | Asks for a second "yes" |
| Account / mobile number | Reads digits back in small groups; rejects wrong length (11-16 and 10 digits) |
| "No, five thousand" | Takes the correction in the same breath, re-confirms |
| "Change the amount", "go back", "start again" | Jumps to that field; works in English, Hindi, Telugu words |
| Silence or noise | Asks again; after two misses shows a bigger mic; after three waits for a tap |
| Low recognition confidence | Says it may have misheard before reading back |
| Mic blocked / no speech support | Shows how to allow the mic; typed input still works |
| No voice for the language on the phone | Replies show as text |
| User presses the mic while the app talks | App stops talking and listens |

The signature cannot be done by voice, so the finished slip is printed (or saved as PDF) and signed at the bank.

## Keys and cost

- Speech in and out use the **browser's built-in** speech recognition and synthesis: free, no key.
- Reading numbers and names uses our own rules (`public/parser.js`): free, offline.
- **Optional** AI helper: set `ANTHROPIC_API_KEY` (see `.env.example`). It is only a fallback when the rules cannot read a name, branch or amount. Account and mobile numbers are never sent to it. Without a key the screen says "AI key not set" and everything still works.

## Project layout

```
server.js          Node server (no dependencies): static files, /healthz, optional AI fallback
public/index.html  Screen
public/style.css   Look, large touch targets, print layout for the slip
public/app.js      Conversation engine: confirm, correct, errors, demo
public/parser.js   Spoken numbers, digits, yes/no, commands (English/Hindi/Telugu)
tests/             55 parser checks: node tests/parser.test.js
docker-compose.yml Port 3000
```

## Tests

```bash
node tests/parser.test.js
```

## Honest limits (prototype)

- **The slip is a generic layout, not any bank's official form.** Banks print their own slips, but the questions are the same on all of them. Next step: per-bank templates (place the confirmed answers on one bank's official slip) and a pilot with one branch. We do not claim any branch accepts the printout today.
- **Printing:** the person prints or saves the slip and signs it at the bank, where signature and ID are checked. Many people have no printer, so printing happens at a xerox or CSC shop, or an operator copies the answers onto the bank's slip.
- Speech quality depends on the browser and phone. Chrome on Android is the target; Telugu voice replies need a Telugu voice installed on the phone.
- Spoken-number words are covered for common amounts (units, tens, hundred, thousand, lakh, crore, "dedh", "double five"). Unusual Hindi numbers like "pachees" rely on the browser returning digits, which Chrome usually does. The read-back step is the safety net.
- Not connected to any bank.
- Hindi and Telugu prompts should be reviewed by a native speaker before real users.

## Security and privacy

- **Nothing is stored.** No database, no login. Answers live only in the browser tab and disappear when it closes. Nothing in the app can move money or reach a bank account.
- Traffic is encrypted when hosted over HTTPS.
- The optional AI helper only ever receives name, branch and amount text, never account or mobile numbers. It is off unless `ANTHROPIC_API_KEY` is set. Leave it blank on a public deployment unless you accept the cost: the endpoint has no rate limit.
- Browser speech recognition may send audio to the browser vendor's speech service. A production version would use a contracted or on-device service with user consent.
- No independent security review has been done.
