# Cliente de acceso al portal

`auth-api.ts` conserva el flujo Bearer de la versión actual. `captureLaunchToken()` recoge el token del fragmento del portal y elimina ese fragmento; `getAccessToken()` lee la sesión local. `authHeaders()` y `authFetch(input,init)` envían Authorization Bearer; un 401 elimina la sesión y notifica a la aplicación.

`initializeSession()` valida al usuario mediante `/auth/me` y devuelve la identidad vigente; `closeSession()` elimina la sesión local. `UserRole` y `roleLabel(role)` representan los roles canónicos de RRHH. App y los clientes del módulo consumen estas funciones. El backend vuelve a comprobar los permisos. No se reintroducen cookies ni roles de la versión anterior.
