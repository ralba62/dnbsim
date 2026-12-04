/* =====================================================================
   DNBsim — mode classe (enseignants)
   Le fichier est lu dans le navigateur : rien n'est envoyé, rien n'est gardé.
   ===================================================================== */
(function () {
  "use strict";
  var R = REGLES_DNB, C = CalculDNB, f = C.format;
  var $ = function (id) { return document.getElementById(id); };

  var entetes = [], lignes = [], affect = [], sciencesChoix = [], tri = { col: "finale", sens: -1 }, resultats = [];

  /* ---------- lecture du CSV ---------- */
  function decouper(texte) {
    texte = texte.replace(/^﻿/, "").replace(/\r\n?/g, "\n").trim();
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
    return out.filter(function (l) { return l.some(function (x) { return x.trim() !== ""; }); });
  }

  function norm(s) {
    return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  }

  /* Reconnaissance automatique d'une colonne d'après son titre */
  function deviner(titre) {
    var t = " " + norm(titre) + " ";
    if (/ (nom|prenom|eleve|eleves|candidat) /.test(t)) return "nom";
    if (/moyenne generale|moy gen|^ ?total|classe|rang|absences?/.test(t)) return "";
    var ep = /brevet|dnb|epreuve|examen|blanc/.test(t) ? "ep:" : "";
    if (/ oral|soutenance/.test(t)) return "ep:oral";
    var m = "";
    if (/hist|geo/.test(t)) m = "hg";
    else if (/ emc |moral|civique/.test(t)) m = "emc";
    else if (/ eps |ed physique|education physique|sport/.test(t)) m = "eps";
    else if (/ svt |vie (et|de la)? ?(la )?terre|sciences de la vie/.test(t)) m = "svt";
    else if (/physique|chimie| pc /.test(t)) m = "pc";
    else if (/franc/.test(t)) m = "francais";
    else if (/math/.test(t)) m = "maths";
    else if (/ lv1 /.test(t)) m = "lv1";
    else if (/ lv2 /.test(t)) m = "lv2";
    else if (/anglais/.test(t)) m = "lv1";
    else if (/espagnol|allemand|italien|portugais|chinois|arabe|russe/.test(t)) m = "lv2";
    else if (/techno/.test(t)) m = "techno";
    else if (/arts? plast|plastique/.test(t)) m = "arts";
    else if (/musi/.test(t)) m = "musique";
    else if (/latin| lca |antiquite/.test(t)) return "fac:latin";
    else if (/chor|chant/.test(t)) return "fac:chorale";
    else if (/science/.test(t)) return ep ? "ep:sciences" : "";
    if (!m) return "";
    if (ep) {
      var existe = R.epreuves.some(function (e) { return e.id === m; });
      return existe ? "ep:" + m : "";
    }
    return "cc:" + m;
  }

  function options() {
    var o = [["", "Ignorer"], ["nom", "Nom / prénom de l'élève"]];
    R.disciplines.forEach(function (d) { o.push(["cc:" + d.id, "Moyenne · " + d.nom]); });
    R.facultatifs.forEach(function (d) { o.push(["fac:" + d.id, "Facultatif · " + d.nom]); });
    R.epreuves.forEach(function (e) { o.push(["ep:" + e.id, "Épreuve · " + e.nom]); });
    return o;
  }

  function charger(texte) {
    var err = $("erreur-import");
    err.hidden = true;
    var t = decouper(texte);
    if (t.length < 2) { err.textContent = "Le tableau doit contenir une ligne de titres et au moins un élève."; err.hidden = false; return; }
    entetes = t[0].map(function (x) { return x.trim(); });
    lignes = t.slice(1);
    var deja = {};
    affect = entetes.map(function (h) {
      var g = deviner(h);
      if (g && g !== "nom") { if (deja[g]) g = ""; deja[g] = true; }
      return g;
    });
    if (!affect.some(function (a) { return a.indexOf("cc:") === 0; })) {
      err.textContent = "Aucune colonne de moyenne n'a été reconnue. Vérifiez la ligne de titres, ou choisissez les colonnes à la main ci-dessous.";
      err.hidden = false;
    }
    construireColonnes();
    $("bloc-colonnes").hidden = false;
    $("bloc-tableau").hidden = false;
    calculer();
    $("bloc-colonnes").scrollIntoView({ behavior: "smooth" });
  }

  function construireColonnes() {
    var box = $("colonnes");
    box.innerHTML = "";
    var opts = options();
    entetes.forEach(function (h, i) {
      var d = document.createElement("div");
      d.className = "col" + (affect[i] ? "" : " ignoree");
      var id = "col-" + i;
      var lab = document.createElement("label");
      lab.setAttribute("for", id);
      lab.textContent = h || "(colonne " + (i + 1) + ")";
      lab.title = h;
      var sel = document.createElement("select");
      sel.id = id;
      opts.forEach(function (o) { var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; sel.appendChild(op); });
      sel.value = affect[i];
      sel.addEventListener("change", function () { affect[i] = sel.value; d.className = "col" + (sel.value ? "" : " ignoree"); calculer(); });
      d.appendChild(lab); d.appendChild(sel);
      box.appendChild(d);
    });
    var sc = $("classe-sciences");
    if (!sc.children.length) {
      R.sciences.forEach(function (s) {
        var lab = document.createElement("label"); lab.className = "case";
        var inp = document.createElement("input"); inp.type = "checkbox";
        inp.addEventListener("change", function () {
          var c = sciencesChoix.filter(function (x) { return x !== s.id; });
          if (inp.checked) c.push(s.id);
          if (c.length > 2) { inp.checked = false; return; }
          sciencesChoix = c; calculer();
        });
        lab.appendChild(inp); lab.appendChild(document.createTextNode(s.nom));
        sc.appendChild(lab);
      });
    }
  }

  /* ---------- calcul ---------- */
  function calculer() {
    resultats = lignes.map(function (l) {
      var d = { moyennes: {}, facultatifs: {}, epreuves: {}, sciencesChoix: sciencesChoix }, noms = [], douteux = 0;
      affect.forEach(function (a, i) {
        var brut = (l[i] || "").trim();
        if (!a) return;
        if (a === "nom") { if (brut) noms.push(brut); return; }
        var v = C.lireNote(brut);
        if (typeof v === "number" && isNaN(v)) { v = null; if (brut) douteux++; }
        var p = a.split(":"), cible = p[0] === "cc" ? d.moyennes : p[0] === "fac" ? d.facultatifs : d.epreuves;
        if (v === "D" && !(p[0] === "cc" && R.disciplines.some(function (x) { return x.id === p[1] && x.dispensable; }))) v = null;
        cible[p[1]] = v;
      });
      var r = C.calculer(R, d);
      r.nom = noms.join(" ") || "—";
      r.incomplet = r.cc.manquantes.length > 0 || douteux > 0;
      return r;
    });
    afficher();
  }

  var colonnes = [
    { id: "nom", nom: "Élève", val: function (r) { return r.nom; } },
    { id: "cc", nom: "Contr. continu", val: function (r) { return r.cc.valeur; } }
  ].concat(R.epreuves.map(function (ep, k) {
    var courts = { francais: "Fr.", maths: "Maths", hg: "HG", emc: "EMC", sciences: "Sciences", oral: "Oral" };
    return { id: "ep" + k, nom: courts[ep.id] || ep.nom, ep: k, val: function (r) { return r.epreuves[k].note; } };
  })).concat([
    { id: "moyep", nom: "Épreuves", val: function (r) { return r.moyEpreuves; } },
    { id: "finale", nom: "Finale", val: function (r) { return r.finale; } },
    { id: "mention", nom: "Résultat", val: function (r) { return r.finale; } }
  ]);

  function afficher() {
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
      h += "<th scope='col' tabindex='0' data-col='" + c.id + "' aria-sort='" + s + "'>" + c.nom + "</th>";
    });
    h += "</tr></thead><tbody>";
    res.forEach(function (r) {
      h += "<tr" + (r.incomplet ? " class='incomplet' title='Moyennes manquantes ou illisibles'" : "") + ">";
      h += "<th scope='row'>" + echap(r.nom) + "</th><td>" + f(r.cc.valeur) + "</td>";
      r.epreuves.forEach(function (e) { h += "<td" + (e.source === "estimee" ? " class='est'" : "") + ">" + f(e.note, 1) + "</td>"; });
      h += "<td>" + f(r.moyEpreuves) + "</td><td class='fin'>" + f(r.finale) + "</td>";
      h += "<td>" + (r.palier ? "<span class='m' data-p='" + r.palier.id + "'>" + r.palier.court + "</span>" : "—") + "</td></tr>";
    });
    tab.innerHTML = h + "</tbody>";
    tab.querySelectorAll("thead th").forEach(function (th) {
      var go = function () {
        var c = th.dataset.col;
        tri = { col: c, sens: tri.col === c ? -tri.sens : (c === "nom" ? 1 : -1) };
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
    if (inc) h += "<div><b>" + inc + "</b><span>⚠ données incomplètes</span></div>";
    $("synthese").innerHTML = h;
  }

  function echap(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---------- export ---------- */
  function exporter() {
    var q = function (s) { s = String(s); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var n = function (x) { return x === null ? "" : x.toFixed(2).replace(".", ","); };
    var lignesCsv = [["Élève", "Contrôle continu"].concat(R.epreuves.map(function (e) { return e.nom; })).concat(["Moyenne épreuves", "Note finale", "Résultat", "Épreuves estimées"]).map(q).join(";")];
    resultats.forEach(function (r) {
      lignesCsv.push([q(r.nom), n(r.cc.valeur)].concat(r.epreuves.map(function (e) { return n(e.note); }))
        .concat([n(r.moyEpreuves), n(r.finale), q(r.palier ? r.palier.court : ""), r.nbEstimees]).join(";"));
    });
    var blob = new Blob(["﻿" + lignesCsv.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "dnbsim-estimations.csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ---------- événements ---------- */
  $("fichier").addEventListener("change", function (e) {
    var fi = e.target.files[0];
    if (!fi) return;
    var lec = new FileReader();
    lec.onload = function () {
      var txt = lec.result;
      // Exports Excel/Pronote parfois en Windows-1252 : on relit si des caractères sont cassés
      if (/�/.test(txt)) {
        var l2 = new FileReader();
        l2.onload = function () { charger(l2.result); };
        l2.readAsText(fi, "windows-1252");
      } else charger(txt);
    };
    lec.readAsText(fi, "utf-8");
    e.target.value = "";
  });
  $("btn-colle").addEventListener("click", function () { charger($("colle").value); });
  $("btn-export").addEventListener("click", exporter);
  $("btn-imprimer-classe").addEventListener("click", function () { window.print(); });

  window.__dnbClasse = { charger: charger, deviner: deviner, resultats: function () { return resultats; } };
})();
