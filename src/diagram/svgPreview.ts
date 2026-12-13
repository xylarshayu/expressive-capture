/**
 * Excalidraw 0.17 always adds a `style-fonts` block whose `src: url(...)`
 * declarations point at its web-hosted font assets. Capture previews must be
 * self-contained, so discard that one package-owned stylesheet before the SVG
 * crosses the native validation boundary. Text remains readable via the
 * fallback font family emitted on Excalidraw text nodes.
 */
const EXCALIDRAW_FONT_STYLE =
  /<style\b[^>]*\bclass\s*=\s*(?:"(?:[^"\s]+\s+)*style-fonts(?:\s+[^"\s]+)*"|'(?:[^'\s]+\s+)*style-fonts(?:\s+[^'\s]+)*')[^>]*>[\s\S]*?<\/style\s*>/gi;

export function stripExcalidrawFontStyles(svg: string): string {
  return svg.replace(EXCALIDRAW_FONT_STYLE, "");
}

const FONT_FAMILY_ATTRIBUTE = /\bfont-family=(?:"([^"]*)"|'([^']*)')/g;
const GENERIC_FAMILY = /(?:^|,)\s*(?:sans-serif|serif|monospace|cursive|fantasy|system-ui)\s*(?:,|$)/i;

/**
 * With the font stylesheet removed, a viewer has no Virgil or Cascadia and
 * would draw diagram text in its default face, usually a serif. Append a
 * generic family to each text node instead of embedding fonts, so the saved
 * preview stays small and self-contained.
 */
export function addGenericFontFallbacks(svg: string): string {
  return svg.replace(FONT_FAMILY_ATTRIBUTE, (match, doubleQuoted: string | undefined, singleQuoted: string | undefined) => {
    const families = doubleQuoted ?? singleQuoted ?? "";
    if (GENERIC_FAMILY.test(families)) return match;
    const generic = /^\s*["']?cascadia\b/i.test(families) ? "monospace" : "sans-serif";
    const quote = doubleQuoted === undefined ? "'" : '"';
    return `font-family=${quote}${families}, ${generic}${quote}`;
  });
}
