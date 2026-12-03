# Google Drive + GitHub Pages

La galería es un sitio estático publicado desde GitHub. Cada cliente abre la carpeta de Drive que le compartes. Las fotos y los originales permanecen en Drive: no se copian al repositorio ni se suben a Pages. Al navegar, el navegador pide a Drive un listado y miniaturas reducidas; para descargar un original, el cliente puede abrir la carpeta de Drive.

## Configuración inicial

1. En Google Cloud crea un proyecto, activa Google Drive API y crea una clave de API.
2. Restricciones de la clave: **Sitios web** y el dominio `https://manuumr.github.io/GaleriaManuRomero/*`; restringe las API permitidas a **Google Drive API**. La clave aparecerá en el código público, así que las restricciones son necesarias. No es una contraseña ni una clave privada de cuenta de servicio.
3. En `site/config.js`, reemplaza `PEGA_AQUI_TU_CLAVE_DE_API` por la clave restringida.
4. En Drive, comparte cada carpeta de cliente como **Cualquier persona con el enlace — Lector**. Esto permite que cualquiera que reciba el enlace de galería vea y descargue las fotos.
5. En GitHub, comprueba que Pages use **GitHub Actions**. Los cambios en `main` publican el sitio automáticamente.

La página de inicio tiene un campo para pegar el enlace de Drive. Al abrir la carpeta, la dirección de la barra del navegador es el enlace que se comparte con el cliente. Si Drive incluye `resourcekey` en el enlace, la web lo conserva.

## Coste, capacidad y privacidad

El álbum puede acercarse a 1 GB porque los archivos originales siguen en Drive; ese peso no se sube a GitHub. El sitio HTML se sirve desde GitHub Pages y Google Drive entrega las miniaturas y los originales. Para unas 20 visitas al día no hace falta un sistema de almacenamiento adicional, pero ni Drive ni Pages ofrecen capacidad ilimitada garantizada. Las descargas simultáneas de originales dependen de Drive y de la conexión del cliente.

El acceso es **no listado, no autenticado**: quien tenga el enlace puede abrir la galería. Las carpetas deben tener acceso mediante enlace para que la web pueda leerlas. No uses esto para fotografías que requieran control de acceso individual.

## Seguridad pendiente

El ZIP anterior incluía una clave privada de cuenta de servicio. Revócala en Google Cloud y elimínala del proyecto. Esta versión no usa esa clave ni una cuenta de servicio; solo necesita la clave de API restringida descrita arriba.
