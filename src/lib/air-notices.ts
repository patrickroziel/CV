import { type MaybeLocalized } from "@/lib/i18n-content";

export const AIR_NOTICE_INTRO =
  "Témoignage personnel. Les faits relatés sont ceux que j’ai vécus ou perçus ; les personnes citées n’ont pas été sollicitées pour cette publication et disposent d’un droit de réponse, publié dans les mêmes conditions (voir en fin de texte).";

export const AIR_NOTICE_REPLY =
  "Droit de réponse. Toute personne ou entreprise citée dans ce texte peut demander une réponse, qui sera publiée dans les mêmes conditions et avec une visibilité équivalente. Les faits rapportés sont ceux que j’ai vécus ou perçus ; ils ne constituent pas des vérités générales sur les personnes mentionnées.";

const LEGACY_BOOK_NOTICE =
  "Je partage ici, au fil de leur écriture, les chapitres d’un livre en cours, à mi-chemin entre récit personnel et réflexion. Sans être une autobiographie, ce projet s’appuie sur mes expériences pour explorer, questionner et tenter de déchiffrer ce qu’est une vie.";

export const BOOK_NOTICE =
  "À mi-chemin entre récit personnel et réflexion, ce livre explore la vie à travers mes expériences, sans être une autobiographie. Je publie les chapitres au fil de l’écriture pour m’encourager à mener ce projet à son terme. Cette version provisoire peut évoluer et comporter des coquilles ou des incohérences. Vos remarques sont les bienvenues en commentaire.";

export const BOOK_NOTICE_LABEL: Record<Locale, string> = {
  fr: "Note de l’auteur · Livre en cours d’écriture",
  en: "Author’s note · Book in progress",
  pl: "Nota od autora · Książka w trakcie pisania",
  es: "Nota del autor · Libro en proceso de escritura",
};

// Replace the previously stored default, but respect chapter-specific editorial text.
function normalizedNotice(text: string) {
  return text.replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&rsquo;|&#8217;/g, "’").replace(/\s+/g, " ").trim();
}

export function airNoticeHtml(value: MaybeLocalized, fallback: string, locale: Locale = "fr") {
  const text = liftToLocalized(value)[locale]?.trim();
  const historicalBookNotices: Partial<Record<Locale, string>> = {
    en: "I share here, as they write, the chapters of an ongoing book, halfway between personal narrative and reflection. Without being an autobiography, this project relies on my experiences to explore, question and try to decipher what a life is.",
    pl: "W miarę pisania dzielę się tutaj kolejnymi rozdziałami powstającej książki, która łączy osobistą opowieść z refleksją. Choć nie jest autobiografią, wyrasta z moich doświadczeń. To od nich wychodzę, żeby zadawać pytania i próbować odczytać, czym jest ludzkie życie.",
  };
  if (fallback === BOOK_NOTICE && text && [translations[LEGACY_BOOK_NOTICE][locale], historicalBookNotices[locale]].some(previous => previous && normalizedNotice(text) === normalizedNotice(previous))) {
    return `<p>${translations[BOOK_NOTICE][locale]}</p>`;
  }
  return text || `<p>${translations[fallback]?.[locale] ?? fallback}</p>`;
}

import type { Locale } from "@/i18n/locales";
import { liftToLocalized } from "@/lib/i18n-content";

const translations: Record<string, Record<Locale, string>> = {
  [AIR_NOTICE_INTRO]: { fr: AIR_NOTICE_INTRO, en: "Personal account. The events described reflect my own experiences or perceptions. The individuals mentioned were not approached for comment before publication and have a right of reply, which will be published under the same conditions (see the end of the article).", es: "Testimonio personal. Los hechos descritos reflejan mis propias experiencias o percepciones. No se solicitó a las personas mencionadas que comentaran antes de la publicación y tienen derecho de réplica, que se publicará en las mismas condiciones (véase el final del artículo).", pl: "Relacja osobista. Opisane wydarzenia odzwierciedlają moje własne doświadczenia lub odczucia. Osoby wymienione w tekście nie zostały poproszone o komentarz przed publikacją i mają prawo do odpowiedzi, która zostanie opublikowana na tych samych warunkach (zob. koniec artykułu)." },
  [AIR_NOTICE_REPLY]: { fr: AIR_NOTICE_REPLY, en: "Right of reply. Any individual or company mentioned in this article may request to exercise their right of reply. Their response will be published under the same conditions and with equivalent visibility. The events described reflect my own experiences or perceptions; they do not constitute general truths about the individuals mentioned.", es: "Derecho de réplica. Toda persona o empresa mencionada en este artículo puede solicitar ejercer su derecho de réplica. Su respuesta se publicará en las mismas condiciones y con una visibilidad equivalente. Los hechos descritos reflejan mis propias experiencias o percepciones; no constituyen verdades generales sobre las personas mencionadas.", pl: "Prawo do odpowiedzi. Każda osoba lub firma wymieniona w tym artykule może wystąpić o skorzystanie z prawa do odpowiedzi. Odpowiedź zostanie opublikowana na tych samych warunkach i z równoważną widocznością. Opisane wydarzenia odzwierciedlają moje własne doświadczenia lub odczucia; nie stanowią ogólnych prawd o wymienionych osobach." },
  [LEGACY_BOOK_NOTICE]: { fr: LEGACY_BOOK_NOTICE, en: "I share here, as I write them, the chapters of a book in progress, halfway between personal narrative and reflection. While not an autobiography, this project draws on my experiences to explore, question and try to decipher what a life is.", es: "Comparto aquí, a medida que los escribo, los capítulos de un libro en curso, a medio camino entre el relato personal y la reflexión. Sin ser una autobiografía, este proyecto se basa en mis experiencias para explorar, cuestionar e intentar descifrar qué es una vida.", pl: "Dzielę się tutaj, w miarę ich pisania, rozdziałami powstającej książki, na pograniczu osobistej opowieści i refleksji. Choć nie jest to autobiografia, projekt opiera się na moich doświadczeniach, by badać, kwestionować i próbować rozszyfrować, czym jest życie." },
  [BOOK_NOTICE]: { fr: BOOK_NOTICE, en: "Halfway between personal narrative and reflection, this book explores life through my own experiences, without being an autobiography. I publish chapters as I write them to encourage myself to see this project through. This provisional version may change and contain typos or inconsistencies. Your feedback is welcome in the comments.", es: "A medio camino entre el relato personal y la reflexión, este libro explora la vida a través de mis experiencias, sin ser una autobiografía. Publico los capítulos a medida que los escribo para animarme a llevar este proyecto a término. Esta versión provisional puede cambiar y contener erratas o incoherencias. Sus observaciones son bienvenidas en los comentarios.", pl: "Na pograniczu osobistej opowieści i refleksji książka ta zgłębia życie poprzez moje doświadczenia, nie będąc autobiografią. Publikuję rozdziały w miarę ich pisania, aby motywować się do ukończenia projektu. Ta wstępna wersja może ulec zmianom i zawierać literówki lub niespójności. Zachęcam do dzielenia się uwagami w komentarzach." },
};

export function noticeDefaults(fallback: string) { return translations[fallback]; }
export function noticeEditorValue(value: MaybeLocalized, fallback: string) {
  return { fr: airNoticeHtml(value, fallback, "fr"), ...liftToLocalized(value) };
}
