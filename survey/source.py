"""Download the selected CC BY-SA processed frames, never the raw images."""
import json, concurrent.futures,requests,cv2, numpy as np
from pathlib import Path
root=Path(__file__).resolve().parent
cache=root/'cache'
cache.mkdir(exist_ok=True)
out=root.parent/'public'/'nueve'
out.mkdir(exist_ok=True)
def frames(page):
    fn=cache/f'page{page}.json'
    if not fn.exists():
        resp=requests.get(f'https://api.kartaview.org/2.0/photo/?sequenceId=1264371&itemsPerPage=100&page={page}',timeout=35)
        resp.raise_for_status()
        fn.write_bytes(resp.content)
    return {int(d['sequenceIndex']):d for d in json.loads(fn.read_bytes())['result']['data']}
data=frames(4)|frames(5)
def fetch(i):
    fn=cache/f'{i}.jpg'
    if fn.exists():return
    row=data[i]
    for key in ['imageProcUrl','fileurlProc','imageLthUrl']:
        try:
            resp=requests.get(row[key],timeout=25)
            resp.raise_for_status()
            img=cv2.imdecode(np.frombuffer(resp.content,np.uint8),1)
            if img is not None:
                fn.write_bytes(resp.content)
                print(i,img.shape,flush=True)
                return
        except requests.RequestException:pass
    raise ValueError(i)
if __name__=='__main__':
    import sys
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        list(pool.map(fetch,map(int,sys.argv[1:])))
