"""Build local QA inputs from the same public SD panoramas as the renderer."""
import json, requests, cv2, numpy as np
from pathlib import Path
import sys
from concurrent.futures import ThreadPoolExecutor
rosario='rosario' in sys.argv
path=Path(__file__).parent/'cache'/('stereo-rosario' if rosario else 'stereo')
path.mkdir(exist_ok=True,parents=True)
db=json.loads((path.parents[2]/'public'/'masks.json').read_text())['items']
def read(item):
    key,meta=item
    f=path/(key+'.json')
    if not f.exists():
        try:
            r=requests.get(f"https://api.panoramax.xyz/api/collections/{meta['collection']}/items/{key}",timeout=15)
            r.raise_for_status()
            data=r.json()
            image=requests.get(data['assets']['sd']['href'],timeout=20)
            image.raise_for_status()
            gray=cv2.imdecode(np.frombuffer(image.content,dtype=np.uint8),0)
            assert gray.shape==(1024,2048)
            gray[::-1].tofile(path/(key+'.bin'))
            f.write_text(json.dumps(data))
        except Exception as e:print(key,str(e)[:60])
with ThreadPoolExecutor(3) as pool:list(pool.map(read,list(db.items())[18:53] if rosario else (list(db.items())[:18]+list(db.items())[85:92])))
print('panos',len(list(path.glob('*.bin'))))
