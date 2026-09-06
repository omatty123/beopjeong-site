#!/usr/bin/env python3
"""Check authored HTML/JS/CSS URLs, fragment integrity, and remote HTTP GETs.
Usage: python3 tools/check_links.py --base URL --output audit/links.json
Templates are expanded to one sample; preconnect origins are not content links.
"""
import argparse, collections, concurrent.futures, html, json, pathlib, re, subprocess
from html.parser import HTMLParser
from urllib.parse import urljoin, urldefrag
ROOT = pathlib.Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids=[]; self.urls=[]; self.images=[]; self.notes=[]; self.refs=[]
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if 'id' in a: self.ids.append(a['id'])
        if tag == 'img': self.images.append(a)
        if a.get('role') == 'doc-noteref': self.refs.append(a)
        if a.get('role') == 'doc-endnote': self.notes.append(a)
        for key in ('href', 'src'):
            if key in a and a.get('rel') != 'preconnect': self.urls.append((f'index.html:{self.getpos()[0]} {tag}[{key}]', a[key]))

def check(url):
    p=subprocess.run(['curl','-sS','-L','--max-time','30','--retry','1','-o','/dev/null','-w','%{http_code}\t%{url_effective}\t%{content_type}\t%{size_download}',url],capture_output=True,text=True)
    parts=p.stdout.split('\t'); parts += ['']*(4-len(parts))
    status=int(parts[0] or 0)
    return {'url':url,'http_status':status,'final_url':parts[1],'content_type':parts[2],'bytes':parts[3], 'result':'ok' if 200<=status<300 else 'blocked_or_rate_limited' if status in (401,403,429) else 'failed','error':p.stderr.strip() if p.returncode else ''}

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('--base',default='https://omatty123.github.io/beopjeong-site/');ap.add_argument('--output',default='audit/links.json');ap.add_argument('--offline',action='store_true');args=ap.parse_args()
    page=Page();page.feed((ROOT/'index.html').read_text())
    urls=list(page.urls)
    for filename in ('scripts.js','styles.css'):
        for no,line in enumerate((ROOT/filename).read_text().splitlines(),1):
            for url in re.findall(r'https?://[^\s<>\"\x27]+',line):
                if url.endswith(';'):url=url[:-1]
                urls.append((f'{filename}:{no}',html.unescape(url)))
    remote=collections.defaultdict(list); fragments=[]; placeholders=[]; missing_files=[]
    for origin,url in urls:
        if url in ('#',''): placeholders.append({'origin':origin,'url':url});continue
        if url.startswith('#'):
            fragments.append({'origin':origin,'url':url,'exists':url[1:] in page.ids});continue
        if not url.startswith(('http','data:')) and not (ROOT/urldefrag(url)[0]).is_file():
            missing_files.append({'origin':origin,'url':url})
        if url.startswith('data:'):continue
        # The basemap uses runtime tile coordinates; check an explicitly recorded sample.
        if '{s}' in url:url=url.replace('{s}','a').replace('{z}','7').replace('{x}','109').replace('{y}','50').replace('{r}','')
        remote[urldefrag(urljoin(args.base,url))[0]].append(origin)
    results=[] if args.offline else list(concurrent.futures.ThreadPoolExecutor(max_workers=6).map(check,sorted(remote)))
    for row in results:row['occurrences']=remote[row['url']]
    report={'base':args.base,'authored_url_occurrences':len(urls),'fragment_links':fragments,'placeholders':placeholders,'missing_files':missing_files,'duplicate_ids':[k for k,v in collections.Counter(page.ids).items() if v>1], 'notes':len(page.notes),'references':len(page.refs),'images':page.images,'remote':results}
    (ROOT/args.output).write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'url_occurrences':len(urls),'fragment_links':len(fragments),'missing_fragments':[x for x in fragments if not x['exists']],'placeholders':placeholders,'remote_counts':dict(collections.Counter(x['result'] for x in results)),'not_ok':[x for x in results if x['result']!='ok']},indent=2))
    return 1 if placeholders or missing_files or report['duplicate_ids'] or any(not x['exists'] for x in fragments) or any(x['result']=='failed' for x in results) else 0
if __name__=='__main__':raise SystemExit(main())
