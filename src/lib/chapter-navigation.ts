const labels = {
  fr: { sections: "Sections du chapitre", top: "Revenir au titre du chapitre", list: "Liste des chapitres", classification: "Classement du chapitre" },
  en: { sections: "Chapter sections", top: "Back to the chapter title", list: "Chapter list", classification: "Chapter classification" },
  pl: { sections: "Sekcje rozdziału", top: "Wróć do tytułu rozdziału", list: "Lista rozdziałów", classification: "Klasyfikacja rozdziału" },
  es: { sections: "Secciones del capítulo", top: "Volver al título del capítulo", list: "Lista de capítulos", classification: "Clasificación del capítulo" },
};

export function chapterNavigation(language: string) {
  const code = language.split("-")[0];
  return code === "en" || code === "pl" || code === "es" ? labels[code] : labels.fr;
}
