# Albor Café — caja registradora v1.0

Proyecto Android sin servidor y sin permiso de Internet. Diseñado para tablet horizontal 16:10, Android 8 (API 26) en adelante. Interfaz HTML/CSS/JS local en WebView, contenedor Java y almacenamiento SQLite. Los 24 renglones del menú original están precargados; las variantes agrupadas conservan el precio y se pueden separar desde Productos. Se usan iconos, no fotografías individuales. No emite facturas electrónicas.

## Obtener el APK con GitHub Actions (sin SDK local)

1. Descomprime este ZIP. Crea un repositorio **privado** vacío en GitHub.
2. Sube todos los archivos y carpetas, incluyendo `.github/workflows/apk.yml` y `app/albor-debug.jks`, desde la raíz del proyecto. En macOS puedes usar Git desde la terminal:

   ```bash
   cd AlborCafe
   git init
   git add .
   git commit -m 'Albor Café v1'
   git branch -M main
   git remote add origin URL_DE_TU_REPOSITORIO_PRIVADO
   git push -u origin main
   ```

3. Abre Actions > Compilar APK. Si no arrancó con el push, selecciona Run workflow.
4. Si el trabajo termina correctamente, abre la ejecución y descarga Artifacts > AlborCafe. Descomprime el archivo descargado para obtener AlborCafe.apk.
5. Transfiere el APK a la tablet (USB, Drive, etc.) o descarga el artefacto desde GitHub en la tablet iniciando sesión. Abre el APK, autoriza instalar aplicaciones desconocidas desde la aplicación que lo abre, instala.

## Compilación local

JDK 17, Gradle 8.7, SDK Android platform 34 y build-tools 34.0.0. Configura ANDROID_HOME o local.properties (`sdk.dir=/ruta/al/sdk`) y ejecuta:

```bash
gradle assembleDebug
```

El APK se genera en `app/build/outputs/apk/debug/app-debug.apk`. Con ADB, usa `adb install app/build/outputs/apk/debug/app-debug.apk`. Para actualizar, `adb install -r ...`.

La clave de depuración incluida es específica de este proyecto para permitir actualizaciones entre compilaciones. Es una clave de prueba con contraseña conocida: mantén el repositorio privado, no la uses para publicar en tiendas ni para producción distribuida. No borres los datos ni desinstales la app si deseas conservar las ventas. Una firma de producción propia es preferible antes del uso definitivo. No hay respaldo/exportación en esta versión; si se pierde la tablet o se borran sus datos, se perderán las ventas.

## Estado de verificación

El entorno de creación no dispone de SDK Android, Gradle ni conexión para descargarlos. No se generó ni verificó un APK, ni se ejecutó en una tablet. Se verificó sintaxis JavaScript y lógica de catálogo, cobro, vueltas, venta, anulación, creación de producto y persistencia simulada con Node.js. La ejecución visual en navegador fue bloqueada por la política del entorno. El workflow está preparado para compilar y verificar la firma, pero no se ha ejecutado aquí.
