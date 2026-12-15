// Unified engine so scene objects and the Viggle splat renderer share Three.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VSplatLoader } from '@viggle/splat-engine-three';
window.THREE=THREE;
window.GLTFLoader=GLTFLoader;
window.ShapelSplats={VSplatLoader};
