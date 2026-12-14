// Hand-authored approximate clips for Shapel's existing nine-bone experimental rig.
// No external models or motion data; returns null for any incompatible model.
export function createHeroClips(THREE, model) {
  const bones=['leg_L','shin_L','leg_R','shin_R','arm_L','forearm_L','arm_R','forearm_R'];
  if (!bones.every(name => model.getObjectByName(name)?.isBone)) return null;
  const make=(name,times,angles)=>{
    const tracks=Object.entries(angles).map(([bone,values])=>{
      const quaternion=[];
      for (const angle of values) quaternion.push(Math.sin(angle/2),0,0,Math.cos(angle/2));
      return new THREE.QuaternionKeyframeTrack(bone+'.quaternion',times,quaternion);
    });
    return new THREE.AnimationClip(name,-1,tracks);
  };
  return {
    Idle:make('Idle',[0,1,2],{
      leg_L:[0,0,0],shin_L:[0,0,0],leg_R:[0,0,0],shin_R:[0,0,0],
      arm_L:[.025,-.025,.025],forearm_L:[.06,.08,.06],arm_R:[-.025,.025,-.025],forearm_R:[.06,.08,.06]}),
    Walk:make('Walk',[0,.23,.46,.69,.92],{
      leg_L:[.46,0,-.46,0,.46],shin_L:[.04,.22,.34,.04,.04],leg_R:[-.46,0,.46,0,-.46],shin_R:[.34,.04,.04,.22,.34],
      arm_L:[-.34,0,.34,0,-.34],forearm_L:[.13,.16,.20,.16,.13],arm_R:[.34,0,-.34,0,.34],forearm_R:[.20,.16,.13,.16,.20]}),
    Run:make('Run',[0,.16,.32,.48,.64],{
      leg_L:[.70,0,-.70,0,.70],shin_L:[.08,.38,.62,.12,.08],leg_R:[-.70,0,.70,0,-.70],shin_R:[.62,.12,.08,.38,.62],
      arm_L:[-.58,0,.58,0,-.58],forearm_L:[.35,.4,.42,.4,.35],arm_R:[.58,0,-.58,0,.58],forearm_R:[.42,.4,.35,.4,.42]}),
    Jump:make('Jump',[0,.18,.6,1.1],{
      leg_L:[0,.26,.15,0],shin_L:[0,.32,.18,0],leg_R:[0,-.18,-.1,0],shin_R:[0,.26,.2,0],
      arm_L:[0,-.52,-.38,0],forearm_L:[.06,.22,.15,.06],arm_R:[0,-.52,-.38,0],forearm_R:[.06,.22,.15,.06]})
  };
}
