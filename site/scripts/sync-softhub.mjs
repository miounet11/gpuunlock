#!/usr/bin/env node
/**
 * Sync GPU/AI softhub rows into src/data/downloads.ts and public/data/downloads.json.
 *
 * The two files stay equal: the TS array literal (valid JSON, then `as const`)
 * is the same list as downloads.json `software`. Writes are temp-file then
 * rename, and a failed second rename restores the first file.
 *
 *   node scripts/sync-softhub.mjs --dry-run
 *   SOFTHUB_API_URL=https://softhub.example node scripts/sync-softhub.mjs
 *
 * Media src and mirror links are same-origin paths. Object-storage hosts are dropped.
 */
import { copyFileSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const tsPath = join(root, "src/data/downloads.ts")
const jsonPath = join(root, "public/data/downloads.json")
const SITE_KEY = "gpuunlock"
const CATEGORY = "ai-software-downloads"

function parseArgs(argv) {
  let dryRun = false
  let hub = process.env.SOFTHUB_API_URL || ""
  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === "--dry-run") dryRun = true
    else if (arg === "--hub-url") hub = argv[(i += 1)] || ""
    else if (arg.startsWith("--hub-url=")) hub = arg.slice("--hub-url=".length)
    else throw new Error(`unknown argument: ${arg}`)
  }
  return { dryRun, hub: String(hub).replace(/\/$/, "") }
}

function isStorage(value) {
  return /s3\.inping\.com|obs\.inping\.com/i.test(String(value || ""))
}

function sameOrigin(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !isStorage(value)
}

function mediaOf(item) {
  const slug = String(item.slug || item.id || "")
  const media = []
  const seen = new Set()
  for (const row of item.media || []) {
    if (!row) continue
    const slot = String(row.slot || "hero")
    if (seen.has(slot)) continue
    const proxy = row.proxy_path || row.proxyPath || ""
    const src = sameOrigin(proxy)
      ? proxy
      : /^[a-z0-9-]+$/.test(slot) && /^[a-z0-9-]+$/.test(slug)
        ? `/media/${slug}/${SITE_KEY}/${slot}.webp`
        : ""
    if (!src) continue
    seen.add(slot)
    media.push({
      slot,
      src,
      alt: String(row.alt_en || row.alt_zh || item.name || slug),
      width: Number(row.width) || 900,
      height: Number(row.height) || 600,
    })
    if (media.length >= 4) break
  }
  return media
}

function changelogOf(item) {
  const out = []
  for (const row of item.changelog || []) {
    if (!row || !row.version) continue
    out.push({
      version: String(row.version),
      publishedAt: String(row.published_at || row.publishedAt || "").slice(0, 10),
      notes: String(row.notes_en || row.notes_zh || ""),
    })
  }
  return out
}

function hubPath(item) {
  for (const asset of item.assets || []) {
    const path = asset.redirect_path || asset.redirectPath || ""
    if (sameOrigin(path)) return path
  }
  const slug = String(item.slug || "")
  if (!/^[a-z0-9-]+$/.test(slug)) return ""
  const rawOs = String((item.assets && item.assets[0] && item.assets[0].os) || "windows").toLowerCase()
  const os = { win: "windows", mac: "macos", osx: "macos" }[rawOs] || rawOs || "windows"
  return `/r/${SITE_KEY}/${slug}/${os}`
}

function isGpuAi(item) {
  const tags = Array.isArray(item.tags) ? item.tags.join(" ") : ""
  const blob = [item.category_sjqq, item.sub_category, item.category, tags, item.name, item.name_zh, item.summary_en, item.summary_zh]
    .filter(Boolean)
    .join(" ")
  return /gpu|cuda|显卡|人工智能|\bAI\b|\bLLM\b|ollama|diffusion|机器学习|machine learning/i.test(blob)
}

function platformsOf(item) {
  const map = { windows: "Windows", win: "Windows", macos: "macOS", mac: "macOS", osx: "macOS", linux: "Linux", web: "Web" }
  const found = []
  for (const asset of item.assets || []) {
    const label = map[String(asset.os || "").toLowerCase()]
    if (label && !found.includes(label)) found.push(label)
  }
  if (found.length) return found
  if (item.platform === "web") return ["Web"]
  return ["macOS", "Linux", "Windows"]
}

function readDownloads() {
  const src = readFileSync(tsPath, "utf8")
  const marker = "export const DOWNLOADS = "
  const start = src.indexOf(marker)
  const end = src.lastIndexOf("] as const")
  if (start < 0 || end < start) throw new Error("DOWNLOADS literal not found")
  const items = JSON.parse(src.slice(start + marker.length, end + 1))
  if (!Array.isArray(items)) throw new Error("DOWNLOADS is not an array")
  return { header: src.slice(0, start + marker.length), items }
}

function applyCatalog(items, catalog) {
  const byId = new Map(items.map((entry) => [entry.id, entry]))
  let merged = 0
  let added = 0
  const next = items.map((entry) => ({ ...entry }))
  const index = new Map(next.map((entry, i) => [entry.id, i]))
  let rank = next.reduce((max, entry) => Math.max(max, Number(entry.rank) || 0), 0)

  for (const item of catalog) {
    if (!item || !item.slug) continue
    const media = mediaOf(item)
    const changelog = changelogOf(item)
    const mirror = hubPath(item)
    if (index.has(item.slug)) {
      const entry = { ...next[index.get(item.slug)] }
      if (media.length) entry.media = media
      if (changelog.length) entry.changelog = changelog
      if (mirror && !(entry.links || []).some((link) => link.url === mirror)) {
        entry.links = [...(entry.links || []), { kind: "mirror", label: "High-speed mirror", url: mirror }]
      }
      next[index.get(item.slug)] = entry
      merged += 1
      continue
    }
    if (!isGpuAi(item)) continue
    const homepage = typeof item.homepage === "string" ? item.homepage : ""
    if (!homepage.startsWith("https://") || isStorage(homepage)) continue
    if (!/^[a-z0-9-]+$/.test(item.slug) || byId.has(item.slug)) continue
    rank += 1
    const links = [{ kind: "official", label: "Official site", url: homepage }]
    if (mirror) links.push({ kind: "mirror", label: "High-speed mirror", url: mirror })
    const entry = {
      id: item.slug,
      name: String(item.name || item.name_zh || item.slug),
      categoryId: CATEGORY,
      rank,
      recommended: false,
      description: String(item.summary_en || item.summary_zh || item.name || item.slug),
      version: String(item.version || "latest"),
      platforms: platformsOf(item),
      links,
    }
    if (media.length) entry.media = media
    if (changelog.length) entry.changelog = changelog
    next.push(entry)
    byId.set(entry.id, entry)
    index.set(entry.id, next.length - 1)
    added += 1
  }
  return { items: next, merged, added }
}

function renderTs(header, items) {
  return `${header}${JSON.stringify(items, null, 2)} as const;\n`
}

function renderJson(items) {
  return `${JSON.stringify({ categoryId: CATEGORY, software: items }, null, 2)}\n`
}

function commitBoth(tsText, jsonText) {
  const tsTmp = `${tsPath}.softhub-tmp`
  const jsonTmp = `${jsonPath}.softhub-tmp`
  const tsBak = `${tsPath}.softhub-bak`
  const jsonBak = `${jsonPath}.softhub-bak`
  writeFileSync(tsTmp, tsText)
  writeFileSync(jsonTmp, jsonText)
  copyFileSync(tsPath, tsBak)
  copyFileSync(jsonPath, jsonBak)
  try {
    renameSync(jsonTmp, jsonPath)
    renameSync(tsTmp, tsPath)
    rmSync(tsBak, { force: true })
    rmSync(jsonBak, { force: true })
  } catch (err) {
    try { renameSync(jsonBak, jsonPath) } catch { /* keep the original if the backup is already gone */ }
    try { renameSync(tsBak, tsPath) } catch { /* same */ }
    rmSync(tsTmp, { force: true })
    rmSync(jsonTmp, { force: true })
    throw err
  }
}

async function loadCatalog(hub) {
  const url = `${hub}/api/v1/public/sites/${SITE_KEY}/catalog.json`
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  const body = await res.json()
  const items = Array.isArray(body) ? body : body.items
  if (!Array.isArray(items)) throw new Error("catalog.items missing")
  return items
}

const { dryRun, hub } = parseArgs(process.argv)
if (!hub) {
  console.log("[softhub] no SOFTHUB_API_URL or --hub-url; downloads unchanged")
  process.exit(0)
}

const current = readDownloads()
const catalog = await loadCatalog(hub)
const { items, merged, added } = applyCatalog(current.items, catalog)
console.log(`[softhub] gpuunlock merged ${merged}, added ${added}, total ${items.length}`)
if (dryRun) {
  console.log(JSON.stringify({ merged, added, ids: items.map((entry) => entry.id) }, null, 2))
  process.exit(0)
}
commitBoth(renderTs(current.header, items), renderJson(items))
console.log("[softhub] wrote downloads.ts and downloads.json")
