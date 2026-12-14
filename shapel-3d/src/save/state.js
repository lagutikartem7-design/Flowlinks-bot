export const defaultState=()=>({stage:0,friendship:0,introChoice:null,rep:0,money:20,inventory:[],choice:null,side:0,secret:false,ending:null,x:-4,z:15,carX:-13,carZ:5,carYaw:0,driving:false,delivery:0,date:0,owned:[],coffeeCount:0});

// Keep the original v1 schema and bounds, so existing saves remain compatible.
export function decodeSave(raw, clamp) {
  try {
    const value = JSON.parse(raw);
    if (!value || !Number.isInteger(value.stage) || value.stage < 0 || value.stage > 7 ||
        !Array.isArray(value.inventory) || !Number.isFinite(value.x) || !Number.isFinite(value.z)) return null;
    return {...defaultState(), ...value, owned: Array.isArray(value.owned) ? value.owned.filter(x => x === 'Куртка района' || x === 'Кроссовки') : [], coffeeCount: Number.isSafeInteger(value.coffeeCount) && value.coffeeCount >= 0 ? value.coffeeCount : 0, friendship: Number.isFinite(value.friendship) ? Math.max(-1, Math.min(1, value.friendship)) : 0, introChoice: ['support','brag','listen','delegate'].includes(value.introChoice) ? value.introChoice : null, x: clamp(value.x, -33, 33), z: clamp(value.z, -32, 32)};
  } catch (_) { return null; }
}
