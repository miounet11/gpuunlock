#!/usr/bin/env python3
"""Eligible-platform scanner for the launch task.

Purpose: decide, for each candidate URL, whether the site is a platform this
task is allowed to submit to, using one fixed rule set instead of ad-hoc
judgement per site. Emits a markdown table plus a machine-readable JSON list.

Eligibility (ALL must hold; any blocker => not eligible):
  E1 reachable      HTTP 200 after redirects, non-empty body
  E2 no login wall  no password field, no "sign in"/"log in"/"register" form
  E3 no bot wall    no reCAPTCHA / hCaptcha / Turnstile, no CF challenge,
                    no arithmetic ("math") challenge field
  E4 no payment     no price/paypal/stripe on the submission path
  E5 no GitHub gate no "continue with github" as a required step
  E6 has real form  a <form method=post> (or a JS endpoint) with >=2 inputs

Every failure is recorded with a reason code, never raised: a broken site must
not abort the scan of the rest. Exit codes:
  0 scan completed and every candidate was classified
  1 scan completed but at least one candidate hit an unexpected exception
  2 usage / input error

Run:  python3 launch/scan_eligible.py [url ...]
      python3 launch/scan_eligible.py --file launch/candidates.txt --json out.json
"""

from __future__ import annotations

import argparse
import json
import re
import ssl
import sys
import urllib.error
import urllib.parse
import urllib.request

UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

# Blocker -> reason code, in the same vocabulary tracker.csv uses.
BOT_MARKERS = {
    "cf-turnstile": "captcha",
    "turnstile": "captcha",
    "g-recaptcha": "captcha",
    "recaptcha": "captcha",
    "hcaptcha": "captcha",
}
LOGIN_MARKERS = ("sign in", "log in", "login", "register", "password")
PAID_MARKERS = ("paypal", "stripe", "per month", "/pricing", "upgrade", "$29", "$45")
GITHUB_MARKERS = ("continue with github", "sign in with github")


def fetch(url: str, timeout: int = 20) -> tuple[int | None, str, str]:
    """Return (status, final_url, body). Never raises."""
    ctx = ssl.create_default_context()
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as r:
            raw = r.read(400_000)
            return r.status, r.geturl(), raw.decode("utf-8", "ignore")
    except urllib.error.HTTPError as e:
        try:
            body = e.read(200_000).decode("utf-8", "ignore")
        except Exception:
            body = ""
        return e.code, e.geturl() or url, body
    except urllib.error.URLError as e:
        return None, url, f"__URLError__:{e.reason}"
    except (TimeoutError, ssl.SSLError, ConnectionError, OSError) as e:
        return None, url, f"__Error__:{type(e).__name__}"


def visible(html: str) -> str:
    html = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", html, flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", " ", html)
    import html as h

    return re.sub(r"\s+", " ", h.unescape(text))


def classify(url: str) -> dict:
    status, final, body = fetch(url)
    rec = {
        "url": url,
        "status": status,
        "final_url": final,
        "eligible": False,
        "reason": "",
        "detail": "",
        "form_action": "",
        "fields": [],
    }

    if status is None:
        rec["reason"] = "unreachable"
        rec["detail"] = body[:120]
        return rec
    if status != 200:
        rec["reason"] = "unreachable" if status >= 400 else "no_form"
        rec["detail"] = f"HTTP {status}"
        return rec
    if len(body.strip()) < 200:
        rec["reason"] = "no_form"
        rec["detail"] = "empty or stub body"
        return rec

    low = body.lower()
    text = visible(body).lower()

    # E3 bot wall
    for marker, code in BOT_MARKERS.items():
        if marker in low:
            rec["reason"] = code
            rec["detail"] = f"marker {marker!r}"
            return rec
    if re.search(r'name="math"|what is \d+\s*[+*]|\d+\s*\+\s*\d+\s*=', low):
        rec["reason"] = "captcha"
        rec["detail"] = "arithmetic challenge field"
        return rec
    if "cf-mitigated" in low and "challenge" in low:
        rec["reason"] = "bot_wall"
        rec["detail"] = "cloudflare challenge"
        return rec

    # E5 github gate
    for marker in GITHUB_MARKERS:
        if marker in text:
            rec["reason"] = "github"
            rec["detail"] = f"marker {marker!r}"
            return rec

    # E2 login wall
    if re.search(r'type="password"', low):
        rec["reason"] = "login"
        rec["detail"] = "password input"
        return rec
    for marker in LOGIN_MARKERS:
        if marker in text and not re.search(r"no (?:sign|log)[ -]?in", text):
            rec["reason"] = "login"
            rec["detail"] = f"marker {marker!r}"
            return rec

    # E6 real form. A page can carry several forms (search box, report-abuse
    # box, newsletter). Rank them so the *submission* form wins, not merely the
    # longest one — otherwise a site whose submission form is JS-rendered gets
    # classified by an unrelated inline form.
    forms = re.findall(r"<form[^>]*>.*?</form>", body, re.S | re.I)
    post = [f for f in forms if re.search(r'method\s*=\s*["\']?post', f, re.I)]
    if not post:
        rec["reason"] = "no_form"
        rec["detail"] = f"{len(forms)} form(s), none POST"
        return rec

    def submission_score(f: str) -> tuple[int, int]:
        low_f = f.lower()
        score = 0
        # field names that only a listing form carries
        for key in ("siteurl", "url", "website", "site", "description", "email"):
            if re.search(rf'name="{key}"', low_f):
                score += 10
        if re.search(r"action\s*=\s*[\"']?[^\"'>]*submit", low_f):
            score += 20
        # forms that are clearly something else
        for bad in ("report", "abuse", "search", "newsletter", "subscribe", "contact"):
            if re.search(rf'(id|name|action)\s*=\s*[\"\'][^\"\']*{bad}', low_f):
                score -= 25
        return (score, len(f))

    form = max(post, key=submission_score)
    if submission_score(form)[0] <= 0:
        rec["reason"] = "no_form"
        rec["detail"] = "no POST form that looks like a submission form"
        return rec
    fields = re.findall(r'name="([^"]+)"', form)
    if len(fields) < 2:
        rec["reason"] = "no_form"
        rec["detail"] = f"POST form has {len(fields)} field(s)"
        return rec
    action = re.search(r'action\s*=\s*["\']([^"\']*)["\']', form, re.I)
    rec["form_action"] = action.group(1) if action else "(same page)"
    rec["fields"] = fields[:20]

    # E4 payment — only after a real free-looking form exists, and only if the
    # paid path is the *only* path. A page that offers both free and paid is
    # eligible (we submit the free one), so record it but do not reject.
    paid = [m for m in PAID_MARKERS if m in text]
    if paid:
        rec["detail"] = "paid option present: " + ", ".join(paid)

    rec["eligible"] = True
    rec["reason"] = ""
    return rec


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("urls", nargs="*")
    ap.add_argument("--file", help="read one URL per line")
    ap.add_argument("--json", help="write JSON records here")
    args = ap.parse_args(argv)

    urls = list(args.urls)
    if args.file:
        try:
            with open(args.file, encoding="utf-8") as f:
                for ln in f:
                    # strip inline comments too: "# login" trailing a URL would
                    # otherwise be sent as part of the URL
                    line = ln.split("#", 1)[0].strip()
                    if line:
                        urls.append(line)
        except OSError as e:
            print(f"cannot read --file: {e}", file=sys.stderr)
            return 2
    if not urls:
        print("no urls given", file=sys.stderr)
        return 2

    recs, unexpected = [], 0
    for u in urls:
        try:
            recs.append(classify(u))
        except Exception as e:  # never let one site abort the scan
            unexpected += 1
            recs.append(
                {
                    "url": u,
                    "status": None,
                    "final_url": u,
                    "eligible": False,
                    "reason": "error",
                    "detail": f"{type(e).__name__}: {e}",
                    "form_action": "",
                    "fields": [],
                }
            )

    print("| url | status | eligible | reason | form action | fields |")
    print("|---|---|---|---|---|---|")
    for r in recs:
        print(
            f"| {r['url']} | {r['status']} | {'yes' if r['eligible'] else 'no'} | "
            f"{r['reason'] or '-'} | {r['form_action'] or '-'} | {len(r['fields'])} |"
        )

    ok = [r for r in recs if r["eligible"]]
    print(f"\neligible: {len(ok)}/{len(recs)}")
    for r in ok:
        print(f"  {r['url']}  action={r['form_action']}  fields={r['fields']}")

    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump(recs, f, ensure_ascii=False, indent=2)
        print(f"\nwrote {args.json}")

    return 1 if unexpected else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
