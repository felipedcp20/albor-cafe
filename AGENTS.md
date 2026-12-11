# Albor Café

## Propósito y dispositivo

Aplicación Android de caja registradora para Albor Café. Repositorio de referencia en https://github.com/felipedcp20/albor-cafe.git.

- Dispositivo objetivo Samsung Galaxy Tab A6 10.1 de 2016, resolución física de 1920 × 1200 y orientación horizontal.
- Compatibilidad desde Android 8, API 26, y uso en pantalla completa.
- Operación completamente offline mediante Java, Android WebView, HTML, CSS, JavaScript local y SQLite.
- Diseño táctil, elegante y minimalista en verde bosque, crema y dorado, optimizado para 10,1 pulgadas.
- El alcance excluye mesas, meseros, autenticación y servidores. Mantener los recursos de ejecución locales, incluidas fuentes, imágenes y bibliotecas.

## Estado comprobado el 11 de diciembre de 2026

El punto de partida de la revisión fue `main`, commit `7fc0b23` (`update pipeline`), que contenía la versión 1.0. La referencia local `origin/main` apuntaba al mismo commit. Los cambios locales posteriores incorporan la versión 1.2. Comprobar de nuevo la versión y los archivos al retomar el desarrollo.

- `app/build.gradle` declara `versionName '1.2'` y `versionCode 3`.
- El catálogo inicial contiene 25 productos en tres categorías, incluido “Masa madre 400gr” por $15.000, con precios enteros en pesos colombianos.
- Están implementados carrito, registro de ventas, vueltas, botones de denominaciones y pago exacto, edición y activación de productos, resumen por fecha, historial y anulación.
- Dinero recibido, precio y existencias usan campos de solo lectura que abren un teclado numérico propio con borrado, cancelación y aceptación.
- Las existencias comienzan en cero, por elección explícita del usuario. Configurarlas en Productos habilita la venta. El carrito y el cobro verifican disponibilidad, y la venta descuenta unidades junto con su registro. La anulación repone las unidades descontadas una sola vez.

El usuario confirma que la versión 1.0 está instalada y funciona en la tablet. La implementación local de la versión 1.2 se añadió después de la revisión inicial. La verificación física de esa actualización en la tablet sigue pendiente.

## Mapa del proyecto

- `app/src/main/java/co/albor/cafe/MainActivity.java` contiene la actividad, configuración de WebView, modo inmersivo, puente JavaScript y almacenamiento SQLite.
- `app/src/main/assets/index.html` reúne toda la interfaz, estilos, catálogo y lógica de negocio.
- `app/src/main/AndroidManifest.xml` configura orientación horizontal, actividad y tema. Actualmente carece del permiso `INTERNET` y declara `allowBackup="false"`.
- `app/src/main/res/values/styles.xml` y `app/src/main/res/drawable/logo.xml` contienen tema e icono.
- `app/build.gradle`, `build.gradle` y `settings.gradle` contienen identidad, firma y configuración de compilación.
- `.github/workflows/apk.yml` compila, verifica la firma y publica el APK como artefacto de Actions.
- `tests/pos.test.cjs` verifica con Node.js migración, teclado, existencias, cobro, anulaciones y fallos de persistencia.
- `README.md` conserva instrucciones iniciales de la versión 1.0. Su apartado de verificación refleja el entorno de creación original. Para el estado posterior, considerar también lo confirmado por el usuario y las comprobaciones de esta revisión.

## Identidad, firma y actualizaciones

- Conservar `applicationId` y `namespace` como `co.albor.cafe`.
- Conservar `app/albor-debug.jks`, el alias `androiddebugkey` y la configuración de firma existente. Esta clave permite actualizar las instalaciones actuales.
- La huella SHA-256 del certificado local revisado es `86:55:83:D4:FA:14:93:00:2F:3F:7E:A7:E5:EA:66:64:06:D7:7D:14:35:AD:54:7F:25:A7:F1:4B:03:57:7C:20`.
- La comprobación de la clave local sirve como referencia. La firma del APK instalado en la tablet queda pendiente de comparar directamente.
- Incrementar `versionCode` para las nuevas versiones distribuidas y mantener `versionName` coherente con los cambios realmente incluidos.
- Actualizar conservando los datos de la aplicación, por ejemplo mediante `adb install -r ruta/al/apk`. La desinstalación y el borrado de datos eliminan el almacenamiento existente.

## Persistencia y compatibilidad de datos

En Android, el puente `window.AlborStore` expone `load()` y `save(String)`. SQLite usa el archivo `albor.db`, versión de esquema 1, y la tabla `state (id INTEGER PRIMARY KEY, value TEXT NOT NULL)`. La fila con `id=1` contiene el estado completo serializado como JSON. En navegador se usa `localStorage` con la clave `albor.v1`.

El estado actual contiene los siguientes datos.

- `schemaVersion` identifica el formato JSON. La versión actual es 2.
- `products` con `id`, `name`, `price`, `cat`, `icon`, `active` y `stock`, un entero de unidades disponibles.
- `sales` con `id`, `day`, `time`, `items`, `total`, `cash`, `change` y `voided`. Las ventas nuevas incluyen `stockDeducted=true`. La anulación añade `voidedAt` y repone existencias solo para ventas con esa marca.
- Cada elemento de una venta conserva `id`, `name`, `price` y `qty` como copia del producto al vender.
- `nextProduct` y `nextSale` son los contadores de identificadores. El catálogo inicial usa los identificadores del 1 al 25 y comienza con `nextProduct=26`.

Preservar productos personalizados, precios editados, activaciones, identificadores, ventas y anulaciones durante las actualizaciones. Conservar las copias de nombre y precio de cada venta para que las ediciones posteriores respeten su historial.

`initial()` se utiliza cuando el almacenamiento está vacío. `migrate()` actualiza los datos de la versión 1.0, añade `stock=0` a los productos que carecen de existencias y agrega “Masa madre 400gr” si falta. Ajusta los contadores según los identificadores existentes y conserva los productos personalizados. El identificador 25 puede pertenecer a un producto creado por el usuario. La marca `schemaVersion=2` evita repetir la incorporación del producto incluso si se renombra posteriormente.

La versión del esquema SQLite sigue siendo 1 y `Store.onUpgrade()` está vacío, pues el cambio se realiza dentro del JSON. La migración se guarda antes de permitir operaciones. Si falla, se bloquean los cambios y los datos originales quedan disponibles para reintentar al reiniciar. Las ventas anteriores a la versión 1.2 conservan su historial y su anulación deja las existencias configuradas tal como estaban, porque esas ventas se registraron antes del control de inventario. Cualquier evolución del formato debe preservar estas garantías.

`commit(next)` guarda antes de sustituir el estado en memoria. Si falla el guardado de una venta, conserva el carrito para reintentar. Si el JSON es ilegible o faltan los arreglos principales, se bloquea la escritura y se avisa al usuario. Mantener estas garantías al modificar la persistencia. La carga comprueba los arreglos principales y la migración valida identificadores de productos, identificadores de ventas, existencias y versión del JSON.

El manifiesto desactiva el respaldo automático y la interfaz actual carece de exportación de datos.

## Interfaz y compatibilidad Android

- Mantener la orientación horizontal, el modo inmersivo y los controles adecuados para uso táctil.
- Comprobar el espacio útil y el desplazamiento en la WebView de la tablet. La resolución física por sí sola no determina el tamaño del viewport CSS.
- El teclado numérico propio requerido debe permitir introducir dinero, precios y existencias sin abrir el teclado de Android en esos campos.
- Conservar el cálculo en pesos enteros y la presentación monetaria colombiana.
- Verificar compatibilidad de cualquier API Java, JavaScript o CSS nueva con Android 8 y con la versión de WebView del dispositivo.

## Compilación y GitHub Actions

El usuario elige GitHub Actions para generar el APK que descarga en la tablet. Al publicar una versión autorizada, subir los cambios, esperar a que termine la ejecución correspondiente y entregar el enlace al artefacto de esa ejecución.

La configuración actual usa Android Gradle Plugin 8.5.2, Gradle 8.7, JDK 17, plataforma Android 34 y build-tools 34.0.0. El código Java configura compatibilidad de origen y destino con Java 8. `minSdk` es 26 y `targetSdk` es 34.

Preservar el workflow `.github/workflows/apk.yml` que el usuario confirma operativo. Se ejecuta manualmente o al hacer push a `main` y `master`, instala las herramientas Android, ejecuta `gradle --no-daemon assembleDebug`, verifica el APK mediante `apksigner` y publica `AlborCafe.apk` en el artefacto `AlborCafe`.

El proyecto usa el comando `gradle` y carece de Gradle Wrapper. Para compilar localmente con las herramientas indicadas y el SDK configurado, ejecutar `gradle --no-daemon assembleDebug`. El resultado se genera en `app/build/outputs/apk/debug/app-debug.apk`.

## Verificación y forma de trabajo

Revisar `git status`, versión declarada, implementación y persistencia antes de modificar funcionalidades. Limitar los cambios a la tarea solicitada y conservar los cambios locales del usuario.

Ejecutar `node --test tests/pos.test.cjs` para comprobar las 21 pruebas de lógica con DOM y almacenamiento simulados. Cubren existencias cero, migración de datos anteriores, identificadores ocupados, reintentos, ventas y anulaciones con inventario, historial conservado, teclado propio y persistencia.

La versión 1.2 compiló con Gradle 8.7, Android Gradle Plugin 8.5.2, plataforma 34, build-tools 34.0.0 y el JDK 21 disponible localmente, con avisos de obsolescencia. El workflow conserva JDK 17. Se verificaron la firma del APK, el identificador, `versionCode=3`, `versionName=1.2` y `minSdk=26`. También se comprobó la interfaz en Chrome con teclado propio, configuración de existencias, cobro, anulación y recarga.

La versión 1.2 requiere verificación real en la tablet, incluida actualización sobre datos existentes, ausencia del teclado Android en los campos numéricos, existencias, cobro, anulaciones, persistencia tras reiniciar y funcionamiento offline.

Al terminar una tarea, informar la versión encontrada, cambios realizados, comprobaciones ejecutadas y cualquier validación pendiente en la tablet.
