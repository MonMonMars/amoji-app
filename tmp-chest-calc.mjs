const P=0.38, SP=0.58, W=11, SW=10.2;
function settle(P_,D,Wd,Wsec,EPS=0.005){let last=0,lastPitch=0;for(let t=0;t<Wsec;t+=1/240){const p=P_*Math.exp(-t*D)*Math.sin(t*Wd)**2;if(p>EPS){last=t;lastPitch=p;}}return {last:+last.toFixed(4),lastPitch:+lastPitch.toFixed(4),end:+((P_*Math.exp(-Wsec*D)*Math.sin(Wsec*Wd)**2)).toFixed(6)};}
function humps(P_,D,Wd,Wsec){const f=t=>P_*Math.exp(-t*D)*Math.sin(t*Wd)**2;let c=0,dt=1/240;let a=f(0),b=f(dt);for(let t=2*dt;t<=Wsec;t+=dt){const n=f(t);if(b>a&&b>=n&&b>1e-4)c++;a=b;b=n;}return c;}
function peak(P_,D,Wd,Wsec){let m=0,at=0;for(let t=0;t<Wsec;t+=1e-5){const p=P_*Math.exp(-t*D)*Math.sin(t*Wd)**2;if(p>m){m=p;at=t;}}return {peak:+m.toFixed(4),at:+at.toFixed(4)};}
console.log('NEW normal', peak(P,4.4,W,0.857), settle(P,4.4,W,0.857), 'humps',humps(P,4.4,W,0.857));
console.log('NEW soft  ', peak(SP,3.0,SW,1.232), settle(SP,3.0,SW,1.232), 'humps',humps(SP,3.0,SW,1.232));
console.log('J046 normal', peak(0.5,2.9,W,1.15), settle(0.5,2.9,W,1.15), 'humps',humps(0.5,2.9,W,1.15));
console.log('J046 soft  ', peak(0.72,1.45,SW,2.45), settle(0.72,1.45,SW,2.45), 'humps',humps(0.72,1.45,SW,2.45));
console.log('PRE normal signed peak', (0.38*Math.exp(-Math.PI/22*3.6)).toFixed(4));
console.log('PRE soft signed peak', (0.58*Math.exp(-(Math.PI/(2*10.2))*1.85)).toFixed(4));
console.log('end-of-window snap new normal', (P*Math.exp(-0.857*4.4)*Math.sin(0.857*11)**2).toExponential(2));
console.log('end soft', (SP*Math.exp(-1.232*3.0)*Math.sin(1.232*10.2)**2).toExponential(2));
console.log('amplitude @1.0 normal', 0, '@1.5 soft', 0);
for(const t of [0.08,0.1249,0.25,0.5,0.7,0.856]) console.log('n',t,(P*Math.exp(-t*4.4)*Math.sin(t*11)**2).toFixed(4));
