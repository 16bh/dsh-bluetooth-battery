# dsh-bluetooth-battery

[中文](README.md) · **English**

**Shows the battery level of connected Bluetooth devices in the DSH bottom bar on macOS.** A mouse, a keyboard, a headset and a remote each get an icon and a percentage; the number turns into a warning colour when the device runs low, and hovering shows the device name plus separate left/right earbud and charging-case levels. When macOS does not report a level, the plugin shows an em dash instead of guessing.

![Bluetooth battery levels in the DSH bottom bar](docs/battery-bar.png)

## What it does

A single row of device levels sits at the bottom right of the DSH window, next to the rest of the session status:

- **Refreshes every 30 seconds**, immediately when the window returns to the foreground, and pauses polling while the tab is hidden.
- **An icon per device type**: mouse, keyboard, headset and remote have their own line icons; anything unrecognised falls back to a generic Bluetooth icon.
- **Split battery levels**: earbuds and cases that report separately show left / right / case values.
- **Low-battery warning**: the percentage switches to the warning colour at 20% or below.
- **No network, no files**: the data comes from the local Bluetooth report and accessory power information; the plugin writes nothing and makes no external requests.

## Install

### From the plugin market

Once listed on dsh-market, install it from *Plugins → Marketplace* inside DSH.

### From the GitHub release

```sh
dsh plugin --profile desktop add https://github.com/16bh/dsh-bluetooth-battery/releases/latest/download/dsh-bluetooth-battery.tgz
```

### For local development

```sh
git clone https://github.com/16bh/dsh-bluetooth-battery.git
cd dsh-bluetooth-battery
dsh plugin --profile desktop add "link:$PWD"
```

Restart DeepSeek Harness afterwards. Changes to `client.js` apply on page reload; changes to `index.js` need a restart.

## Requirements

- macOS. On other platforms the bar renders nothing.
- DeepSeek Harness `0.2.2-rc.5` or newer.

## How it works

- The UI is registered on the `shell.bottom` slot and styles itself only with the host `--dsw-*` tokens, so it follows the light and dark themes.
- `index.js` registers `GET /dsh-bluetooth-battery/api/devices`, reachable only by the local session owner, and shares one device read across concurrent requests.
- The plugin uses battery levels from the Bluetooth report when available. For devices without a level, it reads accessory power information from `pmset -g accps -xml` and matches by device name, checking vendor and product IDs when available.

## License

MIT
