# Metamorphosis

**Try it live: https://metamorphosis-1c009.web.app** (Chrome on desktop. For on-device AI, turn on Gemini Nano as described in [Turn on Gemini Nano in Chrome](#3-turn-on-gemini-nano-in-chrome).)

**Turn heavy thoughts into butterflies.** Metamorphosis is a private CBT (cognitive behavioural therapy) companion for the web. You write a heavy thought, test it with a few questions, and rewrite it into a balanced one. Each thought you work through becomes a butterfly in your garden.

Your words are read by **Gemini Nano on your own device**, through the **Firebase AI Logic hybrid inference SDK**. When the device can't run a model, you choose whether a thought may go to Gemini in the cloud.

![The garden](docs/garden.png)

## What it does

A thought goes through three stages, the same steps as a CBT thought record:

1. **Caterpillar: notice.** Write the thought. As you type, Gemini Nano finds the thinking traps in it (mind reading, catastrophizing, should statements and seven more) and a small butterfly lands on the exact words that show them. You mark the feelings and rate how true the thought feels.
2. **Cocoon: test.** Answer three Socratic questions written for this specific thought. If you have met the same trap before, a butterfly from your past shows you the balanced thought you found then.
3. **Butterfly: rewrite.** Gemini suggests a balanced thought built from your own answers. You edit it until it sounds true, then re-rate the old thought. The thought's own letters open up, from heavy and cramped to light and wide, and the butterfly flies into your garden.

Every butterfly is unique to its thought: **colours** come from the feelings, the **wing pattern** from the thinking trap, and the **size** from how much your belief in the thought dropped.

| | |
|---|---|
| ![Noticing traps while typing](docs/caterpillar.png) | ![The hatch](docs/hatch.png) |
| ![Weekly migration](docs/migration.png) | ![One butterfly and the thought it came from](docs/butterfly.png) |

**Weekly migration.** Once a week your butterflies migrate: only anonymous counts (how many thoughts, which traps, average belief before and after) go to the cloud, and a short letter about your patterns comes back. The app shows the exact data before anything is sent.

**Safety.** If a thought mentions suicide or self-harm, no model is called. The app shows real support options instead and saves nothing.

## How it uses Firebase AI Logic hybrid inference

The app is built around a **privacy wall**: raw thoughts stay on the device unless the person says otherwise.

| Task | Inference mode | What can leave the device |
|---|---|---|
| Notice traps while typing | On device only (local rules if Gemini Nano is not ready) | Nothing |
| Notice traps, questions, balanced thought | `ONLY_ON_DEVICE` when Gemini Nano is ready. Without it: ask first, then `PREFER_ON_DEVICE` | The thought, only after the person says yes |
| Same tasks in **Hybrid** mode | `PREFER_ON_DEVICE` | The thought, when the device can't |
| Weekly migration letter | `PREFER_IN_CLOUD`, which falls back to Gemini Nano when offline | Anonymous counts only |

Key code:

- [`src/lib/ai/engine.ts`](src/lib/ai/engine.ts): every model call, the privacy wall, and the fallbacks. Models are created with `getGenerativeModel(ai, { mode, onDeviceParams, inCloudParams })`, and each result reads `response.inferenceSource` so the UI can show where it ran.
- [`src/lib/ai/prompts.ts`](src/lib/ai/prompts.ts): prompts and JSON schemas. The same schema is passed as `responseConstraint` to Gemini Nano and as `responseJsonSchema` to Gemini in the cloud, so both paths return the same structure.
- [`src/lib/ai/device.ts`](src/lib/ai/device.ts): Gemini Nano availability and the one-click download with `initializeDeviceModel()`.
- [`src/lib/ai/firebase.ts`](src/lib/ai/firebase.ts): Firebase app, App Check, AI Logic with the Gemini Developer API, and Remote Config.

Every AI result in the interface carries a badge: **on this device**, **in the cloud**, or **built-in rules, no AI**.

### Firebase products used

- **Firebase AI Logic**: hybrid inference with Gemini Nano in Chrome and Gemini in the cloud.
- **App Check** with reCAPTCHA Enterprise (or v3): protects the Gemini API.
- **Remote Config**: the cloud model name, the helpline link on the safety screen, and the pause before live noticing. Template in [`remoteconfig.template.json`](remoteconfig.template.json).
- **Firebase Hosting**: serves the installable PWA.

## Run it

You need Node.js 22 or newer, a Firebase project, and Chrome 139+ on a desktop computer for on-device inference.

### 1. Set up Firebase

1. In the [Firebase console](https://console.firebase.google.com/), create a project and add a **Web app**. Copy its config.
2. Go to **AI Services > AI Logic**, click **Get started**, and choose the **Gemini Developer API**. The guided setup turns on App Check enforcement for AI Logic.
3. Go to **Security > App Check > Apps**, register the web app with **reCAPTCHA Enterprise**, and copy the site key. Add your hosting domain to the reCAPTCHA key's allowed domains. Don't add `localhost`: use a debug token for local development instead. reCAPTCHA v3 also works: put its key in `VITE_RECAPTCHA_V3_SITE_KEY`.
4. Optional: in **Remote Config**, add the parameters from `remoteconfig.template.json`. The app has the same defaults built in.

### 2. Configure and start

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

On the first local run, the App Check debug provider prints a debug token in the browser console. Register it under **App Check > Apps > Manage debug tokens**. Never commit it.

Without a Firebase config, the app runs in **demo mode** with built-in rules only, so the interface can still be explored.

### 3. Turn on Gemini Nano in Chrome

1. Open `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, set it to **Enabled**, and restart Chrome.
2. Open the app and click **Begin** (or **Get the private model** in the top bar). The download needs a click and can take several minutes. The top bar shows **Private model ready** when it's done.

### 4. Deploy

```bash
npm run build
npx firebase-tools login
npx firebase-tools use --add          # pick your project (skip if .firebaserc already names it)
npx firebase-tools deploy --only hosting
```

## Project structure

```
src/
  App.tsx                 garden, top bar, panels
  components/
    Flow.tsx              caterpillar, cocoon and butterfly stages
    ThoughtEditor.tsx     live underlines and the landing guide butterfly
    Butterfly.tsx         cel-shaded wing renderer (colours, pattern, size)
    Garden.tsx            the painted garden and how your butterflies fly in it
    Hatch.tsx             the transformation moment
    Migration.tsx         weekly migration and letter
    ConsentDialog.tsx     asks before a thought goes to the cloud
    SafetyScreen.tsx      support options, no AI
  lib/
    ai/                   Firebase AI Logic, App Check, Remote Config, privacy wall
    heuristics.ts         instant local trap, feeling and crisis rules
    traps.ts, emotions.ts CBT content and wing mapping
    store.ts              local-only storage
    summary.ts            the anonymous weekly payload
    swarm.ts              the wild butterflies that fly around an empty garden
```

## Privacy

- Thoughts, answers and butterflies are stored only in your browser (`localStorage`). There is no account and no database.
- With Gemini Nano ready, thoughts are processed on the device.
- Without it, the default setting asks before each thought goes to the cloud. **Private only** never sends thoughts. **Hybrid** uses the cloud automatically when needed. Change this in **Privacy and settings**.
- The weekly migration sends counts only, and shows them first.

## Safety

Metamorphosis is a self-help tool based on CBT. It is not therapy and not a substitute for professional care. Crisis language is checked locally before any model runs, and again by the model. When it appears, the app shows support options and saves nothing.

## License

[Apache License 2.0](LICENSE)
