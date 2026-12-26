import { BAUER, DAME, KOENIG, LAEUFER, SPRINGER, TURM } from "./schach/stellung";

const SOCKEL = `<path d="M10.500 39.500v-2.500c0-2 1.500-3 3.500-3h17c2 0 3.500 1 3.500 3v2.500z"/>`;

/** Eigene Zeichnungen in einem Feld von 45 mal 45 */
const FORMEN: Record<number, string> = {
  [BAUER]: `<path d="M18 19.500h9c.3 6 2.500 10.500 6 14.500H12c3.500-4 5.700-8.500 6-14.500z"/><circle cx="22.500" cy="14" r="5.800"/>`,
  [SPRINGER]: `<path d="M15 34c-.5-6.500 5.500-9 6.500-14.500-2 2.300-4.500 2.800-6.500 3.500-1.600.6-2.600 2.600-4.600 2.200-2.200-.5-2.900-3-1.800-5 1.700-3 3.300-4.800 4-7.400.6-2.500 2.400-4.300 4.600-5.300l.6-3.800 3.700 3.200C30 8 34 17 32.500 34z"/><circle class="detail" cx="17.300" cy="14.300" r="1.100"/>`,
  [LAEUFER]: `<path d="M22.500 9.500c5.500 4 8.500 8.300 8.500 12.500 0 3.500-2 5.700-4 7l2 5H16l2-5c-2-1.300-4-3.500-4-7 0-4.200 3-8.500 8.500-12.500z"/><circle cx="22.500" cy="7.300" r="2.400"/><path class="detail" d="M22.500 16v8M18.700 19.500h7.600"/>`,
  [TURM]: `<path d="M12 8.500h5v3.200h3.200V8.500h4.600v3.200H28V8.500h5v7.200l-3.500 3.200L31 34H14l1.500-15.100-3.500-3.200z"/><path class="detail" d="M15.500 19h14"/>`,
  [DAME]: `<path d="M8.500 14l6.200 7.500L16.500 10l6 10.500 6-10.500 1.800 11.500 6.200-7.500L32 34H13z"/><circle cx="8.200" cy="12.300" r="2"/><circle cx="16.300" cy="8.300" r="2"/><circle cx="28.700" cy="8.300" r="2"/><circle cx="36.800" cy="12.300" r="2"/><path class="detail" d="M14 29.500h17"/>`,
  [KOENIG]: `<path d="M21 4h3v3.200h3.200v3H24v3.300h-3v-3.300h-3.200v-3H21z"/><path d="M22.500 13c2.600 0 4 2 4 4.300 5.800-2.600 10.300.2 9.900 5-.4 4.500-4 7.200-4.900 11.700h-18c-.9-4.500-4.500-7.200-4.900-11.700-.4-4.800 4.100-7.600 9.900-5 0-2.300 1.400-4.300 4-4.300z"/><path class="detail" d="M14 29.500h17M22.500 18v7"/>`,
};

export function figur(stein: number): string {
  return `<svg viewBox="0 0 45 45" class="figur ${stein > 0 ? "weiss" : "schwarz"}" aria-hidden="true">${SOCKEL}${FORMEN[Math.abs(stein)]}</svg>`;
}
