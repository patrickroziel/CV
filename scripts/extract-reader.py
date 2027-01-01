"""Extract the pinned public Next client component bindings, never copy article bodies."""
import re,json,sys
from pathlib import Path
src=Path(sys.argv[1]).read_text()
raw=''.join(json.loads(x)[1] for x in re.findall(r'self.__next_f.push\((\[1,.*?\])\)</script>',src)).encode()
d={}
while raw:
 k,raw=raw.split(b':',1)
 if raw.startswith(b'T'):
  size,raw=raw[1:].split(b',',1);raw=raw[int(size,16):];continue
 data,raw=raw.split(b'\n',1)
 if not k:continue
 v=data.decode()
 d[k.decode()]=v if v.startswith(('C','R','X','I[')) else json.loads(v)
assert d['0']['b']=='NBjTdtmqdhGoOLWMnTX4a' and d['28'].endswith('"EntryReader"]')
post=d['b'][3]['children'][1][3]['initialPost']
d['0']['c']=[];d['9'][0][1]['s']['k']=''
d['b'][3]['children']=[];d['14']=[]
body=d['2'][3]['children'][3]
body['children']=body['children'][1]
body['children'][3]['children'][3]['value']={}
d['31'][3]['value']={}
data=d['31'][3]['children'][3]['initialData']
for k in ['lightNotes','projects','featureVideos','skills','experiences','education','quotes']:data[k]=[]
data['profile']={'name':data['profile']['name']}
data['socialPosts']=[{k:v for k,v in p.items() if k in ['id','title','universe','subtitle','category','episode','order','chapterOrder','date','visible','pinned','rubricId','workId','collectionId'] and v and v!='$undefined'} for p in data['socialPosts'] if p.get('visible')!=False]
scripts=[x for x in re.findall(r'src="(/_next/static/chunks/[^"]+?\.js)"',src) if '0cz1d0mv5g_q7' not in x]
out=json.dumps(dict(rows=d,scripts=scripts),ensure_ascii=False,separators=(',',':'))
for field in ["title","subtitle"]:out=out.replace(json.dumps("$b:props:children:1:props:initialPost:"+field),json.dumps(post[field],ensure_ascii=False))
out=out.replace('"$35"','""').replace('"$36"','""')
assert "initialPost" not in out
print('export const seed='+out+';')
