"""Read the PUBLIC Contauto catalog only. No user messages, keys or private data.
Read-only requests, fixed origin, strict allowlist, bounded pagination, no bypass.
"""
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from urllib.parse import urlsplit, urljoin, unquote
from urllib.request import Request, urlopen, HTTPRedirectHandler, build_opener
from urllib.robotparser import RobotFileParser
from urllib.error import HTTPError
import json, re, time, sys
from pathlib import Path
BASE='https://www.contauto.it'
CATALOG=BASE+'/auto/nuove-pronta-consegna%2Busate%2Bkm0/caserta/'
DETAIL=re.compile(r'^/auto/(nuove-pronta-consegna|usate|km0|km-zero|km-0)/([a-z0-9-]+)/([a-z0-9-]+)/([a-z0-9-]+)/([a-z0-9-]+)/([a-z0-9-]+)/([0-9]+)/?$',re.I)
UA='ConnyCatalog/1.0 (public catalog synchronization; info@contauto.it)'
VOID=set('area base br col embed hr img input link meta param source track wbr'.split())

def clean(s):return ' '.join(s.split())
def safe_url(raw):
    p=urlsplit(urljoin(BASE,raw))
    if p.scheme!='https' or p.hostname!='www.contauto.it' or p.username or p.password or p.port not in (443,None):raise ValueError('URL fuori dominio')
    return p.geturl()
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        return super().redirect_request(req,fp,code,msg,headers,safe_url(newurl))
OPENER=build_opener(NoRedirect())
def fetch(url,limit=9_000_000):
    url=safe_url(url)
    with OPENER.open(Request(url,headers={'User-Agent':UA,'Accept':'text/html,text/plain;q=0.9','Accept-Language':'it-IT,it;q=0.9'}),timeout=25) as r:
        raw=r.read(limit+1)
        if len(raw)>limit:raise ValueError('Risposta troppo grande')
        return raw.decode(r.headers.get_content_charset() or 'utf-8','replace')

class CatalogParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True); self.stack=[];self.cards=[];self.card=None;self.pages=set();self.results=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs);cls=set((a.get('class') or '').split());href=a.get('href','')
        if tag=='a' and re.fullmatch(r'Page \d+',a.get('aria-label','')):
            self.pages.add(int(a['aria-label'].split()[-1]))
        if 'vcard' in cls and self.card is None:
            self.card={'url':'','title':'','version':'','price':'','badge':'','info':[],'classes':' '.join(cls)}
            root=True
        else:root=False
        field=None
        if self.card is not None:
            if tag=='a' and 'vcard--link' in cls:
                try:
                    u=safe_url(href)
                    if DETAIL.fullmatch(urlsplit(u).path): self.card['url']=u;field='title'
                except ValueError:pass
            if 'vcard-main-info__version-heading' in cls:field='version'
            if 'vcard-price__price' in cls:field='price'
            if 'vcard-header__element' in cls and 'ebadge' in cls:field='badge'
            if 'vcard-icons-info__item-label' in cls:field='info'
        if tag not in VOID:self.stack.append((tag,root,field,[]))
    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs)
        if tag not in VOID:self.handle_endtag(tag)
    def handle_data(self,data):
        for entry in self.stack:
            if entry[2]:entry[3].append(data)
        if 'risultati trovati' in data.lower():self.results.append(data)
    def handle_endtag(self,tag):
        pos=next((i for i in range(len(self.stack)-1,-1,-1) if self.stack[i][0]==tag),None)
        if pos is None:return
        entries=self.stack[pos:];del self.stack[pos:]
        for _,root,field,parts in reversed(entries):
            if self.card is None:continue
            if field:
                val=clean(' '.join(parts))
                if field=='info':self.card[field].append(val)
                elif val:self.card[field]=val
            if root:
                self.cards.append(self.card);self.card=None

def parse(html):
    p=CatalogParser();p.feed(html);out=[]
    for c in p.cards:
        detail=DETAIL.fullmatch(urlsplit(c['url']).path)
        if not detail or not c['title'] or not c['version']:raise ValueError('Scheda catalogo incompleta')
        typ,area,brand,model,fuel,trim,ident=detail.groups()
        if not re.fullmatch(r'€\s*[\d.]+(?:,\d{2})?',c['price']): price=None
        else:price=int(c['price'].split(',')[0].replace('€','').replace('.','').strip())
        status='reserved' if re.search(r'prenot|vendut|riservat|non disponibile',c['badge'],re.I) or 'vcard--status-free' not in c['classes'] else ('incoming' if re.search(r'anteprima|in arrivo|prelancio',c['badge'],re.I) else 'listed')
        info=c['info']
        out.append(dict(id=ident,brand=brand,model=model,title=c['title'][:100],version=c['version'][:160],price=price,condition={'nuove-pronta-consegna':'nuovo','usate':'usato'}.get(typ,'km0'),fuel=fuel,status=status,km=info[0][:20] if len(info)>0 else '',year=info[1][:20] if len(info)>1 else '',url=c['url']))
    return out,p.pages

def main():
    robots=RobotFileParser();robots.set_url(BASE+'/robots.txt')
    try:robots.parse(fetch(BASE+'/robots.txt',300_000).splitlines())
    except HTTPError as e:
        if e.code not in (404,410):raise
        robots.parse([])
    if not robots.can_fetch(UA,CATALOG):raise RuntimeError('Catalogo non consentito da robots.txt')
    # Respect the server's rate limit rather than attempting to bypass it.
    # The previous 1s interval triggered HTTP 429 on page 3.
    delay=max(35,robots.crawl_delay(UA) or 0)
    if delay>45:raise RuntimeError('Intervallo robots troppo elevato per la sincronizzazione')
    retried=False
    def fetch_catalog(url):
        nonlocal retried
        try:return fetch(url)
        except HTTPError as e:
            if e.code!=429 or retried:raise
            # At most ONE retry in the entire job, honoring Retry-After (seconds/date).
            raw=(e.headers.get('Retry-After') or '').strip()
            if raw.isdigit():wait=int(raw)
            elif raw:
                try:wait=max(0,(parsedate_to_datetime(raw)-datetime.now(timezone.utc)).total_seconds())
                except (ValueError,TypeError,OverflowError):raise RuntimeError('Retry-After non valido; interruzione sicura') from e
            else:wait=90
            if wait>180:raise RuntimeError('Limite temporaneo del sito: riprovare al prossimo aggiornamento') from e
            retried=True;wait=max(90,wait+1)
            print(f'HTTP 429: attesa di {wait:.0f}s, un solo nuovo tentativo',flush=True)
            time.sleep(wait)
            return fetch(url)
    rows={};page=1;last=1
    while page<=last:
        if page>30:raise ValueError('Paginazione oltre il limite')
        u=CATALOG+('?page='+str(page) if page>1 else '')
        if not robots.can_fetch(UA,u):raise RuntimeError('Pagina non consentita')
        time.sleep(delay);data,pages=parse(fetch_catalog(u))
        if not data:raise ValueError('Nessuna scheda: possibile cambio del sito')
        if any(r['id'] in rows for r in data):raise ValueError('Paginazione duplicata: snapshot non affidabile')
        rows.update((r['id'],r) for r in data);last=max([last,*pages]);print(f'Pagina {page}/{last}: {len(data)} schede')
        page+=1
    if len(rows)<10:raise ValueError('Catalogo inatteso')
    if not all(r['price'] is None or 1000<=r['price']<=5_000_000 for r in rows.values()):raise ValueError('Prezzi non validi')
    path=Path(__file__).with_name('inventory.json');temp=path.with_suffix('.tmp')
    snapshot={'checkedAt':datetime.now(timezone.utc).isoformat(),'complete':True,'source':CATALOG,'vehicles':list(rows.values())}
    temp.write_text(json.dumps(snapshot,ensure_ascii=False,separators=(',',':'))+'\n');temp.replace(path)
    print(f'{len(rows)} annunci pubblici verificati; nessuna attestazione di disponibilità fisica')
if __name__=='__main__':main()
