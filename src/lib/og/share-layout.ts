const CHAR_WIDTH = 0.56;

function wrapWords(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }
    if (`${current} ${word}`.length <= maxChars) current = `${current} ${word}`;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function layoutShareText(title: string, subtitle: string, width: number, height: number, kicker = "") {
  const marginX = Math.round(Math.max(72, width * 0.075));
  const marginY = Math.round(Math.max(56, height * (height > width ? 0.08 : 0.11)));
  const innerW = Math.max(120, width - marginX * 2);
  const innerH = Math.max(80, height - marginY * 2);
  const titleText = title.replace(/\s+/g, " ").trim().toLocaleUpperCase("fr-FR") || "PATRICK ROZIEL";
  const subText = subtitle.replace(/\s+/g, " ").trim();
  const kickerText = kicker.replace(/\s+/g, " ").trim().toLocaleUpperCase("fr-FR");
  const tall = height > width;
  let titleSize = tall ? 112 : 84;
  const minTitle = tall ? 40 : 32;
  let subSize = Math.round(titleSize * 0.34);
  let gap = Math.round(titleSize * 0.28);
  const kickerSize = kickerText ? (tall ? 30 : 22) : 0;
  let titleLines = [titleText];
  let subLines: string[] = subText ? [subText] : [];

  for (let step = 0; step < 56; step += 1) {
    const titleChars = Math.max(4, Math.floor(innerW / (titleSize * CHAR_WIDTH)));
    const subChars = Math.max(8, Math.floor(innerW / Math.max(1, subSize * 0.48)));
    titleLines = wrapWords(titleText, titleChars).slice(0, 4);
    subLines = subText ? wrapWords(subText, subChars).slice(0, 3) : [];
    const titleTooWide = titleLines.some((line) => line.length * titleSize * CHAR_WIDTH > innerW);
    const subTooWide = subLines.some((line) => line.length * subSize * 0.48 > innerW);
    const kickerBlock = kickerText ? kickerSize + Math.round(titleSize * 0.28) : 0;
    const blockH =
      kickerBlock +
      titleLines.length * titleSize +
      Math.max(0, titleLines.length - 1) * titleSize * 0.16 +
      (subLines.length ? gap + subLines.length * subSize * 1.25 : 0);
    if (!titleTooWide && !subTooWide && blockH <= innerH) break;
    if (subSize > 20 && (subTooWide || blockH > innerH)) {
      subSize -= 2;
      gap = Math.max(14, gap - 1);
      if (!titleTooWide) continue;
    }
    if (titleSize <= minTitle) break;
    titleSize -= 3;
    subSize = Math.max(18, Math.round(titleSize * 0.34));
    gap = Math.max(14, Math.round(titleSize * 0.26));
  }

  return { titleLines, subLines, titleSize, subSize, gap, marginX, marginY, innerW, innerH, kickerText, kickerSize };
}
