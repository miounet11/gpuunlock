#!/usr/bin/env python3
"""Validate launch/tracker.csv against the submission-kit contract.

Rules enforced (GOAL §4):
  - status is one of submitted / would_submit / skipped / failed
  - reason MUST be empty when status is submitted or would_submit
  - reason MUST be one of the enum values when status is skipped or failed
  - date is YYYY-MM-DD, url is http(s), evidence is non-empty
  - the (platform, url) pair appears at most once

Usage:
  python3 launch/verify.py             validate launch/tracker.csv
  python3 launch/verify.py --selftest  validate built-in fixtures only, no file access

Exit 0 = valid, exit 1 = violations found.
"""
import collections
import csv
import re

PATH = "launch/tracker.csv"
COLUMNS = ["platform", "url", "status", "reason", "dofollow", "tier", "dr", "date", "evidence"]
STATUS_EMPTY_REASON = {"submitted", "would_submit"}
STATUS_NEEDS_REASON = {"skipped", "failed"}
REASONS = {
    "already_submitted", "paid", "login", "github", "captcha", "bot_wall",
    "email_verify", "reciprocal", "needs_detail", "no_form", "unreachable",
    "not_applicable",
}


def validate(rows):
    """Return (errors, data_row_count). rows includes the header at index 0."""
    errors = []
    if not rows:
        return ["file is empty"], 0

    header, data = rows[0], rows[1:]
    if header != COLUMNS:
        errors.append(f"header mismatch: {header}")
        return errors, len(data)

    for lineno, row in enumerate(data, start=2):
        if len(row) != len(COLUMNS):
            errors.append(f"L{lineno} has {len(row)} fields, expected {len(COLUMNS)}: {row[0][:40]!r}")
            continue
        platform, url, status, reason, _dofollow, _tier, _dr, date, evidence = row

        if status in STATUS_EMPTY_REASON:
            if reason:
                errors.append(f"L{lineno} {platform}: reason must be empty for {status}, got {reason!r}")
        elif status in STATUS_NEEDS_REASON:
            if reason not in REASONS:
                errors.append(f"L{lineno} {platform}: reason {reason!r} not in allowed set")
        else:
            errors.append(f"L{lineno} {platform}: invalid status {status!r}")

        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
            errors.append(f"L{lineno} {platform}: date {date!r} is not YYYY-MM-DD")

        if not evidence.strip():
            errors.append(f"L{lineno} {platform}: evidence is empty")

        if not re.match(r"https?://", url):
            errors.append(f"L{lineno} {platform}: url {url!r} is not http(s)")

    seen = collections.Counter(
        (r[0].strip().lower(), r[1].strip().lower()) for r in data if len(r) == len(COLUMNS)
    )
    for (platform, url), count in seen.items():
        if count > 1:
            errors.append(f"duplicate platform+url {platform} {url} appears {count} times")

    return errors, len(data)


def report(rows, label):
    errors, count = validate(rows)
    counts = collections.Counter(r[2] for r in rows[1:] if len(r) == len(COLUMNS))
    print(f"[{label}] rows={count} status={dict(counts)}")
    for error in errors:
        print(f"FAIL {error}")
    print("OK" if not errors else f"{len(errors)} violation(s)")
    return 0 if not errors else 1


def _row(platform, status, reason, url="https://example.test/", date="2026-11-01", evidence="evidence"):
    return [platform, url, status, reason, "unknown", "unknown", "unknown", date, evidence]


def selftest():
    """Each fixture must produce exactly the stated outcome; proves the rules fire."""
    cases = [
        ("valid: submitted with empty reason", [_row("a", "submitted", "")], 0),
        ("valid: skipped with enum reason", [_row("a", "skipped", "captcha")], 0),
        ("valid: failed with enum reason", [_row("a", "failed", "unreachable")], 0),
        ("invalid: submitted carrying a reason", [_row("a", "submitted", "paid")], 1),
        ("invalid: would_submit carrying a reason", [_row("a", "would_submit", "login")], 1),
        ("invalid: skipped without reason", [_row("a", "skipped", "")], 1),
        ("invalid: unknown status", [_row("a", "done", "")], 1),
        ("invalid: duplicate platform+url", [_row("a", "submitted", ""), _row("a", "submitted", "")], 1),
        ("invalid: bad date", [_row("a", "submitted", "", date="2026/11/01")], 1),
        ("invalid: empty evidence", [_row("a", "submitted", "", evidence="  ")], 1),
    ]
    failed = 0
    for label, data, expected in cases:
        errors, _ = validate([COLUMNS] + data)
        got = 1 if errors else 0
        ok = got == expected
        failed += 0 if ok else 1
        print(f"{'PASS' if ok else 'FAIL'} {label}: expected_exit={expected} got_exit={got}")
        for error in errors:
            print(f"       -> {error}")
    print(f"selftest: {len(cases) - failed}/{len(cases)} passed")
    return 0 if failed == 0 else 1


def main(argv):
    if "--selftest" in argv:
        return selftest()
    try:
        rows = list(csv.reader(open(PATH, encoding="utf-8")))
    except FileNotFoundError:
        print(f"FAIL {PATH} not found")
        return 1
    return report(rows, PATH)


if __name__ == "__main__":
    import sys
    raise SystemExit(main(sys.argv[1:]))
