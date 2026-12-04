/* Couleur, abréviation et pictogramme de chaque matière / épreuve (affichage uniquement).
   Les pictogrammes sont des tracés SVG 24×24 en trait (stroke = couleur du texte). */
var APPARENCE = {
  francais: { abrev: "Fr",  couleur: "#FF6B8B", icone: '<path d="M2 5h6a4 4 0 0 1 4 4v11a3 3 0 0 0-3-3H2z"/><path d="M22 5h-6a4 4 0 0 0-4 4v11a3 3 0 0 1 3-3h7z"/>' },
  maths:    { abrev: "Ma",  couleur: "#4DA3FF", icone: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 7.5h8"/><path d="M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>' },
  hg:       { abrev: "HG",  couleur: "#FFB547", icone: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z"/>' },
  emc:      { abrev: "EMC", couleur: "#C49BFF", icone: '<path d="M12 3v17M7 20h10M5 7h14"/><path d="M5 7l-3 6a3 3 0 0 0 6 0z"/><path d="M19 7l-3 6a3 3 0 0 0 6 0z"/>' },
  lv1:      { abrev: "L1",  couleur: "#3DF5A6", icone: '<path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.6L3 20.5l1.4-5A8.5 8.5 0 1 1 21 11.5z"/><path d="M9 14.5l3-6.5 3 6.5M10.2 12.3h3.6"/>' },
  lv2:      { abrev: "L2",  couleur: "#2DD4BF", icone: '<path d="M15 9.5a6 6 0 1 0-11 3.3L3 16l3.3-.9A6 6 0 0 0 15 9.5z"/><path d="M11.3 17.6A6 6 0 0 0 19.7 19l2.3.6-.8-2.7A6 6 0 0 0 16.6 8"/>' },
  svt:      { abrev: "SVT", couleur: "#8BE36B", icone: '<path d="M4 20c0-9 6-15 16-16c0 10-6 16-15 16"/><path d="M4 20c4-5 8-8 12-10"/>' },
  pc:       { abrev: "PC",  couleur: "#9D7BFF", icone: '<path d="M9 3h6M10 3v6.5L4.6 18.6A1.6 1.6 0 0 0 6 21h12a1.6 1.6 0 0 0 1.4-2.4L14 9.5V3"/><path d="M7.2 15h9.6"/>' },
  techno:   { abrev: "Te",  couleur: "#3BE8FF", icone: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/><circle cx="12" cy="12" r="6.5"/>' },
  eps:      { abrev: "EPS", couleur: "#FF8A3D", icone: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l4.3 3.1-1.6 5h-5.4l-1.6-5z"/><path d="M12 3v4.5M16.3 10.6l4.3-1.3M14.7 15.6l2.6 3.6M9.3 15.6l-2.6 3.6M7.7 10.6L3.4 9.3"/>' },
  arts:     { abrev: "AP",  couleur: "#FF4FD8", icone: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.8c0-.5-.2-.9-.5-1.2c-.3-.3-.5-.7-.5-1.2c0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11.5" r="1.2"/><circle cx="10" cy="7.2" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>' },
  musique:  { abrev: "EM",  couleur: "#FFE14D", icone: '<path d="M9 18V5.5l11-2.5v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>' },
  latin:    { abrev: "La",  couleur: "#E8C07A", icone: '<path d="M3 8.5L12 3l9 5.5z"/><path d="M5 11v7M9.7 11v7M14.3 11v7M19 11v7M3 21h18M4 18h16M4 11h16"/>' },
  chorale:  { abrev: "Ch",  couleur: "#F2A3FF", icone: '<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v4M8.5 21.5h7"/>' },
  sciences: { abrev: "Sc",  couleur: "#5EEAD4", icone: '<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>' },
  oral:     { abrev: "Or",  couleur: "#FFC83D", icone: '<path d="M3 4h18M4.5 4v9.5A1.5 1.5 0 0 0 6 15h12a1.5 1.5 0 0 0 1.5-1.5V4M12 15v4M8.5 21l3.5-2 3.5 2"/><path d="M8 11.5l3-3 2 2 3-3"/>' },
  section:  { abrev: "SS",  couleur: "#94A3B8", icone: '<circle cx="12" cy="12" r="9"/>' }
};

/* Pictogrammes d'interface */
var ICONES = {
  profil:   '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 17a3.5 3.5 0 0 1 7 0M15 9.5h3M15 13.5h3"/>',
  moyennes: '<path d="M4 20V11M10 20V5M16 20v-7M21 20H3"/>',
  epreuves: '<path d="M14 3H6.5A2.5 2.5 0 0 0 4 5.5v13A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  soleil:   '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  lune:     '<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/>',
  reinit:   '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  fichier:  '<path d="M14 3H6.5A2.5 2.5 0 0 0 4 5.5v13A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V9z"/><path d="M14 3v6h6M12 18v-6M9 15l3 3 3-3"/>',
  imprimer: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
  /* mentions */
  non:      '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>',
  admis:    '<circle cx="12" cy="12" r="9"/><path d="M7.5 12.3l3 3 6-6.3"/>',
  etoile:   '<path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/>',
  couronne: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/><path d="M5 21h14"/>',
  vide:     '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'
};

function svgIcone(trace, cls) {
  return '<svg class="ico' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + trace + "</svg>";
}
