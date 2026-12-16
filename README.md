# Ovilla · sitio web estático

Sin Node, sin npm, sin build. Conviene servir la carpeta con un servidor estático:

```sh
python3 -m http.server 8000
```

Después visita `http://localhost:8000`. También funciona con la extensión **Live Server** de VS Code.

## Estructura

- `index.html` — HTML semántico, configuración de Tailwind y SEO/JSON-LD.
- `js/main.js` — objeto `CONFIG` (contacto y textos), interactividad y animaciones.
- `js/works-data.js` — manifiesto estático de trabajos, generado automáticamente.
- `style.css` — variables de color, rejilla, foco y `prefers-reduced-motion`.
- `tools/generate-works.py` — regenerador del manifiesto, sin dependencias de Node.
- `assets/models/` — coloca aquí `piston.glb`, `bujia.glb`, `disco.glb`, `engrane.glb` y `llave.glb` para reemplazar los modelos procedurales automáticamente.
- `assets/svg/` — fallbacks técnicos del visor y marca.
- `assets/works/` — fotos y videos originales (nunca se modifican).
- `assets/optimized/` — copias webp/mp4/posters generadas, usadas por el sitio.

## Datos del negocio

Teléfono, WhatsApp, enlace de Maps, textos y servicios están en `CONFIG`, al inicio de `js/main.js`. El bloque de contacto usa el iframe de Street View y el botón «Cómo llegar» apunta a `CONFIG.mapsUrl`.

## Añadir trabajos nuevos

1. Crea una carpeta dentro de `assets/works/` con el nombre del trabajo (guiones o guiones bajos se convierten en espacios).
2. Mete ahí las fotos (jpg/png/webp) y videos (mp4/webm) del trabajo.
3. Ejecuta:

```sh
python3 tools/generate-works.py --optimize
```

El script crea/actualiza `js/works-data.js` y las copias optimizadas en `assets/optimized/<slug>/`, sin tocar los originales. Usa `ffmpeg`/`ffprobe` si están disponibles; si no, genera el manifiesto con las rutas originales. Para regenerar solo el manifiesto, omite `--optimize` (reutiliza las copias optimizadas ya existentes).

## Hero

Foto de fondo a pantalla completa (`assets/optimized/hero/inicio.webp`, generada desde `assets/works/otros/` sin tocar el original) con capa plana `bg-ink/70`, y una tarjeta de «Trabajos recientes» escrita a mano en `index.html`. Para cambiar la foto, reemplaza ese archivo o la ruta del `<img>` del hero.

## Galería

Cada tarjeta abre un lightbox con todas las fotos y videos del trabajo. Navegación: flechas del teclado, botones ← → o swipe; cierre con Esc o clic fuera. El foco queda atrapado dentro del diálogo y vuelve a la tarjeta al cerrar. Los videos están silenciados por defecto, se reproducen solo al estar visibles y el botón «Activar sonido» habilita el audio. Con `prefers-reduced-motion` no hay autoplay ni animaciones pesadas.

## Librerías CDN (versiones fijas)

Tailwind Play CDN 3.4.17 · Lenis 1.1.20 · GSAP + ScrollTrigger 3.12.5 · Motion 12.23.12 · Three.js 0.160.0 con `GLTFLoader` y `RoomEnvironment` (importmap fijo a jsDelivr).

## SEO y redes

Las meta tags están en el `<head>` de `index.html`. **Antes de publicar**, busca y reemplaza `https://TU-DOMINIO.com` por tu dominio real (canonical, og:url, og:image, twitter:image y JSON-LD). La imagen de portada está en `assets/img/og.jpg` (1200×630) y el icono de iOS en `assets/img/apple-touch-icon.png`.
