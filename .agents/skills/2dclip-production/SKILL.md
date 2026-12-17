---
name: 2dclip-production
description: Diseña, revisa y produce reels en el repositorio 2DClip. Úsala al mejorar acabado visual, crear plantillas o preparar personajes, fondos, planos, voz y subtítulos que puedan reutilizarse entre escenas.
---

# Producción de video en 2DClip

## Guion y plano

- Define público, formato, efecto buscado y qué se debe entender en cada plano. En una referencia, anota por tiempo el encuadre, la acción, el movimiento de cámara, el sonido y el tratamiento de subtítulos que valga la pena adaptar. Crea guiones, diseños y dibujos originales.
- Para temas explicativos, comprueba la afirmación central en una fuente primaria. Evita números, fechas, relaciones causales o mecanismos que la fuente no respalde. Escribe una locución breve que se pueda decir en voz alta.
- Pon la demostración en el primer plano si ahí está el gancho. Para cada frase que requiera una imagen, decide sujeto, acción visible, encuadre y momento de revelación. Cambia el encuadre para enseñar algo. Usa una pausa o un efecto de sonido donde la acción lo justifique.
- En vertical, reserva espacio para subtítulos. Revisa al tamaño de un teléfono y comprueba que la acción principal se entiende con el audio apagado. Usa la pista de voz, si está disponible, para comprobar el tiempo de los puntos de acción.

## Elementos reutilizables

- Acepta un elemento si se reconoce al tamaño de publicación, se conserva entre planos y enseña una acción concreta. Para personajes, comprueba pivotes de hombro y codo, contacto con objetos, continuidad de vestuario y recorte en cada formato que se vaya a publicar. Para fondos, comprueba perspectiva, sombras y espacio para la acción y el texto.
- Para una acción articulada que deba conservarse entre tomas, extiende el personaje por poses. `js/figure-shots.js` comparte el dibujo entre presión, reposo, ascenso y vista explicativa. `css/figure-shots.css` define cámara y movimiento.
- Usa una captura con enlace HTTPS directo para una demo de software real. Usa un fondo ilustrado cuando el entorno sea el foco. Para tomas que requieran rotación libre, oclusión real o otra geometría tridimensional, incorpora un clip 3D producido fuera del navegador y pruébalo como material de la escena.
- Haz que el personaje, el producto o el entorno dominen el cuadro. Incorpora tarjetas, rótulos y efectos si aportan información que la acción y la locución no pueden comunicar solas.

## Verificación

Para un reel narrado en el taller elige «Presentadora animada» en el generador. Cada escena con `graphicType: 'presenter_desk'` conserva la habitación, el personaje y el portátil. Elige `camera` entre `wide`, `close` e `insert`. Dirige giros de cabeza y gestos con `cues`, por ejemplo `[{word: 'pantalla', action: 'point'}]`. Usa palabras literales del guion en orden y acciones `address`, `look`, `point` o `react`. Comprueba que el gesto cabe en el encuadre y que el detalle del portátil se usa cuando hay algo que mostrar. El sistema aprovecha las marcas de palabra de la voz cuando existen y estima el ritmo en su ausencia.

- Prueba en los puntos de entrada normales. `studio.html` edita y reproduce. `render.html` comparte la puesta en escena con el renderizador. `js/render-headless.js` comunica los tiempos de compás al worker, que mezcla los efectos. Registra nuevos gráficos en el editor y verifica el formato de salida.
- En una escena con acción dirigida, `beatFractions: [medio, final]` anticipa o retrasa cada compás respecto a la duración. Usa números crecientes entre 0 y 1. En ambos reproductores el primer compás empieza en 0.
- Haz una pasada al inicio, a mitad de la acción y al final. Comprueba pose, contacto, foco, subtítulo y continuidad con el plano siguiente. Cambia de escena mientras el editor tiene el foco y confirma que el panel y el escenario conservan el mismo índice.
- En esta máquina usa pruebas ligeras y vistas web. Vercel sirve la previsualización y el worker existente hace el render pesado cuando corresponde. Reporta si comprobaste una vista web o un MP4, y qué quedó pendiente de validar con voz o credenciales reales.

## Colección ilustrada

Cada corto del catálogo tiene cuatro planos. Las imágenes y las voces viven en `assets/stories/<clave>/`. Revisa la continuidad entre las cuatro ilustraciones, y compón el movimiento del objeto protagonista en `js/story-shots.js` contra cada una. Mide la duración desde el audio y conserva las marcas de palabra del sintetizador. Comprueba el MP4 con sus dos pistas y revisa el encuadre con subtítulos antes de publicar su enlace en la filmoteca.

Para exportar el catálogo en la nube, el flujo `.github/workflows/render-stories.yml` recibe un array JSON de claves. También se puede usar un despliegue de vista previa de Vercel con `CLOUDINARY_URL` en sus variables y una edición propia en `STORY_EDITION`. En la vista previa Linux x64, después de `npm ci --omit=dev`, el comando de compilación para un corto es:

```sh
npm install --no-save --ignore-scripts @napi-rs/canvas@0.1.80 @ffmpeg-installer/linux-x64@4.1.0 @ffprobe-installer/linux-x64@5.2.0 && node scripts/render-story.mjs cometa
```

El renderizador comprueba ambos ejecutables antes del primer fotograma. Tras la exportación, valida el número de fotogramas, duración, vídeo y audio. La subida devuelve la URL en `output/<clave>.json`. Comprueba la reproducción y añade la URL versionada a `js/story-films.js` para activar la descarga en `/historias`. La publicación habitual de la web sirve el catálogo ya exportado.
