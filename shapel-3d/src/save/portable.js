import { decodeSave } from './state.js';
import { CITY_MAP_VERSION } from '../world/city-map.js';

export const PORTABLE_SAVE_FORMAT = 'shapel-3d-save';
export const PORTABLE_SAVE_VERSION = 1;
export const MAX_SAVE_BYTES = 128 * 1024;

// Import checks are intentionally stricter than the existing in-browser migration.
// Unknown fields are retained for old saves, but known fields must not be malformed.
export function parsePortableSave(text, clamp) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_SAVE_BYTES) throw new Error('Файл слишком большой или не является текстом');
  let parsed;
  try { parsed = JSON.parse(text); } catch (_) { throw new Error('Файл не является корректным JSON'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Неверный формат сохранения');
  let value=parsed;
  if (Object.hasOwn(parsed,'format') || Object.hasOwn(parsed,'version') || Object.hasOwn(parsed,'state')) {
    if (parsed.format !== PORTABLE_SAVE_FORMAT || parsed.version !== PORTABLE_SAVE_VERSION || !parsed.state || typeof parsed.state !== 'object' || Array.isArray(parsed.state)) throw new Error('Неизвестный формат или версия файла');
    value=parsed.state;
  }
  const optional=(name,check)=>{if(Object.hasOwn(value,name)&&!check(value[name]))throw new Error('Некорректное поле: '+name)};
  const finite=n=>typeof n==='number'&&Number.isFinite(n);
  const integer=(min,max)=>n=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  const range=(min,max)=>n=>finite(n)&&n>=min&&n<=max;
  const stringList=a=>Array.isArray(a)&&a.length<=4096&&a.every(v=>typeof v==='string'&&v.length<=200);
  if(!Number.isInteger(value.stage)||value.stage<0||value.stage>7||!stringList(value.inventory)||!finite(value.x)||!finite(value.z))throw new Error('В файле отсутствуют корректные данные игры');
  for(const field of ['x','z','carX','carZ','mashaX','mashaZ'])optional(field,range(-1000,1000));
  optional('carYaw',range(-10000,10000));
  optional('deliveryRemaining',v=>v===null||(finite(v)&&v>=0&&v<=45));
  for(const field of ['money','rep','workTotal','coffeeCount'])optional(field,integer(field==='rep'?-1000000:0,1000000000));
  for(const [field,max] of [['side',3],['date',3],['delivery',2],['workCount',3]])optional(field,integer(0,max));
  optional('place',v=>v==='home'||v==='street');for(const field of ['homeX','homeZ'])optional(field,range(-10,10));
  for(const field of ['secret','driving','rainEnabled','introSeen','newOpening','openingComplete'])optional(field,v=>typeof v==='boolean');
  optional('friendship',range(-1,1));
  optional('owned',stringList);
  for(const [field,allowed] of Object.entries({choice:[null,'team','solo'],ending:[null,'legend','scandal'],introChoice:[null,'support','brag','listen','delegate'],phoneReply:[null,'ready','details','tease']}))optional(field,v=>allowed.includes(v));
  optional('mapVersion',integer(1,CITY_MAP_VERSION));
  const result=decodeSave(JSON.stringify(value),clamp);
  if(!result)throw new Error('Сохранение несовместимо с этой версией игры');
  return result;
}

export function serializePortableSave(state,clamp) {
  const data=JSON.stringify({format:PORTABLE_SAVE_FORMAT,version:PORTABLE_SAVE_VERSION,state});
  parsePortableSave(data,clamp);
  return data;
}

// Backup must be committed before replacement. If backing up fails, never write
// the target. localStorage.setItem is atomic for a single key, not across keys.
export function replaceStoredSave(storage,key,backupKey,state) {
  const before=storage.getItem(key);
  if(before!==null)storage.setItem(backupKey,before);
  storage.setItem(key,JSON.stringify(state));
  return before!==null;
}
