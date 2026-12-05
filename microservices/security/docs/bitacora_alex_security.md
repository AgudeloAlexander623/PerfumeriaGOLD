## Bitacora

**fecha:** 30/11/2026

Antes el servicio solo firmaba tokens y no tenía forma real de registrar o iniciar sesión; el resto del backend no tenía a quién preguntarle. Por eso armé el registro, el ingreso, la renovación y el cierre de sesión, y el perfil, cuidando que la contraseña nunca se guarde tal cual y que el refresh no quede expuesto. También agregué el bloqueo por intentos fallidos y la validación del origen para evitar abusos y ataques con la cookie. La idea fue dejar una base segura y sencilla sobre la que el equipo pueda seguir construyendo sin repetir decisiones.
