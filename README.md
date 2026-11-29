# Rodi Vision UI

Expo / React Native operator app for Rodi Motor Services (HackEPS 2026).

**Docs:** [arnaugarcia/rodi-vision-docs — UI](https://github.com/arnaugarcia/rodi-vision-docs/blob/main/ui/README.md) · [Inspection flow](https://github.com/arnaugarcia/rodi-vision-docs/blob/main/flows/inspection.md) · [Cloud deploy](https://github.com/arnaugarcia/rodi-vision-docs/blob/main/deploy.md)  
**API:** [arnaugarcia/rodi-vision-api](https://github.com/arnaugarcia/rodi-vision-api)

## What it does

- **Guided inspection (4 steps):** matrícula → daños (360) → flancos → envío PDF/email  
- **Workshop reception:** edge-swipe menu → vehicles list (status, photos, swipe-to-delete) + operator profile  
- **Capture:** phone camera by default; optional **Ray-Ban Meta** (DAT) when connected  
- **Voice guide:** ElevenLabs Alma TTS (A2DP to glasses) with `expo-speech` fallback  

## Cloud by default

The app targets the **live HTTPS API** (Cloudflare Tunnel → Clouding VPS):

`https://web-seminar-controller-polyester.trycloudflare.com`

Override with `EXPO_PUBLIC_API_URL` only for a local backend.

## Quick start

```bash
npm install
cp .env.example .env          # or use gitignored .env.local for secrets
npx expo start
```

Ray-Ban Meta, stream recording, and `expo-audio` need a **development / Release device build** (not plain Expo Go):

```bash
npx expo run:ios --device
# or Release / USB install after prebuild
npx expo prebuild --platform ios
cd ios && pod install
# then xcodebuild / Xcode → device
```

See [AGENTS.md](AGENTS.md) for Expo conventions.

## Environment

| Variable | Default | Purpose |
|----------|---------|---------|
| `EXPO_PUBLIC_API_URL` | live Cloudflare tunnel URL | Inspection API base |
| `EXPO_PUBLIC_USE_RN_FETCH` | unset | Force RN fetch for FormData if needed |
| `EXPO_PUBLIC_META_APP_ID` | — | Meta Wearables (optional) |
| `EXPO_PUBLIC_META_CLIENT_TOKEN` | — | Meta DAT token (optional) |
| `EXPO_PUBLIC_ELEVENLABS_API_KEY` | — | Alma TTS for step voice guides |
| `EXPO_PUBLIC_ELEVENLABS_VOICE_ID` | `8gK5gnQBZnJWm1ta8R8X` (Alma) | Override voice |

Prefer secrets in **`.env.local`** (gitignored). `EXPO_PUBLIC_*` values are inlined into the JS bundle at build time.

```bash
EXPO_PUBLIC_API_URL=http://<lan-ip>:8000 npx expo start   # local API only
```

## Product routes

| Route | Screen |
|-------|--------|
| `/` | Home — start informe; **swipe from left edge** opens tallermenu |
| `/vehiculos` | Recepcionados — list / delete (`GET`/`DELETE /api/vehicles`) |
| `/vehiculos/[id]` | Vehicle detail |
| `/perfil` | Operator profile (demo data) |
| `/informe/matricula` → `danos` → `flancos` → `envio` | Inspection job |

### Inspection API (high level)

1. Matrícula — on-device OCR → `POST /api/vehicles`  
2. Daños — record 360 locally (no upload yet)  
3. Flancos — `POST …/tyres/analyze` per tyre until complete  
4. Envío — `POST …/reports/video` (analyze-only) → poll → `POST …/reports/{id}` (PDF + email) → poll `ready`  

Full sequence: [flows/inspection.md](https://github.com/arnaugarcia/rodi-vision-docs/blob/main/flows/inspection.md).

## OpenAPI sync

```bash
npm run openapi:sync
```

## Patches

`patch-package` runs on `postinstall`:

- `@chrisgocode/expo-meta-wearables-dat` — stream recording + audio sample-rate (Hz) fix  
- `expo-text-extractor` — RN compatibility  

Also `scripts/fix-react-codegen-sources.rb` (via config plugin) uniquifies RNScreens codegen sources for device link.
