import pyarrow.parquet as pq,requests
from pathlib import Path
root=Path(__file__).resolve().parent
(root/'cache').mkdir(exist_ok=True)
url='https://data.source.coop/tge-labs/globalbuildingatlas-lod1/w060_s30_w055_s35.parquet'
class HttpFile:
    closed=False
    def __init__(self):
        self.client=requests.Session()
        self.size=int(self.client.head(url).headers['Content-Length'])
        self.pos=0
    def seek(self,n,whence=0):
        self.pos=n+[0,self.pos,self.size][whence]
        return self.pos
    def tell(self):return self.pos
    def read(self,n=-1):
        end=min(self.size,self.pos+n) if n>=0 else self.size
        path=root/'cache'/f'g-{self.pos}-{end}.bin'
        if not path.exists():
            r=self.client.get(url,headers={'Range':f'bytes={self.pos}-{end-1}'},timeout=50)
            assert r.status_code==206
            path.write_bytes(r.content)
        self.pos=end
        return path.read_bytes()
