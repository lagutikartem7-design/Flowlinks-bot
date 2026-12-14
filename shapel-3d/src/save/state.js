export const defaultState=()=>({stage:0,friendship:0,introChoice:null,rep:0,money:20,inventory:[],choice:null,side:0,secret:false,ending:null,x:-4,z:15,carX:-13,carZ:5,carYaw:0,driving:false,delivery:0,date:0,owned:[],coffeeCount:0,workCount:0,workTotal:0,rainEnabled:false,mapVersion:2});

// Keep the original v1 schema and bounds, so existing saves remain compatible.
export function decodeSave(raw, clamp) {
  try {
    const value = JSON.parse(raw);
    if (!value || !Number.isInteger(value.stage) || value.stage < 0 || value.stage > 7 ||
        !Array.isArray(value.inventory) || !Number.isFinite(value.x) || !Number.isFinite(value.z)) return null;
    return {...defaultState(), ...value, mapVersion: value.mapVersion === 2 ? 2 : 1, workCount: Number.isInteger(value.workCount) ? Math.max(0, Math.min(3, value.workCount)) : 0, workTotal: Number.isSafeInteger(value.workTotal) && value.workTotal >= 0 ? value.workTotal : 0, rainEnabled: value.rainEnabled === true, owned: Array.isArray(value.owned) ? value.owned.filter(x => x === 'Куртка района' || x === 'Кроссовки') : [], coffeeCount: Number.isSafeInteger(value.coffeeCount) && value.coffeeCount >= 0 ? value.coffeeCount : 0, friendship: Number.isFinite(value.friendship) ? Math.max(-1, Math.min(1, value.friendship)) : 0, introChoice: ['support','brag','listen','delegate'].includes(value.introChoice) ? value.introChoice : null, x: clamp(value.x, -46, 46), z: clamp(value.z, -46, 46)};
  } catch (_) { return null; }
}
