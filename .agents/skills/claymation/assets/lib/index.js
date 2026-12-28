// claymation as a library: everything in one import.
//
//   import { createStage, text, piece, sd, op } from 'claymation';
//
// Or take only the part you need: claymation/kit (shapes, sculpting, clay, set, clock), claymation/text
// (letters and logos), claymation/post (the lens), claymation/stage (createStage), claymation/mount
// (mountStage for a web page) and claymation/export (GLB and OBJ).

export * from './claykit.js';
export * from './claytext.js';
export * from './claydoodle.js';
export { STICKERS, fitting } from './claystickers.js';
export { alive, ACTS } from './clayalive.js';
export { clayLens } from './claypost.js';
export { createStage, DEFAULT_META } from './claystage.js';
export { toGLB, toOBJ, sampleMotion } from './clayexport.js';
export { mountStage } from '../stage/stage.js';
