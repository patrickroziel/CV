import { type MaybeLocalized } from "@/lib/i18n-content";

export const AIR_NOTICE_INTRO =
  "Témoignage personnel. Les faits relatés sont ceux que j’ai vécus ou perçus ; les personnes citées n’ont pas été sollicitées pour cette publication et disposent d’un droit de réponse, publié dans les mêmes conditions (voir en fin de texte).";

export const AIR_NOTICE_REPLY =
  "Droit de réponse. Toute personne ou entreprise citée dans ce texte peut demander une réponse, qui sera publiée dans les mêmes conditions et avec une visibilité équivalente. Les faits rapportés sont ceux que j’ai vécus ou perçus ; ils ne constituent pas des vérités générales sur les personnes mentionnées.";

export const BOOK_NOTICE =
  "Je partage ici, au fil de leur écriture, les chapitres d’un livre en cours, à mi-chemin entre récit personnel et réflexion. Sans être une autobiographie, ce projet s’appuie sur mes expériences pour explorer, questionner et tenter de déchiffrer ce qu’est une vie.";

export function airNoticeHtml(value: MaybeLocalized, fallback: string, locale: Locale = "fr") {
  const text = liftToLocalized(value)[locale]?.trim();
  return text || `<p>${translations[fallback]?.[locale] ?? fallback}</p>`;
}

import type { Locale } from "@/i18n/locales";
import { liftToLocalized } from "@/lib/i18n-content";

const translations: Record<string, Record<Locale, string>> = {
  [AIR_NOTICE_INTRO]: { fr: AIR_NOTICE_INTRO, en: "Personal account. The events described reflect my own experiences or perceptions. The individuals mentioned were not approached for comment before publication and have a right of reply, which will be published under the same conditions (see the end of the article).", es: "Testimonio personal. Los hechos descritos reflejan mis propias experiencias o percepciones. No se solicitó a las personas mencionadas que comentaran antes de la publicación y tienen derecho de réplica, que se publicará en las mismas condiciones (véase el final del artículo).", pl: "Relacja osobista. Opisane wydarzenia odzwierciedlają moje własne doświadczenia lub odczucia. Osoby wymienione w tekście nie zostały poproszone o komentarz przed publikacją i mają prawo do odpowiedzi, która zostanie opublikowana na tych samych warunkach (zob. koniec artykułu)." },
  [AIR_NOTICE_REPLY]: { fr: AIR_NOTICE_REPLY, en: "Right of reply. Any individual or company mentioned in this article may request to exercise their right of reply. Their response will be published under the same conditions and with equivalent visibility. The events described reflect my own experiences or perceptions; they do not constitute general truths about the individuals mentioned.", es: "Derecho de réplica. Toda persona o empresa mencionada en este artículo puede solicitar ejercer su derecho de réplica. Su respuesta se publicará en las mismas condiciones y con una visibilidad equivalente. Los hechos descritos reflejan mis propias experiencias o percepciones; no constituyen verdades generales sobre las personas mencionadas.", pl: "Prawo do odpowiedzi. Każda osoba lub firma wymieniona w tym artykule może wystąpić o skorzystanie z prawa do odpowiedzi. Odpowiedź zostanie opublikowana na tych samych warunkach i z równoważną widocznością. Opisane wydarzenia odzwierciedlają moje własne doświadczenia lub odczucia; nie stanowią ogólnych prawd o wymienionych osobach." },
  [BOOK_NOTICE]: { fr: BOOK_NOTICE, en: "I share here, as I write them, the chapters of a book in progress, halfway between personal narrative and reflection. While not an autobiography, this project draws on my experiences to explore, question and try to decipher what a life is.", es: "Comparto aquí, a medida que los escribo, los capítulos de un libro en curso, a medio camino entre el relato personal y la reflexión. Sin ser una autobiografía, este proyecto se basa en mis experiencias para explorar, cuestionar e intentar descifrar qué es una vida.", pl: "Dzielę się tutaj, w miarę ich pisania, rozdziałami powstającej książki, na pograniczu osobistej opowieści i refleksji. Choć nie jest to autobiografia, projekt opiera się na moich doświadczeniach, by badać, kwestionować i próbować rozszyfrować, czym jest życie." },
};

export function noticeDefaults(fallback: string) { return translations[fallback]; }
export function noticeEditorValue(value: MaybeLocalized, fallback: string) {
  return { fr: airNoticeHtml(value, fallback, "fr"), ...liftToLocalized(value) };
}
