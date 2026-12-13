// Simplified four-corner spring/damper response for the arcade vehicle.
// Positive compression means the body moves closer to the wheel.
const clampSuspension=(v,a,b)=>Math.max(a,Math.min(b,v));
export const DEFAULT_SUSPENSION_CONFIG=Object.freeze({
  sprungMass:1120, springRate:28500, damperRate:3100,
  wheelbase:2.55, trackWidth:1.48, cgHeight:0.52,
  maxCompression:0.075, maxDroop:0.045, bodyPitchScale:0.42, bodyRollScale:0.42
});
export function createSuspensionState(){
  return {compression:[0,0,0,0],velocity:[0,0,0,0],bodyHeave:0,bodyPitch:0,bodyRoll:0};
}
/**
 * Wheel order: front-left, front-right, rear-left, rear-right.
 * Accelerations are m/s²; this is a visual spring/damper approximation,
 * not a terrain-contact or rigid-body suspension solver.
 */
export function stepSuspension(previous,dt,longitudinalAccel,lateralAccel,config=DEFAULT_SUSPENSION_CONFIG){
  const state={...createSuspensionState(),...previous};
  const h=clampSuspension(Number.isFinite(dt)?dt:0,0,0.05);
  if(h===0)return state;
  const frontShare=clampSuspension(0.5-longitudinalAccel*config.cgHeight/(config.wheelbase*9.81),0.28,0.72);
  const rearShare=1-frontShare;
  const lateralShare=clampSuspension(lateralAccel*config.cgHeight/(config.trackWidth*9.81),-0.22,0.22);
  const cornerMass=config.sprungMass/4;
  const staticLoad=cornerMass*9.81;
  const targets=[
    staticLoad*(frontShare*2)*(1+lateralShare),
    staticLoad*(frontShare*2)*(1-lateralShare),
    staticLoad*(rearShare*2)*(1+lateralShare),
    staticLoad*(rearShare*2)*(1-lateralShare)
  ];
  const compression=[...state.compression],velocity=[...state.velocity];
  for(let i=0;i<4;i++){
    const springForce=targets[i]-staticLoad;
    const acceleration=(springForce-config.springRate*compression[i]-config.damperRate*velocity[i])/cornerMass;
    velocity[i]=clampSuspension(velocity[i]+acceleration*h,-1.8,1.8);
    compression[i]=clampSuspension(compression[i]+velocity[i]*h,-config.maxDroop,config.maxCompression);
    if((compression[i]===config.maxCompression&&velocity[i]>0)||(compression[i]===-config.maxDroop&&velocity[i]<0))velocity[i]=0;
  }
  const frontMean=(compression[0]+compression[1])/2;
  const rearMean=(compression[2]+compression[3])/2;
  const leftMean=(compression[0]+compression[2])/2;
  const rightMean=(compression[1]+compression[3])/2;
  const heave=compression.reduce((a,b)=>a+b,0)/4;
  return {
    compression,velocity,bodyHeave:heave,
    bodyPitch:clampSuspension((frontMean-rearMean)/config.wheelbase*config.bodyPitchScale,-0.045,0.045),
    bodyRoll:clampSuspension((rightMean-leftMean)/config.trackWidth*config.bodyRollScale,-0.045,0.045)
  };
}
