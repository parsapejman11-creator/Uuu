# UI 4 «مینیمال» — Versioning Guide

UI 4 uses a fixed 15-step progression:

1. **Alpha**: `Alpha 1` → `Alpha 2` → `Alpha 3` → `Alpha 4` → `Alpha 5`
2. **Beta**: `Beta 1` → `Beta 2` → `Beta 3` → `Beta 4` → `Beta 5`
3. **Final**: `نهایی 1` → `نهایی 2` → `نهایی 3` → `نهایی 4` → `نهایی 5`

## How to Bump Version

Edit **only** `src/ui-v4/version.ts`:

1. Update `UI_V4_VERSION` (e.g. `{ stage: 'alpha', number: 2 }`).
2. Add the new entry at the top of `UI_V4_CHANGELOG`.

Everything updates automatically from that single file:
- The UI switcher label (`مینیمال · Alpha 1`)
- The corner badges in UI 4 Main Menu and Settings
- The «درباره» / «تغییرات این نسخه» panel inside Settings
- The Workbox PWA `cacheId` in `vite.config.ts` (automatically refreshes the service worker cache on every bump)
