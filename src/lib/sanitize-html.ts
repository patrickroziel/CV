import {
  extractRichSpacing,
  isRichSpacingClass,
} from "@/lib/rich-spacing";
import { normalizeRichBody, restoreColorMarkers } from "@/lib/rich-format";
import { safeHref, safeImageSrc } from "@/lib/safe-href";

export type SanitizeHtmlOptions = {
  /**
   * Paste from Word / Notes / browser: drop external colors & sizes so text
   * uses the site theme. Manual toolbar color/size still allowed on commit
   * (fromPaste: false / omitted).
   */
  fromPaste?: boolean;
};

/**
 * Allow a small HTML subset for rich text fields:
 * b, strong, i, em, u, a, br, p, div, span, ul, ol, li, blockquote, img
 * style: font-weight, font-style, text-align, text-decoration
 *        + color / font-size only when NOT from paste (manual edit)
 * Never keeps font-family — site default font always wins.
 */
export function sanitizeBioHtml(
  input: string,
  options: SanitizeHtmlOptions = {}
): string {
  if (!input) return "";
  if (typeof document === "undefined") {
    // SSR / Node: strip tags that are clearly dangerous; full sanitize on client
    return input
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
      .replace(/on\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/javascript:/gi, "");
  }

  const fromPaste = Boolean(options.fromPaste);
  const template = document.createElement("template");
  template.innerHTML = input;
  const allowed = new Set([
    "B",
    "STRONG",
    "I",
    "EM",
    "BR",
    "P",
    "SPAN",
    "DIV",
    "FONT", // legacy from execCommand foreColor / fontSize
    "U",
    "UL",
    "OL",
    "LI",
    "BLOCKQUOTE",
    "H2",
    "H3",
    "A",
    "IMG",
  ]);
  const allowedClasses = new Set([
    "rich-link-card",
    "rich-link-card-img",
    "rich-link-card-copy",
    "rich-link-card-eyebrow",
    "rich-link-card-host",
    "rich-link-card-category",
    "rich-link-card-title",
    "rich-link-card-desc",
    "rich-link-card-action",
    "ghost-link-card",
    "rich-gif",
    "air-part-title",
  ]);
  // Never font-family. Color/size only for manual editor commits.
  // line-height only when not paste (wrapper + editor) — Word line-heights stripped on paste.
  const styleProps = new Set([
    "font-weight",
    "font-style",
    "text-align",
    "text-decoration",
    ...(fromPaste ? [] : ["color", "font-size", "line-height"]),
  ]);

  const walk = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.TEXT_NODE) continue;
      if (child.nodeType !== Node.ELEMENT_NODE) {
        child.parentNode?.removeChild(child);
        continue;
      }
      const el = child as HTMLElement;

      // Normalize <font> from execCommand into <span style="...">
      // Never apply face/font-family. Skip color/size when fromPaste.
      if (el.tagName === "FONT") {
        const span = document.createElement("span");
        const color = el.getAttribute("color");
        const size = el.getAttribute("size");
        const styles: string[] = [];
        if (color && !fromPaste) styles.push(`color: ${color}`);
        if (size && !fromPaste) {
          // HTML font size 1–7 → approx rem
          const map: Record<string, string> = {
            "1": "0.75rem",
            "2": "0.875rem",
            "3": "1rem",
            "4": "1.125rem",
            "5": "1.35rem",
            "6": "1.6rem",
            "7": "2rem",
          };
          styles.push(`font-size: ${map[size] || "1rem"}`);
        }
        if (styles.length) span.setAttribute("style", styles.join("; "));
        while (el.firstChild) span.appendChild(el.firstChild);
        el.parentNode?.replaceChild(span, el);
        walk(span);
        continue;
      }

      if (!allowed.has(el.tagName)) {
        while (el.firstChild) {
          el.parentNode?.insertBefore(el.firstChild, el);
        }
        el.parentNode?.removeChild(el);
        continue;
      }

      const attrs = Array.from(el.attributes);
      for (const attr of attrs) {
        const name = attr.name.toLowerCase();
        if (name === "style") {
          const cleaned: string[] = [];
          for (const part of el.style.cssText.split(";")) {
            const [rawKey, ...rest] = part.split(":");
            if (!rawKey || rest.length === 0) continue;
            const key = rawKey.trim().toLowerCase();
            const val = rest.join(":").trim();
            if (!styleProps.has(key) || !val) continue;
            if (key === "text-decoration" && val.toLowerCase() !== "underline") continue;
            if (/url\s*\(|expression\s*\(|javascript:/i.test(val)) continue;
            cleaned.push(`${key}: ${val}`);
          }
          if (cleaned.length) el.setAttribute("style", cleaned.join("; "));
          else el.removeAttribute("style");
        } else if (name === "class") {
          // Only density / line-height markers — never external font classes
          const kept = attr.value
            .split(/\s+/)
            .filter(
              (t) =>
                isRichSpacingClass(t) || t === "rich-lh" || allowedClasses.has(t)
            );
          if (kept.length) el.setAttribute("class", kept.join(" "));
          else el.removeAttribute("class");
        } else if (name === "data-rich-lh") {
          if (fromPaste) {
            el.removeAttribute("data-rich-lh");
          } else {
            const n = Number(String(attr.value).replace(",", "."));
            if (Number.isFinite(n) && n >= 1 && n <= 2.5) {
              el.setAttribute("data-rich-lh", String(Math.round(n * 100) / 100));
            } else {
              el.removeAttribute("data-rich-lh");
            }
          }
        } else if (name === "data-rich-color") {
          // Intentional colour from the editor toolbar — always keep
          const c = attr.value?.trim();
          if (c && !fromPaste) {
            el.setAttribute("data-rich-color", c);
            // Mirror onto style so public render never loses it
            if (!el.style.color) el.style.color = c;
          } else if (fromPaste) {
            el.removeAttribute("data-rich-color");
          }
        } else if (name === "color" && !fromPaste && el.tagName === "FONT") {
          // handled above when converting FONT
          el.removeAttribute(attr.name);
        } else if (name === "id" && (el.tagName === "H2" || el.tagName === "H3") && /^part-\d+-air-body-[A-Za-z0-9-]{8,80}$/.test(attr.value)) {
          el.setAttribute("id", attr.value);
        } else if (name === "href" && el.tagName === "A") {
          const href = safeHref(attr.value);
          if (href) el.setAttribute("href", href);
          else el.removeAttribute(attr.name);
        } else if (name === "src" && el.tagName === "IMG") {
          const src = safeImageSrc(attr.value);
          if (src && (el.classList.contains("rich-link-card-img") || el.classList.contains("rich-gif"))) {
            el.setAttribute("src", src);
          } else {
            el.removeAttribute(attr.name);
          }
        } else if (name === "alt" && el.tagName === "IMG") {
          el.setAttribute("alt", attr.value.replace(/[<>]/g, "").slice(0, 180));
        } else {
          // Drop face, color, size attrs, other data-*, etc.
          el.removeAttribute(attr.name);
        }
      }
      if (el.tagName === "A") {
        const href = el.getAttribute("href");
        if (!href) {
          const holder = document.createElement("span");
          while (el.firstChild) holder.appendChild(el.firstChild);
          el.replaceWith(holder);
          walk(holder);
          while (holder.firstChild) holder.parentNode?.insertBefore(holder.firstChild, holder);
          holder.remove();
          continue;
        }
        if (/^https?:\/\//i.test(href)) {
          el.setAttribute("target", "_blank");
          el.setAttribute("rel", "noopener noreferrer");
        }
      }
      if (el.tagName === "IMG" && !el.getAttribute("src")) {
        el.remove();
        continue;
      }
      if (el.classList.contains("rich-link-card") || el.classList.contains("rich-gif")) {
        el.setAttribute("contenteditable", "false");
      }
      // If we kept data-rich-color, ensure style.color exists after style cleanup
      const marker = el.getAttribute("data-rich-color");
      if (marker && !fromPaste) {
        el.style.color = marker;
      }
      walk(el);
    }
  };

  walk(template.content);
  // Final pass: re-sync colour markers ↔ style
  return fromPaste
    ? template.innerHTML
    : restoreColorMarkers(template.innerHTML);
}

/** True if the string looks like HTML markup (not plain text) */
export function looksLikeHtml(value: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}

function isDarkInk(value: string): boolean {
  const v = value.trim().toLowerCase();
  if (v === "black" || v === "#000" || v === "#000000" || v === "#111" || v === "#111111") return true;
  const hex = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hex) {
    const full = hex[1].length === 3 ? hex[1].split("").map((c) => c + c).join("") : hex[1];
    const channels = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
    return channels.every((n) => n < 55);
  }
  const rgb = v.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/);
  if (!rgb) return false;
  return [1, 2, 3].every((i) => Number(rgb[i]) < 55);
}

function isDefaultFourteen(value: string): boolean {
  const v = value.trim().toLowerCase().replace(/\s+/g, "");
  return v === "14px" || v === "0.875rem" || v === "0.875em";
}

/** The old editor default was 14px. Pasted and stored text should inherit 12px. */
export function stripDefaultFontSize(root: ParentNode) {
  root.querySelectorAll<HTMLElement>("[style]").forEach((el) => {
    if (!el.style.fontSize || !isDefaultFourteen(el.style.fontSize)) return;
    el.style.removeProperty("font-size");
    if (!el.getAttribute("style")?.trim()) el.removeAttribute("style");
  });
}

/** Drop leftover black ink so the dark editor stays readable. */
function stripDarkInk(html: string): string {
  if (!html || typeof document === "undefined") return html;
  const root = document.createElement("div");
  root.innerHTML = html;
  root.querySelectorAll<HTMLElement>("[style], [data-rich-color]").forEach((el) => {
    const marker = el.getAttribute("data-rich-color");
    if (marker && isDarkInk(marker)) el.removeAttribute("data-rich-color");
    if (el.style.color && isDarkInk(el.style.color)) el.style.removeProperty("color");
    if (el.style.fontSize && isDefaultFourteen(el.style.fontSize)) el.style.removeProperty("font-size");
    if (!el.getAttribute("style")?.trim()) el.removeAttribute("style");
  });
  return root.innerHTML;
}

/**
 * Prepare stored content for a contentEditable surface.
 * Plain text with newlines / list markers becomes structured HTML so
 * legacy fields keep their layout when opened in the rich editor.
 */
export function toEditableHtml(value: string): string {
  if (!value) return "";
  if (looksLikeHtml(value)) {
    // Line-height wrapper lives on the editor chrome / public container, not inside body
    const { body } = extractRichSpacing(value);
    // Normalize to a single homogeneous tree, then sanitize (keeps colours)
    const flat = normalizeRichBody(body || value);
    return stripDarkInk(sanitizeBioHtml(flat));
  }
  // Defer plain→HTML conversion to clipboard helper only when structure is present
  if (/[\n\r]/.test(value) || /^\s*(?:[•●○▪\-–—*]|(\d+[\.\)]))\s+/m.test(value)) {
    // Lazy import avoided: simple conversion here keeps sanitize-html free of clipboard deps
    return value
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .split(/\n{2,}/)
      .map((block) => {
        const lines = block.split("\n");
        const isList = lines.every(
          (ln) =>
            !ln.trim() ||
            /^\s*(?:[•●○▪\-–—*]|(\d+[\.\)]))\s+/.test(ln)
        );
        if (isList && lines.some((ln) => ln.trim())) {
          const ordered = lines.some((ln) => /^\s*\d+[\.\)]\s+/.test(ln));
          const tag = ordered ? "ol" : "ul";
          const items = lines
            .filter((ln) => ln.trim())
            .map((ln) => {
              const body = ln
                .replace(
                  /^\s*(?:[•●○▪\-–—*]|(\d+[\.\)]))\s+/,
                  ""
                )
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;");
              return `<li>${body}</li>`;
            })
            .join("");
          return `<${tag}>${items}</${tag}>`;
        }
        const inner = lines
          .map((ln) =>
            ln
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;")
          )
          .join("<br>");
        return `<p>${inner}</p>`;
      })
      .join("");
  }
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Strip tags for plain-text contexts (CV print, aria, filenames, etc.) */
export function stripHtml(input: string): string {
  if (!input) return "";
  if (typeof document === "undefined") {
    return input
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
      .replace(/<li[^>]*>/gi, "• ")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&#(?:160|xA0);/gi, " ")
      .replace(/\u00a0/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim();
  }
  const div = document.createElement("div");
  div.innerHTML = sanitizeBioHtml(input);
  div.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
  div.querySelectorAll("li").forEach((li) => {
    li.prepend("• ");
    li.append("\n");
  });
  div.querySelectorAll("p, div").forEach((block) => {
    block.append("\n");
  });
  return (div.textContent || "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}
