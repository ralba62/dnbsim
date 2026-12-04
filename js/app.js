/* =====================================================================
   DNBsim — espace élève
   ===================================================================== */
(function () {
  "use strict";
  var R = REGLES_DNB, C = CalculDNB, A = APPARENCE, f = C.format;
  var CLE = "dnbsim-v2";
  var $ = function (id) { return document.getElementById(id); };
  var reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- état ---------- */
  function etatVide() {
    return { facultatifs: {}, dispenses: {}, section: "non", moyennes: {}, moyFacult: {}, epreuves: {}, sciencesChoix: [], cible: "" };
  }
  var etat = charger();
  var dernierPalier = null, scoreAffiche = null;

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

  /* ---------- petits outils ---------- */
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) {
      if (k === "text") e.textContent = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    if (html) e.innerHTML = html;
    return e;
  }
  function couleur(id) { return (A[id] || A.section).couleur; }
  function abrev(id) { return (A[id] || { abrev: "?" }).abrev; }
  function pastille(id) {
    var p = el("span", { "class": "pastille", "aria-hidden": "true" });
    p.innerHTML = A[id] && A[id].icone ? svgIcone(A[id].icone) : abrev(id);
    p.style.setProperty("--c", couleur(id));
    return p;
  }
  function remplirIcones(racine) {
    (racine || document).querySelectorAll("[data-icone]").forEach(function (n) {
      if (!n.firstChild) n.innerHTML = svgIcone(ICONES[n.dataset.icone] || "");
    });
  }

  /* Puce à cocher (case à cocher native, stylée) */
  function puce(id, nom, coche, coul, onChange) {
    var lab = el("label", { "class": "puce" });
    if (coul) lab.style.setProperty("--c", coul);
    var inp = el("input", { type: "checkbox", id: id });
    inp.checked = !!coche;
    inp.addEventListener("change", function () { onChange(inp.checked, inp); });
    lab.appendChild(inp);
    lab.appendChild(el("span", { "class": "coche", "aria-hidden": "true" }));
    lab.appendChild(document.createTextNode(nom));
    return lab;
  }

  /* Tuile « matière + note » */
  function tuile(o) {
    var t = el("div", { "class": "tuile", "data-id": o.cle });
    t.style.setProperty("--c", couleur(o.couleurId));
    t.appendChild(pastille(o.couleurId));
    var lab = el("label", { "for": o.id });
    lab.appendChild(document.createTextNode(o.nom));
    if (o.sous) lab.appendChild(el("span", { "class": "sous", text: o.sous }));
    var tags = el("span", { "class": "tags" });
    if (o.badge) tags.appendChild(el("span", { "class": "tag coef", text: o.badge }));
    lab.appendChild(tags);
    t.appendChild(lab);

    var box = el("div", { "class": "saisie" });
    var inp = el("input", { id: o.id, type: "text", inputmode: "decimal", autocomplete: "off", "aria-describedby": o.id + "-err" });
    inp.value = o.valeur || "";
    box.appendChild(inp);
    box.appendChild(el("span", { "class": "sur", text: "/20" }));
    t.appendChild(box);
    t.appendChild(el("p", { "class": "msg-err", id: o.id + "-err", "aria-live": "polite" }));
    t.appendChild(el("i", { "class": "niveau-note", "aria-hidden": "true" }, "<i></i>"));

    inp.addEventListener("input", function () { o.onInput(inp.value); valider(t, inp, false); maj(); });
    inp.addEventListener("blur", function () { valider(t, inp, true); });
    valider(t, inp, true);
    return t;
  }

  function valider(t, inp, strict) {
    var v = C.lireNote(inp.value);
    var bad = (typeof v === "number" && isNaN(v)) || v === "D";
    if (bad && !strict && /[.,]$/.test(inp.value.trim())) bad = false;
    t.classList.toggle("invalide", bad);
    inp.setAttribute("aria-invalid", bad ? "true" : "false");
    t.querySelector(".msg-err").textContent = bad ? "Une note entre 0 et 20, par exemple 12,5." : "";
    if (C.estNombre(v)) t.style.setProperty("--v", v / 20);
    else if (!t.classList.contains("estimee")) t.style.setProperty("--v", 0);
  }

  /* ---------- construction ---------- */
  function construireProfil() {
    var lf = $("liste-facultatifs");
    R.facultatifs.forEach(function (fa) {
      lf.appendChild(puce("fac-" + fa.id, fa.nom, etat.facultatifs[fa.id], couleur(fa.id), function (v) {
        etat.facultatifs[fa.id] = v; construireMoyFacultatifs(); maj();
      }));
    });
    var ld = $("liste-dispenses");
    R.disciplines.filter(function (d) { return d.dispensable; }).forEach(function (d) {
      ld.appendChild(puce("disp-" + d.id, d.id === "eps" ? "Dispensé(e) d'EPS" : "Dispensé(e) de " + d.nom, etat.dispenses[d.id], couleur(d.id), function (v) {
        etat.dispenses[d.id] = v; construireMoyennes(); maj();
      }));
    });
    var sel = $("section");
    R.sectionsSportives.forEach(function (s) { sel.appendChild(el("option", { value: s.id, text: s.nom })); });
    sel.value = etat.section || "non";
    sel.addEventListener("change", function () { etat.section = sel.value; majSection(); construireMoyennes(); maj(); });
    majSection();
  }
  function majSection() { $("aide-section").hidden = etat.section === "non" || R.sectionSportiveCompte; }

  function construireMoyennes() {
    var box = $("liste-moyennes");
    box.innerHTML = "";
    var liste = R.disciplines.slice();
    if (R.sectionSportiveCompte && etat.section !== "non") liste.push({ id: "section", nom: "Section sportive" });
    liste.forEach(function (d) {
      if (d.dispensable && etat.dispenses[d.id]) {
        var t = el("div", { "class": "tuile disp" });
        t.style.setProperty("--c", couleur(d.id));
        t.appendChild(pastille(d.id));
        t.appendChild(el("span", { text: d.nom }));
        t.appendChild(el("span", { "class": "saisie", text: "Dispensé(e)" }));
        box.appendChild(t);
        return;
      }
      box.appendChild(tuile({
        id: "m-" + d.id, cle: d.id, couleurId: d.id, nom: d.nom, sous: d.aide, valeur: etat.moyennes[d.id],
        onInput: function (v) { etat.moyennes[d.id] = v; }
      }));
    });
  }

  function construireMoyFacultatifs() {
    var box = $("liste-moy-facultatifs");
    box.innerHTML = "";
    R.facultatifs.forEach(function (fa) {
      if (!etat.facultatifs[fa.id]) return;
      box.appendChild(tuile({
        id: "mf-" + fa.id, cle: fa.id, couleurId: fa.id, nom: fa.nom, badge: "bonus",
        sous: "Option : compte si plus de 10", valeur: etat.moyFacult[fa.id],
        onInput: function (v) { etat.moyFacult[fa.id] = v; }
      }));
    });
  }

  function construireEpreuves() {
    var box = $("liste-epreuves");
    R.epreuves.forEach(function (ep) {
      box.appendChild(tuile({
        id: "e-" + ep.id, cle: ep.id, couleurId: ep.id, nom: ep.nom,
        badge: "coef " + String(ep.coef).replace(".", ","), sous: ep.duree ? ep.duree : "",
        valeur: etat.epreuves[ep.id], onInput: function (v) { etat.epreuves[ep.id] = v; }
      }));
    });
    var ls = $("liste-sciences");
    R.sciences.forEach(function (s) {
      ls.appendChild(puce("sc-" + s.id, s.nom, etat.sciencesChoix.indexOf(s.id) >= 0, couleur(s.id), function (v, inp) {
        var c = etat.sciencesChoix.filter(function (x) { return x !== s.id; });
        if (v) c.push(s.id);
        if (c.length > 2) { inp.checked = false; c = c.filter(function (x) { return x !== s.id; }); }
        etat.sciencesChoix = c;
        maj();
      }));
    });
  }

  /* Jauge : arc de 270°, paliers marqués */
  var RAYON = 82, LONG_ARC = 2 * Math.PI * RAYON * 0.75;
  function construireJauge() {
    var g = $("jauge-points");
    g.innerHTML = "";
    var ns = "http://www.w3.org/2000/svg";
    R.paliers.slice(1).forEach(function (p) {
      var a = (135 + 270 * p.min / 20) * Math.PI / 180;
      var c = document.createElementNS(ns, "circle");
      c.setAttribute("cx", 100 + RAYON * Math.cos(a));
      c.setAttribute("cy", 100 + RAYON * Math.sin(a));
      c.setAttribute("r", 4.5);
      c.setAttribute("class", "j-point");
      c.dataset.min = p.min;
      g.appendChild(c);
      var t = document.createElementNS(ns, "text");
      t.setAttribute("x", 100 + (RAYON + 17) * Math.cos(a));
      t.setAttribute("y", 100 + (RAYON + 17) * Math.sin(a) + 3.5);
      t.setAttribute("text-anchor", "middle");
      t.setAttribute("class", "j-lbl");
      t.dataset.min = p.min;
      t.textContent = p.min;
      g.appendChild(t);
    });
    var md = $("medailles");
    md.innerHTML = "";
    R.paliers.slice(1).forEach(function (p) {
      var li = el("li", { "data-p": p.id, "data-min": p.min });
      li.appendChild(el("span", { "class": "med", text: p.min }));
      li.appendChild(document.createTextNode(p.court));
      md.appendChild(li);
    });
  }

  function majJauge(note) {
    var frac = note === null ? 0 : Math.max(0, Math.min(1, note / 20));
    var d = (LONG_ARC * frac).toFixed(1) + " 1000";
    $("arc").style.strokeDasharray = d;
    $("arc-halo").style.strokeDasharray = d;
    $("arc").style.opacity = $("arc-halo").style.opacity = frac > 0 ? "" : "0";
    document.querySelectorAll("#jauge-points [data-min]").forEach(function (n) {
      n.classList.toggle("on", note !== null && note + 1e-9 >= +n.dataset.min);
    });
    var actuel = note === null ? null : C.palier(R, note).id;
    document.querySelectorAll("#medailles li").forEach(function (li) {
      li.classList.toggle("on", note !== null && note + 1e-9 >= +li.dataset.min);
      li.classList.toggle("actuel", li.dataset.p === actuel);
    });
  }

  /* Le score défile jusqu'à sa valeur */
  var animScore = null;
  function afficherScore(v) {
    var cible = $("score"), barre = $("barre-score");
    if (v === null) { cible.textContent = "—"; barre.textContent = "—"; scoreAffiche = null; return; }
    var depart = scoreAffiche === null ? Math.max(0, v - 4) : scoreAffiche;
    scoreAffiche = v;
    if (reduit || Math.abs(v - depart) < 0.005) { cible.textContent = f(v); barre.textContent = f(v); return; }
    cancelAnimationFrame(animScore);
    var t0 = performance.now(), duree = 650;
    (function pas(t) {
      var k = Math.min(1, (t - t0) / duree), e = 1 - Math.pow(1 - k, 3);
      var x = depart + (v - depart) * e;
      cible.textContent = f(x); barre.textContent = f(x);
      if (k < 1) animScore = requestAnimationFrame(pas);
    })(t0);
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
  function pluriel(n, mot) { return n + " " + mot + (n > 1 ? "s" : ""); }

  function maj() {
    sauver();
    var res = C.calculer(R, donnees());
    window.__dnbResultat = res;
    var cc = res.cc, nAttendu = cc.n + cc.manquantes.length;

    // progression « quête »
    $("q-2").textContent = cc.n + "/" + nAttendu;
    $("qb-2").style.width = (nAttendu ? cc.n / nAttendu * 100 : 0) + "%";
    $("q-2").closest("li").classList.toggle("fini", cc.n === nAttendu && nAttendu > 0);
    var nSaisies = res.epreuves.filter(function (e) { return e.source === "saisie"; }).length;
    $("q-3").textContent = nSaisies ? nSaisies + "/" + res.epreuves.length : "estimées";
    $("qb-3").style.width = (nSaisies / res.epreuves.length * 100) + "%";
    $("q-3").closest("li").classList.toggle("fini", nSaisies === res.epreuves.length);
    $("q-1").closest("li").classList.add("fini");

    $("etat-cc").textContent = cc.n
      ? pluriel(cc.n, "matière") + " sur " + nAttendu + (cc.manquantes.length ? " · les matières vides ne comptent pas" : " · complet ✓")
      : "";

    // estimations grisées dans les épreuves
    res.epreuves.forEach(function (e) {
      var inp = $("e-" + e.id);
      if (!inp) return;
      var t = inp.closest(".tuile");
      inp.placeholder = e.estimation !== null ? f(e.estimation, 1) : "";
      t.classList.toggle("estimee", e.source === "estimee");
      if (e.source === "estimee") t.style.setProperty("--v", e.note / 20);
      var tags = t.querySelector(".tags");
      var old = tags.querySelector(".tag.est, .tag.ok");
      if (old) old.remove();
      if (e.source) tags.appendChild(el("span", { "class": "tag " + (e.source === "saisie" ? "ok" : "est"), text: e.source === "saisie" ? "ta note" : "estimée" }));
    });

    var vide = res.finale === null;
    $("res-plein").hidden = vide;
    $("barre-mobile").hidden = vide;
    afficherScore(res.finale);
    majJauge(res.finale);

    var m = $("mention");
    if (vide) {
      m.setAttribute("data-p", "vide");
      $("mention-ico").innerHTML = svgIcone(ICONES.vide);
      $("mention-txt").textContent = "Saisis tes moyennes";
      $("fiabilite").textContent = "Ta note apparaît dès la première moyenne.";
      dernierPalier = null;
      fiche(res);
      return;
    }

    var p = res.palier;
    m.setAttribute("data-p", p.id);
    $("mention-ico").innerHTML = svgIcone(ICONES[{ non: "non", admis: "admis", fel: "couronne" }[p.id] || "etoile"]);
    $("mention-txt").textContent = p.nom;
    $("barre-mention").textContent = p.court;
    var rang = R.paliers.indexOf(p);
    if (dernierPalier !== null && rang > dernierPalier) {
      m.classList.remove("pop"); void m.offsetWidth; m.classList.add("pop");
      if (p.id !== "non") confettis(p.id === "fel");
    }
    dernierPalier = rang;

    var fi = [];
    if (cc.manquantes.length) fi.push(pluriel(cc.manquantes.length, "moyenne") + " manquante" + (cc.manquantes.length > 1 ? "s" : ""));
    if (res.nbEstimees) fi.push(pluriel(res.nbEstimees, "épreuve") + " estimée" + (res.nbEstimees > 1 ? "s" : ""));
    $("fiabilite").textContent = fi.length ? "Estimation · " + fi.join(" · ") : "Calcul fait avec toutes tes notes";

    var suiv = C.palierSuivant(R, res.finale);
    $("prochain").innerHTML = suiv
      ? "Encore <strong>+" + f(suiv.min - res.finale) + "</strong> sur ta moyenne finale pour débloquer <strong>" + suiv.court + "</strong>"
      : "Niveau maximum atteint. Félicitations !";

    $("v-cc").textContent = f(cc.valeur);
    $("v-ep").textContent = f(res.moyEpreuves);
    $("b-cc").style.width = (cc.valeur / 20 * 100) + "%";
    $("b-ep").style.width = (res.moyEpreuves / 20 * 100) + "%";

    detail(res);
    etSi(res);
    fiche(res);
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
    if (cc.bonus > 0) h += "<p class='aide'>Bonus = les points au-dessus de 10 de ta meilleure option, ajoutés à la somme.</p>";

    h += "<p style='margin-top:12px'><strong>2. Épreuves</strong> : moyenne avec coefficients.</p><table><thead><tr><th>Épreuve</th><th class='n'>Note</th><th class='n'>Coef</th><th class='n'>Points</th></tr></thead><tbody>";
    res.epreuves.forEach(function (e) {
      h += "<tr><td>" + e.nom + (e.source === "estimee" ? " <span class='tag est'>estimée</span>" : "") + "</td><td class='n'>" + f(e.note) + "</td><td class='n'>" + String(e.coef).replace(".", ",") + "</td><td class='n'>" + (e.note === null ? "—" : f(e.note * e.coef)) + "</td></tr>";
    });
    var pts = res.epreuves.reduce(function (a, e) { return a + (e.note === null ? 0 : e.note * e.coef); }, 0);
    h += "</tbody></table><div class='formule'>" + f(pts) + " ÷ " + String(res.coefTotal).replace(".", ",") + " = <strong>" + f(res.moyEpreuves) + "</strong></div>";
    h += "<p style='margin-top:12px'><strong>3. Note finale</strong></p><div class='formule'>" +
      f(cc.valeur) + " × 0,4 + " + f(res.moyEpreuves) + " × 0,6 = <strong>" + f(res.finale) + "</strong></div>";
    h += "<p class='aide'>Admis dès 10. Assez bien 12, Bien 14, Très bien 16, félicitations du jury 18.</p>";
    $("detail-calcul").innerHTML = h;
  }

  /* ---------- Fiche imprimable (une seule page, visible uniquement à l'impression) ---------- */
  function jaugeFiche(note) {
    var L = LONG_ARC.toFixed(1), frac = Math.max(0, Math.min(1, note / 20));
    var tr = " transform='rotate(135 100 100)'";
    var svg = "<svg viewBox='-14 -6 228 200' class='fi-jauge'><defs><linearGradient id='g-arc-fi' x1='0' y1='1' x2='1' y2='0'>" +
      "<stop offset='0' stop-color='#0A8FB0'/><stop offset='.55' stop-color='#5B3FD6'/><stop offset='1' stop-color='#B5209A'/></linearGradient></defs>" +
      "<circle cx='100' cy='100' r='82' fill='none' stroke='#E3E6EF' stroke-width='14' stroke-linecap='round' stroke-dasharray='" + L + " 1000'" + tr + "/>" +
      "<circle cx='100' cy='100' r='82' fill='none' stroke='url(#g-arc-fi)' stroke-width='14' stroke-linecap='round' stroke-dasharray='" + (LONG_ARC * frac).toFixed(1) + " 1000'" + tr + "/>";
    R.paliers.slice(1).forEach(function (p) {
      var a = (135 + 270 * p.min / 20) * Math.PI / 180, on = note + 1e-9 >= p.min;
      svg += "<circle cx='" + (100 + RAYON * Math.cos(a)).toFixed(1) + "' cy='" + (100 + RAYON * Math.sin(a)).toFixed(1) + "' r='4.5' fill='" + (on ? "#fff" : "#fff") + "' stroke='" + (on ? "#5B3FD6" : "#999") + "' stroke-width='2'/>";
      svg += "<text x='" + (100 + (RAYON + 17) * Math.cos(a)).toFixed(1) + "' y='" + (100 + (RAYON + 17) * Math.sin(a) + 3.5).toFixed(1) + "' text-anchor='middle' font-size='11' font-weight='700' fill='" + (on ? "#111" : "#888") + "'>" + p.min + "</text>";
    });
    svg += "<text x='100' y='108' text-anchor='middle' class='fi-j-val'>" + f(note) + "</text><text x='100' y='132' text-anchor='middle' class='fi-j-sur'>/20</text></svg>";
    return svg;
  }

  function fiche(res) {
    var box = $("fiche");
    var date = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    var h = "<header class='fi-tete'><div><b>DNBsim</b> · Estimation du brevet " + R.session + "</div><div>" + date + "</div></header>";
    if (res.finale === null) { box.innerHTML = h + "<p>Aucune moyenne saisie.</p>"; return; }
    var d = donnees(), cc = res.cc, p = res.palier;
    var fi = [];
    if (cc.manquantes.length) fi.push(pluriel(cc.manquantes.length, "moyenne") + " manquante" + (cc.manquantes.length > 1 ? "s" : ""));
    if (res.nbEstimees) fi.push(pluriel(res.nbEstimees, "épreuve") + " estimée" + (res.nbEstimees > 1 ? "s" : "") + " à partir des moyennes");
    h += "<section class='fi-res'><div class='fi-note'>" + jaugeFiche(res.finale) + "<div><span>Note finale estimée</span>" + (["ab", "b", "tb"].indexOf(p.id) >= 0 ? "<small>Mention</small>" : "") + "<em>" + p.court + "</em></div></div>" +
      "<div class='fi-parts'><div><span>Contrôle continu · 40 %</span><b>" + f(cc.valeur) + "</b></div><div><span>Épreuves · 60 %</span><b>" + f(res.moyEpreuves) + "</b></div></div></section>";
    h += "<p class='fi-calc'>" + f(cc.valeur) + " × 0,4 + " + f(res.moyEpreuves) + " × 0,6 = <b>" + f(res.finale) + "</b>" + (fi.length ? " · " + fi.join(" · ") : "") + "</p>";

    // Moyennes annuelles
    var t1 = "<table><thead><tr><th>Moyennes annuelles</th><th class='n'>Moy.</th></tr></thead><tbody>";
    R.disciplines.forEach(function (x) {
      var v = d.moyennes[x.id];
      t1 += "<tr><td>" + x.nom + "</td><td class='n'>" + (v === "D" ? "dispensé(e)" : C.estNombre(v) ? f(v) : "—") + "</td></tr>";
    });
    R.facultatifs.forEach(function (fa) {
      if (!etat.facultatifs[fa.id]) return;
      var v = d.facultatifs[fa.id];
      t1 += "<tr class='opt'><td>" + fa.nom + " (option)</td><td class='n'>" + (C.estNombre(v) ? f(v) : "—") + "</td></tr>";
    });
    t1 += "</tbody></table>";
    if (cc.bonus > 0) t1 += "<p class='fi-pt'>Bonus de l'option " + nomDe(R.facultatifs, cc.bonusSource) + " : +" + f(cc.bonus) + " ajouté à la somme des moyennes.</p>";

    // Épreuves
    var t2 = "<table><thead><tr><th>Épreuves finales</th><th class='n'>Note</th><th class='n'>Coef</th></tr></thead><tbody>";
    res.epreuves.forEach(function (e) {
      var nom = e.nom;
      if (e.id === "sciences" && etat.sciencesChoix.length === 2) nom += " (" + etat.sciencesChoix.map(function (id) { return abrev(id); }).join(", ") + ")";
      t2 += "<tr><td>" + nom + "</td><td class='n'>" + f(e.note, 1) + (e.source === "estimee" ? "<i>est.</i>" : "") + "</td><td class='n'>" + String(e.coef).replace(".", ",") + "</td></tr>";
    });
    t2 += "</tbody></table>";

    // Objectif suivant
    var suiv = C.palierSuivant(R, res.finale), obj = "";
    if (suiv) {
      var r = C.etSi(R, res, suiv.min);
      obj = "<p class='fi-obj'><b>Prochain objectif : " + suiv.court + " (" + suiv.min + "/20).</b> Il manque " + f(suiv.min - res.finale) + (suiv.min - res.finale >= 2 ? " points" : " point") + " sur la note finale" +
        (r.besoinMoy <= 20 ? ", soit " + f(Math.ceil(r.besoinMoy * 10 - 1e-9) / 10, 1) + "/20 de moyenne aux épreuves (au lieu de " + f(res.moyEpreuves, 1) + ")." : " : hors d'atteinte avec les épreuves seules.") + "</p>";
    }
    t2 += obj;

    // Tableau des paliers
    var t3 = "<table class='fi-paliers'><thead><tr><th>Paliers du brevet</th><th class='n'>Seuil</th><th class='n'>Pour toi</th></tr></thead><tbody>";
    R.paliers.slice(1).forEach(function (q) {
      var ok = res.finale + 1e-9 >= q.min;
      t3 += "<tr class='" + (q.id === p.id ? "actuel" : "") + "'><td>" + q.court + "</td><td class='n'>" + q.min + "</td><td class='n'>" + (ok ? "✓ atteint" : "encore +" + f(q.min - res.finale)) + "</td></tr>";
    });
    t3 += "</tbody></table>";
    t2 += t3;

    h += "<div class='fi-cols'><div>" + t1 + "</div><div>" + t2 + "</div></div>";
    h += "<p class='fi-avert'><b>Outil de simulation, à titre indicatif.</b> Ces résultats ne sont pas officiels : seul le jury du brevet décide.</p>";
    h += "<footer class='fi-pied'>Collège Jean Jaurès — Aire-sur-la-Lys · ralba62.github.io/dnbsim</footer>";
    box.innerHTML = h;
  }

  /* ---------- « Et si ? » ---------- */
  function construireCible() {
    var box = $("cible");
    box.innerHTML = "";
    R.paliers.slice(1).forEach(function (p) {
      var b = el("button", { type: "button", role: "radio", "aria-checked": "false", "data-min": p.min, text: p.court });
      b.addEventListener("click", function () { etat.cible = String(p.min); maj(); });
      box.appendChild(b);
    });
    box.addEventListener("keydown", function (e) {
      if (["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].indexOf(e.key) < 0) return;
      e.preventDefault();
      var bs = [].slice.call(box.querySelectorAll("button"));
      var i = bs.indexOf(document.activeElement);
      var j = (i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length;
      bs[j].click(); bs[j].focus();
    });
  }

  function etSi(res) {
    var cible = etat.cible ? parseFloat(etat.cible) : (C.palierSuivant(R, res.finale) || R.paliers[R.paliers.length - 1]).min;
    document.querySelectorAll("#cible button").forEach(function (b) {
      var on = +b.dataset.min === cible;
      b.setAttribute("aria-checked", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
      b.classList.toggle("acquis", res.finale + 1e-9 >= +b.dataset.min);
    });
    var r = C.etSi(R, res, cible);
    var box = $("etsi-res");
    if (!r || res.finale === null) { box.innerHTML = ""; return; }
    var pal = R.paliers.filter(function (p) { return p.min === cible; })[0];
    var nomCible = pal.id === "admis" ? "être admis(e)" : pal.id === "fel" ? "les félicitations" : "la mention " + pal.court;
    var h = "";
    var c1 = function (x) { return Math.ceil(x * 10 - 1e-9) / 10; };
    var pts = function (x) { return f(x, 1) + (x >= 2 ? " points" : " point"); };
    var dejaTxt = pal.id === "admis" ? "tu es admis(e)" : "tu as " + nomCible;

    if (r.besoinMoy <= res.moyEpreuves + 1e-9) {
      // Cible déjà atteinte
      h += "<div class='etsi-bilan ok'><span class='etsi-ico'>✓</span><div><b>Objectif déjà atteint</b><span>Avec " + f(res.finale) + "/20, " + dejaTxt + ".</span></div></div>";
      if (r.besoinMoy <= 0) h += "<p class='etsi-p'>Ton contrôle continu suffit : c'est acquis même avec 0 aux épreuves.</p>";
      else h += "<p class='etsi-p'>Ta marge : tu l'aurais encore avec seulement <strong>" + f(c1(r.besoinMoy), 1) + "/20</strong> de moyenne aux épreuves (tu es à " + f(res.moyEpreuves, 1) + ").</p>";
    } else if (r.besoinMoy > 20 + 1e-9) {
      // Hors d'atteinte
      h += "<div class='etsi-bilan non'><span class='etsi-ico'>✕</span><div><b>Hors d'atteinte</b><span>Même avec 20/20 à toutes les épreuves, ta note finale plafonnerait à " + f(r.maxFinale) + "/20.</span></div></div>";
      h += "<p class='etsi-p'>Ton contrôle continu (" + f(res.cc.valeur) + "/20) pèse 40 % : vise plutôt une mention plus basse.</p>";
    } else {
      // Atteignable : combien manque-t-il, et comment
      h += "<div class='etsi-bilan'><span class='etsi-gros'>+" + f(r.manqueFinale) + "</span><div><b>" + (r.manqueFinale >= 2 ? "points" : "point") + " à gagner sur ta note finale</b><span>" + f(res.finale) + " aujourd'hui → " + f(cible, 0) + " pour " + nomCible + "</span></div></div>";
      var pa = Math.max(0, Math.min(100, res.moyEpreuves * 5)), pb = Math.min(100, r.besoinMoy * 5);
      h += "<div class='etsi-barre' aria-hidden='true'><i class='a' style='width:" + pa + "%'></i><i class='b' style='left:" + pa + "%;width:" + (pb - pa) + "%'></i></div>";
      h += "<p class='etsi-p'>Ta moyenne aux épreuves" + (res.nbEstimees ? " (estimée)" : "") + " : <strong>" + f(res.moyEpreuves, 1) + "</strong> → il te faut <strong>" + f(c1(r.besoinMoy), 1) + "/20</strong>.</p>";
      h += "<p class='etsi-q'>Comment y arriver ?</p><ol class='etsi-voies'>";
      if (r.partout !== null) h += "<li><b>Un peu partout</b><span>+" + pts(c1(r.partout)) + " dans chaque épreuve</span></li>";
      var seules = r.parEpreuve.filter(function (e) { return e.besoin !== null && e.besoin > e.actuelle + 1e-9 && e.besoin <= 20 + 1e-9; });
      if (seules.length) {
        h += "<li><b>Ou sur une seule épreuve</b><ul>";
        seules.forEach(function (e) {
          var src = res.epreuves.filter(function (x) { return x.id === e.id; })[0];
          h += "<li>" + pastille(e.id).outerHTML + "<span>" + e.nom + "</span><span class='v'>" + f(e.actuelle, 1) + (src.source === "estimee" ? "<small> est.</small>" : "") + " → <strong>" + f(c1(e.besoin), 1) + "</strong></span></li>";
        });
        h += "</ul></li>";
      } else {
        h += "<li><b>Une seule épreuve ne suffit pas</b><span>il faudra progresser dans plusieurs.</span></li>";
      }
      h += "</ol>";
    }
    box.innerHTML = h;
  }

  /* ---------- confettis (désactivés si animations réduites) ---------- */
  function confettis(or) {
    if (reduit) return;
    var cv = el("canvas", { "class": "confettis", "aria-hidden": "true" });
    document.body.appendChild(cv);
    var dpr = window.devicePixelRatio || 1, W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    var ctx = cv.getContext("2d"); ctx.scale(dpr, dpr);
    var cols = or ? ["#FFC83D", "#FFE27A", "#FFFFFF", "#FF4FD8"] : ["#3BE8FF", "#8B6CFF", "#FF4FD8", "#3DF5A6", "#FFC83D"];
    var src = $("mention").getBoundingClientRect();
    var ox = src.left + src.width / 2, oy = src.top + src.height / 2;
    var parts = [];
    for (var i = 0; i < (or ? 180 : 110); i++) {
      var a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 8;
      parts.push({ x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, r: 4 + Math.random() * 5, c: cols[i % cols.length], rot: Math.random() * 6, vr: (Math.random() - .5) * .4 });
    }
    var t0 = performance.now();
    (function pas(t) {
      var k = (t - t0) / 1800;
      ctx.clearRect(0, 0, W, H);
      parts.forEach(function (p) {
        p.vy += 0.28; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
      });
      if (k < 1) requestAnimationFrame(pas); else cv.remove();
    })(t0);
  }

  /* ---------- boutons ---------- */
  $("btn-reset").addEventListener("click", function () {
    if (!confirm("Tout réinitialiser ? Tes moyennes, tes notes d'épreuves, tes options et le choix du thème seront effacés de cet appareil.")) return;
    etat = etatVide();
    try {
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf("dnbsim") === 0) localStorage.removeItem(k); });
    } catch (e) { /* rien */ }
    appliquerTheme(themeAppareil(), false);
    ["liste-facultatifs", "liste-dispenses", "liste-epreuves", "liste-sciences"].forEach(function (id) { $(id).innerHTML = ""; });
    $("section").innerHTML = "<option value='non'>Aucune</option>";
    scoreAffiche = null; dernierPalier = null;
    init();
    window.scrollTo(0, 0);
  });
  $("btn-imprimer").addEventListener("click", function () { window.print(); });
  window.addEventListener("beforeprint", function () {
    document.querySelectorAll(".vue:not([hidden]) details").forEach(function (d) { d.dataset.ouvert = d.open ? "1" : ""; d.open = true; });
  });
  window.addEventListener("afterprint", function () {
    document.querySelectorAll(".vue:not([hidden]) details").forEach(function (d) { d.open = d.dataset.ouvert === "1"; });
  });

  /* ---------- thème clair / sombre ---------- */
  var CLE_THEME = "dnbsim-theme";
  function themeAppareil() {
    return window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches ? "clair" : "sombre";
  }
  function appliquerTheme(t, memoriser) {
    document.documentElement.setAttribute("data-theme", t);
    var b = $("btn-theme");
    b.setAttribute("aria-pressed", t === "clair" ? "true" : "false");
    var txt = t === "clair" ? "Passer en mode sombre" : "Passer en mode clair";
    $("theme-txt").textContent = txt;
    b.title = txt;
    if (memoriser) { try { localStorage.setItem(CLE_THEME, t); } catch (e) { /* rien */ } }
    majCouleurBarre();
  }
  function majCouleurBarre() {
    var meta = document.querySelector("meta[name=theme-color]");
    if (!meta) return;
    var classe = document.body.getAttribute("data-vue") === "classe";
    meta.content = classe ? "#F3F5FA" : (document.documentElement.getAttribute("data-theme") === "clair" ? "#F3F4FF" : "#0B0E27");
  }
  $("btn-theme").querySelector(".t-soleil").innerHTML = svgIcone(ICONES.soleil);
  $("btn-theme").querySelector(".t-lune").innerHTML = svgIcone(ICONES.lune);
  $("btn-theme").addEventListener("click", function () {
    appliquerTheme(document.documentElement.getAttribute("data-theme") === "clair" ? "sombre" : "clair", true);
  });
  appliquerTheme(document.documentElement.getAttribute("data-theme") || themeAppareil(), false);

  /* ---------- onglets ---------- */
  function montrerVue() {
    var v = location.hash === "#classe" ? "classe" : "eleve";
    document.body.setAttribute("data-vue", v);
    document.querySelectorAll(".vue").forEach(function (s) { s.hidden = s.id !== v; });
    var bloque = v === "classe" && !accesProf();
    $("verrou").hidden = !bloque;
    if (bloque) { $("classe").hidden = true; setTimeout(function () { $("mdp-prof").focus(); }, 50); }
    document.querySelectorAll(".tabs a").forEach(function (a) {
      if (a.dataset.tab === v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    majCouleurBarre();
  }
  /* ---------- mot de passe dissuasif du mode classe (voir js/acces-prof.js) ---------- */
  function accesProf() {
    if (typeof ACCES_PROF === "undefined" || !ACCES_PROF.empreinte) return true;
    try { return localStorage.getItem(ACCES_PROF.cleMemoire) === ACCES_PROF.empreinte; } catch (e) { return false; }
  }
  function empreinte(txt) {
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    });
  }
  $("form-verrou").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var champ = $("mdp-prof");
    empreinte("dnbsim:" + champ.value).then(function (h) {
      if (h === ACCES_PROF.empreinte) {
        try { localStorage.setItem(ACCES_PROF.cleMemoire, h); } catch (e) {}
        champ.value = ""; $("verrou-err").hidden = true;
        montrerVue(); window.scrollTo(0, 0);
      } else {
        $("verrou-err").hidden = false; champ.select();
      }
    });
  });
  window.addEventListener("hashchange", function () {
    if (location.hash === "#classe" || location.hash === "#eleve" || location.hash === "") { montrerVue(); window.scrollTo(0, 0); }
  });

  function init() {
    document.querySelectorAll("[data-session]").forEach(function (s) { s.textContent = R.session; });
    remplirIcones();
    construireProfil();
    construireMoyennes();
    construireMoyFacultatifs();
    construireEpreuves();
    construireCible();
    construireJauge();
    maj();
  }
  // Sur téléphone, la barre fixe s'efface quand la carte résultat est visible
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      $("barre-mobile").classList.toggle("cachee", es[0].isIntersecting);
    }, { threshold: 0.15 }).observe($("resultat"));
  }

  montrerVue();
  init();
})();
