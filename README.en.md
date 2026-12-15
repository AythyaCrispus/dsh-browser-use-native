# DSH browser-use plugin

English | [简体中文](README.md)

[![npm version](https://img.shields.io/npm/v/dsh-browser-use-native.svg)](https://www.npmjs.com/package/dsh-browser-use-native)
[![license](https://img.shields.io/npm/l/dsh-browser-use-native.svg)](./LICENSE)

`dsh-browser-use-native` is a DSH Host bundle that exposes 17 browser tools to the model
(`browser_<name>`). It drives a real Chromium through Playwright inside the Host process:
snapshots come from the Chrome Accessibility Tree, each actionable node gets a `uid`, and every
action addresses an element by that `uid`.

## Compatibility update in 0.5.2

- Supports DSH 0.3.0-rc.2 (`engines.dsh: ^0.3.0-rc.2`).
- Fixed a first-call failure when a one-time startup notice is present (for example when another
  Agent already owns the profile and this call falls back to a temporary one): the whole tool result
  was coerced to a string and rejected by DSH's `output.schema` check. The notice is now prefixed
  to `text`, preserving a screenshot attachment.
- Fixed `data:` URL downloads with `;charset=...` parameters or a `;base64` flag.

## Highlights

- **17 tools**: navigate, prunable snapshots, click, fill, hover, drag, key presses, file upload,
  native downloads, script evaluation, multiple pages, console, network and dialogs.
- **One browser per live Agent**: started lazily on the first browser tool call; calls from the
  same Agent run serially; the browser closes when the Agent is released.
- **a11y snapshots**: per-frame accessibility trees, stable uids, `selector` / `uid` scoping,
  and character, line and depth caps. Truncation is reported explicitly.
- **Stable uids**: keyed by DOM backend node id and reused across snapshots. Page navigation
  clears them; iframe navigation clears only that frame. Stale uids produce a clear error.
- **Resilient actions**: click falls back to hit testing, a forced click, an associated label
  click and finally a scripted click, reporting which path was used.
- **Native downloads**: `download` uses the shared browser context (cookies included), or
  captures a Playwright download event triggered by a uid.
- **Persistent profile** (`userDataDir`, default `~/.dsh/browser-profile`): logins, cookies and
  extensions survive restarts, and the profile path can be edited from the Plugins page.
- **No hard-coded browser paths**: Chrome, Edge and Playwright's Chromium are discovered at
  runtime.

## Install

### From npm (recommended)

Open **Plugins → Add plugin** in DSH and enter:

```text
dsh-browser-use-native
```

Or use the CLI for a CLI-managed profile (`desktop` is owned by the desktop app, so use the
Plugins page there):

```powershell
dsh plugin --profile <profile> add dsh-browser-use-native
```

After an install or update, follow the `application` value returned by the plugin manager.
Restart DSH (or disable and re-enable the plugin) when the Host module has already been loaded.

### From a local checkout (development)

Install Node dependencies once:

```powershell
cd dsh-plugin
npm install --omit=dev
```

Then install the directory through the plugin manager in a DSH session:

```text
plugin_manager action=install_bundle target=<repository>/dsh-plugin
```

### Browser requirement

No manual browser install is normally needed:

- Chrome is used when installed.
- Windows' built-in Edge is the fallback when Chrome is missing.
- If neither exists, the plugin returns an actionable error. Set
  `autoDownloadBrowser: true` to let it download Playwright Chromium (~300 MB, one-time) instead.
  The download has a 90-second wait cap; if it is still running, the tool returns "retry shortly"
  and the download continues in the background.
- `executablePath` can always point at a specific Chromium build.

## Configuration

All values live under the bundle row in `cordis.patch.yml`. Invalid values fail the row with a
clear reason.

| Field | Default | Description |
| --- | --- | --- |
| `headless` | `true` | `false` shows the browser window |
| `channel` | `''` | Preferred Playwright channel (`chrome`, `msedge`, ...); empty means auto: Chrome → Edge → Playwright Chromium |
| `executablePath` | `''` | Optional explicit Chromium executable; empty means auto-discovery |
| `autoDownloadBrowser` | `false` | Download Playwright Chromium (~300 MB) when neither Chrome nor Edge exists |
| `userDataDir` | `~/.dsh/browser-profile` | Persistent profile directory; empty string uses a temporary profile |
| `slowMo` | `0` | Per-action delay in ms (debugging) |
| `viewportWidth` | `1280` | Viewport width |
| `viewportHeight` | `800` | Viewport height |
| `actionTimeoutMs` | `5000` | Per-action timeout (click, fill, hover, ...) |
| `navigationTimeoutMs` | `30000` | Navigation timeout |
| `dialogPolicy` | `manual` | `manual` / `auto-dismiss` / `auto-accept` |
| `dialogTimeoutMs` | `5000` | Fallback dialog handling time in `manual` mode |

`userDataDir` expands `~`, `%USERPROFILE%` (Windows) and `${HOME}`. Relative paths resolve against
the Host working directory.

## Browser discovery and profiles

Launch order: `executablePath` → `channel` → `chrome` → `msedge` → Playwright-managed Chromium.
When every candidate fails, the tool reports each attempt and how to fix it.

A profile belongs to one browser family:

- **New/empty profile**: the candidates above are tried in order. A Chrome-less Windows machine
  therefore falls back to Edge automatically. After a successful launch the family is recorded in
  `.dsh-browser.json` inside the profile directory.
- **Existing profile**: only the recorded family is used, so Chrome and Edge cannot migrate or
  corrupt the same directory. To switch browsers, point `userDataDir` at a new/empty directory.
- **Existing data without a marker** (for example a copied daily profile): only the configured
  `channel` / `executablePath` is tried. An Edge profile copy must set `channel: msedge`.
- **No usable browser**: a clear error is returned by default. Enable `autoDownloadBrowser` for the
  automatic Chromium download.
- If the configured channel differs from the saved family, the tool result explains that the
  profile's browser is being reused.

## Reusing a daily Chrome/Edge profile

The default `~/.dsh/browser-profile` is a separate, clean Chrome profile. To reuse your daily
logins, point `userDataDir` at a **copy** of the daily profile:

```yaml
- id: browser-use-native
  config:
    channel: chrome
    headless: false
    userDataDir: '~/.dsh/browser-profile-daily'
```

Notes:

- **Never point at the default profile of a running browser.** Chrome 136+ refuses remote
  debugging on its default User Data directory, and a running browser locks the cookie/LevelDB
  files.
- Close Chrome first and copy `%LOCALAPPDATA%\Google\Chrome\User Data` to the target directory.
  Chrome 127+ App-Bound Encryption may invalidate a few cookies; logging in once on the copy fixes
  them.
- Only one browser process may use a profile directory. A second Agent using the same directory
  falls back to a temporary profile and says so in the tool result. Give each Agent its own
  directory.
- Edge works the same way: set `channel: msedge` and point at a copy of Edge's User Data.
- Treat the directory as login credentials: do not commit it or share it with untrusted plugins.

## Runtime behavior

- **One browser per Agent**: lazy start, serialized tool calls, closed when the Agent is disposed;
  all browsers close when the plugin unloads.
- **Snapshots**: per-frame `Accessibility.getFullAXTree`, rendered as text with uids injected via
  CDP as `data-ba-uid` and registered in `window.__baUidLookup`. Same-process iframes share the
  page CDP session; OOPIFs get their own session.
- **Snapshot scoping**: `selector` is resolved through CDP DOM backend node ids; `uid` reuses the
  existing backend id. Defaults are 20000 characters / 1200 lines, with `maxDepth`, `maxChars`,
  `maxLines` and `includeFrames`.
- **Console / network**: collected from Playwright events; main-frame navigation archives the
  current buffers, and lists show only entries since the last navigation by default.
- **Dialogs**: a watchdog resolves dialogs after `dialogTimeoutMs` in `manual` mode so a serial
  client cannot deadlock; use `handle_dialog` to accept or dismiss them.

## Self-test

```powershell
node selftest.mjs
```

Starts a local HTTP server and a real headless browser, then exercises all 17 tools: navigation,
scoped snapshots, stable uids, selector/uid focus, fill (input/select/hidden checkbox), hover,
click fallbacks, `wait_for` (text/textGone/selector/predicate/iframe), native downloads,
`evaluate_script`, screenshots (page/element/file), console, network, multiple pages, dialogs,
file upload, drag, stale uids, `data:` URL downloads, browser/profile selection, and the startup-notice
output contract of a first call through a Host-shaped context (including the screenshot attachment).
63 checks in total. Artifacts are written to the repository's `artifacts/` directory.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `playwright-core is not installed` | In a local `link:` install, run `npm install --omit=dev` in `dsh-plugin/`; npm installs include dependencies |
| `Could not start a browser` | Install Chrome/Edge, set `channel`/`executablePath`, or enable `autoDownloadBrowser` |
| `The profile … is bound to channel …` | The `userDataDir` belongs to another browser family; install that browser or use a new/empty directory |
| `The profile … already contains browser data` | A copied profile has no marker; set the matching `channel` (for example `msedge`) or use a new directory |
| `Downloading Playwright Chromium took longer than 90s` | The download continues in the background; retry shortly, set `PLAYWRIGHT_DOWNLOAD_HOST` to a mirror, or install Chrome/Edge |
| `Could not open the browser profile at …` | Close the Chrome/Edge instance using that directory; do not point at its default User Data directory |
| No **Configure** in the Plugins page | The client half did not load; check `dsh.client` and the `./client` export, then restart DSH |
| Tool result starts with a profile-in-use notice | One directory supports one browser process; this call used a temporary profile. Give each Agent its own directory |
| No `browser_*` tools | Confirm the plugin is installed and enabled; disable/enable it or restart DSH after changing JS |
| No screenshot image | The model route may not accept images; pass `filePath` to write it to disk |

## Security

This plugin runs inside the Host process with Host privileges; the browser it launches is not
constrained by the workspace file sandbox. It executes page JavaScript given by the model
(`evaluate_script`), so only install trusted plugin code and only visit trusted sites.
