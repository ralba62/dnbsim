/* =====================================================================
   Mot de passe « dissuasif » du mode classe.
   Ce n'est PAS une vraie sécurité : le site est public et ce code aussi.
   Il évite seulement que les élèves entrent dans l'espace prof par curiosité.
   Le mode classe ne contient de toute façon aucune donnée : les fichiers
   Pronote sont lus sur l'ordinateur du professeur et jamais envoyés.

   On ne stocke que l'empreinte SHA-256 de « dnbsim:<mot de passe> ».
   Pour changer de mot de passe, calculer la nouvelle empreinte dans le Terminal (Mac, zsh) :
     read -s "p?Mot de passe : "; echo; printf '%s' "dnbsim:$p" | shasum -a 256; unset p
   puis la coller ci-dessous.
   ===================================================================== */
var ACCES_PROF = {
  empreinte: "2659cc1ca2e1fe89d757c0f60808750fa7324ab1f43d276480a4d944c49048ef",
  cleMemoire: "dnbprof-acces" // hors des clés « dnbsim… » effacées par « Tout réinitialiser »
};
