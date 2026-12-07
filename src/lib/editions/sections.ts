export type SectionKind = "home" | "work" | "notes" | "air" | "lights" | "book" | "ghost" | "projects" | "map" | "document" | "video" | "image";
export const art = {
  home: ["home","#090f17","#efd2a0"], work: ["forest","#0b1711","#dbb57c"], projects: ["forest","#0b1711","#dbb57c"],
  notes: ["water","#061c29","#9be0e6"], air: ["sky","#11192c","#d7ddfe"], lights: ["light","#19131a","#f2c583"],
  book: ["strings","#1b1716","#cfb58b"], ghost: ["strings","#101218","#cdb992"], map: ["home","#0d1b20","#b9ccbe"],
  document: ["water","#11212d","#c0d7e2"], video: ["light","#161924","#efcb8d"], image: ["water","#081923","#bedfe5"],
} as const;
export const sectionCopy = {
  home: { en:["Patrick Roziel","Film, motion & writing","Explore Patrick Roziel’s video work, personal essays, book and visual journal."], fr:["Patrick Roziel","Montage, motion design et écriture","Découvrez le portfolio vidéo, les réflexions personnelles, le livre et le journal visuel de Patrick Roziel."] },
  work: { en:["Patrick Roziel","Video Editor & Motion Designer","Watch Patrick Roziel’s showreel and explore his editing, motion design, experience and skills."],fr:["Patrick Roziel","Monteur vidéo & Motion Designer","Découvrez le showreel de Patrick Roziel, son travail de montage et de motion design, son parcours et ses compétences."] },
  notes: { en:["Notes","Essays, music & reflections","Patrick Roziel’s personal writing on music, belief and everyday life, alongside the chapters of his book."],fr:["Notes","Essais, musiques et réflexions","Les écrits de Patrick Roziel sur la musique, les croyances et la vie quotidienne, ainsi que les chapitres de son livre."] },
  air: { en:["Scope","Stories & analysis","Patrick Roziel looks at work, institutions and the way public narratives take shape."],fr:["Scope","Récits et décryptages","Patrick Roziel s’intéresse au travail, aux institutions et à la construction des discours publics."] },
  lights: { en:["Lights","A visual journal","Photographs, moving images, words and quotations from Patrick Roziel’s collections."],fr:["Lights","Un journal visuel","Images, vidéos, mots et citations réunis par Patrick Roziel."] },
  projects: { en:["Selected work","Editing & motion design","A selection of Patrick Roziel’s film edits, motion design and digital projects."],fr:["Projets","Montage et motion design","Une sélection de montages vidéo, de créations en motion design et de projets numériques de Patrick Roziel."] },
  map: { en:["Site map","Patrick Roziel","Explore all four sections of Patrick Roziel’s website."],fr:["Plan du site","Patrick Roziel","Parcourir les quatre univers du site de Patrick Roziel."] },
} as const;
