// Style Registry — Filigrana gótica, Espinas cromadas, Red orgánica, Eclipse & Pluma afilada.
import { generateGothicFiligree, STYLE_GOTHIC_FILIGREE_META } from './gothic-filigree.js';
import { generateChromeThorns, STYLE_CHROME_THORNS_META } from './chrome-thorns.js';
import { generateSilkWeb, STYLE_SILK_WEB_META } from './silk-web.js';
import { generateEclipse, STYLE_ECLIPSE_META } from './eclipse.js';
import { generatePlume, STYLE_PLUME_META } from './plume.js';

export const STYLES = [
  { ...STYLE_GOTHIC_FILIGREE_META, generate: generateGothicFiligree },
  { ...STYLE_CHROME_THORNS_META, generate: generateChromeThorns },
  { ...STYLE_SILK_WEB_META, generate: generateSilkWeb },
  { ...STYLE_ECLIPSE_META, generate: generateEclipse },
  { ...STYLE_PLUME_META, generate: generatePlume },
];

export function getStyle(id) {
  return STYLES.find((s) => s.id === id) || STYLES[1];
}

export function generateArtwork(opts) {
  const style = getStyle(opts.styleId);
  return style.generate(opts);
}
