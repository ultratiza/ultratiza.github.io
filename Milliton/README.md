# Milliton

**Usar online (sin instalar):** https://ultratiza.github.io/Milliton/

![Milliton Demo](assets/demo.gif)

Aplicación de lienzo infinito inspirada en **Milton** (`serge-rgb/milton`), compatible con archivos `.mlt` (v1–v10), que agrega herramientas de selección, copiar/pegar, formas predefinidas, creador de formas propias e importación de imágenes como capas separadas.

## Ejecución

- **Online (navegador / celular / tablet):** [https://ultratiza.github.io/Milliton/](https://ultratiza.github.io/Milliton/)
- **Ejecutable de escritorio (Windows):** doble click en `Milliton.exe` (no requiere Python).
- **Lanzador alternativo de escritorio:** doble click en `Milliton.bat`.
- **Versión de navegador:** doble click en `Milliton-Browser.bat` (o `python milliton.py --browser`).

## Compatibilidad con `.mlt` e imágenes

En **Opciones** puedes activar o desactivar el guardado de capas de imágenes y elegir el modo:
1. **Embebido en el mismo `.mlt`:** guarda un `.mlt` v10 estándar con un bloque extra (`MLLT`) al final para las imágenes. El Milton original abre los trazos vectoriales y Milliton abre trazos e imágenes desde un único archivo.
2. **`.mlt` puro + archivo adjunto (`.mlt.milliton.json`):** guarda el `.mlt` sin bytes extra y un JSON aparte con las capas de imágenes.
3. **Solo `.mlt` estándar:** desactivando el guardado de imágenes.

## Atajos principales

| Atajo | Acción |
| --- | --- |
| `B` / `E` / `I` | Pincel / Borrador / Cuentagotas |
| `L` / `R` | Línea / Rectángulo (atajos originales de Milton) |
| `S` / `K` | Selección rectangular / Selección lazo |
| `U` / `A` / `T` | Formas / Grilla de batalla / Texto |
| `H` o `Espacio + Arrastrar` | Mover lienzo |
| `Shift + Mover mouse` | Cambiar tamaño del pincel/borrador en vivo |
| `[` / `]` | Disminuir / aumentar tamaño del pincel |
| `1`–`9`, `0` | Opacidad del pincel (`10%` a `100%`) |
| `Rueda` o `Ctrl + Arrastrar` | Zoom (también `Ctrl + =` / `Ctrl + -`) |
| `Alt + Arrastrar` o `Alt + Rueda` | Rotar lienzo |
| `` ` `` (mantener) | Peek Out (alejar temporalmente la vista) |
| `Ctrl + 0` | Restablecer vista (100%, 0°) |
| `G` | Alternar grilla (Cuadrada / Hexagonal / Desactivada) |
| `M` / `Tab` | Ocultar barra de menú / Ocultar toda la interfaz |
| `Ctrl` al arrastrar forma o escalar selección | Bloquear proporción |
| `Ctrl+Z` / `Ctrl+Shift+Z` (`Ctrl+Y`) | Deshacer / Rehacer |
| `Ctrl+C` / `Ctrl+X` / `Ctrl+V` / `Ctrl+D` | Copiar / Cortar / Pegar / Duplicar |
| `Ctrl+N` / `Ctrl+O` / `Ctrl+S` / `Ctrl+E` | Nuevo / Abrir `.mlt` / Guardar `.mlt` / Exportar PNG |
| `Ctrl+Shift+I` | Importar imagen como capa separada |

---

## Licencia y Derechos de Autor

**Milliton** se distribuye bajo la **GNU General Public License v3.0 (GPL-3.0)**, la misma licencia que la aplicación original **Milton**. Consulta el texto completo en [LICENSE.txt](LICENSE.txt).

### Atribución al proyecto original
- **Milton** — Copyright (c) 2015–presente Sergio Gonzalez (`serge-rgb`).
- Repositorio original: https://github.com/serge-rgb/milton
- Licencia original: GNU General Public License v3.0 (GPL-3.0).

Milliton es una implementación independiente en HTML5/JavaScript y C#/.NET inspirada en Milton, diseñada para ser compatible con el formato binario `.mlt` documentado en el código fuente original de Milton (`src/persist.cc`, `src/canvas.h`, `src/stroke.h`). Todo el código nuevo de Milliton y sus extensiones se publican igualmente bajo **GPL-3.0**.
