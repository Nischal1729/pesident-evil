import { execFileSync } from 'node:child_process';
/** Pictures in rows on one sheet (ImageMagick without fonts). */
export function sheet(files, out, cols = 4, w = 640) {
  const a = [];
  for (let i = 0; i < files.length; i += cols) a.push('(', ...files.slice(i, i + cols), '-resize', `${w}x`, '-bordercolor', 'black', '-border', '1', '+append', ')');
  try { execFileSync('magick', [...a, '-append', '-quality', '85', out]); } catch (e) { console.log('(no sheet: ' + String(e.stderr ?? e).slice(0, 200) + ')'); }
}
