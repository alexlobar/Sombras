# Ejército de Sombras

Juego personal de defensa en carril para el móvil en horizontal: Jinwoo defiende
la Barrera invocando un ejército de sombras contra lo que sale de las Puertas.
Mecánicas inspiradas en *Army of Darkness: Defense* y ambientación de *Solo
Leveling*. **Proyecto personal, no comercial**; todo el arte y el sonido se
generan por código. El diseño completo está en [DISENO.md](DISENO.md).

Versión actual: **alpha 0.1.0**.

---

## Cómo probarlo

### En el PC (rápido)

Doble clic en `index.html`. Funciona con `file://` porque los scripts son
clásicos (no módulos). Se juega con el teclado:

| Tecla | Acción |
|---|---|
| ← → o A D | Mover a Jinwoo |
| 1 – 5 | Invocar las sombras del equipo |
| Q / E | Habilidades |
| Esc, P o Espacio | Pausa |

Abierto así no hay modo sin conexión ni instalación; para eso, publícalo.

### En el móvil (GitHub Pages) — recomendado

Android solo instala una web como app desde una dirección `https://`. Con
GitHub Pages es gratis y es lo mismo que ya haces con tus otras apps.

1. En [github.com](https://github.com) pulsa **+** → *New repository*. Nombre:
   `sombras` (o el que quieras). Márcalo **Public** y créalo.
2. En el repositorio vacío pulsa *uploading an existing file*.
3. Entra **dentro** de la carpeta `EjercitoSombras`, pulsa `Ctrl+A` y arrastra
   la selección (los archivos sueltos y las carpetas `css` y `js`).
   > No arrastres la carpeta entera desde fuera: los archivos quedarían un nivel
   > más abajo y Pages no encontraría el `index.html`.

   Pulsa *Commit changes*.
4. **Settings** → **Pages** → *Branch*: `main`, carpeta `/ (root)` → *Save*.
5. Espera un minuto: tu juego estará en `https://alexlobar.github.io/sombras/`.

En el móvil abre esa dirección con **Chrome** y pulsa **Instalar el juego** en
la pantalla de inicio del propio juego.

> Como ya tienes otras apps instaladas en `alexlobar.github.io`, el menú ⋮ de
> Chrome puede ofrecerte «Abrir app» (la otra) en vez de instalar esta. Por eso
> el juego trae su propio botón **Instalar el juego**: úsalo siempre.

Queda con su icono, a pantalla completa, en horizontal y funcionando sin conexión.

- **iPhone (Safari):** compartir → *Añadir a pantalla de inicio*.
- **PC (Chrome/Edge):** icono de instalar en la barra de direcciones, o jugar en
  la pestaña sin más.

### Actualizar la versión que tienes en el móvil

1. Sube la versión en **tres sitios** que deben coincidir:
   - `VERSION` (y `BUILD_DATE`) en `js/utils.js`;
   - `CACHE` en `sw.js` (`ejercito-sombras-v0.1.1`, por ejemplo);
   - `data-build` en `index.html`.
2. En el repositorio: *Add file* → *Upload files*, arrastra los archivos
   cambiados (respetando sus carpetas) y *Commit changes*.
3. En el móvil, abre el juego con conexión: la versión nueva se instala sola y
   se aplica al recargar (nunca a mitad de una batalla).

*Ajustes → Esta instalación* muestra la versión, la caché y el espacio usado.

### Tu partida

Se guarda solo en el navegador del dispositivo. **PC y móvil no se
sincronizan.** Para pasarla de uno a otro o no perderla: *Ajustes → Guardar
copia* (en el móvil se comparte como `.txt`, por ejemplo a Drive) y
*Cargar copia* en el destino (acepta `.json` y `.txt`).

### Modo pruebas (alpha)

En *Ajustes → Modo pruebas*: +500 oro, +1 nivel y Desbloquear todo. En la pausa
de la batalla hay **Ganar ya** para saltar combates. Úsalo para probar las
pantallas sin farmear; *Borrar la partida* lo deja todo como nuevo.

### Qué apuntar cuando pruebes

- Puertas que se hacen muy fáciles o muy difíciles (y con qué nivel/mejoras).
- Botones pequeños, toques que no responden, cosas tapadas por el pulgar.
- Tirones (sobre todo con muchas unidades) y el modelo de móvil.
- Textos o reglas que no se entienden.

---

## Archivos

| Archivo | Qué hace |
|---|---|
| `index.html` | Pantallas y HUD; carga los scripts en orden |
| `css/styles.css` | Estilo «ventana del Sistema», HUD y pantallas |
| `js/utils.js` | Versión, utilidades e iconos SVG |
| `js/data.js` | **Todos los números**: sombras, enemigos, jefes, habilidades, Puertas, mejoras |
| `js/store.js` | Partida en `localStorage` (`ejercito-sombras.v1`), copias de seguridad |
| `js/audio.js` | Efectos de sonido sintetizados (Web Audio) |
| `js/battle.js` | Simulación de la batalla (sin dibujo) |
| `js/render.js` | Dibujo en el lienzo: personajes, escenarios, efectos, cámara |
| `js/ui.js` | Pantallas, HUD, ventanas y mensajes del Sistema |
| `js/app.js` | Arranque, navegación, bucle de juego, controles, instalación |
| `sw.js` | Caché sin conexión (solo borra sus propias cachés `ejercito-sombras-v…`) |
| `manifest.json`, `icon*.png`, `icon.svg` | Instalación como app |

## Decisiones

- Sin librerías ni compilación, como el resto de tus apps.
- Simulación a paso fijo (1/60 s): la velocidad x2 y los móviles lentos dan el
  mismo resultado.
- Oleadas con semilla fija por Puerta: cada Puerta es siempre igual, para poder
  comparar al equilibrar.
- Arte y sonido generados por código: nada sacado del anime ni del juego original.
