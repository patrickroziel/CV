import test from "node:test";
import assert from "node:assert/strict";
import { DomUtils, parseDocument } from "htmlparser2";
import { articleBodyId, prepareArticleParts } from "../src/lib/article-parts";
import { publicationExcerpt } from "../src/lib/publication-excerpt";
import { publicRichText } from "../src/lib/public-rich-text";

test("cards and readers agree on localized titles, legacy fragments and nested ranks", () => {
  const src = '<h2></h2><h2>Un <em>choix</em><br>à faire &amp; à vivre</h2><p>Texte</p>' +
    '<h3>Un détail</h3><p>Suite</p><p>[[MEDIA:media_split]]</p><h2 id="part-custom">الطريق</h2>';
  for (const section of ["air", "notes"] as const) {
    const body = articleBodyId(section, "post-id");
    const reader = prepareArticleParts(src, body);
    const card = prepareArticleParts(src, body, true);
    assert.deepEqual(card.parts, reader.parts);
    assert.deepEqual(reader.parts, [
      { id: `part-1-${body}`, label: "Un choix à faire & à vivre", number: "01" },
      { id: "part-custom", label: "الطريق", number: "02" },
    ]);
    const rendered = parseDocument(publicRichText(reader.html));
    const headings = DomUtils.findAll(el => el.attribs["data-section-number"] !== undefined, rendered.children);
    assert.deepEqual(headings.map(el => el.attribs["data-section-number"]), ["01", "01.1", "02"]);
    assert.equal(DomUtils.getElementsByClassName("section-badge", rendered.children).length, 3);
    assert.doesNotMatch(card.html, / id=/);
  }
  assert.equal(prepareArticleParts("<h3>章節</h3><p>內容</p>", "body").parts[0]?.number, "01");
});

test("a rich excerpt preserves blocks, quotations, links, lists and authored line breaks", () => {
  const source = '<p>Ouverture<br>suite.</p><blockquote><em>Citation</em></blockquote>' +
    '<h2>Un titre</h2><ol><li><strong>Premier</strong> <a href="/notes/test">lien</a>.</li><li>Suite.</li></ol>';
  const { html } = prepareArticleParts(source, "body", true);
  const excerpt = publicationExcerpt(html, 300);
  assert.equal(excerpt.hasMore, false);
  assert.match(publicRichText(excerpt.html), /<p>Ouverture<br>suite\.<\/p><blockquote><em>Citation<\/em><\/blockquote>/);
  assert.match(excerpt.html, /<ol><li><strong>Premier<\/strong> <a href="\/notes\/test">lien<\/a>\.<\/li>/);
  assert.equal(publicationExcerpt("Première ligne\nDeuxième ligne\n\nAutre paragraphe", 200).html, "<p>Première ligne<br>Deuxième ligne</p><p>Autre paragraphe</p>");
});

test("an excerpt never ends at a heading across wrappers, empty blocks or media markers", () => {
  const source = "<div><p>Une ouverture.</p><section><h2>Un intertitre</h2><h3>Précision</h3>" +
    "<p>[[MEDIA:media_exemple]]</p><p><br></p><p>Quelques mots de la section suivante.</p></section></div>";
  for (let limit = 1; limit <= 90; limit++) {
    const { html } = publicationExcerpt(source, limit);
    const text = DomUtils.innerText(parseDocument(html).children).replace(/…$/, "").trim();
    assert.doesNotMatch(text, /intertitre$|Précision$|\[\[/);
    if (html.includes("<h2>")) assert.match(text, /Quelques/);
  }
  assert.equal(publicationExcerpt("<p>Ouverture.</p><div><h2>Fin</h2><p><br></p></div>", 200).html, "<p>Ouverture.</p>");
  assert.equal(publicationExcerpt("<h2>Sans texte</h2>", 150).html, "");
  const referenceOnly = '<p>Ouverture.</p><h2>Suite</h2><p>À lire aussi : <a href="/notes/test">Référence</a></p>';
  assert.equal(publicationExcerpt(referenceOnly, 200).html, "<p>Ouverture.</p>");
});

test("opening titles stay whole, even when long, and unspaced languages keep readable prose", () => {
  const title = "Un sous-titre long ".repeat(24).trim();
  const chapter = prepareArticleParts(`<h2>${title}</h2><p>Voici les premiers mots de cette partie.</p>`, "body", true);
  assert.ok(publicationExcerpt(chapter.html, 18).html.includes(title));
  for (const body of ["日本語の文章です。".repeat(20), "ภาษาไทยทดสอบ".repeat(20), "طريق طويل إلى المنزل ".repeat(9)]) {
    const { html, hasMore } = publicationExcerpt(`<h2>01</h2><p>${body}</p>`, 40);
    assert.ok(hasMore);
    assert.match(html, /<\/h2><p>[^<]+(?:…|。)<\/p>$/);
    assert.ok(!html.includes("\uFFFD"));
  }
});

test("memoir conclusions use a single heading and agree in card and reader", () => {
  for (const label of ["Conclusion", "Zakończenie", "Podsumowanie"]) {
    const source = `<h2>Ouverture</h2><h3>Détail</h3><p>Texte</p><h2>${label}</h2><h3>Un <em>titre</em></h3><p>Conclusion intégrale.</p>`;
    const body = articleBodyId("notes", "memoir");
    const reader = prepareArticleParts(source, body, false, true);
    const card = prepareArticleParts(source, body, true, true);
    assert.deepEqual(card.parts, reader.parts);
    assert.equal(reader.parts[1]?.label, label+" – Un titre");
    assert.equal(reader.parts[1]?.number, "02");
    assert.match(reader.html, /<em>titre<\/em>/);
    assert.match(reader.html, /Conclusion intégrale/);
    assert.doesNotMatch(reader.html, /data-section-number="02\.1"/);
    assert.match(reader.html, /data-section-number="01\.1"/);
    assert.match(prepareArticleParts(source,body).html, /data-section-number="02\.1"/);
  }
});
