# System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     Chrome Extension                             │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                        USER INTERACTIONS                         │
├─────────────────────────────────────────────────────────────────┤
│  1. Click Extension Icon                                         │
│  2. Right-Click → Context Menu                                   │
│  3. Keyboard Shortcut (Ctrl+Shift+F)                            │
│  4. Click Highlighted Text                                       │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│                      EXTENSION COMPONENTS                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────┐  ┌──────────────────┐  ┌───────────────┐│
│  │   Popup (App)    │  │   Background.ts   │  │  Content.ts   ││
│  │                  │  │                   │  │               ││
│  │ • Input field    │  │ • Context menu    │  │ • Scan page   ││
│  │ • Mode toggle    │  │ • Shortcuts       │  │ • Highlights  ││
│  │ • Quick check    │  │ • Message router  │  │ • Tooltips    ││
│  │ • History view   │  │ • Tab manager     │  │ • Click check ││
│  │                  │  │                   │  │               ││
│  └────────┬─────────┘  └────────┬──────────┘  └───────┬───────┘│
│           │                     │                      │        │
│           └─────────────────────┼──────────────────────┘        │
│                                 │                               │
└─────────────────────────────────┼───────────────────────────────┘
                                  ↓
                    ┌─────────────────────────┐
                    │  Perplexity Fact       │
                    │  Checker (utils)       │
                    │                         │
                    │  • API calls           │
                    │  • Response parsing    │
                    │  • Error handling      │
                    └───────────┬─────────────┘
                                ↓
                    ┌─────────────────────────┐
                    │  Perplexity Sonar API  │
                    │                         │
                    │  • sonar (quick)       │
                    │  • sonar-pro (deep)    │
                    └─────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      FULL-PAGE VIEW (fullpage.tsx)              │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │  Header: Claim Display + Mode Toggle + New Check          │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │  Main Result Display                                       │ │
│  │  • Credibility badge + confidence                          │ │
│  │  • Summary                                                 │ │
│  │  • Detailed reasoning                                      │ │
│  │  • Sources with links                                      │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │  Follow-Up Panel                                           │ │
│  │  ┌──────────────────────────────────────────────────────┐ │ │
│  │  │  [?] Why is this the verdict?                        │ │ │
│  │  │      → Detailed reasoning appears                    │ │ │
│  │  └──────────────────────────────────────────────────────┘ │ │
│  │  ┌──────────────────────────────────────────────────────┐ │ │
│  │  │  [↔] Show counter-evidence                           │ │ │
│  │  │      → Alternative perspectives appear               │ │ │
│  │  └──────────────────────────────────────────────────────┘ │ │
│  │  ┌──────────────────────────────────────────────────────┐ │ │
│  │  │  [💡] Simplify explanation                           │ │ │
│  │  │      → ELI5 version appears                          │ │ │
│  │  └──────────────────────────────────────────────────────┘ │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │  Export & Share Panel                                      │ │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐ │ │
│  │  │ Copy Card│ │Copy MD   │ │Download  │ │   Print      │ │ │
│  │  │          │ │          │ │ JSON     │ │              │ │ │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────────┘ │ │
│  │  ┌──────────────────────────────────────────────────────┐ │ │
│  │  │         Download Full Report (Markdown)              │ │ │
│  │  └──────────────────────────────────────────────────────┘ │ │
│  └───────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      DATA FLOW                                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  User Input → Component → Fact Checker → API → Response         │
│                                                        ↓          │
│  Display ← Result Processing ← JSON Parsing ← Response          │
│                                                                  │
│  For Follow-ups:                                                │
│  Button Click → New API Call → Append to Results                │
│                                                                  │
│  For Export:                                                    │
│  Button Click → Format Data → Clipboard/Download/Print          │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      PAGE SCANNER FLOW                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  1. User triggers "Scan page"                                   │
│  2. Content script traverses DOM                                │
│  3. Pattern matching on text nodes                              │
│  4. Wrap matches in <span> with highlight class                 │
│  5. Add event listeners (hover, click)                          │
│  6. Show tooltip on hover                                       │
│  7. Fact-check on click                                         │
│  8. Update highlight color based on result                      │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      COLOR CODING                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  🟢 Green (#d1fae5)    → Verified                               │
│  🔴 Red (#fee2e2)      → False/Fake                             │
│  🟠 Orange (#fed7aa)   → Misleading                             │
│  🟡 Yellow (#fef3c7)   → Partially True/False                   │
│  ⚪ Gray (#f3f4f6)     → Unverified                             │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      FILE STRUCTURE                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  src/                                                            │
│  ├── App.tsx                    [Popup UI]                      │
│  ├── fullpage.tsx               [Full-page view]                │
│  ├── background.ts              [Service worker]                │
│  ├── content.ts                 [Page scanner]                  │
│  ├── components/                                                │
│  │   ├── FollowUpPanel.tsx      [Follow-up questions]          │
│  │   ├── ExportSharePanel.tsx   [Export functionality]         │
│  │   ├── FactCheckResultDisplay.tsx [Result display]           │
│  │   └── [other components]                                    │
│  ├── types/                                                     │
│  │   ├── factCheck.ts           [Type definitions]             │
│  │   └── chrome.d.ts            [Chrome API types]             │
│  └── utils/                                                     │
│      └── factChecker.ts         [API integration]              │
│                                                                  │
│  public/                                                        │
│  └── manifest.json              [Extension config]             │
│                                                                  │
│  Root files:                                                    │
│  ├── index.html                 [Popup HTML]                   │
│  ├── fullpage.html              [Full-page HTML]               │
│  ├── vite.config.ts             [Build config]                 │
│  └── tsconfig.app.json          [TypeScript config]            │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      PERMISSIONS                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  • activeTab         → Access current tab                       │
│  • contextMenus      → Create right-click menu                  │
│  • scripting         → Inject content script                    │
│  • host_permissions  → Call Perplexity API                      │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```
