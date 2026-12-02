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

Si cambias `css/componentes.css`, sube su `?v=` en `index.html` para que los navegadores no usen la copia vieja.
