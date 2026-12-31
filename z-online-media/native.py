"""C++ renders the final RGBA samples. Python packs the meshes, the screen frames and the PNG container."""
import json,hashlib,math,struct,subprocess,zlib
from array import array
def digest(x): return hashlib.sha256(x).hexdigest()
def chunk(tag,data): return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))
def png(w,h,rgba):
    stride=4*w
    if len(rgba)!=stride*h: raise ValueError('Incomplete render')
    rows=b''.join(b'\0'+rgba[y:y+stride] for y in range(0,len(rgba),stride))
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(rows,9))+chunk(b'IEND',b'')
def frame(path):
    raw=subprocess.run(['ffmpeg','-v','error','-i',str(path),'-vf','scale=270:480:flags=area','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE,check=True).stdout
    return struct.pack('<II',270,480)+raw
R=1.52;N=8;S=1.2   # same numbers as in stage view (app.js)
def expand(parts,cfg):
    """(part, offset, yaw, texture) for every visible copy."""
    if cfg.get('stage'):
        for p in parts:
            g=p['id'].split('_')[0]
            if g in 'zt': yield p,(0,0,0),0,None
            if g=='p':
                for i in range(N):
                    a=i*math.tau/N
                    yield p,(R*math.sin(a),.16,R*math.cos(a)),a,i
    else:
        for p in parts:
            if any(p['id'].startswith(k) for k in cfg['only']): yield p,(0,0,0),0,None
def render(root,exe,scene,out,posters):
    records={}
    for name,cfg in json.loads((root/'views.json').read_text('utf8')).items():
        w,h=cfg['size'];tx=cfg.get('target',[0,0,0]);items=list(expand(scene['parts'],cfg))
        buf=bytearray(struct.pack('<IIIfff',w,h,len(items),cfg.get('yaw',0),cfg.get('pitch',0),cfg['distance']))
        tex=[frame(p) for p in posters] if cfg.get('stage') else []
        buf.extend(struct.pack('<I',len(tex)));[buf.extend(t) for t in tex]
        for p,o,a,i in items:
            v=p['vertices'];n=len(v)//6;c,s=math.cos(a),math.sin(a);q=array('f');e=array('f')
            scr=p['id'] in('p_front','p_back');grad=p['id']=='z_face';back=p['id']=='p_back'
            m=S if p["id"][0:2]=="p_" else 1
            for k in range(n):
                x,y,z,nx,ny,nz=v[k*6:k*6+6]
                q.extend(((x*c+z*s)*m+o[0]-tx[0],y*m+o[1]-tx[1],(z*c-x*s)*m+o[2]-tx[2],nx*c+nz*s,ny,nz*c-nx*s))
                if scr: e.extend(((-x if back else x)/.594+.5,.5-(y-.605)/1.056))
                elif grad: e.extend((p['ao'][k],(y-1.84)*.62-x*.42+.02))
                else: e.extend((p['ao'][k],1))
            buf.extend(struct.pack('<III13f',n,len(p['indices']),i if scr else p['color'],-1 if scr else p['rough'],2 if grad else p['metal'],0,0,0,0,0,0,1,0,0,0,0))
            buf.extend(q.tobytes());buf.extend(e.tobytes());buf.extend(array('I',p['indices']).tobytes())
        rgba=subprocess.run([str(exe)],input=buf,stdout=subprocess.PIPE,check=True).stdout
        content=png(w,h,rgba);(out/(name+'.png')).write_bytes(content)
        records[name+'.png']=dict(sha256=digest(content),size=[w,h],renderer='engine/render.cpp')
    return records
