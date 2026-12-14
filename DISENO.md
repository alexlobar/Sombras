# Ejército de Sombras — Documento de diseño

> Proyecto personal, sin ánimo de lucro y que no se va a comercializar. Toma
> **mecánicas** de *Army of Darkness: Defense* (Backflip Studios, 2011) y la
> **ambientación** de *Solo Leveling* (Chugong). No usa arte, música, sonidos ni
> textos de ninguna de las dos obras: todo el dibujo se genera por código y los
> sonidos y la música se sintetizan en el propio navegador.

Versión del documento: alpha 0.2.0 (14/12/2026). El inventario completo del
contenido (y lo que falta de la serie) está en [CONTENIDO.md](CONTENIDO.md).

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
| El héroe (Ash) se mueve manteniendo pulsado izquierda/derecha y ataca solo | Jinwoo: **mantener el dedo en la mitad izquierda o derecha** de la pantalla (sin flechas desde la 0.1.7) y ataca solo, **siempre cuerpo a cuerpo**. Solo hace daño a distancia con dos habilidades que se ganan como en la serie: Mano del Gobernante y Orbe de la Avaricia (0.1.8). Arcos y flechas, solo las sombras |
| El héroe atraviesa a los enemigos: no hace de muro | Igual desde la 0.1.7: Jinwoo pasa entre ellos; los que tiene delante y a su alcance le pegan, y los que deja atrás no se giran y siguen hacia la Barrera |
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
  **El aspecto de Jinwoo cambia con la clase**: Rango E (sudadera, vaqueros y
  zapatillas, sin aura), Nigromante (abrigo largo, ojos azules y estela) y
  Monarca (abrigo con armadura y hombreras, ojos morados y aura grande).
- Mensajes del Sistema en ventanas azules brillantes y alertas en rojo.
- **Diálogos de la historia** (0.1.7) con retratos animados de Jinwoo, el
  Sistema y los cazadores. Los textos son propios: siguen la historia a grandes
  rasgos, sin copiar frases del anime ni del manhwa. Desde la 0.1.8, al extraer
  cada sombra hay una escena corta con su retrato.
- **Color de las sombras** (0.1.8): azul oscuro (humo, contorno, ojos y aura de
  Jinwoo) hasta conseguir el **Orbe de la Avaricia**; desde entonces, morado y
  un 10 % más de daño. En la serie el Orbe es la sangre petrificada de Vulcan y
  potencia la magia; aquí se gana al vencer a Vulcan en el piso 10 y se nota en
  todo el ejército. Los colores están en `SHADE` (`js/data.js`).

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
| Mutilación | 7 s | 5 golpes rapidísimos a lo que tiene justo delante: 70 % cada uno, hasta 3 enemigos. Si no hay nadie cerca, no se gasta | Inicio |
| Embestida | 6 s | Salto hacia delante atravesando enemigos (160 %), invulnerable | Inicio |
| ¡Levántate! | 14 s | Alza cadáveres cercanos como sombras | Puerta 3 |
| Mano del Gobernante (0.1.8) | 9 s | Lanza la daga (140 %, puede ser crítico) a los 3 enemigos más cercanos que tiene delante, hasta 340 px; la daga vuelve sola. Con dos dagas, dos a cada uno. A puñetazos no se puede usar | Vencer a Igris, Puerta 3 |
| Sed de sangre | 18 s | Enemigos cercanos más lentos y vulnerables | Puerta 5 |
| Intercambio de sombras | 25 s | Jinwoo vuelve a la Barrera y se cura un 25 % | Puerta 7 |
| Autoridad del Gobernante | 22 s | Empuja y daña (150 %) a lo que tiene cerca, delante (210 px; antes 420) | Puerta 9 |
| Orbe de la Avaricia (0.1.8) | 16 s | Esfera roja (260 %) que estalla en área (70 px) en el grupo más denso de los 5 enemigos más cercanos, hasta 420 px. Mientras se tenga, sombras moradas y +10 % de daño | Vencer a Vulcan, piso 10 |

Daño por segundo de referencia (en veces el daño de Jinwoo): Mutilación ≈ 1,5
pero solo pegado al enemigo; Mano ≈ 0,47 con una daga y ≈ 0,93 con dos, pero a
distancia. Las partidas que ya habían despejado la Puerta 3 o el piso 10 reciben
la Mano o el Orbe al cargar.

Hasta la 0.1.5 la primera habilidad era «Tormenta de dagas» (dagas lanzadas a
distancia). En la 0.1.6 pasa a ser Mutilación, cuerpo a cuerpo; en la partida
guardada conserva el id `dagas` para no romper nada.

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

### Armas de Jinwoo (0.1.6)

Como en la serie, Jinwoo empieza **a puñetazos** y consigue su primera daga al
despejar la Puerta 1. Todas las armas son de cuerpo a cuerpo; las de distancia
quedan para más adelante. El daño es relativo a la daga de acero (100 %).

| Arma | Daño | Efecto | Se consigue |
|---|---|---|---|
| Puños | 72 % | Golpes un 20 % más rápidos pero muy cortos (alcance 8) | Inicio |
| Daga de acero | 100 % | Sin efectos | Puerta 1 (la suelta el jefe goblin) |
| Colmillo de Kasaka | 115 % | Veneno: 30 % más durante 3 s | Vencer a Kasaka |
| Matacaballeros | 140 % | Atraviesa la mitad de la armadura | Tienda (2200 de oro, tras la Puerta 3) |
| Daga de Baruka | 145 % | Golpes un 12 % más rápidos | Vencer a Baruka (Puerta 7) |
| Dagas del Rey Demonio | 160 % | Una en cada mano; 1 de cada 4 golpes salta en rayo a 2 enemigos | Vencer a Baran (piso 20) |

- **Remate**: cada tercer golpe seguido hace un 60 % más y empuja un poco.
- **Defensa**: Jinwoo pelea en primera línea y recibe un 15 % menos de daño
  (más lo que den las armaduras de la Tienda).
- El dibujo cambia con el arma: guardia de boxeo con los puños, una daga en la
  mano delantera (y directos con la otra) o una daga en cada mano. Cada hoja
  tiene su forma (la de Kasaka curva y verde, la de Baruka larga, las de Baran
  con rayos).

Al conseguir un arma mejor se equipa sola; se cambia en la Ventana de estado.

### Tienda del Sistema (0.1.6)

En la pantalla de inicio. Las cosas que no se pueden comprar aún dicen qué
Puerta hay que despejar.

- **Pociones** (como mucho 9 guardadas y 3 de cada por batalla, 8 s entre una y
  otra): vida (60 de oro, cura el 40 %, tecla Z) y maná (90 de oro, +40 de maná,
  tecla X). En batalla salen arriba a la izquierda, bajo las barras.
- **Armas**: el Matacaballeros.
- **Equipo** (una pieza de cada tipo puesta):

| Pieza | Efecto | Precio | Tras la Puerta |
|---|---|---|---|
| Chaleco de cazador | +40 de vida, −3 % de daño recibido | 250 | 1 |
| Cota de escamas | +110 de vida, −6 % de daño recibido | 1400 | 4 |
| Armadura de caballero negro | +240 de vida y otro 5 %, −10 % de daño recibido | 5200 | 8 |
| Anillo de fuerza | +8 % de daño | 450 | 2 |
| Anillo de rubí rojo | +16 % de daño | 2600 | 6 |
| Anillo del abismo | +25 % de daño, +4 % de crítico | 7500 | 9 |
| Colgante de cristal | +12 % de maná por segundo | 600 | 3 |
| Colgante de arena negra | −10 % de recargas | 3000 | 7 |
| Colgante del Rey | +20 % de maná, −8 % de recargas | 8000 | 10 |

### Invocación automática (0.1.6)

Botón **AUTO** arriba a la derecha (tecla T); se queda guardado para la
siguiente batalla. Invoca por turnos las sombras del equipo en cuanto hay maná
para la que toca, salta las únicas que ya están en el campo o en recarga y
respeta el máximo de 30. Las habilidades, el cazador y las pociones siguen
siendo cosa tuya.

### Logros y títulos (0.1.6)

Cada logro da un título. En la Ventana de estado se lleva **uno puesto** y da su
ventaja. Los que no tienes salen como «???» con la pista y el progreso.

| Título | Logro | Ventaja |
|---|---|---|
| El Jugador | Despejar la Puerta 1 | +5 % de oro |
| Cazador de lobos | Abatir 150 lobos | +12 % de daño contra bestias |
| El que superó la adversidad | Superar la Zona de penalización | +8 % de vida |
| Constancia del Jugador | Completar 7 misiones diarias | −6 % de recargas |
| General de las sombras | Invocar 1000 sombras | +8 % de maná por segundo |
| El que alza a los caídos | Alzar 300 sombras con ¡Levántate! | +1 sombra con ¡Levántate! |
| Cazador de demonios | Abatir 400 demonios del castillo | +8 % de daño |
| Verdugo de jefes | Vencer 30 jefes | +15 % de daño contra jefes |
| Señor del castillo | Llegar al piso 15 del Castillo del Demonio | +15 % de vida de la Barrera |
| Exterminador | Abatir 600 hormigas | +4 % de crítico |

Los contadores de jefes, invocaciones, misiones y Zonas superadas empiezan en
0.1.6; los de bajas por tipo vienen de antes, así que una partida avanzada
recibe al abrir los títulos que ya cumple.

### Música y sonido (0.1.6)

- **Música generada** (Web Audio, sin archivos): una para los menús y otra por
  tipo de Puerta (cueva, bosque, templo, campamento, hielo, colmena, castillo,
  guarida, Cartenon y desierto), cada una con su tempo, escala, acordes, bajo,
  batería y detalles (gotas, viento, gong, tambores de guerra). La melodía se
  sortea al empezar y cambia cada 16 compases. Al salir el jefe se añade una
  capa más intensa; en pausa baja y al acabar se apaga para la fanfarria.
- Ajustes: efectos, música y volumen de la música por separado.
- Cada cazador aliado tiene su llamada (campanillas de Joo-Hee, golpe metálico
  de Jinho, rugido de Yoonho, llamarada de Jong-In, hoja de Hae-In) y el sonido
  de sus golpes.
- **Sonidos propios**: en `js/audio.js`, el bloque `FILES` permite cambiar
  cualquier efecto o música por un archivo de la carpeta `sonidos/` (ver
  README). Si falta el archivo, suena el generado.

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
- **Portal de las oleadas infinitas** (0.1.8, se abre al despejar la Puerta 3;
  id 800): oleadas sin fin generadas con semilla. Cada bloque de 10 oleadas son
  3 portales de la rotación (3 oleadas cada uno, con su decorado y su música; la
  tercera trae a su jefe) y un **gran jefe** en la décima: Cerbero, Baruka, la
  Estatua del Dios, Vulcan y Baran, por turnos. Orden de los portales: 1, 2,
  Kasaka, 3, 4, 5, 6, Castillo del Demonio, 8, 9 y 10. Fuerza de los enemigos
  0,85 + 0,045·n; presupuesto 8 + 1,6·n; los jefes salen con la fuerza de su
  Puerta reescalada a esa altura (los grandes, ×1,15 y con escolta más corta).
  Entre oleadas, 7 s (más lento si sigue vivo un jefe). Se acaba cuando cae
  Jinwoo o la Barrera; guarda el récord y da 12·w + 0,6·w² de oro (w =
  oleadas superadas: 10 → 180, 30 → 900, 50 → 2100). Para probar, el menú de
  pausa tiene «Saltar oleada (pruebas)», como el «Ganar ya» de las Puertas.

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

### Personajes y diálogos (0.1.7)

- **Dibujo** (`js/people.js`): Jinwoo y los cinco cazadores comparten un
  esqueleto de perfil con proporciones reales (unas 7 cabezas), piernas con
  cinemática inversa para que los pies pisen sin patinar al correr, brazos que
  acompañan la zancada, y golpes por fotogramas clave (preparación, impacto y
  recogida, con estela en los tajos). Ropa por capas con pliegues y pelo por
  mechones que se mueve. Cada cazador tiene su ropa y su arma (Joo-Hee con
  bastón, Jinho con escudo, Jong-In con traje rojo y gafas, Hae-In con espada).
- **Escenas**: una al entrar por primera vez en cada Puerta y otra al
  despejarla; además, la primera vez que abres la Tienda o la Misión diaria, al
  entrar en la Zona de penalización y en el primer piso del castillo. Pausan la
  batalla, se pasan tocando y se pueden saltar. Solo salen una vez (se guardan
  en la partida) y se vuelven a ver en *Ajustes → Historia → Ver escenas*.
- **Frases en batalla**: sin parar el juego, con un retrato pequeño arriba a
  la izquierda. Cada cazador dice algo al llamarlo; Jinwoo cuando sale el jefe
  y una vez por batalla si le queda menos del 30 % de vida.
- Todo se apaga con *Ajustes → Historia → Diálogos de la historia*.
- **Igris y Kargalgan** (0.1.8) pasan al dibujo de `people.js`: Igris con
  armadura carmesí, yelmo cerrado con penacho, capa y espadón a dos manos;
  Kargalgan como gran chamán orco (colmillos, tocado de plumas y hueso, túnica y
  bastón de calavera con gema). Como jefes van en sus colores; como sombras
  (Igris y Tusk), con la paleta de sombra del momento (azul o morada).
- **Retratos** (0.1.8): busto de Jinwoo en la Preparación (con aviso si llevas
  la Mano del Gobernante sin daga) y en la Ventana de estado; caras de los
  cazadores al elegirlos y en el botón de batalla; busto de cada sombra en su
  escena de extracción (encuadre según su silueta: humanos de pecho para
  arriba, bestias enteras).
- **Jinwoo al estilo del anime** (0.1.9): de perfil (`jinwooSide` en
  `people.js`) y en el retrato, flequillo negro desordenado que tapa la frente
  y cae hasta las cejas (en el retrato, un mechón entre los ojos), cara fina en
  V con la barbilla en punta, ojo rasgado con iris que brilla (azul o morado) y
  cejas serias. Postura de reposo erguida con la daga baja apuntando al frente;
  al correr se inclina menos y la estela de los ojos solo sale al moverse o
  atacar.
- **Mismo tamaño** (0.1.9): los cazadores aliados se dibujan a la escala de
  Jinwoo (antes un 20 % más pequeños); Baek Yoonho, algo más grande.
- **Retratos** (0.1.9): el pelo se rellena en dos pasos (`fillBase` y luego los
  mechones) para que el flequillo no deje la frente a rayas.
- **Jinwoo a partir del anime** (0.2.0): retrato propio (`jinwooBust`):
  mechones gruesos en punta (`clump`) con su sombra en la frente, ojos rasgados
  que brillan bajo el flequillo, cara larga en V, cuello largo y ancho con
  tendones, nuez y clavículas, y luz de contorno. En batalla, proporciones
  propias (`PR_JW`, unas 8 cabezas), tronco en V con hombros marcados, abrigo
  hasta la rodilla con la camiseta clara y dagas del revés.
- **Remate de Jinwoo** (0.2.0): cada tercer golpe del combo (no en la ráfaga de
  Mutilación) gira sobre sí mismo con un anillo de luz y acaba con un barrido
  largo (con dos dagas, un tajo en cruz). Las curvas de cada tajo están en
  `SWING`. La embestida deja 5 siluetas del color de las sombras.
- **Monstruos con esqueleto** (0.2.0): todo lo que es `body: 'human'` (y el
  rey hormiga) se dibuja con `drawPerson`; la ficha sale de su `art` en
  `autoSpec` (cabeza goblin, orco, elfo, demonio, insecto, yelmo o humana con
  capucha/sombrero/corona; ropa de guerrero, túnica, armadura, chamán o
  caparazón; maza, hacha, lanza, arco y garras). Con más de 14 figuras en
  pantalla (6 si el móvil va por debajo de 40 fps) la tropa se dibuja sin
  sombreados finos (`pose.lite`).
- **Códice** (0.2.0): pantalla `scr-codex` (botón en el inicio) con pestañas de
  sombras, enemigos, jefes y cazadores; ficha con dibujo, cifras, habilidades y
  dónde sale. Se considera visto un enemigo o jefe con `hunt[id] > 0`, una
  sombra con `units[id] > 0` y un cazador al desbloquearlo.

### Batalla

- **Cámara** (0.1.9): se ve una franja de 222 unidades de alto (Cerca, por
  defecto), 262 (Media) o 310 (Lejos, la de antes). Se cambia en *Ajustes →
  Cámara en batalla*. El suelo queda siempre al 74 % de la altura de la
  pantalla, y en Cerca caben los jefes más altos.
- **Extracción en escena** (0.1.9): al pulsar «¡Levántate!» se cierra el aviso,
  la cámara se centra en el jefe caído y la sombra sale del suelo (1,8 s) con
  columna, anillo y humo, mirando a Jinwoo; después va su escena y el aviso de
  extracción completada.
- **Movimiento libre** (0.1.7): Jinwoo no bloquea a nadie. Los enemigos solo
  atacan a lo que tienen delante; si Jinwoo los rebasa, siguen su camino hacia
  la Barrera. Los voladores sí se giran para perseguir a su objetivo.
- **Aviso de enemigos colados** (0.1.8): si hay enemigos fuera de la pantalla
  por la izquierda, una flecha roja late en el borde con cuántos son; late más
  rápido y más fuerte cuanto más cerca están de la Barrera.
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

En la 0.1.6 (Jinwoo solo cuerpo a cuerpo, empezando a puñetazos) el bot se
cambió para pelear en primera línea y retirarse con poca vida. Sin defensa,
caía demasiado contra los jefes, así que Jinwoo recibe un 15 % menos de daño.
Con eso, en 6 campañas completas (con y sin AUTO, con y sin pociones) la
Puerta 1 sale siempre a la primera a puñetazos (acaba con un 55–75 % de vida)
y la campaña entera pide 14–22 intentos para 13 Puertas. Casi todas las caídas
son contra jefes: la reina hormiga (Puerta 9) ataca de lejos y el rey hormiga
(Puerta 10) pega muy rápido. Ahí toca retirarse a tiempo o beber pociones.

En la 0.1.7 (movimiento libre) se repitieron 6 campañas: la campaña entera
pide 13–20 intentos, prácticamente igual que antes. Con AUTO y pociones casi
todo sale a la primera; sin ayudas, la Puerta 9 (reina hormiga) sigue siendo el
muro, con 2–5 intentos. Atravesar enemigos no rompe el equilibrio porque el bot
pelea delante de sus sombras: los que se cuelan se los comen ellas.

En la 0.1.8 el bot lleva la Mano del Gobernante y ¡Levántate! desde la Puerta 3:
4 campañas piden 13–15 intentos (con y sin ayudas), sin muros nuevos. En el
portal infinito, con el ejército del final de la campaña, llega a la oleada
31–52 (10–20 minutos); cae siempre Jinwoo, contra la Estatua del Dios (30) o
Baran (50), nunca la Barrera. Con el Orbe no sale una ventaja clara en tan pocas
partidas: el +10 % de las sombras se nota poco al lado de lo que pesa que
Jinwoo sobreviva.

## 5. Técnica

- HTML + CSS + JavaScript sin librerías ni compilación, como el resto de apps.
- Lienzo (`canvas`) con simulación a paso fijo de 1/60 s; arte vectorial
  dibujado por código (siluetas, ojos brillantes, fondos con paralaje). Los
  personajes humanos van con esqueleto y animación propios (`js/people.js`) y
  los diálogos en `js/story.js`, con los textos en `js/data.js`.
- Sonido y música sintetizados con Web Audio (sin archivos; se pueden cambiar
  por archivos propios con el bloque `FILES` de `js/audio.js`).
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
- [x] Jinwoo solo cuerpo a cuerpo (puños → daga → resto), Tienda del Sistema
      con pociones y equipo, invocación automática, logros y títulos, música
      generada y sonido propio de cada cazador (0.1.6).
- [x] Jinwoo y cazadores con proporciones reales y animación nueva, diálogos
      de la historia con retratos, movimiento libre atravesando enemigos y
      control tocando las mitades de la pantalla (0.1.7).
- [x] Mano del Gobernante y Orbe de la Avaricia, sombras azules → moradas,
      portal de oleadas infinitas con jefes de todas las Puertas, aviso de
      enemigos colados, Igris y Kargalgan con el dibujo nuevo, retratos y
      escenas de extracción (0.1.8).
- [x] Cámara más cerca (ajustable), Jinwoo redibujado al estilo del anime con
      postura nueva, cazadores a la escala de Jinwoo, extracción con la sombra
      saliendo del suelo y listado completo del contenido (0.1.9).
- [x] Jinwoo a partir del anime (retrato y cuerpo), dagas del revés con remate
      giratorio, Códice, y monstruos, jefes y sombras con el esqueleto de
      Jinwoo (0.2.0).
- [x] Copia de seguridad y modo pruebas (+500 oro, +1 nivel, desbloquear todo,
      abrir la Zona de penalización).
- [ ] Jugarla en el móvil y apuntar: dificultad, controles, tamaño de botones,
      rendimiento, cosas que no se entienden.

### Pendiente de decidir (guardado)
- **Más personajes** (propuesta 2 de la 0.1.6, guardada): el **listado
  completo** ya está hecho (0.1.9, [CONTENIDO.md](CONTENIDO.md)), con una lista
  de candidatos de la serie. Falta elegir cuáles entran.
- **Armas a distancia** para Jinwoo: decidido en la 0.1.8. Solo dos
  habilidades, ganadas como en la serie (Mano del Gobernante y Orbe de la
  Avaricia); los arcos y flechas, solo para las sombras.
- **Rodar/esquivar** y **vibración** (propuestas de la 0.1.7): no aprobadas por
  ahora.

### Beta
- Más sombras (p. ej. Bellion), más personajes y más enemigos voladores.
- Enemigos y jefes con el mismo nivel de dibujo que Jinwoo y los cazadores
  (hechos Igris y Kargalgan en la 0.1.8; faltan el resto).
- Si algún día hace falta más detalle: sprites dibujados a mano o recursos con
  licencia libre (CC0), nunca arte sacado del anime ni del juego original.
- Tus propios sonidos y músicas (el juego ya está preparado).
- Ajuste fino de la dificultad con tus notas de la alpha.

### Más adelante (opcional)
- APK instalable (PWABuilder, sin herramientas en el PC) y prueba interna de
  Google Play si algún día quieres compartirlo con amigos.
- iOS y PC: ya funciona como web; en iPhone se añade a la pantalla de inicio
  desde Safari.
