const EPS=0.005;
function settle(fn,win){let last=0;for(let t=0;t<win;t+=1/240)if(Math.abs(fn(t))>EPS)last=t;return +last.toFixed(3);}
const pre=(p,d,w,win)=>t=>t<=0||t>=win?0:Math.abs(p*Math.exp(-d*t)*Math.sin(w*t));
console.log('pre normal settle', settle(pre(0.38,3.6,11,1.15),1.2));
console.log('pre soft settle  ', settle(pre(0.58,1.85,10.2,2.45),2.5));
console.log('pre normal peak at', (0.38*Math.exp(-(Math.PI/22)*3.6)).toFixed(4));
const newf=(p,d,w,win)=>t=>t<=0||t>=win?0:p*Math.exp(-d*t)*Math.sin(w*t)**2;
console.log('new normal settle', settle(newf(0.38,4.4,11,0.857),0.9));
console.log('new soft settle  ', settle(newf(0.58,3,10.2,1.232),1.3));
console.log('new normal amp @0.6', newf(0.38,4.4,11,0.857)(0.6).toFixed(4),'@0.7',newf(0.38,4.4,11,0.857)(0.7).toFixed(4));
console.log('deg', (0.2109*180/Math.PI).toFixed(2),(0.3734*180/Math.PI).toFixed(2),(0.2273*180/Math.PI).toFixed(2),(0.4362*180/Math.PI).toFixed(2),(0.3362*180/Math.PI).toFixed(2),(0.5788*180/Math.PI).toFixed(2));
