"""Tools registry: apify (job listings search) + gmail (send via himalaya CLI).

Every tool is guarded: dry_run mode makes gmail return a preview instead of sending.
"""
import json, os, subprocess, urllib.request, urllib.parse

APIFY_TOKEN = os.environ.get("APIFY_TOKEN")
GMAIL_FROM = os.environ.get("JOBOPS_GMAIL_FROM", "aryanyadav830670@gmail.com")


def apify_search_jobs(keywords="AI intern", location="India", limit=5, dry_run=True):
    """Search job listings via Apify actor (linkedin-jobs-scraper style)."""
    if dry_run or not APIFY_TOKEN:
        return json.dumps({"dry_run": True, "would_search": {"keywords": keywords, "location": location},
                           "sample": [{"title": "AI Intern", "company": "(stub)", "url": "https://example.com"}]})
    body = json.dumps({"title": keywords, "location": location, "rows": limit}).encode()
    url = f"https://api.apify.com/v2/acts/apify~linkedin-jobs-scraper/run-sync-get-dataset-items?token={APIFY_TOKEN}"
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=300) as r:
        items = json.loads(r.read())
    return json.dumps([{"title": i.get("title"), "company": i.get("company"), "url": i.get("url")}
                       for i in items[:limit]])


def gmail_send(to, subject, body, dry_run=True):
    """Send email via himalaya CLI (v2 syntax). Retries up to 3x per known DNS flakiness."""
    if dry_run:
        return json.dumps({"dry_run": True, "to": to, "subject": subject,
                           "preview": body[:200], "status": "NOT SENT (dry run)"})
    eml = (f"From: {GMAIL_FROM}\r\nTo: {to}\r\nSubject: {subject}\r\n"
           f"Content-Type: text/plain; charset=utf-8\r\n\r\n{body}\r\n")
    last_err = None
    for attempt in range(3):
        p = subprocess.run(["himalaya", "message", "send", "--save", "Sent", "-a", GMAIL_FROM],
                           input=eml.encode(), capture_output=True, timeout=90)
        if p.returncode == 0:
            return json.dumps({"sent": True, "to": to, "subject": subject})
        last_err = (p.stderr or p.stdout).decode(errors="replace")[:300]
    return json.dumps({"sent": False, "error": last_err})


def get_tools(dry_run=True):
    return [
        {
            "name": "search_jobs",
            "description": "Search current AI-intern job listings. Returns list of {title, company, url}.",
            "parameters": {"type": "object", "properties": {
                "keywords": {"type": "string"}, "location": {"type": "string"}, "limit": {"type": "integer"}},
                "required": ["keywords"]},
            "fn": lambda keywords, location="India", limit=5: apify_search_jobs(keywords, location, limit, dry_run),
        },
        {
            "name": "send_email",
            "description": "Send a job-application email. Blocked/previewed in dry-run mode.",
            "parameters": {"type": "object", "properties": {
                "to": {"type": "string"}, "subject": {"type": "string"}, "body": {"type": "string"}},
                "required": ["to", "subject", "body"]},
            "fn": lambda to, subject, body: gmail_send(to, subject, body, dry_run),
        },
    ]
