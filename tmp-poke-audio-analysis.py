import subprocess, sys, os, json, math
import numpy as np

DIR = r"D:/AI app development/amoji-app/apps/web/public/voice-clips/cma-reaction"
codes = [
 "CMA00318","CMA00453","CMA00454","CMA00455","CMA00456","CMA00457","CMA00458","CMA00459","CMA00460",
 "CMA00461","CMA00462","CMA00463","CMA00464","CMA00465","CMA00466","CMA00467","CMA00468",
 "CMA00470","CMA00471","CMA00472","CMA00473","CMA00474","CMA00475","CMA00476","CMA00477",
 "CMA00486","CMA00487","CMA00488","CMA00491","CMA00492","CMA00493","CMA00494","CMA00495",
 "CMA00498","CMA00505","CMA00506","CMA00507","CMA00508","CMA00509","CMA00510","CMA00511",
 "CMA00512","CMA00513","CMA00514","CMA00515","CMA00516","CMA00517","CMA00518","CMA00519",
 "CMA00520","CMA00521","CMA00522","CMA00523","CMA00524","CMA00525","CMA00526","CMA00527",
 "CMA00528","CMA00529","CMA00530","CMA00531","CMA00532","CMA00533","CMA00534","CMA00535",
 "CMA00537","CMA00538","CMA00539","CMA00540","CMA00542","CMA00543","CMA00544",
 "CMA00547","CMA00548","CMA00549","CMA00550","CMA00551","CMA00552","CMA00553","CMA00554","CMA00555",
 "CMA00560","CMA00561","CMA00565","CMA00566","CMA00642","CMA00645",
]
SR = 16000

def load(path):
    raw = subprocess.check_output([
        "ffmpeg","-v","error","-i",path,"-ac","1","-ar",str(SR),"-f","f32le","-"
    ])
    return np.frombuffer(raw, dtype=np.float32)

def f0_median(x, sr=SR):
    # frame based autocorrelation pitch, 40ms window, 20ms hop
    win = int(0.04*sr); hop = int(0.02*sr)
    if len(x) < win: return None
    f0s=[]
    for i in range(0, len(x)-win, hop):
        w = x[i:i+win].astype(np.float64)
        w = w - w.mean()
        if np.sqrt(np.mean(w*w)) < 0.01: continue
        ac = np.correlate(w,w,'full')[win-1:]
        # search 60..400 Hz
        lo=int(sr/400); hi=int(sr/60)
        if hi>=len(ac): hi=len(ac)-1
        seg=ac[lo:hi]
        if len(seg)==0: continue
        peak=int(np.argmax(seg))+lo
        if ac[peak] <= 0: continue
        f0=sr/peak
        if 60<=f0<=400: f0s.append(f0)
    if not f0s: return None
    return float(np.median(f0s))

def stats(path):
    x=load(path)
    n=len(x)
    if n==0: return None
    sr=SR
    rms=float(np.sqrt(np.mean(x*x)))
    peak=float(np.max(np.abs(x)))
    # spectral centroid
    spec=np.abs(np.fft.rfft(x*np.hanning(n)))
    freqs=np.fft.rfftfreq(n,1/sr)
    centroid=float((spec*freqs).sum()/spec.sum()) if spec.sum()>0 else 0
    f0=f0_median(x,sr)
    # silence ratio (frames below -50 dBFS RMS)
    win=int(0.02*sr)
    sil=0; frames=0
    for i in range(0,n-win,win):
        frames+=1
        r=np.sqrt(np.mean(x[i:i+win]**2))
        if r<10**(-50/20): sil+=1
    return dict(dur=n/sr, rms_db=20*math.log10(rms+1e-12), peak_db=20*math.log10(peak+1e-12),
                centroid=centroid, f0=f0, silence_ratio=sil/frames if frames else 0)

rows=[]
for code in codes:
    matches=[f for f in os.listdir(DIR) if f.startswith(code+"_")]
    if not matches:
        continue
    path=os.path.join(DIR,matches[0])
    s=stats(path)
    if s:
        s["code"]=code; s["file"]=matches[0]
        rows.append(s)

# sort by code
rows.sort(key=lambda r:r["code"])
print(f"{'code':10} {'dur':>5} {'rms':>6} {'peak':>6} {'cent':>6} {'f0':>5} {'sil%':>5}  file")
for r in rows:
    print(f"{r['code']:10} {r['dur']:5.2f} {r['rms_db']:6.1f} {r['peak_db']:6.1f} {r['centroid']:6.0f} "
          f"{(r['f0'] or 0):5.0f} {100*r['silence_ratio']:5.0f}  {r['file']}")
