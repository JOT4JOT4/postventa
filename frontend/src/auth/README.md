# Cliente de sesión

`auth-api.ts` define la identidad y los roles internos que consume la interfaz. `initializeSession()` intercambia el token del acceso principal o consulta la cookie actual y devuelve una promesa de usuario; elimina el parámetro de sesión de la URL. `closeSession()` solicita el cierre y retorna `Promise<void>`.

Las llamadas usan `credentials: include`; el backend verifica y normaliza la identidad de RRHH. La interfaz no transforma roles externos ni asigna privilegios. `App.tsx` utiliza el resultado para habilitar operaciones; los permisos siempre se vuelven a comprobar en los endpoints.
