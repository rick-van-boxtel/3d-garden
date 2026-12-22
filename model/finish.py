"""Denoise the Cycles render if Blender was built without OIDN."""
import sys
import numpy as np
from PIL import Image
from pathlib import Path
import oidn as od

for name in sys.argv[1:]:
    path=Path(__file__).parent.parent/'renders'
    im=Image.open(path/(name+'.png')).convert('RGBA')
    arr=np.array(im,dtype='float32')/255
    rgb=np.ascontiguousarray(arr[:,:,:3])
    rgb[arr[:,:,3]==0]=.89
    device=od.NewDevice()
    od.CommitDevice(device)
    f=od.NewFilter(device,'RT')
    result=np.empty_like(rgb)
    for k,data in [('color',rgb),('output',result)]:
        od.SetSharedFilterImage(f,k,data,od.FORMAT_FLOAT3,*im.size)
    if name.startswith('salon-'):
        aux={k:np.ascontiguousarray(np.load(path.parent/'dist-aux'/(name+'-'+k+'.npy'))) for k in ('albedo','normal')}
        for k,data in aux.items():od.SetSharedFilterImage(f,k,data,od.FORMAT_FLOAT3,*im.size)
    od.CommitFilter(f)
    od.ExecuteFilter(f)
    assert not od.GetDeviceError(device)
    od.ReleaseFilter(f)
    od.ReleaseDevice(device)
    grain=.02 if name.startswith(('kamer-', 'bank-', 'salon-')) else .05 if name.startswith(('tafel-', 'lounge-')) else .09
    arr[:,:,:3]=result*(1-grain)+rgb*grain
    output=Image.fromarray(np.uint8(np.clip(arr*255,0,255)))
    output.save(path/(name+'.webp'),quality=94,method=5)
