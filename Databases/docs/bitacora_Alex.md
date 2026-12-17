## Bitacora Alexander

**fecha:** 30/11/2026

Hoy le puse orden a la base de datos. Resulta que teníamos dos maneras de guardar usuarios: una decía cliente y manager, otra decía customer y admin. Como no hablaban el mismo idioma, la base podía guardar la misma persona dos veces y el registro de auditoría apuntaba a un dueño que ya no existía. Por eso dejé una sola forma, la que usa la tabla de usuarios, y la otra la dejé apagada pero escrita, para acordarnos de por qué se descartó. También moví la auditoría para que apunte al mismo usuario de siempre. No borré nada: solo evité que la base se contradiga.


