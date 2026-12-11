# Ejército de Sombras — Documento de diseño

> Proyecto personal, sin ánimo de lucro y que no se va a comercializar. Toma
> **mecánicas** de *Army of Darkness: Defense* (Backflip Studios, 2011) y la
> **ambientación** de *Solo Leveling* (Chugong). No usa arte, música, sonidos ni
> textos de ninguna de las dos obras: todo el dibujo se genera por código y los
> sonidos se sintetizan en el propio navegador.

Versión del documento: alpha 0.1.2 (11/12/2026).

---

## 1. Qué es

Un juego de defensa en carril para el móvil en horizontal. A la izquierda está
la **Barrera** (un obelisco de cristal que hay que proteger); a la derecha, la
**Puerta** por la que salen los monstruos. Entre medias, Jinwoo, el cazador, se
mueve a izquierda y derecha mientras invoca **sombras** que avanzan solas y
luchan contra lo que sale de la Puerta.

Se gana cuando se han despejado todas las oleadas (y el jefe, si lo hay). Se
pierde si cae la Barrera **o si cae Jinwoo**.

## 2. Lo que hemos sacado de Army of Darkness: Defense

Fuentes consultadas (reseñas y fichas, no el juego): Wikipedia, TouchArcade,
Pocket Gamer, Gamezebo (reseña, avance y entrevista a Julian Farrior),
148Apps, HonestGamers, Dread Central, Common Sense Media, SuperCheats y la ficha
de Android en APKPure.

| Mecánica del original | Cómo la hemos traído |
|---|---|
| Un solo carril horizontal, castillo a la izquierda y enemigos desde la derecha | Igual: Barrera a la izquierda, Puerta a la derecha, mundo de 1600 px con cámara que sigue al cazador |
| El héroe (Ash) se mueve manteniendo pulsado izquierda/derecha y ataca solo | Jinwoo: botones ◀ ▶ (o mantener el dedo en el campo), ataca solo cuerpo a cuerpo y lanza dagas a distancia |
| El héroe tiene que pasar por encima del botín para recogerlo (riesgo/recompensa) | Oro y maná caen al suelo y Jinwoo los recoge al pisarlos; desaparecen a los 14 s |
| Si muere el héroe, pierdes | Igual. Para compensar, se cura solo si pasa 3 s sin recibir daño |
| Recurso de invocación que se recarga solo + bonus que sueltan los enemigos | **Maná**: sube por segundo y algunos enemigos sueltan cristales |
| Unidades normales ilimitadas y unidades especiales únicas | Soldado, Arquero, Lancero y las sombras comunes extraídas sin límite; Iron, Igris, Tusk, Kaisel, Tank y Beru solo uno a la vez y con recarga si mueren |
| Antes de cada nivel eliges qué unidades y poderes llevas | Preparación: hasta **5 sombras** y **2 habilidades** |
| Poderes con recarga | Habilidades solo con recarga (sin coste de maná) |
| El oro se conserva aunque pierdas | Igual: perder también da oro y experiencia, para que repetir sirva |
| Mejoras del castillo (vida, recurso, arqueros en la muralla, botín) | Barrera (vida), Cristal (maná/s), Centinelas (arqueros en la Barrera), Botín (% de oro) |
| Mejorar unidades con oro | Cada sombra sube hasta nivel 10 (+15 % de vida y daño por nivel) |
| Niveles con jefe | Jefes con habilidades: golpe en área, invocar, frenesí |

Lo que **no** hemos copiado: nombres, personajes, frases, el Necronomicón, la
estética de la película, la música y los niveles concretos.

## 3. Lo que cambia por Solo Leveling

- **Jinwoo** es el héroe; sube de nivel con la experiencia de cada muerte
  (dentro de la batalla, con curación completa al subir).
- **Ventana de estado** al estilo «Sistema»: 3 puntos por nivel para Fuerza,
  Agilidad, Vitalidad, Inteligencia y Percepción. Rango de cazador según nivel.
- **Puertas** de rango E a S, con **Puertas Rojas** (7 y 8).
- **¡Levántate!**: los enemigos caídos dejan un cadáver unos segundos; la
  habilidad los alza como sombras temporales.
- **Extracción de sombras**: al vencer a ciertos jefes aparece la pantalla
  «Extracción de sombra» y, al pulsar ¡Levántate!, la sombra se une al ejército
  (Igris en la 3, Iron en la 4, Tusk en la 6, Kaisel en el Castillo del
  Demonio, Tank en la 8 y Beru en la 10).
- **Sombras comunes por caza**: el juego cuenta cuántos enemigos de cada tipo
  has abatido (entre todas las batallas, ganes o pierdas). Al llegar a la cifra,
  el Sistema avisa en plena batalla y la sombra se une al acabar.
- **Castillo del Demonio**: Puerta especial que se abre al despejar la 6, con
  demonios, brujos, sabuesos infernales y un guiverno volador como jefe. Al
  despejarla se abren sus **pisos** (ver más abajo).
- **Jefes con nombre**: Igris (Puerta 3), Kargalgan (Puerta 6) y Baruka
  (Puerta 7); Kasaka, Cerbero, Vulcan, Baran y la Estatua del Dios en las
  Puertas especiales y los pisos.
- **Cazadores aliados**: Lee Joo-Hee, Yoo Jinho, Baek Yoonho, Choi Jong-In y
  Cha Hae-In acuden a la «llamada de ayuda» unos segundos.
- **Cambio de clase**: Nigromante (Puerta 3) y Monarca de las Sombras (Puerta 10).
  **El aspecto de Jinwoo cambia con la clase**: Rango E (chaqueta, sin aura),
  Nigromante (abrigo largo y estela azul) y Monarca (abrigo con armadura, ojos
  morados y aura grande).
- Mensajes del Sistema en ventanas azules brillantes y alertas en rojo.

## 4. Sistemas y números (alpha)

Todos los números están en `js/data.js` para poder equilibrar sin tocar la lógica.

### Sombras

| Sombra | Maná | Papel | Cómo se consigue |
|---|---|---|---|
| Soldado | 10 | Cuerpo a cuerpo barato | Desde el principio |
| Arquero | 15 | A distancia, frágil | Puerta 1 |
| Lancero | 20 | Alcance medio, +50 % contra bestias | Puerta 2 |
| Caballero de sombra | 24 | Primera línea con escudo, armadura 30 % | Abatir 10 caballeros del templo |
| Mago de sombra | 30 | Bolas de fuego en área desde atrás | Abatir 8 chamanes orcos |
| Arquero gélido | 20 | A distancia, sus flechas ralentizan | Abatir 15 elfos de hielo |
| Hormiga de sombra | 18 | Muy rápida, roba vida al morder | Abatir 30 hormigas soldado |
| Iron (única) | 45 | Tanque con escudo, armadura 35 % | Extracción, Puerta 4 |
| Igris (única) | 60 | Caballero de élite, golpes rápidos | Extracción, Puerta 3 |
| Tusk (única) | 65 | Mago: bolas de fuego en área | Extracción, Puerta 6 |
| Kaisel (única) | 70 | Dragón volador: caza a los que atacan a distancia | Extracción, Castillo del Demonio |
| Tank (única) | 90 | Oso: empuja y golpea en área | Extracción, Puerta 8 |
| Beru (única) | 120 | Hormiga rey: roba vida | Extracción, Puerta 10 |

### Habilidades (se llevan 2)

| Habilidad | Recarga | Efecto | Se consigue |
|---|---|---|---|
| Tormenta de dagas | 8 s | Ráfaga de dagas: 220 % de daño a todo lo de delante | Inicio |
| Embestida | 6 s | Salto hacia delante atravesando enemigos (160 %), invulnerable | Inicio |
| ¡Levántate! | 14 s | Alza cadáveres cercanos como sombras | Puerta 3 |
| Sed de sangre | 18 s | Enemigos cercanos más lentos y vulnerables | Puerta 5 |
| Intercambio de sombras | 25 s | Jinwoo vuelve a la Barrera y se cura un 25 % | Puerta 7 |
| Autoridad del Gobernante | 22 s | Onda que daña y empuja todo lo de delante | Puerta 9 |

### Cazadores aliados (se lleva 1)

Se elige en la preparación de cada Puerta. En batalla, el botón dorado (tecla R)
lo llama: aparece junto a Jinwoo, no se le puede atacar, se va al acabar su
tiempo y su fuerza sale del daño de Jinwoo. La primera llamada está lista a los
pocos segundos de empezar.

| Cazador | Dura | Recarga | Qué hace | Se consigue |
|---|---|---|---|---|
| Lee Joo-Hee (sanadora) | 10 s | 45 s | Cura a Jinwoo y a las sombras cercanas, y un poco la Barrera | Puerta 1 |
| Yoo Jinho (escudo) | 12 s | 55 s | Protege la Barrera: recibe un 70 % menos de daño y el oro de las bajas se duplica | Puerta 2 |
| Baek Yoonho (tigre blanco) | 10 s | 50 s | Carga por el carril empujando y luego pelea con las garras | Puerta 5 |
| Choi Jong-In (fuego) | 10 s | 60 s | Bolas de fuego sobre los grupos; alcanza a los voladores | Puerta 7 |
| Cha Hae-In (espada) | 10 s | 60 s | Corre al frente y barre a los enemigos en área | Puerta 9 |

### Armas de Jinwoo

| Arma | Efecto | Se consigue |
|---|---|---|
| Dagas de acero | Sin efectos | Inicio |
| Colmillo de Kasaka | +15 % de daño; veneno: 30 % más durante 3 s | Vencer a Kasaka |
| Dagas del Rey Demonio | +35 % de daño; uno de cada cuatro golpes salta en rayo a 2 enemigos cercanos | Vencer a Baran (piso 20) |

Al conseguir un arma mejor se equipa sola; se cambia en la Ventana de estado.

### Puertas especiales y pisos

- **Guarida de Kasaka** (rango D, tras la Puerta 2): serpientes venenosas que
  ralentizan; la jefa Kasaka suelta su colmillo.
- **Templo de Cartenon** (rango S, tras la Puerta 9): estatuas con hacha y la
  **Estatua del Dios**, que no se mueve y dispara rayos por los ojos.
- **Pisos del Castillo del Demonio**: modo sin fin con récord. Solo se puede
  entrar al siguiente piso que no hayas superado; cada piso es un poco más
  fuerte. Guardianes: Cerbero en el piso 1 y cada 5 pisos (o el guiverno),
  **Vulcan** en los pisos 10, 30, 50… y **Baran** en los 20, 40, 60…
- **Ataques con aviso**: Vulcan, Baran y la Estatua marcan círculos en el suelo
  (naranjas, azules o rojos) y el golpe cae un segundo después. Baran y la
  Estatua apuntan primero a Jinwoo: muévete en cuanto los veas.

### Misión diaria y Zona de penalización (0.1.5)

Como el «entrenamiento» que el Sistema le pone a Jinwoo. Se abre al despejar la
Puerta 1 y cambia a medianoche (hora del móvil).

- **3 tareas al día**, sorteadas con la fecha como semilla (el mismo día salen
  las mismas). La primera siempre es abatir enemigos; las otras dos salen de:
  invocar sombras, usar habilidades, despejar 2 Puertas o pisos, ganar con 3
  estrellas, vencer jefes, alzar sombras con ¡Levántate!, llamar al cazador y
  superar pisos del castillo (estas tres, solo si ya las tienes).
- Las cifras suben con las Puertas despejadas (P = 0–10): abatir 60 + 10·P,
  invocar 25 + 3·P, habilidades 8 + P, alzar 5 + P. Con el bot salen en 2–4
  batallas.
- Cuenta **todo**: ganar, perder o abandonar. El Sistema avisa en la batalla en
  cuanto una tarea llega a su cifra; lo que depende de ganar se suma al acabar.
- Recompensa automática al completar las tres: 80 + 30·P de oro, 3 puntos de
  estado y una caja aleatoria (40 %: +50 % de oro; 35 %: 40 % de la experiencia
  del nivel; 25 %: +1 punto).
- **Zona de penalización**: si el último día que jugaste no completaste la
  misión, hoy aparece (botón con «!», tarjeta arriba en Puertas y en la Misión
  diaria). Es opcional y dura solo ese día. Desierto con sol rojo; no hay
  oleadas: salen grupos de **ciempiés** sin parar, cada vez más seguidos, y un
  **ciempiés gigante** a los 18 s y luego cada 22 s (hasta cada 10). Hay que
  aguantar **2 minutos** sin que caigan Jinwoo ni la Barrera. Si aguantas:
  100 + 25·P de oro y 1 punto de estado; si caes, no pierdes nada y puedes
  repetir ese día.

### Batalla

- Preparación de 3,5 s, oleadas generadas con semilla fija por Puerta (siempre
  iguales), 9 s entre oleadas (2,5 s si el campo está vacío; **se alarga** si
  quedan más de 8 enemigos en pie, para que no se amontonen).
- Máximo 30 sombras en el campo. Velocidad x1 / x2.
- **Voladores** (Kaisel y el guiverno): van por encima del carril, se dan la
  vuelta para perseguir a su objetivo y prefieren a los que atacan a distancia.
  Les alcanzan los ataques a distancia, Jinwoo, los jefes y otros voladores; el
  cuerpo a cuerpo normal solo cuando bajan a morder.
- Estrellas según la vida que le queda a la Barrera (80 % / 40 %).
- Recompensa completa la primera vez y la mitad al repetir.

### Equilibrado

Se ha probado con una simulación sin gráficos en la que un «bot» muy simple
juega toda la campaña desde cero (invoca sin parar, se queda detrás de la
primera línea, gasta el oro en lo más barato y repite la Puerta anterior cuando
pierde). Resultado tras los ajustes: completa las 10 Puertas en unas 2 horas de
juego, con las Puertas 1–5 a la primera y teniendo que farmear algo en la 6, 8,
9 y 10. Un jugador de verdad debería ir más rápido. Es el punto de partida; el
equilibrio fino saldrá de tus partidas.

Con Kaisel y las sombras comunes (0.1.2) se repitió la simulación con un bot que
elige mazo según la Puerta. La primera versión de las sombras nuevas dejaba la
campaña en la mitad de tiempo (demasiada ventaja), así que se rebajaron; ahora
rinden parecido a las sombras de siempre en lugar de sustituirlas sin más. El
Castillo del Demonio sale a la primera o segunda con el nivel de la Puerta 6–7,
y la Puerta 8 sigue siendo la más dura (lo que tumba al bot es que cae Jinwoo,
no la elección de sombras).

En la 0.1.3 el bot también llama a su cazador cuando hay lío o sale el jefe.
Con cazadores la campaña baja de unas 2 h a algo menos de 1 h para el bot (sin
ellos, la Puerta 6 le cuesta 5–6 intentos; con Baek Yoonho sale a la primera),
pero las Puertas 9, 10 y el Templo siguen pidiendo varios intentos. Kasaka sale
a la primera tras la Puerta 2. El Templo se acortó (Estatua del Dios de 9000 a
6500 de vida y una oleada menos) porque duraba más de 9 minutos. En los pisos,
el piso 10 tenía una oleada extra además de Vulcan y era un muro: ahora todos
los pisos tienen 3 oleadas y los de jefe algo menos de presupuesto. Con todo
mejorado, el bot sube hasta el 19 sin problemas y Baran (piso 20) le cae hacia
el nivel 25–28 de Jinwoo: es el reto final para conseguir sus dagas.

En la 0.1.5 el bot probó la Zona de penalización con el progreso de cada Puerta
(6 intentos por punto). La primera versión era demasiado dura: Jinwoo caía casi
siempre hacia el segundo 110 (9 de 50). Se rebajó la fuerza de los ciempiés
(×0,65 + 0,12 por Puerta despejada) y el ritmo de salida; ahora aguanta unos 3
de cada 4 intentos y casi todos los fallos llegan en los últimos 10 segundos.
Lo que tumba al bot es siempre que cae Jinwoo, nunca la Barrera.

## 5. Técnica

- HTML + CSS + JavaScript sin librerías ni compilación, como el resto de apps.
- Lienzo (`canvas`) con simulación a paso fijo de 1/60 s; arte vectorial
  dibujado por código (siluetas, ojos brillantes, fondos con paralaje).
- Sonido sintetizado con Web Audio (sin archivos).
- Partida en `localStorage` (clave `ejercito-sombras.v1`), copia de seguridad
  exportable/importable.
- PWA con service worker (funciona sin conexión), pantalla completa y
  orientación horizontal.

## 6. Hoja de ruta

### Alpha (ahora)
- [x] Campaña de 10 Puertas, 8 sombras, 6 habilidades, 4 mejoras de Barrera.
- [x] Ventana de estado, extracción de sombras, cambio de clase.
- [x] Jinwoo con dibujo propio (0.1.1).
- [x] Kaisel volador, Puerta especial «Castillo del Demonio» y 4 sombras comunes
      que se extraen abatiendo enemigos (0.1.2).
- [x] Cazadores aliados, jefes con nombre, Kasaka y su colmillo, Templo de
      Cartenon, pisos sin fin del castillo (Cerbero, Vulcan, Baran), armas y
      aspecto de Jinwoo según su clase (0.1.3).
- [x] Apartado «Novedades» con el historial de versiones y aviso de versión
      nueva (0.1.4).
- [x] Misión diaria del Sistema y Zona de penalización con ciempiés (0.1.5).
- [x] Copia de seguridad y modo pruebas (+500 oro, +1 nivel, desbloquear todo,
      abrir la Zona de penalización).
- [ ] Jugarla en el móvil y apuntar: dificultad, controles, tamaño de botones,
      rendimiento, cosas que no se entienden.

### Beta
- Más sombras (p. ej. Bellion) y más enemigos voladores.
- Más equipo para Jinwoo (hoy solo armas) y una tienda.
- Arte mejor: sprites dibujados a mano o recursos con licencia libre (CC0), nunca
  arte sacado del anime ni del juego original.
- Música generada o con licencia libre.
- Ajuste fino de la dificultad con tus notas de la alpha.

### Más adelante (opcional)
- APK instalable (PWABuilder, sin herramientas en el PC) y prueba interna de
  Google Play si algún día quieres compartirlo con amigos.
- iOS y PC: ya funciona como web; en iPhone se añade a la pantalla de inicio
  desde Safari.
