import pycolmap as c
from source import cache, fetch
from concurrent.futures import ThreadPoolExecutor
files=range(377,410)
with ThreadPoolExecutor(4) as pool:
    list(pool.map(fetch,files))
db=cache/'points.db'
models=cache/'models'
models.mkdir(exist_ok=True)
if not db.exists():
    ext=c.FeatureExtractionOptions(max_image_size=1800,num_threads=6)
    ext.sift.max_num_features=4800
    reader=c.ImageReaderOptions(camera_model='SIMPLE_RADIAL',camera_params='1850,1536,864,0')
    c.extract_features(db,cache,[f'{i}.jpg' for i in files],camera_mode=c.CameraMode.SINGLE,reader_options=reader,extraction_options=ext,device=c.Device.cpu)
    c.match_sequential(db,matching_options=c.FeatureMatchingOptions(num_threads=6),pairing_options=c.SequentialPairingOptions(overlap=6,quadratic_overlap=False),device=c.Device.cpu)
opt=c.IncrementalPipelineOptions()
opt.min_model_size=5
opt.mapper.init_min_tri_angle=6
opt.mapper.init_max_forward_motion=.9999
opt.mapper.init_min_num_inliers=60
opt.mapper.abs_pose_min_inlier_ratio=.08
opt.mapper.random_seed=42
opt.num_threads=6
for key,r in c.incremental_mapping(db,cache,models,options=opt).items():
    print(key,r.summary(),r.cameras[1],sorted(i.name for i in r.images.values()))
