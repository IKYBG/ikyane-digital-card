"""Trace supplied frame contours into recolourable SVG paths (no raster in the UI).
Run with numpy, Pillow and OpenCV. Source images are user-provided references.
"""
from pathlib import Path
import json
import cv2
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[2]
REF=Path('/tmp')
large='codex-clipboard-2d47c663-7a31-446f-b33d-5c312e8e35b9.png'
grid='codex-clipboard-37476221-c647-4aca-b2dd-e7661f544fb2.png'
flow='codex-clipboard-14ecce46-1f0b-4dad-b54a-1a04126766fd.png'
loop='codex-clipboard-f72498d5-ae23-479b-a778-4cf04489efd1.png'
configs={
 'flame':(large,(82,103,688,921)), 'aster':(large,(83,1064,689,1883)),
 'spark':(grid,(111,699,495,1234)), 'stellar':(grid,(602,699,990,1234)),
 'silk':(flow,(111,65,495,596)), 'lace':(flow,(602,65,990,596)),
 'branch':(flow,(111,699,495,1234)), 'scroll':(flow,(602,699,990,1234)),
 'orbit':(loop,(111,65,495,596)), 'ribbon':(loop,(602,65,990,596)),
 'roots':(loop,(111,699,495,1234)), 'weave':(loop,(602,699,990,1234)),
}
# Layer colours preserve the blue/white separation of the references. The UI rotates
# their hue with the banner, rather than whitening a dark CTA colour.
colours=['#315bca','#447fe8','#73a3f4','#a3bbf8','#d0ddff','#f2f4ff']
for name,(source,(x0,y0,x1,y1)) in configs.items():
 im=np.array(Image.open(REF/source).convert('RGB')).astype(float)
 h,w=im.shape[:2]; yy,xx=np.mgrid[:h,:w]; cw=x1-x0; ch=y1-y0
 x=(xx-x0)/cw; y=(yy-y0)/ch
 # Follow the frame only. Its centre (photo, avatar, text, CTA) is never traced.
 band=((x<.065)|(x>.935)|(y<.04)|(y>.95))
 corners=(((x<.13)|(x>.87))&((y<.13)|(y>.91)))
 if name in ['branch','roots']: band |= ((x<.095)|(x>.905))
 if name=='orbit': band |= (y<.10)|((x>.79)&(y>.36)&(y<.55))|((x<.11)&(y>.86))
 if name=='ribbon': band |= ((x<.17)&(y<.16))|((x>.87)&(y>.84))
 roi=(x>-.10)&(x<1.10)&(y>-.10)&(y<1.07)&(band|corners)
 roi &= ~((x>.055)&(x<.33)&(y>.25)&(y<.48))
 if name=='orbit': roi &= ~((x>.45)&(x<.76)&(y>.025)&(y<.16))
 roi &= ~((x>.055)&(x<.945)&(y>.82)&(y<.955))
 r,g,b=im[:,:,0],im[:,:,1],im[:,:,2]
 # Blue luminous filaments and their white cores; rejects the deep-blue canvas.
 strength=np.minimum(g-52, b-100)
 mask=roi&(strength>0)&(g/np.maximum(b,1)>.23)&(r/np.maximum(b,1)>.05)
 # Keep only coherent marks; anti-aliasing is restored by vector rasterisation.
 count,labels,stats,_=cv2.connectedComponentsWithStats(mask.astype('uint8'),8)
 keep=np.zeros(count,dtype=bool);keep[1:]=stats[1:,cv2.CC_STAT_AREA]>=3
 mask=keep[labels]
 layers=[]
 # Nested luminance bands retain tapered blue ribbons, silver cores and holes.
 light=(r*.55+g*.45)
 for threshold in [0,72,109,148,185,223]:
  binary=(mask&(light>=threshold)).astype('uint8')
  contours,_=cv2.findContours(cv2.resize(binary,None,fx=2,fy=2,interpolation=cv2.INTER_NEAREST),cv2.RETR_LIST,cv2.CHAIN_APPROX_SIMPLE)
  parts=[]
  for contour in contours:
   if cv2.contourArea(contour)<1.5:continue
   points=cv2.approxPolyDP(contour,.7,True)[:,0,:].astype(float)/2
   points[:,0]=(points[:,0]-x0)/cw*360
   points[:,1]=(points[:,1]-y0)/ch*520
   coords=[' '.join(f'{v:.2f}'.rstrip('0').rstrip('.') for v in p) for p in points]
   parts.append('M'+'L'.join(coords)+'Z')
  layers.append(''.join(parts))
 out={'source':source,'cardBounds':[x0,y0,x1,y1],'layers':layers}
 (ROOT/'lib/qard/ornament-data'/f'{name}.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
 # A standalone vector contact sheet for inspecting the traced geometry.
 svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-36 -52 432 608" width="432" height="608"><rect x="-36" y="-52" width="432" height="608" fill="#182c92"/><rect width="360" height="520" rx="28" fill="#192940"/>'
 svg+=''.join(f'<path d="{p}" fill="{c}" fill-rule="evenodd"/>' for p,c in zip(layers,colours))+'</svg>'
 Path(f'/tmp/qard-trace-{name}.svg').write_text(svg)
 print(name,sum(len(p) for p in layers))
