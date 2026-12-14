// Local, bounded requestAnimationFrame interval monitor. No device data is sent anywhere.
export function createFrameMonitor(capacity = 600) {
  const size=Number.isInteger(capacity)&&capacity>0?capacity:600;
  const samples=new Float64Array(size);let used=0,index=0,last=null;
  function record(timestamp,active) {
    if(!active||!Number.isFinite(timestamp)){last=null;return}
    if(last!==null){const delta=timestamp-last;if(delta>0&&delta<=2000){samples[index]=delta;index=(index+1)%size;used=Math.min(used+1,size)}}
    last=timestamp;
  }
  function summary() {
    if(!used)return null;
    const values=Array.from(samples.slice(0,used)).sort((a,b)=>a-b),sum=values.reduce((a,b)=>a+b,0);
    const quantile=p=>values[Math.max(0,Math.ceil(used*p)-1)];
    return {count:used,meanMs:sum/used,medianMs:quantile(.5),p95Ms:quantile(.95),fps:1000/(sum/used)};
  }
  function clear(){used=0;index=0;last=null}
  return {record,summary,clear};
}
