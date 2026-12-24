/**
 * Head-AI-software download catalogue, shared by every site in the fleet.
 *
 * The array literal below is deliberately valid JSON (double-quoted keys, no
 * trailing commas, no `as const` inside the brackets). tests/downloads.test.mjs
 * extracts that literal and compares it with public/data/downloads.json, so the
 * static mirror cannot drift from the component data.
 *
 * Every URL here was checked with a HEAD request when the catalogue was built.
 * Links are distribution entry points, not claims that an artifact is reachable
 * from every network; the site never probes them at runtime.
 */
export type DownloadLinkKind = "official" | "mirror" | "github" | "alternative";

export type DownloadLink = {
  kind: DownloadLinkKind;
  label: string;
  url: string;
  platform?: string;
};

/** Same-origin preview. `src` is a site path, never an object-storage URL. */
export type DownloadMedia = {
  slot: string;
  src: string;
  alt: string;
  width?: number;
  height?: number;
};

export type DownloadChangelog = {
  version: string;
  publishedAt: string;
  notes: string;
};

export type Software = {
  id: string;
  name: string;
  categoryId: string;
  rank: number;
  recommended: boolean;
  description: string;
  version: string;
  platforms: string[];
  links: DownloadLink[];
  /** Optional 3–4 image strip. Older rows omit it. */
  media?: DownloadMedia[];
  /** Optional version badges. Older rows omit it. */
  changelog?: DownloadChangelog[];
};

export const DOWNLOADS = [
  {
    "id": "imux",
    "name": "imux",
    "categoryId": "ai-software-downloads",
    "rank": 1,
    "recommended": true,
    "description": "Native macOS AI command center: terminal, splits, remote workspaces and automation in one app.",
    "version": "5.5.1",
    "platforms": ["macOS 14+"],
    "links": [
      { "kind": "official", "label": "Official site", "url": "https://www.iccjk.com" },
      { "kind": "mirror", "label": "macOS DMG", "url": "https://www.clavue.com/downloads/imux-v5.5.1-macos.dmg", "platform": "macOS" },
      { "kind": "mirror", "label": "Appcast / auto-update feed", "url": "https://www.iccjk.com/downloads/appcast.xml" },
      { "kind": "github", "label": "Homebrew tap", "url": "https://github.com/mycode699/homebrew-imux", "platform": "macOS" }
    ]
  },
  {
    "id": "clavue",
    "name": "clavue",
    "categoryId": "ai-software-downloads",
    "rank": 2,
    "recommended": true,
    "description": "Terminal AI coding agent (v1 line), distributed as an installer script and an npm package.",
    "version": "1.63.0",
    "platforms": ["macOS", "Linux", "npm"],
    "links": [
      { "kind": "official", "label": "Official site", "url": "https://www.clavue.com" },
      { "kind": "mirror", "label": "Pinned installer (v1.63.0)", "url": "https://github.com/mycode699/clavue-public/releases/download/v1.63.0/install.sh" },
      { "kind": "mirror", "label": "Installer (main branch)", "url": "https://raw.githubusercontent.com/mycode699/clavue-public/main/install.sh" },
      { "kind": "github", "label": "Distribution repo", "url": "https://github.com/mycode699/clavue-public" },
      { "kind": "alternative", "label": "npm registry (clavue-v1)", "url": "https://registry.npmjs.org/clavue-v1" }
    ]
  },
  {
    "id": "clavuebot",
    "name": "clavuebot",
    "categoryId": "ai-software-downloads",
    "rank": 3,
    "recommended": true,
    "description": "Clavue Bot: the chat-facing agent surface, with CLI/TUI and GUI companions.",
    "version": "current",
    "platforms": ["Web", "macOS", "Linux"],
    "links": [
      { "kind": "official", "label": "Clavue Bot", "url": "https://www.clavue.com/bot/" },
      { "kind": "alternative", "label": "Chat entry point", "url": "https://chat.clavue.com/" },
      { "kind": "alternative", "label": "CLI / TUI", "url": "https://www.clavue.com/tui" },
      { "kind": "alternative", "label": "GUI workbench", "url": "https://www.clavue.com/gui" }
    ]
  },
  {
    "id": "ollama",
    "name": "Ollama",
    "categoryId": "ai-software-downloads",
    "rank": 4,
    "recommended": false,
    "description": "Run open models locally from the command line.",
    "version": "latest",
    "platforms": ["macOS", "Linux", "Windows"],
    "links": [
      { "kind": "official", "label": "Download", "url": "https://ollama.com/download" },
      { "kind": "github", "label": "Source", "url": "https://github.com/ollama/ollama" }
    ]
  },
  {
    "id": "lm-studio",
    "name": "LM Studio",
    "categoryId": "ai-software-downloads",
    "rank": 5,
    "recommended": false,
    "description": "Desktop app for discovering and running local models with a GUI.",
    "version": "latest",
    "platforms": ["macOS", "Linux", "Windows"],
    "links": [
      { "kind": "official", "label": "Download", "url": "https://lmstudio.ai/download" },
      { "kind": "github", "label": "Organization", "url": "https://github.com/lmstudio-ai" }
    ]
  },
  {
    "id": "cursor",
    "name": "Cursor",
    "categoryId": "ai-software-downloads",
    "rank": 6,
    "recommended": false,
    "description": "AI-native code editor with inline editing and agent workflows.",
    "version": "latest",
    "platforms": ["macOS", "Linux", "Windows"],
    "links": [
      { "kind": "official", "label": "Download", "url": "https://cursor.com/download" },
      { "kind": "alternative", "label": "Product site", "url": "https://cursor.com/" }
    ]
  },
  {
    "id": "continue",
    "name": "Continue",
    "categoryId": "ai-software-downloads",
    "rank": 7,
    "recommended": false,
    "description": "Open-source AI code assistant for VS Code and JetBrains.",
    "version": "latest",
    "platforms": ["VS Code", "JetBrains"],
    "links": [
      { "kind": "official", "label": "Product site", "url": "https://continue.dev/" },
      { "kind": "github", "label": "Source", "url": "https://github.com/continuedev/continue" }
    ]
  },
  {
    "id": "open-webui",
    "name": "Open WebUI",
    "categoryId": "ai-software-downloads",
    "rank": 8,
    "recommended": false,
    "description": "Self-hosted web interface for local and remote model backends.",
    "version": "latest",
    "platforms": ["Docker", "Python", "Kubernetes"],
    "links": [
      { "kind": "github", "label": "Source / install", "url": "https://github.com/open-webui/open-webui" },
      { "kind": "alternative", "label": "Documentation", "url": "https://docs.openwebui.com/" }
    ]
  },
  {
    "id": "aider",
    "name": "Aider",
    "categoryId": "ai-software-downloads",
    "rank": 9,
    "recommended": false,
    "description": "Terminal pair-programming agent that edits files in your git repo.",
    "version": "latest",
    "platforms": ["macOS", "Linux", "Windows"],
    "links": [
      { "kind": "official", "label": "Install", "url": "https://aider.chat/" },
      { "kind": "github", "label": "Source", "url": "https://github.com/Aider-AI/aider" }
    ]
  },
  {
    "id": "zed",
    "name": "Zed",
    "categoryId": "ai-software-downloads",
    "rank": 10,
    "recommended": false,
    "description": "Collaborative code editor with built-in AI assistance.",
    "version": "latest",
    "platforms": ["macOS", "Linux"],
    "links": [
      { "kind": "official", "label": "Download", "url": "https://zed.dev/download" },
      { "kind": "github", "label": "Source", "url": "https://github.com/zed-industries/zed" }
    ]
  },
  {
    "id": "vscode",
    "name": "Visual Studio Code",
    "categoryId": "ai-software-downloads",
    "rank": 11,
    "recommended": false,
    "description": "Editor with the Copilot and Continue AI extension ecosystems.",
    "version": "latest",
    "platforms": ["macOS", "Linux", "Windows"],
    "links": [
      { "kind": "official", "label": "Download", "url": "https://code.visualstudio.com/download" },
      { "kind": "github", "label": "Source", "url": "https://github.com/microsoft/vscode" },
      { "kind": "alternative", "label": "Copilot", "url": "https://github.com/features/copilot" }
    ]
  }
] as const;
