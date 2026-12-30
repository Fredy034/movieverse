# Auditoría de UI/UX y diseño de sistema: MovieVerse

Fecha: 2026-12-30 · Commit auditado: `75b5c00`

## 0. Estado de la implementación

Fredy aprobó todos los cambios el 2026-12-30. **Los 48 hallazgos están implementados**, junto con tres que aparecieron al probar. Las secciones 1 a 7 conservan el diagnóstico original: sus referencias `archivo:línea` corresponden al commit auditado, no al código actual.

![Después, a 375 px](auditoria-ui-ux/20-despues-375.jpg)
![Después, a 1440 px](auditoria-ui-ux/21-despues-1440.jpg)
![Hero a 1920 px](auditoria-ui-ux/22-despues-hero-1920.jpg)

Las imágenes de películas son degradados de prueba.

### Dónde quedó cada cambio

| Hallazgos | Cambio | Código |
| --- | --- | --- |
| H01, H02, H03 | Hero que crece con su contenido, título y sinopsis de 3 líneas como máximo, y solo flechas en móvil | `css/pages.css`, `js/pages/home.js` |
| H04, H05, H06, H27, H28, H35 | Un solo juego de tokens `--mv-*` por tema, botones con variantes y CSS sin clases huérfanas | `css/tokens.css`, `css/components.css` |
| H29, H36, H37 | Iconos SVG y Poppins dentro del proyecto. Se retiraron Font Awesome, Google Fonts y Anton | `js/components/icon.js`, `assets/fonts/` |
| H07, H10, H15, H21, H22, H42 | Catálogo completo, género e idioma combinables, palabras clave, filtros activos que se pueden quitar y mínimo de 200 votos al usar la nota | `js/url-state.js`, `js/pages/movie-list.js`, `js/components/filter-bar.js` |
| H08, H39 | La búsqueda encuentra personas, conserva el texto y da título a la pestaña | `js/pages/movie-list.js`, `js/components/app-header.js` |
| H09, H16, H47 | Un `<dialog>` nativo que sirve para explorar o para filtrar | `js/components/app-sidebar.js` |
| H11, H25 | Secciones que cargan, fallan y se reintentan por separado, con esqueletos | `js/pages/home.js`, `js/components/skeleton.js` |
| H12, H13, H34 | Un sistema de errores: conexión, servicio, no encontrado y enlace inválido | `js/components/view-state.js` |
| H23, H24, H33 | «Load more» sin rehacer filas, «Undo» y un único botón de guardar sincronizado | `js/components/save-button.js`, `js/components/toast.js` |
| H26, H30 | Vista previa solo con el cursor, «saltar lista» y tráilers en un diálogo bajo demanda | `js/components/hover-preview.js`, `js/components/video-dialog.js` |
| H14, H17–H20, H31, H32, H40, H41, H43–H46, H48 | Correcciones de cada pantalla | `css/pages.css`, `js/pages/`, `js/theme.js`, `404.html` |
| H38 | axe en ambos temas, títulos largos y anchos de 320 a 1920 px | `tests/e2e/`, `tests/unit/redesign-contract.test.js` |

### Hallazgos nuevos, también corregidos

| ID | Problema | Solución |
| --- | --- | --- |
| H49 | En producción las URL no llevan `.html`, así que ningún elemento del menú se marcaba como activo en el catálogo. | Las rutas se comparan sin extensión. |
| H50 | Con tema claro, la página se dibujaba oscura un instante en cada navegación. | `js/theme-boot.js` fija el tema antes del primer dibujo. |
| H51 | Al ordenar por fecha, TMDb empieza por títulos sin estrenar, como uno fechado en 2115. | Si no se elige año, se piden estrenos hasta hoy con 5 votos o más. |

### Decisiones que difieren de lo propuesto

- **Personas:** se usa `/search/person` en paralelo, no `/search/multi`, para conservar la paginación de películas. Solo aparecen personas con popularidad 1 o mayor en TMDb: sin ese límite, «dune» mostraba primero perfiles casi vacíos.
- **Repeticiones:** las respuestas de TMDb se guardan 10 minutos en `sessionStorage`, sin la clave de la API.
- **Archivos retirados:** seis imágenes que ya nada usaba.

### Qué se comprobó y qué no

- **Con datos reales de TMDb:** el sitio publicado confirmó las suposiciones de H08 y H22. La versión nueva se probó en inicio, catálogo, búsqueda, película y persona sin desbordes ni errores.
- **Con datos simulados:** 201 pruebas unitarias y 89 de navegador, sin fallos. Las 11 omitidas no aplican a ese tipo de dispositivo. axe no detecta problemas en ninguno de los dos temas.
- **Sin comprobar:** imágenes reales, miniaturas y reproductor de YouTube, porque este entorno no llega a esos servidores. Tampoco Safari, Firefox, un teléfono físico ni un lector de pantalla.

## 1. Resumen

MovieVerse tiene una base sólida: identidad clara, URLs compartibles, código ordenado y pruebas que pasan. Los problemas más graves están en lo primero que ve un visitante (el hero de inicio) y en el tema claro, donde varios botones no se ven.

### Los 5 problemas más importantes

| # | Problema | Por qué importa | Hallazgos |
| --- | --- | --- | --- |
| 1 | **El hero de inicio se rompe en móvil, en pantallas de más de 1440 px y con títulos largos.** A 375 px, «anterior» queda fuera de la pantalla; a 1920 px, el texto se comprime en 140 px; con un título largo desaparecen los botones. | Es la primera impresión de la app. | H01, H02, H03 |
| 2 | **Hay botones invisibles en el tema claro.** «Retry» y «Save» del hero son blancos sobre crema (contraste 1,1:1). | Quien tenga el sistema en claro no ve cómo recuperarse de un error. | H04, H05, H06 |
| 3 | **La navegación y la búsqueda prometen algo que no hacen.** «Movies» abre solo Acción, el buscador ofrece actores y géneros pero solo busca títulos, y el menú móvil tiene dos botones sin función. | Explorar y buscar son las tareas centrales. | H07, H08, H09, H10 |
| 4 | **Los fallos se explican mal o tumban la pantalla.** Si falla una de las cuatro listas, cae todo el inicio; sin conexión, Guardadas dice «No movies found». | El usuario puede creer que perdió su lista. | H11, H12, H13 |
| 5 | **Los estilos y componentes compartidos no son una fuente única.** Hay cuatro botones de guardar, dos sistemas de error y clases CSS sin uso. | Es la causa de fondo de varios fallos anteriores y hará que vuelvan. | H33, H34, H35 |

### Qué funciona bien y debe conservarse

- **URLs como fuente de verdad** (`js/url-state.js:99-165`): búsquedas, filtros y fichas se pueden compartir, y «atrás» funciona.
- **Sin desbordamiento horizontal de página** a 320, 375, 768 y 1440 px. CLS medido: 0,000 en inicio, catálogo, película y actor (con datos simulados).
- **Base de accesibilidad:** enlace para saltar al contenido, nombres accesibles, foco visible en oscuro, foco devuelto al cerrar el menú y soporte de movimiento reducido (`css/pages.css:1205-1220`).
- **Esqueletos del catálogo** (`js/components/view-state.js:64-84`) y **estado vacío de Guardadas**, con explicación y siguiente paso.
- **Datos nulos bien tratados** en `js/normalizers.js` y contenido insertado como texto, no como HTML.
- **Identidad visual** oscura con acento carmesí y las imágenes como protagonistas.
- **Arquitectura sin framework ni compilación.** Es adecuada para este tamaño: ningún hallazgo exige cambiarla.

## 2. Método, contexto y límites

**Contexto confirmado por Fredy:** los usuarios son personas interesadas en sus proyectos personales, en móvil y web. No hay una molestia concreta y todo puede cambiarse con justificación.

**Suposiciones:** las tareas importantes se dedujeron del código: descubrir, buscar o filtrar, ver una ficha, y guardar y retomar. También supongo que muchas visitas son cortas y evalúan la calidad del trabajo, por lo que la primera impresión pesa más.

**Qué se ejecutó:** la app real en Chromium, con respuestas de TMDb simuladas, a 375, 768 y 1440 px en ambos temas, más 320 y 1920 px para casos límite. Se usaron axe-core, recorridos de teclado, fallos forzados y las pruebas del repositorio (pasan 167 unitarias y 84 de navegador, con 2 omitidas; no se ejecutaron las que solo regeneran capturas).

**Límites:**

- Este entorno no tiene acceso a la API de TMDb ni al sitio publicado. Las imágenes de las capturas son degradados de prueba y los tiempos reales de carga no se midieron.
- No se probó con lector de pantalla, Safari, Firefox ni un teléfono físico.
- En la tabla, **[E]** significa comprobado ejecutando la app y **[C]** significa deducido solo del código. Lo que es interpretación va marcado como *Suposición*.

## 3. Sistema actual

| Aspecto | Estado |
| --- | --- |
| Stack | HTML, CSS y JavaScript nativo con módulos ES y Web Components sin shadow DOM. Sin framework ni compilación. |
| Páginas | 5 documentos HTML; cada navegación recarga la página. |
| Compartidos | `js/components/`: cabecera, menú, navegación móvil, tarjeta, filtros, vistas previas y estados. |
| Estilos | `css/style.css` importa tokens, base, shell, components, pages y states. |
| Datos | Cliente TMDb con tiempo límite de 10 s (`js/api.js`); sin caché entre páginas. |
| Estado | URL para la navegación; `localStorage` para tema y favoritos. |
| Publicación | Cada push a `main` despliega en Neocities. |

### Pantallas

| Pantalla | Ruta | Contenido |
| --- | --- | --- |
| Inicio | `index.html` | Hero de 10 películas, 4 listas horizontales, géneros |
| Catálogo | `movie-list.html?genre=` / `?language=` / `?query=` | Filtros, resultados, «Load more» |
| Guardadas | `movie-list.html?view=favorites` | La misma pantalla con favoritos locales |
| Película | `detail.html?id=` | Ficha, reparto, datos, tráilers, similares |
| Actor | `actor-detail.html?id=` | Retrato, biografía, datos, créditos |
| No encontrada | `404.html` | Página independiente, sin JavaScript |

### Flujos principales

| Tarea | Flujo actual | Fricción |
| --- | --- | --- |
| Descubrir | Inicio → hero o listas → ficha | Hero roto en varios anchos; géneros al final de unos 3000 px |
| Buscar (móvil) | Lupa → escribir → Search → resultados | El campo vuelve vacío; no encuentra actores |
| Filtrar (móvil) | Movies → ☰ → elegir → Apply | No hay acceso visible en el catálogo; género e idioma no se combinan |
| Ver ficha (móvil) | Tarjeta → ficha → bajar → tráiler o guardar | Las acciones quedan bajo el primer pantallazo |
| Guardar y retomar | Marcador → Saved | Quitar es inmediato, sin deshacer; un fallo de red parece una lista vacía |

### Capturas

![Pantallas a 375 px: catálogo, película y actor](auditoria-ui-ux/10-pantallas-375.jpg)
![Pantallas a 768 px](auditoria-ui-ux/11-pantallas-768.jpg)
![Pantallas a 1440 px](auditoria-ui-ux/12-pantallas-1440.jpg)

## 4. Hallazgos

**Severidad:** Crítica = rompe o bloquea una tarea importante. Alta = confunde o entorpece una tarea importante. Media = fricción o inconsistencia clara. Baja = pulido.
**Esfuerzo:** S = hasta medio día. M = 1 a 3 días. L = más de 3 días. Son estimaciones para una persona.

### Críticos y altos

| ID | Pantalla | Problema | Evidencia | Impacto | Sev. | Esf. | Solución |
| --- | --- | --- | --- | --- | --- | --- | --- |
| H01 | Inicio, móvil | Los controles del hero no caben. A 375 px «anterior» está en x = −266 y 4 de los 10 puntos quedan fuera, con otro cortado. Ocurre por debajo de unos 640 px. | [E] [03](auditoria-ui-ux/03-hero-375.jpg); `css/pages.css:102-130` | No se puede volver a la película anterior; el control parece roto. | Crítica | S | Bajo 768 px, ocultar los puntos y mostrar «‹ 1 / 10 ›» con botones de 44 px. |
| H02 | Inicio, >1440 px | El relleno lateral crece dentro de un bloque limitado a 620 px. Ancho útil del texto: 460 px a 1600, 360 px a 1700 y **140 px a 1920**. | [E] [01](auditoria-ui-ux/01-hero-1920.jpg); `css/pages.css:55-57` | En un monitor Full HD el hero se ve roto. | Crítica | S | Alinear con un contenedor exterior y aplicar los 62rem solo al texto interior. |
| H03 | Inicio | El hero recorta el contenido que no cabe. Con un título de 68 caracteres desaparecen sinopsis y botones a 1440×900. En 375×667 el texto choca con los controles. | [E] [02](auditoria-ui-ux/02-hero-titulo-largo-1440.jpg); `css/pages.css:19-32`, `css/tokens.css:20` | «More info» y «Save» desaparecen en esa película. | Alta | S | Limitar el título a 2 o 3 líneas, reducir su tamaño y dejar que el texto determine la altura. |
| H04 | Inicio, película, actor; claro | «Retry» usa texto blanco sin fondo: contraste 1,1:1 sobre crema. | [E] [04](auditoria-ui-ux/04-errores-claro-375.jpg); `js/components/view-state.js:29`, `css/components.css:130-131` | El error parece un callejón sin salida. | Crítica | S | Dar a `.btn` color heredado y crear variantes `primary` y `secondary` con fondo y texto propios. |
| H05 | Inicio; claro | «Save» del hero también es blanco sobre crema. | [E] [05](auditoria-ui-ux/05-hero-save-claro.jpg); `js/pages/home.js:48-49` | No se ve que se puede guardar. | Alta | S | Usar la variante `secondary` de H04. |
| H06 | Tarjetas; claro | Al pasar el cursor sobre el marcador, el icono se vuelve blanco sobre casi blanco. | [E] [06](auditoria-ui-ux/06-hover-guardar-claro.jpg); `css/components.css:18-20` y `333-335` | El icono desaparece justo al ir a pulsarlo. | Alta | S | Usar `--mv-text` en hover en lugar de `--white`. |
| H07 | Navegación | «Movies» lleva a `genre=28`, es decir, solo Acción. La 404 repite el enlace en «Browse movies». | [E] `js/components/app-header.js:8`, `js/components/mobile-nav.js:9`, `404.html:31` y `57` | Quien espera ver todo el catálogo cree que solo hay acción. | Alta | M | Añadir un estado «todas» a la URL (`movie-list.html` sin parámetros), que use `discover` sin género. |
| H08 | Buscador | Dice «Search movies, actors, genres…», pero solo consulta `/search/movie`. | [E] `js/components/app-header.js:31`, `404.html:42`, `js/api.js:67-68` | Buscar a una actriz da resultados vacíos o ajenos. | Alta | S / M | Rápido: «Search movies by title». Después: buscar también personas con `/search/multi`. |
| H09 | Menú móvil | Fuera del catálogo, «Apply filters» y «Clear filters» no tienen función: no cambian URL, contenido ni menú. | [E] [07](auditoria-ui-ux/07-filtros-375.jpg); `js/components/app-sidebar.js:87-101` | El usuario pulsa y no pasa nada. | Alta | S | Quitarlos y titular el menú «Browse» en lugar de «Filters». |
| H10 | Filtros | Género e idioma se anulan entre sí sin aviso. Elegir género en una búsqueda descarta el texto buscado. | [E] `js/components/filter-bar.js:51-53` y `96-103` | No se puede pedir «Acción en español» y se pierde la búsqueda. | Alta | M | Combinar ambos en `discover`. En búsqueda, filtrar por género e idioma sin perder el texto o no mostrarlos. |
| H11 | Inicio | Las llamadas van en un solo `Promise.all`: si falla «Upcoming», cae toda la página. | [E] `js/pages/home.js:196-216` | Un fallo parcial deja sin contenido la portada. | Alta | M | Cargar cada sección por separado, con su propio esqueleto y reintento. |
| H12 | Guardadas | Si fallan todas las peticiones, dice «0 results found / No movies found… remove some filters». Si falla una, esa película se omite sin aviso. | [E] [04](auditoria-ui-ux/04-errores-claro-375.jpg); `js/pages/movie-list.js:103-110` y `198-203` | Parece que se perdió la lista. | Alta | S | Todo falla: error de conexión. Falla parte: «2 of 3 saved movies loaded» y reintentar. |
| H13 | Película, actor | Un id inexistente (404) muestra el mismo «could not be loaded / Retry» que un corte de red. Los enlaces sin id válido muestran una frase sin acciones. | [E] `js/pages/movie-detail.js:18-24` y `74-77`, `js/pages/actor-detail.js:27-31`, `js/pages/movie-list.js:178-181` | Reintentar no puede funcionar y no hay salida. | Alta | S | Usar `error.status`, que ya existe en `js/api.js:12`, y ofrecer «Go to home» y búsqueda. |
| H14 | Todas | Un degradado fijo de 150 px cubre siempre el borde inferior, también al llegar al final: tapa resultados y el aviso legal de TMDb. | [E] [08](auditoria-ui-ux/08-pie-degradado.jpg); `css/components.css:249-260` | Contenido y botones parecen deshabilitados; el aviso es casi ilegible en escritorio. | Alta | S | Eliminar `.container::after`. |
| H15 | Catálogo, móvil | Los filtros se ocultan y solo quedan tras ☰, en la cabecera. Tampoco se indica qué filtros están activos. | [E] [07](auditoria-ui-ux/07-filtros-375.jpg); `css/pages.css:907-910` | Muchos no descubrirán que se puede filtrar (*Suposición*). | Alta | M | Botón «Filters · 2» junto al número de resultados y etiquetas de filtros activos que se puedan quitar. |

### Medios

| ID | Pantalla | Problema | Evidencia | Impacto | Sev. | Esf. | Solución |
| --- | --- | --- | --- | --- | --- | --- | --- |
| H16 | Filtros, móvil | Cualquier `resize` vuelve a crear el formulario: se borran los valores sin aplicar y se mueve el foco. | [E] `js/components/app-shell.js:57`, `js/components/app-sidebar.js:38-114` | Girar el teléfono borra lo elegido. *Suposición:* algunos navegadores también lo harán al abrir el teclado. | Media | S | Volver a dibujar solo al cruzar 768 px, con `matchMedia`. |
| H17 | Catálogo, móvil | Cada resultado mide 469 a 499 px; los 20 primeros suman más de 10 000 px. | [E] [10](auditoria-ui-ux/10-pantallas-375.jpg); `css/pages.css:928-939` | Se ve poco más de una película por pantalla. | Media | S | Fila compacta: póster de 96 px, título, datos y marcador. Sinopsis solo en el primer resultado. |
| H18 | Película, móvil | «Watch trailer» y guardar empiezan en y = 964, bajo un alto de 812 px. | [E] [10](auditoria-ui-ux/10-pantallas-375.jpg); `css/pages.css:691-708` | Las acciones principales requieren desplazarse. | Media | S | Póster más pequeño junto al título y acciones antes de la sinopsis. |
| H19 | Película, 768–1279 px | El reparto queda en una columna de hasta 320 px y el resto de la fila, vacío. A 1024 px usa 320 de 984 px. | [E] [11](auditoria-ui-ux/11-pantallas-768.jpg); `css/pages.css:1222-1236` | Página más larga y aspecto incompleto en tableta. | Media | S | Separar la regla de `.actor-profile` y dar una sola columna a `.movie-facts-surface`. |
| H20 | Película | El fondo está casi oculto por dos degradados superpuestos y termina con un borde recto, sin llegar al ancho completo. | [E] [12](auditoria-ui-ux/12-pantallas-1440.jpg); `css/pages.css:195-220` | Se descarga una imagen grande que apenas se ve; pierde el efecto de cine. | Media | S | Un solo degradado y fondo a todo el ancho, como en Inicio. |
| H21 | Resultados | Con filtro de nota en una búsqueda, el total cuenta solo lo cargado («16 results found» cuando la API informa 4321 antes de filtrar). El orden también es solo local. | [E] `js/pages/movie-list.js:78-84`, `113-145` y `224` | El usuario cree que no hay más resultados o que ve los mejores. | Media | S | «16 matches in the first 20 results» y aclarar que el orden se aplica a lo cargado. |
| H22 | Catálogo | Ordenar por nota envía `vote_average.desc` sin mínimo de votos. | [E] petición; `js/pages/movie-list.js:16-21` y `86-94` | *Suposición:* saldrán primero títulos con pocos votos y nota 10. Falta confirmarlo con datos reales. | Media | S | Añadir `vote_count.gte` (por ejemplo, 200) al ordenar o filtrar por nota. |
| H23 | Catálogo | «Load more» rehace todas las filas; el foco cae en `body`. Si falla, el aviso es solo para lectores de pantalla. No muestra que está cargando. | [E] foco y filas; [C] error; `js/pages/movie-list.js:239-273` | Con teclado hay que empezar de nuevo; visualmente, un fallo parece un botón sin respuesta. | Media | M | Añadir solo filas nuevas, mantener el foco, mostrar «Loading…» y un error visible. |
| H24 | Guardadas | Quitar una película borra la fila al instante, sin deshacer ni aviso, y el foco cae en `body`. | [E] `js/pages/movie-list.js:155-163` | Un toque accidental elimina algo sin forma fácil de recuperarlo. | Media | M | Aviso «Removed from Saved · Undo» con `aria-live`; foco a la fila siguiente. |
| H25 | Inicio, fichas | Carga con una línea de texto sobre una pantalla vacía. El catálogo sí usa esqueletos. | [E] [14](auditoria-ui-ux/14-carga-inicio.jpg); `js/pages/page-runtime.js:70-75` | La app parece más lenta y luego aparece todo de golpe. | Media | M | Esqueletos con la forma del hero, las listas y la ficha. |
| H26 | Teclado | Al enfocar una tarjeta se abre la vista previa y se pide la ficha completa. El siguiente Tab va a la próxima tarjeta, no a la vista previa. Inicio tiene 198 paradas de tabulación. | [E] [13](auditoria-ui-ux/13-vista-previa-teclado.jpg); `js/components/movie-card.js:216-222`, `js/components/floating-preview.js:4-8` | Paneles que tapan contenido, cuyos botones no se alcanzan con Tab; peticiones de más. | Media | M | No abrirla con el foco: el enlace y el marcador ya cubren las acciones. Añadir «saltar lista». |
| H27 | Todas | El carmesí `#e50932` no llega a 4,5:1 como texto: 4,19 en oscuro, 3,41 en la barra móvil y 4,33 en claro. `--mv-text` sobre botones rojos: 4,22 en oscuro y 3,76 en claro. | [E] axe; `css/tokens.css:8`, `css/components.css:647-650`, `css/states.css:142-145`, `css/pages.css:876-880` | Texto menos legible e incumplimiento de WCAG AA. | Media | S | Mantener el carmesí de fondo con texto blanco (4,75:1) y crear `--mv-accent-text` por tema. |
| H28 | Todas; claro | El anillo de foco amarillo tiene contraste 1,62:1 sobre crema (se piden 3:1). | [E] cálculo; `css/states.css:37-40` | Quien usa teclado no sabe dónde está. | Media | S | Un token de foco por tema; eliminar la regla duplicada de `css/base.css:68-71`. |
| H29 | Cabecera | El botón de tema mide 34 px y su relleno deja 10 px al símbolo, que se ve cortado. La lupa mide 33 px y los iconos son caracteres. | [E] [03](auditoria-ui-ux/03-hero-375.jpg); `js/components/app-header.js:37-43`, `css/shell.css:96-107` | No se reconoce el cambio de tema; toque impreciso. | Media | S | Botones de 44×44 px sin relleno y los mismos iconos SVG en toda la app. |
| H30 | Película | Seis reproductores de YouTube en miniatura, con un ▶ propio siempre encima y sin título visible. «Watch trailer» abre otra pestaña. | [E] presencia; [C] que tape el video al reproducir; `js/pages/movie-detail.js:175-192` y `239-255`, `css/components.css:232-247` | Mucha carga, vídeos indistinguibles y salida de la app. | Media | M | Miniatura con título y crear el reproductor al pulsar, en un diálogo que use también «Watch trailer». |
| H31 | Actor | Se ignora la fecha de fallecimiento: alguien fallecido en 2014 aparece con «59 years old». | [E] [12](auditoria-ui-ux/12-pantallas-1440.jpg); `js/pages/actor-detail.js:69-72`; el dato ya existe en `js/normalizers.js:160` | Información falsa sobre personas reales. | Media | S | «Jul 23, 1967 – Feb 2, 2014 (46)». |
| H32 | Catálogo, fichas | Todas las imágenes del catálogo se piden en tamaño `original` (20 de 20). En móvil se muestran a 335 px. | [E] peticiones; `js/normalizers.js:76` y `87` | *Suposición:* mucho consumo de datos; no se midió con imágenes reales. | Media | S | `w780` en filas, `w1280` en fondos, con `srcset`. |

### Sistema de diseño y arquitectura

| ID | Pantalla | Problema | Evidencia | Impacto | Sev. | Esf. | Solución |
| --- | --- | --- | --- | --- | --- | --- | --- |
| H33 | Todas | El botón de guardar está implementado cuatro veces, con textos distintos: «Save/Saved», «Save/Unsave» y solo icono. El estado no se comparte entre copias de una misma película. | [C] `js/pages/home.js:46-67`, `js/pages/movie-detail.js:269-303`, `js/components/movie-card.js:52-86`, `js/components/movie-preview.js:54-69` | El usuario ve tres comportamientos; cada arreglo se hace cuatro veces. | Alta | M | Un `createSaveButton` compartido, siempre «Save/Saved», que escuche un evento de favoritos. |
| H34 | Estados | Hay dos sistemas de error: `renderError` (línea y «Retry») y `renderConnectionError` (título, ayuda y dos acciones). | [E] [04](auditoria-ui-ux/04-errores-claro-375.jpg); `js/components/view-state.js:22-34` y `86-96` | Un mismo fallo se ve y se explica distinto según la pantalla. | Media | S | Una función con variantes: conexión, no encontrado y enlace inválido. |
| H35 | CSS | 27 clases sin referencias en HTML o JS, unos 52 colores `rgb/hsl` y 7 hexadecimales fuera de los tokens, 18 tamaños de fuente distintos sin token y dos familias de nombres para los mismos tokens. | [C] recuento; `css/components.css:676-895`, `css/pages.css:418-532` y `722-778`, `css/tokens.css:27-47` | Reglas antiguas siguen influyendo. Ejemplo: el nombre del actor sale gris porque su regla apunta a una clase que ya no existe (`css/components.css:98-99`, `css/pages.css:468-472`). | Media | M | Borrar lo que no se usa, unificar en `--mv-*` y añadir escalas de espacio y texto. |
| H36 | Iconos sociales | `getComputedStyle` se consulta antes de insertar el icono, así que siempre se activa el sustituto. Se descarga Font Awesome y casi no se usa; Instagram y el enlace se ven deformes. | [E] 5 de 5 con sustituto; `js/components/social-link.js:21-42`, `detail.html:32` | Iconos pobres y una dependencia externa de más. | Media | S | SVG locales y retirar Font Awesome; también resuelve H29. |
| H37 | Todas | Tres hojas de Google Fonts se cargan con `@import` dentro de otro `@import`. Si faltan los iconos, las tarjetas muestran el texto «bookmark_add». | [E] fuentes bloqueadas; `css/base.css:1-3`, `css/style.css:1-6`, `js/components/movie-card.js:57-68` | Primer dibujo más tardío y texto técnico a la vista. | Media | S | Alojar Poppins y Anton en el proyecto, usar SVG y `<link>` en el HTML. |
| H38 | Pruebas | Las pruebas pasan pese a H01–H06. La de tema claro solo mira fondos; la del hero alarga la sinopsis, no el título. No hay axe ni caso de 1920 px. | [E] `tests/e2e/redesign.spec.js:196-213` y `381-420` | Las regresiones visuales llegan a producción con cada push a `main`. | Media | M | Añadir axe en ambos temas, títulos largos y 375, 768, 1440 y 1920 px. |

### Bajos

| ID | Pantalla | Problema | Evidencia | Impacto | Sev. | Esf. | Solución |
| --- | --- | --- | --- | --- | --- | --- | --- |
| H39 | Resultados | El campo de búsqueda queda vacío y la pestaña siempre dice «Browse Movies». | [E] `js/components/app-header.js:31`; `js/pages/movie-list.js` no llama a `setMetadata` | Corregir una búsqueda obliga a reescribirla; el historial no distingue páginas. | Baja | S | Rellenar desde `?query=` y titular «“dune” – Search». |
| H40 | 404 | La ilustración está mal armada: rótulo girado sobre su caja, lupa incompleta y una captura de la app muy oscurecida. Usa un PNG de 1,9 MB y siempre es oscura. | [E] [09](auditoria-ui-ux/09-404-1440.jpg); `css/states.css:218-238` y `333-471` | La página de error parece otro error. | Baja | S | Quitar la escena y dejar el 404, el mensaje, las acciones y el buscador. |
| H41 | Película | «Share» abre las redes oficiales de la película; no comparte nada. | [E] `js/pages/movie-detail.js:118-121` | Etiqueta engañosa. | Baja | S | «Official links». Opcional: un botón real con `navigator.share`. |
| H42 | Película | Las palabras clave hacen una búsqueda por título; «+8 more keywords» no se puede pulsar. | [E] `js/pages/movie-detail.js:204-216` | «desert» devuelve títulos con esa palabra, no el tema. | Baja | M | Usar `discover` con `with_keywords` y un botón para ver todas. |
| H43 | Película | Textos poco naturales: «$190,000,000.00», códigos de idioma sin traducir fuera de 10 idiomas y «Loading runtime…» en el hero. | [E] importe y código; `js/pages/movie-detail.js:306-325`, `js/pages/home.js:87` | Aspecto poco cuidado. | Baja | S | `maximumFractionDigits: 0`, `Intl.DisplayNames` y ocultar la duración hasta tenerla. |
| H44 | Actor | El rótulo siempre dice «Actor», aunque el dato de departamento sea otro. | [C] `js/pages/actor-detail.js:83` | Rol erróneo en directores o guionistas. | Baja | S | Mostrar `knownFor`. |
| H45 | Película, móvil | El reparto se corta en 10 sin decirlo ni ofrecer el resto. | [E] 10 de 14; `js/pages/movie-detail.js:48` | No se encuentra a actores secundarios. | Baja | S | «Show all cast (14)». |
| H46 | Todas | Marcado: lista de datos con un hijo no válido, carrusel de tráilers no enfocable y salto de título h1 → h3 en el catálogo. | [E] axe; `js/pages/movie-detail.js:161` y `193`, `js/components/movie-card.js:35` | Estructura confusa con lector de pantalla. | Baja | S | Sacar las palabras clave del `dl`, `tabindex="0"` con nombre y `h2` en resultados. |
| H47 | Menú móvil | Con la hoja abierta, el fondo sigue desplazándose y no está marcado como inactivo. | [E] desplazamiento de 0 a 300 px; `js/components/app-shell.js:67-77` | Se pierde la posición al desplazarse. | Baja | S | Usar `<dialog>` con `showModal()` y bloquear el desplazamiento del fondo. |
| H48 | Todas | El tema del sistema se guarda como elección en la primera visita. | [E] `js/theme.js:12-21` | Si luego cambia el sistema, la app no lo sigue. | Baja | S | Guardar solo al pulsar el botón. |

## 5. Arquitectura: qué cambiar y qué no

**No recomiendo migrar a un framework.** Las cinco pantallas funcionan con módulos pequeños y probados. Reescribir costaría semanas y no corregiría por sí solo ninguno de los hallazgos anteriores. Tendría sentido reconsiderarlo si la app sumara cuentas, sincronización o muchas pantallas nuevas.

| Decisión | Beneficio | Costo |
| --- | --- | --- |
| Botón, guardar, estados e iconos en componentes únicos | Corrige H04, H05, H29, H33, H34 y H36 en un solo sitio | 2 a 4 días |
| Secciones que cargan y fallan por separado | Corrige H11 y H25 | 1 a 3 días |
| Caché breve de géneros y fichas en `sessionStorage` | Evita repetir peticiones entre páginas; hoy `/movie/popular` se pide dos veces en cada carga de inicio (`js/pages/home.js:14` y `198`) | Medio día |

## 6. Plan propuesto

### Fase 1: mejoras rápidas (unos 3 a 5 días)

1. Hero en móvil, pantallas grandes y títulos largos: H01, H02, H03.
2. Botones y contraste en ambos temas: H04, H05, H06, H27, H28, H29.
3. Promesas falsas: texto del buscador (H08), botones sin función (H09), «Share» (H41).
4. Errores honestos: H12, H13, H34.
5. Quitar el degradado fijo y corregir edad, tableta y fondo: H14, H19, H20, H31.
6. Pulido breve: H16, H17, H18, H21, H22, H32, H36, H37, H39, H40, H43–H48.

### Fase 2: cambios medianos (unos 5 a 8 días)

1. «Movies» con todo el catálogo y filtros combinables: H07, H10, H15.
2. Botón de guardar único, con «Undo»: H24, H33.
3. Carga por secciones, esqueletos y «Load more»: H11, H23, H25.
4. Tráilers en la app y vista previa solo con cursor: H26, H30.
5. Búsqueda de personas y palabras clave: H08, H42.

### Fase 3: cambios estructurales (unos 3 a 5 días)

1. Limpieza de CSS y tokens únicos: H35. Conviene hacer primero las pruebas de H38.
2. Pruebas visuales y de accesibilidad automáticas: H38.

**Orden sugerido:** empezar por los puntos 1 a 4 de la fase 1. Son cambios pequeños y corrigen lo más visible. Como cada push a `main` publica el sitio, conviene trabajar por pull requests.

## 7. Preguntas para Fredy

1. ¿Qué debería lograr un visitante: explorar películas de verdad o apreciar rápido la calidad del proyecto? Supuse ambas, con más peso en la primera impresión.
2. ¿La interfaz debe seguir en inglés o la quieres en español, o en ambos? TMDb ofrece datos en español.
3. ¿«Movies» debe mostrar todo el catálogo, como propongo, o Acción fue una elección intencional?
4. ¿Quieres que el buscador encuentre actores, o basta con corregir el texto?
5. ¿El tema oscuro debería ser el predeterminado para todos? Encaja mejor con la identidad, pero ignoraría la preferencia del sistema.
6. ¿Quieres añadir enlaces a tu portafolio o al repositorio? Hoy no aparecen, y tu nombre solo se ve en el menú móvil (`js/components/app-sidebar.js:104-107`).
