"""Fetch only the four public controls, localized pages and their static assets."""
from pathlib import Path
import re, shutil
from urllib.request import urlopen
from urllib.parse import urlparse
root=Path(__file__).parent
host='https://patrickroziel.com'
def get(url,name):
 if urlparse(url).hostname!='patrickroziel.com':raise ValueError(url)
 with urlopen(url,timeout=40) as r:
  data=r.read()
  if not data:raise ValueError(name)
  Path(name).write_bytes(data)
 return data
for file in ['urls','langs','assets']:
 if not Path(file).exists():shutil.copy(root/file,file)
chunks=set()
for url in Path('urls').read_text().splitlines():
 page=get(host+url,url.split('/')[-1]).decode()
 chunks.update(re.findall(r'/_next/static/(?:chunks|media)/[a-zA-Z0-9._~-]+\.(?:js|css|woff2)',page))
for url in sorted(chunks):get(host+url,url.split('/')[-1])
for i,url in enumerate(Path('langs').read_text().splitlines(),1):get(url,'lang'+str(i))
for i,url in enumerate(Path('assets').read_text().splitlines(),1):get(host+url,'img'+str(i))
