/* =====================================================================
   DNBsim — espace élève
   ===================================================================== */
(function () {
  "use strict";
  var R = REGLES_DNB, C = CalculDNB, f = C.format;
  var CLE = "dnbsim-v2";
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- état ---------- */
  var etatVide = function () {
    return { facultatifs: {}, dispenses: {}, section: "non", moyennes: {}, moyFacult: {}, epreuves: {}, sciencesChoix: [], cible: "" };
  };
  var etat = charger();

  function charger() {
    try {
      var s = JSON.parse(localStorage.getItem(CLE));
      if (s && typeof s === "object") return Object.assign(etatVide(), s);
    } catch (e) { /* stockage indisponible */ }
    return etatVide();
  }
  function sauver() {
    try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) { /* mode privé */ }
  }

  /* ---------- construction de la page ---------- */
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) {
      if (k === "text") e.textContent = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    if (html) e.innerHTML = html;
    return e;
  }

  function caseACocher(id, nom, coche, onChange) {
    var lab = el("label", { "class": "case" });
    var inp = el("input", { type: "checkbox", id: id });
    inp.checked = !!coche;
    inp.addEventListener("change", function () { onChange(inp.checked, inp); });
    lab.appendChild(inp);
    lab.appendChild(document.createTextNode(nom));
    return lab;
  }

  /* Une ligne « matière + champ de note » */
  function champNote(o) {
    var row = el("div", { "class": "note" });
    var lab = el("label", { "for": o.id });
    lab.textContent = o.nom;
    if (o.badge) { lab.appendChild(document.createTextNode(" ")); lab.appendChild(el("span", { "class": "tag coef", text: o.badge })); }
    if (o.sous) lab.appendChild(el("span", { "class": "sous", text: o.sous }));
    var box = el("div", { "class": "saisie" });
    var inp = el("input", {
      id: o.id, type: "text", inputmode: "decimal", autocomplete: "off",
      "aria-describedby": o.id + "-err"
    });
    inp.value = o.valeur || "";
    box.appendChild(inp);
    box.appendChild(el("span", { "class": "sur", text: "/20" }));
    row.appendChild(lab);
    row.appendChild(box);
    var err = el("p", { "class": "msg-err", id: o.id + "-err", "aria-live": "polite" });
    row.appendChild(err);

    inp.addEventListener("input", function () {
      o.onInput(inp.value);
      valider(row, inp, err);
      maj();
    });
    inp.addEventListener("blur", function () { valider(row, inp, err, true); });
    valider(row, inp, err, true);
    return row;
  }

  function valider(row, inp, err, strict) {
    var v = C.lireNote(inp.value);
    var bad = typeof v === "number" && isNaN(v);
    if (v === "D") bad = true; // les dispenses passent par les cases du profil
    // pendant la frappe, on ne gêne pas « 12, » : on attend la sortie du champ
    if (bad && !strict && /[.,]$/.test(inp.value.trim())) bad = false;
    row.classList.toggle("invalide", bad);
    inp.setAttribute("aria-invalid", bad ? "true" : "false");
    err.textContent = bad ? "Écris une note entre 0 et 20 (exemple : 12,5)." : "";
  }

  function construireProfil() {
    var lf = $("liste-facultatifs");
    R.facultatifs.forEach(function (fa) {
      lf.appendChild(caseACocher("fac-" + fa.id, fa.nom, etat.facultatifs[fa.id], function (v) {
        etat.facultatifs[fa.id] = v; construireMoyFacultatifs(); maj();
      }));
    });
    var ld = $("liste-dispenses");
    R.disciplines.filter(function (d) { return d.dispensable; }).forEach(function (d) {
      ld.appendChild(caseACocher("disp-" + d.id, (d.id === "eps" ? "Dispensé(e) d'EPS" : "Dispensé(e) de " + d.nom), etat.dispenses[d.id], function (v) {
        etat.dispenses[d.id] = v; construireMoyennes(); maj();
      }));
    });
    var sel = $("section");
    R.sectionsSportives.forEach(function (s) { sel.appendChild(el("option", { value: s.id, text: s.nom })); });
    sel.value = etat.section || "non";
    sel.addEventListener("change", function () { etat.section = sel.value; majSection(); construireMoyennes(); maj(); });
    majSection();
  }
  function majSection() {
    $("aide-section").hidden = etat.section === "non" || R.sectionSportiveCompte;
  }

  function construireMoyennes() {
    var box = $("liste-moyennes");
    box.innerHTML = "";
    var liste = R.disciplines.slice();
    if (R.sectionSportiveCompte && etat.section !== "non") liste.push({ id: "section", nom: "Section sportive" });
    liste.forEach(function (d) {
      if (d.dispensable && etat.dispenses[d.id]) {
        var row = el("div", { "class": "note disp" });
        row.appendChild(el("span", { text: d.nom }));
        row.appendChild(el("span", { "class": "tag est", text: "Dispensé(e) · retiré du calcul" }));
        box.appendChild(row);
        return;
      }
      box.appendChild(champNote({
        id: "m-" + d.id, nom: d.nom, sous: d.aide, valeur: etat.moyennes[d.id],
        onInput: function (v) { etat.moyennes[d.id] = v; }
      }));
    });
  }

  function construireMoyFacultatifs() {
    var box = $("liste-moy-facultatifs");
    box.innerHTML = "";
    R.facultatifs.forEach(function (fa) {
      if (!etat.facultatifs[fa.id]) return;
      box.appendChild(champNote({
        id: "mf-" + fa.id, nom: fa.nom, sous: "Enseignement facultatif · bonus si plus de 10",
        valeur: etat.moyFacult[fa.id], onInput: function (v) { etat.moyFacult[fa.id] = v; }
      }));
    });
  }

  function construireEpreuves() {
    var box = $("liste-epreuves");
    R.epreuves.forEach(function (ep) {
      box.appendChild(champNote({
        id: "e-" + ep.id, nom: ep.nom, badge: "coef " + String(ep.coef).replace(".", ","),
        sous: ep.duree ? "Durée : " + ep.duree : "",
        valeur: etat.epreuves[ep.id], onInput: function (v) { etat.epreuves[ep.id] = v; }
      }));
    });
    var ls = $("liste-sciences");
    R.sciences.forEach(function (s) {
      ls.appendChild(caseACocher("sc-" + s.id, s.nom, etat.sciencesChoix.indexOf(s.id) >= 0, function (v, inp) {
        var c = etat.sciencesChoix.filter(function (x) { return x !== s.id; });
        if (v) c.push(s.id);
        if (c.length > 2) { inp.checked = false; c = c.filter(function (x) { return x !== s.id; }); }
        etat.sciencesChoix = c;
        maj();
      }));
    });
  }

  /* ---------- calcul et affichage ---------- */
  function donnees() {
    var d = { moyennes: {}, facultatifs: {}, epreuves: {}, sciencesChoix: etat.sciencesChoix, section: etat.section };
    R.disciplines.concat([{ id: "section" }]).forEach(function (x) {
      d.moyennes[x.id] = (x.dispensable && etat.dispenses[x.id]) ? "D" : C.lireNote(etat.moyennes[x.id]);
    });
    R.facultatifs.forEach(function (fa) { d.facultatifs[fa.id] = etat.facultatifs[fa.id] ? C.lireNote(etat.moyFacult[fa.id]) : null; });
    R.epreuves.forEach(function (ep) { d.epreuves[ep.id] = C.lireNote(etat.epreuves[ep.id]); });
    return d;
  }

  function nomDe(liste, id) {
    for (var i = 0; i < liste.length; i++) if (liste[i].id === id) return liste[i].nom;
    return id;
  }

  function maj() {
    sauver();
    var res = C.calculer(R, donnees());
    window.__dnbResultat = res;

    // état de saisie du contrôle continu
    var cc = res.cc, nAttendu = cc.n + cc.manquantes.length;
    $("etat-cc").textContent = cc.n
      ? cc.n + " matière" + (cc.n > 1 ? "s" : "") + " sur " + nAttendu + " saisie" + (cc.n > 1 ? "s" : "") +
        (cc.manquantes.length ? " · les matières vides ne sont pas comptées" : " ✓")
      : "";

    // estimations grisées dans les champs d'épreuves
    res.epreuves.forEach(function (e) {
      var inp = $("e-" + e.id);
      if (!inp) return;
      inp.placeholder = e.estimation !== null ? f(e.estimation, 1) : "";
      var lab = inp.closest(".note").querySelector("label");
      var t = lab.querySelector(".tag.est, .tag.ok");
      if (t) t.remove();
      if (e.source) lab.appendChild(el("span", { "class": "tag " + (e.source === "saisie" ? "ok" : "est"), text: e.source === "saisie" ? "ta note" : "estimée" }));
    });

    var vide = res.finale === null;
    $("res-vide").hidden = !vide;
    $("res-plein").hidden = vide;
    $("barre-mobile").hidden = vide;
    if (vide) return;

    var p = res.palier;
    $("score").textContent = f(res.finale);
    $("mention").textContent = p.nom;
    $("mention").setAttribute("data-p", p.id);
    $("barre-score").textContent = f(res.finale);
    $("barre-mention").textContent = p.court;

    var fi = [];
    if (cc.manquantes.length) fi.push(cc.manquantes.length + " moyenne" + (cc.manquantes.length > 1 ? "s" : "") + " manquante" + (cc.manquantes.length > 1 ? "s" : ""));
    if (res.nbEstimees) fi.push(res.nbEstimees + " épreuve" + (res.nbEstimees > 1 ? "s" : "") + " estimée" + (res.nbEstimees > 1 ? "s" : "") + " d'après tes moyennes");
    $("fiabilite").textContent = fi.length ? "Estimation : " + fi.join(", ") + "." : "Calcul fait avec toutes tes notes.";

    $("echelle-rempli").style.width = Math.min(100, res.finale / 20 * 100) + "%";
    var suiv = C.palierSuivant(R, res.finale);
    $("prochain").innerHTML = suiv
      ? "Il te manque <strong>" + f(suiv.min - res.finale) + " point" + (suiv.min - res.finale >= 2 ? "s" : "") + "</strong> sur ta moyenne finale pour : " + suiv.court + "."
      : "Tu es au plus haut niveau. Bravo !";

    $("v-cc").textContent = f(cc.valeur);
    $("v-ep").textContent = f(res.moyEpreuves);

    detail(res);
    etSi(res);
  }

  function detail(res) {
    var cc = res.cc;
    var h = "<p><strong>1. Contrôle continu</strong> : moyenne de tes " + cc.n + " moyennes annuelles";
    if (cc.dispenses.length) h += " (" + cc.dispenses.map(function (id) { return nomDe(R.disciplines, id); }).join(", ") + " dispensée)";
    h += ".</p><div class='formule'>";
    if (cc.bonus > 0) h += "(somme " + f(cc.somme) + " + bonus " + nomDe(R.facultatifs, cc.bonusSource) + " " + f(cc.bonus) + ")";
    else h += "somme " + f(cc.somme);
    h += " ÷ " + cc.n + " = <strong>" + f(cc.valeur) + "</strong>";
    if (cc.bonus > 0 && cc.valeur >= 20) h += " (plafonné à 20)";
    h += "</div>";
    if (cc.bonus > 0) h += "<p class='aide'>Le bonus = les points au-dessus de 10 de ta meilleure moyenne facultative, ajoutés à la somme.</p>";

    h += "<p style='margin-top:12px'><strong>2. Épreuves</strong> : moyenne avec coefficients.</p><table><thead><tr><th>Épreuve</th><th class='n'>Note</th><th class='n'>Coef</th><th class='n'>Points</th></tr></thead><tbody>";
    res.epreuves.forEach(function (e) {
      h += "<tr><td>" + e.nom + (e.source === "estimee" ? " <span class='tag est'>estimée</span>" : "") + "</td><td class='n'>" + f(e.note) + "</td><td class='n'>" + String(e.coef).replace(".", ",") + "</td><td class='n'>" + (e.note === null ? "—" : f(e.note * e.coef)) + "</td></tr>";
    });
    var pts = res.epreuves.reduce(function (a, e) { return a + (e.note === null ? 0 : e.note * e.coef); }, 0);
    h += "</tbody></table><div class='formule'>" + f(pts) + " ÷ " + String(res.coefTotal).replace(".", ",") + " = <strong>" + f(res.moyEpreuves) + "</strong></div>";

    h += "<p style='margin-top:12px'><strong>3. Note finale</strong></p><div class='formule'>" +
      f(cc.valeur) + " × 0,4 + " + f(res.moyEpreuves) + " × 0,6 = <strong>" + f(res.finale) + "</strong></div>";
    h += "<p class='aide'>Admis à partir de 10. Mentions : Assez bien 12, Bien 14, Très bien 16, félicitations du jury 18.</p>";
    $("detail-calcul").innerHTML = h;
  }

  function construireEchelle() {
    var box = $("echelle-marques");
    box.innerHTML = "";
    R.paliers.slice(1).forEach(function (p) {
      var s = el("span", { text: String(p.min) });
      s.style.left = (p.min / 20 * 100) + "%";
      box.appendChild(s);
    });
  }

  function construireCible() {
    var sel = $("cible");
    R.paliers.slice(1).forEach(function (p) { sel.appendChild(el("option", { value: p.min, text: p.court + " (" + p.min + "/20)" })); });
    if (etat.cible) sel.value = etat.cible;
    sel.addEventListener("change", function () { etat.cible = sel.value; maj(); });
  }

  function etSi(res) {
    // Tant que l'élève n'a rien choisi, on vise le palier suivant
    if (!etat.cible) {
      var s = C.palierSuivant(R, res.finale) || R.paliers[R.paliers.length - 1];
      $("cible").value = String(s.min);
    }
    var cible = parseFloat($("cible").value);
    var r = C.etSi(R, res, cible);
    var box = $("etsi-res");
    if (!r) { box.innerHTML = ""; return; }
    var h = "";
    if (r.besoinMoy <= 0) h = "<p class='phrase acq'>C'est déjà acquis grâce à ton contrôle continu, même avec 0 aux épreuves.</p>";
    else if (r.besoinMoy > 20) h = "<p class='phrase imp'>Hors d'atteinte : il faudrait plus de 20 de moyenne aux épreuves.</p>";
    else if (r.besoinMoy <= res.moyEpreuves + 1e-9) h = "<p class='phrase acq'>Déjà atteint avec ton estimation. Il te suffit de <strong>" + f(r.besoinMoy) + "/20</strong> de moyenne aux épreuves (tu en as " + f(res.moyEpreuves) + ").</p>";
    else {
      h = "<p class='phrase'>Il te faut <strong>" + f(r.besoinMoy) + "/20</strong> de moyenne aux épreuves.</p>";
      h += "<p class='aide'>Ou, en ne changeant qu'une seule épreuve :</p><ul>";
      r.parEpreuve.forEach(function (e) {
        if (e.besoin === null) return;
        var txt, cls = "";
        if (e.besoin <= e.actuelle + 1e-9) { txt = "déjà bon"; cls = "acq"; }
        else if (e.besoin > 20) { txt = "impossible seule"; cls = "imp"; }
        else txt = f(e.besoin, 1) + "/20";
        h += "<li><span>" + e.nom + "</span><span class='" + cls + "'>" + txt + "</span></li>";
      });
      h += "</ul>";
    }
    box.innerHTML = h;
  }

  /* ---------- boutons ---------- */
  $("btn-reset").addEventListener("click", function () {
    if (!confirm("Effacer toutes les notes de cette simulation ?")) return;
    etat = etatVide();
    try { localStorage.removeItem(CLE); } catch (e) { /* rien */ }
    ["liste-facultatifs", "liste-dispenses", "liste-epreuves", "liste-sciences", "cible"].forEach(function (id) { $(id).innerHTML = ""; });
    var sel = $("section"); sel.innerHTML = "<option value='non'>Aucune</option>";
    init();
  });
  $("btn-imprimer").addEventListener("click", function () { window.print(); });
  window.addEventListener("beforeprint", function () {
    document.querySelectorAll(".vue:not([hidden]) details").forEach(function (d) { d.dataset.ouvert = d.open ? "1" : ""; d.open = true; });
  });
  window.addEventListener("afterprint", function () {
    document.querySelectorAll(".vue:not([hidden]) details").forEach(function (d) { d.open = d.dataset.ouvert === "1"; });
  });

  /* ---------- onglets ---------- */
  function montrerVue() {
    var v = location.hash === "#classe" ? "classe" : "eleve";
    document.querySelectorAll(".vue").forEach(function (s) { s.hidden = s.id !== v; });
    document.querySelectorAll(".tabs a").forEach(function (a) {
      if (a.dataset.tab === v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }
  window.addEventListener("hashchange", function () {
    if (location.hash === "#classe" || location.hash === "#eleve" || location.hash === "") { montrerVue(); window.scrollTo(0, 0); }
  });

  function init() {
    document.querySelectorAll("[data-session]").forEach(function (s) { s.textContent = R.session; });
    construireProfil();
    construireMoyennes();
    construireMoyFacultatifs();
    construireEpreuves();
    construireCible();
    construireEchelle();
    maj();
  }
  montrerVue();
  init();
})();
