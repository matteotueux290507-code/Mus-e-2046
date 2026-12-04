/* =========================================================
   Musée 2046 — Cyber Escape Challenge « Opération Mnémosyne »
   Les réponses ne sont jamais écrites en clair : on compare des
   empreintes SHA-256 (Web Crypto). Les fragments obtenus sont
   chiffrés en AES-GCM avec une clé dérivée de la bonne réponse.
   Tout est simulé : aucune vraie faille dans le site.
   ========================================================= */
(() => {
  "use strict";

  const STORE = "musee2046_escape";
  const NEEDED = 3;

  /* ---------- Empreintes et fragments chiffrés ---------- */
  const SECRETS = {
    web:       { h: "2f6611c2d1d0700c1b155d49e1148578c594ecb06846e6424467615cecdc710c", f: "5NdQkdqIgI/q2LnJ.vfciibNgGU0E3tiCxx7aVWuUY8MdmT+nHBBhbyO/eSv5BUCVxi/C5vEd73l+t4jzEjhiOLxBOfy+6lqblK//52Tzmpw1ZBZ0R1XA1GKqW47hYWGsMqnWqag=" },
    crypto:    { h: "87bdce9568db4f204945cb711eb1cd433051aa1e095e944dcffb4608ae3a57e7", f: "xjpDfvDi93bYHWh9.96tb/FZSSIQKIKFr9U5YtjRHqwOk3aDhhsHEYC/cF9Anbg0cY+bIkJkXChqEtK0zY5EnXpx5/i+QqwIRjSQQIxd0P1/RpLyOAebjOwtIoSH4R/SWFGo=" },
    forensics: { h: "7b3dcb32b39a4b7fb3ece08eb8a6416d503b80667b49a3032a7a61c87a9467c7", f: "VgVcUa7utVYFmuUR.Xk4quwHGQk20QH131rjXCBYrZhqRuviuC1Cy1pFsSaa4JipTLWrXxuGyKOFmgsgV7G6yQqCIQ6IM8K1ActFkvKzNnXj3cGy31D/UWxQ=" },
    network:   { h: "676fc103b31c7cb3aee0338ed7c6490795180fa8eaa7c36579c6a1894d391710", f: "H7tOo4ZdKXgXOlfb.qxOrEySeubbJSTB8YM6PV0MkoAAZjqIxo7ZLXwGb+FShW7kdGCnAdtyBvqblnGE5bGDWd8buWfvXWtGGvPqlR/wRWKkTMGtWDwpIck+xHO4alp/us9MxFv0xlvZwlnOk4IyQrNWjodMRbFtAtlUYDuex" },
    reverse:   { h: "46bb1f4744dbb36f2f21a1e6bc2c7f541d74479c7bad5c1c2fa3d2c1126465a9", f: "hYH7J5yFWDSvp/Tm.oN77BbEbYPWd52aJyihP3h7wARKmXVkujCFjBss3HIJGEKhfXMb0cGBRzkxxWzGR7kroECh27hF6KGlv+2b9hUNfoijyb5CL3KJhelUJ" },
    final:     { h: "da0a00a05ed35b036b4eb4a34f63edd59d12bfac0f2a1892cf22d955ddce18ae", f: "EICqY70m+H4YmrSO.hkXGFZWDc5YUIHAN2cyyx9qcX9nMRYjzDmtNrwrGb+hK9YAkG+rKAzl55W/f9Lz2jDsauurUNsZ1uaQyvTSBdIhpfZLWL8wa9wZSUUX2wy7MwMX2lCjpyBx+dno83xoF9Kbcgi4IcmpVjpgFWzc079um2Pk0NRAo522HIoTgf7K8F4AoOiENz5z+/lvqrT2mRPVVxKn+nAHaqFJ+EanJMrP+sxG04oeP3QOJ" },
    portal:    { h: "6b0a062950a925f1105bad83567796a47567939217d357b44d95c1bd70daf6c8", f: "PApL2FfAgbTaakRq.Pw5mWelkVeu2vvwsfex9SIGn/Hb607yhqcAagd8=" }
  };

  /* ---------- Outils crypto ---------- */
  const enc = new TextEncoder();
  const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
  const hasCrypto = !!(window.crypto && crypto.subtle);

  async function sha256(text) {
    const buf = await crypto.subtle.digest("SHA-256", enc.encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  }
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function unseal(secret, blob) {
    const [iv, ct] = blob.split(".").map(b64);
    const raw = await crypto.subtle.digest("SHA-256", enc.encode("m2046|" + norm(secret)));
    const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct));
  }
  const check = async (id, input) => hasCrypto && (await sha256(norm(input))) === SECRETS[id].h;

  /* ---------- État sauvegardé ---------- */
  const fresh = () => ({ briefed: false, solved: {}, frags: {}, hints: {}, role: "visiteur", start: null, end: null, finalMsg: "" });
  let state;
  try { state = { ...fresh(), ...JSON.parse(localStorage.getItem(STORE) || "{}") }; } catch { state = fresh(); }
  const save = () => localStorage.setItem(STORE, JSON.stringify(state));

  const BRANCHES = ["web", "crypto", "forensics", "network", "reverse"];
  const solvedCount = () => BRANCHES.filter(b => state.solved[b]).length;
  const hintCount = () => Object.values(state.hints).reduce((a, b) => a + b, 0);

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (sel, root = document) => root.querySelector(sel);

  /* =========================================================
     Énigmes
     ========================================================= */
  const VIGENERE = "Skprg, mum w'Isjsgpye. Pw gzjsvw hp Qaiesdcai k'sfzei szpg yi ese SEFAXP. Rr pw htw n twvdsarw : ppw fsmzprvvk hf zbcskpye q'staeexaiyrrrl.";

  function vigenereDecode(text, key) {
    const k = norm(key).replace(/[^a-z]/g, "");
    if (!k) return text;
    let j = 0;
    return text.replace(/[a-z]/gi, ch => {
      const base = ch === ch.toUpperCase() ? 65 : 97;
      const shift = k.charCodeAt(j++ % k.length) - 97;
      return String.fromCharCode(((ch.charCodeAt(0) - base - shift + 26) % 26) + base);
    });
  }

  const LOGS = [
    ["02:41:03", "10.0.2.14", "GET", "/api/vitrines/07/status", 200, "312 o", "PodiaGuide-beacon/2.1"],
    ["02:41:09", "10.0.2.15", "GET", "/api/vitrines/08/status", 200, "309 o", "PodiaGuide-beacon/2.1"],
    ["02:43:27", "91.198.174.192", "GET", "/", 200, "18 Ko", "MuseumCrawler/2046 (+bot)"],
    ["02:43:28", "91.198.174.192", "GET", "/robots.txt", 200, "96 o", "MuseumCrawler/2046 (+bot)"],
    ["02:43:31", "91.198.174.192", "GET", "/index.html#inventions", 200, "18 Ko", "MuseumCrawler/2046 (+bot)"],
    ["02:47:52", "185.20.46.66", "GET", "/admin", 404, "0 o", "curl/9.4"],
    ["02:47:53", "185.20.46.66", "GET", "/wp-login.php", 404, "0 o", "curl/9.4"],
    ["02:47:53", "185.20.46.66", "GET", "/.env", 404, "0 o", "curl/9.4"],
    ["02:47:54", "185.20.46.66", "GET", "/backup.zip", 404, "0 o", "curl/9.4"],
    ["02:47:55", "185.20.46.66", "GET", "/api/", 200, "211 o", "curl/9.4"],
    ["02:49:10", "10.0.2.14", "GET", "/api/vitrines/07/status", 200, "312 o", "PodiaGuide-beacon/2.1"],
    ["02:49:16", "10.0.2.15", "GET", "/api/vitrines/08/status", 200, "309 o", "PodiaGuide-beacon/2.1"],
    ["02:52:40", "185.20.46.66", "POST", "/api/login", 401, "64 o", "python-requests/4.1"],
    ["02:52:41", "185.20.46.66", "POST", "/api/login", 401, "64 o", "python-requests/4.1"],
    ["02:52:41", "185.20.46.66", "POST", "/api/login", 401, "64 o", "python-requests/4.1"],
    ["02:52:42", "185.20.46.66", "POST", "/api/login", 401, "64 o", "python-requests/4.1"],
    ["02:52:44", "185.20.46.66", "POST", "/api/login", 200, "1 Ko", "python-requests/4.1"],
    ["02:55:00", "10.0.3.7", "GET", "/api/backup/start", 200, "120 o", "Mnemosyne-Backup/1.0"],
    ["02:55:02", "10.0.3.7", "PUT", "/api/backup/chunk/1", 201, "64 o", "Mnemosyne-Backup/1.0"],
    ["02:55:04", "10.0.3.7", "PUT", "/api/backup/chunk/2", 201, "64 o", "Mnemosyne-Backup/1.0"],
    ["02:55:06", "10.0.3.7", "PUT", "/api/backup/chunk/3", 201, "64 o", "Mnemosyne-Backup/1.0"],
    ["02:55:09", "10.0.3.7", "GET", "/api/backup/done", 200, "88 o", "Mnemosyne-Backup/1.0"],
    ["02:57:21", "10.0.2.14", "GET", "/api/vitrines/07/status", 200, "312 o", "PodiaGuide-beacon/2.1"],
    ["02:58:02", "10.0.1.3", "GET", "/api/salles/01/temperature", 200, "41 o", "ArbreCentrale-sensor/0.9"],
    ["03:01:13", "185.20.46.66", "GET", "/api/souvenirs?page=1", 200, "4 Ko", "python-requests/4.1"],
    ["03:01:14", "185.20.46.66", "GET", "/api/souvenirs?page=2", 200, "4 Ko", "python-requests/4.1"],
    ["03:03:47", "185.20.46.66", "GET", "/api/souvenirs/export?format=zip", 200, "48,2 Mo", "python-requests/4.1"],
    ["03:04:02", "91.198.174.192", "GET", "/escape.html", 200, "9 Ko", "MuseumCrawler/2046 (+bot)"],
    ["03:05:30", "185.20.46.66", "POST", "/api/mnemosyne/encrypt", 202, "72 o", "python-requests/4.1"],
    ["03:05:31", "10.0.2.14", "GET", "/api/vitrines/07/status", 503, "0 o", "PodiaGuide-beacon/2.1"],
    ["03:05:31", "10.0.2.15", "GET", "/api/vitrines/08/status", 503, "0 o", "PodiaGuide-beacon/2.1"],
    ["03:06:10", "10.0.1.3", "GET", "/api/salles/01/temperature", 503, "0 o", "ArbreCentrale-sensor/0.9"],
    ["03:07:12", "185.20.46.66", "PUT", "/media/vitrine-07.jpg", 201, "57 Ko", "ChronoShop/3.1"],
    ["03:09:44", "10.0.3.7", "GET", "/api/backup/start", 503, "0 o", "Mnemosyne-Backup/1.0"]
  ];

  const REV = [0x59, 0x44, 0x4f, 0x47, 0x53, 0x5e, 0x1f, 0x25];
  const revCheck = s => s.length === REV.length && [...s].every((c, i) => ((c.charCodeAt(0) ^ 0x2a) + i) === REV[i]);

  const INVENTIONS = [
    ["2026", "Salle 03", "L'Archipel de la Nuit de l'Info", "archipel"],
    ["2028", "Salle 04", "Les Bio-Ciseaux « Neo-CRISPR »", "neo-crispr"],
    ["2029", "Salle 01", "Le Béton à Mycélium Auto-Réparateur", "mycelium"],
    ["2030", "Salle 02", "Les Chaussettes GPS « PodiaGuide »", "podiaguide"],
    ["2034", "Salle 03", "Les Lunettes de Traduction LSF", "lsf"],
    ["2036", "Salle 02", "Le Vélo-Lave-Linge Mécanique", "pedalier"],
    ["2041", "Salle 01", "Les Arbres-Centrales « Photosynthèse »", "photosynthese"],
    ["2046", "Salle 04", "L'Ascenseur Orbital « Séléné-1 »", "selene"]
  ];

  const PUZZLES = {
    web: {
      cat: "Web Security", room: "Salle 03 · Numérique", icon: "</>", title: "Le portail du conservateur",
      story: `L'Archipel de la Nuit de l'Info héberge le <strong>portail conservateur</strong> du musée. L'Effaceur s'en est servi pour entrer.
        Récupérez le <strong>code d'accès</strong> affiché aux conservateurs. Le portail n'est pas plus malin que celui qui l'a codé…`,
      question: "Code d'accès du portail",
      placeholder: "ex : XXXXXXXX-0000",
      hints: [
        "Un développeur pressé laisse souvent des notes dans le code source. Regardez celui du portail… puis celui de cette page du musée (Ctrl+U ou clic droit › Afficher le code source).",
        "Le portail lit le cookie « role » pour décider qui est conservateur. Dans l'onglet Cookies, remplacez « visiteur » par « conservateur », puis rechargez."
      ],
      render: renderWeb
    },
    crypto: {
      cat: "Cryptography", room: "Salle 04 · Santé & Espace", icon: "🔑", title: "Le message de Séléné",
      story: `Un message de l'Effaceur a été intercepté sur l'antenne de l'ascenseur orbital. Son en-tête indique :
        <code>cipher=vigenere ; key=nom de code de la dernière invention exposée au musée (lettres seules)</code>.`,
      question: "Mot de passe du coffre",
      placeholder: "un mot",
      hints: [
        "La frise chronologique de l'accueil va de 2026 à 2046. Quelle est l'invention de 2046 et quel est son nom de code ?",
        "L'ascenseur orbital s'appelle « Séléné-1 ». La clé (lettres seules, sans accent) est SELENE."
      ],
      render: renderCrypto
    },
    forensics: {
      cat: "Digital Forensics", room: "Salle 01 · Climat", icon: "🔍", title: "La photo de la vitrine 07",
      story: `À 03:07, la photo officielle de la vitrine 07 (Béton à Mycélium) a été remplacée. Téléchargez la pièce à conviction et
        analysez-la : <strong>quel pseudo</strong> a retouché la photo ?`,
      question: "Pseudo de l'auteur de la retouche",
      placeholder: "un pseudo",
      hints: [
        "Une image contient plus que des pixels : métadonnées, commentaires, logiciel utilisé… Passez-la dans l'analyseur ci-dessus (ou exiftool / strings si vous les avez).",
        "Dans un JPEG, les segments COM (0xFFFE) sont des commentaires en texte. Cherchez le champ « Edited-By »."
      ],
      render: renderForensics
    },
    network: {
      cat: "Network Security", room: "Salle 02 · Quotidien", icon: "⇄", title: "Les journaux du réseau",
      story: `Les balises PodiaGuide et les capteurs des salles parlent au serveur toute la nuit. Quelque part dans ces journaux,
        quelqu'un a <strong>volé l'archive des souvenirs</strong>. Quelle est son adresse IP ?`,
      question: "Adresse IP de l'exfiltration",
      placeholder: "ex : 0.0.0.0",
      hints: [
        "Le réseau interne du musée utilise des adresses 10.0.x.x. Un robot d'indexation public lit aussi les pages… sans rien voler.",
        "Repérez l'IP qui teste /admin, /.env et /wp-login.php (erreurs 404), force la connexion (401 puis 200) et télécharge un export très lourd."
      ],
      render: renderNetwork
    },
    reverse: {
      cat: "Reverse Engineering", room: "Salle 03 · Numérique", icon: "⚙", title: "Le firmware des Lunettes LSF",
      story: `L'Effaceur a reprogrammé le verrou de la vitrine des Lunettes LSF. Voici la fonction extraite du firmware :
        retrouvez le <strong>code qu'elle accepte</strong>.`,
      question: "Code du verrou",
      placeholder: "8 caractères",
      hints: [
        "![] vaut false et !![] vaut true. Pour chaque position i, la fonction exige que (code du caractère XOR 0x2a) + i soit égal à _0x3a[i].",
        "Inversez le calcul : caractère = (_0x3a[i] − i) XOR 0x2a. Pour i = 0 : (0x59 − 0) ^ 0x2a = 0x73, soit « s »."
      ],
      render: renderReverse
    },
    final: {
      cat: "Coffre MNÉMOSYNE", room: "Salle des archives", icon: "◎", title: "La clé maîtresse",
      story: `Vos fragments décrivent l'invention dont le <strong>mot-clé</strong> déverrouille MNÉMOSYNE.
        Croisez-les avec la collection du musée et éliminez les fausses pistes.`,
      question: "Mot-clé de l'invention",
      placeholder: "mot-clé",
      hints: [
        "Prenez chaque fragment et barrez les inventions qui ne le respectent pas. Trois fragments suffisent à n'en garder qu'une.",
        "Salle 01 ou 04 et entre 2035 et 2045 : une seule invention correspond."
      ],
      render: renderFinal
    }
  };

  /* ---------- Rendus spécifiques ---------- */
  function renderWeb(box) {
    box.innerHTML = `
      <div class="sim-browser">
        <div class="sim-url"><span class="sim-lock">🔒</span><span>https://portail.musee2046.local/conservateur</span></div>
        <div class="sim-tabs" role="tablist">
          <button type="button" role="tab" data-tab="page" aria-selected="true">Page</button>
          <button type="button" role="tab" data-tab="source" aria-selected="false">Source</button>
          <button type="button" role="tab" data-tab="cookies" aria-selected="false">Cookies</button>
        </div>
        <div class="sim-view" data-view="page"></div>
        <div class="sim-view" data-view="source" hidden><pre class="cx-code">${esc(`<form id="login" action="/api/login">
  <input name="user"> <input name="pass" type="password">
</form>
<!-- Gérard : la liste des rôles est dans ma note de
     maintenance, dans le code source de la page escape.html -->
<script>
  if (getCookie("role") === ROLE_CONSERVATEUR) {
    showPanel();            // affiche le code d'accès
  } else {
    showLogin();
  }
</script>`)}</pre></div>
        <div class="sim-view" data-view="cookies" hidden>
          <table class="sim-table"><thead><tr><th>Nom</th><th>Valeur</th><th>Domaine</th></tr></thead>
            <tbody>
              <tr><td>session_id</td><td><code>a91f…e03</code></td><td>portail.musee2046.local</td></tr>
              <tr><td>role</td><td><label class="sr-only" for="sim-role">Valeur du cookie role</label><input id="sim-role" class="cx-input sim-cookie" value="${esc(state.role)}" spellcheck="false" autocomplete="off"></td><td>portail.musee2046.local</td></tr>
            </tbody></table>
          <button type="button" class="cx-btn" id="sim-reload">⟳ Recharger la page</button>
        </div>
      </div>`;
    const showTab = t => box.querySelectorAll("[data-tab]").forEach(b => {
      const on = b.dataset.tab === t;
      b.setAttribute("aria-selected", on);
      box.querySelector(`[data-view="${b.dataset.tab}"]`).hidden = !on;
    });
    box.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));
    const page = box.querySelector('[data-view="page"]');
    const drawPage = async () => {
      const ok = await check("portal", state.role);
      if (ok) {
        const code = await unseal(state.role, SECRETS.portal.f);
        page.innerHTML = `<div class="sim-panel ok"><strong>Bienvenue, conservateur.</strong><p>Code d'accès du jour :</p><code class="sim-big">${esc(code)}</code></div>`;
      } else {
        page.innerHTML = `<div class="sim-panel"><strong>Portail conservateur</strong><p class="cx-muted">Rôle détecté : <code>${esc(state.role)}</code> — accès réservé.</p>
          <form class="sim-login" novalidate><label>Identifiant <input class="cx-input" autocomplete="off"></label><label>Mot de passe <input class="cx-input" type="password" autocomplete="off"></label><button class="cx-btn" type="submit">Connexion</button><p class="sim-err" aria-live="polite"></p></form></div>`;
        page.querySelector("form").addEventListener("submit", e => { e.preventDefault(); page.querySelector(".sim-err").textContent = "Identifiants invalides. (Ce formulaire n'est qu'une façade…)"; });
      }
    };
    box.querySelector("#sim-reload").addEventListener("click", async () => {
      state.role = box.querySelector("#sim-role").value.trim().slice(0, 40) || "visiteur";
      save(); await drawPage(); showTab("page");
    });
    drawPage();
  }

  function renderCrypto(box) {
    box.innerHTML = `
      <pre class="cx-code cx-cipher">${esc(VIGENERE)}</pre>
      <div class="tool">
        <label for="vig-key">Déchiffreur Vigenère — clé :</label>
        <input id="vig-key" class="cx-input" spellcheck="false" autocomplete="off" placeholder="clé">
        <pre class="cx-code cx-plain" id="vig-out" aria-live="polite">${esc(VIGENERE)}</pre>
      </div>`;
    const out = box.querySelector("#vig-out");
    box.querySelector("#vig-key").addEventListener("input", e => { out.textContent = vigenereDecode(VIGENERE, e.target.value); });
  }

  function renderForensics(box) {
    box.innerHTML = `
      <div class="tool">
        <a class="cx-btn" href="escape/vitrine-07.jpg" download="vitrine-07.jpg">⬇ Télécharger vitrine-07.jpg</a>
        <label class="drop" id="drop">
          <input type="file" id="fx-file" accept="image/*,.jpg,.jpeg" class="sr-only">
          <span>Déposez le fichier ici ou <u>choisissez-le</u> pour l'analyser</span>
        </label>
        <button type="button" class="cx-btn cx-btn-ghost" id="fx-direct">Analyser la pièce à conviction directement</button>
        <pre class="cx-code" id="fx-out" aria-live="polite">&gt; analyseur en attente d'un fichier…</pre>
      </div>`;
    const out = box.querySelector("#fx-out");
    const analyse = (name, buf) => { out.textContent = analyseFile(name, new Uint8Array(buf)); };
    const fromFile = f => f && f.arrayBuffer().then(b => analyse(f.name, b));
    box.querySelector("#fx-file").addEventListener("change", e => fromFile(e.target.files[0]));
    const drop = box.querySelector("#drop");
    ["dragover", "dragenter"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add("over"); }));
    ["dragleave", "drop"].forEach(t => drop.addEventListener(t, () => drop.classList.remove("over")));
    drop.addEventListener("drop", e => { e.preventDefault(); fromFile(e.dataTransfer.files[0]); });
    box.querySelector("#fx-direct").addEventListener("click", () =>
      fetch("escape/vitrine-07.jpg").then(r => r.arrayBuffer()).then(b => analyse("vitrine-07.jpg", b))
        .catch(() => { out.textContent = "> Lecture directe impossible ici (page ouverte en file://). Téléchargez le fichier puis déposez-le dans l'analyseur."; }));
  }

  function analyseFile(name, d) {
    const hex = [...d.slice(0, 16)].map(b => b.toString(16).padStart(2, "0")).join(" ");
    const lines = [`$ fileinfo ${name}`, `taille      : ${d.length} octets`, `magic bytes : ${hex}`];
    const isJpeg = d[0] === 0xff && d[1] === 0xd8;
    lines.push(`type        : ${isJpeg ? "JPEG (FF D8)" : d[0] === 0x89 ? "PNG" : "inconnu"}`);
    if (isJpeg) {
      lines.push("", "$ jpeg-segments");
      const names = { 0xe0: "APP0 (JFIF)", 0xe1: "APP1 (EXIF)", 0xed: "APP13 (IPTC)", 0xfe: "COM (commentaire)", 0xdb: "DQT", 0xc0: "SOF0", 0xc4: "DHT", 0xda: "SOS" };
      let i = 2;
      while (i + 4 <= d.length && d[i] === 0xff) {
        const m = d[i + 1], len = (d[i + 2] << 8) | d[i + 3];
        let line = `0x${i.toString(16).padStart(5, "0")}  FF${m.toString(16).toUpperCase()}  ${(names[m] || "segment").padEnd(18)} ${len} o`;
        if (m === 0xfe) line += `\n           └─ « ${new TextDecoder("latin1").decode(d.slice(i + 4, i + 2 + len))} »`;
        lines.push(line);
        if (m === 0xda) break;
        i += 2 + len;
      }
    }
    lines.push("", "$ strings -n 8 (extrait)");
    let cur = "", found = [];
    for (let i = 0; i < Math.min(d.length, 4096) && found.length < 12; i++) {
      const c = d[i];
      if (c >= 32 && c < 127) cur += String.fromCharCode(c);
      else { if (cur.length >= 8) found.push(cur); cur = ""; }
    }
    return lines.concat(found).join("\n");
  }

  function renderNetwork(box) {
    box.innerHTML = `
      <div class="tool">
        <label for="net-filter">Filtrer (IP, méthode, chemin, code…) :</label>
        <input id="net-filter" class="cx-input" spellcheck="false" autocomplete="off" placeholder="ex : 404, POST, 10.0.">
        <div class="net-wrap"><table class="net-table">
          <thead><tr><th>Heure</th><th>IP source</th><th>Méth.</th><th>Chemin</th><th>Code</th><th>Taille</th><th>User-Agent</th></tr></thead>
          <tbody id="net-body"></tbody></table></div>
        <p class="cx-muted" id="net-count"></p>
      </div>`;
    const body = box.querySelector("#net-body"), count = box.querySelector("#net-count");
    const draw = q => {
      const rows = LOGS.filter(r => !q || r.join(" ").toLowerCase().includes(q.toLowerCase()));
      body.innerHTML = rows.map(r => `<tr class="c${String(r[4])[0]}">${r.map(v => `<td>${esc(v)}</td>`).join("")}</tr>`).join("");
      count.textContent = `${rows.length} / ${LOGS.length} lignes — access.log, nuit du 03/03/2046`;
    };
    box.querySelector("#net-filter").addEventListener("input", e => draw(e.target.value.trim()));
    draw("");
  }

  function renderReverse(box) {
    const code = `var _0x3a=[0x59,0x44,0x4f,0x47,0x53,0x5e,0x1f,0x25];
function _0x5c1f(_0xs){
  if(_0xs['length']!==_0x3a['length'])return![];
  for(var _0xi=0x0;_0xi<_0xs['length'];_0xi++){
    if(((_0xs['charCodeAt'](_0xi)^0x2a)+_0xi)!==_0x3a[_0xi])
      return![];
  }
  return!![];
}`;
    box.innerHTML = `
      <pre class="cx-code">${esc(code)}</pre>
      <div class="tool">
        <label for="rev-try">Banc d'essai — exécuter _0x5c1f(…) :</label>
        <div class="row"><input id="rev-try" class="cx-input" spellcheck="false" autocomplete="off" placeholder="candidat"><button type="button" class="cx-btn" id="rev-run">Exécuter</button></div>
        <pre class="cx-code" id="rev-out" aria-live="polite">&gt; _0x5c1f("…")</pre>
      </div>`;
    const run = () => {
      const v = box.querySelector("#rev-try").value;
      box.querySelector("#rev-out").textContent = `> _0x5c1f(${JSON.stringify(v)})\n< ${revCheck(v)}`;
    };
    box.querySelector("#rev-run").addEventListener("click", run);
    box.querySelector("#rev-try").addEventListener("keydown", e => { if (e.key === "Enter") run(); });
  }

  function renderFinal(box) {
    const frags = BRANCHES.filter(b => state.frags[b]).map(b => `<li>${esc(state.frags[b])}</li>`).join("");
    box.innerHTML = `
      <h4 class="cx-sub">Fragments récupérés (${solvedCount()} / 5)</h4>
      <ul class="frag-list">${frags}</ul>
      <h4 class="cx-sub">Collection du musée — cliquez pour barrer</h4>
      <ul class="inv-list">${INVENTIONS.map(([y, s, t, k]) =>
        `<li><button type="button" class="inv" aria-pressed="false"><span class="inv-y">${y}</span><span class="inv-s">${s}</span><span class="inv-t">${esc(t)}</span><code>${k}</code></button></li>`).join("")}</ul>`;
    box.querySelectorAll(".inv").forEach(b => b.addEventListener("click", () => {
      b.classList.toggle("crossed"); b.setAttribute("aria-pressed", b.classList.contains("crossed"));
    }));
  }

  /* =========================================================
     Arbre de mission (SVG)
     ========================================================= */
  const svg = $("#cx-tree");
  const NS = "http://www.w3.org/2000/svg";
  const POS = {
    briefing: [500, 80],
    web: [110, 310], crypto: [305, 310], forensics: [500, 310], network: [695, 310], reverse: [890, 310],
    final: [500, 530]
  };
  const SHORT = { web: "WEB", crypto: "CRYPTO", forensics: "FORENSICS", network: "NETWORK", reverse: "REVERSE" };

  const nodeStatus = id => {
    if (id === "briefing") return state.briefed ? "solved" : "open";
    if (id === "final") return state.solved.final ? "solved" : (state.briefed && solvedCount() >= NEEDED ? "open" : "locked");
    return state.solved[id] ? "solved" : (state.briefed ? "open" : "locked");
  };

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  let lastStatus = {};
  function drawTree() {
    svg.innerHTML = "";
    const defs = el("defs", {}, svg);
    const glow = el("filter", { id: "glow", x: "-50%", y: "-50%", width: "200%", height: "200%" }, defs);
    el("feGaussianBlur", { stdDeviation: "6", result: "b" }, glow);
    const merge = el("feMerge", {}, glow);
    el("feMergeNode", { in: "b" }, merge); el("feMergeNode", { in: "SourceGraphic" }, merge);

    const edges = el("g", { class: "edges" }, svg);
    BRANCHES.forEach(b => {
      const [x, y] = POS[b];
      const [bx, by] = POS.briefing, [fx, fy] = POS.final;
      el("path", { d: `M${bx},${by + 92} C${bx},${by + 170} ${x},${y - 130} ${x},${y - 50}`, class: "edge " + (state.briefed ? "lit" : "") }, edges);
      el("path", { d: `M${x},${y + 110} C${x},${y + 160} ${fx},${fy - 120} ${fx},${fy - 58}`, class: "edge " + (state.solved[b] ? "lit solved" : "") }, edges);
    });

    ["briefing", ...BRANCHES, "final"].forEach(id => {
      const st = nodeStatus(id);
      const [x, y] = POS[id];
      const p = PUZZLES[id];
      const g = el("g", { class: `node ${st}`, transform: `translate(${x},${y})`, tabindex: st === "locked" ? "-1" : "0", role: "button",
        "aria-label": `${id === "briefing" ? "Briefing" : p.title} — ${{ locked: "verrouillé", open: "disponible", solved: "résolu" }[st]}`,
        "aria-disabled": st === "locked" ? "true" : "false", "data-id": id }, svg);
      if (lastStatus[id] && lastStatus[id] !== st) g.classList.add("pop");
      const r = id === "final" ? 52 : 46;
      el("circle", { r: r + 10, class: "halo" }, g);
      if (id === "final") el("polygon", { points: hexPoints(r), class: "shape" }, g);
      else el("circle", { r, class: "shape" }, g);
      const icon = el("text", { class: "icon", y: 9, "text-anchor": "middle" }, g);
      icon.textContent = st === "locked" ? "🔒" : st === "solved" ? "✓" : (id === "briefing" ? "!" : p.icon);
      const lab = el("text", { class: "label", y: r + 30, "text-anchor": "middle" }, g);
      lab.textContent = id === "briefing" ? "BRIEFING" : id === "final" ? "COFFRE" : SHORT[id];
      if (id !== "briefing") {
        const sub = el("text", { class: "sublabel", y: r + 52, "text-anchor": "middle" }, g);
        sub.textContent = id === "final" ? `${Math.min(solvedCount(), NEEDED)} / ${NEEDED} fragments` : p.room.split(" · ")[0];
      }
      if (st !== "locked") {
        g.addEventListener("click", () => openNode(id));
        g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openNode(id); } });
      } else {
        g.addEventListener("click", () => toast(id === "final" ? `Il faut ${NEEDED} fragments pour attaquer le coffre.` : "Acceptez d'abord la mission (BRIEFING)."));
      }
      if (id === currentId) g.classList.add("current");
      lastStatus[id] = st;
    });
  }
  const hexPoints = r => Array.from({ length: 6 }, (_, i) => {
    const a = Math.PI / 6 + i * Math.PI / 3;
    return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");

  /* =========================================================
     Console
     ========================================================= */
  const panel = $("#cx-panel"), consoleBox = $("#cx-console"), consoleTitle = $("#cx-console-title");
  let currentId = null;

  function openNode(id) {
    currentId = id;
    drawTree();
    if (id === "briefing") return openBriefing();
    const p = PUZZLES[id];
    const solved = !!state.solved[id];
    const used = state.hints[id] || 0;
    consoleTitle.textContent = `mnemosyne — ${p.cat.toLowerCase()}`;
    panel.innerHTML = `
      <div class="pz-head">
        <span class="pz-cat">${esc(p.cat)}</span><span class="pz-room">${esc(p.room)}</span>
        ${solved ? '<span class="pz-done">✓ RÉSOLU</span>' : ""}
      </div>
      <h3 class="pz-title">${esc(p.title)}</h3>
      <p class="pz-story">${p.story}</p>
      <div class="pz-widget"></div>
      <form class="pz-form" novalidate>
        <label for="pz-answer">${esc(p.question)}</label>
        <div class="row">
          <span class="cx-prompt">&gt;</span>
          <input id="pz-answer" class="cx-input" autocomplete="off" spellcheck="false" placeholder="${esc(p.placeholder)}" ${solved ? "disabled" : ""}>
          <button class="cx-btn" type="submit" ${solved ? "disabled" : ""}>Valider</button>
        </div>
        <p class="pz-feedback" role="status" aria-live="polite"></p>
      </form>
      <div class="pz-hints">
        <button type="button" class="cx-btn cx-btn-ghost" id="pz-hint" ${used >= 2 ? "disabled" : ""}>💡 Indice (${used} / 2)</button>
        <ol class="hint-list">${p.hints.slice(0, used).map(h => `<li>${esc(h)}</li>`).join("")}</ol>
      </div>
      <div class="pz-reward" ${solved && state.frags[id] ? "" : "hidden"}>
        <span>FRAGMENT DÉCHIFFRÉ</span><p>${esc(state.frags[id] || "")}</p>
      </div>`;
    p.render(panel.querySelector(".pz-widget"));
    const form = panel.querySelector(".pz-form");
    form.addEventListener("submit", e => { e.preventDefault(); submit(id, form); });
    panel.querySelector("#pz-hint").addEventListener("click", () => {
      state.hints[id] = Math.min(2, (state.hints[id] || 0) + 1);
      save(); updateStatus();
      const list = panel.querySelector(".hint-list");
      list.innerHTML = p.hints.slice(0, state.hints[id]).map(h => `<li>${esc(h)}</li>`).join("");
      const btn = panel.querySelector("#pz-hint");
      btn.textContent = `💡 Indice (${state.hints[id]} / 2)`;
      btn.disabled = state.hints[id] >= 2;
    });
    focusConsole();
  }

  function openBriefing() {
    consoleTitle.textContent = "mnemosyne — briefing";
    panel.innerHTML = `
      <pre class="cx-code cx-typed">[03:09:58] ALERTE : archive MNÉMOSYNE chiffrée (AES-256)
[03:09:58] Auteur revendiqué : « l'Effaceur »
[03:10:02] 8 / 8 fiches du musée inaccessibles
[03:10:05] Plan de reprise : 5 fragments de clé dispersés dans les salles
[03:10:05] Seuil de reconstruction : ${NEEDED} fragments sur 5</pre>
      <p class="pz-story">Chaque branche de la carte correspond à une salle du musée et à une discipline de la cybersécurité. Faites-les dans l'ordre que vous voulez ;
        chaque réponse juste déchiffre un fragment. Avec ${NEEDED} fragments, le coffre s'ouvre.</p>
      ${state.briefed ? '<p class="pz-done">✓ Mission acceptée. Choisissez une branche sur la carte.</p>'
        : '<button type="button" class="btn-primary cx-accept" id="cx-accept">Accepter la mission</button>'}`;
    const btn = $("#cx-accept");
    if (btn) btn.addEventListener("click", () => {
      state.briefed = true; state.start = state.start || Date.now(); save();
      drawTree(); updateStatus(); openBriefing();
      toast("Mission acceptée : 5 branches débloquées.");
      $("#cx-map").scrollIntoView({ behavior: "smooth", block: "center" });
    });
    focusConsole();
  }

  function focusConsole() {
    consoleBox.classList.remove("boot"); void consoleBox.offsetWidth; consoleBox.classList.add("boot");
  }

  async function submit(id, form) {
    const input = form.querySelector("#pz-answer"), fb = form.querySelector(".pz-feedback");
    const value = input.value;
    if (!value.trim()) { fb.className = "pz-feedback bad"; fb.textContent = "> Saisissez une réponse."; return; }
    if (!hasCrypto) { fb.className = "pz-feedback bad"; fb.textContent = "> Web Crypto indisponible : ouvrez la page en https ou via localhost."; return; }
    if (await check(id, value)) {
      const text = await unseal(value, SECRETS[id].f);
      state.solved[id] = true;
      if (id === "final") { state.finalMsg = text; state.end = state.end || Date.now(); }
      else state.frags[id] = text;
      save();
      fb.className = "pz-feedback good"; fb.textContent = "> ACCÈS AUTORISÉ — empreinte SHA-256 valide.";
      input.disabled = true; form.querySelector("button").disabled = true;
      consoleBox.classList.remove("shake"); consoleBox.classList.add("flash-ok");
      setTimeout(() => consoleBox.classList.remove("flash-ok"), 900);
      const reward = panel.querySelector(".pz-reward");
      if (id !== "final") { reward.hidden = false; typeInto(reward.querySelector("p"), text); }
      drawTree(); updateStatus();
      if (id === "final") setTimeout(showWin, 700);
      else if (solvedCount() === NEEDED) toast("Coffre MNÉMOSYNE débloqué !");
      else toast(`Fragment ${solvedCount()} / 5 récupéré.`);
    } else {
      fb.className = "pz-feedback bad"; fb.textContent = `> ACCÈS REFUSÉ — « ${value.trim().slice(0, 40)} » n'est pas la bonne réponse.`;
      consoleBox.classList.remove("shake"); void consoleBox.offsetWidth; consoleBox.classList.add("shake");
      input.select();
    }
  }

  const reduced = () => document.documentElement.classList.contains("reduced-motion") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  function typeInto(node, text) {
    if (reduced()) { node.textContent = text; return; }
    node.textContent = ""; let i = 0;
    const t = setInterval(() => { node.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(t); }, 18);
  }

  /* ---------- Statut, chrono, toast ---------- */
  const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
  function updateStatus() {
    $("#cx-frags").textContent = `${solvedCount()} / 5`;
    $("#cx-hints").textContent = hintCount();
    $("#cx-time").textContent = state.start ? fmt((state.end || Date.now()) - state.start) : "00:00";
  }
  setInterval(updateStatus, 1000);

  let toastEl;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "cx-toast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add("on");
    clearTimeout(toastEl._t); toastEl._t = setTimeout(() => toastEl.classList.remove("on"), 2600);
  }

  /* ---------- Victoire ---------- */
  const win = $("#cx-win");
  function showWin() {
    $("#cx-win-msg").textContent = state.finalMsg;
    $("#cx-win-stats").innerHTML = `<span>⏱ ${fmt(state.end - state.start)}</span><span>🧩 ${solvedCount()} / 5 fragments</span><span>💡 ${hintCount()} indice(s)</span>`;
    win.hidden = false;
    $("#cx-win-close").focus();
    if (!reduced()) rain();
  }
  $("#cx-win-close").addEventListener("click", () => { win.hidden = true; });
  win.addEventListener("keydown", e => { if (e.key === "Escape") win.hidden = true; });

  function rain() {
    const c = document.createElement("canvas"); c.className = "cx-rain"; c.setAttribute("aria-hidden", "true");
    win.prepend(c);
    const ctx = c.getContext("2d");
    const resize = () => { c.width = innerWidth; c.height = innerHeight; };
    resize();
    const cols = Math.floor(c.width / 16), drops = Array(cols).fill(0).map(() => Math.random() * -40);
    const chars = "01MNEMOSYNE2046";
    const start = performance.now();
    (function frame(t) {
      ctx.fillStyle = "rgba(5,8,12,0.18)"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = "#3dffa8"; ctx.font = "15px ui-monospace, monospace";
      drops.forEach((y, i) => {
        ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * 16, y * 16);
        drops[i] = y * 16 > c.height && Math.random() > 0.975 ? 0 : y + 1;
      });
      if (t - start < 6000 && !win.hidden) requestAnimationFrame(frame); else c.remove();
    })(start);
  }

  /* ---------- Réinitialisation ---------- */
  $("#cx-reset").addEventListener("click", () => {
    if (!confirm("Réinitialiser toute la progression du Cyber Escape ?")) return;
    localStorage.removeItem(STORE);
    state = fresh(); lastStatus = {}; currentId = null;
    panel.innerHTML = '<p class="cx-muted">&gt; Progression effacée. Cliquez sur le nœud <strong>BRIEFING</strong> pour recommencer.</p>';
    consoleTitle.textContent = "mnemosyne — terminal";
    drawTree(); updateStatus();
  });

  /* ---------- Bouton thème (mêmes préférences que l'accueil) ---------- */
  const themeBtn = $("#theme-toggle-btn");
  const paintThemeBtn = () => {
    const dark = document.documentElement.dataset.theme === "dark";
    themeBtn.textContent = dark ? "☀️ Mode clair" : "🌙 Mode sombre";
    themeBtn.setAttribute("aria-label", dark ? "Passer en mode clair" : "Passer en mode sombre");
  };
  themeBtn.addEventListener("click", () => {
    let s = {};
    try { s = JSON.parse(localStorage.getItem("musee2046_settings") || "{}"); } catch {}
    s.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("musee2046_settings", JSON.stringify(s));
    document.documentElement.dataset.theme = s.theme;
    paintThemeBtn();
  });
  paintThemeBtn();

  /* ---------- Démarrage ---------- */
  drawTree();
  updateStatus();
  if (state.solved.final && state.finalMsg) toast("Mission déjà accomplie. Réinitialisez pour rejouer.");
})();
