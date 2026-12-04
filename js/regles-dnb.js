/* =====================================================================
   Règles du Diplôme national du brevet — session 2027
   (mêmes règles qu'en 2026, vérifié le 4 décembre 2026)
   ---------------------------------------------------------------------
   Toutes les règles de calcul sont ici. Si le règlement change,
   on modifie ce fichier et rien d'autre.

   Sources :
   - Note de service du 2 septembre 2025 (BO n° 33 du 4 septembre 2025)
     https://www.education.gouv.fr/bo/2025/Hebdo33/MENE2515977N
   - Éduscol, « Modalités d'attribution du DNB »
     https://eduscol.education.gouv.fr/5604/modalites-d-attribution-du-diplome-national-du-brevet
   - Ministère, « Le diplôme national du brevet » (mis à jour le 8 octobre 2026)
     https://www.education.gouv.fr/le-diplome-national-du-brevet-10613
   ===================================================================== */
var REGLES_DNB = {
  session: "2027",

  /* Poids des deux parties dans la note finale (sur 20) */
  poidsControleContinu: 0.4,
  poidsEpreuves: 0.6,

  /* Contrôle continu : moyenne des moyennes annuelles de 3e,
     toutes les disciplines au même coefficient.
     dispensable : seules l'EPS et la LV2 peuvent être « Dispensé ». */
  disciplines: [
    { id: "francais",  nom: "Français" },
    { id: "maths",     nom: "Mathématiques" },
    { id: "hg",        nom: "Histoire-géographie" },
    { id: "emc",       nom: "EMC", aide: "Vide si pas de moyenne à part" },
    { id: "lv1",       nom: "LV1" },
    { id: "lv2",       nom: "LV2", dispensable: true },
    { id: "svt",       nom: "SVT" },
    { id: "pc",        nom: "Physique-chimie" },
    { id: "techno",    nom: "Technologie" },
    { id: "eps",       nom: "EPS", dispensable: true },
    { id: "arts",      nom: "Arts plastiques" },
    { id: "musique",   nom: "Éducation musicale" }
  ],

  /* Enseignements facultatifs proposés au collège.
     Règle : les points au-dessus de 10 de la MEILLEURE moyenne facultative
     s'ajoutent à la somme des moyennes, avant de diviser
     (et la moyenne obtenue ne peut pas dépasser 20). */
  facultatifs: [
    { id: "latin",    nom: "Latin" },
    { id: "chorale",  nom: "Chant choral" }
  ],

  /* Sections sportives du collège (ce ne sont pas des options).
     Le contrôle continu ne retient que les moyennes des enseignements
     OBLIGATOIRES de 3e (note de service 2025, § 2.1) : la section sportive
     n'en fait pas partie, elle n'entre donc pas dans le calcul.
     Si l'établissement apprend le contraire, passer à true : sa moyenne
     sera alors comptée comme une matière du contrôle continu. */
  sectionSportiveCompte: false,
  sectionsSportives: [
    { id: "foot",      nom: "Football" },
    { id: "badminton", nom: "Badminton" }
  ],

  /* Épreuves terminales, chacune notée sur 20.
     estimation : disciplines du contrôle continu utilisées pour estimer la note
     quand l'élève ne l'a pas encore. "*" = moyenne de toutes les disciplines. */
  epreuves: [
    { id: "francais", nom: "Français",            coef: 2,   duree: "3 h",    estimation: ["francais"] },
    { id: "maths",    nom: "Mathématiques",       coef: 2,   duree: "2 h",    estimation: ["maths"] },
    { id: "hg",       nom: "Histoire-géographie", coef: 1.5, duree: "2 h avec l'EMC", estimation: ["hg"] },
    { id: "emc",      nom: "EMC",                 coef: 0.5, duree: "",       estimation: ["emc", "hg"], repli: true },
    { id: "sciences", nom: "Sciences",            coef: 2,   duree: "1 h",    estimation: "sciences" },
    { id: "oral",     nom: "Oral (soutenance)",   coef: 2,   duree: "15 min", estimation: ["*"] }
  ],

  /* Épreuve de sciences : 2 disciplines sur 3, annoncées 2 mois avant l'examen,
     10 points chacune. */
  sciences: [
    { id: "pc",     nom: "Physique-chimie" },
    { id: "svt",    nom: "SVT" },
    { id: "techno", nom: "Technologie" }
  ],

  /* Admission et mentions (moyenne finale sur 20) */
  paliers: [
    { min: 0,  id: "non",   nom: "Non admis",                              court: "Non admis" },
    { min: 10, id: "admis", nom: "Admis",                                  court: "Admis" },
    { min: 12, id: "ab",    nom: "Mention Assez bien",                     court: "Assez bien" },
    { min: 14, id: "b",     nom: "Mention Bien",                           court: "Bien" },
    { min: 16, id: "tb",    nom: "Mention Très bien",                      court: "Très bien" },
    { min: 18, id: "fel",   nom: "Très bien avec les félicitations du jury", court: "Félicitations" }
  ]
};
