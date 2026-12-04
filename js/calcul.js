/* =====================================================================
   Calcul DNB — fonctions pures, sans lien avec la page.
   Utilisées par l'espace élève (app.js) et le mode classe (classe.js).
   ===================================================================== */
var CalculDNB = (function () {
  "use strict";

  /* "12,5" → 12.5 ; "" → null ; "Disp" → "D" ; "abc" / "25" → NaN */
  function lireNote(brut) {
    if (brut === null || brut === undefined) return null;
    var s = String(brut).trim().replace(/\s/g, "").replace(",", ".");
    if (s === "") return null;
    if (/^(d|disp|dispens[ée]?e?)\.?$/i.test(s)) return "D";
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    var n = parseFloat(s);
    if (n < 0 || n > 20) return NaN;
    return n;
  }

  /* Les moyennes annuelles sont arrondies au centième supérieur (note de service 2025). */
  function auCentiemeSup(x) {
    return Math.ceil(x * 100 - 1e-9) / 100;
  }

  function estNombre(x) {
    return typeof x === "number" && !isNaN(x);
  }

  function moyenne(liste) {
    var v = liste.filter(estNombre);
    if (!v.length) return null;
    return v.reduce(function (a, b) { return a + b; }, 0) / v.length;
  }

  /* ---------- Contrôle continu ---------- */
  function controleContinu(R, d) {
    var somme = 0, n = 0, manquantes = [], dispenses = [];
    var liste = R.disciplines.slice();
    if (R.sectionSportiveCompte && d.section && d.section !== "non") liste.push({ id: "section", nom: "Section sportive" });
    liste.forEach(function (disc) {
      var v = d.moyennes[disc.id];
      if (v === "D" && disc.dispensable) { dispenses.push(disc.id); return; }
      if (estNombre(v)) { somme += auCentiemeSup(v); n++; }
      else manquantes.push(disc.id);
    });

    // Meilleure moyenne parmi les enseignements facultatifs suivis
    var bonus = 0, bonusSource = null;
    R.facultatifs.forEach(function (f) {
      var v = d.facultatifs ? d.facultatifs[f.id] : null;
      if (estNombre(v) && v - 10 > bonus) { bonus = auCentiemeSup(v) - 10; bonusSource = f.id; }
    });

    if (!n) return { valeur: null, sansBonus: null, somme: 0, n: 0, bonus: bonus, bonusSource: bonusSource, manquantes: manquantes, dispenses: dispenses };
    var sansBonus = somme / n;
    var valeur = Math.min(20, (somme + bonus) / n);
    return { valeur: valeur, sansBonus: sansBonus, somme: somme, n: n, bonus: bonus, bonusSource: bonusSource, manquantes: manquantes, dispenses: dispenses };
  }

  /* ---------- Estimation d'une épreuve à partir des moyennes ---------- */
  function estimer(R, d, ep, cc) {
    if (ep.estimation === "sciences") {
      var choix = (d.sciencesChoix && d.sciencesChoix.length === 2) ? d.sciencesChoix : R.sciences.map(function (s) { return s.id; });
      var sc = moyenne(choix.map(function (id) { return d.moyennes[id]; }));
      return sc !== null ? sc : cc.sansBonus;
    }
    if (ep.estimation[0] === "*") return cc.sansBonus;
    for (var i = 0; i < ep.estimation.length; i++) {
      var v = d.moyennes[ep.estimation[i]];
      if (estNombre(v)) return v;
    }
    // Matière sans moyenne : on se rabat sur la moyenne générale du contrôle continu
    return cc.sansBonus;
  }

  /* ---------- Calcul complet ---------- */
  function calculer(R, d) {
    var cc = controleContinu(R, d);

    var epreuves = R.epreuves.map(function (ep) {
      var saisie = d.epreuves ? d.epreuves[ep.id] : null;
      var est = estimer(R, d, ep, cc);
      if (estNombre(saisie)) return { id: ep.id, nom: ep.nom, coef: ep.coef, note: saisie, source: "saisie", estimation: est };
      if (estNombre(est)) return { id: ep.id, nom: ep.nom, coef: ep.coef, note: est, source: "estimee", estimation: est };
      return { id: ep.id, nom: ep.nom, coef: ep.coef, note: null, source: null, estimation: null };
    });

    var sc = 0, sp = 0, coefTotal = 0;
    epreuves.forEach(function (e) {
      coefTotal += e.coef;
      if (e.note !== null) { sc += e.coef; sp += e.coef * e.note; }
    });
    var moyEpreuves = sc ? sp / sc : null;
    var epreuvesCompletes = sc === coefTotal;

    var finale = null;
    if (cc.valeur !== null && moyEpreuves !== null) {
      finale = R.poidsControleContinu * cc.valeur + R.poidsEpreuves * moyEpreuves;
    }

    return {
      cc: cc,
      epreuves: epreuves,
      coefTotal: coefTotal,
      moyEpreuves: moyEpreuves,
      epreuvesCompletes: epreuvesCompletes,
      nbEstimees: epreuves.filter(function (e) { return e.source === "estimee"; }).length,
      finale: finale,
      palier: finale === null ? null : palier(R, finale)
    };
  }

  function palier(R, note) {
    var p = R.paliers[0];
    R.paliers.forEach(function (x) { if (note + 1e-9 >= x.min) p = x; });
    return p;
  }

  function palierSuivant(R, note) {
    for (var i = 0; i < R.paliers.length; i++) if (R.paliers[i].min > note + 1e-9) return R.paliers[i];
    return null;
  }

  /* ---------- « Et si ? » ----------
     Moyenne d'épreuves nécessaire pour atteindre une note finale cible,
     puis note nécessaire dans chaque épreuve si les autres ne bougent pas. */
  function etSi(R, res, cible) {
    if (!res.cc || res.cc.valeur === null) return null;
    var besoinMoy = (cible - R.poidsControleContinu * res.cc.valeur) / R.poidsEpreuves;
    var parEpreuve = res.epreuves.map(function (e) {
      if (e.note === null) return { id: e.id, nom: e.nom, besoin: null };
      var autres = 0;
      res.epreuves.forEach(function (o) { if (o.id !== e.id && o.note !== null) autres += o.coef * o.note; });
      var besoin = (besoinMoy * res.coefTotal - autres) / e.coef;
      return { id: e.id, nom: e.nom, coef: e.coef, actuelle: e.note, besoin: besoin };
    });
    // « Un peu partout » : même nombre de points gagnés dans chaque épreuve (plafonné à 20)
    var notees = res.epreuves.filter(function (e) { return e.note !== null; });
    var sc = notees.reduce(function (a, e) { return a + e.coef; }, 0);
    function moyAvec(g) {
      return notees.reduce(function (a, e) { return a + e.coef * Math.min(20, e.note + g); }, 0) / sc;
    }
    var partout = null;
    if (sc && besoinMoy > res.moyEpreuves && moyAvec(20) >= besoinMoy - 1e-9) {
      var lo = 0, hi = 20;
      for (var i = 0; i < 50; i++) { var mid = (lo + hi) / 2; if (moyAvec(mid) >= besoinMoy) hi = mid; else lo = mid; }
      partout = hi;
    }
    return {
      cible: cible,
      besoinMoy: besoinMoy,
      parEpreuve: parEpreuve,
      partout: partout,
      manqueFinale: cible - res.finale,
      maxFinale: R.poidsControleContinu * res.cc.valeur + R.poidsEpreuves * 20
    };
  }

  function format(x, dec) {
    if (x === null || x === undefined || isNaN(x)) return "—";
    return x.toFixed(dec === undefined ? 2 : dec).replace(".", ",");
  }

  return {
    lireNote: lireNote,
    auCentiemeSup: auCentiemeSup,
    controleContinu: controleContinu,
    calculer: calculer,
    palier: palier,
    palierSuivant: palierSuivant,
    etSi: etSi,
    format: format,
    estNombre: estNombre
  };
})();

if (typeof module !== "undefined") module.exports = CalculDNB;
