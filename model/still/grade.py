"""Develop the linear render like a photo: AgX, a soft curve, a little glow, vignette and grain."""
import bpy,sys,numpy as np
from PIL import Image,ImageFilter
src,dst,ev=sys.argv[1],sys.argv[2],float(sys.argv[3])
s=bpy.context.scene;s.render.image_settings.file_format='PNG';s.render.image_settings.color_depth='8'
s.display_settings.display_device='sRGB';s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Base Contrast';s.view_settings.exposure=ev
im=bpy.data.images.load(src);im.colorspace_settings.name='Linear Rec.709';im.save_render(dst+'.png',scene=s)
a=Image.open(dst+'.png').convert('RGB');w,h=a.size
glow=np.asarray(a.resize((w//4,h//4)).point(lambda v:max(0,v-175)*3).filter(ImageFilter.GaussianBlur(w/4*.012)).resize((w,h),Image.BICUBIC),'f4')
x=(np.asarray(a,'f4')+glow*.16)/255
x=np.clip(x,0,1);k=.30;x=x*(1-k)+k*(x*x*(3-2*x))
l=x.mean(2,keepdims=True);x=l+(x-l)*1.09
x*=np.array([1.018,1.0,.972],'f4')
yy,xx=np.mgrid[0:h,0:w].astype('f4');x*=(1-.16*np.clip(((xx/w-.5)**2+(yy/h-.5)**2)/.5,0,1)**1.3)[...,None]
g=np.random.default_rng(1).normal(0,1,(h,w)).astype('f4');x+=(g*.011*(1-.6*l[...,0]))[...,None]
Image.fromarray((np.clip(x,0,1)*255+.5).astype('uint8')).save(dst,quality=94,subsampling=0)
