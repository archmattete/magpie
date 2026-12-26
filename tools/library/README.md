# Libreria di Maggie

Pagina privata dell'utente con le scene, i suoni e le immagini dell'app. Si aggiorna dopo ogni pubblicazione che li cambia, quando la nuova versione è online.

1. Dalla radice del repository, con `D` = una cartella vuota nello scratchpad:
   - `python3 tools/library/images.py D` (note, pose, tesori, piume, loghi, suoni)
   - `node tools/library/record.js D <scene cambiate>` (senza nomi le registra tutte, circa 3 minuti; i nomi sono in `LIST`)
   - `python3 tools/library/build.py D` (copertine, durate, data, pagina)
2. Scena, suono o posa nuovi: aggiungili in `LIST` (`record.js`), `COVER` (`build.py`) e negli elenchi `S`, `A`, `PN` (`index.html`). Simboli delle carte cambiati: rifai le immagini in `img/`.
3. Se una scena viene sostituita e la vecchia può servire da confronto, tienila tra le «Prove passate»: file `x-<nome>.mp4` e `.jpg`, riga in `S` con `1` in fondo.
4. Pubblica con `publish_files` sull'artifact esistente, mai uno nuovo: trovalo con `list_artifacts`, titolo «Libreria di Maggie», poi `list_files`. Modo `patch`, solo i file cambiati più `index.html` e `data.js`; quelli non nominati restano. Non caricare `data.json`.
5. Dopo la pubblicazione: `python3 tools/library/check.py --fatto`, poi committa `stato.json`. Senza `--fatto` lo script dice se la libreria è indietro: va lanciato a ogni pubblicazione dell'app. Non vede le modifiche alla schermata di avvio (`index.html`, `app.js`, `style.css`): se cambia, registra di nuovo `avvio`.
6. Resta privata: solo dati di esempio, mai quelli veri dell'utente.
