"""Validate the generated static deployment without third-party dependencies."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import gzip
import json
import re
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parent.parent / 'dist'
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids = []; self.refs = []; self.headings = []; self.canonicals = []; self.images = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a: self.ids.append(a['id'])
        if re.fullmatch('h[1-6]', tag): self.headings.append(int(tag[1]))
        if a.get('rel') == 'canonical': self.canonicals.append(a['href'])
        if tag == 'img': self.images.append(a)
        for key in ['src','href']:
            if a.get(key): self.refs.append(a[key])
        if a.get('srcset'): self.refs.extend(item.strip().split()[0] for item in a['srcset'].split(','))

html = (root / 'index.html').read_text(); page = Page(); page.feed(html)
assert len(page.ids) == len(set(page.ids)), 'Duplicate IDs'
assert page.headings.count(1) == 1
assert all(b <= a + 1 for a,b in zip(page.headings, page.headings[1:])), 'Skipped heading levels'
assert page.canonicals == ['https://www.inovvacapitalgroup.com.br/']
for image in page.images:
    assert 'alt' in image and int(image['width']) > 0 and int(image['height']) > 0
for ref in page.refs:
    parts = urlsplit(ref)
    if parts.scheme or parts.netloc: continue
    if parts.path: assert (root / parts.path).is_file(), ref
    elif parts.fragment: assert parts.fragment in page.ids, ref
schema = json.loads(re.search(r'id="structured-data">(.*?)</script>', html, re.S)[1])
faq = next(item for item in schema['@graph'] if item['@type'] == 'FAQPage')
for question in faq['mainEntity']:
    assert question['name'] in html and question['acceptedAnswer']['text'] in html
ids = {item['@id'] for item in schema['@graph'] if '@id' in item}
def check_refs(node):
    if isinstance(node,dict):
        if set(node) == {'@id'}: assert node['@id'] in ids
        for value in node.values(): check_refs(value)
    if isinstance(node,list):
        for value in node: check_refs(value)
check_refs(schema)
ns = {'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
assert [node.text for node in ET.parse(root/'sitemap.xml').findall('.//s:loc',ns)] == page.canonicals
assert 'Sitemap: '+page.canonicals[0]+'sitemap.xml' in (root/'robots.txt').read_text()
assert 'noindex' in (root/'404.html').read_text()
assert not (root/'assets/design-system/index.html').exists()
assert len(list((root/'assets/video/sequence').glob('*.webp'))) == 604
for path in root.rglob('*.gz'):
    assert gzip.decompress(path.read_bytes()) == path.with_suffix('').read_bytes()
print('PASS static: metadata, references, schemas, FAQ parity, sitemap, images, 604 frames and gzip')
