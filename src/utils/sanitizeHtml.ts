import DOMPurify from "dompurify";

// Sanitize HTML produced by RichTextEditor (TipTap) before dangerouslySetInnerHTML -
// restreint aux balises que l'éditeur peut réellement produire (gras/italique/listes/liens).
export function sanitizeHtml(html?: string | null): string {
  if (!html) return "";
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["p", "br", "strong", "em", "b", "i", "u", "s", "ul", "ol", "li", "a"],
    ALLOWED_ATTR: ["href", "target", "rel"],
  });
}

// Texte brut à partir d'un champ rich text (RichTextEditor) - pour un aperçu/teaser où les
// balises ne doivent pas être affichées littéralement (ex. carte de liste tronquée sur 2 lignes).
export function stripHtml(html?: string | null): string {
  if (!html) return "";
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|li|h\d|div)>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s{2,}/g, " ")
    .trim();
}
