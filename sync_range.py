"""Refresh verified public Contauto configurator list prices; never contact a non-Contauto host.
Conservative matching: an exact known version must still be published. New or changed
versions remain unpriced until reviewed. Existing records expire in the browser after 72h.
"""
import json,re,time,unicodedata
from datetime import datetime,timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit,urljoin
from urllib.robotparser import RobotFileParser
from urllib.error import HTTPError
from sync_catalog import fetch,safe_url,UA,BASE,VOID
BRANDS=('peugeot','citroen','skoda','byd','changan','leapmotor','omoda','jaecoo')
PRICE_FILE=Path(__file__).with_name('range.json')
LINK_RE=re.compile(r'^/auto/nuove/(?:peugeot|citroen|skoda|byd|changan|leapmotor|omoda|jaecoo)/[a-z0-9-]+/[a-z0-9-]+/20\d\d/$')
def norm(v):
    return ''.join(c for c in unicodedata.normalize('NFKD',v).casefold() if c.isascii() and c.isalnum())
def date(v):return datetime.fromisoformat(v)
class RangeParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True);self.stack=[];self.cards=[];self.card=None;self.pages=set()
    def handle_starttag(self,tag,attrs):
        a=dict(attrs);cls=set((a.get('class') or '').split())
        if tag=='a' and re.fullmatch(r'Page \d+',a.get('aria-label','')):
            self.pages.add(int(a['aria-label'].split()[-1]))
        start='vcard-content' in cls and self.card is None
        if start:self.card={'text':[],'urls':set()}
        if self.card is not None and tag=='a' and a.get('href'):
            try:
                u=safe_url(a['href'])
                if LINK_RE.fullmatch(urlsplit(u).path):self.card['urls'].add(u)
            except ValueError:pass
        if tag not in VOID:self.stack.append((tag,start))
    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs)
        if tag not in VOID:self.handle_endtag(tag)
    def handle_data(self,data):
        if self.card is not None:self.card['text'].append(data)
    def handle_endtag(self,tag):
        idx=next((i for i in range(len(self.stack)-1,-1,-1) if self.stack[i][0]==tag),None)
        if idx is None:return
        entries=self.stack[idx:];del self.stack[idx:]
        if any(start for _,start in entries) and self.card is not None:
            self.cards.append(self.card);self.card=None
def parse(html):
    parser=RangeParser();parser.feed(html)
    rows=[]
    for c in parser.cards:
        t=' '.join(' '.join(c['text']).split())
        price=re.search(r'Da\s*€\s*([\d.]+)\s+Iva inclusa',t,re.I)
        version=re.search(r'Prezzo per la nuova\s+(.+?)\s+descritta,\s*IVA inclusa',t,re.I)
        r=re.search(r'Autonomia elettrica(?: \(EAER\))?\s*:\s*([\d,.]+)(?:\s*[-–]\s*([\d,.]+))?\s*Km',t,re.I)
        if len(c['urls'])!=1 or not price or not version:continue
        val=int(price.group(1).replace('.',''))
        if not 1000<=val<=5_000_000:continue
        range_km=min(float(v.replace(',','.')) for v in r.groups() if v) if r else None
        rows.append(dict(url=next(iter(c['urls'])),price=val,version=version.group(1),rangeKm=int(range_km) if range_km else None))
    return rows,parser.pages

def update_records(old,observed,checked):
    result=[]
    for r in old:
        # Exact path and recognizable FULL version suffix; no transfer of base price
        # to a different engine/year/trim. On ambiguity, preserve the old timestamp.
        matches=[new for new in observed if new['url']==r['url'] and norm(new['version']).endswith(norm(r['version']))]
        if len(matches)==1:
            new=matches[0]
            updated={**r,'price':new['price'],'checkedAt':checked}
            # For previously curated battery variants, re-read only plausible ranges.
            # Mixed drivetrain cards are deliberately not given electric ranges.
            if r['rangeKm'] is not None and r['fuel'] in ('bev','plug-in') and new['rangeKm'] is not None:
                low=100 if r['fuel']=='bev' else 10
                updated['rangeKm']=new['rangeKm'] if low<=new['rangeKm']<=1500 else None
            result.append(updated)
        else:result.append(r)
    return result

def main():
    data=json.loads(PRICE_FILE.read_text())
    if data.get('schema')!=1 or not isinstance(data.get('records'),list):raise ValueError('Schema listino non valido')
    robots=RobotFileParser();robots.set_url(BASE+'/robots.txt')
    try:robots.parse(fetch(BASE+'/robots.txt',300_000).splitlines())
    except HTTPError as e:
        if e.code not in (404,410):raise
        robots.parse([])
    delay=max(35,robots.crawl_delay(UA) or 0)
    if delay>60:raise RuntimeError('Intervallo robots troppo elevato; aggiornamento sospeso')
    records=data['records'];updated_count=0;observed_count=0
    for brand in BRANDS:
        url=BASE+'/auto/nuove/'+brand+'/';observed=[];page=1;last=1
        try:
            while page<=last:
                if page>4:raise ValueError('Paginazione oltre limite')
                u=url+('?page='+str(page) if page>1 else '')
                if not robots.can_fetch(UA,u):raise ValueError('Fonte non consentita da robots')
                time.sleep(delay);new,pages=parse(fetch(u));last=max([last,*pages])
                if not new:raise ValueError('Nessuna scheda valida')
                if any(x['url'].split('/')[5]!=brand for x in new):raise ValueError('Brand inatteso')
                observed.extend(new);page+=1
            stamp=datetime.now(timezone.utc).isoformat();observed_count+=len(observed)
            records=update_records(records,observed,stamp)
            n=sum(r['checkedAt']==stamp for r in records);updated_count+=n
            print(f'{brand}: {len(observed)} schede, {n} versioni corrispondenti',flush=True)
        except HTTPError as e:
            # Do NOT retry a rate-limit; retain prior timestamps and fail closed.
            if e.code==429:
                print('Limite temporaneo HTTP 429: sincronizzazione interrotta',flush=True);break
            print(f'{brand}: HTTP {e.code}; dati precedenti conservati',flush=True)
        except (OSError,ValueError) as e:
            print(f'{brand}: fonte non leggibile; dati precedenti conservati',flush=True)
    if updated_count:
        temp=PRICE_FILE.with_suffix('.tmp');temp.write_text(json.dumps({'schema':1,'records':records},ensure_ascii=False,separators=(',',':'))+'\n');temp.replace(PRICE_FILE)
    print(f'{observed_count} schede osservate, {updated_count} versioni aggiornate. Le date non vengono rinnovate artificialmente.',flush=True)
if __name__=='__main__':main()
