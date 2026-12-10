# Aula Narrativa

**Más allá de la nota.** Archivo abierto de obras sonoras, audiovisuales, fotográficas y transmedia de estudiantes de Comunicación Social y Periodismo, y producciones de su docente.

Sitio: https://aula-narrativa.github.io

Aula Narrativa es una iniciativa pedagógica independiente: no es un canal oficial de ninguna institución. Cada obra pertenece a sus autores y se publica con la licencia Creative Commons que ellos eligieron.

## Cómo funciona

**Panel de control: la pestaña "Catálogo"** de la hoja de respuestas del formulario de obras. Cada obra es una fila; ahí se pegan el ID de Internet Archive, el enlace de YouTube, el de Instagram, si es destacada y a qué recorrido pertenece. El sitio lee esa pestaña publicada como CSV (`catalogo` en `ajustes.json`). Lo que se escribe en la hoja aparece en el sitio, sin tocar código.

- Las obras **se leen solas desde Internet Archive**: el sitio muestra todo lo que la cuenta `aula.narrativa.co@gmail.com` haya subido con la etiqueta (Subject) `aulanarrativa`. Título, autores, descripción, fecha, licencia y archivos salen de ahí.
- `ajustes.json` guarda lo que Internet Archive no tiene: curso, sede, semestre, video de YouTube, enlace de Instagram, obras destacadas y recorridos.

## Agregar datos de una obra en `ajustes.json`

Cada obra se identifica por su identificador de Internet Archive (lo que va después de `archive.org/details/`):

```json
"obras": {
  "la-cacica-timana-2026b": {
    "curso": "Taller de Imagen Fija",
    "sede": "Neiva",
    "semestre": "2026-B",
    "lugar": "Timaná, Huila",
    "fecha": "14 de agosto de 2026",
    "rol": "fotografía",
    "youtube": "",
    "instagram": "https://www.instagram.com/p/XXXXXXXX/"
  }
}
```

- `youtube`: solo el código del video (lo que va después de `watch?v=`). Si está, el video se reproduce desde YouTube; si no, desde Internet Archive.
- `tipo`: opcional. Usa `"Transmedia"` para un proyecto con varias piezas, y lista los identificadores de sus piezas en `"partes": ["id-pieza-1", "id-pieza-2"]`.

Destacadas (portada) y recorridos:

```json
"destacadas": ["id-obra-1", "id-obra-2"],
"recorridos": [
  { "titulo": "Huila en imágenes", "descripcion": "Monumentos y paisajes del departamento.", "obras": ["id-1", "id-2", "id-3"] }
]
```
