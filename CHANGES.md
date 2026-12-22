# Registro delle modifiche tra le chat MAGPIE

Una riga per modifica, la più recente in cima (vedi CLAUDE.md, "Aggiornamenti").

- 2026-12-22 · Grafica, avvio e animazioni · v116 — gazza in idle in pixel art (sprite 32 px in magpie-sprites.png, 15 fps): due scenette a caso, «ladra di cifre» (una cifra del valore della collezione luccica, la gazza la stacca dal numero e vola via, poi la cifra torna; suoni soft/star) e «passeggiata» sul fondo (si gira a guardarti inclinando la testa, poi passa dietro il + ed esce a destra); parte dopo 30 s senza tocchi o toccando il logo in alto a sinistra; al primo tocco vola via; più grande e con saltelli sugli schermi larghi; interruttore «Idle magpie» nel Menu → Notifications (localStorage 'magpie:idle'); prove in tools/magpie-pixel (magpie.js, magpie-sprites.png, style.css, index.html, sw.js, notify.js)
- 2026-12-21 · Set, binder e visore carte · v115 — schermata del set: «📷 Scan a binder page» spostato in cima, sotto il riepilogo e sopra Grid / Binder pages (sets.js, sw.js)
- 2026-12-21 · MAGPIE · v114 — menu ⋯: nuovo gruppo «🎲 Play» con la pagina dei giochi; per ora Magic: The Gathering → deck builder (Decks.open), con numero di deck e ultimo creato; il pulsante 🃏 Decks nella fila dei giochi resta (index.html, app.js, style.css, sw.js)
- 2026-12-20 · MAGPIE · v113 — etichette dei set nella wishlist senza distinzione di maiuscole: "M6a: 30th CELEBRATION" e "M6a: 30th Celebration" in un'unica etichetta (i nomi salvati nelle carte non cambiano) (wish.js, sw.js)
- 2026-12-20 · MAGPIE · v112 — selezione multipla anche nella collezione (☑ Select nella barra sopra la lista) con «📁 Move to portfolio», anche nella wishlist; «☑ Select all / ☐ Deselect all»; etichette dei set nella wishlist (filtro salvato in localStorage 'wishSet') (wish.js, index.html, style.css, sw.js)
- 2026-12-20 · Set, binder e visore carte · v111 — scansione binder: immagini illeggibili (TCGplayer, set JP) lette tramite proxy wsrv.nl, tempo massimo per immagine, impronte salvate sul telefono (IndexedDB 'magpie-scan') e ripresa da dove era arrivata, errori mostrati dentro la finestra della scansione (scan.js, style.css, sw.js)
- 2026-12-17 · MAGPIE · v110 — la ricarica automatica dopo un aggiornamento del service worker salta splash e suono (sessionStorage 'quietStart' → classe 'no-splash' su <html>), niente più doppia splash (app.js, index.html, style.css, sw.js)
- 2026-12-17 · Grafica, avvio e animazioni · v109 — suono della splash anticipato e agganciato al tempo dell'animazione del riflesso (parte a 0,38 s; il file si carica subito) (index.html, app.js, sw.js)
- 2026-12-17 · MAGPIE · v108 — portfolio manager: le frecce ▲▼ sostituite dal trascinamento (maniglia ⠿, funziona al tocco e col mouse) (app.js, index.html, style.css, sw.js)
- 2026-12-17 · MAGPIE · v107 — portfolio manager: ▲▼ per riordinare i portfolio, il primo è il principale (riceve gli oggetti dei portfolio eliminati) (app.js, index.html, style.css, sw.js)
- 2026-12-17 · Libri, giochi, film e musica · v106 — videogiochi: più dettagli IGDB, scelta dell'uscita (piattaforma/regione), "Change cover"; funzione Supabase lookup da rideployare (app.js, lookup.js, supabase/functions/lookup/index.ts)
- 2026-12-17 · MAGPIE · CLAUDE.md — aggiornamenti in silenzio tramite questo file; messaggi solo alle chat toccate
- 2026-12-17 · MAGPIE · CLAUDE.md — aggiornamenti mostrati all'utente in una sola riga
- 2026-12-17 · Libri, giochi, film e musica · v105 — "Change cover" per i giochi da tavolo (lookup.js)
- 2026-12-17 · Libri, giochi, film e musica · v104 — logo Powered by BGG, nuovi campi giochi da tavolo, scelta edizione (app.js, lookup.js, style.css, sw.js, powered-by-bgg.svg)
- 2026-12-16 · Sync, avvio e manutenzione · v103 — refreshPrices non sovrascrive le carte di altri dispositivi, errore sync nel menu, supabase-keepalive.yml
- 2026-12-16 · Carte e prezzi · v101–v102 — prezzo e andamento nel visore a schermo intero dei set (sets.js, style.css)
- 2026-12-16 · MAGPIE · v100 — splash con riflesso a sapone sul disegno del logo (1,8 s) e suono Treasure (index.html, style.css, app.js, icon-ink.svg)
