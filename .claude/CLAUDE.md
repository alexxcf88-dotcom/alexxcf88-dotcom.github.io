# ditbo.es: cómo trabajar el diseño

Web estática servida por GitHub Pages desde `main` (dominio en `CNAME`). Las carpetas y archivos que
empiezan por punto (`.claude/`, `.mcp.json`) no se publican.

## Skills de diseño instaladas (`.claude/skills/`)

| Skill | Para qué | Origen |
|---|---|---|
| `impeccable` | Reglas de tipografía, espaciado, layout y color; `audit`, `polish`, `critique`, `layout`, `typeset`… | pbakaus/impeccable (Apache 2.0) |
| `emil-design-eng` | Animación e interacción: curvas, duraciones, estados al pulsar, hover en táctil | emilkowalski/skills (MIT) |
| `design-taste-frontend` | Taste Skill: evitar el aspecto genérico «hecho por IA», referencias de webs buenas | Leonxlnx/taste-skill (MIT) |
| `unslop-ui` | Quitar adorno y texto de relleno | felipebasurto/unslop-ui (MIT) |
| `scroll-world` | Web en la que la cámara «vuela» entre escenas al hacer scroll (efecto Apple) | oso95/scroll-world (MIT) |

Además, las 25 del carrusel «Claude diseña horrible» (@ginopatti), cada una con su licencia:

- Diseño (Anthropic, anthropics/skills): `frontend-design`, `theme-factory`, `canvas-design`, `web-artifacts-builder`, `webapp-testing`.
- UI UX Pro Max (nextlevelbuilder/ui-ux-pro-max-skill): `ui-ux-pro-max`, `design-system`, `ui-styling`, `banner-design`, `brand`, `slides`.
- Marketing (coreyhaines31/marketingskills): `copywriting`, `copy-editing`, `cro`, `popups`, `marketing-psychology`,
  `site-architecture`, `seo-audit`, `ai-seo`, `schema`, `conversion-tracking`.
- Proceso (obra/superpowers): `brainstorming`, `writing-plans`, `systematic-debugging`, `verification-before-completion`.

Los textos de la web los decide el dueño: `copywriting`, `copy-editing` y `cro` proponen, no reescriben sin permiso.

Antes de tocar la parte visual, carga `impeccable` y, si hay movimiento o botones, `emil-design-eng`.

## Lo que ya está decidido (no lo deshagas sin que lo pidan)

- Paleta de ditbo: aqua `#5af0d8`, naranja, fondo casi negro `#070a09`; el hero es claro y el resto oscuro.
- El 1 de diciembre se revirtió una pasada de `unslop-ui` que quitaba etiquetas y adornos: los antetítulos
  de sección y la pegatina «MES GRATIS» se quedan. Las reglas de las skills que pidan quitarlos ceden ante esto.
- Taste Skill está pensada para webs nuevas generadas desde cero: sus reglas de contactos `.example`, «sin
  violeta» o el gate de entrega no se aplican a esta web real; úsala como criterio, no como plantilla.

## Comprobar siempre en el navegador (MCP de Playwright)

`.mcp.json` declara dos servidores MCP del proyecto:

- `playwright`: Claude abre la web, la recorre, hace capturas y pulsa botones. Sirve la web con
  `python3 -m http.server 8765` y mira `http://127.0.0.1:8765/` a 1440, 768, 390 y 320 de ancho. Haz scroll
  antes de la captura: muchas secciones aparecen al entrar en pantalla.
- `figma`: el servidor remoto oficial de Figma. La primera vez hay que autorizarlo: en Claude Code,
  `/mcp` → figma → Authenticate → Allow Access (cuenta de Figma de ditbo).

## Pulido aplicado (bloque final de `css/componentes.css`)

- En pantallas táctiles (`hover: none`) los botones no se quedan levantados tras tocarlos.
- Al pulsar, botones y chips se hunden un 3 % (`scale(.97)`); sin movimiento con `prefers-reduced-motion`.
- Barra de desplazamiento en los colores de ditbo y zona táctil más grande en «Primer mes gratis».
- Cinta de programas de gestión más grande: logos de 38 px (30 px en móvil) y nombres de 32 px (24 px).
  Hueco y `padding-right` de cada pista iguales para que el bucle no salte; duración 48 s (34 s en móvil).

## Panel de la clínica (`panel/index.html`)

- Estilo cristal en el bloque `<style id="cristal">`: luz de color difuminada fija detrás (no animarla: el
  `backdrop-filter` se recalcularía en cada fotograma), tarjetas translúcidas, cifras con su tinte y subida
  de 4 px al pasar el ratón solo con ratón. `#caj` (cajón lateral) lleva fondo casi opaco para leerse bien.
- Si cambias el panel, sube `CACHE` en `panel/sw.js` y el `?v=` del iframe `panel/?v=` en `index.html`.

## Scroll World (pendiente de cuentas)

Instalada pero sin ejecutar: genera las escenas con **Higgsfield** (`higgsfield auth login`, OAuth que solo
puede hacer el dueño de la cuenta) y los vídeos con **Monid** (de pago por clip; unos 27 $ por 6 escenas en
1080p, el doble con versión móvil) o con créditos de Higgsfield. Necesita `ffmpeg`. Ejecútala en un ordenador
con esas cuentas iniciadas y antes de gastar confirma con el dueño el número de escenas y el coste.

## Velocidad, SEO y medición

- `index.html` precarga `cristina3d.js` con la MISMA versión que importa `hero.js` (si no, se descarga dos veces) y
  la imagen 3D con `crossorigin="anonymous"`, porque `THREE.TextureLoader` la pide así.
- El iframe del panel usa `data-src`: `landing.js` le pone el `src` cuando el visitante está a 900 px.
- Fuentes propias en `/fonts` (Archivo, Inter, Instrument Serif; licencias OFL al lado). Nada de Google Fonts.
- `/llms.txt` resume ditbo, planes y precios para ChatGPT, Claude o Perplexity. **Si cambian los precios, los
  minutos o el FAQ, cámbialo también ahí** (y en el JSON-LD de `index.html`).
- Conversiones: GoatCounter (sin cookies) cuenta `evento/pedir-demo-enviada` solo tras la respuesta OK del
  servidor y `evento/llamada-a-cristina`. El píxel de Meta no hace nada mientras `PIXEL_ID` esté vacío en
  `js/consent-pixel.js`.

Si cambias `css/componentes.css`, sube su `?v=` en `index.html` para que los navegadores no usen la copia vieja.
