# Interfaz de Postventa

`src/` contiene la aplicación React. `test/` verifica el registro, la gestión y la
consulta de casos y la navegación, sin servicios reales.

- `package.json` / `package-lock.json`: dependencias y scripts reproducibles.
- `Dockerfile`: entorno local Vite con Node 24 y usuario sin privilegios.
- `index.html`: documento raíz, idioma español, título y metadatos del registro.
- `.env.example`: URL pública del backend; nunca incluir secretos en `VITE_*`.
- `vite.config.ts`: plugin React; `vitest.config.ts`: entorno jsdom, preparación y descubrimiento de tests `.test.ts` y `.test.tsx`.
- `tailwind.config.js` / `postcss.config.js`: estilos base originales.
- `eslint.config.js`: análisis estático. `tsconfig*.json`: comprobación estricta y compilación.

Inicio recomendado desde la raíz: `docker compose up --build`.
Alternativa local: `npm ci`, configurar `VITE_API_BASE_URL` y `npm run dev`.
Verificación: `npm run build`, `npm run lint`, `npm test`.

Vitest, Testing Library y jsdom se incorporan solo para probar comportamiento y
accesibilidad del formulario. No forman parte de las dependencias de ejecución.

El `Dockerfile` ofrece targets `app` y `test`; el segundo incorpora `test/` y ejecuta Vitest. `.dockerignore` excluye variables privadas, dependencias y compilados. Desde la raíz, `npm run test:docker:frontend` ejecuta la suite en un contenedor independiente.

La construcción predeterminada del Dockerfile termina en el target `app`. El target `test` se selecciona explícitamente desde `compose.test.yaml`; construir la aplicación directamente no ejecuta las pruebas en lugar del servicio.

La interfaz adopta la identidad LesGo de E-commerce y Compras. `index.html` establece título de Postventa y carga Fredoka y Plus Jakarta Sans desde Google Fonts; existe fallback a fuentes del sistema. `src/layout/` contiene la cabecera única y `src/styles/` la paleta y controles. Las rutas y contratos de los formularios permanecen en sus módulos funcionales.

`src/modules/postventa/pages/IndicadoresPostventa.tsx` muestra Power BI Embedded para los roles Coordinador y Administrador. Obtiene configuración/token temporal del backend con la sesión actual; no usa credenciales Power BI en variables `VITE_*`.
