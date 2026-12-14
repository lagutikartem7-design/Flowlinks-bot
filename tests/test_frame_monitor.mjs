import assert from 'node:assert/strict';
import {createFrameMonitor} from '../shapel-3d/src/systems/frame-monitor.js';
const m=createFrameMonitor(4);assert.equal(m.summary(),null);m.record(0,true);for(const t of [10,30,60,100])m.record(t,true);
let s=m.summary();assert.equal(s.count,4);assert.equal(s.meanMs,25);assert.equal(s.medianMs,20);assert.equal(s.p95Ms,40);assert.equal(s.fps,40);
m.record(150,true);s=m.summary();assert.equal(s.meanMs,35);assert.equal(s.p95Ms,50);
m.record(200,false);m.record(10000,true);assert.equal(m.summary().count,4,'pause gap excluded');m.record(20000,true);assert.equal(m.summary().count,4,'long suspend gap excluded');m.clear();assert.equal(m.summary(),null);console.log('PASS bounded frame diagnostics, percentiles, pause/resume and reset');
