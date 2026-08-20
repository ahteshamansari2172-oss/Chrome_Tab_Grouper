# 🧩 TabGrouper — Auto Group Tabs

**Version:** 1.0.0  
**Cost:** ₹0 | **APIs:** Chrome Extension APIs only  
**License:** Free forever, no signup, no cloud, 100% local

---

## What It Does

- **Group by Domain** — One-click auto-group all open tabs by their website domain
- **Group by Keyword** — Enter any keyword (e.g. "github", "docs") and group matching tabs
- **Save Snapshots** — Save your current tab group layout locally and restore it anytime
- **Ungroup All** — Remove all groups instantly, tabs stay open
- **Live Badge** — See your total tab count on the extension icon
- **Keyboard Shortcut** — Press `Alt + G` to open the popup instantly

---

## Folder Structure


---

## Setup Instructions

### Step 1: Get Icons
You need 3 PNG icon files. Quick options:
- **Option A:** Go to [favicon.io/emoji-favicons/puzzle-piece](https://favicon.io/emoji-favicons/puzzle-piece/), download the zip, rename files to `icon16.png`, `icon48.png`, `icon128.png`
- **Option B:** Use any free icon generator and export at 16×16, 48×48, and 128×128

Place all three in the `icons/` folder.

### Step 2: Load in Chrome
1. Open Chrome and go to `chrome://extensions/`
2. Toggle **Developer mode** ON (top-right corner)
3. Click **Load unpacked**
4. Select the `chrome-tab-grouper` folder
5. The extension will appear in your toolbar — click the 🧩 pin to keep it visible

### Step 3: Use It
- Click the extension icon → popup opens
- Click **"Group by Domain"** to auto-organize
- Type a keyword and click **"Group"** for custom grouping
- Click **"Save"** to snapshot your layout
- Click **Restore** on any saved snapshot to recreate it in a new window

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Manifest | Chrome Extension Manifest V3 |
| UI | Vanilla HTML + CSS (dark mode) |
| Logic | Vanilla JavaScript (no frameworks) |
| Storage | `chrome.storage.local` |
| APIs | `tabs`, `tabGroups`, `storage`, `windows` |

---

## Error Handling

- **No tabs?** → Shows "No tabs found"
- **Single-tab domains?** → Skipped automatically
- **Chrome internal pages?** → Grouped under "Browser"
- **Bad URLs?** → Falls back to "Other"
- **API fails?** → Retries 3× with backoff
- **Storage full?** → Prompts to delete old snapshots
- **Restore fails on one tab?** → Skips it, continues rest

---

## LinkedIn Caption (Copy-Paste)

Built a Chrome Tab Grouper using only the Chrome Extension API.

No $3 Tab Group Vault. No $6/mo Workona. No paid subscriptions.

What it does:
→ Auto-groups 20+ tabs by domain in 1 click
→ Groups tabs by keyword (e.g. "github", "docs")
→ Saves & restores native tab group snapshots
→ Ungroup all with one click
→ Zero signup, zero cloud, 100% local

The gap: Every free tab manager destroys Chrome's native groups on restore. Every group-preserver charges money. This fixes both — free forever.

Code is ~400 lines of vanilla JS. One extension. Load and run.

Drop a 🧩 if you want the setup walkthrough.

#ChromeExtension #Productivity #TabManagement #JavaScript #FreeTools #OpenSource

