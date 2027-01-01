"""Summarize an exported Referrers CSV locally, without storing raw URLs."""
import csv
import sys
from collections import Counter
from urllib.parse import urlsplit

sources = {
    'chatgpt.com':'ChatGPT', 'chat.openai.com':'ChatGPT',
    'perplexity.ai':'Perplexity', 'claude.ai':'Claude',
    'gemini.google.com':'Gemini', 'copilot.microsoft.com':'Copilot',
    'grok.com':'Grok', 'liner.com':'Liner',
}
totals = Counter()
with open(sys.argv[1], encoding='utf-8-sig') as f:
    rows = csv.DictReader(f)
    columns = {c.strip().lower():c for c in rows.fieldnames}
    key = next((columns[k] for k in ['referrer','referrers','name','domain','key'] if k in columns),None)
    metric = next((columns[k] for k in ['visitors','pageviews','count','total'] if k in columns),None)
    if not key or not metric:
        sys.exit('Expected a Referrer and Visitors or Pageviews column')
    for row in rows:
        ref = row[key].strip()
        host = urlsplit(ref if '://' in ref else '//'+ref).hostname or ''
        for suffix, service in sources.items():
            if host == suffix or host.endswith('.'+suffix):
                totals[service] += int(row[metric].replace(',',''))
                break
print(metric, 'by identifiable AI referrer')
for service, count in totals.most_common():
    print(service, count)
if not totals:
    print('No matching referrers in this export.')
