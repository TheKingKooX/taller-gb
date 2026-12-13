# GB Taller — Inventario y Catálogo (sitio nuevo)

Sitio nuevo, hecho desde cero, enfocado en: **inventario del taller + catálogo público + contacto por WhatsApp**. Reutiliza el mismo proyecto Firebase (`gb-taller-pe`) que la versión anterior, pero con su propia colección (`inventario`) y sus propias reglas.

## Archivos
- `index.html` — catálogo público: busca, filtra por moto/categoría, botón de WhatsApp por producto.
- `admin.html` — panel del taller: login con Google (solo la cuenta autorizada), alta/edición/borrado de productos, subir foto desde el dispositivo.
- `firebase.js` — conexión compartida a Firestore y Auth (usado por los dos HTML).
- `assets/` — logo y fotos reutilizadas de `gb-taller-web/assets`.

## Cómo probarlo en este equipo
No hace falta compilar nada. Para que el login con Google y los módulos (`type="module"`) funcionen, el sitio necesita servirse por `http://`, no abrirse como archivo (`file://`). Con Python instalado:

```powershell
cd "C:\Users\Kleiberson\Documents\Proyecto\Taller App\taller-gb"; python -m http.server 8765
```

Y abrir `http://localhost:8765`.

## Publicarlo en Hostinger
1. Sube el **contenido** de esta carpeta (`index.html`, `admin.html`, `firebase.js`, `assets/`) a la raíz del sitio en Hostinger (por FTP o el Administrador de Archivos). No hace falta build ni Node — son archivos estáticos.
2. En la [consola de Firebase](https://console.firebase.google.com/project/gb-taller-pe/authentication/settings) → **Authentication → Settings → Authorized domains**, agrega tu dominio de Hostinger (ej. `gbtaller.com`). Sin este paso, el botón "Entrar con Google" del panel falla en producción.
3. El catálogo (`index.html`) no necesita login, así que funciona apenas subas los archivos.
4. El panel (`admin.html`) solo lo usa tu cuenta (`thekingkoox@gmail.com`) — las reglas de Firestore ya lo protegen aunque alguien más encuentre la URL.

## Qué quedó fuera (a propósito, para una segunda etapa)
- Pagos en línea (QR / Yape / Lemon) — el MVP solo contacta por WhatsApp.
- Seguimiento de reparaciones (tacómetro de 5 etapas).
- Carrito de compras con varios productos a la vez.

Todo eso existe ya en `gb-taller-web/` como referencia, por si se reintegra más adelante.
