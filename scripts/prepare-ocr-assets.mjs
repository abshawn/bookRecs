import { mkdirSync, copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
const dest = resolve('public/ocr');
mkdirSync(dest, { recursive: true });
const copy = (source, name) => copyFileSync(resolve(source), resolve(dest, name));
copy('node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js');
copy('node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt', 'worker.min.js.LICENSE.txt');
for (const name of ['tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm']) {
  copy('node_modules/tesseract.js-core/' + name, name);
}
copy('node_modules/tesseract.js-core/LICENSE', 'tesseract-core.LICENSE');
for (const lang of ['chi_sim', 'eng']) {
  copy('node_modules/@tesseract.js-data/' + lang + '/4.0.0_best_int/' + lang + '.traineddata.gz', lang + '.traineddata.gz');
}
console.log('OCR assets prepared for same-origin, on-demand local recognition.');
