import numpy as np, soundfile as sf, sherpa_onnx
M='/tmp/claude-0/-home-user-artist-ceramics-box-model/1825ccc6-9ca7-5777-938a-6e3292914ff7/scratchpad/models/'
T='/tmp/claude-0/-home-user-artist-ceramics-box-model/1825ccc6-9ca7-5777-938a-6e3292914ff7/scratchpad/tts/'
_c={}
def supertonic():
    if 'st' not in _c:
        d=M+'sherpa-onnx-supertonic-3-tts-int8-2026-05-11/'
        cfg=sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(supertonic=sherpa_onnx.OfflineTtsSupertonicModelConfig(duration_predictor=d+'duration_predictor.int8.onnx',text_encoder=d+'text_encoder.int8.onnx',vector_estimator=d+'vector_estimator.int8.onnx',vocoder=d+'vocoder.int8.onnx',tts_json=d+'tts.json',unicode_indexer=d+'unicode_indexer.bin',voice_style=d+'voice.bin'),num_threads=4,provider='cpu'))
        assert cfg.validate(); _c['st']=sherpa_onnx.OfflineTts(cfg)
    return _c['st']
def st_say(text,sid,speed=1.05,steps=12):
    g=sherpa_onnx.GenerationConfig(); g.sid=sid; g.num_steps=steps; g.speed=speed; g.extra['lang']='en'
    a=supertonic().generate(text,g); return np.asarray(a.samples,np.float32),a.sample_rate
def pocket():
    if 'pk' not in _c:
        d=M+'sherpa-onnx-pocket-tts-int8-2026-01-26/'
        cfg=sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(pocket=sherpa_onnx.OfflineTtsPocketModelConfig(lm_flow=d+'lm_flow.int8.onnx',lm_main=d+'lm_main.int8.onnx',encoder=d+'encoder.onnx',decoder=d+'decoder.int8.onnx',text_conditioner=d+'text_conditioner.onnx',vocab_json=d+'vocab.json',token_scores_json=d+'token_scores.json'),num_threads=4,provider='cpu'))
        assert cfg.validate(); _c['pk']=sherpa_onnx.OfflineTts(cfg)
    return _c['pk']
def pk_say(text,ref,steps=10):
    r,sr=sf.read(ref,dtype='float32')
    if r.ndim>1: r=r[:,0]
    g=sherpa_onnx.GenerationConfig(); g.reference_audio=r; g.reference_sample_rate=sr; g.num_steps=steps
    a=pocket().generate(text,g); return np.asarray(a.samples,np.float32),a.sample_rate
def kokoro_say(text,voice,speed=1.1):
    if 'kk' not in _c:
        from kokoro_onnx import Kokoro
        _c['kk']=Kokoro(T+'kokoro-v1.0.onnx',T+'voices-v1.0.bin')
    a,sr=_c['kk'].create(text,voice=voice,speed=speed,lang='en-us'); return np.asarray(a,np.float32),sr
def asr():
    if 'asr' not in _c:
        d=M+'sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8/'
        _c['asr']=sherpa_onnx.OfflineRecognizer.from_transducer(encoder=d+'encoder.int8.onnx',decoder=d+'decoder.int8.onnx',joiner=d+'joiner.int8.onnx',tokens=d+'tokens.txt',num_threads=4,model_type='nemo_transducer')
    return _c['asr']
def resample(a,sr,to):
    if sr==to: return a
    n=int(len(a)*to/sr); return np.interp(np.linspace(0,len(a)-1,n),np.arange(len(a)),a).astype(np.float32)
def transcribe(a,sr):
    r=asr(); s=r.create_stream(); s.accept_waveform(16000,resample(a,sr,16000)); r.decode_stream(s)
    return s.result
def f0stats(a,sr):
    # autocorrelation pitch on 40 ms frames
    a=resample(a,sr,16000); sr=16000; w=int(0.04*sr); h=int(0.01*sr); f=[]
    for i in range(0,len(a)-w,h):
        x=a[i:i+w]; 
        if np.sqrt(np.mean(x*x))<0.02: continue
        x=x-x.mean(); c=np.correlate(x,x,'full')[w-1:]; c/=c[0]+1e-9
        lo,hi=sr//400,sr//60; k=lo+np.argmax(c[lo:hi])
        if c[k]>0.45: f.append(sr/k)
    f=np.array(f)
    if len(f)<5: return 0,0,0
    st=12*np.log2(f/np.median(f)); 
    return float(np.median(f)), float(np.percentile(st,95)-np.percentile(st,5)), float(np.std(st))
def trim(a,sr,thr=0.012):
    idx=np.where(np.abs(a)>thr*np.max(np.abs(a))/0.5)[0]
    if len(idx)==0: return a
    return a[max(0,idx[0]-int(0.02*sr)):min(len(a),idx[-1]+int(0.07*sr))]
