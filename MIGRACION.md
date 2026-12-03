# Galerías estáticas con Drive y GitHub Pages

Este prototipo deja los originales en Google Drive y publica una página estática desde GitHub Pages. GitHub Actions usa una cuenta de servicio de solo lectura para generar un manifiesto con los nombres e identificadores de imágenes. El manifiesto se publica como artefacto del sitio y no se guarda en Git. Ninguna clave de Google se entrega al navegador. La web no consulta Drive API durante la navegación.

## Antes de activarlo

1. Revoca la clave privada que se incluyó en el ZIP anterior y crea una clave nueva para una cuenta de servicio de solo lectura.
2. Comparte las carpetas con la cuenta de servicio como lector. Para que las fotos se vean y descarguen desde el navegador del cliente, configura su acceso como “Cualquier persona con el enlace: lector”.
3. Crea un repositorio público en GitHub para usar GitHub Pages sin coste (el repositorio contiene el código y el flujo, no las fotos ni el JSON de galería). Añade `GOOGLE_SERVICE_ACCOUNT_JSON` en Settings → Secrets and variables → Actions. No guardes credenciales ni manifiestos en el repositorio.
4. Activa GitHub Pages con GitHub Actions como fuente y ejecuta “Publicar galería desde Google Drive”, proporcionando el ID de carpeta, un identificador aleatorio y el título.
5. El enlace queda con formato `https://<usuario>.github.io/<repositorio>/?g=<identificador>`.

## Límites y privacidad

El álbum puede tener casi 1 GB porque las fotografías permanecen en Drive; no se suben a GitHub. El manifiesto publicado contiene metadatos/IDs y enlaces a fotos; por tanto, funciona como galería no listada, no como control de acceso. Cualquier persona que reciba el enlace puede acceder y compartirlo. Las miniaturas y los originales siguen sujetos a disponibilidad, permisos, cuotas y límites de descarga de Google Drive. GitHub Pages tiene límites de uso; no es una garantía de tráfico ilimitado.

El navegador usa enlaces de descarga individuales de Drive. La descarga de muchas originales a la vez puede requerir que el navegador permita varias descargas; para una experiencia más controlada, usar el enlace a la carpeta de Drive.

## Actualizar fotos

Ejecuta de nuevo el flujo para regenerar el manifiesto. El enlace y las fotos no cambian de dirección. La sincronización no copia ni borra imágenes de Drive.
