import { CITY_MAP_VERSION, CITY_BOUNDS } from '../world/city-map.js';
export const defaultState=()=>({stage:0,friendship:0,introChoice:null,rep:0,money:20,inventory:[],choice:null,side:0,secret:false,ending:null,x:-4,z:15,carX:-13,carZ:5,carYaw:0,driving:false,delivery:0,deliveryRemaining:null,date:0,owned:[],coffeeCount:0,workCount:0,workTotal:0,rainEnabled:false,mapVersion:CITY_MAP_VERSION,introSeen:false,phoneReply:null,place:'street',homeX:-3,homeZ:-1.2,newOpening:false,openingComplete:false});

// Keep the original v1 schema and bounds, so existing saves remain compatible.
export function decodeSave(raw, clamp) {
  try {
    const value = JSON.parse(raw);
    if (!value || !Number.isInteger(value.stage) || value.stage < 0 || value.stage > 7 ||
        !Array.isArray(value.inventory) || !Number.isFinite(value.x) || !Number.isFinite(value.z)) return null;
    return {...defaultState(), ...value, place:value.place==='home'&&value.stage===0?'home':'street',homeX:Number.isFinite(value.homeX)?clamp(value.homeX,-6.45,6.45):-3,homeZ:Number.isFinite(value.homeZ)?clamp(value.homeZ,-4.95,4.95):-1.2,newOpening:value.newOpening===true,openingComplete:value.openingComplete===true, introSeen: typeof value.introSeen === 'boolean' ? value.introSeen : true, phoneReply: ['ready','details','tease'].includes(value.phoneReply) ? value.phoneReply : null, mapVersion: value.mapVersion === CITY_MAP_VERSION ? CITY_MAP_VERSION : 1, workCount: Number.isInteger(value.workCount) ? Math.max(0, Math.min(3, value.workCount)) : 0, workTotal: Number.isSafeInteger(value.workTotal) && value.workTotal >= 0 ? value.workTotal : 0, rainEnabled: value.rainEnabled === true, owned: Array.isArray(value.owned) ? value.owned.filter(x => x === 'Куртка района' || x === 'Кроссовки') : [], coffeeCount: Number.isSafeInteger(value.coffeeCount) && value.coffeeCount >= 0 ? value.coffeeCount : 0, friendship: Number.isFinite(value.friendship) ? Math.max(-1, Math.min(1, value.friendship)) : 0, introChoice: ['support','brag','listen','delegate'].includes(value.introChoice) ? value.introChoice : null, x: clamp(value.x, -CITY_BOUNDS.pedestrianX, CITY_BOUNDS.pedestrianX), z: clamp(value.z, -CITY_BOUNDS.pedestrianZ, CITY_BOUNDS.pedestrianZ)};
  } catch (_) { return null; }
}
