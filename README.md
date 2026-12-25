# Visor de libros

App para leer libros en PDF en el móvil y la tableta. Recoloca el texto a la medida de la pantalla y lo pasa página a página, con botones de Atrás, Índice y Adelante. Lleva el diseño Esencial de Misal, Biblia, Libro de oraciones y Oración mental, en color ámbar.

- `index.html`, `app.js`, `estilo.css`: la app.
- `extraer.js`: saca del PDF los párrafos, títulos, índices, colores y dibujos.
- `libro.json` y `paginas/`: *La Santa Misa*, el libro que trae de muestra.
- `sw.js`: uso sin conexión. Lo genera `publicar.py`.

Los PDF que se añaden se guardan solo en el dispositivo.

## Publicar un cambio

1. Sube `VERSION` en `app.js`.
2. Ejecuta `python3 publicar.py`.
3. Sube los archivos a `main`.

El color está al principio de la sección «color propio del Visor» de `estilo.css`.

Textos y edición: Antonio Guillén Peche.
