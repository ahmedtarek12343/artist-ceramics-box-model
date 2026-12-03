import sys, json, re, subprocess, numpy as np, soundfile as sf
D='/tmp/claude-0/-home-user-artist-ceramics-box-model/1825ccc6-9ca7-5777-938a-6e3292914ff7/scratchpad/tts/'
sys.path.insert(0,D)
from engines import *
SID=int(sys.argv[1]); BASE=float(sys.argv[2]); OUT=sys.argv[3]
old=json.load(open(D+'times_v3.json')); SS=old['sentences']; DUR=old['duration']
GROUPS=[[0,1],[2,3],[4,5],[6,7],[8,9],[10,11],[12,13],[14,15,16,17],[18],[19]]
NUM={'8':'eight','30':'thirty','9':'nine','1':'one'}
def norm(w):
    w=re.sub(r"[^a-z0-9']","",w.lower().replace('’',"'")); return NUM.get(w,w)
def words_of(text): return [x for x in (norm(w) for w in text.split()) if x]
def asr_words(a,sr):
    r=transcribe(a,sr); ws=[]; 
    for tok,ts in zip(r.tokens,r.timestamps):
        new=tok.startswith(' ') or tok.startswith('▁') or not ws
        t=tok.strip().strip('▁')
        if new: ws.append([t,ts])
        else: ws[-1][0]+=t
    ws=[[norm(w),t] for w,t in ws]; ws=[w for w in ws if w[0]]
    # "8 years" style digits are already mapped; split hyphen/merged tokens are rare
    return ws, r.text
def rms(a,sr,win=0.02):
    n=int(win*sr); k=len(a)//n; return np.sqrt(np.mean(a[:k*n].reshape(k,n)**2,axis=1)), n
def split_point(a,sr,t0,t1):
    e,n=rms(a,sr); i0=max(0,int(t0*sr/n)); i1=min(len(e)-4,max(i0+1,int(t1*sr/n)))
    best=min(range(i0,i1+1),key=lambda i: e[i:i+4].mean())
    return (best+2)*n
def atempo(a,sr,tempo):
    if abs(tempo-1)<0.012: return a
    sf.write(D+'_in.wav',a,sr)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',D+'_in.wav','-af',f'atempo={tempo:.4f}',D+'_out.wav'],check=True)
    b,_=sf.read(D+'_out.wav',dtype='float32'); return b
def gen_group(g, speed):
    text=' '.join(SS[i]['text'] for i in g)
    a,sr=st_say(text,SID,speed,14); a=a/ (np.max(np.abs(a))+1e-9)*0.8
    ws,heard=asr_words(a,sr)
    exp=[]; first=[]
    for i in g: first.append(len(exp)); exp+=words_of(SS[i]['text'])
    ok=[w for w,_ in ws]==exp
    cuts=[0]
    if ok:
        for j in range(1,len(g)):
            tw=ws[first[j]][1]; tp=ws[first[j]-1][1]
            cuts.append(split_point(a,sr,tp+0.12,tw+0.02))
    else:
        return None, heard
    cuts.append(len(a)); segs=[]
    for j,i in enumerate(g):
        seg=a[cuts[j]:cuts[j+1]]
        idx=np.where(np.abs(seg)>0.02)[0]; s0=max(0,idx[0]-int(0.015*sr)); s1=min(len(seg),idx[-1]+int(0.08*sr))
        off=(cuts[j]+s0)/sr
        n=len(words_of(SS[i]['text'])); wt=[max(0.0,ws[first[j]+k][1]-off) for k in range(n)]
        segs.append({'i':i,'a':seg[s0:s1],'wt':wt})
    return (segs,sr), heard
out=np.zeros(int((DUR+0.5)*44100),np.float32); res=[]; log=[]
for g in GROUPS:
    oldsum=sum(SS[i]['end']-SS[i]['start'] for i in g); speed=BASE; best=None
    for it in range(5):
        r,heard=gen_group(g,speed)
        if r is None: log.append(f'  ASR mismatch g{g} speed {speed:.2f}: {heard}'); speed*=1.02; continue
        segs,sr=r; newsum=sum(len(s['a'])/sr for s in segs); ratio=newsum/oldsum
        if best is None or abs(ratio-1)<abs(best[2]-1): best=(segs,sr,ratio,speed)
        if 0.95<ratio<1.04: break
        speed=min(1.5,max(0.8,speed*ratio**0.9))
    assert best, g
    segs,sr,ratio,speed=best
    for s in segs:
        i=s['i']; st=SS[i]['start']; d_old=SS[i]['end']-st; d_new=len(s['a'])/sr
        nxt=SS[i+1]['start'] if i+1<len(SS) else DUR-0.9
        slot=nxt-st-0.10
        target=min(max(d_new,0.92*d_old),min(1.07*d_old,slot))
        tempo=min(1.15,max(0.87,d_new/target))
        a=atempo(s['a'],sr,tempo); d=len(a)/sr
        fade=int(0.008*sr); a[:fade]*=np.linspace(0,1,fade); a[-fade:]*=np.linspace(1,0,fade)
        p=int(st*sr); out[p:p+len(a)]+=a
        wds=SS[i]['text'].split(); wt=[round(st+x/tempo,3) for x in s['wt']]
        res.append({'shot':SS[i].get('shot'),'text':SS[i]['text'],'start':st,'end':round(st+d,3),'words':[{'w':w,'t':t} for w,t in zip(wds,wt)]})
        log.append(f"S{i+1:02d} old {d_old:5.2f} new {d_new:5.2f} tempo {tempo:4.2f} -> {d:5.2f} slot {slot:5.2f} {'OVER' if d>slot+0.02 else ''} gspeed {speed:.2f}")
out=out[:int(DUR*44100)]
sf.write(D+OUT+'_raw.wav',out,44100)
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',D+OUT+'_raw.wav','-af','highpass=f=75,acompressor=threshold=-21dB:ratio=3:attack=4:release=90:makeup=1.5,equalizer=f=3200:t=q:w=1.2:g=1.5',D+OUT+'.wav'],check=True)
a,sr=sf.read(D+OUT+'.wav',dtype='float32'); a=a/np.max(np.abs(a))*0.89; sf.write(D+OUT+'.wav',a,sr)
json.dump({'duration':DUR,'sentences':res},open(D+OUT+'.json','w'),indent=1)
print('\n'.join(log))
ws,heard=asr_words(a,sr); exp=sum((words_of(s['text']) for s in SS),[])
print('FINAL ASR words match:',[w for w,_ in ws]==exp, len(ws),len(exp)); print(heard)
med,rng,sd=f0stats(a,sr); print(f'f0 {med:.0f}Hz range {rng:.1f}st')
