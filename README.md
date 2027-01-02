# Landing de distribuidores · costarica.codexresearchlab.com

Página para captar distribuidores (Costa Rica y Panamá). Fuente:
`codex-research/landing-distribuidores/`. Desde el 2026-12-07 vive aquí y no en
la tienda; `/distribuidores/` de la tienda sólo redirige. Hasta el 2027-01-01 el
dominio fue `distribuidores.codexresearchlab.com`, que ahora redirige aquí (repo
`landing-distribuidores-redir`).

- Sitio propio: no carga nada de la tienda. `landing.css` trae al principio lo
  mínimo que antes daba `styles.css`; `track.js` es copia del bloque `REATrack`
  de `ecommerce-template/cart.js` (manda la ruta `/distribuidores/` para que el
  panel Embudo siga la misma serie).
- `landing.js` y `landing.css` van con `?v=` en `index.html`: subir la versión
  al cambiarlos.
- El formulario manda a `hooks.codexresearchlab.com/distribuidor.php`, que sólo
  acepta este dominio, el anterior y el de la tienda. Las opciones de las preguntas están
  aquí y en `whatsapp-webhook/distribuidores-lib.php`: cambiar ambas.
- Los enlaces a la tienda llevan `rg=lp` (salta el aviso de investigador; el
  host está en `LANDING_HOSTS` de `layout.js`).
- Publicar = commit + push en esta carpeta (GitHub Pages). `CNAME` y
  `.nojekyll` no se borran.
