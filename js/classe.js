/* =====================================================================
   DNBsim — mode classe (enseignants)
   Les fichiers sont lus dans le navigateur : rien n'est envoyé, rien n'est gardé.
   ===================================================================== */
(function () {
  "use strict";
  var R = REGLES_DNB, C = CalculDNB, A = APPARENCE, f = C.format;
  var $ = function (id) { return document.getElementById(id); };

  /* sources[0..2] = trimestres 1 à 3 ; sources[3] = tableau de moyennes annuelles ; blanc = brevet blanc */
  var sources = [null, null, null, null], blanc = null;
  var sciencesChoix = [], tri = { col: "finale", sens: -1 }, resultats = [], masquer = false;
  // Noms masqués : numéros tirés au hasard à chaque masquage (aucun lien avec l'ordre alphabétique),
  // et jetons opaques dans la page (le nom n'apparaît nulle part, même dans le code HTML).
  var numeros = {}, jetons = {}, compteurJeton = 0, orphelins = [];
  function melanger() {
    var cles = resultats.map(function (r) { return r.cle; });
    for (var i = cles.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = cles[i]; cles[i] = cles[j]; cles[j] = t;
    }
    numeros = {};
    cles.forEach(function (c, i) { numeros[c] = i + 1; });
  }
  function jeton(cle) {
    if (!jetons[cle]) jetons[cle] = "e" + (++compteurJeton) + "-" + Math.random().toString(36).slice(2, 8);
    return jetons[cle];
  }
  // Corrections manuelles, en mémoire seulement :
  // corrections[clé élève]["cc:francais"] = 12 | "D" (dispensé) | "NR" (non noté) | "ABS" (absent) | null (vide)
  var corrections = {};
  var NOMS_SOURCES = ["Trimestre 1", "Trimestre 2", "Trimestre 3", "Moyennes annuelles"];

  /* =================== lecture des fichiers =================== */

  function decouper(texte) {
    var premiere = texte.split("\n")[0];
    var sep = [";", "\t", ","].map(function (s) { return [s, premiere.split(s).length]; })
      .sort(function (a, b) { return b[1] - a[1]; })[0][0];
    var out = [], ligne = [], champ = "", guill = false;
    for (var i = 0; i < texte.length; i++) {
      var c = texte[i];
      if (guill) {
        if (c === '"' && texte[i + 1] === '"') { champ += '"'; i++; }
        else if (c === '"') guill = false;
        else champ += c;
      } else if (c === '"') guill = true;
      else if (c === sep) { ligne.push(champ); champ = ""; }
      else if (c === "\n") { ligne.push(champ); out.push(ligne); ligne = []; champ = ""; }
      else champ += c;
    }
    ligne.push(champ); out.push(ligne);
    return out;
  }

  /* Lit un CSV (Pronote ou tableur) → { entetes, lignes } */
  function lireTableau(texte) {
    texte = texte.replace(/^﻿/, "").replace(/\r\n?/g, "\n")
      // Pronote insère du code HTML (avec des guillemets non échappés) pour les moyennes
      // « non représentatives » : on le remplace par la mention N.R.
      .replace(/<span[^]*?<\/span>/g, "N.R. ")
      .trim();
    var t = decouper(texte).map(function (l) { return l.map(function (c) { return c.trim(); }); });
    t = t.filter(function (l) { return l.some(function (c) { return c !== ""; }); });
    if (t.length < 2) return null;

    var entetes = t[0], debut = 1;
    // Export Pronote : 2e ligne = codes matières (FRANC, MATHS…), 3e ligne = coefficients
    var codes = t[1];
    var estPronote = codes[0] === "" && codes.filter(function (c) { return /^[A-Z][A-Z0-9-]{1,7}$/.test(c); }).length >= 3;
    if (estPronote) {
      entetes = entetes.map(function (h, i) { return codes[i] ? codes[i] : h; });
      debut = 2;
      while (debut < t.length && t[debut][0] === "") debut++;
    }
    var lignes = t.slice(debut).filter(function (l) {
      return l[0] !== "" || l.some(function (c) { return c !== ""; });
    }).filter(function (l) {
      return !/^moyennes? (de la |des |de )?(classe|groupes?)/i.test(l[0] || "");
    });
    return { entetes: entetes, lignes: lignes, pronote: estPronote };
  }

  function norm(s) {
    return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  }

  /* Reconnaissance d'une colonne d'après son titre (intitulé ou code Pronote) */
  function deviner(titre, modeEpreuves) {
    var t = " " + norm(titre) + " ";
    if (/ (nom|prenom|eleve|eleves|candidat|nom prenom) /.test(t) && !/etablissement/.test(t)) return "nom";
    if (/ moy |moyenne|^ ?total|classe|rang|abs|retard|naissance|ne e le|sexe|redoubl|accompagnement|etablissement/.test(t)) return "";
    var ep = modeEpreuves || /brevet|dnb|epreuve|examen|blanc/.test(t);
    if (/ oral|soutenance/.test(t)) return ep ? "ep:oral" : "";
    var m = "";
    if (/hist|geo| hi ge | hg /.test(t)) m = "hg";
    else if (/ emc |moral|civique/.test(t)) m = "emc";
    else if (/ eps |ed physique|education physique|sport/.test(t)) m = "eps";
    else if (/ svt |vie (et|de la)? ?(la )?terre|sciences de la vie/.test(t)) m = "svt";
    else if (/physique|chimie|phy|chim| pc | ph ch | sc ph /.test(t)) m = "pc"; // PH-CH, SCPHY, SC-PH…
    else if (/franc| fr ulis /.test(t)) m = "francais"; // FRANC, FR ULIS
    else if (/math| ma ulis /.test(t)) m = "maths";    // MATHS, MA ULIS
    else if (/ lv1 | [a-z]{2,4}1 /.test(t)) m = "lv1";
    else if (/ lv2 | [a-z]{2,4}2 /.test(t)) m = "lv2";
    else if (/anglais| agl /.test(t)) m = "lv1";
    else if (/espagnol|allemand|italien|portugais|chinois|arabe|russe| esp | all /.test(t)) m = "lv2";
    else if (/techn/.test(t)) m = "techno";
    else if (/arts? plast|plastique| a pla /.test(t)) m = "arts";
    else if (/mus/.test(t)) m = "musique";
    else if (/latin| lca|antiquite/.test(t)) return ep ? "" : "fac:latin";
    else if (/chor|chant/.test(t)) return ep ? "" : "fac:chorale";
    else if (/science/.test(t)) return ep ? "ep:sciences" : "";
    if (!m) return "";
    if (ep) return R.epreuves.some(function (e) { return e.id === m; }) ? "ep:" + m : "";
    return "cc:" + m;
  }

  function affecter(tab, modeEpreuves) {
    var aff = tab.entetes.map(function (h) { return deviner(h, modeEpreuves); });
    // Plusieurs colonnes pour la même matière :
    // - complémentaires (ex. ESP2 et ALL2 : chaque élève n'en a qu'une) → on les garde toutes, elles se complètent ;
    // - qui se recoupent (ex. EPS ×3 chez Pronote) → on garde la plus remplie.
    var plein = function (l, i) { return (l[i] || "").trim() !== ""; };
    var note = function (l, i) { return lireCellule(l[i]).t === "num"; };
    var rempl = aff.map(function (_, i) { return tab.lignes.filter(function (l) { return plein(l, i); }).length; });
    var groupes = {};
    aff.forEach(function (a, i) { if (a && a !== "nom") (groupes[a] = groupes[a] || []).push(i); });
    Object.keys(groupes).forEach(function (a) {
      var cols = groupes[a].slice().sort(function (i, j) { return rempl[j] - rempl[i] || i - j; });
      var gardees = [];
      cols.forEach(function (i) {
        var recoupe = gardees.some(function (j) { return tab.lignes.some(function (l) { return note(l, i) && note(l, j); }); });
        if (recoupe || (!rempl[i] && gardees.length)) aff[i] = ""; else gardees.push(i);
      });
    });
    return aff;
  }

  function lireFichier(fi, fin) {
    var lec = new FileReader();
    lec.onload = function () {
      var txt = lec.result;
      if (/�/.test(txt)) { // export en Windows-1252
        var l2 = new FileReader();
        l2.onload = function () { fin(l2.result); };
        l2.readAsText(fi, "windows-1252");
      } else fin(txt);
    };
    lec.readAsText(fi, "utf-8");
  }

  function erreur(msg) { var e = $("erreur-import"); e.textContent = msg || ""; e.hidden = !msg; }

  function chargerSource(k, texte, nomFichier) {
    erreur("");
    var tab = lireTableau(texte);
    if (!tab) { erreur("Le fichier doit contenir une ligne de titres et au moins un élève."); return; }
    tab.affect = affecter(tab, false);
    tab.fichier = nomFichier;
    if (!tab.affect.some(function (a) { return a.indexOf("cc:") === 0; })) {
      erreur("Aucune colonne de moyenne n'a été reconnue dans « " + nomFichier + " ». Vérifiez les colonnes à l'étape 3.");
    }
    if (!tab.affect.some(function (a) { return a === "nom"; })) tab.affect[0] = "nom";
    sources[k] = tab;
    toutMettreAJour();
  }

  function chargerBlanc(texte, nomFichier) {
    var tab = lireTableau(texte);
    if (!tab) { erreur("Le fichier de brevet blanc doit contenir une ligne de titres et au moins un élève."); return; }
    tab.affect = affecter(tab, true);
    if (!tab.affect.some(function (a) { return a === "nom"; })) tab.affect[0] = "nom";
    tab.fichier = nomFichier;
    blanc = tab;
    toutMettreAJour();
  }

  /* =================== emplacements de dépôt =================== */

  function slot(titre, tab, onFichier, onRetirer) {
    var d = document.createElement("div");
    d.className = "slot" + (tab ? " plein" : "");
    var id = "f-" + Math.random().toString(36).slice(2, 8);
    d.innerHTML = "<b>" + svgIcone(ICONES.fichier) + titre + "</b><span class='etat'>" +
      (tab ? "✓ " + tab.lignes.length + " élèves · " + echap(tab.fichier) : "Aucun fichier") + "</span>" +
      "<div class='slot-act'><label class='btn" + (tab ? " btn-sec" : "") + "' for='" + id + "'>" + (tab ? "Remplacer" : "Choisir un CSV") + "</label>" +
      "<input type='file' id='" + id + "' accept='.csv,.txt,text/csv' class='sr-only'>" +
      (tab ? "<button type='button' class='lien'>Retirer</button>" : "") + "</div>";
    var inp = d.querySelector("input");
    inp.addEventListener("change", function () {
      var fi = inp.files[0]; if (!fi) return;
      lireFichier(fi, function (t) { onFichier(t, fi.name); });
    });
    if (tab) d.querySelector(".lien").addEventListener("click", onRetirer);
    // glisser-déposer
    d.addEventListener("dragover", function (e) { e.preventDefault(); d.classList.add("survol"); });
    d.addEventListener("dragleave", function () { d.classList.remove("survol"); });
    d.addEventListener("drop", function (e) {
      e.preventDefault(); d.classList.remove("survol");
      var fi = e.dataTransfer.files[0]; if (!fi) return;
      lireFichier(fi, function (t) { onFichier(t, fi.name); });
    });
    return d;
  }

  function construireSlots() {
    var box = $("trimestres");
    box.innerHTML = "";
    [0, 1, 2].forEach(function (k) {
      box.appendChild(slot(NOMS_SOURCES[k], sources[k],
        function (t, n) { chargerSource(k, t, n); },
        function () { sources[k] = null; toutMettreAJour(); }));
    });
    if (sources[3]) {
      box.appendChild(slot(NOMS_SOURCES[3], sources[3], function (t, n) { chargerSource(3, t, n); }, function () { sources[3] = null; toutMettreAJour(); }));
    }
    var sb = $("slot-blanc");
    sb.innerHTML = "";
    sb.appendChild(slot("Brevet blanc", blanc, chargerBlanc, function () { blanc = null; toutMettreAJour(); }));
  }

  /* =================== vérification des colonnes =================== */

  function options(modeEpreuves) {
    var o = [["", "Ignorer"], ["nom", "Nom / prénom de l'élève"]];
    if (!modeEpreuves) {
      R.disciplines.forEach(function (d) { o.push(["cc:" + d.id, "Moyenne · " + d.nom]); });
      R.facultatifs.forEach(function (d) { o.push(["fac:" + d.id, "Option · " + d.nom]); });
    }
    R.epreuves.forEach(function (e) { o.push(["ep:" + e.id, "Épreuve · " + e.nom]); });
    return o;
  }

  var colOuvertes = {}; // garde ouverts les blocs que le professeur a dépliés
  function blocColonnes(titre, tab, modeEpreuves) {
    var opts = options(modeEpreuves);
    function caseCol(i) {
      var d = document.createElement("div");
      d.className = "col" + (tab.affect[i] ? "" : " ignoree");
      var id = "col-" + Math.random().toString(36).slice(2, 8);
      var lab = document.createElement("label");
      lab.setAttribute("for", id);
      lab.textContent = tab.entetes[i] || "(colonne " + (i + 1) + ")";
      lab.title = tab.entetes[i];
      var sel = document.createElement("select");
      sel.id = id;
      opts.forEach(function (o) { var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; sel.appendChild(op); });
      sel.value = tab.affect[i];
      sel.addEventListener("change", function () { tab.affect[i] = sel.value; calculer(); construireColonnes(); });
      d.appendChild(lab); d.appendChild(sel);
      return d;
    }
    // Colonnes utiles (matières reconnues) et colonnes ignorées (date de naissance, rang, sections…)
    var utiles = [], ignorees = [];
    tab.entetes.forEach(function (h, i) {
      if (tab.affect[i] === "nom") return;
      if (tab.affect[i]) utiles.push(i);
      else if (h && !/^moy$/i.test(h)) ignorees.push(i);
    });
    var manque = modeEpreuves ? [] : R.disciplines.filter(function (d) { return tab.affect.indexOf("cc:" + d.id) < 0; });

    var det = document.createElement("details");
    det.className = "carte-col" + (manque.length ? " a-voir" : "");
    det.open = manque.length > 0 || !!colOuvertes[titre];
    det.addEventListener("toggle", function () { colOuvertes[titre] = det.open; });
    var etat = manque.length
      ? "<span class='col-manque'>⚠ introuvable : " + manque.map(function (d) { return d.nom; }).join(", ") + "</span>"
      : "<span class='col-ok'>✓ " + utiles.length + " colonnes reconnues</span>";
    det.innerHTML = "<summary>" + titre + " · " + etat + "</summary>";

    var grille = document.createElement("div");
    grille.className = "colonnes";
    utiles.forEach(function (i) { grille.appendChild(caseCol(i)); });
    det.appendChild(grille);

    if (ignorees.length) {
      var aut = document.createElement("details");
      aut.className = "col-ignorees";
      aut.open = manque.length > 0 || !!colOuvertes[titre + "|ign"];
      aut.addEventListener("toggle", function () { colOuvertes[titre + "|ign"] = aut.open; });
      aut.innerHTML = "<summary>" + ignorees.length + " colonne" + (ignorees.length > 1 ? "s" : "") + " ignorée" + (ignorees.length > 1 ? "s" : "") + "</summary>" +
        (manque.length ? "<p class='aide'>Retrouvez ci-dessous la colonne de " + manque.map(function (d) { return d.nom; }).join(", ") + " et choisissez la matière dans la liste.</p>" : "");
      var g2 = document.createElement("div");
      g2.className = "colonnes";
      ignorees.forEach(function (i) { g2.appendChild(caseCol(i)); });
      aut.appendChild(g2);
      // En cas de matière introuvable, les colonnes ignorées passent en premier : c'est là qu'elle se cache
      if (manque.length) det.insertBefore(aut, grille); else det.appendChild(aut);
    }
    return det;
  }

  function construireColonnes() {
    var box = $("colonnes");
    box.innerHTML = "";
    sources.forEach(function (s, k) { if (s) box.appendChild(blocColonnes(NOMS_SOURCES[k], s, false)); });
    if (blanc) box.appendChild(blocColonnes("Brevet blanc", blanc, true));
    var sc = $("classe-sciences");
    if (!sc.children.length) {
      R.sciences.forEach(function (s) {
        var lab = document.createElement("label"); lab.className = "puce";
        var inp = document.createElement("input"); inp.type = "checkbox";
        inp.addEventListener("change", function () {
          var c = sciencesChoix.filter(function (x) { return x !== s.id; });
          if (inp.checked) c.push(s.id);
          if (c.length > 2) { inp.checked = false; return; }
          sciencesChoix = c; calculer();
        });
        lab.appendChild(inp);
        var co = document.createElement("span"); co.className = "coche"; co.setAttribute("aria-hidden", "true");
        lab.appendChild(co);
        lab.appendChild(document.createTextNode(s.nom));
        sc.appendChild(lab);
      });
    }
  }

  /* =================== calcul =================== */

  /* Clé de rapprochement : « DUPONT Léa » = « Léa Dupont » = « dupont lea » */
  function cle(nom) { return norm(nom).split(" ").filter(Boolean).sort().join(" "); }

  function lireCellule(brut) {
    var s = (brut || "").trim();
    if (s === "") return { t: "vide" };
    if (/^n\.?\s?r\.?|^n\.?\s?not|^non\s?not/i.test(s)) return { t: "nr" }; // N.R., N.Not (non noté)
    if (/^abs/i.test(s)) return { t: "abs" };
    var v = C.lireNote(s);
    if (v === "D") return { t: "disp" };
    if (C.estNombre(v)) return { t: "num", v: v };
    return { t: "illisible" };
  }

  function nomLigne(tab, l) {
    return tab.affect.map(function (a, i) { return a === "nom" ? l[i] : ""; }).filter(Boolean).join(" ").trim();
  }

  function calculer() {
    var eleves = {}, ordre = [];
    function eleve(nom) {
      var k = cle(nom);
      if (!eleves[k]) { eleves[k] = { nom: nom, sources: [], cellules: {}, blanc: {} }; ordre.push(k); }
      return eleves[k];
    }

    sources.forEach(function (tab, s) {
      if (!tab) return;
      tab.lignes.forEach(function (l) {
        var nom = nomLigne(tab, l);
        if (!nom) return;
        var e = eleve(nom);
        e.sources.push(s);
        tab.affect.forEach(function (a, i) {
          if (!a || a === "nom") return;
          (e.cellules[a] = e.cellules[a] || []).push({ s: s, c: lireCellule(l[i]) });
        });
      });
    });

    orphelins = [];
    if (blanc) {
      blanc.lignes.forEach(function (l) {
        var nom = nomLigne(blanc, l);
        if (!nom) return;
        var e = eleves[cle(nom)];
        if (!e) { orphelins.push(nom); return; }
        blanc.affect.forEach(function (a, i) {
          if (a.indexOf("ep:") !== 0) return;
          var c = lireCellule(l[i]);
          if (c.t === "num") e.blanc[a.slice(3)] = c.v;
        });
      });
    }

    var nbTrim = sources.slice(0, 3).filter(Boolean).length;

    resultats = ordre.map(function (k, rang) {
      var e = eleves[k];
      var d = { moyennes: {}, facultatifs: {}, epreuves: {}, sciencesChoix: sciencesChoix }, rq = [];
      var signal = { nr: {}, abs: {}, illisible: {} }; // type → matière → [trimestres]
      Object.keys(e.cellules).forEach(function (a) {
        var p = a.split(":"), type = p[0], id = p[1];
        var liste = e.cellules[a];
        var nums = liste.filter(function (x) { return x.c.t === "num"; }).map(function (x) { return x.c.v; });
        var disp = liste.some(function (x) { return x.c.t === "disp"; });
        liste.forEach(function (x) {
          var noteAilleurs = liste.some(function (y) { return y.s === x.s && y.c.t === "num"; });
          if (signal[x.c.t] && !noteAilleurs) (signal[x.c.t][a] = signal[x.c.t][a] || []).push(x.s < 3 ? "T" + (x.s + 1) : "");
        });
        var cible = type === "cc" ? d.moyennes : type === "fac" ? d.facultatifs : d.epreuves;
        if (nums.length) cible[id] = nums.reduce(function (x, y) { return x + y; }, 0) / nums.length;
        else if (disp && type === "cc" && R.disciplines.some(function (x) { return x.id === id && x.dispensable; })) cible[id] = "D";
        else cible[id] = null;
      });
      Object.keys(e.blanc).forEach(function (id) { d.epreuves[id] = e.blanc[id]; });

      // Valeurs automatiques (avant correction), puis corrections manuelles du professeur
      var auto = { moyennes: Object.assign({}, d.moyennes), facultatifs: Object.assign({}, d.facultatifs), epreuves: Object.assign({}, d.epreuves) };
      var corr = corrections[k] || {}, corriges = {};
      var etiquettes = [];
      Object.keys(corr).forEach(function (a) {
        var q = a.split(":"), v = corr[a];
        var val = v === "NR" ? null : v === "ABS" ? (q[0] === "ep" ? 0 : null) : v; // absent à une épreuve = 0
        (q[0] === "cc" ? d.moyennes : q[0] === "fac" ? d.facultatifs : d.epreuves)[q[1]] = val;
        corriges[a] = true;
        etiquettes.push((q[0] === "ep" ? "épreuve " : "") + ((A[q[1]] || {}).abrev || q[1]) +
          ({ NR: " N.R.", ABS: q[0] === "ep" ? " Abs (0)" : " Abs", D: " Disp" }[v] || (v === null ? " vide" : "")));
      });

      // Remarques regroupées : « N.R. Fr (T1) · Abs HG, EMC (T1, T2) » ou « Abs partout »
      var nbCc = Object.keys(e.cellules).filter(function (a) { return a.indexOf("cc:") === 0; }).length;
      [["nr", "N.R."], ["abs", "Abs"], ["illisible", "illisible"]].forEach(function (t) {
        var ids = Object.keys(signal[t[0]]).filter(function (a) { return !corriges[a]; });
        if (!ids.length) return;
        if (t[0] === "abs" && nbCc && ids.length >= nbCc) { rq.push("Abs partout"); return; }
        var parTrim = {};
        ids.forEach(function (a) {
          var k = signal[t[0]][a].filter(Boolean).join(", "), id = a.split(":")[1];
          (parTrim[k] = parTrim[k] || []).push((A[id] || {}).abrev || id);
        });
        Object.keys(parTrim).forEach(function (k) { rq.push(t[1] + " " + parTrim[k].join(", ") + (k ? " (" + k + ")" : "")); });
      });

      var r = C.calculer(R, d);
      r.nom = e.nom;
      r.rang = rang + 1;
      var trims = e.sources.filter(function (s) { return s < 3; }).length;
      r.trims = nbTrim ? trims + "/" + nbTrim : "—";
      if (nbTrim && trims < nbTrim) rq.unshift("absent de " + (nbTrim - trims) + " fichier" + (nbTrim - trims > 1 ? "s" : ""));
      // Matières sans aucune note (colonne absente ou cases vides), hors celles déjà signalées N.R./Abs
      var manq = r.cc.manquantes.filter(function (id) {
        var a = "cc:" + id;
        return !corriges[a] && !signal.nr[a] && !signal.abs[a] && !signal.illisible[a];
      });
      if (manq.length && manq.length < R.disciplines.length) rq.push("sans moyenne : " + manq.map(function (id) { return (A[id] || {}).abrev || id; }).join(", "));
      r.remarques = rq;
      r.incomplet = rq.length > 0 || r.cc.manquantes.some(function (id) { return !corriges["cc:" + id]; });
      r.corriges = etiquettes;
      r.cle = k; r.cellules = e.cellules; r.blancNotes = e.blanc; r.auto = auto;
      return r;
    });

    // Un élève apparu depuis le dernier masquage : on retire tous les numéros
    if (masquer && resultats.some(function (r) { return !numeros[r.cle]; })) melanger();
    afficher();
  }

  /* =================== tableau =================== */

  function nomAffiche(r) { return masquer ? "Élève " + numeros[r.cle] : r.nom; }

  function afficherOrphelins() {
    var m = $("manquants-blanc");
    if (m) m.remove();
    if (!orphelins.length) return;
    var p = document.createElement("p");
    p.id = "manquants-blanc"; p.className = "manquants";
    var n = orphelins.length + " nom" + (orphelins.length > 1 ? "s" : "");
    p.textContent = masquer
      ? "Brevet blanc : " + n + " sans correspondance dans les moyennes. Affichez les noms pour les voir."
      : "Brevet blanc : " + n + " sans correspondance dans les moyennes (" + orphelins.slice(0, 6).join(", ") + (orphelins.length > 6 ? "…" : "") + "). Vérifiez l'orthographe.";
    $("slot-blanc").after(p);
  }

  var colonnes = [
    { id: "nom", nom: "Élève", val: function (r) { return masquer ? numeros[r.cle] : r.nom; } },
    { id: "trims", nom: "Trim.", val: function (r) { return r.trims; } },
    { id: "cc", nom: "Contr. continu", val: function (r) { return r.cc.valeur; } }
  ].concat(R.epreuves.map(function (ep, k) {
    var courts = { francais: "Fr.", maths: "Maths", hg: "HG", emc: "EMC", sciences: "Sciences", oral: "Oral" };
    return { id: "ep" + k, nom: courts[ep.id] || ep.nom, coul: ep.id, val: function (r) { return r.epreuves[k].note; } };
  })).concat([
    { id: "moyep", nom: "Épreuves", val: function (r) { return r.moyEpreuves; } },
    { id: "finale", nom: "Finale", val: function (r) { return r.finale; } },
    { id: "mention", nom: "Résultat", val: function (r) { return r.finale; } },
    { id: "rq", nom: "Remarques", val: function (r) { return r.remarques.length; } }
  ]);

  function afficher() {
    afficherOrphelins();
    var res = resultats.slice().sort(function (a, b) {
      var col = colonnes.filter(function (c) { return c.id === tri.col; })[0];
      var x = col.val(a), y = col.val(b);
      if (typeof x === "string") return tri.sens * x.localeCompare(y, "fr");
      if (x === null) return 1; if (y === null) return -1;
      return tri.sens * (x - y);
    });
    var tab = $("tableau");
    var h = "<thead><tr>";
    colonnes.forEach(function (c) {
      var s = c.id === tri.col ? (tri.sens > 0 ? "ascending" : "descending") : "none";
      var pt = c.coul ? "<span class='pt' style='--c:" + A[c.coul].couleur + "'></span>" : "";
      h += "<th scope='col' tabindex='0' data-col='" + c.id + "' aria-sort='" + s + "'>" + pt + c.nom + "</th>";
    });
    h += "</tr></thead><tbody>";
    res.forEach(function (r) {
      h += "<tr class='" + (r.incomplet ? "incomplet" : "") + (r.corriges.length ? " corrige" : "") + "'>";
      h += "<th scope='row'><button type='button' class='lien-eleve' data-cle='" + jeton(r.cle) + "' title='Vérifier et corriger les notes'>" + echap(nomAffiche(r)) + "</button></th><td class='tr'>" + r.trims + "</td><td>" + f(r.cc.valeur) + "</td>";
      r.epreuves.forEach(function (e) { h += "<td" + (e.source === "estimee" ? " class='est'" : "") + ">" + f(e.note, 1) + "</td>"; });
      h += "<td>" + f(r.moyEpreuves) + "</td><td class='fin'>" + f(r.finale) + "</td>";
      h += "<td>" + (r.palier ? "<span class='m' data-p='" + r.palier.id + "'>" + r.palier.court + "</span>" : "—") + "</td>";
      h += "<td class='rq'>" + echap(r.remarques.join(" · ")) + (r.corriges.length ? "<span class='corr'>" + (r.remarques.length ? " · " : "") + "✎ corrigé : " + echap(r.corriges.join(", ")) + "</span>" : "") + "</td></tr>";
    });
    tab.innerHTML = h + "</tbody>";
    tab.querySelectorAll(".lien-eleve").forEach(function (b) {
      b.addEventListener("click", function () {
        var r = resultats.filter(function (x) { return jetons[x.cle] === b.dataset.cle; })[0];
        if (r) ouvrirEleve(r.cle);
      });
    });
    tab.querySelectorAll("thead th").forEach(function (th) {
      var go = function () {
        var c = th.dataset.col;
        tri = { col: c, sens: tri.col === c ? -tri.sens : (c === "nom" || c === "trims" ? 1 : -1) };
        afficher();
        var n = $("tableau").querySelector("th[data-col='" + c + "']"); if (n) n.focus();
      };
      th.addEventListener("click", go);
      th.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    });
    synthese();
  }

  function synthese() {
    var ok = resultats.filter(function (r) { return r.finale !== null; });
    var adm = ok.filter(function (r) { return r.finale >= 10; });
    var moy = ok.length ? ok.reduce(function (a, r) { return a + r.finale; }, 0) / ok.length : null;
    var cpt = {};
    ok.forEach(function (r) { cpt[r.palier.id] = (cpt[r.palier.id] || 0) + 1; });
    var h = "<div><b>" + resultats.length + "</b><span>élèves</span></div>";
    h += "<div><b>" + (ok.length ? Math.round(adm.length / ok.length * 100) + " %" : "—") + "</b><span>admis (estimation)</span></div>";
    h += "<div><b>" + f(moy) + "</b><span>moyenne finale</span></div>";
    R.paliers.slice(2).forEach(function (p) { h += "<div><b>" + (cpt[p.id] || 0) + "</b><span>" + p.court + "</span></div>"; });
    var inc = resultats.filter(function (r) { return r.incomplet; }).length;
    if (inc) h += "<div><b>" + inc + "</b><span>⚠ à vérifier</span></div>";
    $("synthese").innerHTML = h;
  }

  function echap(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }


  /* =================== vérifier / corriger un élève =================== */
  var TXT_CELL = { nr: "N.R.", abs: "Abs", illisible: "?", disp: "Disp", vide: "" };
  function afficherValeur(v) {
    return v === "D" ? "Disp" : v === "NR" ? "N.R." : v === "ABS" ? "Abs" : C.estNombre(v) ? f(v) : "";
  }
  /* Texte saisi → valeur de correction, ou undefined si non reconnu */
  function lireCorrection(txt, a) {
    var t = txt.trim(), id = a.split(":")[1];
    if (t === "") return null;
    if (/^n\.?\s*r\.?$|^non\s*not[ée]e?$/i.test(t)) return "NR";
    if (/^abs(ent(e)?)?\.?$/i.test(t)) return "ABS";
    var v = C.lireNote(t);
    if (v === "D") return (a.indexOf("cc:") === 0 && R.disciplines.some(function (x) { return x.id === id && x.dispensable; })) ? "D" : undefined;
    return C.estNombre(v) ? v : undefined;
  }

  function ouvrirEleve(k) {
    var r = resultats.filter(function (x) { return x.cle === k; })[0];
    if (!r) return;
    var dlg = $("dlg-eleve"), corr = corrections[k] || {};
    var nbS = [0, 1, 2, 3].filter(function (s) { return sources[s]; });
    var tete = nbS.map(function (s) { return "<th>" + (s < 3 ? "T" + (s + 1) : "Annuel") + "</th>"; }).join("");
    var a2 = function (x) { return Object.prototype.hasOwnProperty.call(corr, x); };

    function ligne(type, id, nom, autoVal, detail, placeholder) {
      var a = type + ":" + id, corrige = a2(a);
      var val = corrige ? afficherValeur(corr[a]) : afficherValeur(autoVal);
      var pb = /N\.R\.|Abs|\?/.test(detail.join(" ")) || (type === "cc" && !C.estNombre(autoVal) && autoVal !== "D");
      return "<tr class='" + (pb ? "pb" : "") + (corrige ? " fait" : "") + "'><th scope='row'><span class='pt' style='--c:" + ((A[id] || {}).couleur || "#999") + "'></span>" + nom + "</th>" +
        detail.map(function (x) { return "<td>" + x + "</td>"; }).join("") +
        "<td class='saisie-c'><input type='text' list='dlg-choix' autocomplete='off' data-cle='" + a + "' data-auto='" + afficherValeur(autoVal) + "' value='" + val + "' placeholder='" + (placeholder || "vide") + "' aria-label='" + nom + "'></td></tr>";
    }
    function detailCellules(a) {
      var liste = r.cellules[a] || [];
      return nbS.map(function (s) {
        var dans = liste.filter(function (x) { return x.s === s; });
        var c = dans.filter(function (x) { return x.c.t !== "vide"; })[0] || dans[0];
        if (!c) return "—";
        return c.c.t === "num" ? f(c.c.v) : "<b>" + (TXT_CELL[c.c.t] || "") + "</b>";
      });
    }

    var h = "<form method='dialog' class='dlg-form'><header><h3>" + echap(nomAffiche(r)) + "</h3><button type='button' class='dlg-x' aria-label='Fermer'>×</button></header>";
    h += "<div class='dlg-direct' id='dlg-direct' aria-live='polite'></div>";
    h += "<p class='aide'>Modifiez la colonne <b>Retenue</b> : le calcul se refait aussitôt. Valeurs possibles : une note sur 20, <b>N.R.</b> (non noté), <b>Abs</b> (absent), <b>Disp</b> (EPS ou LV2) ou vide. " +
      "Une moyenne N.R., Abs ou vide ne compte pas ; une épreuve <b>Abs compte 0</b>, une épreuve N.R. ou vide est estimée.</p>";
    h += "<datalist id='dlg-choix'><option value='N.R.'><option value='Abs'><option value='Disp'></datalist>";
    h += "<table class='dlg-tab'><thead><tr><th>Moyennes</th>" + tete + "<th>Retenue</th></tr></thead><tbody>";
    R.disciplines.forEach(function (d) { h += ligne("cc", d.id, d.nom, r.auto.moyennes[d.id], detailCellules("cc:" + d.id)); });
    R.facultatifs.forEach(function (fa) {
      if (!r.cellules["fac:" + fa.id] && !a2("fac:" + fa.id)) return;
      h += ligne("fac", fa.id, fa.nom + " (option)", r.auto.facultatifs[fa.id], detailCellules("fac:" + fa.id));
    });
    h += "</tbody></table>";
    h += "<table class='dlg-tab'><thead><tr><th>Épreuves</th><th>Brevet blanc</th><th>Retenue</th></tr></thead><tbody>";
    R.epreuves.forEach(function (ep, i) {
      var b = r.blancNotes[ep.id], est = r.epreuves[i].estimation;
      h += ligne("ep", ep.id, ep.nom, r.auto.epreuves[ep.id], [C.estNombre(b) ? f(b) : "—"], est !== null && est !== undefined ? "estimée " + f(est, 1) : "vide");
    });
    h += "</tbody></table><p class='erreur' id='dlg-err' hidden></p>";
    h += "<footer><button type='button' class='btn btn-sec' id='dlg-annuler'>Revenir aux valeurs des fichiers</button>" +
      "<span class='esp'></span><button type='submit' class='btn' id='dlg-ok'>Terminé</button></footer></form>";
    dlg.innerHTML = h;

    function direct() {
      var x = resultats.filter(function (y) { return y.cle === k; })[0];
      $("dlg-direct").innerHTML = x && x.finale !== null
        ? "<span>Contr. continu <b>" + f(x.cc.valeur) + "</b></span><span>Épreuves <b>" + f(x.moyEpreuves) + "</b></span><span>Finale <b>" + f(x.finale) + "</b></span><span class='m' data-p='" + x.palier.id + "'>" + x.palier.court + "</span>"
        : "<span>Pas assez de notes pour calculer.</span>";
      $("dlg-annuler").hidden = !corrections[k];
    }
    function appliquer() {
      var nouv = {}, err = [];
      dlg.querySelectorAll("input[data-cle]").forEach(function (inp) {
        var a = inp.dataset.cle, txt = inp.value.trim();
        inp.removeAttribute("aria-invalid");
        var v = lireCorrection(txt, a), auto = lireCorrection(inp.dataset.auto, a);
        if (v === undefined) { err.push(inp.getAttribute("aria-label")); inp.setAttribute("aria-invalid", "true"); return; }
        var change = !(v === auto || (typeof v === "number" && typeof auto === "number" && Math.abs(v - auto) < 0.005));
        if (change) nouv[a] = v;
        inp.closest("tr").classList.toggle("fait", change);
      });
      var e = $("dlg-err");
      e.hidden = !err.length;
      e.textContent = err.length ? "Non pris en compte : " + err.join(", ") + ". Tapez une note sur 20, N.R., Abs, Disp (EPS ou LV2) ou laissez vide." : "";
      if (Object.keys(nouv).length) corrections[k] = nouv; else delete corrections[k];
      corr = corrections[k] || {};
      calculer();
      direct();
    }
    var minuteur = null;
    dlg.querySelectorAll("input[data-cle]").forEach(function (inp) {
      inp.addEventListener("input", function () { clearTimeout(minuteur); minuteur = setTimeout(appliquer, 250); });
      inp.addEventListener("change", function () { clearTimeout(minuteur); appliquer(); });
    });
    dlg.querySelector(".dlg-x").addEventListener("click", function () { clearTimeout(minuteur); appliquer(); dlg.close(); });
    $("dlg-annuler").addEventListener("click", function () {
      dlg.querySelectorAll("input[data-cle]").forEach(function (inp) { inp.value = inp.dataset.auto; });
      appliquer();
    });
    dlg.querySelector("form").addEventListener("submit", function (ev) {
      ev.preventDefault(); clearTimeout(minuteur); appliquer(); dlg.close();
    });
    direct();
    dlg.showModal();
    var premier = dlg.querySelector("tr.pb input") || dlg.querySelector("input");
    if (premier) premier.focus();
  }

  /* =================== export =================== */
  function exporter() {
    var q = function (s) { s = String(s); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var n = function (x) { return x === null ? "" : x.toFixed(2).replace(".", ","); };
    var lignesCsv = [["Élève", "Trimestres", "Contrôle continu"].concat(R.epreuves.map(function (e) { return e.nom; }))
      .concat(["Moyenne épreuves", "Note finale", "Résultat", "Épreuves estimées", "Remarques"]).map(q).join(";")];
    resultats.forEach(function (r) {
      lignesCsv.push([q(r.nom), q(r.trims), n(r.cc.valeur)].concat(r.epreuves.map(function (e) { return n(e.note); }))
        .concat([n(r.moyEpreuves), n(r.finale), q(r.palier ? r.palier.court : ""), r.nbEstimees, q(r.remarques.concat(r.corriges.length ? ["corrigé à la main : " + r.corriges.join(", ")] : []).join(" · "))]).join(";"));
    });
    var blob = new Blob(["﻿" + lignesCsv.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "dnbsim-estimations.csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* =================== orchestration =================== */
  function toutMettreAJour() {
    construireSlots();
    var a = sources.some(Boolean);
    $("btn-reset-classe").hidden = !a && !blanc;
    $("bloc-blanc").hidden = !a;
    $("bloc-colonnes").hidden = !a;
    $("bloc-tableau").hidden = !a;
    if (!a) { resultats = []; var m = $("manquants-blanc"); if (m) m.remove(); return; }
    construireColonnes();
    calculer();
  }

  $("btn-reset-classe").addEventListener("click", function () {
    if (!confirm("Tout effacer ? Les fichiers importés et les résultats seront retirés de la page.")) return;
    sources = [null, null, null, null]; blanc = null; sciencesChoix = []; resultats = []; corrections = {}; orphelins = []; numeros = {};
    $("colle").value = "";
    $("classe-sciences").innerHTML = "";
    if (masquer) $("btn-noms").click();
    erreur("");
    toutMettreAJour();
  });
  $("btn-colle").addEventListener("click", function () { chargerSource(3, $("colle").value, "tableau collé"); });
  $("btn-export").addEventListener("click", exporter);
  $("btn-imprimer-classe").addEventListener("click", function () { window.print(); });
  $("btn-noms").addEventListener("click", function () {
    masquer = !masquer;
    if (masquer) melanger();
    this.setAttribute("aria-pressed", masquer ? "true" : "false");
    this.textContent = masquer ? "Afficher les noms" : "Masquer les noms";
    afficher();
  });

  construireSlots();
  window.__dnbClasse = {
    charger: function (t, k, nom) { chargerSource(k === undefined ? 0 : k, t, nom || "test.csv"); },
    blanc: function (t) { chargerBlanc(t, "blanc.csv"); },
    deviner: deviner, lireTableau: lireTableau, resultats: function () { return resultats; }
  };
})();
