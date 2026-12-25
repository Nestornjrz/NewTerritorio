---
name: publicar
description: Publica la app de Territorio Nuevo en GitHub Pages - revisa, sube VERSION si hace falta, hace el commit, sube a main y confirma que quedó publicada. Usar cuando Nestor pide publicar, subir o hacer commit de los cambios.
argument-hint: "[mensaje del commit]"
---

# Publicar

Mensaje sugerido por Nestor (puede estar vacío): $ARGUMENTS

1. **Ver qué se va a subir.** `git fetch origin`, `git status -sb` y `git diff`. Si `main` está atrasada respecto de `origin/main`, o hay cambios que no son de este trabajo, decirlo antes de seguir. Si no hay nada para subir, avisar y terminar.
2. **`VERSION`.** Si cambió algún archivo de la app (todo lo que no sea `tests/`, `tools/`, `.claude/`, `.github/`, `README.md`, `CLAUDE.md` o `.gitignore`), subir `VERSION` en `sw.js` uno más que lo publicado (`git show origin/main:sw.js`). Una sola vez por publicación.
3. **Revisar.** `node tools/antes-de-publicar.mjs` y, si cambió la app, a la vez `node tools/probar/recorrido.mjs <carpeta temporal>`. Mirar las fotos, sobre todo las de lo que cambió. Si algo falla, no publicar: explicarlo.
4. **Preguntar.** Mostrar los archivos, la `VERSION` y el mensaje del commit, en español, y esperar el sí de Nestor. Haber escrito `/publicar` no reemplaza este paso.
5. **Commit y push, en dos comandos separados,** así la revisión automática corre antes de cada uno. Agregar los archivos por su nombre, no con `git add -A`. Después, `git push origin main`. Si la revisión bloquea, corregir la causa; nunca saltarla.
6. **Confirmar, las dos cosas a la vez:**

   ```sh
   R=Nestornjrz/NewTerritorio; H=$(git rev-parse HEAD)
   (for i in $(seq 1 25); do s=$(gh run list -R $R --workflow pruebas.yml --commit $H --json status,conclusion,url --jq '.[0]|"\(.status) \(.conclusion) \(.url)"'); case "$s" in completed*) break;; esac; sleep 4; done; echo "Pruebas: $s") &
   (for i in $(seq 1 20); do p=$(gh api repos/$R/pages/builds/latest --jq '.status+" "+.commit'); [ "$p" = "built $H" ] && break; sleep 5; done; echo "Pages: $p") &
   wait; curl -s https://nestornjrz.github.io/NewTerritorio/sw.js | grep 'const VERSION'
   ```

   Tiene que decir `completed success`, `built` con este commit y la `VERSION` nueva. Si no, decir qué falta; no darlo por publicado.
7. **Avisar.** Si cambió la app: que Nestor cierre y vuelva a abrir la app en el celular. Si no cambió, decir que no tiene que hacer nada.
