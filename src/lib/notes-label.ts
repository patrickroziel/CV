export function notesLabel(category: string, language: string) {
  if (category === "Livre") return language === "en-US" || language === "en" ? "The Substance of a Life" : language === "pl" ? "Materia życia" : "La matière d’une vie";
  if (language === "pl") return ({
    "Réflexion humaine": "Refleksje o człowieku", Musique: "Muzyka", Essais: "Eseje",
    "Spiritualité": "Duchowość", Symbolisme: "Symbolika", Fictions: "Fikcja"
  } as Record<string,string>)[category] ?? category;
  return category === "Réflexion humaine" && language === "fr" ? "Réflexions humaines" : category;
}

export const polishMemoirIds: readonly string[] = [
  "883f3417-e81c-4909-8754-9a996b94cb43",
  "4d8afaca-a15f-4dd7-b5b8-61f4dcda3447",
  "b68c0fb8-7587-4590-b273-6e8dde141bdd",
  "bd82da90-a940-4a0b-ae6e-9203b124b6fd",
  "876e4e10-b8a7-4eaf-9d6c-3f9f0b20b36c",
  "fc80bdec-655d-423d-928d-33c674cab38e",
  "5248200a-a477-48cf-8fed-475fa4f04bce",
  "e40e042f-fcf5-4ff4-948f-5d1949891e8d",
  "a6e3d208-8f76-4cd7-9661-37dcdf85fd15",
  "e26e805d-ff72-4f82-a684-43da8a7f6df7",
  "a06e5c7f-4234-4dcf-9e45-19e1f06b39a2"
];
