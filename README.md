# Rodi Vision UI

Expo / React Native operator app for Rodi Motor Services (HackEPS 2026).

**Docs:** [arnaugarcia/rodi-vision-docs — UI](https://github.com/arnaugarcia/rodi-vision-docs/blob/main/ui/README.md) · [Cloud deploy](https://github.com/arnaugarcia/rodi-vision-docs/blob/main/deploy.md)  
**API:** [arnaugarcia/rodi-vision-api](https://github.com/arnaugarcia/rodi-vision-api)

## Cloud by default

The app targets the **live HTTPS API** (Cloudflare Tunnel → Clouding VPS):

`https://web-seminar-controller-polyester.trycloudflare.com`

Override with `EXPO_PUBLIC_API_URL` only for a local backend.

## Quick start

```bash
npm install
cp .env.example .env   # optional
npx expo start
```

Ray-Ban Meta / custom native modules need a development build (`npx expo run:ios` or EAS). See [AGENTS.md](AGENTS.md) for Expo conventions.
