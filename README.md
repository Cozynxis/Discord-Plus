# Discord+

Discord+ adds customization and quality-of-life features to **Discord Web in Google Chrome**.

> Independent community-made Chrome extension. Not affiliated with Discord. It does not provide Discord Nitro features or bypass Discord restrictions.

## v0.1.0

- **Discord+ Settings** entry within the existing Discord User Settings navigation.
- A native-looking settings page with on/off toggles and automatic storage.
- Compact message spacing.
- Option to hide the composer gift button (where supported by Discord's current markup).
- Reduced animation option.
- Rounded menus and dialogs.
- Custom accent color for the Discord+ interface.

## Installation (development)

1. Download this repository as ZIP and unzip it, or clone it.
2. Open `chrome://extensions` in Google Chrome.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the folder containing `manifest.json`.
5. Open **https://discord.com/app** or **https://discord.com/channels/@me** and refresh.
6. Open Discord **User Settings** (gear icon). Click **Discord+ Settings** in the sidebar.

There is no build process, Node.js installation or external dependency.

## File layout

```text
Discord-/
├── manifest.json
├── src/
│   ├── content.js
│   └── styles.css
├── README.md
└── .gitignore
```

## Privacy and permissions

Only `storage` permission is requested to save preferences through `chrome.storage.sync`. The extension runs only on Discord Web paths and does not read tokens, send messages, communicate with third-party servers or collect analytics. Settings are synced using Chrome's storage mechanism when available.

## Important compatibility note

Discord is a dynamically rendered app and can change its settings markup at any time. The integration uses DOM observation and scoped CSS and may require selector updates after Discord releases. Features are best-effort, and the extension has **not** yet been manually verified against the current live Discord UI. If the Discord+ entry does not show, please file a GitHub issue with a screenshot and the browser console warning.

## Roadmap

- More settings categories and standalone modular feature files.
- Automatic light/dark theme improvements.
- Additional chat quality-of-life options.
- UI compatibility fixes as Discord evolves.

## Development

Edit the scripts, then visit `chrome://extensions`, click **Reload** and refresh your Discord tab. Do not copy Discord authentication tokens or use private Discord APIs.
