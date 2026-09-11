"""Build a public-only static site with verified deployment URLs (standard library)."""
import argparse
import gzip
import json
import re
import shutil
from pathlib import Path
from urllib.parse import urlsplit
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--url', required=True, help='Official HTTPS origin, optionally including a deployment subpath')
args = parser.parse_args()
parts = urlsplit(args.url)
if any(char in args.url for char in '\"<> \n\r\t') or parts.scheme != 'https' or not parts.hostname or parts.username or parts.password or parts.query or parts.fragment:
    parser.error('--url must be an absolute HTTPS URL without credentials, query or fragment')
base = args.url.rstrip('/') + '/'
out = ROOT / 'dist'
if out.is_symlink(): raise RuntimeError('dist must not be a symlink')
if out.exists(): shutil.rmtree(out)
out.mkdir()
for name in ['index.html', '404.html', 'style.css', 'script.js', 'hero-sequence.js', 'contact-data.js', 'site.webmanifest']:
    shutil.copy2(ROOT / name, out / name)
for name in ['images', 'vendor', 'fonts', 'video/sequence']:
    source = ROOT / 'assets' / name
    if source.exists(): shutil.copytree(source, out / 'assets' / name, dirs_exist_ok=True)
# Documentation, source datasets, references and design-system HTML are not published.
html = (out / 'index.html').read_text()
html = re.sub(r'<!-- deployment-meta:start -->.*?<!-- deployment-meta:end -->', '', html, flags=re.S)
meta = f'''<!-- deployment-meta:start -->\n    <link rel="canonical" href="{escape(base)}" />
    <meta property="og:url" content="{escape(base)}" />
    <meta property="og:image" content="{escape(base)}assets/images/inovva-group-share-v2.jpg" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Inovva Group — identidade institucional" />
    <meta name="twitter:image" content="{escape(base)}assets/images/inovva-group-share-v2.jpg" />
    <meta name="twitter:image:alt" content="Inovva Group — identidade institucional" />\n    <!-- deployment-meta:end -->'''
html = html.replace('</head>', meta + '\n  </head>')
match = re.search(r'(<script type="application/ld\+json" id="structured-data">)(.*?)(</script>)', html, re.S)
data = json.loads(match[2])
def absolutize(value):
    if isinstance(value, dict):
        return {key: base + '#' + item.split('#', 1)[1] if key == '@id' and isinstance(item, str) and '#' in item else absolutize(item) for key, item in value.items()}
    if isinstance(value, list): return [absolutize(item) for item in value]
    return value
data = absolutize(data)
for entity in data['@graph']:
    if entity['@type'] in ['ProfessionalService', 'WebSite', 'WebPage']: entity['url'] = base
    if entity['@type'] == 'ProfessionalService':
        entity['logo'] = base + 'assets/images/icon-192.png'
        entity['image'] = base + 'assets/images/inovva-group-share-v2.jpg'
html = html[:match.start(2)] + json.dumps(data, ensure_ascii=False, indent=2) + html[match.end(2):]
(out / 'index.html').write_text(html)
(out / 'robots.txt').write_text('User-agent: *\nAllow: /\n\nSitemap: ' + base + 'sitemap.xml\n')
(out / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + escape(base) + '</loc></url></urlset>\n')
# Resolve nested 404 resource URLs without turning missing URLs into soft 404s.
error = (out / '404.html').read_text().replace('<head>', '<head><base href="' + escape(base) + '">')
(out / '404.html').write_text(error)
(out / '_headers').write_text('''/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Cache-Control: public, max-age=0, must-revalidate
/assets/*
  Cache-Control: public, max-age=604800
/404.html
  X-Robots-Tag: noindex
''')
# Sidecars are used only when the host supports gzip_static / precompressed files.
for path in out.rglob('*'):
    if path.suffix in {'.html', '.css', '.js', '.xml', '.webmanifest', '.txt'}:
        path.with_name(path.name + '.gz').write_bytes(gzip.compress(path.read_bytes(), mtime=0))
print('Built dist/ for ' + base)
