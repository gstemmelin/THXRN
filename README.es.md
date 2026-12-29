<div align="center">

<img src="docs/assets/hero-banner.png" alt="THXRN — Estudio Vectorial Procedural de Cybersigilism y Neotribal" width="100%" />

<br />

**[English](README.md) · [Español](README.es.md)**

<br />

![Versión](https://img.shields.io/badge/versi%C3%B3n-1.15.0-f6f8fb?style=flat-square&labelColor=0d1016)
![Plataforma](https://img.shields.io/badge/plataforma-Web%20%2B%20Windows%20x64-94a3b8?style=flat-square&labelColor=0d1016)
![Motor](https://img.shields.io/badge/motor-Geometr%C3%ADa%20Procedural%20%7C%20Sin%20IA-38bdf8?style=flat-square&labelColor=0d1016)
![Offline](https://img.shields.io/badge/red-100%25%20Local%20%7C%20Sin%20Backend-cbd5e1?style=flat-square&labelColor=0d1016)
![Idiomas](https://img.shields.io/badge/UI-EN%20%2F%20ES-e2e8f0?style=flat-square&labelColor=0d1016)

<p>
  <strong>Dibujá una línea, una curva o un boceto simple — THXRN lo transforma en tiempo real en arte vectorial estilo cybersigilism y neotribal.</strong><br />
  Geometría procedural pura y operaciones booleanas. Sin cuentas, sin backend y sin APIs de IA.
</p>

<p>
  <a href="https://gstemmelin.github.io/THXRN/"><img src="https://img.shields.io/badge/Abrir_Web_App-gstemmelin.github.io%2FTHXRN-f6f8fb?style=for-the-badge&labelColor=0d1016" alt="Abrir THXRN Web App" /></a>
</p>

[App Web](https://gstemmelin.github.io/THXRN/) · [Demo](#demo) · [Estilos](#5-estilos-procedurales) · [Cómo funciona](#cómo-funciona) · [Interfaz](#interfaz) · [Funciones](#funciones) · [Cómo ejecutarlo](#cómo-ejecutarlo) · [Atajos](#atajos-de-teclado)

</div>

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="demo"></a>
## ◆ Demo en vivo

<p align="center">
  <img src="docs/assets/demo.gif" alt="Demo en vivo de THXRN: trazo a mano alzada, transformación instantánea en Espinas cromadas, cambio por los 5 estilos, espejo vertical, botón Variar y modo Plantilla limpia" width="100%" />
  <br />
  <sub><em>Grabado en vivo dentro de <strong>THXRN v1.15.0</strong> — trazo libre → <strong>Espinas cromadas</strong> al instante → los 5 estilos → <strong>Espejo vertical</strong> → <strong>Variar</strong> → <strong>Plantilla</strong> limpia.</em></sub>
</p>

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

## ¿Por qué THXRN?

**THXRN** es un programa de escritorio offline para Windows pensado para tatuadores, diseñadores gráficos e ilustradores que buscan ornamentos **cybersigilism** y **neotribal** fieles al movimiento de su propio trazo.

- **Tu trazo sigue siendo la columna:** cada espina, voluta, célula líquida y cuchilla nace *tangente* a tu boceto, sin pegar adornos al azar encima.
- **Vectorial puro y en tiempo real:** los 5 estilos se calculan en milisegundos en CPU con `clipper-lib` y generan trazados SVG suaves e infinitamente escalables.
- **Mouse y tableta gráfica:** soporte mediante Pointer Events (`getCoalescedEvents()`) con sensibilidad de presión del lápiz.
- **Listo para plantilla de tatuaje:** el modo **Plantilla** elimina brillos, normaliza modos de fusión y deja tinta `#000` limpia sobre fondo `#fff`.

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="5-estilos-procedurales"></a>
## ◆ 5 Estilos Procedurales

Las muestras fueron generadas en vivo por el motor de **THXRN v1.15.0** sin IA. Cada tarjeta incluye vista previa en **modo oscuro**, miniatura en **plantilla B/N**, cantidad real de contornos y tiempo de generación en CPU.

<p align="center">
  <img src="docs/assets/styles-showcase.png" alt="Los 5 estilos procedurales de THXRN: Filigrana gótica, Espinas cromadas, Red orgánica, Eclipse y Pluma afilada" width="100%" />
</p>

| # | Estilo | Nombre en inglés | Rasgos visuales | Módulo |
| :-: | --- | --- | --- | --- |
| **01** | **Filigrana gótica** | *Gothic Filigree* | Enredaderas en S de doble contorno, volutas en espiral, hojas guadaña y medallón gótico central con offset negativo. | [`gothic-filigree.js`](src/core/styles/gothic-filigree.js) |
| **02** | **Espinas cromadas** | *Chrome Thorns* | Agujas largas y agresivas, ganchos agudos, lazos arqueados, lanzas terminales y cortes internos tipo metal afilado. | [`chrome-thorns.js`](src/core/styles/chrome-thorns.js) |
| **03** | **Red orgánica** | *Silk Web* | Malla sedosa de células huecas fusionadas por cierre morfológico (`+R / -R`) con grandes arcos circulares finísimos. | [`silk-web.js`](src/core/styles/silk-web.js) |
| **04** | **Eclipse** | *Eclipse* | Columna orgánica dentada, aros lunares abiertos, corona en media luna espinosa perforada y péndulo gótico colgante. | [`eclipse.js`](src/core/styles/eclipse.js) |
| **05** | **Pluma afilada** | *Razor Plume* | Silueta caligráfica sólida con cola limpia de pluma, cuchillas curvas tangentes, arcos en hoz y nodos cóncavos afilados. | [`plume.js`](src/core/styles/plume.js) |

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="cómo-funciona"></a>
## ◆ Cómo funciona

Cada trazo atraviesa una tubería procedural determinista: cambiá de estilo, ajustá los controles, probá simetrías o pulsá **Variar (`V`)** y lo ya dibujado se actualiza al instante sin volver a trazar.

<p align="center">
  <img src="docs/assets/pipeline-sketch-to-sigil.png" alt="Pipeline de THXRN: boceto inicial, geometría procedural y plantilla limpia" width="100%" />
</p>

### Simetría multi-eje

Guías punteadas en vivo reflejan cada trazo por capa — cambiá al vuelo desde el botón **Simetría** de la barra lateral, el menú superior o el panel **Estilo**.

<p align="center">
  <img src="docs/assets/symmetry-modes.png" alt="Modos de simetría: Ninguna, Vertical, Horizontal, Doble, Radial x4 y Radial x8" width="100%" />
</p>

> También incluye **Radial ×6** (`none`, `vertical`, `horizontal`, `quad`, `radial-4`, `radial-6`, `radial-8`).

### Modo de cruce / superposición *(v1.14+)*

Al dibujar dos trazos juntos o usar simetría, podés elegir por capa cómo resolver las intersecciones debajo de **Simetría** (se guarda en `.sigil` v5):

<p align="center">
  <img src="docs/assets/overlap-comparison.png" alt="Comparativa de modo de cruce: Unir (Solid) vs Recortar (Cutout)" width="100%" />
</p>

- **`Unir` / `Solid` *(predeterminado)*:** ambos trazos se mantienen del mismo color, sin cuadros negros en los cruces, preservando los huecos internos reales de cada estilo.
- **`Recortar` / `Cutout` *(opcional)*:** mantiene el recorte negativo `evenodd` en las intersecciones para efectos gráficos o calados.

### Plantilla limpia ↔ Modo oscuro

Alterná en un clic entre fondo oscuro (`B/N`), **Plantilla** limpia (`#000` sobre `#fff`, sin brillos y con fusión normal) o cualquier combinación **Custom** — exportable a **SVG** vectorial o **PNG 1×–4×** con fondo transparente opcional.

<p align="center">
  <img src="docs/assets/stencil-split.png" alt="Comparativa dividida entre Plantilla limpia y Modo oscuro" width="100%" />
</p>

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="interfaz"></a>
## ◆ Interfaz

Diseñada para darle todo el protagonismo al lienzo: tema **oscuro** (predeterminado) y **claro** sincronizado con la barra de Windows, **paneles acoplables y arrastrables** (`Estilo`, `Imagen y salida`, `Capas`), barra de herramientas movible (izquierda/derecha) y selector de idioma **English / Español** en **⚙ Ajustes**.

<table>
  <tr>
    <th width="50%">Tema oscuro · Mover y menú contextual (v1.15)</th>
    <th width="50%">Tema claro · Multicapa con color por capa (v1.15)</th>
  </tr>
  <tr>
    <td><img src="docs/assets/app-dark.png" alt="THXRN v1.15 en tema oscuro con caja de transformación y menú de clic derecho" width="100%" /></td>
    <td><img src="docs/assets/app-light.png" alt="THXRN v1.15 en tema claro con Filigrana roja y Espinas negras" width="100%" /></td>
  </tr>
</table>

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="funciones"></a>
## ◆ Funciones

| Categoría | Qué incluye |
| --- | --- |
| **Herramientas de dibujo** | Pincel libre (`B`), línea recta (`L`), curva en 2 pasos (`C`), borrador de trazos (`E`), soporte para mouse y lápiz óptico con presión. |
| **Transformación tipo Photoshop (`T`)** | Caja con escala desde esquinas, estirado en bordes, rotación, pivote central, barra flotante (`Escala`, `Ángulo`, `Voltear H/V`, `Restablecer`, `Shift` cada 15°) **y menú de clic derecho**: Rotar `180°`, `+90°`, `-90°`, Voltear horizontal/vertical, Centrar en el lienzo, Ajustar al lienzo, Duplicar capa, Restablecer y Finalizar. |
| **Controles procedurales** | 6 deslizadores en tiempo real — **Densidad**, **Largo**, **Grosor**, **Curva**, **Adornos** y **Brillo** — más botón **Variar (`V`)** por semilla. |
| **Sistema multicapa** | Capas vectoriales ilimitadas y capas de **imagen de calco** no exportables (`PNG`, `JPG`, `WEBP`, `BMP`, `GIF`, `SVG`). Color por capa, opacidad (`0–100%`), visibilidad, bloqueo, renombrado (doble clic), duplicar, combinar abajo, reordenar, borrar y **7 modos de fusión**. |
| **Color y lienzo** | `B/N`, `Plantilla` (`#000`/`#fff`) y `Custom`. Tamaños predefinidos: `1200×900`, `1080×1080`, `1080×1920`, `1920×1080`, `2560×1440`, `3840×2160`, `2480×3508 (A4 300 dpi)` o personalizado (`256–8192 px`). |
| **Proyectos y exportación** | Guardar y abrir proyectos editables `.sigil` JSON v5 (compatible con v1–v4; omite capas antiguas de texto eliminadas y redirige estilos desconocidos). Exportación en **SVG** y **PNG** (`1×`–`4×`, con o sin fondo transparente). |
| **Espacio de trabajo** | Arrastrá paneles desde `⋮⋮` para reordenarlos o pasarlos de lado, mové la barra de herramientas, grilla guía (`G`), boceto original (`H`), ocultar paneles (`Tab`), Deshacer/Rehacer (`Ctrl+Z` / `Ctrl+Y`), EN/ES y temas oscuro/claro. |

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="cómo-ejecutarlo"></a>
## ◆ Cómo ejecutarlo

### Usarla desde el navegador *(PC, tablet y celular)*

Abrí **[https://gstemmelin.github.io/THXRN/](https://gstemmelin.github.io/THXRN/)** — todo corre 100% en tu navegador sin subir archivos, con interfaz adaptada a pantallas táctiles (cajón deslizable de Paneles y zoom con pellizco) y aviso antes de cerrar si tenés cambios sin guardar.

### Abrir el `.exe` portable *(Windows, sin saber programar)*

1. Descargá **`THXRN.exe`** desde **GitHub Releases** (o abrí tu carpeta local `release/` después de ejecutar `npm run dist:portable`).
2. Hacé doble clic en **`THXRN.exe`** (~79 MB, no requiere instalación ni internet).
3. Dibujá sobre el lienzo: el diseño se genera al instante.
4. *(Opcional)* Para cambiar el idioma a **Español**, hacé clic en el ícono **⚙** arriba a la derecha y elegí `Español` en **Language**.

<details>
<summary><strong>Regenerar el ícono o las imágenes del README</strong></summary>

```bash
# Reconstruye assets/icon.png (512×512) y assets/icon.ico (256..16 px) desde assets/icon2.png
npm run build:icon

# Regenera las láminas visuales en docs/assets/
node scripts/build-readme-assets.mjs
npx electron scripts/capture-readme-assets.cjs
```

> La carpeta `docs/` está fuera de `build.files` en `package.json`, por lo que las imágenes del README no aumentan el tamaño de `THXRN.exe`.

</details>

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="atajos-de-teclado"></a>
## ◆ Atajos de teclado

| Atajo | Acción | Atajo | Acción |
| :---: | --- | :---: | --- |
| `B` | Pincel libre | `V` | Variar diseño y controles |
| `L` | Línea recta | `G` | Mostrar/ocultar cuadrícula |
| `C` | Curva en 2 pasos | `H` | Ver/ocultar boceto original |
| `E` | Borrador de trazos | `Tab` | Mostrar/ocultar paneles |
| `T` / `Ctrl+T` *(Escritorio)* | Transformar capa activa | `Espacio + Arrastrar` | Desplazar lienzo |
| `Clic derecho` *(Mover)* | Menú contextual de transformación | `Rueda` / `+` `-` / `0` | Zoom / Encajar lienzo |
| `Ctrl+Z` / `Ctrl+Y` | Deshacer / Rehacer | `Esc` | Cerrar menú / cancelar curva / salir de Mover |
| `Alt+N` *(Web)* / `Ctrl+N` *(Escritorio)* | Nuevo proyecto | `Ctrl+S` / `Ctrl+O` | Guardar / Abrir `.sigil` |

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="estructura-del-proyecto"></a>
## ◆ Estructura del proyecto

```text
DrawToSigilism/
├── electron/
│   ├── main.js               # Ventana sin bordes, barra sincronizada y diálogos IPC offline
│   └── preload.js            # Puente seguro (sandbox + contextIsolation)
├── src/
│   ├── core/
│   │   ├── styles/           # Los 5 estilos procedurales + overlap.js + registro
│   │   ├── clipper-adapter.js# Envoltorio booleano de ClipperLib (unión, diferencia, offset)
│   │   ├── exporter.js       # Serializador SVG y exportador PNG de alta resolución
│   │   ├── geometry.js       # Cintas de ancho variable, espinas, espirales y simetrías
│   │   ├── math.js           # Suavizado de trazos, picos de curvatura y marcos tangentes
│   │   ├── project.js        # Guardado .sigil JSON v5 y migración compatible v1–v4
│   │   └── rng.js            # Generador pseudoaleatorio por semilla y ruido 1D
│   ├── ui/                   # Estado y lienzo (app.js), diccionarios EN/ES, íconos y miniaturas
│   ├── styles/app.css        # Tokens de tema oscuro/claro y paneles acoplables
│   └── vendor/clipper.js     # ClipperLib empaquetado localmente (offline)
├── assets/                   # Ícono oficial alado (icon2.png → icon.png / icon.ico)
├── docs/assets/              # Banners, galerías y capturas del README
├── scripts/                  # Verificación, ícono, hook afterPack y generador de láminas
├── index.html                # Interfaz principal
└── package.json              # Configuración Electron 35 + electron-builder (THXRN v1.15.0)
```

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<details>
<summary><strong>Stack técnico e historial destacado</strong></summary>

- **Stack:** Electron `^35.0.0`, `electron-builder` `^25.1.8`, `clipper-lib` `^6.4.2`, `rcedit` `^5.0.2`, módulos ES nativos, HTML5 Canvas 2D y SVG.
- **v1.15.0:** Menú contextual de clic derecho tipo Photoshop en la herramienta **Mover** (rotar `180°`/`+90°`/`-90°`, voltear H/V, centrar, ajustar, duplicar, restablecer, finalizar) integrado con Deshacer/Rehacer y bilingüe EN/ES.
- **v1.14.0:** Opción **Cruce / Overlap** por capa (**Unir / Solid** por defecto para evitar huecos negros al cruzar trazos; **Recortar / Cutout** opcional) en los 5 estilos, miniaturas, SVG/PNG y `.sigil` v5.
- **v1.13.0:** Nuevo estilo **Pluma afilada / Razor Plume** (Estilo 5), grilla compacta `3 + 2` y nuevo ícono oficial alado embebido en `THXRN.exe`.
- **Hitos previos:** Rebrand final a **THXRN**, menú de Ajustes EN/ES, paneles arrastrables/acoplables, multicapa con imágenes de calco y formato `.sigil` v5 retrocompatible con v1–v4.

</details>

<div align="center">

<sub>Hecho con geometría procedural pura · Sin IA · <strong>THXRN v1.15.0</strong> · Creado por <strong>gstemmelin</strong></sub>

</div>
