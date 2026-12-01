# HANDOFF — bitácora de handoff entre herramientas

> Regla de oro: **lo que no está escrito acá o en `docs/`, no existe para la otra herramienta.**
> Entradas nuevas arriba (orden cronológico inverso).

---

## 2026-11-24 — Estado al cierre 24/11 (S9, rama `fix/cierre-24-11`)

Para que una sesión nueva arranque **sin leer el resto**. El titular se va de vacaciones: esta entrada cierra la tanda S1–S8 y lleva dos arreglos chicos más (S9). Sin migraciones.

**Qué está en `main`** (PR #68 a #77, más el de S9): #68 el test append-only de planes-documentos ya no es intermitente · #69 frenos S2 (main rojo en push, descartes, db solo local) · #70 S3 la boleta en $ 0 no invita a pagar · #71 S4 el intermitente de `planes.test.ts` era la fecha fija · #72 S5 el worker no se cae si se corta una conexión ociosa · #73 S5b logs sin datos de conexión y conexiones colgadas con error manejado · #74 S6 el padrón solo lo escribe la administración (migración `0103`) · #75 S7 el Excel del padrón se lee en un hilo con tope de memoria y tiempo · #76 S7b tope en la cola de lectura de planillas · #77 S8 frenos para borrar o pisar trabajo sin commitear · **S9 (este PR):** log sin `detail`, textos de la boleta y test de tolerancia por boleta. Después del merge: `git checkout main`, `git pull` y nada que migrar.

**S9, lo hecho**
1. **El log ya no lleva el `detail` de Postgres** (`registrarParaElLog`, `packages/data/src/errores.ts`): trae valores de filas (`Key (email)=(x@y)`), PII. Quedan `sqlstate`, `constraint`, `tabla`, **`columna`** (nueva: en qué campo) y el `mensaje` ya limpio. Test: un 23505 con `detail` «Key (email)=(x@y) already exists.» no deja `x@y` en el log. La nota «documentado como intencional» (S5b) quedó tachada como resuelta. **Límite:** el `mensaje` de algunos errores trae el valor ofensor (22P02, 22001, los `raise exception` propios) y no se recorta.
2. **Boleta** (`packages/documentos/src/plantillas/boleta.ts` y el ejemplo de `boletas/tabla.tsx`): (b) «mes siguiente» pasa a **«período siguiente»** en las frases del saldo a favor; (c) sin sobrante **no se imprime «$ 0,00»**: ya estaba cubierto (`boleta.ts` líneas del saldo a favor y de «Nada para pagar» no se imprimen con `queda = 0.00`), se verificó con un test y no se cambió; (d) con un plan que cobra el estudio la cuota se sigue mostrando con el título **«La cuota del plan se paga aparte, al estudio»**, el cuerpo sigue diciendo a quién se paga y «No está incluida en el total»; no entra al total ni al código de pago (sin cambio en lo que se suma). La leyenda «El pago de la presente no libera…» **no se tocó** (decisión 7 a: espera al abogado). Tests nuevos: $ 0 sin sobrante, y $ 0 con plan del estudio.
3. **Tolerancia por boleta (BL-022 e): cumple.** Hay dos reglas: `calcularInteresMora` (`packages/shared/src/interes-mora.ts:180`, **saldo ≤ tolerancia no devenga**) y `interesDelTramo` (`interes-pago-tardio.ts:81-82`, **interés del tramo < tolerancia no se cobra**, queda registrado). Las dos reciben la **base de cada tramo**, y cada tramo es de **una boleta** (`deuda.ts`, `base: f.base`, una fila por liquidación): se compara contra el saldo de cada mes, no contra la deuda total de la unidad, como dice `docs/arquitectura/09-circuito-de-la-deuda.md` §«Límites conocidos». Test nuevo en `circuito-deuda.test.ts`: dos meses de $ 1.000 con tolerancia $ 1.500 (la suma, $ 2.000, la supera) → sin interés; el test mira que cada tramo quede registrado con interés calculado 0,00 y `no_cobrado_por_tolerancia` (con la tolerancia sobre la suma habría tramos con interés > 0; el `$ 0,00` solo no distinguía, porque el interés de $ 2.000 también queda bajo $ 1.500); el control con tolerancia 0 devenga. **Matiz:** con saldo **cargado a mano** (origen `carga_manual` / `saldosAnteriores`, sin arrastre calculado, `liquidacion.ts` ~689) hay un único saldo por unidad y la tolerancia se compara contra ese saldo: ahí no hay boletas separadas.

**Límites abiertos, ya documentados (no se tocaron):** los **alias de git** y `git checkout <ruta>` de un solo argumento no se frenan (S8); el resto de límites del hook de frenos está en la entrada de S8 · el **padrón sin evento** (la administración puede escribir por SQL directo) y **`barrio_id` mutable** en las cinco tablas del padrón (S6) · **`output: "standalone"`** exigiría copiar el archivo del hilo del xlsx con `outputFileTracingIncludes`, y el hilo ve el sistema de archivos y la red (S7) · el **`query_timeout` de 60 s no se midió** con un barrio de 340 unidades y contención de locks (S5b) · `unidad_contacto` sigue abierta al operador a propósito (S6) · `CLAUDE.md` §6 sigue diciendo «`git clean -f`» (ahora se frena todo `git clean`): lo actualiza el titular.

**Quedó decidido para después de las vacaciones (no se tocan hasta entonces):** **BL-031 b**, **BL-022 c** y **BL-023 d** (decisiones 1, 2 y 4 del bloque del 24/11 de la coordinación). También espera al abogado la leyenda legal de la boleta (7 a).

**S9 quedó A MEDIAS (vacaciones del titular, 30/11): retomar acá.** Código, tests nuevos y HANDOFF escritos y revisados (`code-reviewer` y `contador` ya devolvieron y se aplicó lo suyo); la rama `fix/cierre-24-11` está commiteada y pusheada, **sin PR**. **Sin verificar:** (1) `pnpm test` completo dio en una corrida 5 archivos / 18 tests rojos + 2 errores, con dos agentes corriendo en paralelo; no se sabe cuáles ni si son de este cambio (la segunda corrida la cortó el sistema por falta de memoria). Correr por partes: `pnpm exec vitest run --project unit packages/documentos`, luego `packages/data`, luego `apps/web`, y mirar los que fallen contra `main`. (2) `pnpm test:db` completo, `pnpm test:pdf` y `pnpm demo:boleta` (mirar los casos $ 0, con plan del estudio y con sobrante) no se corrieron. Sí pasaron: typecheck, `boleta.test.ts`, `errores.test.ts`, `circuito-deuda.test.ts`. Después: PR, CI verde, reporte `REPORTE S9` a la coordinación (con la tolerancia: **cumple por boleta**, `interes-mora.ts:180`; matiz del saldo cargado a mano) y, tras el merge, volver a `main` y hacer pull (sin migraciones). No se tocaron BL-031 b, BL-022 c ni BL-023 d (quedan para después de las vacaciones).

**Árbol local:** `apps/web/tsconfig.json` y `docs/demo/hoja-del-ensayo.md` quedan con cambios de fin de línea (CRLF) que no son de ningún encargo: no se agregan a ningún commit.

---

## 2026-11-24 — S8: frenos para borrar o pisar trabajo sin commitear (rama `chore/frenos-s8`)

Encargo de configuración, **confirmado por el titular en la ventana** («Confirmo el encargo S8 de frenos»). Toca `.claude/hooks/frenos.mjs` y `tools/frenos/frenos.test.ts`; no cambia `settings.json`, el `deny`, el `allow` ni `modo.json`, y no afloja ningún freno anterior.

- **Git, ahora frenado:** `git rm -f/--force` (y abreviaturas o grupos de cortas: `-rf`, `--forc`), `git checkout-index -f/-a` (`--force`, `--all`), `git apply -R/--reverse` (también `-3R`) y **`git clean` en todas sus formas** (antes solo con `-f`; ahora también `-n`, `-i`, `--dry-run`).
- **Borrado, ahora frenado** (`revisarBorrado`): `rm`/`rmdir` (Bash), `Remove-Item`/`ri`/`rm`/`del`/`rd` (PowerShell) y `del`/`rd`/`rmdir`/`erase` de cmd (`/s`, `/q`, `/f`, también pegadas `/s/q` y `//s` de Git Bash) cuando son **recursivos o forzados**: `-r -R -f` y grupos, `--recursive --force` y abreviaturas (Bash); `-Recurse -Force` y abreviaturas (`-r`, `-fo`; PowerShell). Sin esas opciones no se mira (borra archivos sueltos). También se frena `find … -delete` sobre lo que no sea descartable, y un `Remove-Item` sin ninguna ruta (le llega el listado por el pipe).
- **La lista de lo descartable está en un solo lugar, comentada: `RUTAS_DESCARTABLES`** (`frenos.mjs`). `node_modules`, `.next`, `dist`, `coverage` (como un segmento de una ruta relativa al repo), `tmp/` del repo, y los temporales del sistema (`/tmp/…`, `$TEMP/…` en Bash, `$env:TEMP\…` en PowerShell, `%TEMP%\…`, y el `os.tmpdir()` de la máquina, también en forma de Git Bash), **siempre con algo detrás** (no se borra el directorio de temporales entero). Todas las rutas del comando tienen que ser descartables; una con `..` (también escondido: `.\.` en Bash), `~`, `$`, `%`, paréntesis o comilla invertida no lo es. Si el comando reasigna `TEMP`/`TMP`, ninguna variable vale.
- **`.next-build` sumado a la lista** (donde compila `apps/web`, `NEXT_DIST_DIR`) por decisión del titular, avisada por la coordinación después de la revisión. `.turbo`, `test-results` y `playwright-report` **no están**: son una línea en `RUTAS_DESCARTABLES.carpetas` si se quieren. Y `rm -f archivo` (forzado sin `-r`) se frena porque el encargo dice «o forzado», aunque `rm archivo` pasa igual.
- **Arreglos de paso en el mismo hook (salieron de la revisión de seguridad):** `subcomandoGit` ahora salta las opciones globales de git con el valor aparte (`--git-dir .git`, `--work-tree .`…): antes `git --git-dir .git push --force origin main` **no se veía como un push** (bypass del freno de push que ya existía). `segmentos` ya no corta en el `&` de `2>&1`, `&>` y `|&`. `tokens` une las partes pegadas (`"g"it`).
- **Límites aceptados (no se intentan):** los **alias de git** (`git config alias.x '!rm -rf …'` y luego `git x`) y **`git checkout <ruta>`** de un solo argumento (git no distingue una rama de una ruta sin mirar el repo). Otros que la revisión encontró y quedan afuera, igual que el resto del hook es una barrera contra descuidos y no contra un adversario (CLAUDE.md §6): el borrado escondido en otro intérprete (`iex '…'`, splatting `Remove-Item @p`, `[IO.Directory]::Delete`, `node -e "fs.rmSync…"`), un `cd` que cambia la base de lo «relativo al repo» (`cd src && rm -rf tmp`), y otras formas de perder trabajo con git (`git read-tree --reset -u`, `git stash drop|clear`).
- **Revisión.** `code-reviewer`: primera vuelta «cambios» (M1–M3, m1, m2, n3), segunda «aprobado con notas» (m1/m2 corregidas). `security-engineer`: primera vuelta «rechazar» (A1–A4, M1–M6, F1, F4), segunda «cambios» por una regresión mía (B1: el borrado dentro de `(…)`, `{…}`, `if`/`for`/`try` quedaba sin ver) más M7–M11; **todo corregido con un test por caso** (91 tests de frenos). **Tercera vuelta de `security-engineer`** (pedida por la coordinación, solo sobre B1, M7–M11 y `.next-build`): «APROBAR CON NOTAS»; tres mayores sin mala intención, corregidos con test: (1) `catch`/`finally` cortaban los argumentos pero no abrían un comando nuevo (`try {…} catch { Remove-Item src -Recurse }` pasaba), (2) `$null = Remove-Item …` / `$r = …` en PowerShell, (3) una comilla simple dentro de comillas dobles confundía la regla de las comillas invertidas. De yapa: `switch`/`case`, la etiqueta `a)` de un `case` y `reasignaTemporales` sobre el texto sin comillas. **No hay cuarta vuelta: lo que sigue queda abierto, como límite** (la lista de prefijos de control no se va a completar nunca): formas de control y prefijos que faltan (`. { … }`, `f() { rm -rf src; }; f`, `coproc`, `watch`, `parallel`, `trap '…' EXIT`), el pipeline sin `-r` (`gci -r | % { rm $_.FullName }`, `find … | xargs rm`), y lo que exige intención de esquivar (`{rm,-rf,src}`, `$'\x72m'`, `$(echo rm) -rf`, `Set-Item ('env:TE'+'MP')`, opciones cuyo valor se llama como un programa: `timeout -k echo 5 rm`). La alternativa robusta, que cerraría la clase: aceptar un verbo de borrado en cualquier posición que inicie un comando simple, salvo detrás de otro programa. Siguen frenados por defecto, como falsos positivos que se aceptan: `echo "listo; rm -rf src"` (el segmentador no mira comillas, ya era así) y `rm -rf` sobre dos temporales con la variable (`$TEMP/a $TEMP/b` pasa; si el comando menciona TEMP/TMP en otro lado, no).
- **Otros límites de este mismo mecanismo:** `ls | xargs rm` y `find … | xargs rm` sin `-r`/`-f` (borran archivos, no carpetas) no se miran; `rm` sin opciones tampoco.
- **`CLAUDE.md` §6 no se tocó** (queda dicho «`git clean -f`»; ahora es todo `git clean`, más lo de arriba): pide que lo actualice el titular, o una sesión con su confirmación, en otro cambio.
- **Motivo de freno 7 (pnpm):** ningún script de pnpm del repo usa `rm`, `rmdir`, `rimraf`, `del`, `rd` ni `Remove-Item` (un test recorre `package.json` de la raíz, `apps/*` y `packages/*` y lo vigila); el CI no pasa por el hook.
- **Tests** (`frenos.test.ts`, bloques «S8»): uno por forma frenada y uno por cada excepción, más un caso por cada hallazgo de la revisión (A1–A4, M1–M6, F1, F4).

---

## 2026-11-20 — S7b: tope en la cola de lectura de planillas (rama `fix/xlsx-cola-con-tope`)

Cierra el pendiente de S7. `filasDeXlsx` cuenta las lecturas del proceso (`enCurso`: la que lee más las que esperan) y, si ya hay `maxEsperando` esperando (**4**, en `LIMITES_DE_LECTURA` con su motivo), rechaza la siguiente **en el acto**, antes de tocar el archivo, con `ArchivoRechazado`: «Hay otras planillas procesándose. Probá de nuevo en un minuto.» (los tres callers ya muestran el mensaje de un `ArchivoRechazado`). Por qué 4: el peor tiempo de espera de una lectura legítima queda en 4 × ~2 s, y detrás de cuatro hostiles en 4 × 15 s; una administración sube una planilla por vez. Test (visto fallar sin el tope): con la lectura grande en curso y 2 esperando (`maxEsperando: 2` por parámetro), la tercera se rechaza en menos de 500 ms con ese mensaje, las que estaban terminan bien, al liberarse entra la siguiente y `hilosDeLecturaVivos() === 0`. No cambian los límites de memoria y tiempo ni los permisos del hilo.

---

## 2026-11-20 — S7: el Excel se lee en un `worker_thread` con límites (rama `fix/xlsx-en-hilo`)

BL-023 (f). El lector es uno solo (`filasDeXlsx`, `padron-xlsx.ts`) y lo usan el padrón, la deuda histórica de la activación y los usos: el cambio es en un lugar y **las pantallas y los servicios no cambian** (misma firma, mismas filas).

- **Qué corre dónde.** En el hilo del servidor siguen, **antes** del hilo, todos los topes: bytes (5 MB), descompresión real con tope (15 MB), celdas, textos, DOCTYPE, nombres, cifrado (`revisarZip`). Después, la carga de `exceljs` y la extracción de filas corren en un `worker_thread` (`servidor/planilla/hilo/lector-xlsx.ts`) con `resourceLimits` y un reloj; si se pasa, se termina el hilo y la persona ve «La planilla es demasiado grande o está dañada: guardala de nuevo como .xlsx con menos filas, o como CSV.» La promesa resuelve recién cuando el hilo terminó (`exit`), con un plan B de 2 s si `terminate()` no alcanzara; el semáforo de una lectura por vez sigue.
- **Límites elegidos, medidos.** Planilla del peor caso aceptado (5.000 × 30 = 150.000 celdas, 0,8 MB comprimida): con 32/48/64 MB el hilo muere por falta de memoria, con **96 MB** anda, y tarda **~2 s**. Se dan **256 MB** (más del doble de lo necesario) y **15 s** (siete veces el tiempo medido). Están en `LIMITES_DE_LECTURA`.
- **Cómo anda con Next (lo más delicado).** `new Worker(...)` de servidor no se bundlea bien con webpack y un worker `eval` no resuelve `exceljs`; el patrón que anduvo: el hilo es un **`.ts` suelto, en su carpeta con `package.json` `{"type":"module"}`** (para que Node no avise por stderr en cada lectura), que Node corre con *type stripping* (`engines` ya pide ≥ 22.18; los scripts del repo ya dependen de eso), sin imports del monorepo ni de `server-only`. Se lo ubica por ruta junto a `padron-xlsx.ts`: **en el bundle de Next `import.meta.url` queda fijado al archivo fuente del build** (visto en `.next/server/chunks`), y hay respaldo por `process.cwd()`. **Verificado** con una ruta temporal (borrada) que llamaba a `filasDeXlsx`: bajo `next dev` y bajo `next build` + `next start`, un Excel de 50 filas, uno de 5.000 × 30 (2,2 s) y basura (422 con el mensaje previsto), `hilosVivos = 0`. `pnpm build` de la web: OK. **Límite:** con `output: "standalone"` habría que copiar el archivo del hilo (`outputFileTracingIncludes`); hoy no se usa.
- **Tests** (`padron-xlsx.test.ts`, 6 nuevos): (a) resultado idéntico (los fixtures de Excel de deuda y usos, que ya pasaban por acá, siguen verdes) y la planilla grande con los límites reales; (b) memoria (16 MB) y tiempo (1 ms) → `ArchivoRechazado` con el mensaje previsto, el proceso sigue y la lectura siguiente anda; (c) `hilosDeLecturaVivos() === 0` tras éxito, rechazo, falta de memoria, tiempo y varias lecturas concurrentes.
- **`arquitectura.test.ts`:** EX-3 deja importar `exceljs` también al hilo; EX-4 ahora permite `xlsx.load` **solo** en el hilo (antes en `padron-xlsx.ts`): quien vuelva a cargar el libro en el hilo web rompe el gate. Se sacó el «Pendiente (ADR-0010 §9)» de `padron-xlsx.ts`.
- **Pendiente anotado (no hecho):** la cola del semáforo no tiene tope y cada archivo hostil ahora puede ocupar hasta 15 s (antes eran ~2 s legítimos): conviene rechazar con «hay otras planillas procesándose» si hay más de 3 o 4 esperando. El hilo, además, ve el sistema de archivos y la red (Node no da permisos por worker): `env: {}` le saca las variables de entorno.

---

## 2026-11-20 — S6: el padrón no se escribe por fuera del camino con historial (rama `fix/padron-rls`)

BL-023 (a). **Migración `0103_padron_solo_administracion`** (solo policies, sin DML; la aplica `pnpm db:migrate`).

- **Qué cambia:** las policies de INSERT y UPDATE de `unidad_funcional`, `unidad_obligado`, `obligado`, `coeficiente_version` y `coeficiente` pasan de `admin_plataforma`/`admin_barrio`/`operador` a solo `admin_plataforma`/`admin_barrio` (los que escriben `padron_evento`). `alter policy` como en `0018`; lectura y grants intactos.
- **Relevamiento (nada cambia en pantalla):** todas las operaciones de `padron-edicion.ts` (alta, edición, baja, titulares, saldo inicial, coeficientes, importación) empiezan con `exigirAdministracion`; el operador nunca las tuvo por pantalla. `activacion.ts` solo lee `unidad_funcional`; el seed, los importadores y el worker usan `app_job` (BYPASSRLS), que no pasa por estas policies.

| rol | escritura directa antes | después | por pantalla (no cambia) |
|---|---|---|---|
| admin_plataforma / admin_barrio | sí | sí | sí |
| operador | **sí** (alta de unidad, titulares, personas, coeficientes; saldo inicial y baja ya los frenaba el trigger) | **no** | no (solo lee) |
| contador, auditor, propietario, residente | no | no | no |

- **Lo que ya estaba cerrado:** el trigger `uf_saldo_inicial_una_vez` (0065) **ya exigía** rol de administración para el saldo inicial y la baja (el encargo y el comentario del test lo daban por abierto: estaba desactualizado). El test del «HUECO» de `padron-romper.test.ts` ya afirmaba que el operador no puede; solo se reescribió su comentario.
- **`unidad_contacto` queda abierta al operador, a propósito:** `unidad-contacto-traza.test.ts` (B-2) fija que el operador carga contactos (con traza). Sacárselo es decisión de producto: no se tocó. Tampoco `barrio`, `barrio_atributo_vigencia`, `documento_barrio` ni `mandato_administracion` (mismo bucle de `0003`, no son padrón estricto).
- **Tests:** nuevo `padron-rls-escritura.test.ts` (12): las doce operaciones directas, rechazadas para operador/contador/auditor/propietario/residente (con 42501 en los inserts), aplicadas para los dos administradores, mover una fila a otro barrio rechazado, delete imposible. Visto fallar con las policies viejas. **Cambiado:** `codigo-pago.test.ts`, «un operador que da de alta una unidad bajo RLS…», pasa a dar el alta como `adminBarrioA1` por `agregarUnidad` (el camino legítimo); verifica lo mismo (la base le asigna su número, `6`). Los otros 6 tests de `codigo-pago` y todo `unidad-contacto-traza` no cambian.
- **Límite:** la administración sigue pudiendo escribir por SQL directo sin evento (es quien está autorizada, y el servicio hace ese mismo SQL). Para exigir el evento también a ella hay que mover las escrituras a funciones y quitar el privilegio de tabla.
- **Anotado, no hecho:** ninguna de las cinco tablas tiene trigger que haga inmutable `barrio_id`; un administrador con rol en dos barrios podría mover una unidad sin hijos entre ellos (no es fuga entre inquilinos).
- La doc de la decisión está en `docs/arquitectura/10-alta-barrio-padron.md` §2.

---

## 2026-11-20 — S5b: conexiones del worker y de la web (rama `fix/conexiones`)

Cierra los tres pendientes de S5.

1. **Ningún log lleva datos de conexión.** Nuevo `describirErrorParaLog` / `limpiarParaLog` (`packages/shared/src/error-para-log.ts`): una línea con nombre, mensaje y código (y pila si se pide), sin la dirección, el puerto, el usuario, la contraseña, el host ni la base: por los valores que trae el propio error y por patrones (URLs, IPv4/IPv6, altnames TLS, y los `user "x"`, `role "x"`, `database "x"`, `host "x"` que el servidor de Postgres pone en sus mensajes de autenticación). Usado en: `registrarErrorDePool`, la web (`db.ts`, `traducirFallo` en `resultado.ts`, `error.tsx`), el worker (`main.ts`: bombeo, barrido, barrido inicial, `unhandledRejection` y el arranque, que ahora sale con código 1 y log limpio; `bomba.ts`) y `registrarParaElLog` (`errores.ts`, el `mensaje`).
2. **Corte silencioso.** `keepAlive` (arranque a los 10 s) y `query_timeout` de **60 s** (`CONSULTA_MS`) en `crearPoolRequest` y `crearPoolJob`, con `consultaMs` para subirlo en un pool aparte. **Por qué 60 s:** es el tope de una *consulta*, no de un trabajo; los trabajos largos (PDF en Chromium, ZIP de 340 boletas, distribución) son muchas consultas de milisegundos con lo pesado afuera de la base, y el trabajo entero tiene su ventana de 10 min con latido. **No se midió** con un barrio de 340 unidades y contención de locks (el revisor señaló `cross join lateral` en devengado/mora/cobros y `for update` en pagos/padrón): es un tope de seguridad; si lo supera una consulta legítima el síntoma es un error visible, no un cuelgue. Ojo: el `keepAlive` de Node solo fija el primer paquete; sondas e intervalo son los del sistema operativo.
3. **Cliente en uso cortado en una transacción.** `registrarErrorDePool` ahora deja un oyente propio en cada cliente nuevo (el pool le saca el suyo mientras lo presta) y, cuando una consulta vence, corta el socket del cliente: `query_timeout` de `pg` solo rechaza la consulta y deja la conexión viva, y el `rollback` de `drizzle` se colgaba otros 60 s sobre la misma conexión muerta antes de devolverla al pool. El camino con `callback` (`pool.query`) no se toca: el pool ya descarta ahí.
- **Tests (visto fallar sin el arreglo, los cuatro):** `apps/worker/test/conexiones.db.test.ts` (consulta colgada con `pool.query`, dentro de una transacción, bomba que sigue, `pg_terminate_backend` en medio de una transacción, autenticación fallida real) y `packages/shared/src/error-para-log.test.ts`.
- **Queda (no hecho):**
  - ~~`detalle` en `registrarParaElLog`~~: resuelto en S9 (el log ya no lleva el `detail` de Postgres).
  - La web no tiene un `catch` en su verificación de arranque (`db.ts`, `verificarConexionSujetaARls`): si la base está caída al arrancar, Next imprime el error con `util.inspect`.
  - Los errores de render que Next imprime solo (un Server Component que falla sin pasar por `traducirFallo`) no pasan por el helper: límite del framework.
  - El `LISTEN` del worker queda en `prestados` para siempre y loguea dos veces un corte (el oyente de S5b y el suyo): inocuo.

---

## 2026-11-20 — S5: el worker no se cae cuando un cliente ocioso pierde la conexión (rama `fix/worker-pools`)

BL-036 (d) y BL-049 (b). Diagnóstico de la coordinación **confirmado**: en `apps/worker` y `packages/data/src` los únicos pools son `crearPoolRequest` (→ `poolRequest`, `main.ts`) y `crearPoolJob` (→ `poolCola`, `abrirColaDeTrabajos`); el único `connect()` es el del `LISTEN`, que ya tenía su `on("error")`. Ningún `Client` suelto.

- **`registrarErrorDePool(pool, nombre)`** (`packages/data/src/client.ts`), usado en `poolCola` (dentro de `abrirColaDeTrabajos`) y en `poolRequest` (`main.ts`). Loguea el nombre, el mensaje y el código; **no el objeto de error**: el de `pg` trae `client.connectionParameters` con usuario y contraseña (se vio al correr el test sin el arreglo).
- **`idleTimeoutMillis` en `crearPoolJob`**: 60 s, igual que `crearPoolRequest` (con override `ociosaMs`); el motivo está en el comentario. No afecta al `LISTEN` (su cliente está sacado del pool) ni al cierre ordenado.
- **Test** `apps/worker/test/pool-ocioso.db.test.ts`: corta de verdad la conexión ociosa del pool de la cola con `pg_terminate_backend`; queda la línea de log (sin IP, puerto ni URL) y la consulta siguiente corre con otro pid. Visto fallar: sin el oyente, vitest reporta la excepción no atrapada y la aserción del log falla.
- **Pendientes anotados (no hechos, fuera del tramo):**
  1. **Cliente en uso cortado entre dos queries.** `pg-pool` le quita su oyente cuando lo entrega; si una conexión de una transacción abierta (`conUsuario`) se corta mientras el handler no está consultando, su `'error'` no tiene oyente y tira el proceso. Un corte con una query en vuelo no lo dispara (la query rechaza). Revisar si algún handler deja una transacción abierta sin consultar.
  2. **Corte silencioso** (firewall que descarta paquetes, sin RST): ningún pool del worker tiene `query_timeout`, `statement_timeout` ni `keepAlive`; una query en vuelo se cuelga sin error, `corriendo` queda en `true` y la bomba no procesa más aunque el proceso parezca sano. Subir el ocio de 10 s a 60 s hace algo más probable que haya una conexión muerta en el pool. Es el cuelgue (no la caída) que el encargo preguntaba; propuesta: `query_timeout` y `keepAlive` en los pools del worker, como encargo propio.
  3. **Un corte con trabajo en curso:** la bomba lo recupera (`catch` de `bomba.ts`, latido y `caducarRezagados`); por esa vía no se cuelga.
- **Del lado de la web:** `apps/web/src/servidor/db.ts` loguea el objeto de error entero en su `pool.on("error")`, y ese objeto lleva la contraseña de la conexión. No se tocó (fuera de alcance); conviene pasarlo a mensaje y código.

---

## 2026-11-20 — S4: el intermitente de `planes.test.ts` que «dependía de la hora» (rama `fix/planes-test-hora`)

- **Causa: caso (a), en el test, y ya estaba arreglada.** Los runs 44224016673 (18/11 02:32 UTC, SHA `6b70c3f`) y 44302762166 (18/11 12:19 UTC, SHA `404f290`) fallaron con «4693.00 vs 4697.00» porque el test armaba el plan a medida con la deuda al `2026-11-17` escrito a mano y lo firmaba «hoy»: al cambiar el día, la mora suma 2,00 por mes (4,00 entre los dos) y el plan nacía con quita de interés. El 44302762166 fue a las 09:19 del barrio: **no era un tema de franja 21–24 h ni de UTC**, era la fecha fija. El arreglo es `d41f607` («la deuda del día de la firma», con `hoy` = `now() at time zone zona_horaria`); ninguno de los dos SHA lo contiene.
- **El código productivo está bien:** `planes.ts` calcula siempre `(now() at time zone b.zona_horaria)::date`. No hay motor de plata tocado ni cifra cambiada. Cambios en este PR: solo esta entrada.
- **Verificación empírica del resto (sin reloj falso: la hora está en Postgres, no en Node):**
  - `planes.test.ts` con la zona del barrio en `America/Argentina/Cordoba`, `Pacific/Kiritimati` (+14) y `Pacific/Pago_Pago` (−11): 15/15 en las tres. Hoy eran las ~22:00 UTC, así que en las dos últimas la fecha del barrio ≠ la de UTC.
  - Todo el proyecto `db` con la **fecha de la base** corrida un día (`PGOPTIONS="-c timezone=Pacific/Kiritimati"`, barrio en Argentina, el caso real de 21–24 h): 64/64 archivos, 1126/1126 tests. Ningún test mezcla `current_date` con la fecha del barrio de forma que cambie una cifra.
  - Con la zona del *barrio* desplazada en todo el proyecto fallan 16 tests (`encargo-15`, `encargo-16b`, `encargo-17`, `encargo-17b-titular`, `conceptos-historial`, `hora-del-barrio`): es un artefacto, no un hallazgo, porque fijan Buenos Aires a propósito (`encargo-17` usa `'America/Argentina/Buenos_Aires'`) o prueban justamente la zona.
- **Barrido de `new Date()` / `toISOString()` / `Date.now()` en `packages/data/test`:** `gestiones`, `planes-armar` y `planes-documentos` (`dia(n)`: parten de `hoy` del barrio a las 12:00Z, no cruzan el día) y `cuota-fija` (solo un comentario «nunca `new Date()`»). Ninguno es del caso (a). Los usos de `current_date` (≈ 40 archivos) son altas de fixtures con la base en UTC; no se tocó ninguno.
- **Corridas que no se hicieron:** las dos corridas normales extra de `test:db` (con `TZ=UTC`) se cortaron porque el sistema se quedó sin memoria; no se reiniciaron. Quedan cubiertas por el CI del PR.
- **Límite:** no se pudo fijar el reloj del servidor (`vi.setSystemTime` no cambia `now()` de Postgres); la simulación es por zona/`timezone` de la sesión. No cubre un cruce de medianoche *durante* una corrida (entre `beforeAll` y el test); es de una ventana de segundos.

---

## 2026-11-20 — S3: la boleta en $ 0 no invita a pagar en ningún lado (rama `fix/boleta-en-cero`)

Continúa F6c (#66). Regla del brain (`orden-de-imputacion`, 19/11): una boleta en $ 0 no invita a pagar.

- **Sacado con `saldoAFavor.totalAPagar === "0.00"`** (`cubiertaEntera`, `boleta.ts`): «Se puede pagar hasta el …», «2.º vencimiento …» y las leyendas del medio de cobro (`bloquePago.leyendas`) del pie.
- **Cambiado por el contador:** el rótulo «Vence el» pasa a «Vencimiento del período» (la fecha ubica el período; «vence» pide una acción).
- **Se mantiene:** «Este mes no tenés nada para pagar…», «Saldo a favor para el mes siguiente», la leyenda del documento (`v.leyendas`) y el resto de las boletas, sin cambiar un carácter.
- **Tests:** dos casos S3 nuevos en `boleta.test.ts` (en $ 0 no sale; con importe, o con «No se aplica solo», sigue saliendo). El de F6c no se tocó.
- **Pendientes que el contador dejó (no hechos, no son míos de decidir):**
  1. La leyenda «El pago de la presente no libera de obligaciones de períodos anteriores.» habla de un pago que en $ 0 no existe. Propuso «La aplicación del saldo a favor a este período no libera…». Es texto legal: validar con profesional matriculado (no hay fuente en `knowledge/`; el alcance varía por figura jurídica).
  2. «este mes» / «mes siguiente» asumen período mensual (CLAUDE.md §1.6); mejor «este período» / «próximo período». Y «cubrió la boleta» → «cubrió el total de este período». Encargo pidió mantener las frases; queda para otro encargo.
  3. Con `Y = 0`, «Saldo a favor para el mes siguiente: $ 0,00» se ve raro.
- **Decisión de producto abierta (revisor):** con plan `cobra: "estudio"`, la hoja en $ 0 sigue diciendo «Se paga al estudio… vence el …» (`cuotaDelEstudio`); es una deuda aparte y legítima, pero puede leerse como invitación a pagar.
- El `bloquePago` sigue en el modelo con instrumentos e importes (la emisión lo verifica); solo la plantilla dejó de pintarlo.

---

## 2026-11-20 — S2: frenos (rama `chore/frenos-s2`, encargo de configuración)

Lo confirmó el titular en la ventana de A («Confirmo el encargo S2 de frenos»).

- **Main rojo en push: causa confirmada.** Los 2 tests de `tools/frenos/frenos.test.ts` («el ejecutable, con una
  copia del hook…» y «con el modo que versiona el repo…») corrían el hook real con `cwd` en el repo; el hook
  pregunta a git la rama del checkout y frena `git commit` sobre `main`. En el push del CI el checkout es `main`
  → salida 2 («expected 2 to be 0»); en un PR es la rama → pasa. Reproducido en local con el checkout en `main`
  (los mismos 2 rojos). **Arreglo:** los dos corren contra un repo git temporal con la rama fijada
  (`repoTemporal`); además se afirma que sobre `main` el commit se frena. Aserciones sin aflojar. Verde en
  `main` y en la rama.
- **Hueco 1.** `git checkout -- <ruta>` (también `git checkout <rev> -- <ruta>`) y `git restore <ruta>` (con
  `--worktree`/`-W`, `--source`, o sin `--staged`) frenan en los dos modos. Sigue libre `git restore --staged`
  (solo saca del índice) y cambiar de rama. Se cambió un test existente: `git checkout -- docs/…` salió de la
  lista «deja pasar» (era justo lo que S2 pide frenar) y entró `git restore --staged`.
- **Hueco 2.** `exigirEntornoLocal` (setup-dev, seed-demo, reset-dev) ahora también verifica el host de
  `DATABASE_URL`, `_APP` y `_JOB`: solo localhost, 127.0.0.1, ::1, `postgres` (compose) y `host.docker.internal`;
  una URL que no se puede interpretar cuenta como no local. `pnpm db:migrate` era el que no tenía guard: ahora
  llama a `migrate:dev` (`solo-desarrollo.ts --verificar && drizzle-kit migrate`); `migrate` a secas queda para
  migrar otro entorno a propósito. Se hace en el script, que ya carga el `.env`: el hook no lee `.env*`. El CI
  usa localhost, no cambia.
- **Hueco 3.** El modo vale el de la rama en la que estás (`modo.json` está versionado); se cambia solo por PR.
  Una línea en `CLAUDE.md` §7.11; el mecanismo no se tocó. También `CLAUDE.md` §6 nombra los descartes nuevos.
- **Revisión.** `code-reviewer` (Sonnet): aprobado con notas. `security-engineer` (Sonnet): aprobado con
  observaciones; aplicadas: `git checkout <rev> <ruta>` sin `--` (más de un argumento posicional, sin contar el
  valor de `-b/-B/--orphan`) y `--pathspec-from-file`; `restore --staged --w` (abreviatura de `--worktree`);
  `?host=`/`?hostaddr=`/`service`/`socket` en la URL de la base (pisan el host en `pg`); el test de hosts fija las
  tres URLs para no depender del `.env` de quien lo corre.
- **Límites que quedan (barrera contra descuidos, no contra un adversario).** `git checkout <ruta>` con UN solo
  argumento es indistinguible de cambiar de rama; los alias de git (`git -c alias.co=checkout co -- a`) no se
  resuelven; otros destructivos del árbol (`git rm -f`, `checkout-index -f`, `apply -R`, `rm`) no se frenan; un
  túnel a producción por localhost pasa el guard de hosts; `pnpm db:migrate --config=otro.ts` reenvía el config
  a drizzle-kit. `pnpm --filter @admin-barrios/data migrate` (sin guard) es el camino de despliegue: **no se
  agrega al allow**, y si algún día se migra otro entorno con `pnpm db:migrate`, hay que usar ese script.

---

## 2026-11-20 — S1: estabilidad de tests (rama `fix/estabilidad-tests`)

- **Append-only de `planes-documentos`: causa encontrada.** En `packages/data/test/planes-documentos.test.ts`,
  la «clave de otro plan» se armaba con `planId.replace(/.$/, "0")` cuando `aMedida(uf[0])` fallaba. Si el uuid
  ya terminaba en `0` (1 de cada 16, ~6 %), la clave quedaba del MISMO plan; la base la acepta (el que rechaza es el CHECK
  `plan_documento_clave_chk` de la tabla, que es por ruta) y `capturar` tiraba «no falló, y tenía
  que fallar». No era un `trabajo` colgado ni ids del seed: el plan es nuevo por test. Se vio en el CI de main
  (44466805990, `planes-documentos.test.ts:431`) y en el tramo 3 de BL-055. **Arreglo:** la clave ajena cambia el
  último dígito a otro distinto (`0`→`1`, el resto→`0`), así difiere por construcción. La regla de la base no se
  tocó; el test verifica lo mismo.
- **Corte de 30,09 s: no hay corte.** `test:pdf` local (Chrome) pasa entero: el informe mensual tarda 2,3 s
  (timeout propio de 180 s). El «30,3 s» que imprime vitest es la suma de todos los tests (`tests 30.30s`), no un
  límite. En los 16 runs fallidos que conserva GitHub no hay ningún «timed out». El único `testTimeout` de 30 s
  es el del proyecto `db` y ninguna falla lo alcanzó. Sin causa que arreglar; no se tocó ningún timeout.
- **Otros intermitentes vistos (no se tocaron).**
  - `packages/data/test/planes.test.ts` falló en 44302762166 («expected '4693.00' to be '4697.00'», saldo total
    antes/después de firmar) y en 44224016673 (corrida de las 23:36 hora del barrio, 02:36 UTC: dos tests
    esperaban una cuota que no apareció). Huele a dependencia de la fecha/hora de la corrida (cambio de día entre
    UTC y hora del barrio, o interés que corre un día). Pendiente de investigar.
  - `tools/frenos/frenos.test.ts` rojo en main (run 44762670026, tests del interruptor de modo: «expected 2 to be
    0»): lo trajo el merge de `chore/autonomia`; es de hooks/config, fuera de este encargo.

---

## 2026-11-20 — F7: autonomía del equipo (rama `chore/autonomia`, encargo de configuración)

Lo confirmó el titular en la ventana de A, también el paso 8. Nota de la decisión: brain de la coordinación,
`decisiones/autonomia-del-equipo.md` (19/11).

- **Interruptor de modo, `.claude/modo.json`.** Arranca en `{ "modo": "autonomo" }`.
  - En `autonomo`, commit, push a ramas de trabajo, PR, `gh run` y los scripts de pnpm del repo salen sin
    preguntar (`permissions.allow`).
  - En `supervisado`, el hook (`frenos.mjs`, `leerModo`) devuelve `ask` para `git commit`, `git push`,
    `gh pr create` y `gh pr edit`, aunque estén en el allow. Así A vuelve a pedir aprobación como antes,
    y la base local después del merge vuelve a ser del titular.
  - Si el archivo falta, no se puede leer o no dice exactamente `autonomo`, cuenta como `supervisado`.
  - Los frenos frenan en los dos modos: se evalúan antes que el modo.
  - El archivo está protegido como los settings: `ask` para Edit y Write, y el hook frena las escrituras
    por Bash y PowerShell.

  **Para cambiar de modo** (PowerShell, desde la raíz del repo, en una ventana propia del titular: el hook
  frena que lo haga el asistente). Va en un PR que el titular aprueba:
  ```powershell
  Set-Content -Encoding utf8 -NoNewline .claude\modo.json '{ "modo": "supervisado" }'
  Set-Content -Encoding utf8 -NoNewline .claude\modo.json '{ "modo": "autonomo" }'
  ```
  (PowerShell 5.1 escribe el UTF-8 con BOM; `leerModo` lo tolera.)
- **El allow que quedó.** Para Bash y PowerShell:
  - `git add`, `git commit`, `git push`, `git fetch`, `git checkout`, `git switch` y `git branch`;
  - `gh pr create`, `gh pr edit`, `gh pr view`, `gh pr checks` y `gh pr list`;
  - `gh run view`, `gh run list` y `gh run rerun`;
  - `pnpm typecheck`, `pnpm test…`, `pnpm build`, `pnpm db:…`, `pnpm demo:boleta`, `pnpm tokens:css`,
    `pnpm exec vitest` y `pnpm exec tsc`.

  Nada de allow para `gh pr merge`, `gh release`, `git tag`, `git reset --hard` ni push forzado: siguen
  en `deny` y en el hook.
- **Desvío: `pnpm` no va entero.** El encargo decía `pnpm`. Con `pnpm:*`, `pnpm exec <cualquier programa>`
  y `pnpm dlx` correrían sin preguntar, y ni el hook ni el `deny` lo cubren. Ese es el motivo de freno 1;
  se resolvió acotando el allow a los scripts del repo, sin frenar. `pnpm install` también queda afuera:
  corre scripts de dependencias.
- **Frenos nuevos.** Son endurecimientos; no se aflojó nada. Cubren lo que el allow dejaría pasar sin
  preguntar y que el hook no frenaba:
  - borrar una rama remota con `git push <remoto> :<rama>`;
  - `git push --all` (sube `main`) y `--prune`;
  - `--no-verify` en commit y push;
  - `git checkout .`, `checkout -f` y `switch -f` o `--discard-changes`, que descartan todo el trabajo;
  - `git branch -D`, `-f` o `-m` sobre `main` o `master`.

  Un `bash -c "git commit…"` también pasa por el modo.
- **Reglas nuevas en CLAUDE.md §7.11-15 y AGENTS.md §8.11-15**: el modo, el aviso «Espero al titular:
  <qué>», la orquestación con el `implementador`, la base local después del merge (solo en `autonomo`) y el
  modelo de la sesión, que cambia el titular.
- **Persona nueva `implementador`**: `agents/personas/`, el wrapper en `agents/wrappers-claude/` y en
  `.claude/agents/`, con `model: sonnet`. El roster está en `agents/README.md`.
- **Revisión, primera vuelta.**
  - `security-engineer` (Opus) pidió cambios por cinco mayores; todos se corrigieron en el hook, con test:
    - M1, abreviaturas y grupos de opciones: `--mirr`, `--del`, `-qd`, `--al`, `--no-verif`, `-nm`. Ahora
      `opcionProhibida` cubre push, checkout, switch, branch, commit, add y fetch.
    - M2, `&` suelto, paréntesis y llaves: `segmentos` también corta ahí, y el modo también.
    - M3, refspec `:` y con comodín. Además, commitear estando en `main` se frena.
    - M4, `--receive-pack`, `--exec` y `--upload-pack`.
    - M5, rutas entre comillas en commits y PR: `sinMensajes` ahora vacía solo `-m`, `--message`, `-t`,
      `--title`, `-b`, `--body`, los heredoc y las here-strings.
  - Menores corregidos:
    - `git add -f`;
    - `checkout -B` y `switch -C` sobre `main`, y `branch -m` estando en `main`;
    - `modo.json` sin la ruta delante;
    - el ejecutable ya lee el archivo de `-F` o `--body-file` para buscar la marca de IA;
    - los frenos ya no se disparan con el texto de un mensaje de commit (code-reviewer m1).
  - `code-reviewer` (Opus) pidió cambios por un mayor, M1: «implementador» tenía dos significados. Los
    títulos de §7 y §8 y el README ahora dicen «sesión de A». También se corrigieron m2, m3, m4, m5, m6 (el
    modo va en la línea que sigue a `REPORTE`) y n5 (en Codex el modelo lo elige el titular).
- **Revisión, segunda vuelta (la última).** Las dos revisiones pidieron cambios y todo se corrigió, con test:
  - `code-reviewer`:
    - B1: cortar en llaves partía `HEAD@{0}:main`; ahora las llaves cortan solo si van sueltas.
    - M1: vaciar los heredoc dejaba pasar `bash <<EOF … git push origin main`; el cuerpo que recibe un
      intérprete (`bash`, `sh`, `pwsh`, `iex`…) ahora se evalúa como comando.
    - m1: el vaciado de mensajes vale solo dentro de commit, tag y `gh pr`.
  - `security-engineer`:
    - A: el shell une `ma''in`, `ma\in` y `{main,x}`. Los tokens se comparan sin comillas, barras
      invertidas ni comillas invertidas, y un argumento de push con `{`, `$` o `%` se frena.
    - B: abreviaturas de una letra (`--m`, `--e`, `--f`); `opcionProhibida` las acepta desde una letra.
  - Comprobado que el trabajo diario sigue pasando: `push -u`, `--set-upstream`, `--dry-run`, `commit -am`,
    `--amend`, `fetch --all --prune`, `branch -d`, `--merged`, `--contains`, `gh pr create` con `&` en el
    cuerpo.
- **Abierto, para el titular.**
  - En GitHub, `main` está protegida con `enforce_admins: false` y sin PR obligatorio, y el token de A es
    de admin: **el hook es la única barrera contra un push a `main`**. Recomendación del security-engineer:
    activar `enforce_admins` y exigir PR. Es una decisión del titular.
  - Hay que probar a mano que el `ask` del modo supervisado se respete en los modos de permiso que se
    usen: en auto o bypass podría no llegarle a una persona.
  - Falta confirmar que PowerShell compare contra el allow sentencia por sentencia.
  - `git checkout -- <carpeta>` descarta el trabajo de esa carpeta y no se frena: el hook no mira el disco.
  - `db:seed`, `db:setup` y `db:migrate` no comprueban que el `DATABASE_URL` sea local.
    `reset-dev.ts` lo comprueba con una regex sin anclar y, si falla, imprime la URL.
  - Exfiltración: `git push` a otro remoto o `gh pr create --repo otro/repo` pasan. Es riesgo adversarial;
    el hook es una barrera contra descuidos.
  - Si se agrega un workflow de deploy, revisar el allow de `gh run rerun`.
  - `modo.json` está versionado (lo pidió el titular), así que el modo depende de la rama en la que se está:
    un `git checkout <otra-rama>`, que es libre, adopta el modo de esa rama.
  - Una vez, en una corrida de `pnpm test`, falló la regla 14b del BOM sin que hubiera ningún archivo con
    BOM. Corrida sola y repetida, pasa.
- **Tests:** `tools/frenos/frenos.test.ts`, de 28 a 46. Cubren:
  - que con el allow el hook siga frenando cada caso: push a `main`/`master`, forzado, tags, `--delete`,
    `--mirror`, `gh pr merge` y merge sobre `main`;
  - los frenos nuevos y el trabajo diario que tiene que pasar;
  - el modo: supervisado da `ask`, autónomo pasa, y sin archivo, con JSON roto o con otro valor da
    supervisado;
  - que el archivo de modo esté protegido;
  - el ejecutable con el formato `ask` de Claude Code.

---

## 2026-11-19 — F6c: la boleta en $ 0 no lleva QR (rama `feat/saldo-a-favor-boleta`, actualiza el #66)

- Decisión del titular del 19/11, a pedido del `contador`. Si el saldo a favor cubre la boleta entera
  («Se aplica en la boleta siguiente» y total a pagar $ 0), el PDF no muestra «Cómo pagar»: ni QR, ni
  código de barras, ni CBU, ni alias, ni código de pago.
- En su lugar va «Este mes no tenés nada para pagar: tu saldo a favor cubrió la boleta.» y, si queda
  crédito, «Saldo a favor para el mes siguiente: $ X», que sale una sola vez.
- La pantalla del mes dice lo mismo en el ejemplo de la boleta.
- No cambian las cifras, el adaptador de cobranza ni el modo «manual». El bloque de pago se sigue armando
  y verificando igual; solo no se imprime. Se reemplazó la línea anterior, «Esta boleta está cubierta…».
- Tests de plantilla (`boleta.test.ts`, 41): en $ 0, sin QR, sin barras, sin canales ni datos del medio y
  con el texto; con algo para pagar, «Cómo pagar» con QR y barras, como siempre.
- Revisión (`code-reviewer`, Sonnet): «aprobado con notas». Se alineó la pantalla con el PDF (también mira
  la regla). Quedan para decidir con el `contador`, fuera del alcance («el resto queda igual»):
  - con $ 0, el bloque grande sigue diciendo «Se puede pagar hasta…» y «2.º vencimiento…, mismo importe»;
  - el pie sigue con las leyendas del medio de cobro, que con un medio real podrían hablar de pagar.

---

## 2026-11-19 — F6 tramo 2: la boleta muestra y cobra el saldo a favor (rama `feat/saldo-a-favor-boleta`, BL-056)

- **Migración `0102_saldo_a_favor_en_la_boleta`** (la aplica el titular, después de la `0101`).
  - `saldo_a_favor_boleta`: una fila por unidad y mes emitido cuando hubo crédito. Guarda la regla, las
    liquidaciones que cobra la boleta, la foto de las cuotas del plan del mes (las que cobra el barrio)
    **antes** de aplicar el crédito, las imputaciones que dejó la emisión (capital e interés) y lo que queda.
    Solo se agrega, con RLS de lectura del barrio, y la escribe la emisión.
  - `app.saldo_a_favor_de_boleta(periodo, unidad)` suma lo aplicado en vivo, sin lo anulado.
  - `app.aplicar_saldo_a_favor_al_emitir` v2 es copia de la de la `0101`. Con «No se aplica solo» también
    escribe la fila, para informar.
  - No hay DML sobre datos existentes: los meses ya emitidos no tienen fila y su boleta sale igual.
- **Desvío del texto del encargo: `liquidacion.importe_cupon` no se pisa.** El crédito se aplica con el mes
  ya emitido. Una liquidación de un mes emitido no se edita (`app.periodo_editable`, `0005`), e
  `importe_cupon` es lo devengado que verifica `validar_emision`. Lo que se le cobra al vecino es el neto
  que arma la vista y que usan el «Total a pagar», el bloque de pago (código/QR) y la grilla del mes.
  El `contador` lo aprobó: el devengado no cambia y la boleta cobra el neto.
- **Cuotas del plan.** `app.cuotas_del_plan_en_boleta` devuelve el saldo vivo de la cuota y excluye una
  cuota en cero o de un plan cumplido. Con saldo a favor, la boleta muestra la foto de la emisión, así que
  una cuota que el crédito cubre entera, o la última del plan, sigue en la boleta (code-reviewer, B1).
- **Si el pago se anula después de emitir**, la boleta (vista y grilla) deja de restar ese crédito. Lo
  aplicado sale de las imputaciones vivas (code-reviewer, M1). `queda` («para el mes siguiente») es la
  foto de la emisión.
- **«Solo el mes».** Lo que el crédito cubrió de meses anteriores no baja el cupón, que no lo cobraba. Baja
  la deuda informada: filas «Cubierto por su saldo a favor» y «Sigue adeudado», banda con el neto, nunca
  negativo. Si la boleta no informa esa deuda (saldo anterior sin arrastre), una línea lo dice. Lo pidió
  el `contador`.
- **Cupón en $ 0.** La boleta sale igual, con la línea «Esta boleta está cubierta por su saldo a favor: no
  tiene que pagar nada.». El adaptador `transferencia-qr` acepta importe 0: el QR lleva el campo 54 en
  `0.00`. El `contador` sugirió no mostrar el QR en ese caso. Queda **para decidir**: el encargo
  aceptaba «con lo que ya haga el adaptador».
- **La huella de la vista previa** suma lo que se cobra cuando hay saldo a favor (code-reviewer, m1).
- **`packages/data/scripts/demo-boleta.ts` (desvío).** Elegía el período más nuevo del mes sin mirar el
  origen, y desde los planes (P1) tomaba uno de plan y fallaba. Ahora filtra `origen = 'mensual'`. Hacía
  falta para la captura.
- **Seed.** Los Talas Mza 1 · Lote 3, unidad `6c5020de-1489-5f70-a747-a7aa526e4d04`, barrio
  `2a984601-ec30-52aa-803a-efe7cff381c1`. No entra en el azar de los cobros. Antes de emitir el mes en
  curso paga lo que debe más $ 25.000, y la boleta de noviembre trae «Saldo a favor aplicado −25.000,00»:
  382.000 − 25.000 = 357.000. Captura: `packages/data/tmp/f6-saldo-a-favor/captura-boleta-mza1-lote3.png`
  (carpeta ignorada por git; se regenera con `pnpm demo:boleta -- --barrio talas --periodo <mes> --salida
  ./tmp/f6-saldo-a-favor --limite 3`). El resto de la demo no cambió; la hoja del ensayo suma ese renglón.
- **Cifras esperadas que cambiaron (aprobadas).**
  - `encargo-17`: la primera boleta de uf3 pasa a cobrar 220 (400 − 180 de la activación); el cupón del
    mes sigue en 400.
  - `saldo-a-favor.test.ts`: los tests nuevos del tramo 2. Además «la emisión agregó exactamente…» pasó de
    5 imputaciones y $ 580.000 a 9 y $ 1.050.000, porque se sumaron las unidades 8 y 9 del caso B1. Las
    cifras de las unidades que ya estaban no cambiaron.
- **Notas abiertas.**
  - En una boleta re-armada después de emitir, las cuotas de una boleta *con* saldo a favor salen de la
    foto; las de una *sin* saldo a favor, del saldo vivo, como antes.
  - El `contador` sugiere decir de dónde viene el crédito («del pago del dd/mm») y no contar el crédito
    aplicado como cobro del mes en la rendición de caja. Las dos cosas quedan para más adelante.
  - Los tests de base dejan filas huérfanas en `saldo_a_favor_boleta` si limpian con los triggers
    apagados: se agregó la tabla a la limpieza de `encargo-17` y de `saldo-a-favor`.
- **Revisión.**
  - `code-reviewer` (Opus): primera vuelta «cambios pedidos». B1 y M1 corregidos, cada uno con su test;
    m1, m2 y m4 también corregidos. Segunda vuelta: «aprobado con notas». Lo que quedó sin tocar:
    - m-a: `queda` («para el mes siguiente») es la foto de la emisión. Si después se anula el pago que dejaba
      crédito, la boleta lo sigue diciendo y el chip de Cobros, que es en vivo, muestra otra cifra.
    - m-b: falta un test de base de «solo el mes» con la deuda anterior informada en la boleta y de «el mes
      más la deuda» con crédito a deuda anterior. Hoy se prueban en la plantilla, con datos armados.
    - n1: en «el mes más la deuda», el crédito que la emisión imputa a una cuota de plan de un mes anterior
      que no venció a la fecha de corte resta del cupón, que no la cobraba. Es un caso límite y no da
      negativo por el piso en 0.
    - n2: con el piso en 0, el esquema no detecta un aplicado mayor que lo que cobra la boleta (solo podría
      pasar por n1).
    - Antes del merge, quien tenga la `0102` anterior en su base local necesita `db:reset`.
  - `contador`: casos 1 a 3 «aprobado con notas». En el caso 4 pidió cambios, ya hechos (ver arriba).

---

## 2026-11-19 — F6 tramo 1: el saldo a favor se aplica en la boleta siguiente (rama `feat/saldo-a-favor`, BL-056)

- **Migración `0101_saldo_a_favor`** (la aplica el titular). La clave `saldo_a_favor.aplicacion` en el
  registro de parámetros, con el patrón de la tasa de mora y del orden de imputación (`boleta_siguiente`, el
  inicial, o `manual`); `app.validar_parametro` con la clave; `app.resolver_imputacion` v6 (copia de la v5 de
  `0098` con `p_al_emitir`; la de un argumento queda como envoltorio); `app.saldo_a_favor_del_barrio` y
  `app.aplicar_saldo_a_favor_al_emitir(periodo)`. Único DML: una fila en el catálogo `parametro_registro`
  (como `0057` y `0079`); nada sobre datos existentes.
- **Dónde corre.** Al final de `emitirPeriodo`, después de `registrarArrastreAlEmitir` y no en el trigger
  de la transición: el control del arrastre compara la deuda con la del borrador y el crédito la cambiaría
  (rechazaría la emisión). Las cuotas del plan ya se emitieron en el trigger (`plan_emitir_cuotas`). Entra
  cada pago vivo `manual`, `extracto` o `activacion` con remanente, ordenado por unidad y fecha, con el
  candado de la unidad. Idempotente: la imputación parte del remanente. La regla se lee a la fecha de hoy
  en el barrio.
- **Decisiones tomadas sin el titular (a confirmar por la coordinación).**
  1. *Administraciones existentes:* sin fila rige `boleta_siguiente` (el «por defecto» de la decisión del
     19/11). Es un desvío del precedente de `0057` §7 («lo que existe conserva su comportamiento»): una
     administración en producción empieza a aplicar créditos al emitir sin que nadie lo fije. Se hizo así
     para no escribir filas sobre datos existentes. Si el titular quiere lo contrario, alcanza con fijar
     «No se aplica solo» en la configuración general antes de emitir.
  2. *«A elección»:* al emitir se ignora el `orden_plan_elegido` del pago (la más vieja) y se marca
     «para revisar» con la misma condición que un pago de extracto (debe a la vez una cuota imputable y
     una expensa); ahora también puede quedar marcado un saldo de la activación.
  3. *Pantallas:* el parámetro vive en el registro de parámetros (Configuración general y Configuración
     del barrio, con su herencia, su historial y «vuelve a heredar»), no en «Reglas de cada barrio» de la
     pantalla de planes, que es solo de planes (`plan_parametro_barrio`). «Como la administración» es la
     herencia de siempre de esas pantallas. Sin valor cargado, el chip dice «Sin definir» con el texto
     «Mientras no se fije, se aplica en la boleta siguiente».
  4. *Sin orden de imputación* (una administración migrada que no lo fijó, `0057` §7): ese pago se saltea
     al emitir y queda como estaba; si entrara, la emisión entera volvería atrás (code-reviewer, M1).
- **Cifras.** Ninguna cifra esperada de un test existente cambió: el cupón y la deuda anterior se calculan
  antes de emitir y la emisión no toca columnas de la liquidación (solo agrega imputaciones).
  `encargo-17.test.ts:674-677` conserva sus cifras (cupón 400, deuda anterior vacía); se le cambió el
  comentario y se le agregó la imputación nueva: los $ 180 de la activación van a la boleta del primer
  mes, que queda debiendo $ 220. `devengado.test.ts`: `CLAVES_DE_MORA` pasa de 7 a 8 (conteo de claves,
  no un importe). La demo sembrada no cambió (`hoja-del-ensayo.md` igual).
- **Para el tramo 2 (riesgo, no se frenó).** `importe_cupon` sigue siendo el bruto: la boleta y el cupón del
  mes muestran el importe completo aunque el crédito ya cubrió parte. Si el vecino paga lo impreso, genera
  crédito otra vez, que se aplica al mes siguiente: se corrige solo, pero conviene no liberar el tramo 1 sin
  el 2. Que el cupón (código de pago) cobre el neto es una decisión de producto para el tramo 2.
- **Notas que quedan abiertas.** Los tests corren sin interés por mora: falta un caso con interés y uno por
  el circuito del mes (vista previa y después `emitirMes`). En la vista previa ahora se toman los candados
  por unidad, así que puede caer con «se está registrando otro pago de esta unidad» si coincide con un
  cobro. `aplicar_saldo_a_favor_al_emitir` la puede llamar `app_request` sobre un mes ya emitido (con el rol
  y el estado controlados). Del `contador`, para más adelante: dos sobrantes en la misma unidad (hoy va
  primero el pago más viejo), importes con centavos, varios conceptos en la boleta, cambio de dueño con
  saldo a favor (decisión de producto y legal, sin fuente cargada) y el saldo sin aplicar como anticipo de
  expensas.
- **Revisión.** `code-reviewer` (Opus): «cambios pedidos» por M1 (arreglado y con test, que cae sin el
  arreglo) y m1 (`pg_temp` en la función nueva); m2-m3 y n1-n5 anotados arriba. `contador`: «aprobado con
  notas», con todas las cifras rehechas a mano y correctas al centavo; se agregó el caso de anular un pago
  cuyo sobrante ya se aplicó.
- **Tests.** `saldo-a-favor.test.ts` (15): la regla, el ejemplo del titular, un crédito mayor que el mes,
  un pago anterior a la emisión, la activación, la cuota del estudio, la suma de la emisión, que volver a
  aplicar no duplica, el rechazo fuera de la emisión, «No se aplica solo» y la vuelta, «a elección», anular,
  y un barrio sin orden de imputación. Mutantes: sin la llamada en `emitirPeriodo` caen 9; sin el filtro
  del M1 cae el último.

---

## 2026-11-19 — F4 tramo 4: menores de planes (rama `fix/menores-de-planes`, BL-055 f, g)

- **Textos.** «Declarar caído»: la unidad vuelve a la lista de mora según el criterio del barrio (ya no
  promete «para derivar»). Todos los `z.enum` de `shared/mora.ts`, `planes.ts` y `planes-rendicion.ts` sin
  mensaje propio tienen su frase en castellano (`mensajes-de-opciones.test.ts`, un caso por mensaje). El
  catálogo de errores traduce «solo un plan vigente se declara caído», «solo un plan pendiente se rechaza o se
  retira» y «el plan ya no está pendiente: se firma una sola vez».
- **Avisos.** Retirar del estudio con «Pagó la deuda» y deuda vencida a hoy (capital + interés) > 0: confirmación
  registrada `retiro_con_deuda_requiere_confirmacion` («La unidad todavía debe $ X: ¿la retirás igual?»), con
  `conConfirmacion` (CONF-1) y `ConfirmacionEnLinea` en la ficha. Promesa de pago mayor que la deuda: aviso que
  no bloquea en el diálogo de gestión (`avisoDePromesaDeMas`, `shared/mora.ts`, contra lo vencido a hoy que pasa
  la página). Catálogo: con «Cuota fija» el campo de tasa se apaga («La cuota fija no lleva tasa.»). Ficha de
  mora: `fichaDeMora.cobraInteres` (`interes.cobra` resuelto a hoy) y, sin interés, «El barrio no cobra interés
  por mora.» como origen de «interés a hoy».
- **Pendientes del tramo 2.** n1: `aprobarPlan` vuelve a mirar el tope con la deuda de hoy y el cronograma
  guardado (mismo mensaje; test: 2.200 sobre 2.000 se propone justo en el tope, entra un pago de 100 y al aprobar
  da 15,79 %). n6: la cifra confirmada del excedente es `excedente|tasa` (redistribuir las cuotas sin cambiar el
  total vuelve a preguntar). n7: punto de miles en tasas muy altas («10.100,00 %»).
- **Pendiente del tramo 3.** `consecuenciasDeAnularRendicion` detecta también la condición que frena la base
  (deuda reimputada en otro plan vigente o cumplido) y el diálogo apaga «Anular la rendición» con el motivo
  (`confirmarDeshabilitado`/`motivoDeshabilitado`).
- **Punto 10 — desvío.** El test «el informe mensual sale entero y con el folio en todas las páginas»
  (`packages/documentos/test/informes-pdf.test.ts`) **ya tiene timeout explícito de 180 s** desde que se creó
  (92d9574); subirlo «a 60 s» sería bajarlo, así que no se tocó. El corte de 30,09 s no viene de ese timeout:
  en los runs fallidos que siguen en GitHub (44302762166, 44224016673) no aparece; puede haber sido otro paso o
  un timeout del generador.
- **Falla intermitente de `planes-documentos` (append-only).** Vista una vez en una corrida intermedia de
  `test:db` del tramo 3: «append-only: cada uno deja su SHA-256…» esperaba que `registrarDocumentoGeneradoDelPlan`
  fallara («lo registra solo el sistema») y no falló. El control (`app.plan_agregar_documento`, 0096) exige un
  `trabajo` `corriendo` de **ese plan y esa persona**; el plan es nuevo en el test y el proyecto `db` corre sin
  paralelismo entre archivos, así que no encontré cómo podía existir. Pasa sola y en todas las corridas completas
  posteriores (5). Sin causa encontrada; no se tocó la regla append-only. Si vuelve: mirar si quedó un `trabajo`
  `corriendo` de un `plan_id` reutilizado (`select * from trabajo where referencia_id = …`).
- **Tests.** `mensajes-de-opciones.test.ts` (12), `mora.test.ts` (+2, promesa), `planes.test.ts` (+1, miles),
  `planes-controles.test.ts` (+5: tope al aprobar, retiro con deuda y sin ella, estados, `cobraInteres`),
  `planes-rendicion-anular.test.ts` (el freno M1 visto desde el diálogo). **Ninguna cifra esperada de importes
  cambió**; sí cambió `datos.cifras` del pedido de confirmación del tramo 2 (de «150.00» a «150.00|0.075000»).
- **Revisión (`code-reviewer`, Sonnet).** «Cambios pedidos» por M1: `mora.test.ts` retiraba con «Pagó la
  deuda» una unidad que debe, y la regla nueva pide confirmar → el test pasa `confirmarRetiroConDeuda: true`
  (sin tocar cifras; 33/33). Notas: `cobraInteres` solo probado en `false`; el aviso de promesa, la tasa apagada y
  el botón de anular apagado no tienen test de pantalla (los verifica el usuario a ojo); al aprobar se revisa el
  tope pero no se reconfirma un excedente que cambió por debajo del tope (fuera del punto 8).

---

## 2026-11-19 — F4 tramo 3: anular rendición, firmante del convenio y cuatro ojos (rama `feat/rendicion-y-firmante`, BL-053)

- **(a) Anular una rendición confirmada.** `app.plan_rendicion_anular(rendición, motivo)` (0100; definer,
  dueña `app_job`, con los candados de la confirmación): el contraasiento anula, con el mismo motivo, las
  imputaciones vivas (capital e interés) y los pagos `rendicion` que dejó — lo mismo que `anularPago`, en
  SQL —; **no borra nada** (la traza `plan_rendicion_pago` queda). Las cuotas vuelven **exactamente** a su
  saldo anterior (test: 1.000 entera + 400 parcial → las dos a 1.000). La rendición queda `anulada` con
  `anulada_por`, `anulada_at`, `motivo_anulacion` («Anulada el {fecha} por {persona}: {motivo}», en la lista
  y en su pantalla; el nombre sale de `usuario_demo`, si no «la administración»). Una anulada no se modifica
  ni se vuelve a confirmar (`plan_rendicion_antes` v2 / `plan_rendicion_hijo_antes` v2, copias de 0097 con
  `[0100]`). **Plan cumplido por esa rendición → vuelve a `vigente`** con evento `reabierto` (ratificado por
  la coordinación); si la unidad ya tiene otro plan abierto, se frena la anulación. Un plan caído queda caído
  (sus pagos de rendición se habían reimputado a la deuda original, que vuelve a deber). El diálogo muestra
  antes de confirmar qué vuelve a deber cada plan (`consecuenciasDeAnularRendicion`).
- **(b) Firmante del convenio** en `plan_parametro_barrio.firmante_*` (tipo, nombre, cargo, poder; check
  según el tipo). Se carga en Configuración del barrio, panel «Quién firma los convenios por el barrio»
  (aviso sin bloquear si se elige «presidente del directorio» en un barrio que no es S.A., sugerencia de
  `legal-ph`). PDF (`plantillas/acuerdo-plan.ts`): con firmante, la frase de las partes y la firma son las
  suyas, con «[Texto a validar por el estudio]»; el poder se imprime tal como se cargó. Sin firmante, igual que
  antes. El anexo solo lleva firmas solo si hay firmante y el plan está aprobado. Textos de `legal-ph`
  («representada por {nombre}, en su carácter de presidente del directorio» / «…, administrador, invocando el
  poder {poder}» / «…, en su carácter de {cargo}»; dicen quién firma y qué invoca, nunca que la
  representación alcance). Seed: Los Talas con un firmante inventado («Mariana Ferreyra (demo)»).
- **(c) Cuatro ojos** en `plan_parametro_barrio.rendicion_cuatro_ojos` (default apagado, con historia), en
  «Reglas de cada barrio». Encendido, quien creó la rendición o cargó la última cuota o ingreso no la
  confirma: lo frena `plan_rendicion_antes` y la pantalla apaga el botón con «La confirma otra persona de la
  administración.».
- **Tests.** `planes-rendicion-anular.test.ts` (12): entera + parcial, nada se borra, anular dos veces /
  confirmar / modificar una anulada, motivo, borrador, cumplido → vigente con boleta y mora, cuatro ojos
  apagado y encendido (incluye quien cargó lo último). `emision-acuerdo-plan.test.ts` (+2): el firmante en el
  bloque de firmas (las tres opciones) y sin firmante como antes. **Ninguna cifra esperada cambió.**
- **`legal-ph`:** las tres frases sirven como texto marcado «a validar por el estudio»; ninguna fuente cargada
  dice quién puede firmar en cada figura (SA, asociación civil, fideicomiso): queda para el estudio. Validar
  con profesional matriculado.
- **Revisión (`code-reviewer`, Opus).** Vuelta 1 «cambios pedidos»: M1 la anulación (como `app_job`) se
  salteaba el bloqueo normal si la deuda reimputada por una caída estaba ahora en otro plan vigente o cumplido
  → se frena con «La deuda que cubrió la rendición está ahora en otro plan vigente o cumplido: no se anula.»;
  M2 la cifra del diálogo de un plan caído no sumaba el interés por mora → ahora capital e interés por
  separado; m2 texto «está cumplido» y aviso si la unidad tiene otro plan abierto (`bloquea`); m3 guardar las
  reglas sin la opción de cuatro ojos conserva la guardada; m1 tests del caído, del freno M1 y del alta del
  firmante (12 en `planes-rendicion-anular.test.ts`).
- **Notas abiertas.** m4: guardar el firmante en un barrio sin reglas crea la fila de `plan_parametro_barrio`
  y la lista lo muestra como «reglas cargadas». n1: el control «mismo PDF» mira solo las confirmadas, así que
  una anulada libera su PDF para cargarla de nuevo (a propósito). n2: el contraasiento no anula condonaciones
  de interés del pago (hoy ningún pago de rendición las tiene). n3: los textos del firmante van en masculino
  genérico y «presidente del directorio» es de S.A.; quedan para la validación del estudio. Sin test de BD
  propio: el freno «otro plan abierto» al reabrir un cumplido (lo anticipa el diálogo).

---

## 2026-11-19 — F4 tramo 2: controles de planes y rendiciones (rama `feat/controles-de-planes`, BL-055 a-d)

- **(a) Plan a medida que cobra más que la deuda.** `shared/planes.ts`: `tasaMensualEquivalente` y
  `superaElTopeDeTasa`. Convención del catálogo (francés, tasa mensual efectiva): la cuota k se descuenta k
  períodos **por su número, no por su fecha**, y el anticipo (cuota 0) en el período 0 — igual que
  `cronogramaFrances`. Enteros (BigInt) y bisección a 1e-8; el tope se evalúa exacto (VP a la tasa del
  tope). Justo en el tope pasa. El servicio (`proponerPlanAMedida`) rechaza pasado el tope («El cronograma
  equivale a un Y % mensual y el tope es Z %: ajustá las cuotas.», aunque venga confirmado) y, por debajo,
  pide confirmar con `plan_excede_deuda_requiere_confirmacion`. El tope solo se mira al proponer: al aprobar
  la deuda se recalcula y la mora solo baja la tasa.
- **Tope configurable** en `plan_parametro_administracion.tope_tasa_a_medida` (0099; default 0,10 = el 10 %
  del catálogo), nivel administración, junto al orden de imputación del tramo 1. Se edita en
  Configuración general › Planes de pago › «Reglas generales» (el servicio del tramo 1 pasó a
  `guardarReglasGeneralesDePlanes`, con historia).
- **(b)** Trigger `trg_derivacion_zz_plan_abierto` (función definer `app.unidad_con_plan_abierto`, dueña
  `app_job`): no se deriva con un plan vigente o pendiente. Firmar del catálogo o aprobar a medida sobre una
  unidad derivada pide `plan_unidad_derivada_requiere_confirmacion` («La unidad está derivada a {estudio}:
  al firmar sale del estudio.»); confirmado, `app.plan_firmar` la retira como siempre. Sin correo (E-c).
- **(c)** Índice único parcial `uq_plan_pago_abierto_por_unidad` (vigente o pendiente). La demo no lo viola.
- **(d)** Segunda rendición del mismo estudio y mes: `rendicion_repetida_requiere_confirmacion`. Una cuota
  (ratificado por la coordinación): no entra si está en otra rendición en **borrador**, ni si una
  **confirmada** la dejó sin saldo; con saldo después de una confirmada, sí (400 + 600). En
  `app.plan_rendicion_cuota_valida` v2, antes del control «plan no vigente» (una cuota pagada puede haber
  cumplido el plan).
- **Confirmaciones en pantalla.** Tres entradas nuevas en `CONFIRMACIONES` (y en su test de tabla). Se
  muestran con `ConfirmacionEnLinea` (`componentes/formulario.tsx`, compone `AvisoEnLinea` + `Casilla` +
  `BotonEnviar`) dentro del mismo formulario o diálogo, porque `PedidoDeConfirmacion` reemplaza el
  formulario y se perdería el cronograma armado o el acta subida. Mismos campos canónicos; las acciones
  pasan por `conConfirmacion` (CONF-1).
- **Tests.** `planes-controles.test.ts` (11): tasa y tope al centavo, tope configurable, dos planes
  abiertos (servicio y base), derivar con plan vigente y pendiente, firmar/aprobar sobre derivada.
  `shared/planes.test.ts` (+8): justo en el tope (1.100 sobre 1.000), por encima (1.101), por debajo (1.050),
  anticipo, dos cuotas de 600 (13,0662 %, resuelto a mano), francés del catálogo (1,9999 %).
  `planes-rendicion.test.ts`: el test «dos borradores no cubren dos veces la misma cuota» se reescribió
  (la regla nueva lo contradice) en dos: rendición repetida + comprobante, y 400 + 600 / borrador / ya paga.
  **Ninguna cifra esperada de importes cambió.** El seed confirma la segunda rendición del mismo mes.
- **Decisiones sin el titular.** Tope a nivel administración (no por barrio). Tasa por número de cuota y no
  por fecha (la convención del catálogo, como pide el encargo). Un plan **pendiente** cuenta como «En plan» en
  la mora (no se ofrece para derivar, porque la base ya no lo deja). Un anticipo que solo ya cubre la deuda,
  con más cuotas, se rechaza (no hay tasa que medir: pasa cualquier tope).
- **Revisión (`code-reviewer`, Opus).** Vuelta 1 «cambios pedidos»: B1 (bloqueante) la búsqueda de la tasa no
  terminaba con un anticipo ≥ deuda → rechazo + corte a 100.000 % mensual; M1 la lista «para derivar» seguía
  ofreciendo unidades con plan pendiente → «En plan»; m1 el mensaje del tope redondea hacia arriba; m2 al
  confirmar se repite «armar el acuerdo (PDF)»; m3 la confirmación lleva la cifra (`__cifrasConfirmadas`) y
  si cambió se vuelve a preguntar; n2 el tope se lee con `app.tope_tasa_a_medida_del_barrio` (definer).
- **Declarado (m4).** El test reescrito de rendiciones ya no cubre la defensa de la confirmación «Una cuota
  de la rendición ya no tiene ese saldo: otra rendición la cubrió.» (sigue en la base; ahora solo se alcanza
  por una carrera entre dos altas concurrentes). No es una cifra recalculada: el escenario viejo (la misma
  cuota en dos borradores) lo prohíbe la regla nueva. **Abierto (n1):** el tope solo se mira al proponer; si
  la deuda baja entre la propuesta y la aprobación (un pago a esos meses), la tasa del plan aprobado podría
  pasar el tope.

---

## 2026-11-18 — F4 tramo 1: orden de imputación configurable entre cuota del plan y expensa (rama `feat/orden-de-imputacion`, BL-055 e)

- **Qué entra.** Cuando un pago no dice a qué va y la unidad debe cuotas de un plan y expensas, el orden de la
  pasada de **capital** es configurable: `mas_vieja_primero` (default), `cuota_primero`, `expensa_primero`,
  `a_eleccion`. Valor general de la administración (Configuración general › Planes de pago, panel «Si el pago
  no dice a qué va») con reemplazo por barrio («Reglas de cada barrio», opción «Como la administración»). La
  pasada de interés no cambia (`imputacion.orden`); la cuota que cobra el estudio sigue excluida.
- **Migración `0098_orden_de_imputacion`.** (1) Tabla `plan_parametro_administracion` (+ `_historia`, solo
  agregar) con RLS como `plan_catalogo`; sin fila = `mas_vieja_primero` (no se siembra nada). (2)
  `plan_parametro_barrio.orden_imputacion` admite NULL = «Como la administración»; los valores existentes
  quedan tal cual (el mapeo aprobado es la identidad, **cero DML**). (3) `pago.orden_plan_elegido` y
  `pago.imputacion_para_revisar` + trigger `app.pago_orden_plan_antes` (la elección solo en manual, solo al
  alta y solo si el barrio es «a elección»; la marca solo la pone `app_job`) + índice parcial. (4)
  `app.orden_plan_del_barrio(uuid)`: la única definición de «barrio → administración → la más vieja». (5)
  `app.resolver_imputacion` v5 (copia de la v4 con `[0098]`): grupo único con «la más vieja», desempate
  **a igual vencimiento, la cuota**; `cuota_primero`/`expensa_primero` dan lo mismo que la v4.
- **«A elección».** «Registrar pago» ofrece el selector (preseleccionada «La más vieja primero»). Un pago sin
  elección va a la más vieja y queda «Para revisar» **solo** si es de extracto o manual y la unidad debía a la
  vez una cuota imputable y una expensa (si no, la elección no importaba). Chip en la grilla de Cobros (con
  cantidad) y en «Pagos registrados» de la unidad. **No hay acción de reimputar** en la UI (los servicios
  `anularImputacion`/`imputarPago` existen pero no están expuestos): no se creó; la marca no se borra.
- **Decisiones sin el titular / desvíos.** (a) **Barrios sin regla guardada pasan de «cuota primero» (el
  default viejo del resolver) a heredar el general «la más vieja primero»**: es lo que pide el encargo
  («un barrio sin valor propio usa el general»), pero cambia la imputación futura de cualquier barrio con
  planes y sin fila en `plan_parametro_barrio` (en la demo, Los Talas y Los Aromos tienen fila explícita en
  `cuota_primero`; Los Talas, a propósito, por el caso 23). (b) **Desempate «mismo día» vs. «mismo mes»**:
  el encargo dice mismo día y así está; la nota `brain/decisiones/orden-de-imputacion.md` dice «la cuota
  desempata solo dentro del mismo mes». Con «mismo mes», una cuota del 20/08 iría antes que la expensa del
  10/08. El `contador` opina que «mismo día» se defiende mejor (determinístico, coincide con la mora, es lo que
  ve el vecino) pero **lo tiene que ratificar el titular** y corregir la nota. (c) El general en tabla propia y
  no en `parametro_valor` (ese sistema exige motivo, vigencia y habla de «parámetros de mora»): el cambio de
  orden rige desde que se guarda, sin fecha de vigencia. (d) Chip, no filtro.
- **Tests.** `packages/data/test/planes-orden-imputacion.test.ts` (23, al centavo): los tres órdenes, mismo
  día (5 unidades: sin el desempate el orden lo decide el uuid; mutante visto fallar 3/3), expensa más vieja,
  cuota del estudio excluida + saldo a favor, general/barrio/«Como la administración», historia, checks,
  «a elección» (extracto marcado, manual con y sin elección, sin cuota → sin marca, grilla), tres deudas
  intercaladas. `planes-rendicion.test.ts`: su escenario daba por sentado el default viejo; se fijó
  `cuota_primero` explícito en el fixture (**ninguna cifra esperada cambió**). `planes.test.ts`: solo el comentario.
- **Revisión.** `contador`: aprobado con notas (cifras bien al centavo; pendientes: ratificar mismo día/mes,
  interés activo combinado con cada orden, y si una cuota no vencida recibe imputación — decisión de
  producto no escrita). `code-reviewer` (Opus): vuelta 1 «cambios pedidos» (M1 descartado por el encargo; m1
  marca ruidosa, m2 tests, m3 elección guardada fuera de «a elección»: corregidos); vuelta 2 «aprobado con
  notas» (m4: dueña `app_job` de `app.orden_plan_del_barrio`, aplicado). Nota abierta n4: esa función tiene
  grant a `app_request` sin filtrar por barrio legible (devuelve solo el enum del orden, sin PII; el servicio
  sí filtra por `readable_tenant_ids`).

---

## 2026-11-18 — Equipo de delivery: revisor, protocolo y `github-flow` (rama `chore/equipo-delivery`, F2b)

- **Qué entra.** (1) `agents/personas/code-reviewer.md` reescrito: revisa contra el encargo, severidades
  bloqueante/mayor/menor/nota con `archivo:línea`, veredicto de cuatro valores, chequeo de secretos y
  chequeo propio del repo (dinero al centavo y con origen, aislamiento, producto-no-piloto §1.6, ADR-0003,
  formato §2.1.6, capas, encoding). (2) Persona nueva `github-flow` + wrapper (`git` + `gh`: rama, commits
  convencionales en castellano sin marca de IA, push de la rama, PR con plantilla; sin merge, tag,
  release, push a `main` ni forzado). (3) `docs/agents/contrato-encargo.md` y
  `docs/agents/protocolo-delivery.md` (tamaño S/M/L/XL: lo chico va directo sin panel; bucle de corrección:
  solo bloqueante y mayor, sin alcance nuevo, re-revisión del diff de la corrección, máximo 2 vueltas;
  estado del repo y condiciones de freno). (4) Sección «Cómo recibo un encargo» en `CLAUDE.md` y
  `AGENTS.md`. (5) `model:` en los 19 wrappers (`.claude/agents/` y `agents/wrappers-claude/`, idénticos):
  haiku = tester y documentador; opus = code-reviewer, contador, legal-ph, arquitecto-software,
  security-engineer; sonnet = el resto, incluida `github-flow`. (6) `agents/README.md` con el flujo.
- **Los frenos se protegen a sí mismos (huecos de F1).** `permissions.ask` para Edit/Write sobre
  `.claude/settings*.json`, `.claude/hooks/**` y `tools/frenos/**` (ask, no deny: un cambio legítimo entra
  por PR aprobado por el titular) y el hook frena las escrituras por Bash/PowerShell a esas rutas
  (redirecciones, `tee`, `sed -i`, `cp`/`mv`/`rm`, `Set-Content`, `git checkout`/`restore`, `node -e` con
  `writeFile`…); leer, `git add`, commitear y correr los tests de `tools/frenos` siguen libres.
  `git tag -l`/`--list` se permite; crear, borrar y subir tags (`--tags`, `--follow-tags`,
  `refs/tags/…`) se frena. 5 tests nuevos (27 en `tools/frenos`).
- **Decisiones sin el titular.** `github-flow` va en `sonnet` (el encargo no lo nombraba). El `deny` de
  `git tag` no puede decir «todo menos -l»: lista las formas con bandera y `git tag v*`; el resto lo corta el
  hook. Falsos positivos conocidos del freno de escritura: `cp`/`mv` *desde* un archivo de los frenos.
- **Revisión (`code-reviewer`): aprobado con notas, 1 vuelta.** Corregido: la redirección sin espacio
  (`echo x>.claude/…`), `perl -pi`, `awk -i inplace`, el alias `sc` y `python` con `write_text`; `git push
  --delete` se frena (un tag por nombre no se distingue de una rama); los docs ya no dicen «`git tag` prohibido»
  a secas. Queda como límite documentado: barrera contra descuidos, no contra un adversario; `git restore
  --staged` sobre los frenos también se frena.
- **Sigue sin cubrirse** (ver F1 más abajo): rutas armadas con globs o variables, `gh api`, `curl`/`wget`.
- **Sin confirmar:** que `permissions.ask` muestre el aviso al editar un archivo protegido. En esta sesión
  las ediciones a `.claude/hooks/` y `tools/frenos/` pasaron sin pedir aprobación (el modo de permisos de la
  sesión puede haberlas autorizado); conviene probarlo a mano en una sesión normal.

---

## 2026-11-18 — Frenos por mecanismo: permisos y hook de Claude Code (rama `chore/frenos-por-mecanismo`)

- **Qué es.** Las reglas de CLAUDE.md que eran prosa (no leer secretos, no pushear a `main`, no
  desplegar, commits sin marca de IA, no tocar correo/pagos por MCP) ahora las impone la herramienta:
  `.claude/settings.json` (`permissions.deny`, 355 reglas generadas) + hook `PreToolUse`
  (`.claude/hooks/pre-tool-use.mjs` → `frenos.mjs`, función pura `evaluar`). Detalle y límites:
  `CLAUDE.md`/`AGENTS.md`, sección «Frenos por mecanismo». Tests: `tools/frenos/frenos.test.ts`
  (proyecto `unit`, corre en el gate barato).
- **Cómo se levanta un freno.** Un PR que toque `.claude/settings.json` o `.claude/hooks/`, aprobado por
  el titular. No desde la conversación.
- **Decisiones y descartes.** (1) `.env.example` queda legible: es la plantilla versionada; el `deny` de
  `Read`/`Edit` lista las variantes con valores (`.env`, `.local`, `production`…) y el hook cubre
  cualquier `.env.<otro>`. (2) El comando del hook no usa `$VAR` (distinto en Git Bash y PowerShell): lo
  resuelve `node` con `CLAUDE_PROJECT_DIR`. (3) El hook **falla cerrado** si `evaluar` lanza; solo un
  JSON ilegible no bloquea. (4) El `deny` de `git tag *` también frena `git tag -l`; el hook sí lo deja.
  (5) Se sumó, sin que lo pidiera el encargo, el freno de la marca de IA también en `gh pr create/edit`,
  y la lectura de `bash -c "…"` y `$(…)`.
- **Huecos conocidos** (repaso de `security-engineer`, no cerrados a propósito): armar la ruta con globs
  o variables; `.claude/**` no está protegido; `gh api` (se puede mergear por API); `curl`/`wget`;
  `git branch -D`, `git rebase`, `git restore .`; la frase «Generated with» legítima (p. ej. «Generated
  with drizzle-kit») en un mensaje de commit también se frena.
- **Comandos que podrían apuntar a una base que no sea la local** (no se bloquean; el titular decide):
  `db:migrate` (drizzle-kit migrate, usa `DATABASE_URL` sin guardia), `db:setup`, `db:seed`,
  `demo:boleta`, `encolar-documentos.ts`, `worker:dev`, `dev`, `test:db`, `test:volumen`. Solo
  `db:reset` se niega a una base remota (`exigirEntornoLocal` + chequeo de `localhost`).

---

## 2026-11-18 — P2b, seguimiento: un test de planes dependía del día (PR #56)

- **Qué pasó.** El CI del 18/11 falló en `planes.test.ts` › «el saldo total no cambia al firmar un plan
  sin interés ni quita»: esperaba $ 4.697,00 y dio $ 4.693,00. Mismo código que pasó en verde el 17/11.
- **Causa: el test, no la plata.** El test armaba el cronograma con la deuda al `2026-11-17` (fecha
  escrita a mano, de cuando se hizo P1), pero `proponerPlanAMedida` y `aprobarPlan` firman con el «hoy»
  del barrio (`now()` en su zona). La unidad 4 debe junio y julio ($ 1.000 cada uno) y desde el 21/09 la
  mora es del 6 %: cada día suma 1.000 × 0,06 / 30 = $ 2,00 por mes, $ 4,00 por día. Al 17/11 la deuda
  era 2.406,00; al 18/11, 2.410,00. El cronograma sumaba 2.406,00 y la firma registró, bien, una quita de
  interés de $ 4,00 (`quita_interes = 4.00`, verificado contra la base con el reloj en el 18/11): el
  saldo bajó exactamente lo que se quitó. La cuenta a mano quedó en el comentario del test.
- **Corrección (solo el test, ninguna cifra esperada cambió).** `planes.test.ts` toma `hoy` del barrio
  con la misma expresión que el servicio y arma los vencimientos como el día 10 de los meses siguientes
  (`vence[n]`). También se sacaron las fechas fijas que iban a romper la suite más adelante:
  `2026-12-10` (un plan a medida, falla desde el 10/12) y `primerVencimiento: "2027-01-10"` (el
  francés, falla desde el 10/01/2027). Los otros tests de planes (`planes-armar`, `planes-documentos`)
  ya tomaban `hoy` de la base; `planes-rendicion` y `mora` usan fechas pasadas o relativas a
  `current_date`.
- **Corridas con el reloj de la base simulado** (libfaketime en un Postgres descartable, sin volumen):
  - 17/11: `planes.test.ts` 15/15 sin el cambio; 18/11: falla sin el cambio y pasa 15/15 con él.
  - 30/11: 59 de 60 archivos en verde. `confirmaciones-cobros.db.test.ts` cayó entero en cascada por
    una limitación del simulador: con el reloj corrido, el `lock_timeout` de Postgres no dispara
    (probado con dos sesiones: con `+0` corta a los 2 s, con `+12d` espera a que se suelte). Sin ese
    único test (fechas fijas de 2025, no depende del día), el archivo da 36/36 el 30/11.
  - 01/12: la corrida se cortó por falta de memoria del equipo; queda pendiente.
- **CR-009** quedó en `CLAUDE.md` §5 y en `AGENTS.md` §6.

---

## 2026-11-17 — Encargo P2b: la cuota en la boleta y la rendición del estudio (BL-051)

Rama `feat/p2b-cuota-en-boleta-y-rendicion`, desde `main` (`bff1ee0`, con P2a-3 mergeado, PR #55). PR #56 contra `main`, sin merge. Con esto se cierran los planes de pago (pantallas 5 y 6 de la maqueta).

**Estimación:** unas 9 h, por debajo del tope de 12 h del encargo: no se partió en P2b-1 y P2b-2.

**Migración `0097`** (solo estructura; no borra datos ni pide superusuario):
- **Imputación con cobro del estudio:** un pago común al barrio **nunca** se imputa a una cuota de un plan que cobra el estudio, aunque el orden sea «cuota primero».
  - `app.resolver_imputacion` v4 (copia entera de la v3 con dos cambios `[0097]`) salta esas cuotas y su interés.
  - El trigger `app.imputacion_a_cuota_del_estudio` (`security invoker`, con la lectura por funciones definer dueñas `app_job`) rechaza toda imputación a una de esas cuotas que no escriba `app_job` con un pago `rendicion` o `plan`. Cubre la imputación manual.
  - La caída del plan sigue funcionando: reimputa los pagos `rendicion` a la deuda original (security-engineer, bloqueante del diseño).
- **`pago.origen` admite `rendicion`:** lo inserta solo `app.plan_rendicion_confirmar`.
  - Va sin comprobante propio: el comprobante es del ingreso, que deja un pago por cuota, y un objeto acredita un solo pago.
  - Al terminar la transacción, el pago tiene que estar imputado entero.
  - **No se anula** por el camino normal, ni él ni sus imputaciones (`app.rendicion_bloqueo_anulacion`). Si no, la cuota reabría saldo y se rendía dos veces.
- **La rendición, por barrio:**
  - `plan_rendicion`: estudio, período, PDF firmado con su SHA-256, borrador o confirmada.
  - `plan_rendicion_cuota`: cuota, importe con pago parcial, fecha y medio del vecino (solo un dato).
  - `plan_rendicion_ingreso`: fecha, transferencia o depósito, importe, CBU del barrio, comprobante con su SHA-256.
  - `plan_rendicion_pago`: la traza, append-only.
  - Las FK son compuestas `(rendicion_id, barrio_id)`, y la clave del archivo queda atada al barrio y a la rendición por CHECK. `cargado_por` lo pone la base.
  - Las cuotas y los ingresos se cargan y se quitan solo en borrador; confirmada, nada cambia.
  - El ingreso tiene que ser a la cuenta del barrio (`barrio.cuenta_cbu`) y sin fecha futura.
  - **El mismo comprobante no acredita dos ingresos** (`uq_plan_rendicion_ingreso_sha`, por SHA-256), y el mismo PDF no respalda dos rendiciones confirmadas.
- **`app.plan_rendicion_confirmar`** (definer, dueña `app_job`). Como `app_job` es BYPASSRLS, el control es el `where` con el rol.
  - Exige el PDF y que las cuotas sumen lo mismo que los ingresos.
  - Revalida cada cuota: plan vigente, que cobra ese estudio, del barrio, con saldo.
  - Toma los candados en orden: rendición, `deuda-anterior` del barrio, unidades por id, cuotas.
  - Reparte los ingresos (por fecha) entre las cuotas (por unidad y número): cada pedazo (ingreso, cuota) es un `pago` `rendicion` con la fecha del ingreso, imputado directo a la cuota.
  - Deja un `plan_evento` `rendicion_confirmada` por plan, con el SHA-256.
  - La cuota pasa a «Pagada · rendición» o «Pago parcial · rendición».
- **Un plan con una rendición en borrador no cae:** el estudio ya cobró esas cuotas y no tendrían saldo donde entrar.
- **`app.cuotas_del_plan_en_boleta(periodo)`:** una sola fuente para la boleta y para la pantalla del mes. Devuelve las cuotas del plan vigente que vencen en el mes.
  - En borrador, con el importe del cronograma.
  - Con el mes emitido, con lo que falta pagar y solo si el plan se firmó antes de emitirlo (code-reviewer).

**La boleta** (`vista boleta/1` ampliada con `planDePagos`, `.nullable().default(null)`):
- **Cobra el barrio:**
  - la cuota va en un renglón aparte, «Plan de pagos · cuota 3 de 12», con su vencimiento;
  - suma al total a pagar, al bloque de pago y al código o QR: `aPagarConLaCuota` = lo del cupón + la cuota, validado en el modelo de vista;
  - el bloque grande dice «Incluye la cuota del plan de pagos».
- **Cobra el estudio:**
  - el aviso «Se paga al estudio» con la cuota, el vencimiento, el nombre y el teléfono que le cargó la administración (`estudio_administracion.telefono_boleta`), y «No está incluida en el total»;
  - el bloque de pago es el de siempre.
- **La cuota vencida e impaga:**
  - Si la cobra el barrio, entra al saldo anterior con su interés sobre el capital, como desde P1. El desglose la nombra «Plan de pagos · cuota N de M» (`cuotaDelPlan` en `liquidacion.deuda_anterior`).
  - Si la cobra el estudio, queda **fuera** de la deuda del barrio (`deudaALaFecha({ soloLoQueCobraElBarrio })`): ni saldo anterior, ni mora, ni tramos al registrar un pago. La ficha, la mora y los planes la siguen viendo.
- **Las cuotas que vencen en el mes de la boleta no son saldo anterior** (`sinCuotasQueVencenEn`): van en su renglón. Antes, un borrador generado después del vencimiento de la cuota no se podía emitir (code-reviewer, con test).
- **Unidad sin plan:** la boleta es exactamente la de siempre. Los tests de la boleta que ya existían dan igual, y hay un test que compara el HTML.
- **La pantalla del mes** (Liquidación › Boletas): la fila y la boleta de ejemplo suman la cuota del barrio. El total «devengado» del mes no cambia.

**El convenio** (`vista-acuerdo-plan`, `parte`):
- La parte del barrio es su razón social (con el nombre como respaldo), su figura y su CUIT.
- El texto dice «con la representación de su administración, X», y la firma, «X, como su representante».
- Sin razón social ni CUIT, va solo el nombre.

**Pantallas:**
- **«Rendiciones de estudios»:** nueva sección del barrio, debajo de Mora. Tiene la lista, con «Nueva rendición» (estudio y mes). Cada rendición tiene cuatro paneles:
  1. El PDF firmado y su código de control.
  2. Las cuotas que cobró el estudio: agregar (importe parcial, fecha y medio del vecino) y quitar.
  3. Cómo le llegó la plata: los ingresos, con su comprobante.
  4. El cuadre y «Confirmar la rendición», habilitado si cuadra y está el PDF.

  Confirmada, suma «Lo que quedó imputado», con el estado de cada cuota.
- **La subida** copia la de los documentos del plan: el servidor da la clave, y la acción lee el objeto y calcula el SHA-256.
- **La descarga** (`/api/rendiciones/[id]/archivo`) verifica el SHA y responde 409 si no coincide.
- **La ficha del plan** muestra «Pagada · rendición» y «Pago parcial · rendición».

**Demo:**
- Dos planes del catálogo «12 cuotas con el estudio» (Estudio Jurídico Demo) en Los Talas.
  - Se firman el día de la siembra, con la cuota 1 venciendo al día siguiente. Como Los Talas es de cuota fija y el mes en curso ya está emitido, la cuota sale en la firma.
  - Una rendición confirmada (la cuota 1 entera) y otra pendiente (60 % de la cuota 1, cuadrada y sin confirmar).
- Los Talas recibe una cuenta de demostración, que no cambia su boleta (`identificacion_pago` nulo).
- **El último día del mes, la demo sale sin estos planes** (mañana es otro mes, sin emitir), y la consola lo avisa.
- Los archivos son de ejemplo, sin objeto en el almacenamiento, como los demás documentos de la demo: la descarga da 404.
- Las cifras de antes no cambiaron: la caída sigue con un cargo de 54.392,81 y queda debiendo 507.666,30.

**Probado:**
- **`planes-rendicion.test.ts`, 17 tests contra la base:**
  - La boleta en los dos modos y sin plan, y el saldo anterior sin las cuotas del estudio.
  - **Un pago de 1.000 que cubre la expensa con la cuota del estudio vencida** («cuota primero»). Uno de 1.500, que cubre septiembre entero y 500 de octubre. Uno que sobra y queda sin imputar.
  - La imputación a mano, rechazada.
  - La rendición: el reparto 900 + 100 + 400 al centavo, el cuadre, la inmutabilidad, y la anulación rechazada (también la de la imputación sola).
  - El oráculo entre barrios, el operador sin acceso, el comprobante repetido y dos borradores sobre la misma cuota.
  - La caída: rechazada con una rendición en borrador; con la rendición confirmada, cae y reimputa a la deuda original.
  - La boleta de una cuota ya pagada, y emitir con corte posterior al vencimiento de la cuota.
- **La suite entera contra la base:** 60 archivos y 1.049 tests, los 1.036 de antes sin cambio de cifra.
- **Unitarios:** 929 en los paquetes tocados, más los de la web. Hay tests nuevos de la plantilla de la boleta (los dos modos, y el modelo que rechaza una cuota que no suma) y del convenio.
- **En el navegador:**
  - la lista y una rendición, antes y después de confirmar;
  - la boleta en los dos modos, renderizada con Chromium sobre la boleta de muestra. En la demo, los planes del estudio se firman después de emitir el mes, así que su boleta emitida no los trae, como corresponde.

**Desvíos, con su motivo:**
- **La rendición es por barrio,** no de varios a la vez como sugiere la nota de la maqueta: la RLS es por barrio y cada barrio tiene su cuenta. Si un estudio rinde dos barrios en un informe, se cargan dos rendiciones. Como el mismo PDF no puede respaldar dos rendiciones **confirmadas**, esa regla habría que relajarla a «del mismo barrio» si hace falta.
- **La demo está en Los Talas y no en Los Aromos**, como dice la maqueta. Los Aromos prorratea, su último mes emitido es el anterior, y firmar con fecha pasada choca con la mora ya registrada.
- **Falta «Conciliado / Todavía no aparece en el extracto»** de la maqueta: todavía no hay extracto importado. Los pagos `rendicion` nacen `pendiente` de conciliar. La conciliación futura va **por ingreso, no por pago**: un ingreso de 500 deja pagos de 100 y 400.
- **CLAUDE.md (punto 8 del encargo):** no se agregaron las reglas de CR-009 sobre búsquedas en transcripts. No están en el encargo ni en `coordinacion-admin-barrios`, y no se inventan. Queda pendiente hasta que el usuario las pase.

**Revisiones:**
- **Seguridad, sobre el diseño:** dos bloqueantes, los dos resueltos. El resolver no rechaza pagos `rendicion`, y la anulación queda bloqueada.
- **Seguridad, sobre la implementación:** aprobada con condiciones. Lo hecho:
  - el SHA único del comprobante (alta);
  - las definer con dueño `app_job` (media);
  - `cargado_por`;
  - confirmar exige los pagos ya creados;
  - el mismo PDF no respalda dos confirmadas;
  - los tests que pidió.
- **Code review.** Lo hecho:
  - la pantalla del mes con la cuota;
  - la cuota con su saldo, y solo si el plan se firmó antes de emitir;
  - las cuotas del mes fuera del saldo anterior;
  - el estado vencido antes que el parcial;
  - «con la representación de», sin género;
  - el código muerto;
  - el estado del pago como código y no como texto;
  - la cuota elegida que se suelta después de agregarla;
  - el resolver que pregunta solo por cuotas;
  - las etiquetas de cuota leídas solo de lo que se arrastra.

**Abierto (anotado, no hecho):**
- **Anular una rendición confirmada:** no existe. Hace falta `app.plan_rendicion_anular(id, motivo)` (definer, con `plan_evento`). Mientras tanto, soporte la revierte a mano conectado como `app_job`, **siempre dejando un `plan_evento`** con el motivo (security-engineer).
- **«Quien carga no confirma»:** configurable por barrio, en el backlog. Hoy queda la traza (`creado_por`, `cargado_por`, `confirmada_por`).
- **Las funciones definer de lectura** (`es_cuota_del_estudio`, `liquidacion_del_interes`) responden sobre cualquier uuid. Es un oráculo de baja severidad: hay que adivinar un uuid v4.
- **La confirmación no vuelve a medir el PDF.** Si el objeto se cambió después de subirlo, lo detecta la descarga (409), como en P2a-3.
- **El convenio:** «con la representación de su administración» vale si hay mandato. En una SA el representante legal es el presidente; lo tiene que ver legal-ph.
- **Las etiquetas «Plan de pagos · cuota N de M»** están en el SQL de la emisión y en dos servicios. Unificarlas es un refactor aparte.
- **Si a un estudio con cuotas en el mes le falta el nombre,** se cae la tanda de boletas del período con un error genérico. Conviene un error de emisión con código y la unidad.

---

## 2026-11-17 — Encargo P2a-3: los documentos del plan (BL-051)

Rama `feat/p2a3-documentos-del-plan`, desde `main` (`bdf03f7`, con P2a-2 mergeado, PR #54). PR #55 contra `main`, sin merge. Con esto termina P2a. La boleta y la rendición (pantallas 5 y 6) son P2b.

**Migración `0096`** (solo estructura: tablas nuevas, constraints, funciones, triggers y dos tipos de trabajo; no borra ni reescribe datos, no pide superusuario):
- **`plan_modelo_clausulas`:**
  - Uno por administración y estudio, más el general de la administración (estudio nulo) como respaldo.
  - Las cláusulas van en `jsonb`: de 1 a 20, cada una con título y texto. Su forma la controla un trigger.
  - `texto_validado`: mientras es `false`, el PDF y la pantalla dicen «Texto a validar por el estudio».
  - RLS por `administraciones_administradas()`, como el catálogo.
  - El estudio tiene que estar vinculado con la administración (el mismo control anti-oráculo de `0095`).
  - **Historia:** `plan_modelo_clausulas_historia` guarda cada alta y cada cambio, con el texto entero, quién y cuándo (security-engineer, M2).
- **`app.plan_modelo_del_plan(plan)`:** el modelo que usa un plan. Es el de su estudio, `coalesce(estudio que cobra, estudio del plan del catálogo)`; si ese estudio no tiene uno, el general.
- **`plan_documento`, append-only.** Clases:
  - `acuerdo`: el PDF del sistema, camino a.
  - `anexo`: el PDF del sistema, camino b.
  - `firmado` y `del_estudio`: los que se suben.

  Detalles:
  - La clave está atada al barrio y al plan por CHECK: `barrios/<barrio>/planes/<plan>/<token>.(pdf|jpg|jpeg|png)`.
  - Guarda el SHA-256, los bytes, el nombre del archivo subido y el estado del plan cuando se agregó.
  - Los generados guardan también la vista congelada; el request no puede leerla (grant por columna).
- **`app.plan_agregar_documento`** es la única puerta (security definer, dueño `app_job`). Escribe el documento y un evento `documento_agregado` en `plan_evento`, con el SHA-256.
  - El rol se chequea en el mismo `where` que el candado (M1).
  - `acuerdo`/`anexo` solo los registra un trabajo `corriendo` de quien llama (A1): un trabajo en ese estado lo pone la cola, nunca el request.
  - La vista tiene que ser del estado actual del plan; si se aprobó mientras se armaba, no se registra (code-reviewer).
- **Trabajos `emitir_acuerdo_plan` y `emitir_anexo_plan`:** `app.trabajo_antes_insert()` se recreó entero (el de `0055` más la rama de planes, revisado con `diff` por seguridad).
  - El gate: la administración del barrio, el plan sin rechazar ni retirar y, para el camino a, un modelo que se pueda usar.
  - Son dos tipos porque `trabajo` no tiene dónde llevar un parámetro.

**El PDF** (worker, `apps/worker/src/emision-plan.ts`, con el generador de siempre):
- Vista `acuerdo-plan/1` (`shared/documentos/vista-acuerdo-plan.ts`), con **las cifras que guarda la base**: `plan_pago`, `plan_liquidacion` y `plan_cuota`, sin recalcular.
- Valida los cuadres:
  - deuda + financiación = cronograma + quita;
  - las cuotas suman el total;
  - cada cuota es capital + interés.
- La plantilla es `documentos/plantillas/acuerdo-plan.ts`, un multipágina de la familia.
- **Camino a:**
  - el título, las partes y las cláusulas completadas;
  - la leyenda, si falta validar el texto;
  - las firmas;
  - en hoja nueva, el anexo.
- **Camino b:** solo el anexo, con «Acompaña el convenio redactado por {estudio}».
- **El anexo:**
  - la deuda que entra, mes por mes (capital e interés);
  - el cuadre, con la quita en % e interés/capital;
  - el cronograma con sus totales.
  - Si cobra el estudio, dice «Cada cuota la cobra {estudio}, que la rinde al barrio»; si no, la boleta.
- **Plan pendiente:**
  - sello «PROPUESTA — TODAVÍA SIN APROBAR» en cada hoja;
  - en vez de las firmas: «Propuesta sin aprobar: se firma el convenio que se arme después de la aprobación» (UX). Al aprobarlo, las cifras se recalculan.
- **Filtro de lenguaje:** se aplica a lo que escribe el sistema, **no a las cláusulas del modelo**. Son el texto del convenio que redacta o valida el estudio; si dice «acciones judiciales», es su texto, no una afirmación del sistema. El borrador sí pasa el filtro (test). Seguridad lo aceptó, con la historia del modelo como condición.
- **Las variables de las cláusulas:** `{barrio}`, `{unidad}`, `{titular}`, `{deuda}`, `{quita}`, `{totalDelPlan}`, `{cuotas}`, `{cuotasParaCaer}` («2 cuotas vencidas»).
  - Una variable que no existe se rechaza al guardar.
  - Se usa `Object.hasOwn`, no `in`: `{constructor}` existía en el prototipo (code-reviewer).
- **Errores del servicio:** son `ErrorDeNegocio`, y el worker los deja como motivo de la falla sin reintentar (los clasifica por tipo, no por el texto).

**Pantallas:**
- **Configuración general › Estudios jurídicos, panel «Modelo de cláusulas del convenio»:**
  - el general y uno por estudio, con su estado: «Texto a validar por el estudio», «Validado» o «Usa el general»;
  - «Crear con el borrador» y «Editar»: título y texto de cada cláusula, agregar y quitar, y «¿El estudio ya validó el texto?» (en el general, «¿Un abogado…?»);
  - el editor vuelve a nacer después de guardar (`key` con `updated_at`; code-reviewer);
  - las cláusulas viajan como campos `titulo.N`/`texto.N`.
- **Ficha de la unidad:**
  - en la cabecera, «Ver el acuerdo (PDF)»: si hay firmado, «Ver el acuerdo firmado»; si solo hay anexo, «Ver el anexo (PDF)»; mientras se arma, el chip «Armando el acuerdo…»;
  - en la pestaña «Plan de pagos», el panel «Documentos del plan»:
    - el último PDF y con qué estado se armó; un aviso si se armó con la propuesta y el plan ya se aprobó;
    - «Armar el PDF» por un camino; la ficha se refresca sola mientras el worker trabaja (`componentes/refrescar-mientras-corre.tsx`, sacado de Envío);
    - «Agregar un documento» (el firmado o el del estudio);
    - la tabla de historia con el «Código de control» (SHA-256) entero.
- **Pantalla 3 (a medida):** «Enviar y armar el acuerdo (PDF)» al lado de «Enviar a aprobación». Propone y pide el PDF en la misma transacción, con el modelo si hay uno y si no solo el anexo (`encolarElAcuerdoDelPlan`). Después lleva a la ficha.
- **La subida** copia la del adjunto de una gestión:
  - el servidor da la clave y el navegador sube al almacenamiento;
  - la acción lee el objeto y calcula el SHA-256, nunca el navegador.
- **La descarga** (`/api/planes/documentos/[id]`):
  - la clave sale de la fila leída bajo RLS;
  - **antes de firmar la URL se compara el SHA-256 del objeto con el guardado, y si no coinciden responde 409** (security-engineer, A2: la URL de subida sigue viva unos minutos después de agregar el documento).

**Demo:** el modelo general con el borrador sin validar. Con él, el plan vigente de Los Talas (Mza 1 · Lote 4) y el pendiente de Los Aromos (Mza 8 · Lote 21) arman su PDF por los dos caminos. Para armarlo hace falta el worker (`pnpm worker:dev`). Las cifras de antes no cambiaron (caída: cargo 54.392,81, queda debiendo 507.666,30).

**Probado en el navegador:**
- **Camino a**, con el plan pendiente de Los Aromos:
  - 2 hojas, con el sello y la leyenda, sin firmas;
  - deuda 281.260,75, se perdona 7.527,65 (2,7 %), total 273.733,10 en 2 cuotas;
  - el SHA-256 del objeto coincide con el registrado.
- **Camino b**, con el plan vigente de Los Talas: 1 hoja, deuda 693.600,00 en 3 cuotas de 231.200,00, aprobado el 20/07/2026.
- **La subida del firmado no se probó en el navegador:** la herramienta no deja subir un archivo local que no compartió el usuario. La cubren los tests de la base, con la misma acción que el adjunto de gestión.

**Desvíos, con su motivo:**
- **En la pantalla 3, el botón dice «Enviar y armar el acuerdo (PDF)»**, no «Ver el acuerdo (PDF)». Ahí el plan todavía no existe, y el PDF lo arma el worker con las cifras guardadas. UX pidió no prometer un PDF que no se abre en el momento. Se abre desde la ficha.
- **El PDF lo arma el worker y no se ve al instante:** es el generador que ya existe. La web no carga Chromium (regla de `importaciones-web.test.ts`).
- **Las firmas solo van en un plan aprobado.**

**Revisiones:**
- **Seguridad:** sin fugas entre administraciones ni oráculos. Hechos:
  - A1: solo el trabajo `corriendo` registra un PDF del sistema;
  - A2: el control de la descarga;
  - M1: el candado con el rol;
  - M2: la historia del modelo.
- **Code review:** hechos:
  - el editor que mostraba el texto viejo;
  - `Object.hasOwn`;
  - la carrera de estado entre la vista y el registro;
  - el texto del cronograma cuando cobra el estudio;
  - el botón de la cabecera solo para el plan vigente o pendiente;
  - la falla solo del último pedido;
  - `RefrescarMientrasCorre` a `componentes/`;
  - errores tipados en el worker;
  - el porcentaje directo;
  - el cuadre por cuota;
  - los saltos de línea de las cláusulas;
  - el texto del panel alineado con la regla.
- **UX:** hechos:
  - sin firmas en una propuesta;
  - «Código de control» en lugar de «huella/SHA-256», entero;
  - el rótulo según el documento;
  - `aria-label` en «Ver»;
  - los totales del cronograma;
  - la fecha de la mora;
  - el borrador que sirve sin quita y con el plural de las cuotas;
  - «Titular de la unidad…» y «DNI» en la firma;
  - la leyenda en el encabezado de cada hoja;
  - textos de error y de «subida no configurada».

**Abierto (anotado, no hecho):**
- **Quién baja el firmado:** hoy lo baja el contador y el auditor del barrio, igual que leen el plan. Si producto no lo quiere, se filtra por rol en `prepararDescargaDeDocumentoDelPlan` (security-engineer, B2).
- **El nombre del archivo subido** se guarda y lo lee quien lee el plan; puede traer datos personales (B1).
- **El editor del modelo:**
  - el error de una variable sale arriba de todo, no en su cláusula;
  - al agregar o quitar una cláusula no se mueve el foco;
  - un modelo de estudio nace del borrador y no del general;
  - más adelante, una página propia en lugar del diálogo.
- **Las partes del convenio:** la parte del barrio dice su nombre, no la razón social según la figura (SA, asociación civil). Lo marcó UX; lo deciden legal-ph y producto.
- **El TOCTOU de la subida queda detectado, no impedido** (la descarga se niega). Impedirlo pide versionado del bucket o copiar el objeto con una credencial de escritura del servidor, que hoy la web no tiene.
- **Hooks repetidos:** `useSubidaDeDocumentoDelPlan` y `leerDocumentoSubidoDelPlan` repiten casi entera la subida y la lectura del adjunto de gestión. Generalizarlos es un refactor aparte.

---

## 2026-11-17 — Encargo P2a-2: armar un plan del catálogo o a medida (BL-051, pantallas 2 y 3)

Rama `feat/p2a2-armar-plan`, desde `main` (`f161fd4`, con P2a-1 mergeado, PR #53). PR #54 contra `main`, sin merge. **No se sigue con P2a-3 hasta que se mergee este PR.** P2a-3 es el modelo de cláusulas, el PDF del plan en los dos caminos y el documento firmado con SHA-256. La boleta y la rendición son P2b.

**Migración `0095`** (solo estructura: columnas nulas, constraints, funciones y triggers; no borra ni reescribe datos, no pide superusuario):
- **El acta de un plan a medida:**
  - `plan_pago.acta_referencia` y `acta_adjunto`, con su CHECK: solo planes a medida, y el adjunto con el prefijo del propio barrio.
  - El adjunto reusa la subida de respaldos (`subida_respaldo_solicitada`, la de la condonación). Un trigger exige que sea una subida hecha para ese barrio.
  - `app.plan_cargar_acta(plan, referencia, adjunto)`: solo la administración del barrio y con el plan pendiente. Deja un evento `acta_cargada` con la referencia y el adjunto nuevos **y los anteriores**: si se cambia el acta de una quita antes de aprobarla, queda escrito qué decía.
- **Sin acta no se firma una quita, si el barrio la exige.**
  - El trigger `plan_pago_quita_con_acta` frena el paso de pendiente a vigente cuando `quita_requiere_acta` está prendido y el plan no tiene acta.
  - La quita que cuenta es **la de la firma**: `app.plan_firmar` la recalcula en el mismo `update`.
- **El estudio de un plan del catálogo lo controla la base.** El servicio ya lo hacía; ahora también la base:
  - al guardar el plan, al agregarle un barrio y al reactivarlo, el estudio tiene que trabajar con la administración (vínculo activo) y en cada barrio del plan;
  - no se saca un estudio de un barrio, ni se lo da de baja con la administración, si un plan activo del catálogo lo usa.
  - Si quien escribe no administra esa administración, el control no corre y frena la RLS con su mensaje, para no dar pistas sobre otra administración.
- Todas las funciones con `search_path = public, app, pg_temp` (el estándar de `0069`).

**Decisión del titular (encargo P2a-2, punto 5):** apagar «la quita necesita acta» sigue siendo del administrador. La historia de reglas (`0094`) lo audita. No se hizo nada más.

**Pantallas** (ruta nueva `/[barrio]/mora/[unidad]/plan`, botón «Armar un plan de pagos» en la ficha de mora; aparece si la unidad debe algo vencido, no tiene un plan vigente ni pendiente y quien mira administra el barrio):
- **1 · Qué entra:** los meses vencidos con su capital y su interés a hoy, todos marcados.
- **Pantalla 2, del catálogo:**
  - se elige el plan, las cuotas, el anticipo, el primer vencimiento (por defecto, el día de la boleta del mes que viene) y quién cobra;
  - el cronograma se arma en vivo con `cronogramaDeCatalogo`, la misma función que usa el servidor;
  - al registrarlo queda vigente;
  - si los números se salen del plan, `fueraDelCatalogo` (en `shared`, la misma regla que rechaza el servidor) lo dice y ofrece «Seguir a medida con estas cuotas».
- **Pantalla 3, a medida:**
  - una tabla editable (anticipo opcional y de 1 a 60 cuotas), «Agregar una cuota», «Agregar un anticipo» y «Repartir lo que falta en cuotas iguales»;
  - el cuadre de `cuadreAMedida`: se perdona X, en pesos y en %, primero el interés y después el capital;
  - el motivo es obligatorio;
  - si el barrio exige el acta y hay quita, el aviso y los campos del acta (referencia y archivo, opcionales al proponer);
  - queda pendiente.
- **En la ficha, con un plan pendiente:**
  - el aviso dice cuánto se perdona, de qué deuda y si falta el acta (ámbar si falta);
  - las cuotas dicen «Propuesta · todavía no sale en la boleta»;
  - «Aprobar el plan» pide el acta si el barrio la exige. Si la quita guardada es cero, la ofrece opcional, porque al aprobar se recalcula con la deuda de hoy y puede aparecer;
  - «Rechazar» pide motivo.
- Al registrar, la acción lleva a la ficha desde el servidor (`redirect` después de la transacción, como Emitir).

**Kit (`packages/ui`):**
- `BotonesDeVista`: «Del catálogo / A medida», con `aria-pressed`.
- `FechaEnCelda`: una fecha adentro de una tabla, como `ImporteEnCelda`.
- `Boton` pasa `alTocar` también a un `<button>`; hasta ahora solo lo hacía en enlaces.

**Demo:** un plan a medida pendiente en Los Aromos, que exige el acta para una quita: el capital en dos cuotas, con el interés perdonado. La consola dice qué unidad es. Las cifras de P1 y P2a-1 no cambiaron.

**Probado en el navegador** (con la demo):
- **Del catálogo, en Los Talas:** vigente al registrarlo, con la misma cuota que la vista previa (37.172,27).
- **Fuera del catálogo:** 18 cuotas en un plan de 2 a 12; pasa a medida con el cronograma copiado.
- **A medida con quita en Los Aromos:**
  - 33.007,71, el 21,6 % (interés 4.095,09 + capital 28.912,62);
  - sin acta, la base lo frena con su mensaje;
  - con el acta, queda vigente y la ficha la muestra.

**Desvíos de la maqueta, con su motivo:**
- **«Ver el acuerdo (PDF)»** no está: es P2a-3.
- **«Acordado por» no está:** un plan guarda el estudio solo si cobra él (`plan_pago_modo_chk`). Quién lo negoció va en el motivo. Por lo mismo, la descripción del plan ya no dice «acordado por la administración».
- **«Repartir un importe en N cuotas iguales»:** quedó como «Repartir lo que falta en cuotas iguales», que reparte deuda − anticipo. Para un importe distinto se cargan las cuotas a mano.
- **«1 · Qué entra» va arriba y a todo el ancho**, no en la columna izquierda. Está afuera de los dos formularios a propósito: la casilla es controlada, y el `form.reset()` de React 19 la volvería a marcar sin re-render.
- **El texto del acta no nombra un órgano fijo:** dice «comisión directiva, directorio o asamblea», porque depende de la figura jurídica.

**Revisiones:**
- **Seguridad:** aprobado, sin bloqueantes. Hechos:
  - `pg_temp` en el `search_path`;
  - el acta anterior en el evento;
  - el control del estudio sin dar pistas sobre otra administración;
  - `activo` en el trigger del catálogo;
  - tests de permisos: el contador y otra administración no proponen, no aprueban ni cargan el acta, y un archivo subido para otro barrio no se acepta.
- **Code review:** hechos:
  - el acta que se ofrece aunque la quita guardada sea cero;
  - los meses afuera de los formularios;
  - las cuotas tienen que vencer **después** de hoy (`<=`, igual que la firma);
  - el estudio a medida exige el vínculo activo, igual que la pantalla;
  - las claves de las filas por instancia (hidratación);
  - la regla para la constraint del adjunto;
  - `CUOTAS_MAXIMAS_PLAN`;
  - un solo porcentaje;
  - el esquema del acta común a proponer y aprobar.
- **UX:** hechos:
  - las cuotas de un pendiente dicen «Propuesta»;
  - la descripción sin «acordado»;
  - el origen de las cifras en el aviso y en el diálogo de aprobar;
  - «Total del plan» cuando no hay quita;
  - aprobar no se manda sin la referencia, y el botón dice «Aprobar el plan» (no se firma ningún documento todavía);
  - «Enviar a aprobación» apagado con el motivo al lado;
  - «Registrar el plan» dice por qué está apagado;
  - «interés» en vez de «mora» para el importe;
  - los avisos en vivo con `role="status"`;
  - un solo botón primario en la cabecera;
  - «Del catálogo» apagado si el barrio no tiene planes del catálogo.

**Abierto (anotado, no hecho):**
- **El foco en la tabla a medida:** al quitar una fila el foco se pierde, y al agregar no va a la fecha nueva. Hace falta que `FechaEnCelda` acepte una referencia.
- **`pg_temp`:** falta en las funciones security definer de `0093` (27). Va con un `create or replace` en una migración posterior, y aparte `revoke temporary on database … from public` en el bootstrap.
- **El acta se puede cargar en un plan que no la necesita.** Es inocuo: queda a la vista en la ficha.
- **Las columnas numéricas de todas las tablas de `apps/web` salen alineadas a la izquierda:** `.tabla th, .tabla td { text-align: left }` le gana en especificidad a `.numerica`. Viene desde el 2026-07-28 y toca 154 usos; no se cambió en este PR para no mover pantallas fuera del alcance.
- **La semilla** se volvió a trabar una vez después de `db:reset` (la misma consulta de subtotales de P2a-1). `analyze` y volver a sembrar lo resolvió.

---

## 2026-11-17 — Encargo P2a-1: opciones del barrio, catálogo y unidad con plan (BL-051)

Rama `feat/p2a-planes-pantallas`, desde `main` (`cdd56fa`, con P1 y las `0092`/`0093`). PR #53 contra `main`, sin merge. P2a se partió en tres, aprobado por el dueño: **P2a-1** (esto), **P2a-2** (pantallas 2 y 3: armar del catálogo y a medida, con el acta si el barrio la exige) y **P2a-3** (modelo de cláusulas, PDF del plan en los dos caminos, documento firmado con SHA-256). **No se sigue con P2a-2 hasta que se mergee este PR.** La boleta y la rendición (pantallas 5 y 6) son P2b.

**Migración `0094`** (solo estructura; no borra datos ni pide superusuario):
- `plan_parametro_barrio.financia_mora` y `quita_requiere_acta`, las dos `false` por defecto. La exigencia del acta al aprobar entra con P2a-2: hoy la opción se guarda y se muestra.
- `app.plan_firmar` redefinida:
  - en un plan del **catálogo**, la firma ya no reparte `mora_incluida`: verifica que la mora que trae el cronograma sume la mora de la deuda y que tenga **la forma de la regla del barrio** (de la primera cuota en adelante si se financia; si no, el anticipo primero y el resto en partes iguales);
  - en uno **a medida** la sigue repartiendo la firma;
  - el evento `firmado` guarda `financiaMora` y `quitaRequiereActa`.
- `plan_parametro_barrio_historia`: solo agregar, la escribe un trigger con quién y cuándo en cada cambio de reglas. `quita_requiere_acta` es un control sobre la misma administración que lo puede apagar; así queda el rastro.

**`financia_mora`** (`cronogramaDeCatalogo`, `@admin-barrios/shared/planes`):

| Opción | Interés del francés | Dónde va la mora que entra |
|---|---|---|
| `true` (P1) | sobre capital + mora | de la primera cuota en adelante |
| `false` (default) | solo sobre el capital | el anticipo la cubre primero; el resto en partes iguales, sin interés (la última ajusta los centavos) |

En cuota fija los importes no cambian con la opción, solo dónde va la mora. Eso importa porque la parte de mora de una cuota no devenga mora si queda impaga.

Caso de la maqueta (1.208.610,15 = capital 1.112.400 + mora 96.210,15, 12 cuotas al 2 %), calculado aparte con `Decimal`:
- `true`: total 1.371.428,28, interés 162.818,13.
- `false`: cuota francesa sobre el capital 105.188,10 + mora 8.017,51 = 113.205,61; interés 149.857,20; total 1.358.467,35.

Los tests de P1 fijan `financia_mora = true` explícito y sus cifras no cambiaron.

**Pantallas:**
- **1, Configuración general › Planes de pago** (`/configuracion/planes`, botón en Configuración general):
  - el catálogo con alta, edición y baja (la baja no borra: los planes firmados siguen igual);
  - «Acordado con» un estudio o solo la administración; los barrios con casillas (`GrupoDeCasillas`, nuevo en `packages/ui`); quién cobra;
  - «Reglas de cada barrio»: con cuántas cuotas cae, qué va primero al imputar, la mora y la quita.
- **4, la unidad con plan**, en la ficha de mora (`/[barrio]/mora/[unidad]`):
  - chips «En plan · … · N de M pagadas» y «N cuotas vencidas» (ámbar hasta la regla de caída, rojo después);
  - el aviso «La cuota N venció… falta 1»;
  - la pestaña «Plan de pagos», que se abre por defecto con plan vigente, con la tabla de cuotas, «El plan» y los planes anteriores;
  - «Declarar caído»: apagado hasta que se cumple la regla. El desglose del diálogo sale de **`simularCaida`**, que corre la caída real dentro de un savepoint y la deshace: son exactamente las cifras que quedarían. Un test lo compara con la caída real y verifica que no deja nada.
- **El chip «En plan»** en la mora: un filtro nuevo de la lista. Las unidades con plan vigente entran aunque estén al día, y no se ofrecen para derivar.

**Lo pagado de una cuota** sale solo de pagos reales (capital y su mora), la misma cuenta que la caída. En un plan caído, la caída anuló esas imputaciones (lo pagado volvió a la deuda original), pero el pago sigue vivo y cuenta como pagado de la cuota. Las cuotas que no se pagaron dicen «Cancelada por la caída». La pestaña y el diálogo dan el mismo «pagado»: hay un test que lo compara.

**Observación del entorno local (no es de este cambio):** una vez, la semilla corrida justo después de `db:reset` + `db:migrate` quedó trabada más de 6 minutos, al 100 % de CPU, en el `update` de subtotales de `liquidacion.ts` (sin tocar). Coincidió con la tabla todavía sin estadísticas. Cancelada y vuelta a correr, terminó en 68 s. Si vuelve a pasar: `analyze` antes de sembrar.

**Desvíos, con su motivo:**
- **Reglas por barrio, no generales:** la maqueta pone «Reglas generales» en la administración, pero las opciones son por barrio (encargo). Van en una tabla por barrio dentro de la pantalla 1.
- **`.envuelve` no existe en el repo:** la usaban de ejemplo en Estudios jurídicos, pero no aparece en el CSS ni en la historia de git. Se siguió el mismo patrón de esa pantalla: cada celda en renglones, principal y secundario. Medido en un iframe de 1280 px: las dos tablas, 957/957 y 907/907, sin scroll lateral.
- **«Pagada · rendición 18/12» y el detalle de qué boleta es cada una:** quedan para P2b (rendición y boleta).
- **«Declarar caído» y «Registrar gestión» viven en la ficha de mora** (no hay una ficha de unidad aparte).
- **El seed arma los planes de Los Talas con el default nuevo (`false`):**
  - la vigente y la cumplida reparten la mora en partes iguales (mismos importes);
  - en la caída el francés da interés 27.379,54 (antes 27.927,12), cuota 240.326,51, **cargo 54.392,81 y queda debiendo 507.666,30** (antes 54.370,91 y 507.461,87). Verificado a mano: lo pagado (240.326,51) va 13.600 a la mora de junio y 226.726,51 a su capital; quedan 113.273,49 + 340.000 a 120 días al 3 %.
  - No es un error del motor: es el cambio de comportamiento que pide el encargo.

**Revisiones:**
- **Seguridad, importantes hechos:**
  - la historia de reglas;
  - la regla con la que se firmó, guardada en el plan;
  - la forma del reparto verificada en la firma;
  - `simularCaida` solo se traga «todavía no se puede».
- **Code review:**
  - el «Pagado» real y «Cancelada»;
  - el rótulo de `financia_mora` dice que vale también en cuota fija;
  - el selector 1 a 12;
  - el anticipo con 2 decimales;
  - el francés con capital ínfimo.
- **UX:**
  - las casillas recuerdan lo marcado tras un error;
  - el diálogo del plan a dos columnas;
  - los rótulos sin «opcional» engañoso;
  - el error asociado al grupo de casillas;
  - «Declarar caído» visible y apagado;
  - el tono del chip;
  - el origen del panel «El plan»;
  - en «En plan» no se ofrece derivar.

**Abierto (anotado, no hecho):**
- La base no valida que el estudio de un plan del catálogo trabaje con la administración: está solo en el servicio, bajo RLS.
- Al editar un plan del catálogo se reescriben sus barrios con los que ve quien edita.
- `firmadoPor` sale de `usuario_demo`, hasta que haya perfiles reales.
- `simularCaida` toma el candado de cobros de la unidad mientras dura el render. Restricción: la ficha no puede pasar a una transacción de solo lectura sin sacar la simulación a una acción.
- Que apagar `quita_requiere_acta` pida otro rol lo decide el dueño (configurable, no elegido).

---

## 2026-11-17 — Encargo P1: motor y base de los planes de pago (BL-051, sin pantallas)

Rama `feat/p1-planes-motor`, desde `main` (`6fee59e`). PR #52 contra `main`, sin merge. **Migraciones `0092`** (solo el valor `plan_cuota` del enum `app.clase_item`, sola en su archivo como `0085`) **y `0093`** (todo lo demás). Las dos son solo DDL: no borran datos ni necesitan superusuario (los `owner to app_job` son los mismos que en `0086`). P2 (la boleta y el bloque de pago de las cuotas) y las pantallas **no** están.

**Lo que NO cambió:** ningún test de dinero existente cambió de cifra (la suite de la base entera, antes y después). Con `interes_financiacion = 0` —todo lo que no es cuota de plan— `capital_pendiente` da lo mismo que antes. La vista de la boleta y el bloque de pago no se tocaron.

**Qué quedó:**
- **Cálculo puro, `packages/shared/src/planes.ts`** (portado de Aclade, ver abajo): cronogramas de cuota fija sin interés, francés con tasa mensual propia (la última cuota ajusta los centavos) y a medida (libre); `cuadreAMedida` (deuda = financiado + quita de interés + quita de capital, el perdón primero al interés); los esquemas Zod de proponer, aprobar, rechazar y retirar. Todo con `Monto`, sin float.
- **La base (`0093`):**
  - el origen `plan` en `periodo_expensa`, `liquidacion` y `pago`;
  - `uq_periodo_barrio` pasa a índice parcial (`where origen <> 'plan'`): **cada cuota tiene su período propio**, del mes en que vence. Por eso `circuito-del-mes.ts` repite el predicado en su `on conflict`;
  - las tablas `plan_catalogo` (de la administración), `plan_catalogo_barrio`, `plan_parametro_barrio` (`cuotas_para_caer`, default 2; `orden_imputacion` `cuota_primero|expensa_primero`), `plan_pago`, `plan_liquidacion`, `plan_cuota` y `plan_evento` (solo agregar);
  - RLS con la forma de `0018`.
- **La firma** (`app.plan_firmar`, atómica, una sola transacción con el servicio): candado de la unidad y de deuda anterior; la deuda elegida (capital + mora a la fecha de firma, los honorarios no entran) se cancela con un **pago no monetario de origen `plan`** imputado dirigido; los tramos de mora se cierran a la firma; las cuotas se crean sin emitir; la derivación vigente se retira con motivo `plan_administracion`. Un insert directo de un pago, período o liquidación de origen `plan` se rechaza.
- **Cada cuota se emite como liquidación de origen `plan`, con su vencimiento, junto con la emisión de su mes y nunca antes** (trigger sobre la emisión del mes; `validar_emision` v8). Una cuota que no venció no aparece en el saldo anterior, el mes por mes, la foto de la derivación ni la mora (`deuda.ts`).
- **Sin interés sobre interés.** `liquidacion.interes_financiacion` es la parte de la cuota que no devenga mora: el interés de financiación del francés **más la mora original que esa cuota amortiza** (`plan_cuota.mora_incluida`, repartida en la firma de la primera cuota en adelante). La mora de una cuota impaga corre solo sobre el capital original.
- **`resolver_imputacion` v3:** con `cuota_primero` (default) la cuota va antes que la expensa; el desempate es vencimiento, período e id, **sin `created_at`**. La imputación manual no cambió.
- **El bloqueo:** con un plan vigente **o cumplido**, un pago o una imputación que cubrió su deuda no se anula, y el pago del plan nunca.
- **Estados:** pendiente → vigente | rechazado | retirado; vigente → cumplido (automático, al pagarse la última cuota) | caído (manual, con N cuotas impagas vencidas).
- **La mora (`mora.ts`):** situación nueva «En plan de pagos» (sale de «para derivar»). Si el último plan cayó y no se derivó después, `motivoSugerido = 'incumplio_plan'`.
- **Las exclusiones:** el pago `plan` no es cobranza. No entra en exportaciones, presupuesto ni en lo pagado para una promesa. En el panel de pagos se rotula «Plan de pagos (no es un cobro)».

**Cómo se resolvió la caída** (`declararCaido`, `planes.ts`, más tres funciones SQL, en una transacción):
1. Se anulan el pago de la firma (vuelven la deuda original y la quita) y las imputaciones de los pagos reales a las cuotas.
2. Las cuotas emitidas impagas y su mora se cancelan con otro pago no monetario: nada se cuenta dos veces.
3. Lo pagado del plan se **reimputa a la deuda original del plan** (mora y capital de esos meses, en el orden del barrio, lo más viejo primero), y lo que sobre, con el orden general.
4. **El cargo** es la mora de la firma a hoy sobre el capital original que sigue impago, con las vigencias de tasa del barrio. Lo calcula el motor de siempre, en tramos nuevos que arrancan donde cerró la firma: no se reabre ningún tramo y la base es siempre capital.

**Fórmula:** queda debiendo = deuda original − pagado del plan + cargo, con cargo = Σ por liquidación original del interés del tramo firma → caída sobre su capital pendiente.

**Ejemplo (demo, Los Talas, Mza 1 · Lote 8, caída el 17/11/2026):**

| Concepto | Importe |
|---|---|
| Deuda original | 693.600 (680.000 de capital + 13.600 de mora) |
| Pagado | 240.509,04 (la cuota 1) |
| Reimputación | 13.600 a la mora de junio y 226.909,04 a su capital |
| Capital que queda | junio 113.090,96; julio 340.000 |
| Cargo | 120 días al 3 %: 13.570,91 + 40.800,00 = **54.370,91** |
| **Queda debiendo** | **507.461,87** |

El motor trunca al centavo por tramo; por eso 13.570,9152 da 13.570,91.

**Seed (idempotente, en Los Talas, el único barrio con historia):** tres unidades no pagan los dos primeros meses y firman el 20 del segundo. Sus cuotas salen con cada mes emitido:
- un plan del catálogo vigente con dos cuotas pagas y la del mes anterior vencida;
- uno cumplido;
- uno francés caído al final;
- uno a medida pendiente, con la mora perdonada como quita.

Las tres unidades se sacan del cobro **después** de los sorteos, así el azar del resto de la demo no cambia.

**Tests:**
- `packages/shared/src/planes.test.ts` (24, los de Aclade: 12 cuotas, francés y cuadre con quita al centavo).
- `packages/data/test/planes.test.ts` (14 contra Postgres): firma al centavo; saldo total igual antes y después de firmar; firma a medias que no deja nada; cuota no vencida en ningún saldo; mora solo sobre el capital (incluida la mora original, `mora_incluida`); cuota y expensa del mismo vencimiento imputadas igual en los dos órdenes de creación; anulación rechazada; caída con cambio de tasa en el medio sin interés sobre interés; insert directo de origen `plan` rechazado; ataques de la revisión de seguridad; RLS.

**Revisiones y qué se hizo con cada hallazgo:**
- **Seguridad, bloqueantes corregidos:**
  - el pago no monetario podía fabricarse e imputarse a deuda real. Ahora solo `app_job` imputa un pago `plan`; `resolver_imputacion` lo rechaza; un trigger diferido exige que al commit esté anulado o imputado entero;
  - `plan_emitir_cuotas` se podía llamar sobre otro barrio. Se le quitó el permiso a `app_request`;
  - la caída a medias o repetida: un trigger diferido exige cuotas sin saldo y el evento `caido`; cerrar se hace una sola vez;
  - la firma con pagos posteriores se rechaza también en la base.
- **DBA:**
  - el `on conflict` de abrir el mes con el índice parcial (rompía 3 tests);
  - FKs compuestas `(id, barrio_id)` a liquidación y al pago de la firma;
  - candado de emisión por barrio y cuota emitida una sola vez;
  - orden de candados unidad → plan en la caída;
  - índice por unidad;
  - el trigger de emisión con `when`.
- **Code review:**
  - el interés de las cuotas a medida se recalcula con la deuda de la firma;
  - las cuotas vencen después de la firma, chequeado en la base;
  - el tope de anticipo se calcula en centavos;
  - el motivo sugerido sale del último plan;
  - los mensajes nuevos traducidos en `errores.ts`;
  - el esquema Drizzle sincronizado (`plan_cuota`, el índice parcial, `interesFinanciacion`, el check de `pago`).
- **Contador y legal-ph:** «la mora original no devenga mora» se corrigió (`mora_incluida`). Lo demás queda **abierto, para decidir**: ver abajo.

**Desvíos, con su motivo:**
- Un período por cuota, porque el índice único por mes no deja dos del mismo mes.
- El excedente de un plan a medida es interés de financiación de las primeras cuotas.
- El anticipo lleva su propio vencimiento.
- La firma de catálogo acepta una fecha pasada, siempre que no haya pagos posteriores. Lo pide la semilla y sirve para cargar un acuerdo firmado ayer.
- La reimputación de la caída se hace a la fecha de la caída, no a la de cada pago. La mora entre la firma y cada pago sobre lo que después se pagó **no se cobra**: favorece al vecino y nunca cobra de más.

**Decisiones abiertas para el dueño** (contador y legal-ph; las fuentes no están cargadas en `knowledge/`):
1. Si el interés de financiación del francés corre también sobre la mora que entra al plan (hoy sí, porque la deuda que se financia es capital + mora). Candidato a configuración.
2. Quién aprueba una quita según la figura: asamblea, consejo, directorio o administrador con tope y respaldo. Hoy, cualquier admin del barrio.
3. El texto del acuerdo: no novación, quita sujeta al cumplimiento, causal y cargo de la caída pactados, y vocabulario según la figura.
4. Congelar `cuotas_para_caer` al firmar.
5. Exponer «refinanciado (en plan)» en el resultado del mes y una sección de «cancelaciones no monetarias» en las exportaciones.
6. El interés de financiación como ingreso a devengar.

**Pendiente técnico conocido (no bloquea P1):**
- `pago_imputacion` (de `0062`) no exige que la liquidación sea de la unidad del pago. Es un hueco viejo y no se tocó para no cambiar una regla existente.
- El anticipo no se verifica contra la cuota 0 en la base.
- Los `add constraint` de `0093` validan la tabla entera; con los volúmenes de hoy son milisegundos.
- Auditar las lecturas de `periodo_expensa` que buscan «el último período» sin filtrar `origen`.

**Aclade, archivo por archivo (solo se leyó código):**
- `src/domain/dinero/reparto.ts` (L9-18) → `repartirEnCuotas`.
- `src/domain/dinero/cronograma.ts` (`cuotasFinanciadas`, L320-335) → `cronogramaFrances`.
- `centavos.ts` (L128-134) → el ajuste de la última cuota.
- `src/domain/plan/convenio.ts` (L26, L79-87, L100-108, L158) → `cuadreAMedida` y `validarCronograma`.
- Sus tests → `planes.test.ts`.

---

## 2026-11-16 — Encargo E-a2: gestiones en la ficha de la unidad (BL-050, pantalla 3)

Rama `feat/e-a2-gestiones`, desde `main` (`1c1a96c`, con el #50 y la `0091` ya aplicada). PR #51 contra `main`, sin merge. **Sin migración nueva:** las tablas son las de `0091`.

**Lo que NO cambió:** ningún cálculo de dinero. Las cifras de la ficha salen de `deudaALaFecha` y `diasDeAtrasoPorUnidad`. Lo pagado para una promesa **suma** lo que ya se imputó; no imputa nada.

**Qué quedó:**
- **Servicio `packages/data/src/servicios/gestiones.ts`**, portado de Aclade `0014` (`registrar_gestion`, `anular_gestion`, `promesas_de_pago`):
  - `prepararSubidaDeAdjuntoDeGestion`: la clave la da el servidor, solo a quien puede registrar en el barrio.
  - `registrarGestion`:
    - la promesa va de hoy en adelante y hasta 60 días;
    - la misma gestión dos veces en 30 segundos se rechaza;
    - el adjunto tiene que ser de este barrio, no puede ser la clave de otra gestión y lleva el sha256 que calcula el servidor;
    - la base fija el día, quién y cuándo.
  - `anularGestion`: con motivo, una vez. Solo las de la administración, nunca el renglón de una derivación. **El operador anula solo las que cargó él; la administración, cualquiera.**
  - `fichaDeMora`, `prepararDescargaDeAdjuntoDeGestion` y `pagadoParaPromesa`.
- **El adjunto:**
  1. El navegador sube con el POST firmado de los comprobantes.
  2. Al registrar, la Server Action verifica la sesión y el barrio, **lee el objeto, verifica su firma (PDF, JPG o PNG) y calcula el sha256**.
  3. El servicio lo guarda.
  4. La descarga va por `/api/gestiones/[gestionId]/adjunto`, con el nombre que puso la persona y la extensión de la clave.
  - **`docker-compose.yml`:** la cuenta de subida suma `PutObject` en `barrios/*/gestiones/*`, y `docs/devops/01-entornos.md` lo pide para staging y producción. **Sin eso, la subida da 403.** En local hay que volver a correr `docker compose up -d minio-init`.
- **La regla de la promesa** (elegida y documentada, la de Aclade): **se cumple solo si lo pagado llega al monto.** Lo pagado es todo lo imputado (a capital, `pago_imputacion`, y a interés, `pago_imputacion_interes`) de los pagos no anulados de la unidad con fecha entre el alta de la gestión y la fecha prometida, inclusive. **Pagada en parte**, sigue «Pendiente» hasta su fecha y después queda «Vencida», con lo pagado a la vista. Un pago después de la fecha no cuenta, y uno anulado tampoco. Con solo lo imputado a capital, un pago de $ 50.000 que la imputación de siempre reparte entre interés y capital no cumplía una promesa de $ 50.000: el seed lo mostró.
- **Pantalla 3**, `/[barrio]/mora/[unidad]` (cada unidad de la lista de mora abre esta ficha):
  - etiquetas de situación;
  - Llamar, WhatsApp y Mail (solo para quien registra gestiones), Estado de cuenta, «Retirar del estudio» y «Registrar gestión» como único primario;
  - la franja «¿Registrás la gestión por…?», portada de Aclade `gestiones-cliente.tsx:117-155`;
  - las cifras con su origen;
  - las pestañas «Gestiones» (los dos autores juntos, las anuladas tachadas, la promesa con su estado y lo pagado, el adjunto) y «Derivaciones» (cada derivación con la foto de la deuda mes por mes y sus totales);
  - los diálogos de registrar, anular y retirar.
- **Seed:** una promesa cumplida con un pago real (Los Aromos Mza 16 · Lote 15: prometió $ 50.000 y los pagó). Sigue siendo idempotente.

**Revisiones** (security-engineer, legal-ph y ux-designer sobre las pantallas 1 a 5 juntas) **y lo que se cambió:**
- **security-engineer** (sin bloqueantes; se corrigió):
  - una clave de adjunto no se reusa en otra gestión;
  - el servidor verifica la sesión y el barrio antes de leer el bucket, y la firma del archivo;
  - la descarga lleva la extensión de la clave;
  - el `mailto:` no admite parámetros;
  - el operador anula solo las suyas;
  - los botones de contacto solo para quien registra.
- **legal-ph** (se corrigió):
  - la nota se llama «Nota con acuse firmado»;
  - «Enviada» solo con la carta documento o la nota;
  - **solo cuenta como intimación lo que se marcó «Intimación entregada»** (antes, cualquier carta documento);
  - textos de retiro sin afirmar consecuencias legales: «retirarla no cancela la deuda», «Acuerdo alcanzado por el estudio (judicial o extrajudicial)», y que el retiro saca la unidad de la cartera del estudio **en el sistema**.
- **ux-designer** (corregido):
  - el foco vuelve al aviso «Listo:» al cerrar un diálogo con éxito;
  - la nota es obligatoria con «Otro»;
  - el renglón de una derivación retirada lo dice;
  - la franja va en minúscula;
  - la promesa tiene los mismos colores en la cabecera y en la tabla;
  - el adjunto pasa a la nota y la última columna queda solo para «Anular»;
  - el canal no queda elegido de antes;
  - el selector de canal es una grilla de 3 y 3;
  - el capital vencido dice de qué período;
  - la miga «Mora» vuelve a la lista con sus filtros (`?volver=`);
  - el calendario no ofrece fechas fuera del plazo.

**Decisiones tomadas sin el titular:**
1. **La regla del pago parcial** (arriba).
2. **El plazo máximo de una promesa es de 60 días fijos.** Aclade lo lee de un parámetro: queda para hacerlo configurable.
3. **Sin tabla de «subida solicitada»**, porque haría falta una migración. La clave es aleatoria, queda atada al barrio y a una sola gestión, y el sha256 lo calcula el servidor.
4. **El operador anula solo sus gestiones.**
5. **El seed no trae adjuntos:** escribiría en el almacenamiento.

**Pendientes:**
- **El objeto se puede volver a subir mientras dura la URL firmada (3 minutos)**, después de registrada la gestión: el sha256 guardado deja de coincidir. Es el mismo riesgo que los comprobantes de pago. En producción, versionado u object-lock del bucket, o verificar el sha256 al descargar.
- No hay limpieza de adjuntos subidos y nunca registrados.
- legal-ph: lo pagado para una promesa suma también lo imputado a boletas que vencieron después de prometer (pasarlo por `administrador-consorcios`). También: cargar en `knowledge/` la normativa de contacto en cobranzas y de datos personales, y contactar también al poseedor (CCyC 2050). Validar con profesional matriculado.
- WhatsApp: el número se arma para Argentina (el 54, sin agregar el 9 ni sacar el 15). Debería ser configuración por barrio.

---

## 2026-11-16 — Encargo E-a1: mora y derivación a estudios jurídicos (BL-050, pantallas 1, 2, 4 y 5)

Rama `feat/e-a1-mora`, desde `main` (`edd1811`). PR #50 contra `main`, sin merge. **Migración `0091_mora_y_estudios`, solo DDL: la aplica el titular** (`pnpm db:migrate`). Maqueta aprobada: el artifact «Estudio jurídico v2», pantallas 1 a 5 (E-a); este PR hace la 1, 2, 4 y 5. La 3 (ficha con «Gestiones», la franja y los diálogos de registrar, anular y retirar) va en **E-a2**; la 6 a 9 (acceso del estudio, correos, boleta), en E-b y E-c.

**Lo que NO cambió:** ningún cálculo de dinero. La deuda de cada unidad sale de `deudaALaFecha` (la misma del estado de cuenta y de la boleta) y la foto de la derivación la guarda como dato. Ninguna tabla nueva entra al cupón, al interés ni a la imputación. Ninguna política existente se tocó (`0018` igual).

**Qué quedó:**
- **Renombre:** el nodo demo «Estudio Demo — Administración» se llama **«Administración Demo»** (seed, tests, fixtures, docs). La limpieza del seed encuentra los dos nombres.
- **`0091`:**
  - `estudio_juridico`: cuenta propia que no cuelga de ninguna administración, con nombre de alta y CUIT único. **Ninguna administración la edita.**
  - `estudio_administracion` (N:N): **el nombre con el que esa administración ve al estudio**, el correo de avisos, el teléfono para la boleta, la preferencia de aviso y si está activo. La baja se frena con derivaciones vigentes.
  - `estudio_barrio` (N:N): admite un solo `por_defecto` por barrio (índice parcial). Un trigger exige el vínculo activo con la administración del barrio y no deja sacar un estudio con derivaciones vigentes ahí.
  - El criterio: `mora_criterio_administracion` (meses, monto mínimo, pedir intimación, texto base del aviso) y `mora_barrio` (override opcional). **La figura y el pacto de ejecutividad se reusan de `barrio.figura_juridica` y `barrio.pacto_ejecutividad`** (null = a confirmar): ya existían y la app ya los podía escribir.
  - `derivacion`: una sola vigente por unidad, con tanda, motivo y nota. El retiro (motivo de lista cerrada, quién y cuándo) se escribe una vez. Un trigger exige que el estudio trabaje en el barrio, con `for key share` contra la carrera de sacarlo a la vez.
  - `derivacion_foto`: jsonb inmutable, solo con las claves de la deuda.
  - `gestion` y `gestion_anulacion`, portadas de Aclade `0014` (241-421): solo se agregan filas. La promesa lleva sus checks. Hay `autor_tipo`, y el canal suma `carta_documento` y `derivacion`. El adjunto va con clave atada al barrio y sha256, y es obligatorio para la carta documento y la nota.
  - `app.buscar_estudio_exacto`: correo o CUIT **exacto**; devuelve solo id y nombre y deja traza en `estudio_busqueda`.
  - `app.administraciones_administradas`.
  - RLS con la forma de `0018`.
- **Servicios** (`packages/data/src/servicios/mora.ts`):
  - `moraDeLaAdministracion` (toda la administración o un barrio), `derivar` (en lote, en una transacción, con la foto), `retirar`.
  - Estudios: `buscarEstudio`, `agregarEstudio`, `vincularEstudio`, `editarVinculo`, `bajaEstudio`.
  - Criterio y barrio: `guardarCriterioAdministracion`, `moraDelBarrio`, `guardarMoraBarrio`, `cambiarEstudioDelBarrio`.
  - El estado de la promesa (pendiente, vencida o cumplida) se resuelve con lo imputado, con la cuenta de Aclade.
  - Dominio puro en `packages/shared/src/mora.ts`: criterio efectivo y propuesta, situación, promesa, CSV, el filtro del aviso y los esquemas.
- **Pantallas:**
  - «Mora» en el barrio, separada de «Cobros».
  - «Mora · todos los barrios» debajo del separador: cifras, filtros, barra fija y diálogo de derivar agrupado por barrio, que solo ofrece los estudios de cada barrio con el de por defecto elegido.
  - Configuración general › Estudios jurídicos: alta o vínculo por correo o CUIT, edición, baja y el criterio general.
  - Configuración del barrio › Mora y estudios.
  - El CSV de mora, con la neutralización de fórmulas de Aclade.
  - El tono `derivada` (lila) en `chip.tsx`, con tokens claros y oscuros medidos contra AA.
- **Seed** (idempotente, verificado con el test de volumen):
  - Estudio Jurídico Demo en Los Aromos (por defecto) y Las Cortaderas.
  - Estudio Ejemplo Asociados en Los Espinillos (por defecto) y Los Aromos (Los Aromos tiene los dos).
  - Tres derivaciones vigentes (Los Aromos Mza 25 · Lote 10, Las Cortaderas Mza J · Lote 18, Los Espinillos Mza 1 · Lote 3) y una retirada por «Error al derivar» (Los Aromos Mza 8 · Lote 21).
  - Gestiones de los dos autores; una promesa vencida (Mza 25 · Lote 10), una pendiente (Mza 9 · Lote 24), una anulada y debajo del monto mínimo (Mza 11 · Lote 2).
  - **Criterios bajos a propósito**: la demo tiene pocos meses emitidos y nadie debe más de dos. La administración usa «más de 1 mes y $ 200.000» y Los Aromos el suyo, «más de 0 meses y $ 250.000».

**Revisiones** (dba-data, security-engineer, legal-ph, ux-designer) **y lo que se cambió por ellas:**
- **security-engineer (bloqueante, corregido):** una administración podía renombrar un estudio para todas. Ahora el nombre es por vínculo y la cuenta no la edita nadie.
- **security-engineer (corregido):**
  - El operador podía inventar o anular el renglón «Derivación»: ahora lo escribe un trigger de `derivacion` y no se anula.
  - La clave del adjunto quedó atada al barrio.
  - La fecha de la gestión, quién la cargó y la fecha de la foto las fija la base.
  - La foto solo admite las claves de la deuda.
  - La búsqueda la hace solo quien administra, busca el correo solo en vínculos activos y deja traza.
- **dba-data (corregido):**
  - El check de la promesa con canal `derivacion`.
  - El candado contra la carrera.
  - Índices de las FK `barrio_id`.
  - La FK del renglón de derivación atada a la unidad.
  - `administraciones_administradas` por conjunto.
  - La última gestión, buscada por unidad con su índice.
  - Grants por columna sin las que pisa un trigger.
- **legal-ph (corregido):**
  - El filtro del aviso suma acción judicial o vía ejecutiva, inhibición, restringir el uso de lo común y difundir la deuda.
  - El motivo «Criterio de mora cumplido» va sin «sin respuesta».
  - El retiro por venta dice «(la deuda sigue a la unidad)».
  - El aviso base habla de «la normativa aplicable y el reglamento o estatuto del barrio».
  - El rótulo y la nota del pacto son los de legal-ph, y «Qué sigue igual» no dice «expensa».
- **ux-designer (corregido):**
  - «E-b» ya no aparece en ningún texto visible.
  - El criterio de cada barrio se pliega en «Ver el criterio de cada barrio»; en el barrio va en la bajada.
  - «Con algún mes vencido» en vez de «más de 0 meses», y «más de 1 mes» en singular.
  - «Hacer por defecto» va dentro de la tarjeta de su estudio.
  - Las acciones del diálogo quedan fijas abajo.
  - El barrio sin estudio puede sacar sus unidades desde el diálogo.
  - «Retirada del estudio» como última gestión de una unidad retirada.
  - Textos más cortos en «Intimación previa».
- **code-reviewer (corregido):**
  - El diálogo de derivar conserva el motivo y la nota si rechaza.
  - Un estudio vacío bloquea la derivación.
  - El «Listo:» no se pierde al derivar todas.
  - Derivar revalida las pantallas de estudios.
  - Sin `localeCompare` (orden natural, «Mza 2» antes que «Mza 10»).
  - Las cifras se cuentan en un solo lugar.
  - Una derivada con promesa vencida lleva los dos chips.
  - El CSV lee el filtro igual que la pantalla.

**Decisiones tomadas sin el titular:**
1. **El nombre del estudio es por administración** (la seguridad lo exige). La cuenta conserva el nombre de alta; en E-b lo edita el estudio.
2. **La figura se muestra y no se edita en «Mora y estudios»:** se fija al dar de alta el barrio y otras reglas dependen de ella. La maqueta la mostraba como selector.
3. **El pacto es la columna que ya existía** (`barrio.pacto_ejecutividad`), no una nueva.
4. **«Para derivar» = más de N meses vencidos y una deuda (capital vencido más interés a hoy) de al menos el monto mínimo.** Una promesa pendiente frena la propuesta; una vencida no. Derivar sin cumplir el criterio se puede a mano, pero una unidad sin deuda vencida no se deriva.
5. **Sin «En plan de pagos»:** el sistema no tiene planes de pago.
6. **El diálogo no promete correos:** dice que llegan con E-b. «Qué ve el estudio» describe lo que va a pasar cuando el estudio entre (E-b).
7. **Sumar un estudio al barrio no lo deja por defecto.** Con uno solo y ninguno por defecto, el diálogo lo preselecciona; con varios, obliga a elegir.
8. **El adjunto obligatorio va para canal `carta_documento` y `nota`** (la «nota firmada» de la maqueta).
9. **Las gestiones del estudio del seed** se escriben con un usuario inventado (`…0f1`): todavía no hay usuarios de estudio.

**Para E-a2:** la ficha (pantalla 3), registrar y anular con adjunto (subida al almacenamiento con sha256), el diálogo de retirar (el servicio `retirar` ya está), los tests de la promesa con pagos reales, el plazo máximo de la promesa y el doble clic (Aclade los valida en `registrar_gestion`).

**Pendientes:**
- El CSV de mora no deja traza de la bajada (la de `0051` es del libro de movimientos): decidir con security-engineer.
- legal-ph pide cargar en `knowledge/` la Ley 25.326, CCyC 886 y siguientes y 900 y siguientes, y los campos `reglamento_inscripto`, `adecuado_art_2075` y `tiene_espacios_comunes_exclusivos` en la pantalla, antes de sugerir una vía de cobro. Todo `knowledge/cordoba` está en borrador: validar con profesional matriculado.
- El renglón «Última gestión» de una unidad retirada muestra la derivación (es su última gestión).

---

## 2026-11-16 — Encargo 16c (PR 1): la boleta nueva

Rama `feat/boleta-nueva`, desde `main` (`8375cdc`). PR #49 contra `main`, sin merge. Sin migraciones. Maqueta aprobada: `boleta-nueva.html`. El PR 2 del encargo (presupuesto y resultado del mes) fue el #48, ya en `main`: esta rama trajo `main` con un merge y el conflicto, solo de texto en `HANDOFF.md`, `CHANGELOG.md`, Novedades y la guía de prueba, se resolvió dejando las dos entradas.

**Lo que NO cambió:** ningún importe. La vista `boleta/1` sigue siendo `boleta/1` y todo lo ya emitido se sigue leyendo. Ningún test existente cambió un importe.

**Qué quedó:**
- **`packages/documentos/src/plantillas/boleta.ts`, portada desde la maqueta** (se reescribió entera: un mock aprobado se porta, no se parchea). Una hoja A4 **sin talón troquelado**, en este orden: cabecera con el logo o las iniciales, el nombre, el CUIT y el domicilio del barrio, y la denominación con el mes; la línea del emisor con el comprobante; el recuadro de la unidad (unidad, titular, N.º de acción, coeficiente); el bloque grande «Total a pagar / Vence el» con el 2.º vencimiento y «Se puede pagar hasta el»; los conceptos del mes; el aviso «sin bonificación» cuando corresponde; la deuda de meses anteriores aparte, mes por mes, con la barra roja y su total; «Cómo pagar» con el código y el QR como se arman hoy; y el pie. Sigue siendo una sola plantilla para el PDF, el correo y la web.
- **Con «solo el mes»** el bloque grande cobra el mes y la deuda va aparte, «no incluida en este cupón». **Con «el mes más la deuda» o sin modo de cupón**, el bloque cobra el total y la tabla queda como detalle, «incluida en el total a pagar».
- **Dos campos opcionales nuevos en la vista**: `unidad.numeroAccion` (`unidad_funcional.numero_accion`) y `barrio.cuit` (`barrio.cuit`, con guiones). La plantilla los imprime cuando vienen y, cuando no, no deja casillero, rótulo ni renglón vacío.
- **Seed:** Los Talas tiene un CUIT inventado (`30-71234567-1`, con dígito verificador válido). Los demás barrios no tienen, para que se vea que se omite.

**La regla de versión que se aplicó: quedan en `boleta/1`.** El esquema (`packages/shared/src/documentos/vista-boleta.ts`) admite una sola ampliación sin subir la versión: un campo **opcional con `.nullable().default(null)`**. Una vista `boleta/1` ya emitida y congelada (`documento_liquidacion.vista`) no trae el campo, el lector lo completa con `null` y sigue validando igual; la plantilla, con `null`, no lo imprime. Es el mismo patrón de `periodo.fechaCorte` (encargo 15) y de `cupon` / `deudaAnterior` (encargo 16). `boleta/2` hubiera hecho falta si un campo existente cambiara de forma o de significado, o si uno nuevo fuera obligatorio: no es el caso. Hay un test que borra los dos campos de una vista de muestra y la vuelve a leer.

**Reglas de diseño que cambiaron (`boleta-diseno.test.ts`):**
1. **Tintas:** salen las de las píldoras de banda (`primary`, `info`, `morosidad`); entran `danger`/`dangerSubtle` (deuda y bonificación perdida) y `success`/`successSubtle` (descuentos y bonificación aplicada). El acento del barrio entra inline como `--acento` y el CSS solo nombra `var(--acento)`: filete, sello, monto, títulos y el recuadro del pago.
2. **Celdas del pago:** `pago-total`/`pago-vence`; la fecha de vencimiento va en `printMinLegibleTitular` (14 pt), el piso de la capa sin zoom (la maqueta usa ~10 pt).
3. **Bandas:** dejan de ser píldoras con tres lugares fijos; bonificación, vista previa e interés pendiente salen como avisos con glifo y tinta por tono. «Al día» y «saldo anterior» los dice la tabla de deuda, con su cifra.
4. **Sin troquel:** la hoja no dibuja troquel, talón, tijera ni línea cortada, aunque el medio de cobro los declare. El QR va al costado y el código de barras en su renglón.
5. **Cabecera:** sin la franja a sangre; alto fijo de 14 mm cerrado con el filete del acento. La composición del gasto mantiene su tope de 56 mm y su guarda.
6. **Rótulos:** «Detalle del período» pasa a «Conceptos de <mes>»; las instrucciones del medio de cobro se imprimen y el talón nunca; el título del documento es la denominación con el mes.
7. **Sin la tarjeta de evolución** (la maqueta no la tiene); queda «Va adjunta la liquidación de…», en el pie. El pie sigue al contenido en vez de anclarse al fondo.
8. **Reglas nuevas:** con «solo el mes» la deuda no suma al bloque grande y con «el mes más la deuda» sí; «Interés al dd/mm/aaaa»; nunca se promete el cupón de deuda; con «solo el mes» y al día, «No registra deuda de meses anteriores»; fechas con año; el aviso «sin bonificación» sale solo cuando corresponde; **G-8**: si un concepto supera `LARGO_CONCEPTO_CON_BARRAS`, se cae la columna de barras y nunca el nombre; y el N.º de acción y el CUIT del barrio, solo si vienen.

**Decisiones tomadas sin el titular:**
1. **No se imprime «Cada mes adeudado se paga con su propio cupón… Pedilo a la administración»** (decisión del encargo 16): promete el cupón de deuda, que no existe.
2. **La composición del gasto se imprime en un barrio que prorratea**, aunque la maqueta (de cuota fija) no la tiene: sin ella el importe del mes no se explica con su origen (regla 4).
3. **Sin `$` en las columnas de importes:** la cifra se imprime idéntica a la del modelo.
4. **El saldo y el interés nunca se omiten** (doc 07 §B): con «solo el mes» y al día se dice en un renglón.
5. **Las leyendas legales van en el pie**, en un párrafo: en un bloque propio no entraba la hoja de un barrio que prorratea.
6. **Con «el mes más la deuda», la celda «Total» de la fila «Total adeudado» va vacía:** la vista no trae esa cifra suelta y la plantilla no suma dinero.
7. **Los colores son el acento de cada barrio**, no el teal fijo de la maqueta; el fondo del recuadro y de «Cómo pagar» es gris de papel.
8. **El CUIT del barrio va antes del domicilio, en el mismo renglón** («CUIT 30-71234567-1 · Ruta…»), como la maqueta.
9. **El seed le da CUIT solo a Los Talas**, para que la demo muestre las dos cosas: con y sin.

**Fuera de este PR (no se hizo):** el horario de consultas, el motivo y la fecha de la bonificación perdida, y el detalle «$ X por unidad».

**Verificación:** las 2.154 boletas de los períodos emitidos de Los Espinillos (09 y 10), Los Talas, Los Aromos, El Algarrobal, Las Cortaderas, Las Tipas y Los Ceibos salen en una página; las 175 de Los Talas con N.º de acción lo imprimen, y las 700 de Los Talas, el CUIT del barrio. Los Quebrachos no se genera: falla antes de la plantilla («el período no tiene fijada la versión de coeficientes»), un dato del seed que no es de este cambio.

**Pendientes:**
- **Margen chico en el peor caso:** en Los Aromos (prorrateo, código de barras y deuda) quedan 1 a 3 mm. Si un barrio suma además más cargos y varios meses de deuda, la guarda de desbordes frena la emisión: no corta nada en silencio, pero falla.
- La siembra pone como corte de la mora el día de la siembra, así que en un mes emitido el 01/10 se lee «Interés al 16/11/2026».
- Ningún barrio de la demo cobra «el mes más la deuda»; ese caso se ve en Los Aromos, que no cargó «Cómo se devenga» y cobra el total.
- Los Quebrachos: el período histórico sin versión de coeficientes no arma vistas (de antes).

---

## 2026-11-16 — Encargo 16c (PR 2): presupuesto del mes, gastos contra presupuesto y resultado del mes

Rama `feat/presupuesto-del-mes`, desde `main` (`8375cdc`). PR #48 contra `main`, sin merge. Migración `0090`, solo DDL. Maqueta aprobada: `devengado-conceptos.html`, pantallas 3, 6 y 7. **El PR 1 del encargo (la boleta nueva, rama `feat/boleta-nueva`) quedó frenado sin commit**: la maqueta muestra el N.º de acción y el CUIT del barrio, que `boleta/1` no expone (motivo para frenar del titular).

**Lo que NO cambió:** nada que calcule plata. El presupuesto no entra al cupón: ninguna FK desde `liquidacion` ni desde nada que liquide. No se tocó la imputación, la mora, el interés, `importe_exigible` ni `calcularLiquidacion`, y ningún test existente cambió un importe.

**Qué quedó:**
- **`0090_presupuesto_del_mes`:** `presupuesto_rubro` (un importe por período y por rubro; el rubro es el catálogo `concepto`, el mismo de los gastos; único por período y rubro) y `presupuesto_margen` (uno por período). FK compuestas con `barrio_id`, RLS habilitada y forzada, lectura por `readable_tenant_ids`, escritura solo de la administración. El trigger `app.presupuesto_antes` pone quién y cuándo, y solo deja escribir mientras el mes se prepara (emitido, el presupuesto queda como se cargó) y en un mes `mensual`.
- **Servicio `packages/data/src/servicios/presupuesto.ts`:** `presupuestoDelMes`, `guardarPresupuesto` (deja el presupuesto exactamente como viene), `copiarPresupuestoDelMesAnterior`, `gastosContraPresupuesto`, `rubrosExcedidos` y `resultadoDelMes`. Lo puro (esquemas, «cubre el presupuesto», el avance) en `@admin-barrios/shared/presupuesto`.
- **Aviso de rubro excedido** en `avisosDelMes`, con `clase: "presupuesto"`: «<Rubro> se pasó $ X del presupuesto», con el último gasto positivo del rubro. Se ve en el Resumen también en un mes emitido (solo los avisos que siguen valiendo después de emitir: `avisosDeUnMesEmitido`) y en «Liquidación actual».
- **«Usar este importe»** graba con `definirCuotaFijaAction`, la misma acción de Configuración → Cuota (a donde manda «Cómo se devenga» el importe del mes), con su misma confirmación (`PedidoDeConfirmacion`). No hay un camino nuevo para escribir el importe. `rigeDesde` es el mes; `forma`, `importe` (por unidad) o `total` (total del mes, si el barrio reparte por coeficiente).
- **Pantallas:** pestaña «Presupuesto» (después de Resumen), el cuadro «Gastos contra presupuesto» arriba de la lista de «Gastos y pagos», y la pestaña «Resultado» (última, solo en un mes emitido o enviado, en solo lectura). Piezas nuevas en `packages/ui/src/presupuesto.tsx` y `packages/ui/src/cliente/importe-en-celda.tsx`.
- **Seed:** Los Espinillos tiene cinco rubros (`concepto`), gastos de octubre ($ 8.215.000, con los honorarios por una orden de pago pagada el 20) y de noviembre, y el presupuesto de noviembre ($ 8.400.000 + $ 600.000 de margen = $ 9.000.000) con Mantenimiento pasado $ 270.000 por «Reparación de la bomba del lago».

**Las definiciones de cada número del resultado (`resultadoDelMes`):**
- **Devengado:** la suma, en las liquidaciones del mes, de `total − saldo_anterior − coalesce(interes_mora, 0)`. Es la suma de sus líneas (cuota o prorrateo, cargos y descuentos): lo que el mes pidió, sin la deuda arrastrada ni el interés de otros meses. Con «solo el mes» es exactamente `importe_cupon`; con «el mes más la deuda» o sin modo de cupón, `importe_cupon` (o `total`) incluiría la deuda, y por eso no se usa.
- **Gastado:** la suma de `gasto_periodo.monto` del período, con los ajustes negativos (anulación de una orden de un mes emitido) restando.
- **Cobrado:** la suma de `pago.monto` del barrio, no anulados, con `fecha` en el mes, **sin el saldo a favor de la activación** (`origen = 'activacion'`), que no es plata que entró.
- **Pagado:** la suma de `orden_pago.monto` en estado `pagada` con `pagada_at` en el mes, en la hora del barrio.
- **Falta cobrar:** la suma del capital pendiente hoy (`app.capitales_pendientes`) de las liquidaciones del mes, y cuántas unidades lo deben. Sin interés.
- **Sobrante del mes:** solo texto, con cobrado − pagado. Sin los tres botones (llegan con la Etapa 5.1).

**Decisiones tomadas sin el titular:**
1. **Dos tablas y no una**: el margen es del mes, no de un rubro, y guardarlo como un rubro sin concepto ensuciaba la FK.
2. **Total a pedir = gasto esperado + margen.** El panel propone el importe que lo cubre (por unidad, redondeado hacia arriba al centavo) y dice si el importe escrito cubre o no.
3. **El presupuesto lo carga solo la administración** (admin_barrio y admin_plataforma), como «Cómo se devenga» y la cuota. El operador lo ve.
4. **«Copiar del mes anterior»** copia el presupuesto del mes anterior con su margen; si no tuvo, lo gastado en cada rubro (solo lo positivo, sin margen). Solo sobre un presupuesto vacío: no pisa.
5. **Sin presupuesto cargado, la pestaña sugiere los rubros que tuvieron gasto el mes anterior**, vacíos.
6. **«Gastado en <mes anterior>» de la fila «Gasto esperado» suma solo los rubros que se listan.**
7. **El aviso del rubro excedido cuenta el último gasto positivo** del rubro (un ajuste negativo no explica un exceso) y dice quién lo cargó solo si viene de una orden de pago: `gasto_periodo` no guarda autor.
8. **En el cuadro de gastos, el total compara solo los rubros presupuestados**; lo gastado fuera del presupuesto se lista con «Fuera del presupuesto».
9. **Avance redondeado al entero** (91,67 % → 92 %).
10. **Cobrado no cuenta el saldo a favor de la activación.**
11. **En un mes emitido el Resumen y «Liquidación actual» muestran solo los avisos que siguen valiendo** (los de gastos); los de «antes de emitir» (órdenes sin aprobar, sin vencimiento) no.
12. **«Falta cobrar» se muestra como un número con su rótulo**, no como «Devengado − Cobrado» (la maqueta lo restaba; la definición pedida es el capital pendiente hoy).
13. **Orden de pestañas:** Resumen · Presupuesto · Gastos y pagos · Conceptos del mes · Boletas · Envío · Resultado. No se reordenó lo que ya existía.

**Tests:** `packages/data/test/presupuesto.test.ts` (9, contra Postgres): cada número al centavo sobre un caso armado a mano (dos meses, pagos dentro y fuera del mes, uno anulado, una orden pagada en el mes y otra anulada después de emitir, con su ajuste negativo), permisos, RLS y que un mes emitido no se edita. Se vieron fallar cambiando el devengado por `sum(total)` y contando el ajuste negativo como último gasto. `presupuesto_rubro` y `presupuesto_margen` entraron a `TABLAS_DE_BARRIO` de `rls-lectura-por-rol.test.ts`. Más los de `apps/web` (textos y acciones).

**Pendientes:**
- **El PR 1 (boleta nueva)** espera la decisión del titular sobre el N.º de acción y el CUIT del barrio en `boleta/1`.
- La cuota del barrio y el presupuesto no se avisan entre sí: si después de «Usar este importe» se cambia el presupuesto, el panel vuelve a decir si cubre o no, pero no hay un aviso en el Resumen.
- El cuadro de gastos y el aviso usan el mismo criterio, pero el aviso se calcula aparte (`rubrosExcedidos`).
- **Gate local:** typecheck, unit, db, build y tokens (cifras en el PR). Las tres pantallas se miraron en el navegador con el seed.

---

## 2026-11-16 — Encargo 17b: correcciones del ensayo del titular de los encargos 15 a 17

Rama `fix/ensayo-15-17`, desde `main` (`13b9dea`). PR #47 contra `main`, sin merge. Una migración, `0089`, solo DDL. El titular probó en pantalla lo ya mergeado y salieron fallas de uso y retoques. **Ninguno cambia cómo se calcula la plata**: no se tocó la imputación, la mora, `importe_exigible`, `calcularLiquidacion` ni la vista `boleta/1`, y ningún test existente cambió un importe.

**Qué quedó:**
- **Un solo lector de fechas y meses de planilla** (`packages/shared/src/fechas-de-planilla.ts`): `leerFechaDePlanilla` y `leerMesDePlanilla`. Lo usan la planilla de deuda (mes y vencimiento) y la de usos (fecha); `conceptos.ts` y `activacion.ts` lo reexportan. El mes acepta `mm/aaaa`, `m/aaaa`, `aaaa-mm`, el mes abreviado o entero en castellano con año de 2 o 4 cifras («ago-26», «sept-26», «sep-2026», «agosto 2026») y una celda de fecha de Excel (fecha completa o número de serie: se toma el mes). La fecha acepta `dd/mm/aaaa`, `dd/mm/aa`, la fecha completa con o sin hora y el número de serie. `08/26` se sigue rechazando (¿agosto de 2026 o el 8 del mes 26?). **Sigue sin haber un segundo lector de archivos**: esto lee el texto de la celda.
- **Archivos de prueba guardados por Excel de verdad** (`apps/web/src/servidor/planilla/fixtures/`): Excel 16 en castellano, es-AR. `deuda-excel` y `usos-excel`, cada uno como `.xlsx`, `.csv` (Windows-1252, `;`) y `-utf8.csv` (con BOM). `excel.test.ts` afirma que los tres se leen igual. Tienen los metadatos de autor vacíos.
- **Un solo campo de importe**: el control es `EntradaDeImporte` (`packages/ui/src/cliente/entrada-de-importe.tsx`) y la lógica está en `packages/shared/src/dinero.ts` (`reescribirImporte`, `tipearEnImporte`, `importeAlSalir`, `importeAlEntrar`, `importeInicial`), con `dinero-campo.test.ts`. `CampoMonto` (`apps/web/src/componentes/formulario.tsx`) quedó como envoltorio fino: el rótulo, la ayuda y el error los sigue poniendo el armazón de formularios. Al salir muestra miles y coma y completa «,00»; el punto del teclado escribe la coma; «250.000» es doscientos cincuenta mil; al volver a entrar se sacan los ceros que completó la salida («1.234,50» se edita como «1.234,5»). Reemplazó a todos los campos de importe; los dos de «Cómo se devenga» (valor y tope de la bonificación) eran `CampoTexto` y pasaron a este. **La planilla de deuda sigue rechazando «125.000»** (`leerImporteDePlanilla` no se tocó).
- **Lo que viaja es lo que se ve** (`code-reviewer`, A1; ya pasaba en `main`): en cada render React reescribía el `defaultValue` del campo oculto, y en un `hidden` eso es su valor, así que cualquier redibujado (cambiar la fecha después de escribir el monto) devolvía el oculto a su valor inicial y se guardaba el importe anterior, o ninguno, sin error. Ahora el oculto se reescribe desde el visible después de cada render y, al armar el envío (`formdata`), el valor se toma del visible. Verificado en el navegador.
- **El error de Envío** («Connection terminated due to connection timeout» en `buscarUsuarioDemo`). **Causa**, reproducida con un script: el corte de 5 s de `pg` para abrir una conexión se dispara si el hilo de Node queda ocupado más de 5 s con una conexión a medio abrir, aunque la base ya haya contestado. En `pnpm dev` pasa cada vez que Next compila una pantalla por primera vez (Envío: 7 s). Y como el pool cerraba las conexiones ociosas a los 10 s (default de `pg`), cada refresco automático de Envío abría conexiones nuevas. **Corrección:** `idleTimeoutMillis` de 60 s en `crearPoolRequest` (`packages/data/src/client.ts`); en `apps/web/src/servidor/db.ts`, corte de 30 s solo con `entorno === "local"` y un reintento de la consulta de identidad ante ese error (es una lectura). Fuera de local siguen los 5 s.
- **Estado de cuenta, «Movimientos»** (`estadoDeCuenta`, `packages/data/src/servicios/cobros.ts`): dentro de un mismo día, primero los débitos y después los créditos, y el saldo de cada fila se acumula en ese orden con una ventana en la consulta. La vista `app.v_estado_cuenta_uf` no se tocó. Es el único lector de ese saldo.
- **Tablero de un barrio ya activado:** enlace «Deuda anterior a la activación» a `/[barrio]/tablero/activacion/verificar`, que en ese estado es de solo lectura (sin comparar, sin cambiar la tasa, sin activar) y explica cómo se corrige con un ajuste. Sale solo si el barrio pasó por la activación.
- **Retoques:** diálogos «Ver quién» y «Ver» más anchos (`DialogoDeDetalle` con `ancho="ancho"`) y la unidad sin corte; cada excepción dice qué hace y qué pasa al sacarla (`boletas/textos.ts`); `CampoDeArchivo` en `packages/ui` muestra el nombre del archivo elegido; historial de valores por concepto (`historialDeValoresDeConceptos` en `conceptos-boleta.ts` y la pantalla); «Volver al padrón» en la ficha; pestañas del mes más grandes (`packages/ui/src/mes.tsx`).
- **El documento del titular sin el tipo pegado:** guardado ya estaba bien (solo dígitos; ningún camino de escritura guardaba el tipo). El «DNI » lo pegaban tres lectores de `padron-edicion.ts` (lista, ficha y «Padrón a una fecha»), que ahora usan `documentoGuardadoComoDato` (`packages/shared/src/cuentas.ts`). `documentoLegible` queda para las frases de error.
- **CUIT informativo del titular** (`0089`): `obligado.cuit_informativo`, opcional, sin unicidad, validado con el dígito verificador. No es `cuit_cuil`, que es de identidad (única por barrio, decide «es la misma persona» al importar). Viaja por el alta de unidad, «Cambiar titular», «Editar» (`cuitsInformativos`), la planilla del padrón (columna `cuit`, la última) y «Padrón a una fecha» (columna `cuit`, la última).
- **Seed:** el operador y la contadora tienen la membresía sobre el estudio y ven los ocho barrios demo; Ana Ledesma (Los Ceibos, Mza 1 · Lote 4) trae un CUIT informativo.
- **Docker:** volúmenes anónimos de `packages/ui/node_modules` y `packages/notificaciones/node_modules` en `docker-compose.yml`. Con eso solo no levantaba: `Dockerfile.dev` no copiaba el `package.json` de esos dos paquetes antes de `pnpm install`, así que sus volúmenes nacían vacíos y `pnpm dev` quería reinstalar al arrancar y abortaba por no tener terminal. Se sumaron las dos líneas `COPY` y `pnpm_config_confirm_modules_purge=false` (pnpm 11 ya no lee la variable `npm_config_*`).

**Migración:**
- **`0089_cuit_informativo_del_titular`:** solo DDL. La columna `obligado.cuit_informativo`, un check de 11 dígitos, otro que impide tenerlo junto con `cuit_cuil`, y el comentario.

**Decisiones tomadas sin el titular:**
1. **El CUIT informativo de una persona ya registrada no se pisa en un alta, un cambio de titular ni una importación** (`coalesce`): el dato cambia en las fichas de todas sus unidades y ahí no queda evento. Se cambia desde «Editar», que sí lo registra (panel de seguridad, M2).
2. **Si el documento de identidad ya es un CUIT, no lleva informativo:** el mismo número se ignora y uno distinto se rechaza, sin nombrar el número en el mensaje (va al log).
3. **Un número suelto se lee como fecha de Excel solo si es entero y cae entre 2000 y 2100** (serie 36526 a 73415). Con decimales es más probable un importe en la columna equivocada, y «082026» no es un número de serie.
4. **De una celda de fecha en la columna del mes se toma el mes, sea el día que sea**, como pidió el titular. El `code-reviewer` advirtió un caso: tipear «ago-25» queriendo decir agosto de 2025 lo guarda Excel como 25 de agosto del año en curso, y se lee como agosto de este año. Lo que se lee es lo que Excel guardó.
5. **El «Código para soporte» sale en `desconocido` y en tres errores que son del sistema o de su configuración** (`subida_no_configurada`, `aplicacion_huerfana`, `registro_inmutable`): tampoco se arreglan corrigiendo un dato.
6. **Los textos de «Ver quién» salen de si la unidad está al día y no del tipo de excepción**, porque una unidad con «Dársela igual» puede haber pagado después. Hay dos textos más para ese caso («Se la damos por excepción; ahora está al día» y el inverso) y el pasado después de emitir.
7. **En «Editar», el campo se llama «CUIT de <nombre>»** y no se le ofrece a quien se identifica con CUIT. El rótulo es «CUIT» y no «CUIT (opcional)» porque el armazón ya agrega «opcional».
8. **En «Padrón a una fecha» y en la planilla, `cuit` va al final**, para no correr las columnas que ya existen.
9. **El tope de columnas del lector de XLSX pasó de 20 a 30**: la planilla del padrón ya tiene 20 propias, y con el tope justo una columna de más de la persona dejaba afuera la última sin avisar.
10. **«Importe a cargar cada vez» (la multa) no muestra tabla de historial**: dice que no tiene valores.
11. **Los archivos de prueba se guardaron con Excel por automatización**, no a mano; el `.xlsx` se volvió a guardar una vez para vaciar el autor.
12. **`docs/demo/deuda-de-ejemplo.csv` no está en este PR:** tiene cambios locales del titular, de su ensayo.

**Riesgo aceptado del campo de importe:** como el punto es a la vez decimal y de miles, **tipear `1234.505` con el punto da `1.234.505`**: al tercer dígito después del punto, la coma provisoria pasa a ser punto de miles (es lo mismo que hace que «250.000» sea doscientos cincuenta mil). Se ve en el campo mientras se escribe. Con la tecla coma no pasa: el tercer decimal se descarta. Dos comportamientos que ya eran así y se dejaron, cada uno con su test: pegar `1234.56` se lee `123.456`, y el signo menos tipeado se pierde.

**Tests:** nuevos `fechas-de-planilla.test.ts`, `dinero-campo.test.ts`, `excel.test.ts`, `soporte.test.ts`, `ya-activado.test.ts`, `acciones/padron.test.ts`, `conceptos-historial.test.ts` y `encargo-17b-titular.test.ts`, y un caso en `estado-cuenta.test.ts` (el orden dentro del día). **Existentes que se ajustaron, ninguno por un importe:** `vencimientos-y-padron.test.ts` (`COLUMNAS_PADRON` pasa de 19 a 20 y la última es `cuit`), `padron.test.ts` (fixtures con `cuitInformativo`), `encargo-15.test.ts` (el encabezado de «Padrón a una fecha» suma `cuit` y «DNI 27222222» pasa a «27222222»), `activacion.test.ts` («agosto 2026» ahora es un mes válido) y `route.test.ts` (fixture).

**Revisiones:**
- `security-engineer`: sin bloqueantes ni altos. Se tomaron: `importeInicial` con un número sin los dos decimales (M1), el CUIT informativo que no se pisa (M2), el número de serie sin decimales (M3), el número de CUIT fuera del mensaje de error (B1), los tres errores del sistema con código de soporte (B3) y el autor de los `.xlsx` (B5).
- `code-reviewer`: dos altos, los dos corregidos: el importe que se perdía al redibujarse la pantalla (A1) y «Editar unidad» que fallaba en una unidad con un titular anterior, porque la página mandaba también a los ex titulares (A2). Además: el rango del número de serie (M2), el tope de columnas (M3) y el estado de un valor que no llegó a regir.

**Pendientes:**
- **No hay tests con DOM en el repo** (ni jsdom ni happy-dom): el cableado del campo de importe con el navegador se verificó a mano. La guía de prueba tiene el paso.
- Sin tomar del `code-reviewer`: el título de la pestaña del navegador de «Deuda anterior a la activación» sigue diciendo «Verificar antes de activar»; `documentoComoDato` quedó sin uso fuera de su test; el historial de valores y la tabla de arriba usan un «hoy» distinto entre las 21 y las 24 de un día de traspaso (el historial usa la hora del barrio).
- Sin tomar del `security-engineer`: una edición con un formulario viejo puede borrar un CUIT que otra persona cargó después (queda en el historial); el historial de valores muestra el nombre de quien cargó a todo rol de gestión del barrio.
- «N.º de acción (opcional) opcional»: el rótulo duplicado en «Editar» y «Agregar unidad» viene del encargo 15 y no se tocó.
- El arrastrar y soltar sobre un campo de archivo se perdió con el componente nuevo.
- **Mientras corre `pnpm worker:dev` no se puede correr `pnpm test:db`**: el worker local toma los trabajos de los tests y fallan cinco.
- **Gate local:** typecheck, unit, db, build y tokens (cifras en el PR). `test:volumen` y `test:pdf` necesitan Chromium. Lo visto en pantalla y lo que no, en `docs/producto/guia-de-prueba.md` (sección del encargo 17b).

---

## 2026-11-14 — Encargo 17 (Etapa 1.4): activar un barrio que ya venía funcionando, con su deuda mes por mes

Rama `feat/activacion-del-barrio`, **desde `feat/conceptos-del-barrio`** (`2d309c2`), porque los PR #44 y #45 seguían abiertos. PR #46 **contra `feat/conceptos-del-barrio`**, sin merge: cuando se mergeen el #44 y el #45 hay que cambiarle la base a `main`. Migraciones `0085` a `0088`, solo DDL (ninguna modifica ni borra filas). Maqueta aprobada: pantallas 1 a 5. **Fuera de este encargo (no se hizo):** «Generar cupón de deuda» y el pase al estudio jurídico.

**Lo que NO cambió:** la fórmula de `importe_exigible`, `calcularLiquidacion`, la vista `boleta/1` (`packages/shared/src/documentos/vista-boleta.ts` no se tocó) y los importes esperados de los tests existentes. De la **mora** cambió una sola cosa (la tasa de la deuda anterior, abajo) y de la **imputación**, una sola (el orden del capital). El orden nuevo no cambió el resultado de ningún test existente.

**El diseño (opción A del encargo): la deuda anterior son «períodos históricos», no una tabla aparte.**
- **`barrio.activacion`** (`sin_activar` | `activo`, `0086` §1). La columna se agrega con default `activo` (los barrios que existen quedan activos, sin tocar filas) y después el default pasa a `sin_activar`. Un barrio que da de alta una persona nace sin activar, pida lo que pida. Con la activación se guardan `activado_at`, `activado_por`, `activacion_fecha` (el día, en la hora del barrio), `deuda_anterior_tasa`, `deuda_anterior_tasa_vigente` y `deuda_anterior_tasa_motivo`. `deuda_anterior_estado` (`cargada` | `sin_deuda` | NULL) dice si el paso 3 está resuelto.
- **Quién activa:** un `update` de `barrio` que valida y firma el trigger `app.barrio_activacion_antes`: solo `admin_barrio` / `admin_plataforma`, una sola vez, con el primer mes cargado, unidades en el padrón y la deuda anterior resuelta. La firma y la tasa vigente las pone la base; a `app_request` solo se le concede `update` de `activacion`, `deuda_anterior_tasa` y `deuda_anterior_tasa_motivo`. Queda en `padron_evento` (`configuracion_barrio`), escrito por el trigger `app.barrio_activacion_evento`.
- **Un barrio sin activar no emite** (`app.validar_emision` v7, `0087`, copiada entera de `0084`) **ni registra cobros** (`app.pago_antes`, ver Revisiones).
- **`periodo_expensa.origen`** (`mensual` | `historico`). Un período histórico es anterior a `barrio.primer_periodo`, nace y queda `emitida`, no tiene coeficientes, gastos, boleta ni comprobante.
- **`liquidacion.vencimiento`**: solo en lo histórico. Una liquidación por unidad, mes y vencimiento (un mes puede traer la expensa con un vencimiento y una extraordinaria con otro). El índice único `uq_liquidacion_periodo_uf` pasó a ser parcial (`where vencimiento is null`: lo mensual, igual que siempre) y se sumó `uq_liquidacion_historica`. Todo lo que mira cuándo vence una deuda lee `coalesce(l.vencimiento, pe.primer_vencimiento)`: `deuda.ts` (las tres consultas), `cobros.ts` (deuda vencida), `devengado.ts` (quién está al día), `app.interes_devengado_antes` (copiada de `0064`), `app.resolver_imputacion`.
- **La línea:** `item_liquidacion.clase_item = 'historico'` (`0085`, valor de enum en su propia migración), una por concepto. El concepto tiene que existir en el catálogo del barrio: un gasto que se reparte (`concepto`) o un cargo (`concepto_boleta`, columna nueva `item_liquidacion.concepto_boleta_id`). Origen del saldo `sin_movimientos`, así `importe_exigible = total` sin tocar la fórmula.
- **La única puerta: `app.cargar_deuda_historica(barrio, deudas, a_favor, archivo)`**, `security definer`, dueño `app_job`, solo de la administración. Valida todo de nuevo, inserta los períodos en borrador y los pasa a emitida (así `app.saldo_uf_por_emision` debita la cuenta corriente y `app.validar_emision` los verifica), y deja el evento en el historial. Entra entera o no entra. Los triggers de guarda (`app.periodo_historico_antes`, `app.liquidacion_historica_antes`, la rama `activacion` de `app.pago_antes`) no son `security definer` y distinguen quién ejecuta con `current_user = 'app_job'`: un período histórico, una liquidación con vencimiento propio o un pago de origen `activacion` no se escriben a mano, ni siquiera la administración.
- **`app.saldo_uf_por_emision`** (copiada de `0060`) suma por unidad antes del `on conflict`: un mes histórico puede traer dos liquidaciones de la misma unidad. Para lo mensual es la misma cifra.
- **`app.v_estado_cuenta_uf`** (copiada de `0068`) fecha lo histórico por su vencimiento.
- **Lectores de períodos:** todo lo que lista o cuenta «los meses del barrio» filtra `origen = 'mensual'`: `periodos.ts` (lista), `padron-edicion.ts` (último emitido, borrador, modelo, choque de coeficientes), `circuito-del-mes.ts` (el mes, los anteriores pendientes, el modelo), `devengado.ts` (último emitido), `barrios.ts` (modelo), `exportaciones.ts` (períodos del rango), `vista-boleta.ts` (la evolución de la expensa) y `trabajos.ts` (no se encolan documentos de un período histórico). Lo que mira **deuda** sí lo incluye, a propósito.

**La planilla de deuda** (`@admin-barrios/shared/activacion`, `leerPlanillaDeDeuda`): columnas `manzana`, `lote`, `mes` (mm/aaaa), `concepto`, `vencimiento`, `importe` (acepta «importe que falta pagar»). Un renglón negativo y sin mes es un saldo a favor. **No hay un segundo lector de planillas**: el archivo se lee con `filasDeXlsx` / `textoDeCsv` y el validador recibe las celdas como texto. Servicio `packages/data/src/servicios/activacion.ts`: `vistaPreviaDeDeudaAnterior` (no escribe; todos los errores por fila), `cargarDeudaAnterior`, `declararSinDeudaAnterior`, `verificacionDeDeudaAnterior`, `activarBarrio`, `estadoDeLaActivacion`, `deudaMesPorMesDeUnidad`. Errores que frenan: unidad fuera del padrón, concepto desconocido (o dos conceptos con el mismo nombre), vencimiento futuro, vencimiento anterior a su mes, mes que no es anterior al primero a devengar, renglón repetido, unidad con saldo inicial distinto de cero, unidad con deuda y saldo a favor a la vez.

**El saldo a favor entró** (no hizo falta tocar la imputación): es un `pago` de origen `activacion`, sin comprobante, sin imputar, firmado por quien subió la planilla. **Hoy nada lo imputa solo** (ver Pendientes): queda en la cuenta de la unidad, a la vista. No tiene recibo, no sale como ingreso en la exportación de movimientos y lo anula solo la administración.

**El interés de la deuda anterior** (`deuda.ts`, `vigenciasDeLaDeudaAnterior`; único cambio en la mora): un tramo de una liquidación histórica que arranca antes de `barrio.activacion_fecha` devenga hasta ese día inclusive con `barrio.deuda_anterior_tasa` —sola, sin gracia ni tolerancia— y desde el día siguiente con los parámetros normales del barrio. No se abrió la carga de parámetros hacia atrás: la tasa es un dato de la activación. Nada se registra al activar: el tramo se calcula cuando un pago o un corte lo cierra, como todo interés, y guarda con qué se calculó (`interes_devengado.parametros.deudaAnterior = {tasa, hasta}`). Antes de activar, la pantalla de verificación pasa la tasa que se está por elegir (`tasaDeLaDeudaAnterior`), que solo vale en un barrio sin activar.

**La imputación** (`0088`, `app.resolver_imputacion` copiada entera de `0062`): el capital se ordena por `(coalesce(l.vencimiento, pe.primer_vencimiento, <primer día del mes>), l.created_at, l.id)`. El tercer término es para un mes emitido sin vencimiento cargado: se ordena por su mes en vez de quedar al final.

**Volver a subir la planilla:** mientras el barrio no haya emitido un mes y no haya cobros ni intereses contra la deuda anterior, una carga nueva **descarta y reemplaza** (resta de `saldo_uf`, borra los períodos históricos en cascada, anula los saldos a favor con su motivo). Después no: se corrige con un ajuste registrado. **El ajuste de deuda anterior no existe como función propia**; la pantalla y el error dicen cómo se hace hoy: desde «Conceptos del mes» → «Aplicar un concepto», en el mes siguiente, un cargo si faltó deuda o un descuento si sobró, con el motivo.

**Saldo inicial afuera:** se sacó el campo de «Agregar unidad», de «Editar unidad» (el valor actual sigue viajando oculto para no pisarlo) y de la plantilla y la exportación del padrón (`columnasParaArmarElPadron`). La columna, el esquema y el servicio quedan. Saldo inicial y deuda histórica en la misma unidad: rechazado en los dos sentidos (la carga no acepta una unidad con saldo inicial; `app.uf_saldo_inicial_una_vez` no deja tocarlo en una unidad con una liquidación emitida, y las históricas lo son).

**Pantallas** (`apps/web`): Tablero → bloque «Activar el barrio» con los cuatro pasos (`tablero/activacion/pasos.tsx`); `/[barrio]/tablero/activacion/deuda` («Vista previa de la planilla»); `/[barrio]/tablero/activacion/verificar[?tasa=3,5]` («Verificar antes de activar» y el diálogo de activación); `GET /api/activacion/deuda?tipo=plantilla` y `POST /api/activacion/deuda` (vista previa); Cobros → unidad → «Deuda mes por mes»; el aviso de «barrio sin activar» en el Resumen del mes. Acciones en `apps/web/src/acciones/activacion.ts`.

**Seed:** «Barrio Demo Los Quebrachos», **sin activar**, con padrón (16 unidades), conceptos y la planilla de deuda cargada por el servicio (5 deudas de 3 unidades y 1 saldo a favor): Mza 1 · Lote 7 debe dos meses salteados, Mza 1 · Lote 3 un mes pagado en parte, Mza 2 · Lote 4 un mes con dos vencimientos, Mza 2 · Lote 6 trae saldo a favor. Planilla para subir en vivo: `docs/demo/deuda-de-ejemplo.csv`. Los Ceibos, Los Espinillos y Las Tipas (creados por el servicio de alta) se activan en la siembra con «El barrio no trae deuda».

**Tests nuevos:** `packages/data/test/encargo-17.test.ts` (22), `packages/shared/src/activacion.test.ts` (15) y 25 en `apps/web`. Al centavo: el interés desde cada vencimiento con la tasa de la activación y con la normal después; la imputación por vencimiento; `deudaAnterior` mes por mes en el primer cupón, que cobra solo el mes. **Se vieron fallar** rompiendo a propósito: el orden viejo de la imputación (`0062`), la emisión sin el control de activación (`0084`), la tasa sin componer y el lector de períodos sin el filtro.

**Tests existentes que se tocaron (ninguno por un importe):** los fixtures que insertan `barrio` a mano le ponen `activacion = 'activo'` (`helpers.ts`, `tenancy-rls.test.ts`, `exportacion-movimientos.db.test.ts`, `cola.db.test.ts`, `emision-recibo.db.test.ts`); `exportaciones-rls.test.ts` suma las tres columnas nuevas al inventario de columnas escribibles de `barrio` (son 23) y afirma que la firma no se concede; `encargo-15.test.ts` busca las columnas exportadas por el encabezado exportado; `vencimientos-y-padron.test.ts` espera la plantilla sin `saldo_inicial`.

**Migraciones:**
- **`0085_clase_item_historico`:** el valor `historico` del enum `app.clase_item`, solo en su archivo (el migrador corre todo en una transacción; por eso `0086` compara `clase_item::text`).
- **`0086_activacion_del_barrio`:** solo DDL. Columnas y triggers de la activación en `barrio`; `periodo_expensa.origen`; `liquidacion.vencimiento` y sus dos índices únicos parciales; la línea `historico`; `pago.origen = 'activacion'`; las copias de `app.interes_devengado_antes`, `app.saldo_uf_por_emision`, `app.v_estado_cuenta_uf` y `app.pago_antes` (de `0070`), con su cambio marcado `[0086]`; y `app.cargar_deuda_historica`. Se genera con `m86.py` + `c86.sql` (en el scratchpad de la sesión; si se edita a mano y se vuelve a generar, se pisa).
- **`0087_validar_emision_v7`:** solo DDL. `app.validar_emision` con la rama de lo histórico, «un barrio sin activar no emite» y «una línea histórica no entra en un mes mensual».
- **`0088_imputacion_por_vencimiento`:** solo DDL. `app.resolver_imputacion` con el orden nuevo del capital.

**Decisiones tomadas sin el titular:**
1. **La rama sale de `feat/conceptos-del-barrio` y el PR va contra ella**, porque el #44 y el #45 seguían abiertos.
2. **La tasa de la deuda anterior es una sola tasa mensual, sin gracia ni tolerancia.** Es deuda ya vencida hace rato; la gracia y la tolerancia son del régimen normal del barrio.
3. **La tasa «vigente» que se propone es la compensatoria más la punitoria del barrio ese día, o cero si el barrio no cobra interés.** La calcula la base, no la manda el pedido. Con tasa cero no hace falta motivo en un barrio que no cobra interés.
4. **El interés de la deuda anterior no se registra al activar**: se calcula al cerrarse el tramo (un pago o el corte de una emisión), como todo interés. Así volver a subir la planilla no deja intereses huérfanos.
5. **Un barrio sin activar tampoco registra cobros** (no solo no emite). Un pago antes de elegir la tasa se imputaría al capital sin interés, y ese interés se perdería (panel de seguridad, A1).
6. **Un barrio que ya operaba antes de este encargo (activo y sin firma de activación) no carga deuda anterior por planilla**: no eligió una tasa y esa deuda no devengaría nunca (panel de seguridad, A2). Si un barrio real ya creado necesita traer deuda mes por mes, hay que resolver cómo entra (pendiente).
7. **El reemplazo de la planilla sigue permitido después de activar y hasta emitir el primer mes**, como dice la maqueta («Hasta que emitas … podés volver a subir la planilla»). El panel de seguridad lo marcó (A3): la tasa se eligió mirando otros datos y «El barrio no trae deuda» puede borrar la deuda ya verificada. Queda en el historial quién y cuándo. **Se dejó como lo pidió el titular; si prefiere cerrarlo al activar, es una condición en `app.cargar_deuda_historica`.**
8. **Un vencimiento anterior al primer día de su mes se rechaza** (un año mal tipeado devengaría años de interés). No se puso tope hacia adelante más que «no posterior a hoy».
9. **«125.000» en el importe se rechaza**: sin coma no se sabe si el punto es de miles (mismo criterio que la planilla de usos). «125.000,50» y «1.250.000» sí se leen.
10. **Una unidad no trae deuda y saldo a favor a la vez**, ni dos saldos a favor: es un error de la planilla.
11. **El concepto se busca en los dos catálogos** (gastos que se reparten y cargos), por nombre, sin distinguir mayúsculas ni acentos; un descuento no es una deuda. Si dos conceptos quedan iguales, la planilla lo dice y no elige.
12. **Los subtotales de una liquidación histórica** siguen el tipo del concepto: ordinaria, extraordinaria o cargo. No se usan para nada más que para que la fila sea coherente.
13. **La liquidación histórica no guarda obligado**: la deuda sigue a la unidad.
14. **El saldo a favor entra con la fecha del día de la carga** y como «conciliado» (no es un movimiento bancario a conciliar).
15. **El lector de la planilla del padrón sigue aceptando la columna `saldo_inicial`** de una planilla vieja; lo que se sacó es ofrecerla (plantilla, exportación y pantallas). `docs/demo/padron-de-ejemplo.csv` conserva una unidad con saldo inicial, y Los Ceibos, dos.
16. **Lo que la administración escribe en «Según el sistema anterior» no viaja al servidor**: se compara en el navegador, en centavos.
17. **El chip de la vista previa:** sin errores, «Entra» o «A favor»; con algún error, los renglones sanos dicen «Sin error», porque no entra ninguno.
18. **El rastro de la carga y de la activación va al historial del barrio** (`padron_evento`, `configuracion_barrio`), no a una tabla nueva.
19. **Tope de la planilla: 5.000 renglones**, en una sola carga.

**Revisiones:**
- `security-engineer`: **sin bloqueantes** en permisos y aislamiento (verificó que nadie fuera de la administración carga, activa o cambia la tasa, y que `current_user = 'app_job'` no se burla). Tres altos de integridad del dinero. Se tomaron: los cobros en un barrio sin activar (A1), el barrio activo sin firma (A2), el saldo a favor fuera de la exportación de ingresos (M1), su anulación solo por la administración (M2), el candado compartido entre el cálculo del arrastre y la carga (M3, en `generarLiquidaciones`), los documentos de un período histórico (M4, en el servicio), el vencimiento anterior a su mes (M5), la tasa de la verificación validada (B1), el tope del importe (B3) y el recibo de un saldo a favor (B7). **No se tomó A3** (ver decisión 7).
- `code-reviewer`: verificó que las seis funciones copiadas difieren de su versión anterior solo en lo marcado, que no quedó ningún `pe.primer_vencimiento` sin `coalesce` y que un barrio sin deuda histórica calcula lo mismo que antes. Un alto: **el saldo a favor no se descuenta nunca** (A1; ver Pendientes: no se corrigió, se dejó dicho y se cambió el texto de la pantalla que lo prometía). Se tomaron: el orden de un mes emitido sin vencimiento (M1), la columna de importe por lista cerrada de nombres y el error si hay más de una (M2), el plural del historial (B2), un período histórico no se abre como un mes (B4, en `leerPeriodo`) y el saldo a favor con concepto o vencimiento como error (B6).

**Pendientes:**
- **El saldo a favor de la activación queda registrado pero hoy nada lo imputa** (`code-reviewer`, A1). La emisión no imputa cobros y no hay pantalla para imputar un cobro ya registrado, así que la unidad que trae saldo a favor recibe su primer cupón por el mes entero y el crédito queda a la vista en su cuenta, sin aplicar. Aplicarlo solo (por ejemplo, imputando esos cobros al emitir) es tocar el circuito de emisión e imputación más allá de lo que el encargo permitía, y por eso no se hizo: **lo decide el titular.** El encargo decía «si lo exige, dejarlo afuera y reportarlo»; se dejó adentro porque entrar no exigía tocar la imputación, pero que sirva sí.
- Del `code-reviewer`, sin tomar: si faltan los parámetros de mora del barrio, el interés de la deuda anterior no se calcula después de la activación (M3; no debería pasar desde `0057`); un operador ve «Anular» sobre el saldo a favor y la base lo rechaza con su mensaje (B1); el historial guarda los importes sin separador de miles (B2, en parte); el movimiento histórico del estado de cuenta se rotula «Liquidación mm/aaaa» igual que un mes del sistema (B5); `rutaDeVerificarConTasa` sin usos y la expresión de la tasa vigente duplicada entre el trigger y el servicio.
- **El ajuste de deuda anterior** como función propia (hoy: un cargo o un descuento en el mes siguiente).
- **Cómo trae deuda mes por mes un barrio que ya estaba activo** antes de este encargo (decisión 6).
- **A3 del panel de seguridad** (decisión 7): espera la palabra del titular.
- Del panel de seguridad, sin tomar: un período mensual anterior al primer mes a devengar choca con la carga con un error sin traducir (B2); una carrera entre la carga y un pago termina en un error de clave foránea sin traducir, falla cerrado (B4); `search_path` sin `pg_temp` en las funciones `security definer`, que es el patrón del repo (B5); el nombre del archivo en el historial, si alguna vez se exporta a planilla (B6); la guarda de documentos de un período histórico está en el servicio y no en `app.trabajo_antes_insert` (M4).
- El aviso «barrio sin activar» del mes va solo en la pestaña Resumen (cuesta una consulta más).
- **Gate local:** typecheck, unit, db, build y tokens (cifras en el PR). `test:volumen` y `test:pdf` necesitan Chromium, que no hay en esta máquina. **Las pantallas no se miraron en el navegador**: las verifica el titular con `docs/producto/guia-de-prueba.md` (sección del encargo 17).

---

## 2026-11-14 — Encargo 16b (Etapa 1.3): conceptos del barrio, grupos de unidades y planilla de usos

Rama `feat/conceptos-del-barrio`, **desde `feat/devengado-y-cupon`** (`3e52956`), porque el PR #44 del encargo 16 seguía abierto. PR #45 **contra `feat/devengado-y-cupon`**, sin merge: cuando se mergee el #44 hay que cambiarle la base a `main`. Migraciones `0082`, `0083` y `0084`, solo DDL. Maqueta aprobada: pantallas 2 y 4 y el cupón con el detalle de los usos. **Fuera de este encargo (no se hizo):** el presupuesto, los gastos contra presupuesto, el resultado del mes y la boleta nueva.

**Lo que NO cambió:** `resolver_imputacion`, la mora, `importe_exigible`, `calcularLiquidacion`, la vista `boleta/1` (`packages/shared/src/documentos/vista-boleta.ts` no se tocó) y los importes esperados de los tests existentes. Los dos catálogos siguen separados por dentro: `concepto` (gastos que se reparten) y `concepto_boleta` (cargos y descuentos). La extraordinaria sigue siendo el `concepto` de tipo extraordinaria, repartida dentro del cupón del mes con su acta: no se pasó a `concepto_boleta`.

**Qué quedó:**
- **`concepto_boleta` (`0083` §2):** `destinatario` (todas | grupo | por_uso | una_unidad), `grupo_id`, `modo_mes` (sola | planilla_o_mano | mano) y `unidad_uso` (turno | jornada), como texto con check. NULL en lo que ya existía = una unidad, a mano. Checks: el grupo va si y solo si el destinatario es un grupo; «sola» exige todas o un grupo y un importe fijo o un porcentaje; «por planilla» exige cobro por uso.
- **Método `importe_libre`** («importe a cargar cada vez», `0082` + `0083` §3): el valor del catálogo no lleva ningún parámetro y el importe lo escribe quien aplica (va en `concepto_boleta_unidad.monto_fijo`). Solo en cargos. `app.cbu_antes` v6 (copiada entera de `0025`) lo acepta únicamente si el método del catálogo es ese; en cualquier otro, lo que mande el pedido se descarta como siempre. Límite propio del operador: `limite_aplicacion_barrio.monto_max_importe_libre_operador`, acumulado por unidad y por mes, y falla cerrado (NULL = el operador no carga importes a mano). `app.validar_aplicaciones` (copiada de `0017`) exceptúa ese importe de la comparación contra el catálogo.
- **Grupos de unidades (`0083` §1):** `grupo_unidades` y `grupo_unidades_miembro`, con el patrón de `bonificacion_excepcion`: FK compuestas con `barrio_id`, RLS habilitada y forzada, lectura por `readable_tenant_ids`, escritura solo de la administración. Servicio `packages/data/src/servicios/grupos.ts`. Están en `TABLAS_DE_BARRIO` (junto con `bonificacion_excepcion` y `concepto_boleta_unidad_uso`).
- **Aplicación automática («Sola»):** `aplicarConceptosSolos` en `packages/data/src/servicios/conceptos-del-mes.ts`, llamada en `generarLiquidaciones` después de la bonificación y antes de `app.resolver_aplicaciones`. Una aplicación por unidad con origen `catalogo_sola` (no se reutilizó `regla_barrio`); un grupo se expande en ese momento. Misma conciliación que la bonificación: se anula lo que sobra y se agrega lo que falta; volver a calcular sin cambios no toca nada. Pasa por `app.cbu_antes`: firma quien calcula y valen los topes del operador.
- **Planilla de usos:** `leerPlanillaUsos` en `@admin-barrios/shared/conceptos` (recibe las celdas como texto; **no hay un segundo lector de planillas**: el archivo se lee con `filasDeXlsx` / `textoDeCsv`). `vistaPreviaDePlanillaDeUsos` (no escribe; todos los errores por fila) y `aplicarPlanillaDeUsos` (entera o nada). Origen `planilla`: un renglón por unidad, concepto y mes con la cantidad sumada; cada uso en `concepto_boleta_unidad_uso` (fecha, cantidad, archivo, fila), que solo se agrega. Índice único `uq_cbu_automatico_unico`: un solo renglón vivo por unidad, concepto, mes y origen automático.
- **`app.validar_emision` v6 (`0084`, copiada entera de `0081`):** la cantidad de un renglón de planilla es la suma de sus usos, y una aplicación `catalogo_sola` es de un concepto que se aplica solo.
- **Boleta:** el detalle de los usos se arma en el armado de la vista (`detalleHecho` y la aclaración del renglón): «03/11, 17/11 · 2 turnos». Lo que aplica el catálogo solo dice de dónde sale («Grupo: Lotes baldíos»). Orden fijo: expensa, bonificación y después el resto.
- **«Conceptos del mes»:** lector `conceptosDelMes` (un renglón por concepto y origen, con a quién va, unidades, importe y de dónde sale). Antes de calcular, los conceptos «sola» y la bonificación se muestran con las unidades a las que van hoy.
- **Rastro de cambios:** crear, editar o borrar un grupo y editar un concepto dejan un evento en el historial del barrio (`padron_evento`, `configuracion_barrio`) con quién y qué cambió.
- **Pantallas:** Configuración → «Conceptos del barrio» (los dos catálogos juntos, alta y edición de conceptos de boleta, cambio de valor, grupos de unidades); Mes → pestaña «Conceptos del mes» (reemplaza a «Cargos y descuentos»; la ruta vieja redirige), con «Subir planilla de usos» y «Aplicar un concepto».
- **Seed:** en Los Espinillos, el grupo «Lotes baldíos» con «Corte de pasto» sola, «Cancha de pádel» y «Uso del club house» por planilla, y una «Multa» con importe a cargar cada vez, en el mes en curso (sin emitir).
- **Tests nuevos:** `packages/data/test/encargo-16b.test.ts` (29) y `packages/shared/src/conceptos.test.ts` (14). Se vieron fallar rompiendo a propósito la expansión del grupo, la validación de fechas imposibles y la verificación de la suma de usos.

**Migraciones:**
- **`0082_metodo_importe_libre`:** agrega `importe_libre` al enum del método, sola en su archivo (el migrador corre todo en una transacción y un valor de enum nuevo no se puede usar en la misma; por eso `0083` compara `metodo::text`).
- **`0083_conceptos_del_barrio`:** solo DDL. Grupos, columnas de `concepto_boleta`, importe libre (checks, `app.cbu_importe_bruto`, límite del operador, `app.cbu_antes` v6), orígenes `catalogo_sola` y `planilla`, `concepto_boleta_unidad_uso`, `app.validar_aplicaciones`.
- **`0084_validar_emision_v6`:** solo DDL. `app.validar_emision` con las dos verificaciones nuevas.

**Decisiones tomadas sin el titular:**
1. **La rama sale de `feat/devengado-y-cupon` y el PR va contra ella**, como indicaba el encargo para el caso de que el #44 no estuviera mergeado.
2. **El catálogo de gastos (`concepto`) se muestra y no se edita desde la pantalla nueva.** No existe un servicio de alta para ese catálogo y el encargo pide pantalla para `crearConceptoBoleta` y `registrarValorConcepto`. El alta y la edición son de los conceptos de boleta.
3. **Columnas nuevas en NULL, sin valor por omisión.** Un `default` las habría rellenado en lo existente; NULL se lee como «una unidad, a mano».
4. **El límite del operador para importes libres es una columna nueva y reemplaza al tope de cargos en esos conceptos** (no se suman los dos). Sin cargar, el operador no carga importes a mano.
5. **Lo que se aplica solo va con la confirmación de monto inusual ya dada**: el importe lo fijó la administración en el catálogo, no lo tipea nadie al calcular. El tope del operador no se levanta con eso.
6. **Un concepto que se aplica solo no se carga a mano**, y lo que hubiera cargado a mano se anula al calcular (con su motivo).
7. **El valor de un concepto «sola» es el último que empiece a regir hasta el último día del mes**, no solo el del día 1: un concepto cargado a mitad de mes vale para ese mes.
8. **El precio de un renglón de planilla es uno solo: el que rige a la fecha del último uso del mes.** Si el precio cambia a mitad de mes, todos los usos de esa unidad van al precio del último.
9. **Ventana de fechas de la planilla:** ningún uso posterior a hoy ni anterior a tres meses antes del mes que se liquida. La fecha fija el precio, y una fecha mal tipeada o vieja lo cambiaría.
10. **Una segunda planilla del mes suma:** el renglón anterior se anula y el nuevo lleva todos los usos. La misma planilla (mismo nombre) no entra dos veces, y un uso idéntico a uno ya cargado (unidad, concepto, fecha y cantidad) tampoco, aunque el archivo cambie de nombre. **Consecuencia:** dos usos iguales el mismo día en planillas distintas hay que cargarlos sumados en una fila.
11. **El tope de 100 usos por unidad, concepto y mes no se subió.** Alcanza para un mes cargado de turnos; la vista previa avisa si se pasa.
12. **Columnas de la planilla:** `manzana`, `lote`, `concepto`, `fecha`, `cantidad` (la unidad se identifica por manzana y lote, como en el padrón). El concepto se busca por nombre sin distinguir mayúsculas ni acentos; si dos conceptos del barrio quedan iguales así, la planilla lo dice y no elige.
13. **«1.000» en la cantidad se rechaza** (no se adivina si es mil o uno).
14. **El rastro de cambios de grupos y conceptos va al historial del barrio** (`padron_evento`), no a una tabla nueva.
15. **Un descuento «sola» de importe fijo mayor que la expensa de una unidad no calcula**, y nombra las unidades.

**Revisiones:**
- `security-engineer`: sin bloqueantes. Se tomaron: un solo escritor por mes al aplicar la planilla y el índice único (1), la ventana de fechas y el precio calculado una sola vez (2), el rastro de cambios (3), el check de «sola» con destinatario NULL (4), los nombres de concepto ambiguos (5), precios e importes en pocas consultas (6, parcial), los usos repetidos (8), validar los valores antes de escribir (9).
- `code-reviewer`: sin hallazgos altos. Se tomaron: el precio de la vista previa (1), el valor a mitad de mes (2), el descuento fijo mayor que la expensa (3), el mensaje de «volvé a calcular» (4), los nombres ambiguos (5), duplicados y fechas (6), las sumas sin `Number` (8), el texto de la bonificación en las líneas del detalle como estaba (9), la pestaña sin contar doble (10), el concepto que solo aplica un administrador (11), los detalles del lector (12) y los tests (13).

**Pendientes:**
- **Una sola confirmación de monto inusual cubre toda la planilla** (security 7): la base avisa por la primera unidad que supera el umbral y el reintento confirma todas.
- **Entre calcular y emitir, un cambio de grupo o de valor no se detecta** si se usa el camino viejo de dos pasos (code 4). La pantalla calcula y emite en un acto, así que hoy no ocurre.
- **La boleta lee `unidad_uso` del catálogo** al armarse (security 10): si se edita el concepto después de emitir y la boleta se vuelve a armar, cambia «turnos» por «jornadas». El PDF ya emitido no cambia.
- `app.validar_emision` y `app.validar_aplicaciones` siguen con `EXECUTE` para `PUBLIC` (anterior a estos encargos).
- La aplicación de una planilla grande hace varias consultas por renglón (security 6): con el tope de 2.000 filas no es un problema hoy.
- Cargar los grupos por planilla quedó fuera, como pedía el encargo.
- **De las pantallas:** en el detalle por unidad de «Conceptos del mes» los usos dicen «1 uso» y no «1 turno» (el lector no trae la unidad de uso); el selector de unidades de un grupo lista hasta 500 unidades del padrón; el alta de un concepto no tiene la casilla «solo lo aplica un administrador»; las etiquetas de clasificación fiscal y de financiamiento del formulario están escritas en la pantalla (conviene que las revise `contador`); la planilla modelo trae dos nombres de concepto de ejemplo.
- **Decisiones del frontend:** el permiso de la pantalla del catálogo es el de editar el padrón (administración); la bonificación de la regla se muestra según el modo de «Cómo se devenga»; el pie de «Conceptos del mes» dice «Cupones de <mes>» cuando el cupón también cobra la deuda; se agregó el desplegable «Anulados en el mes».
- **Gate local:** typecheck, unit, db, build y tokens (cifras en el PR). `test:volumen` y `test:pdf` necesitan Chromium, que no hay en esta máquina. **Las pantallas no se miraron en el navegador**: las verifica el titular con `docs/producto/guia-de-prueba.md` (sección del encargo 16b).

---

## 2026-11-14 — Encargo 16 (Etapa 1.3): cómo se devenga, bonificación automática y cupón que cobra solo el mes

Rama `feat/devengado-y-cupon`, desde main `4ea7c1f` (#43 mergeado). PR #44 contra main, sin merge. Migraciones `0079`, `0080` y `0081`. Maqueta aprobada: pantallas 1, 5 y el detalle de la bonificación. **Fuera de este encargo (no se hizo):** el catálogo único de conceptos, la pestaña «Conceptos del mes», la planilla de usos y el presupuesto.

**Lo que NO cambió, y es lo primero que hay que saber:** `liquidacion.total`, `importe_exigible`, `registrarArrastreAlEmitir`, `resolver_imputacion`, la mora y la imputación son los de antes. `calcularLiquidacion` y `app.cbu_antes` no se tocaron. Ningún test existente cambió un importe esperado. Un barrio que no carga «Cómo se devenga» se comporta exactamente como antes (y sus períodos quedan con las columnas nuevas en NULL).

**Qué quedó:**
- **«Cómo se devenga» (`0079`):** siete claves en `parametro_registro`/`parametro_valor`: `devengado.origen` (administracion | gastos), `devengado.reparto` (igual | coeficiente), `cupon.cobra` (solo_mes | mes_mas_deuda), `bonificacion.modo` (sola | a_mano | no), `bonificacion.forma` (porcentaje | importe), `bonificacion.valor` y `bonificacion.tope`. Son **del barrio** (`parametro_registro.solo_barrio`), **sin valor inicial** (`valor_inicial` pasó a admitir NULL; una administración nueva no las recibe) y rigen **por mes**: desde el día 1 de un mes que no esté emitido ni tenga uno emitido después (`app.parametro_del_mes_valido`, en `app.fijar_parametro` y en el trigger de la tabla). No se anulan (`app.parametro_anulacion_antes_insert`): se carga otro valor. Sin valor = `porDefecto()` en `@admin-barrios/shared/devengado`: el modelo sale de `barrio.modelo_liquidacion`, cupón `mes_mas_deuda`, bonificación `a_mano`.
- **Servicio `packages/data/src/servicios/devengado.ts`:** `comoSeDevengaEn` (qué rige un mes), `leerComoSeDevenga` (el panel: vigente, programados, historial), `cambiarComoSeDevenga` (solo administración; escribe solo lo que cambia; forma/valor/tope de la bonificación siempre juntos; crea o versiona el concepto de la bonificación; pone el modelo del origen a los meses abiertos desde ese mes), `sembrarDevengadoDeBarrioNuevo`, `aplicarBonificacionDeLaRegla`, `anotarBonificacionNoAplicada`, `bonificacionDelMes` («Ver quién»), `ponerExcepcionDeBonificacion` / `sacarExcepcionDeBonificacion`.
- **El modelo del mes sale del origen** (administración → fija, gastos → variable): al abrir el mes (`abrirMesEnCurso`, `crearPeriodo`) y al calcular (`generarLiquidaciones` lo pone al día si el mes se abrió antes). **El cálculo del primer vencimiento no se tocó.**
- **`crearBarrio`** escribe en un barrio nuevo el origen y el reparto de su modelo y `cupon.cobra = solo_mes`, desde su primer período. Los existentes no reciben nada.
- **Importe definido por coeficiente (`0080` §3, `0081`):** `cuota_fija_version.total_del_mes`. Una versión con total no tiene filas en `cuota_fija` (`trg_cuota_fija_sin_total`). Al calcular, `prorratearDetallado(total, unidades)` en el orden de siempre (manzana, lote) y el resultado entra a `calcularLiquidacion` como la cuota de cada unidad. La línea guarda el total como `base_monto`, el teórico y el ajuste. `app.validar_emision` v5 verifica que lo repartido sea el total, al centavo. `definirCuotaFija` suma la forma `total`, y el porcentaje sobre un total ajusta el total.
- **Bonificación automática:** es un `concepto_boleta` de clase descuento con `regla_barrio = 'bonificacion_pago_en_termino'` (uno por método), base la expensa común (cuota fija + ordinarias). Cada unidad que la recibe tiene su `concepto_boleta_unidad` con `origen_evaluacion = 'regla_barrio'`, insertado al calcular, antes de `app.resolver_aplicaciones`. Firma quien emite y valen los topes del operador. **Al día** = sin capital pendiente de boletas emitidas con primer vencimiento anterior a hoy (hora del barrio), con los pagos imputados hasta ese momento. Excepciones en `bonificacion_excepcion` (una por mes y unidad; «dar» o «quitar»; con motivo; solo administración; al historial de la unidad como `padron_evento` `excepcion_bonificacion`; congeladas por `app.periodo_editable`). La que no la recibe queda con `liquidacion.bonificacion_no_aplicada` y la boleta muestra la banda `bonificacion_no_aplicada`.
- **Orden fijo:** expensa, bonificación de la regla, el resto (el `order by` de los ítems en `vista-boleta.ts`; sin bonificación de la regla es el orden de siempre).
- **Cupón que cobra solo el mes:** `liquidacion.importe_cupon` = `importe_exigible` con `solo_mes`, `total` con `mes_mas_deuda` (lo verifica `app.validar_emision`). `liquidacion.deuda_anterior`: la deuda mes por mes (período, vencimiento, capital, interés pegado al mes que lo generó); sale de `deudaALaFecha().porMes`, que es un desglose aditivo de las mismas filas. Vista `boleta/1`: campos opcionales `cupon` (modo, importe, deudaNoIncluida) y `deudaAnterior`, con `.nullable().default(null)`; **el refine es textualmente el de antes cuando `cupon` es null** y no hizo falta `boleta/2`. `FALTANTES_CONOCIDOS.desgloseSaldo` se cerró (solo se declara faltante en la boleta que no trae el desglose). Plantilla: con `solo_mes`, «TOTAL A PAGAR» es el del cupón, debajo «Deuda de meses anteriores (no incluida en este cupón)» mes por mes con su total, y el corte con año.
- **Congelado al emitir:** `periodo_expensa.cupon_cobra`, `bonificacion_modo/forma/valor/tope` (`app.periodo_emitido_inmutable`, copiada entera de `0078`).
- **Pantallas:** Configuración → panel «Cómo se devenga» (ancla `#como-se-devenga`); Configuración → Cuota pide el total del mes cuando el reparto es por coeficiente; Mes → Boletas con los indicadores, un renglón por unidad y el diálogo «Ver quién». Pieza nueva del kit: `DialogoDeDetalle` (`packages/ui`).
- **Drizzle:** `importeExigible` del esquema TS tenía la fórmula de `0060`; ahora dice la de `0062`. Sin migración.
- **Seed:** `Barrio Demo Los Espinillos` (45 UF, $ 200.000 igual para todas, `solo_mes`, bonificación sola 7,5 %; dos meses emitidos y el mes en curso sin emitir, con unidades al día, con deuda y con excepciones) y `Barrio Demo Las Tipas` (24 UF, $ 4.800.000 del mes por coeficiente de superficie). Creados por el camino de la pantalla. Los Ceibos, que también se crea con `crearBarrio`, ahora nace con `solo_mes`.
- **Tests nuevos:** `packages/data/test/encargo-16.test.ts` (35), `packages/shared/src/devengado.test.ts` (10), casos en `packages/documentos/src/vista-boleta.test.ts` y `plantillas/boleta.test.ts`, y 28 de helpers de pantalla. Se vieron fallar rompiendo a propósito: el importe del cupón, el filtro de vencimiento del «al día», y el congelamiento (con la función de `0078`).
- **Tests existentes tocados (ninguno por un importe):** `parametros-mora.test.ts` (shared y data) contaban «toda clave tiene valor inicial»; ahora cuentan las que lo tienen.

**Migraciones:**
- **`0079_devengado_registro`:** `parametro_registro.valor_inicial` admite NULL y suma `solo_barrio`; **inserta siete filas en `parametro_registro`** (el catálogo de claves, como hizo `0057`); funciones `validar_parametro`, `parametro_valor_antes_insert`, `tenant_node_parametros_iniciales`, `fijar_parametro`, `parametro_anulacion_antes_insert` copiadas enteras de `0057` con lo nuevo marcado `[0079]`; función nueva `parametro_del_mes_valido`.
- **`0080_devengado_y_cupon`:** solo DDL. Columnas del período, de la liquidación, `cuota_fija_version.total_del_mes`, `concepto_boleta.regla_barrio`, `cbu_origen_chk` con `regla_barrio`, tabla `bonificacion_excepcion` (RLS, triggers, grants), `padron_evento` con `excepcion_bonificacion`, `periodo_emitido_inmutable`.
- **`0081_validar_emision_v5`:** solo DDL. `app.validar_emision` copiada entera de `0017` con lo nuevo marcado `[0081]`.

**Decisiones tomadas sin el titular:**
1. **Las siete filas del registro son un `insert` en una migración.** El encargo pide las claves en `parametro_valor`, y esa tabla tiene FK al catálogo `parametro_registro`. No se modifica ni se borra ninguna fila existente y ningún barrio cambia. Lo leí como fuera del motivo 2 para frenar («modifique o borre filas»); si no era la intención, es lo primero a mirar.
2. **Séptima clave, `bonificacion.tope`.** El encargo lista seis. La base exige un tope en pesos en todo descuento porcentual (`cbv_tope_obligatorio_chk`), y sin tope real un operador no podría emitir nunca (su límite se compara contra el tope). El panel lo pide solo con porcentaje.
3. **Estas claves no usan la regla «desde hoy» de la mora** sino la del mes sin emitir: definir el 14 cómo se devenga el mes en curso es la operatoria normal. Y **no se anulan**: para deshacer se carga otro valor.
4. **«Al día» es la definición del encargo** (sin capital vencido al emitir), no «pagó antes del vencimiento». La maqueta tiene una fila («Pagó noviembre el 26/11 → no la recibe») que contradice su propio encabezado; ganó el texto del encargo. Con esa definición, quien pagó tarde pero antes de emitir la recibe.
5. **Una unidad con saldo inicial (deuda de antes del sistema) que todavía no tuvo boleta NO está al día.** El encargo no lo dice; darle el premio a quien entra debiendo me pareció el error más caro. Se la puede dar la administración con «Dársela igual».
6. **«Al día» no usa la tolerancia de saldado de la mora:** un centavo pendiente la deja afuera. Queda «Dársela igual». Si molesta, se reusa `interes.tolerancia`.
7. **Si un operador emite y la bonificación supera su tope de descuentos (o no tiene límite cargado), la emisión no sale** y el mensaje dice que emita un administrador o que se suba el límite. Es la lectura de «respetá `cbu_antes` y los límites del operador»; no se abrió ninguna excepción al tope.
8. **Las excepciones las carga solo la administración** (admin_barrio / admin_plataforma), no el operador: es lo que exige el historial de la unidad.
9. **En la boleta no va el motivo de una excepción** (texto libre): dice «Otorgada por la administración» o «Al día al dd/mm/aaaa». El motivo queda en el historial de la unidad.
10. **Financiamiento y clasificación fiscal del concepto de la bonificación:** `absorbe_barrio` y `sin_clasificar`. Son declaraciones que el catálogo exige y que el panel no pregunta; se cambian en el catálogo. **Validar con profesional matriculado.**
11. **Porcentaje e importe fijo son dos conceptos en el catálogo** (el método de un concepto no cambia). En la boleta los dos salen como «Bonificación por pago en término».
12. **Con `solo_mes` y un saldo traído de afuera del sistema** (saldo inicial, origen `carga_manual`), el cupón lo incluye: `importe_exigible` lo incluye, porque esa deuda entra a la cuenta corriente con esa boleta. No tiene meses para desglosar.
13. **No imprimí «Cada mes adeudado se paga con su propio cupón»** (está en la maqueta): hoy el sistema no emite un cupón por mes adeudado. La boleta dice «La deuda de meses anteriores no está incluida en el total de este cupón».
14. **El corte con año solo con `solo_mes`**, como dice el encargo; en el resto sigue dd/mm (lo fija un test del encargo 15).
15. **«Los gastos del mes» + «Igual para todas» no crea versiones**, pero si la versión de coeficientes que rige no es de partes iguales, el mes no se calcula y dice qué hacer. Antes que una configuración que dice una cosa mientras las boletas hacen otra.
16. **La forma de la cuota tiene que coincidir con el reparto cargado** (total con «por coeficiente», por unidad con «igual»): `definirCuotaFija` y el cálculo lo rechazan si no.
17. **Un importe fijo mayor que la expensa de una unidad no emite**, nombrando las unidades (la base no admite un descuento mayor que su base).
18. **Al pasar un mes a «sola», lo cargado a mano con el concepto de la regla se anula solo** al calcular, con su motivo. Y en un mes «sola» ese concepto no se aplica a mano ni se le cambia el valor desde el catálogo.
19. **Panel con ancla dentro de Configuración**, no una ruta nueva. Valor y tope son campos de texto.
20. **Al guardar «Cómo se devenga», los meses abiertos toman el modelo del origen; sus vencimientos no se tocan** (se cambian en el mes, con motivo).

**Revisiones:**
- `security-engineer`: sin bloqueantes. Se tomaron: la bonificación no se carga a mano en un mes «sola» ni la tiene una unidad con «quitar» (1); el valor aplicado es el congelado en el período y el catálogo no deja cambiarlo (2); los cambios no se anulan (3); tests de otra administración y de propietario (4); el total impreso sale de la línea congelada (5); cupón sin modo no lleva importe (6, parcial); el servicio genérico de mora no acepta estas claves (8); el motivo se guarda una sola vez (9).
- `code-reviewer`: se tomaron gastos + igual (1), nombres estables del concepto (2, 11), el valor programado ya no bloquea un guardado que no toca la bonificación (3), forma/valor/tope juntos (4), importe fijo mayor que la expensa (5), conciliación de lo cargado a mano (6), «solo el mes» sin desglose en la plantilla (7), «al día» de un mes emitido (9), piso del porcentaje (10), la búsqueda duplicada (13), y los tests que faltaban (14: el del centavo pasaba por la razón equivocada y se cambió por uno donde el resto no cae en la primera unidad).

**Pendientes:**
- **Carrera entre guardar «Cómo se devenga» y emitir el mismo mes** (security 7): la regla del mes lee sin candado. No toca dinero (la emisión congela lo que leyó), pero puede quedar una fila con vigencia en un mes emitido.
- `app.validar_emision` tiene `EXECUTE` para `PUBLIC` desde antes de este encargo (security 10).
- `validar_emision` no verifica `bonificacion_no_aplicada` ni que cada parte del reparto sea la de su coeficiente, solo la suma y una línea por unidad (security 6).
- `crearPeriodo` ignora el modelo que manda quien abre el mes si el barrio cargó el origen (code 8). Hoy ninguna pantalla lo llama.
- Si hay un cambio de reparto programado para más adelante, Configuración → Cuota puede pedir la forma equivocada; el servicio lo rechaza con su mensaje.
- `FALTANTES_CONOCIDOS.bonificacionNoAplicada` y `origenEvaluacion` siguen declarados en toda boleta aunque este encargo cubre parte (la banda y el origen `regla_barrio`): el renglón informativo de la zona 2 no se hizo.
- El rediseño completo de la boleta es otro encargo: lo de acá es el cambio mínimo.
- **Gate local:** typecheck, unit, db, build y tokens en verde (cifras en el PR). `test:volumen` y `test:pdf` necesitan Chromium, que no hay en esta máquina: quedan para el CI. **Las pantallas no se miraron en el navegador**: las verifica el titular con `docs/producto/guia-de-prueba.md` (sección del encargo 16).

---

## 2026-11-14 — Encargo 15: vencimientos del barrio y datos del padrón

Rama `feat/vencimientos-y-padron`, desde main `18099ba` (#42 mergeado). PR #43 contra main, sin merge. Migraciones `0077` y `0078`, **solo DDL** (ningún `insert`/`update`/`delete` de datos). **No se tocó el motor de plata**: ni `calcularLiquidacion`, ni la mora, ni `fechaTope`, ni ningún importe esperado de un test.

**Qué quedó:**
- **Vencimientos del barrio (`0078` §1):** `barrio.dias_segundo_vencimiento` (1–60, vacío = no usa) y `barrio.dias_corte` (0–180 desde el último vencimiento, vacío = sin corte). Se editan, junto con `dia_vencimiento`, en Configuración → panel «Vencimientos» (`cambiarVencimientosDelBarrio`, `padron-edicion.ts`). Grant de columna a `app_request` + trigger `trg_barrio_vencimientos` (solo admin_barrio/admin_plataforma: la policy de UPDATE de `barrio` deja también al operador). Registra `padron_evento` tipo `configuracion_barrio` (nuevo en el check), con antes y después.
- **Propuesta al abrir un mes:** `abrirMesEnCurso` (SQL) y `crearPeriodo` (TS, `proponerVencimientos` en `periodos.ts`) proponen segundo = primero + N y corte = último + M. **El cálculo del primer vencimiento de `abrirMesEnCurso` no cambió** (el interés corre desde ahí). Un test compara la regla SQL con la TS.
- **`periodo_expensa.fecha_corte` (`0078` §3):** check `periodo_fecha_corte_chk` (no antes de `coalesce(segundo, primero)`, y no sin primer vencimiento). Se cambia en «Cambiar los vencimientos» del mes hasta emitir y **se congela al emitir**: `app.periodo_emitido_inmutable()` copiada entera de `0072` con la tupla ampliada (`[0078]`). Se muestra en el mes, la lista de meses y el Tablero; en la boleta, «Se puede pagar hasta el dd/mm» (`plantillas/boleta.ts`). En la vista congelada `boleta/1`: `periodo.fechaCorte`, opcional con `default(null)`, **sin subir la versión** ni renombrar `tope`/`alTope`; `tope` sigue siendo el segundo vencimiento, con el mismo importe.
- **Figura «Sin entidad constituida» (`0077`):** `sin_entidad` en el enum (migración propia, sola), en `FIGURAS_JURIDICAS`, `FIGURAS_DEL_ALTA`, etiquetas (web y papel) y en `sugerirDenominacionConcepto` (sin fuente → `null`, como fideicomiso). El alta pide `representante_nombre` y `representante_caracter` (`delegado`/`comision`); check `barrio_sin_entidad_con_representante_chk` (compara `figura_juridica::text`: el valor nuevo no se puede usar como enum en la misma transacción del migrador). Las funciones de vigencias castean en tiempo de ejecución: aceptan la figura sin cambios (verificado).
- **Unidad (`0078` §4):** `numero_accion` (único por barrio, `upper(btrim)`, índice parcial) y residente informativo (`residente_nombre/caracter/telefono/email`; sin nombre no se guarda lo demás, `uf_residente_con_nombre_chk`). En ficha, lista (columna solo si hay alguno), alta/edición y planilla (5 columnas al final: 19 de `MAX_COLUMNAS = 20`). En «Editar», un campo que no viene queda como estaba (`siViene`). Los cambios van a `padron_evento` **sin** teléfono ni mail. **El residente no es destinatario de nada**: regla 17 del gate (`arquitectura.test.ts`) — su contacto solo se nombra en el padrón (la vi fallar).
- **«Padrón a una fecha»:** `padronAUnaFecha` + `GET /api/padron/planilla?tipo=a_una_fecha&fecha=…` con `xlsxDeFilas`; diálogo en la pantalla del padrón. Una fila por vínculo vigente ese día (`desde <= f <= hasta`, `hasta` inclusivo), con carácter. Solo administración; registra `exportacion`.
- **Seed:** Los Talas con segundo vencimiento a 3 días y corte a 10; 175 unidades con número de acción (`LT-0001…`) y 78 con residente. Datos inventados (mails `@ejemplo.test`, teléfonos `+54 351 000-…`), sin consumir el azar con semilla (el resto de la demo sale igual).
- **Tests nuevos:** `packages/data/test/encargo-15.test.ts` (26), `packages/shared/src/vencimientos-y-padron.test.ts` (12), `apps/web/src/app/api/padron/planilla/route.test.ts` (7), casos en `packages/documentos/src/vista-boleta.test.ts` y `plantillas/boleta.test.ts`, y la regla 17. `exportaciones-rls.test.ts`: la lista de columnas escribibles de `barrio` pasa de 17 a 20 (las 3 de vencimientos), a conciencia.
- **Revisiones:** `security-engineer` (sin bloqueantes de seguridad; se tomaron B1 el test de columnas, I1 el trigger sin `security definer`, I2 la regla 17, I3 el carácter en el padrón a una fecha, M5 teléfonos ficticios) y `code-reviewer` (se tomaron H1 el porcentaje solo para propietarios, H2 el corte contra el segundo propuesto, H3 el mensaje de la planilla, H4 el mensaje de permiso propio y la fecha imposible, H5 la nota de la migración, `sumarDias` compartida y un comentario huérfano). La UI la hizo `frontend-dev`.

**Decisiones tomadas sin el titular:**
1. **La edición de vencimientos va en un panel propio «Vencimientos» de Configuración**, junto a «Datos del barrio» (no hay subtítulo de UI para meterlo adentro). Edita también `dia_vencimiento`, que hasta acá solo se cargaba en el alta. Los cambios rigen para los meses que se abran después; los abiertos se cambian en su mes.
2. **«Versionado» de la configuración:** `dia_vencimiento` no tenía versionado; se siguió el mismo patrón (columna del barrio) y el historial queda en `padron_evento` (`configuracion_barrio`) con antes y después. No se creó una tabla de vigencias.
3. **Al abrir un mes a mano, vacío = se propone**: no hay forma de crear el mes renunciando al segundo vencimiento o al corte si el barrio los tiene; se quitan después en los vencimientos del mes. Hoy ninguna pantalla llama a `crearPeriodo` (solo el servicio).
4. **Días de corte 0–180 y segundo vencimiento 1–60**: rangos elegidos sin fuente; 0 de corte = el mismo día del último vencimiento.
5. **La boleta imprime el corte como dd/mm** (lo pedía el encargo), sin año. En una boleta de diciembre con corte en enero puede leerse ambiguo: si molesta, se agrega el año.
6. **El porcentaje de titularidad no existe en el modelo**: «Padrón a una fecha» pone 100 al único propietario y deja vacío con varios propietarios o para tenedores/poseedores/usufructuarios, en vez de inventar partes iguales. Agrega la columna `caracter` (no estaba en la lista del encargo) porque el historial mezcla los cuatro caracteres. El número de acción es el actual (no tiene historial). Las unidades sin titular ese día no tienen fila. Para tener el porcentaje real hace falta una columna en `unidad_obligado`: decisión de producto.
7. **El representante solo se carga en el alta**: no está en el grant de UPDATE de `barrio` y la UI lo muestra sin editar. El día que se edite, va a fallar con 42501: **no se arregla abriendo el grant sin un trigger de rol** como el de vencimientos (security-engineer, M3).
8. **Un barrio sin entidad emite con la denominación de reserva** («expensa», `vista-boleta.ts`) si la administración no carga otra, igual que geodesia; no se bloquea la emisión como fideicomiso.
9. **El operador puede cambiar número de acción y residente por SQL directo** sin evento (la RLS de la unidad no se tocó); el servicio exige administración. Mismo tratamiento que superficie o nomenclatura (security-engineer lo dio por aceptable).
10. **«Novedades» no existía en el repo**: se creó `docs/producto/novedades.md` (lo que cambió, en palabras de pantalla). También se sumó la sección del encargo a `docs/producto/guia-de-prueba.md`.
11. **La fecha de corte no influye en la mora ni en `fechaTope`** (paso 2.f). Si en algún momento debería —por ejemplo, que pasada la fecha de corte la deuda se derive a gestión de cobro—, es una decisión de producto aparte: no se tocó.

**Pendientes:**
- **Antes del portal del residente:** sumar `residente_*` y `numero_accion` a lo que tiene que cubrir la migración que cierre la lectura del padrón para `propietario`/`residente` (deuda «vecinos se ven», `docs/arquitectura/02-aplicacion-web-del-administrador.md` líneas 514-530; security-engineer, M4). Hoy esos roles no leen nada (test en `encargo-15.test.ts`).
- Los eventos de nivel barrio de `padron_evento` (`configuracion_barrio`, `exportacion`) no tienen pantalla.
- Una descarga por GET que falla (403/500) termina en una página JSON (ya pasaba con «Exportar planilla»).
- **Gate local:** typecheck, unit (1007), db (825), build y tokens en verde. `test:volumen` y `test:pdf` necesitan Chromium, que no hay en esta máquina (falla igual en main): quedan para el CI. **Las pantallas no se miraron en el navegador**: las verifica el titular (guía de prueba, sección «Vencimientos del barrio y datos del padrón»).

---

## 2026-11-13 — Encargo 14: la descarga del paquete, los PDF en pantalla, BL-035 y quién abrió el mes

Rama `fix/descarga-de-documentos`, desde main `21755fa` (#41 mergeado). PR #42 contra main, sin merge. Migraciones `0075` y `0076`, **solo DDL** (ningún `insert`/`update`/`delete` de datos). No se tocó el motor de plata.

**Por qué no se pudo bajar el paquete en la demo del 12/11:** los PDF y el ZIP de Las Cortaderas **sí se generaron** (340 boletas, informe y un ZIP de 37,9 MB). Lo que fallaba era la descarga: `CONTENT_TYPE_POR_EXTENSION` no tenía `zip` y `urlFirmada()` rechazaba la clave al firmar, así que `GET /api/paquetes/[periodoId]` daba 500. Evidencia en `tmp/demo-2026-11-12/` (fuera del repo, en `.gitignore`).

**Los Ceibos sin documentos (paso 3):** en la demo nadie entró a Los Ceibos (su id no aparece en el log de la web). El seed lo deja emitido sin pedir ningún trabajo. Reproducido en Envío con la web y el worker reales: «Preparar los PDF» encoló y generó las 40 boletas en 4 s, el paquete se encadenó solo, y «Armar el informe» lo armó en 1,5 s. **Encolan bien: no se cambió nada.**

**Qué quedó:**
- **El ZIP se descarga:** `zip: "application/zip"` en la tabla. `extensionesDeLasClavesValidas()` lee las extensiones de los patrones de clave, y un test exige que todas tengan content-type: el próximo patrón nuevo no repite el 500. Ninguna otra clave válida tenía una extensión desconocida (pdf, jpg, jpeg, png, zip). Tests: `packages/almacenamiento/src/content-type.test.ts`, el caso `.zip` contra MinIO en `test/s3.test.ts`, y `apps/web/src/app/api/paquetes/[periodoId]/route.test.ts`. Los vi fallar sacando `zip`.
- **Los PDF en pantalla, sin pantallas nuevas:** columna «PDF» («Bajar») en Boletas de un mes emitido, y «Descargar» del informe en Envío, paso 2. Van por `/api/documentos/[id]` (RLS, descarga registrada, URL firmada de 90 s), y se muestran **a los mismos roles que el paquete** (`puedeBajarLosPdfDelPeriodo`, `panorama.puedeDistribuir`).
- **BL-035 a — sin duplicados (`0075`):** índice único de la boleta por liquidación y del informe por período. `registrarDocumentoEmitido` hace `on conflict do nothing` y devuelve `null` solo si de verdad está la hermana; cualquier otro choque se rechaza como antes. El worker lo cuenta como «ya estaba». La base local no tenía duplicados.
- **BL-035 b — la espera de Envío en el servidor:** `aQueEspera`, `exigirQueNingunOtroPasoCorra` y `PASOS_DEL_ENVIO` en `servicios/trabajos.ts`. Una sola regla para la pantalla y las cuatro acciones; código `paso_en_espera` con salida a Envío.
- **BL-035 c — la cifra «vigente» de Cuota del barrio:** `cuotaFijaVigente(tx, barrio, { aHoy: true })` lee la que rige hoy (el mismo criterio que la columna Estado del historial). En Los Talas ahora dice $ 382.000 «vigente desde 10/2026», y el cambio programado de 12/2026 va aparte.
- **BL-033 del titular — quién abrió el mes (`0076`):** `periodo_expensa.abierto_por`, escrito por el trigger de insert desde `app.current_user_id()` y fijo. El Resumen dice «Abierto por X», o «Se abrió solo al entrar X» si lo abrió `abrirMesEnCurso` (`NOTA_ABIERTO_AL_ENTRAR`).
- **Tests de base:** `packages/data/test/encargo-14.test.ts` (unicidad, choque ajeno, roles de los enlaces, espera, `abierto_por`) y dos casos en `cuota-fija.test.ts`.
- **Revisiones:** `security-engineer` (sin bloqueantes; se tomaron los roles de los enlaces y el choque ajeno) y `code-reviewer` (se tomaron el rótulo de la apertura automática, el informe desde el panorama, la tabla de cuota sin vigente, comentarios y la salida de `paso_en_espera`).

**Decisiones tomadas sin el titular:**
1. **«BL-033» tenía dos sentidos.** En el repo, BL-033 era `security invoker` en `capital_pendiente` (cerrado el 2026-11-05). El del encargo 14 es «quién abrió el período». Se implementó el del encargo y se lo llama «BL-033 del titular» en el código.
2. **«Abierto por X» va sin fecha:** el `created_at` de un período sembrado es el día del seed, posterior a su emisión retrodatada, y la pantalla diría que se abrió después de emitirse. Los períodos anteriores a `0076` no muestran autor: no se inventa.
3. **La espera de Envío vive en el servicio y no en el trigger:** el trigger no distingue quién encola, y el encadenado automático del paquete (`encadenarElPaquete`) no se tiene que frenar porque el informe siga corriendo. Las precondiciones de integridad siguen en la base. Entre el chequeo y el encolado hay una ventana (dos pestañas a la vez); la integridad la sostiene `uq_trabajo_pendiente`.
4. **El aumento de cuota se sigue calculando sobre la última cargada** (con un programado, la programada), como antes. El panel lo dice.
5. **Los enlaces de PDF se muestran a la administración del barrio**, como el paquete. La RLS de `documento_emitido` es más amplia desde `0027` (operador, contador y auditor leen boletas e informes, por la pantalla Documentos) y **no se tocó**: cambiarla es una decisión de producto.
6. **La evidencia de la demo** (`tmp/demo-2026-11-12/`) quedó fuera del repo, en `tmp/`, que está en `.gitignore`.

**Pendientes:**
- **BL-035:** cerrado en este encargo (a, b y c). Queda de su revisión: una limpieza de objetos huérfanos del almacenamiento (boletas sin fila tras una carrera de workers o un proceso muerto entre el `put` y la fila), y decidir si contador y auditor deben poder bajar boletas sueltas (decisión 5).
- **Encargo 13:** sus pendientes chicos que estaban escritos (los de BL-035 y BL-033) se cerraron acá. No queda nada del encargo 13 anotado en el repo.
- **#41 mergeado** (`fix/ensayo-t2-pantallas`, `21755fa`): este PR sale de ahí.
- Si un día se regeneran documentos (ADR-0001 §6), `0075` tiene que pasar a excluir la fila reemplazada.
- `periodo_nace_en_borrador` no anula `distribuida_por` al insertar (viejo, impacto mínimo): agregarlo en la próxima migración que la toque.
- Siguen del backlog anterior: el costo de `insert into item_liquidacion` en la emisión y `tomarTrabajo({ soloDelBarrio })`, que solo usan los tests.

---

## 2026-11-05 — Ensayo de T2: el envío, la velocidad, la navegación y BL-033 (encargo de noche)

Dos PR encadenados desde main `a0784b2`:
- **#40 `fix/ensayo-t2`:** el envío y la velocidad (pasos 2, 3, 7 y 8).
- **`fix/ensayo-t2-pantallas`:** sale de la punta del #40, con la navegación, la cuota, «No cobrar el interés», el seed y estos docs (pasos 4, 5, 6, 9 y 10).

Migraciones `0073` y `0074`, solo DDL.

**Por qué no avanzaban los PDF y el informe:**
- **Las Cortaderas, «0 de 340»:** el trabajo de PDF quedó huérfano.
  - Lo tomó un proceso del worker que murió enseguida. El informe lo tomó otro proceso 5 s después, y eso solo pasa si el proceso se reinició.
  - `worker:dev` corría con `node --watch`, y en Windows un reinicio mata el proceso sin apagado ordenado.
  - La cola lo daba por muerto recién a los 10 minutos, y sin reintentarlo.
- **Los Talas, «Armar el informe» no hacía nada:** fallaba en el acto, por tres causas.
  - Sumaba la expensa sin `subtotal_cuota_fija`, así que el grupo quedaba negativo y Zod lo rechazaba.
  - Con eso arreglado, la sección C desbordaba 23 px: la aclaración de una línea larga con una cifra de ocho dígitos.
  - Un barrio con resultado cero tampoco podía emitir el informe, por la regla «un hueco no es un cero».

**Qué quedó (#40):**
- **El latido de cada trabajo (`0073`, `apps/worker/src/servidor/cola.ts`):**
  - Sin latido hace un minuto, PDF, informe y paquete se reencolan solos, hasta 3 intentos.
  - El envío por correo y el recibo, no: siguen con el techo de 10 minutos y quedan `fallado`, con su botón.
  - Todo trabajo vence a los 10 minutos de arrancado, aunque lata.
  - La corrida tomada (id e intento) es la ficha de propiedad de avanzar, latir y terminar.
- **La bomba de la cola** pasó a `apps/worker/src/bomba.ts`; `main.ts` la arma. `worker:dev` ya no usa `--watch`, y `dev:recarga` lo conserva.
- **Envío:**
  - Cada paso dice lo que hizo el worker: en cola, demorado (con la pregunta de si el worker está andando), corriendo con su avance, interrumpido o fallado.
  - Solo un paso que corre de verdad apaga los botones de los otros, que dicen a qué esperan.
- **Velocidad (`0074`):**
  - `app.capitales_pendientes(barrio)` y `app.intereses_pendientes(barrio)`: las mismas expresiones que las escalares, para todo el barrio en una consulta.
  - Las usan `deudaALaFecha`, `diasDeAtrasoPorUnidad` y `conteosDelMes`.
  - `dba-data` las comparó fila por fila (6840 liquidaciones y 311 intereses, sin diferencias) y miró los planes.
- **Boletas:** la vista previa se calcula una vez. Arriba van el total y la cantidad, y los filtros y la boleta de ejemplo andan en el navegador (`boletas/tabla.tsx`, con `FiltroDeListaBoton` y `ElegirEnLaLista` en `packages/ui`).
- **Paso 7:** seis `Promise.all` sobre una misma transacción pasaron a ir en serie. La **regla 16** del gate exige `// paralelo: conexiones distintas — <motivo>` arriba de todo `Promise.all` en web, data y worker; la vi fallar.
- **BL-033:** `app.capital_pendiente` ya era `security invoker` desde `0064`. Lo confirmé en la base (un operador de Los Aromos recibe vacío por una liquidación de Los Talas) y queda un test entre barrios en `circuito-deuda.test.ts`.

**Qué quedó (PR de pantallas):**
- **Barra lateral del barrio:** «Liquidación actual · todos los barrios» debajo de la línea.
- **Inicio:** se fue «Ir al mes»; el chip del mes queda como información.
- **«1 bloqueo · 2 avisos»** (`bloqueosYAvisos`, en `etiquetas.tsx`): en el Resumen y en «Liquidación actual». La lista cuenta los avisos con `avisosDelMes`, lecturas cortas sin la vista previa.
- **Historial de la cuota:** columna Estado (Programada, Vigente o Anterior) y «Carga inicial» cuando no hay quién la aprobó.
- **«No cobrar el interés»:**
  - Sin unidad y fecha, los renglones van deshabilitados y un solo texto dice qué falta.
  - Al recalcular queda el importe anterior, siempre de la misma unidad.
- **Estado de cuenta:** `accionDelPago` (`cobros/[unidad]/accion-del-pago.ts`) decide «Anular» o «Lo anula un administrador…».
  - La pantalla lo usa, y lo prueban un test de unidad y un test de base: lo que lee el operador.
  - El caso en dos partes del seed va siempre en Mza 2 · Lote 12 de Los Aromos, y si deja de servir, el seed lo dice.
- **Seed:** la contadora (Silvia Aguirre) ve también Las Cortaderas.

**Tiempos medidos (Postgres local, con un script de medición que corre `boletasDelMes` y `emitirMes` en una transacción que se deshace; no quedó en el repo):**

| Barrio | Antes: vista previa / emisión | Después: vista previa / emisión |
|---|---|---|
| Los Aromos (460) | ~15 s / ~15 s (una corrida dio 8,7 s) | ~2,5 s / ~2,4 s |
| Las Cortaderas (340) | ~11 s / ~10,6 s | ~1,6 s / ~1,2 s |

La cadena real de Las Cortaderas, con el worker y Chromium: PDF 85 s, informe 2,8 s y paquete 13,6 s, cerca de 1 min 42 s en total.

**Decisiones tomadas sin el titular:**
1. **Puente de conciliación en cero:** se acepta cuando todas las cifras conocidas son cero, y la plantilla imprime «sin conciliar» en vez de «$ 0,00». Es lo más chico que deja emitir el informe sin afirmar un cierre. Conviene que lo mire `contador`.
2. **La aclaración de la sección C del informe se parte en renglones,** solo en esa sección. La boleta no se tocó.
3. **`worker:dev` corre sin `--watch`**, porque en Windows los reinicios espurios mataban trabajos. Quien desarrolla el worker usa `pnpm --filter @admin-barrios/worker dev:recarga`.
4. **El envío por correo y el recibo no se reencolan solos**, para no mandar dos veces ni quemar un número de recibo.
5. **«Cargar el padrón» sigue en la tarjeta de un barrio sin padrón.** El pedido era «un solo enlace, al Tablero», pero ese enlace solo aparece en un barrio sin padrón, que no tiene mes, y es el único camino para empezar. Una tarjeta con mes tiene un solo enlace.
6. **«1 bloqueo · 2 avisos» en «Liquidación actual»** cuenta los avisos con lecturas cortas (`avisosDelMes`). Los bloqueos siguen siendo los que se ven sin calcular la vista previa.
7. **BL-033 no necesitó migración propia:** `0064` ya lo había cerrado. Va el test entre barrios, y `0074` nace `security invoker`.

**Backlog (de las revisiones):**
- Un índice único de `documento_emitido` por liquidación (boleta) y por período (informe), contra duplicados si dos workers corren a la vez. Antes hay que revisar que la base no tenga duplicados.
- La espera de los botones de Envío y «el paquete al día» se cumplen solo en la pantalla: llevarlos a la acción o al trigger.
- El costo que queda en la emisión es `insert into item_liquidacion`, unos 1 s, por la RLS, un trigger y las FK por fila. `dba-data` propone opciones de costo bajo a medio.
- `tomarTrabajo({ soloDelBarrio })` solo lo usan los tests: se puede pasar a un helper.
- La cifra «vigente» de Cuota del barrio (`cuotaFijaVigente`) muestra la versión programada cuando hay una: el trigger de `0007` cierra la anterior al cargarla. El historial ya dice bien cuál es la vigente; la cifra es previa a este encargo.

---

## 2026-11-04 — T2: el circuito del mes (D1, D3, D4, D5), en dos PR encadenados

**PR 1 `feat/circuito-del-mes` (servicios)** desde main `96af34b`; **PR 2 `feat/circuito-del-mes-pantallas`**
sale de la punta del PR 1. Especificación: la maqueta aprobada
`coordinacion-admin-barrios/maquetas/mes-liquidacion.html`. ADR-0011 (`docs/arquitectura/11-circuito-del-mes.md`)
tiene el detalle. Migraciones `0071` (columna nullable `motivo_vencimientos`) y `0072` (los vencimientos
de un mes emitido se congelan). Sin DML.

**Qué quedó:**
- **D1, emitir calcula** (`circuito-del-mes.ts`).
  - `boletasDelMes`: vista previa = la emisión entera en un savepoint, con rollback.
  - `emitirMes`: traba el período y los cobros del barrio, calcula, valida y firma.
  - Huella contra la última vista previa: si cambió, `emision_con_cambios` dice qué entró y el total de
    antes y de ahora, y se confirma con una casilla.
  - El motor no cambió.
  - Los importes son, al centavo, los del circuito viejo (test).
  - Emitir Los Aromos traba el barrio entre 7,3 y 7,9 s.
- **El mes se abre solo** (`abrirMesEnCurso`, al entrar a Liquidación). El segundo vencimiento no tiene
  configuración en el barrio: queda vacío y se carga en «Cambiar».
- **D3:** «Revisada» y «Borrador» se ven como «Preparando»; los datos no se tocan.
- **D4:** la cuota en Configuración del barrio (`configuracion/cuota`) con el historial
  (`historialDeCuota`). «Valor de la expensa» se fue (redirige).
- **D5:** al emitir se encolan los PDF de las boletas y el informe; el worker encola el paquete al
  terminar las boletas (`encadenarElPaquete`). Enviar es la única acción.
- **Pantallas:**
  - Inicio con el chip del mes.
  - «Liquidación actual» en la barra de la administración.
  - La ficha del mes: cabecera común en `[periodo]/mes.tsx`; pestañas Resumen, Gastos y pagos, Cargos y
    descuentos, Boletas y Envío; los diálogos de emitir, vencimientos y enviar.
  - «Meses anteriores» es la lista de períodos.
  - Se fueron «Generar el borrador», Revisión, Documentos, Distribución y «Nuevo período»; sus rutas
    redirigen.
- **BL-031 (a):** con «No cobrar el interés» desmarcada, sus renglones atenuados y sin tocar.

**Decisión del titular (2026-11-04):** un gasto extraordinario sin respaldo de asamblea **avisa, no
bloquea**, como decidió `0007`, aunque la maqueta lo mostraba como bloqueo. Para que la demo tenga a Los
Aromos «Preparando», el seed le da de alta una unidad sin coeficiente (un bloqueo real).

**Revisión (`security-engineer` y `code-reviewer`) aplicada:**
- «Liquidación actual» ya no calcula vistas previas: usa `bloqueosALaVista` (lecturas cortas, sin
  candados). Era el bloqueante de seguridad: agotaba el pool y trababa la carga de gastos.
- La cabecera calcula la vista previa solo en Resumen y Boletas.
- Contador y auditor ven «la vista previa la calcula la administración», no un bloqueo falso.
- Un fallo técnico ya no se muestra como «bloquea».
- La salida de un bloqueo sale de su código.
- Emitir redirige a Envío desde la acción.
- Envío:
  - sigue refrescando hasta que el worker encola el paquete;
  - avisa si el paquete quedó desactualizado;
  - no ofrece botones a quien no puede;
  - el refresco se pausa con la pestaña oculta y se detiene a los 15 minutos.
- Fechas de emisión formateadas.
- La cuota:
  - «Cancelar» vuelve al mes de origen;
  - el aumento muestra su signo;
  - el formulario se muestra solo a quien puede.
- Los renglones de «No cobrar el interés» vuelven marcados después de un error.
- Se borraron las acciones sin uso (`crearPeriodoAction`, `generarBorradorAction`,
  `emitirPeriodoAction`), los imports muertos y la tarjeta sin uso de `packages/ui`.

**Backlog de la revisión (no bloquea):**
- `periodo_expensa` no guarda quién abrió el mes (`creado_por`).
- Liquidación abre el mes en un GET: es idempotente, pero un prefetch explícito lo dispararía.
- `app.capital_pendiente` (0062) es security definer sin filtro de tenant: un oráculo previo a T2.
- Un mensaje de confirmación repetido cuenta lo que entró desde la primera vista previa.

**Límites conocidos:**
- La vista previa cuesta lo mismo que emitir (~7,5 s en Los Aromos), casi todo `deudaALaFecha` bajo
  RLS. Las pantallas la cargan en diferido (Suspense).
- Mientras se calcula una vista previa, el período queda trabado como al generar: un gasto que se carga
  en ese momento espera.
- «Liquidación actual» calcula una por barrio que se está preparando, en paralelo.
- Optimizar `deudaALaFecha` queda para `dba-data`.
- La boleta de ejemplo de la vista previa muestra los totales por rubro, no cada gasto. «Descargar
  planilla» y «Ver como PDF» de la maqueta no están (no hay un PDF de una boleta sin emitir).
- La pestaña «Gastos y pagos» es la de gastos de siempre: el camino único de gastos y pagos es D2
  (tanda T3).

**Nada se miró en un navegador:** no puedo abrir una sesión sin el `.env`. La guía de prueba tiene una
tabla por pantalla (sección «Circuito del mes (T2)»).

---

## 2026-11-04 — Encargo 11: condonación en dos partes (BL-030 j), mes del servicio (BL-030 k) y permiso de anular

**Rama `feat/condonacion-y-mes-del-servicio`, desde main (`20eb156`).** Migración `0070`.

**Decisión del titular (2026-11-04), por pregunta con ejemplo en números:** «interés anterior» es
**todo el interés que la unidad debía antes de registrar el pago**, haya salido o no impreso en una
boleta. Se descartaron «solo lo impreso en boleta» (dejaba sin renglón el interés de un pago parcial
anterior) y «proporcional a la boleta» (una cuenta nueva que no coincide con la imputación). Ojo: es
«antes de registrarlo», no «antes de la fecha del pago»; con un pago cargado con fecha vieja también
condona interés devengado después de esa fecha (security-engineer y code-reviewer lo marcaron; queda
así, escrito).

**Qué quedó:**
- **j. «No cobrar el interés» en dos partes** (`deuda.ts`).
  - `imputarPagoConInteres` condona el interés de este atraso (los tramos que cierra el pago) y,
    aparte, lo pendiente de cada fila de interés anterior (`interesPendienteDeUnidad`, leído antes de
    registrar los tramos). Todas las filas van a `interes_condonacion` con el `pago_id`, así que
    `anularPago` (sin cambios) las anula juntas.
  - `registrarEImputarPago` recibe `condonar: { delPago, anterior }`. Sin decir: solo el de este pago,
    como antes. Con las dos en falso y «No cobrar» marcado, rechaza (`dato_invalido`).
  - La confirmación se pide también si solo se condona interés anterior (aunque no haya atraso). El
    título pasó a «Revisá el interés antes de registrar el pago.». La huella de cifras incluye las dos
    partes.
  - Pantalla: casilla «No cobrar el interés» y dos renglones marcados con su importe, que trae
    `interesQueSePuedeNoCobrarAction` (solo lectura) al elegir unidad y fecha.
  - `listarPagosDeUnidad` trae `interesCondonadoAnterior` (condonaciones del pago sobre interés que no
    devengó ese pago). El «Listo:» y el diálogo de anular (`textos-de-cobros.ts`) dicen las dos partes;
    con solo la de este atraso, el texto es el de antes.
- **k. «Mes del servicio»** (`orden_pago.mes_servicio`, `YYYY-MM`, nullable, check de formato,
  congelado fuera de `pendiente` por un trigger propio). Se carga en Nueva orden y se ve en el detalle y
  la lista de órdenes, en Gastos, en la boleta (renglón de aclaraciones) y en el informe, con
  `etiquetaDelMesDelServicio` («Servicio de octubre/2026»). El ajuste de una anulación no lo lleva.
- **Permiso (`0070`).** `app.pago_antes` rechaza anular un pago con condonación vigente si quien anula
  no es administrador (`app.pago_tiene_condonacion_vigente`, security definer, sin oráculo entre
  barrios). El UPDATE de `app.interes_condonacion_antes` también pasó a solo administración. Código
  `pago_con_condonacion_solo_admin`. En el estado de cuenta, el operador ve «Lo anula un administrador
  porque tiene interés condonado».
- **Seed (Los Aromos):** un pago con las dos partes condonadas (la unidad la dice la consola) y la
  orden de la reparación del tablero con mes del servicio del mes anterior.

**Panel:** `security-engineer` sin bloqueantes; `code-reviewer` sin bloqueantes. Se aplicaron: el
título neutro de la confirmación, la regla «al menos una parte» también en el servicio, el test de
aislamiento de la función nueva y quitar `repartoSinInteres`, que quedó sin uso.

**Backlog (no bloquea):**
- La policy `interes_condonacion_upd` todavía admite operador (lo frena el trigger): alinearla.
- El alta de una condonación no exige que su pago esté vivo (hoy no es explotable: nace en la misma
  transacción).
- Un operador puede anular imputaciones sueltas de un pago vivo (previo a este encargo).
- Los dos renglones se ven marcados aunque la casilla principal esté desmarcada (el servidor los
  ignora): atenuarlos.
- `RegistrarOrdenPago` es `z.input`: `numeroFactura` y `mesServicio` quedan como `unknown` para quien
  llama.

**Nada se miró en un navegador.** La tabla de qué probar está en `docs/producto/guia-de-prueba.md`,
sección «Condonación en dos partes, mes del servicio y permiso de anular (encargo 11)».

---

## 2026-11-04 — Encargo 10: ajustes del ensayo del titular (BL-030 a–h) y anular un pago desde la pantalla (BL-029)

**Rama `feat/ajustes-del-ensayo`, desde la punta del #35 (`ee91980`).** Hasta que el #35 se mergee,
su diff aparece también en este PR. Sin migraciones. El motor de plata no se tocó: el orden del reparto
en `liquidacion.ts` quedó a propósito como estaba (decide a qué unidad va el resto de los centavos).

**Qué quedó, paso por paso:**
- **a. Campo de importe.** Lo hace `CampoMonto`, el único de la app para importes.
  - El punto del teclado numérico escribe la coma y deja el cursor después. Usa el `beforeinput`
    nativo: el de React no trae `data` en Firefox, y ahí `1234.56` se guardaba como `123.456,00`.
  - Las funciones puras viven en `shared/dinero.ts`: `tipearEnMonto` y `reenmascararConCursor`.
  - Una coma nunca recorta el importe. Si ya hay una coma, o si quedarían más de dos dígitos después,
    no entra.
  - El mensaje técnico de `montoSchema` (`MENSAJE_MONTO_TECNICO`) no llega a la pantalla: lo traduce
    `mensajeParaPantalla` en `acciones/resultado.ts`. El esquema no se cambió porque lo espera
    `ataques-escritura.test.ts`.
- **b. Registrar un pago y condonar** vuelven al estado de cuenta con un «Listo:» de una línea.
  - Usan `?listo=pago&id=` y `?listo=condonacion&id=`.
  - El texto sale de las filas leídas bajo RLS: `listarPagosDeUnidad`, que ahora trae `aCapital`,
    `aInteres`, `interesCondonado` y `anulacion`, y `condonacionDeUnidad`. Se arma en
    `componentes/textos-de-cobros.ts`.
  - `condonarInteres` devuelve además `condonacionId`, la primera fila del acto.
- **c. Búsqueda** (`busqueda-de-unidad.ts`, compartida por Cobros y Padrón):
  - «Mza 1», «mza 1» y «1-» traen la manzana 1 exacta. «Mza 1 Lote 2» trae esa unidad.
  - El código de pago se encuentra con o sin ceros y con o sin verificador.
  - Un número solo se busca como código o como documento, no como manzana.
  - Apellidos y CUIT con guion siguen buscando por titular.
- **d. Orden natural** (`orden-de-unidades.ts`) en Cobros, Padrón, liquidaciones, cargos, cuota fija,
  envíos, documentos y vista de boletas. **No** en el reparto.
- **e. Cobros** tiene los filtros «Con deuda vencida» y «Al día», y la columna «Vencido».
  - El resumen separa la deuda vencida del saldo a vencer.
  - Lo vencido sale de `deudaVencidaPorUnidad`, que usa el mismo fragmento SQL que
    `deudaVencidaDelBarrio` (`vencidoPorUnidad`). La cuenta no cambió.
- **f. Casilla** «No cobrar el interés» alineada con los campos de al lado (`Casilla enFilaDeCampos`).
- **g. Condición fiscal** de una lista (`CONDICIONES_FISCALES` en `shared/escrituras.ts`).
  - Un valor viejo se ofrece tal cual al editar.
  - El esquema sigue aceptando texto, para no perder los valores viejos.
  - El seed tipa contra la lista.
- **h. Gastos:** el ajuste de una orden anulada dice «Por la anulación de la orden de pago de …», con
  enlace (`esAjusteDeAnulacion` en `listarGastos`).
- **BL-029. Anular un pago** desde «Pagos registrados», para quien registra pagos.
  - El diálogo muestra el importe, la imputación, la condonación que se anula, el saldo antes y
    después, y pide el motivo.
  - Usa `anularPago` sin cambios. Lo agrega la acción `anularPagoAction`, y el diálogo es la isla
    `cobros/[unidad]/anular-pago.tsx`.
  - «Ver anulados» (`?anulados=1`) muestra la fecha y el motivo.

**Panel:**
- `security-engineer` aprobó sin bloqueantes. Se aplicaron sus observaciones:
  - el pago anulado muestra solo lo que se anuló con él (`anulado_at is not distinct from`);
  - el «Listo:» de la condonación lleva su id;
  - tests de permisos: otro barrio, contador, auditor y propietario.
- `code-reviewer` pidió cambios; se aplicaron:
  - la coma que recortaba el importe;
  - la búsqueda que perdía apellidos con guion;
  - la condonación parcial que dejaba el formulario trabado;
  - una sola consulta de lo vencido;
  - Android con composición;
  - la condición fiscal con espacios;
  - el doble «Anular».
- Su riesgo 6 («Saldo a vencer» negativo) no aplica: `saldo_uf` se mueve solo con imputaciones y
  condonaciones, así que un pago sin imputar no baja el saldo.

**Para decidir (no bloquea):**
- **Operador y condonaciones.** Un operador puede anular un pago registrado con «No cobrar interés», y
  con eso anula una condonación que solo un admin puede crear. Viene de `0068`. Cambiarlo es una
  migración de permisos, o esconder «Anular» al operador en ese caso. Es una decisión de producto.
- **«Ver anulados»** no muestra quién anuló. El dato está auditado en la base.
- **`%` y `_` tipeados en la búsqueda** funcionan como comodines. Solo afecta al propio barrio, y ya
  pasaba antes.

**Nada se miró en un navegador.** Las pantallas, el diálogo y la casilla los verifica el usuario. La
guía tiene la tabla de qué probar (`docs/producto/guia-de-prueba.md`, «Ajustes del ensayo del
titular»).

---

## 2026-11-04 — Encargo 9, PR 2: condonación anulada con el pago y concurrencia de cobros (P5, BL-022 f y g)

**Rama `fix/cobros-condonacion-y-concurrencia`, desde `origin/main` 1b51bf6.** No choca con el PR 1
(#34). Migraciones nuevas, solo de esquema y funciones, sin cambiar filas:
- `0068_cobros_condonacion_y_obligado`;
- `0069_cobros_endurecimiento`, que corrige lo que pidió `security-engineer` sobre la 0068.

El motor de plata no se tocó.

**Qué quedó:**
- **P5.** `anularPago` anula también la condonación registrada con «No cobrar interés», con el mismo
  motivo y sin borrar.
  - `interes_condonacion` suma `anulado_at`, `anulado_por` y `motivo_anulacion`.
  - El trigger acepta solo esa edición, solo si el pago ya está anulado, y copia el motivo del pago.
    Devuelve el importe a `saldo_uf`.
  - `app.interes_pendiente`, `app.v_estado_cuenta_uf` e `interesCondonadoEnElPeriodo` ignoran las
    anuladas. El interés vuelve a estar adeudado, y el estado de cuenta y `saldo_uf` coinciden.
  - Si el pago se vuelve a registrar, la condonación anulada no revive y se decide de nuevo. Pero
    «No cobrar interés» alcanza solo al interés que devenga el pago nuevo (cero si es el mismo día),
    así que lo que había condonado el pago anulado queda adeudado y se condona desde el estado de
    cuenta. **A confirmar con la coordinación si es lo esperado.**
- **BL-022 f.** `app.serializar_cobros_de_unidad` es un candado por unidad: `pg_advisory_xact_lock`
  con espera máxima de 5 s, y solo si quien llama ve la unidad. Lo toman `registrarEImputarPago` e
  `imputarPagoConInteres`.
  - Dos pagos simultáneos quedan uno detrás del otro, y el segundo imputa con lo que dejó el primero.
  - Si la espera vence, sale «Se está registrando otro pago de esta unidad; probá de nuevo»
    (`pago_concurrente`).
  - Antes, el segundo fallaba con «supera el saldo pendiente de la liquidación ($ 0.00)» y no se
    registraba.
- **BL-022 g.** El obligado de un pago tiene que ser titular de la unidad a la fecha (`desde <= fecha
  <= hasta`, con `hasta` inclusive). Lo controlan el servicio (`registrarPago`) y la base
  (`app.pago_antes`, con `app.obligado_titular_a_la_fecha`, acotada al barrio de quien pregunta).
  - Un pago sin obligado pasa.
  - Los pagos del seed no llevan obligado, así que no hubo que corregir nada.

**Tests** (`apps/web/test/confirmaciones-cobros.db.test.ts`, +10). Sin el arreglo fallaban 8 de los 9
primeros; el de titular vigente pasa en los dos casos. Con el arreglo pasan todos.

**Panel:** `security-engineer` aprobó con observaciones, y todas se aplicaron en 0069: el oráculo
entre barrios, el candado sobre unidades ajenas, el motivo copiado del pago y `pg_temp` en el
`search_path` de las funciones nuevas.

**Pendiente:**
- Las condonaciones de pagos anulados antes de 0068 siguen vivas. Hoy hay 0 en local; si aparecen en
  otra base, hace falta una corrección de datos auditada.
- `TEMP` de PUBLIC y `pg_temp` en las otras unas 74 funciones security definer del repo: defensa en
  profundidad, a decidir aparte.
- El pago de un tercero o de un ex titular se registra sin «A nombre de»: el recibo no sale a su
  nombre.

---

## 2026-11-03 — Encargo 9, PR 1: seed completo y ajustes de navegación

**Rama `feat/seed-completo-y-ajustes`, desde `origin/main` 1b51bf6.** Sin migraciones. El motor de plata
no se tocó. Nace del ensayo de T1 del titular, que se trabó porque la demo no traía proveedores,
órdenes de pago ni pagos.

**Qué quedó:**
1. **Seed** (`packages/data/scripts/seed-demo.ts`). En Los Aromos y Las Cortaderas:
   - 7 proveedores con CUIT y CBU de prueba válidos; «Recolectora del Valle S.A.» está inactivo.
   - Órdenes de pago en todos los estados: 2 pendientes, 1 aprobada (su gasto en el borrador), 1
     pagada y 1 rechazada con motivo.
   - 1 orden anulada **de un mes emitido**: se aprobó antes de emitir y se anuló después, así que su
     ajuste está en el borrador (P2).
   - Las Cortaderas también tiene el mes en curso en borrador, con gastos a mano y de órdenes.
   - Un pago anulado. Esa unidad ya no recibe la bonificación por pago en término.
   - Un cargo vigente y uno anulado.
   - En Los Aromos, además, «No cobrar interés».

   Todo entra por los servicios, sin saltear triggers. Al terminar, el seed imprime qué unidad y qué
   proveedor usar en cada prueba en vivo. Idempotente, verificado por `tests/volumen/seed-demo.test.ts`
   (proyecto `volumen`): siembra dos veces, compara las cantidades y exige un registro de cada estado.
   «Generar el borrador» anda en los dos barrios con el ajuste de la orden anulada incluido.
2. **Altas con el patrón lista + botón**: proveedor (`proveedores/nuevo`), gasto (`gastos/nuevo`),
   cargo (`cargos/nuevo`), unidad (`padron/nueva`) y versión de coeficientes (`padron/coeficientes/nueva`).
   - «Cancelar» es un enlace a la lista.
   - Al guardar, `useVolverAlGuardar` hace `router.replace` a `conListo(lista, alta, id)`. La lista
     arma el «Listo:» con sus filas leídas bajo RLS (`leerListo`, `rutas.ts`): de la URL no sale texto.
   - La carga de gastos muestra los 5 últimos cargados y el total, para no duplicar (era lo que daba
     el desplegable). Ordena por `cargadoAt`, que es nuevo en `GastoDelPeriodo`.
   - El resumen del período lleva directo a las altas.
3. **Migas**: `RutaDeMigas` (packages/ui) exige `href` en todo tramo menos el último. El compilador
   marcó cuatro pantallas, que se corrigieron. Se sacó la miga vieja duplicada del alta de barrio.
4. **Barra de la administración** cuando no hay barrio elegido: inicio, alta de barrio y
   `/configuracion` sin barrio. Tiene «Barrios» y «Configuración general · todos los barrios», y esta
   última solo aparece si `listarAdministracionesVisibles` devuelve algo. El inicio usa esa misma
   condición para su botón.
5. **Cobros**: «Registrar pago» ya estaba en la cabecera desde T1, sin cambios.

**Panel:** `code-reviewer`. Se aplicó: la bonificación a la unidad del pago anulado; el orden de los
últimos gastos; los enlaces del resumen; que el formulario se vaya con `ok` en gastos y cargos (un
segundo clic creaba otro); el enlace de respaldo en los avisos; «cómo entra» la unidad en el «Listo:»
del padrón; y el aviso duplicado de sin acta.

**Pendiente / a mirar:**
- El acuse del cargo perdió el tope y el importe congelado: la lista muestra la fila y el «Listo:»,
  pero no esos dos datos.
- El `?listo=` queda en la URL hasta que se navega a otra pantalla.
- Que gastos salga de la lista contradice el argumento viejo de `relevamiento-liquidacion.md` §8.
  Hoy lo compensa el panel de la página de carga.
- Nada se miró en un navegador. Las páginas nuevas y los avisos los verifica el usuario.

---

## 2026-11-03 — Encargo 8, T1: un solo kit y la navegación de las maquetas (BL-025 a, d y e)

**Rama `feat/kit-y-navegacion`, basada en `fix/plata-liquidacion` (T0)** y no en main: la migración
`0067_orden_pago_motivo_rechazo` (columna nullable `orden_pago.motivo_rechazo`; rechazar exige motivo,
y queda congelado) se apoya en la función de transición de `0066`. Mergear T0 antes. El circuito del
mes (T2) no entró: espera su maqueta.

**Qué quedó (por paso):**
1. **Migas** (`packages/ui/src/migas.tsx`, prop `migas` de `EncabezadoDePagina`) en las 26 pantallas que
   dibujan; el mes con nombre sale de `nombreDelPeriodo` (`shared/fechas`, sin Intl). Conviven con la
   «vuelta» vieja de las pantallas del período (sacarla es T2).
2. **«Cancelar»** en todo formulario: `BotonCancelar` del kit en desplegables (cierra sin guardar) y
   enlace a la pantalla de origen en las páginas de formulario, apagado con el envío en vuelo.
   `?volver=` validado (`destinoDeVuelta`, `rutas.test.ts`). Acuse de OP nueva con «Ver la orden» y
   «Cargar otra».
3. **Un solo kit**: `Chip`, `Boton`/`clasesDeBoton` (con `sutil`) y `FilaDeCifras` en `packages/ui`;
   borrados `Chip`/`Tono`/`CLASE_CHIP` de `componentes/ui.tsx` y `CLASE_BOTON` de `formulario.tsx`. Las
   clases CSS huérfanas de los `.module.css` congelados no se borraron.
4. **Configuración general en `/configuracion`** (`leerConfiguracionGeneral({ administracionId })`,
   `listarAdministracionesVisibles`), sin tocar roles ni RLS. La administración: `?administracion=`
   validado contra las visibles → única → la del último barrio → la primera. Cookie `ultimo_barrio`
   (httpOnly, no autoriza nada) que escribe `/configuracion/desde/[barrio]`; la ruta vieja redirige.
   Selector con «{administración} · todos los barrios» y la opción «Todos los barrios».
5. **Proveedores** en la barra lateral.
6. **Diálogos de plata** (`DialogoDeConfirmacion`, `@base-ui/react/alert-dialog`): aprobar OP (importe,
   proveedor y en qué mes suma), rechazar con motivo (0067), quitar gasto (total antes/después, según
   el modelo) y desactivar proveedor (sus órdenes sin pagar).
7. **Filtros con conteo y búsqueda**: Cobros (manzana y lote, titular o código; con saldo / al día;
   una sola lista en vez de deudores + desplegable: **cambio de diseño a mirar**; columna «Código de
   pago»), OP por estado, Proveedores activos/inactivos y búsqueda, Cargos vigentes/anulados.
   `BarraDeFiltros`/`BusquedaDeLista` nuevas en el kit; la búsqueda de unidad es una sola
   (`servicios/busqueda-de-unidad.ts`) para padrón y Cobros.
8. **Estado de cuenta**: «Registrar pago de esta unidad» (`cobros/nuevo?unidad=`, validado) y enlace a
   la ficha.
9. **Textos**: sin «seed», «bug», «la base», «en esta versión», «cuando ese módulo exista»; plurales sin
   «(es)»; unidad «Mza 1 · Lote 2» (también en la planilla exportada); sello de emisión con hora del
   barrio (`app.en_hora_del_barrio`) y quién emitió; «S.A.»; «Generar recibo» fuera de la vista;
   `revisada` se muestra como Borrador (D3, el enum no cambió); Gastos según el modelo.
10. **Seed**: el alta de cada unidad es la fecha de su titular más antiguo y cada una tiene su evento
    `alta` en `padron_evento` (2.040 de 2.040).

**Panel:** `code-reviewer` (aplicados: «Cancelar» de enlace apagado con el envío en vuelo, enlace a la
ruta vieja, barra de `/configuracion` con un barrio de otra administración, mensaje propio del motivo
de rechazo, texto «prorrateo» en OP, redirects relativos, import sin uso) y `security-engineer`
(aprobado; aplicado B1 —un número de más de 15 dígitos en la búsqueda tiraba la pantalla— y los tests
B2/B3 de aislamiento de la lista de administraciones y de la búsqueda por titular).

**Pendiente / a decidir:**
- **Quién emitió en producción:** el nombre sale de `usuario_demo` (el elenco); en producción viene
  `null` y la pantalla omite el «por …» hasta que exista un directorio de usuarios.
- La búsqueda por titular deja inferir qué unidad es de quién a `operador`/`contador` (ya ven titulares
  al registrar un pago; si se quiere ocultar, es la RLS de `obligado`).
- La base no impide cargar una OP contra un proveedor inactivo (solo el desplegable).
- Patrones sin maqueta, a validar con la coordinación: «Cancelar» dentro de un desplegable, la variante
  filtrada de OP, el selector diciendo «todos los barrios», migas de las secciones del período.
- Nada de T1 se miró en un navegador: claro/oscuro, foco y diálogos los verifica el usuario.

---

## 2026-11-03 — Encargo 8, T0: arreglos de plata de la liquidación (BL-027, BL-022 a y b)

**Rama `fix/plata-liquidacion`.** Primera tanda del rediseño de la liquidación (BL-026). El motor
(`calcularLiquidacion`, `prorratearDetallado`, `validar_emision` v4, `resolver_aplicaciones`,
`registrarArrastreAlEmitir`) no cambió: calcula lo mismo. **Migración `0066_gasto_de_orden_pago`**
(solo funciones y un trigger; no toca filas).

**Qué quedó:**
- **P1, cuota nueva entre generar y emitir.** `emitirPeriodo` rechaza con `borrador_desactualizado`
  si la cuota que rige para el mes (`app.cuota_fija_version_del_periodo`) no es la del borrador.
  `leerPeriodo` devuelve la cuota DEL BORRADOR (`cuotaFijaVersionId`, `cuotaFijaUnica`) y
  `cuotaFijaMasNueva`; `estadoDelCierre` suma el bloqueo `cuota` (hecho opcional
  `cuotaCambioDespuesDelBorrador`). Test: `periodo-modelo-alta.test.ts` §6.
- **P2, OP anulada después de emitir.** El trigger asienta el ajuste negativo en el borrador abierto
  (como antes) y ahora lo describe «Anulación de la OP de {proveedor}, factura {n.º}» (sin uuid; las
  filas viejas no se tocan). La generación descuenta el ajuste de los gastos **del mismo concepto**
  antes del motor (`servicios/ajustes-orden-pago.ts`, puro): del gasto más grande primero, la línea
  dice «(se descontaron $ X por la anulación de la OP de …)», un gasto que queda en cero no se
  reparte. Si el concepto queda en negativo: `ajuste_supera_concepto`, nombrando OP, proveedor y
  concepto. **En cuota fija un ajuste ordinario no frena** (las ordinarias no se cobran; hallazgo de
  code-reviewer). Cuadra contra `validar_emision` porque lo repartido es la suma de `gasto_periodo` con
  el negativo incluido.
- **P3, el gasto de una OP no se quita.** Guarda en `borrarGasto`/`corregirGasto` (`gasto_de_orden_pago`)
  y trigger `app.gasto_de_orden_pago_intacto` (0066): para miembros de `app_request`/`app_job` no
  superusuarios, a profundidad 1, no se borra ni se cambia importe, concepto, período, proveedor ni
  la marca; no se inserta un gasto con marca de OP ni se le pone a uno manual. La anulación de la OP
  pasa porque corre adentro del trigger de `orden_pago` (`pg_trigger_depth() > 1`). La pantalla de
  gastos muestra «De la orden de pago de {proveedor}» con enlace, sin «Quitar».
- **P4.** Al anular una OP, el origen en `revisada` se trata como `borrador` (se borra el gasto).
- **Piso de cero.** Tests contra la base: un descuento mayor que la expensa no deja generar (el CHECK
  `cbu_no_supera_base_chk` ya lo frenaba, pero salía con el mensaje genérico: ahora `neto_negativo` con
  texto propio) y dos descuentos que juntos la superan no dejan emitir.
- **BL-022 a.** `anularPago` toma el pago `for update` y anula sus imputaciones de capital e interés
  con el mismo motivo, sin borrar. El estado de cuenta y `saldo_uf` coinciden al centavo.
- **BL-022 b.** El pedido de confirmación del pago tardío lleva `datos.cifras` (interés, días, reparto,
  sobrante, cobra/condona). `PedidoDeConfirmacion` lo devuelve en `__cifrasConfirmadas`
  (`CAMPO_CIFRAS_CONFIRMADAS`, filtrado del reenvío, no autoriza nada); si no coincide con las cifras
  de ese momento se vuelve a pedir, con «Las cifras cambiaron desde que se mostraron». Los montos del
  mensaje salen con `formatearMonto`.

**Tests:** `packages/data/test/plata-liquidacion.test.ts` (nuevo), `periodo-modelo-alta.test.ts` §6,
`apps/web/test/confirmaciones-cobros.db.test.ts` (+2), `ajustes-orden-pago.test.ts` y
`shared/liquidacion.test.ts` (+2). Sin los arreglos (servicios, traducciones y 0066 retirados) fallaron
9 de 30 en los tres archivos de base; con los arreglos, 30/30.

**Panel:** `code-reviewer` (aplicado: fija con ajuste ordinario, lock en anular pago, proveedor
congelado, texto sin «−» tipográfico, código propio, formato de montos) y `security-engineer` (apto;
aplicado M1 —no fabricar ajustes por insert/update— y M2 —proveedor—).

**Pendiente (no se arregló, por los motivos para frenar del encargo):**
- **Datos viejos (motivo b):** pagos anulados ANTES de este cambio siguen con imputaciones vivas que
  bajan `saldo_uf`. Hace falta una corrección de datos con motivo y autor de sistema; oráculo:
  `pago.anulado_at is not null and exists imputación viva`. Es una migración de datos: decide la
  coordinación.
- **Otro hueco de plata (motivo f):** `interes_condonacion` tiene `pago_id` y no tiene anulación: si el
  pago se registró con «No cobrar interés» y se anula, la condonación sigue en pie. Lo decide
  `administrador-consorcios`/`contador`.
- Destino del ajuste: si el período abierto del barrio está en `revisada` (no `borrador`), anular una
  OP de un mes emitido sigue fallando con «no hay un período en borrador» (preexistente; el encargo
  pedía solo el origen).
- Carreras residuales sin lock: cuota definida entre el chequeo y el update de emitir (misma ventana
  que coeficientes) y dos pagos concurrentes de la misma unidad.
- Seguridad, bajo: FK `gasto_periodo.orden_pago_id` de una columna (mejor compuesta con `barrio_id`);
  privilegio `TEMP` de PUBLIC; 0057 compara `current_user` por nombre (si el login del job en
  producción no es `app_job` literal, la regla de `parametro_valor` no corre para sus inserts
  directos: usar pertenencia como 0066); un `operador` puede anular una OP aprobada por un admin.

---

## 2026-11-03 — Encargo 7: pulido de la demo (BL-024)

**Rama `fix/pulido-demo`.** Sin producto nuevo, sin migración. Sale de la guía de la demo que arma la
coordinación leyendo main `be89a0c`.

**Qué quedó:**
- **Bug del bucle de confirmación.** `registrarPagoAction` y `condonarInteresAction`
  (`acciones/cobros.ts`) parseaban los valores crudos, sin `conConfirmacion()`; como
  `confirmarPagoConInteres` y `confirmarCondonacion` están en `CAMPOS_DE_CONFIRMACION` y no viajan
  ocultos, confirmar un pago fuera de término o una condonación volvía a pedir la confirmación sin fin.
  **El mismo bug estaba en `agregarUnidadAction` y `cambiarTitularAction`** (`acciones/padron.ts`,
  «¿Es la misma persona?», de T3). Arreglo con el patrón de `liquidacion.ts`: el merge alimenta solo
  al parse, los crudos vuelven a pantalla. La casilla sigue obligatoria.
  - Tests: `apps/web/src/acciones/confirmacion-acciones.test.ts` (unit: el ida y vuelta de la pantalla
    contra las 4 acciones reales; falló 4/8 antes del arreglo) y
    `apps/web/test/confirmaciones-cobros.db.test.ts` (db: las acciones reales contra Postgres, como Los
    Talas —«Intereses primero»— y como El Algarrobal —«Capital primero» + condonar—; falló 3/5 antes).
  - Regla **CONF-1** en `arquitectura.test.ts`: cada `safeParse` de un esquema de `shared` que nombra un
    campo de una confirmación registrada recibe el merge (por llamada, no por acción). **CONF-1b**: cada
    campo de confirmación lo parsea alguna acción. Vista fallar con las 4 acciones y con una sola llamada.
- **«A nombre de» en Registrar pago**: desplegable con los titulares vigentes
  (`titularesVigentesDelBarrio`, `servicios/cobros.ts`; solo se pide si `puedeRegistrarPago`),
  preseleccionado el que recibe la boleta; sin titular, aviso con enlace a la ficha.
- **Barra superior**: el rol (`rolDelElenco` → rótulo de la tarjeta del elenco; si no, `rolesDelUsuario`;
  si no, «Sin rol asignado») en vez de `sesion.origen`. El layout resuelve la sesión una sola vez.
  **Ingreso**: sin «Detalles del entorno».
- **Textos**: acuse de emisión con enlace a Documentos; «Recaudación esperada»; bajada de Gastos y
  ayuda de «Generar el borrador» según el modelo; tarjeta de la contadora (seed); comentarios viejos
  sobre el recibo (el worker ya tiene el handler; falta la acción y el botón: producto nuevo, no entró).
- **Estado de cuenta**: columna «Origen» en palabras; `estadoDeCuenta` devuelve `periodo`.
- **`docs/producto/guia-de-prueba.md`**: pasos 1–8 y «Qué hay cargado» marcados obsoletos; la vigente
  la lleva la coordinación. La sección T3 sigue.

**Panel:** `code-reviewer` (sin bloqueantes; aplicados: «Sin titular» elegido se respetaba mal al
volver, CONF-1 por llamada, JSDoc, doble sesión en el layout, import) y `security-engineer` (sin
objeciones). **Pendiente (backlog, preexistente):** el servicio de pagos no valida que el `obligadoId`
sea titular vigente de la unidad (`servicios/pagos.ts`; la base solo exige el mismo barrio). No mueve
dinero (la imputación va por la unidad), pero un POST armado puede dejar el recibo a nombre de otro.

**Nota del gate:** en una corrida local con la máquina cargada, las reglas 14/14b (recorren todo el
repo) pasaron los 5 s de timeout por defecto; en la corrida siguiente, verde. Si se repite, darles
timeout propio.

## 2026-11-03 — T3: alta de barrio y padrón editable (BL-009)

**Rama `feat/alta-barrio-padron`.** Decisión completa en `docs/arquitectura/10-alta-barrio-padron.md`
(ADR-0010). Especificación: la maqueta aprobada `coordinacion-admin-barrios/maquetas/alta-barrio-padron.html`.

**Qué quedó:**
- **`0065`** (solo esquema): datos legales con «A confirmar» (NULL), columnas del alta en `barrio`
  (razón social, vencimiento, primer período, modelo, identificación del pago, recaudador, cuenta),
  cuenta propia, saldo inicial y motivo de baja en `unidad_funcional`; `app.cbu_valido`;
  `app.uf_cuenta_unica` (una cuenta por unidad en toda la administración, solo la carga la
  administración); `app.uf_saldo_inicial_una_vez`; `padron_evento` (historial, append-only, solo
  admin_barrio/admin_plataforma: es lo que hace cumplir quién escribe el padrón); el trigger del código
  de pago pasa a `security definer` (volumen).
- **`shared`**: `cuentas.ts` (CBU, alias, CUIT/DNI, nombres comparables), `coeficientes.ts` (9
  decimales, suma 1, propiedades fast-check), `padron.ts` (lectura de la planilla, plan, exportación,
  plantilla, CSV), esquemas de los formularios en `escrituras.ts`.
- **`data/servicios/padron-edicion.ts`**: crear barrio, agregar/editar/cambiar titular/dar de baja,
  ficha, grilla con filtros, vista previa y confirmación de la planilla (en lote), exportación,
  coeficientes. **`liquidacion.ts`**: versión de coeficientes que rige para el mes, freno
  `unidades_sin_coeficiente`, saldo inicial en la primera boleta (`carga_manual`).
- **Boleta**: `transferencia-qr` imprime la cuenta de la unidad o del barrio, solo de la lista cerrada de
  demostración (`inercia.ts`); una cuenta real frena esa boleta (panel de seguridad, B1).
- **Web**: Mis barrios y Nuevo barrio, padrón, ficha con sus diálogos, importar planilla (route handler
  `app/api/padron/planilla`, lector endurecido `servidor/planilla/padron-xlsx.ts`), coeficientes,
  «Datos del barrio» en Configuración. Reglas EX-3/EX-4 del gate ampliadas a ese único lector.
- **Seed**: Barrio Demo Los Ceibos al final (los cuatro de antes no cambian) y
  `docs/demo/padron-de-ejemplo.csv` para importar en vivo. Recorrido en `docs/producto/guia-de-prueba.md`.
- **Tests**: `padron-edicion.test.ts` (db), `padron.test.ts` y `coeficientes.test.ts` (unit),
  `padron-xlsx.test.ts`, casos nuevos del adapter, y `tests/volumen/padron-planilla.test.ts`.

**Panel:** `legal-ph` no obliga a elegir (deuda con la unidad, compatible con las dos lecturas mientras
no se pierda el historial); `security-engineer` (2 bloqueantes y 4 graves, aplicados).

**Pendiente (anotado en ADR-0010 §9):** lectura de Excel en `worker_thread`; cargar en `knowledge/` la
LGS (transferencia de acciones), un estatuto tipo de SA y el régimen de asociaciones civiles; editar los
datos legales después del alta; congelar la cuenta impresa al emitir cuando haya medio real.

**Para retomar:** `pnpm db:up && pnpm db:reset && pnpm db:migrate && pnpm db:setup && pnpm db:seed`
(una base local con la `0065` vieja de esta rama necesita el reset).

---

## 2026-11-03 — El circuito de la deuda (BL-021): saldo arrastrado, interés por pago tardío, condonación

**Rama `feat/circuito-deuda`.** Decisión completa en `docs/arquitectura/09-circuito-de-la-deuda.md`
(ADR-0009, con un ejemplo numérico).

**Qué quedó:**
- **`0062`**: `interes_devengado` (tramos de interés del capital impago, encadenados por liquidación),
  `pago_imputacion_interes`, `interes_condonacion` (append-only, solo admin del barrio o plataforma),
  `resolver_imputacion` con dos pasadas según el orden, `importe_exigible` que con saldo calculado
  excluye también el interés, vista del estado de cuenta con `concepto`. **`0063`**: grants a `app_job`.
- **`shared/interes-pago-tardio`**: interés de un tramo (sobre el motor de T1) y reparto del pago, con
  propiedades fast-check (paridad con T1 incluida).
- **`data/servicios/deuda.ts`**: deuda a una fecha, registrar tramos, imputar con interés, «No cobrar
  interés», condonar, registrar e imputar un pago (con confirmación), días de atraso, condonado por mes.
- **Liquidación**: «Generar el borrador» (pantalla y seed) arrastra capital e interés; la emisión
  recalcula y rechaza con `borrador_desactualizado` si algo cambió, y registra los tramos al corte.
- **Pantallas**: registrar pago imputa (confirmación + «No cobrar interés»), estado de cuenta (concepto,
  días de atraso, interés pendiente, «Condonar»), tablero (días de atraso), revisión (desglose e
  interés condonado). Exportación con filas de interés.
- **Seed**: pagos tardíos por el servicio; El Algarrobal con «Capital primero»; un «No cobrar interés»
  en Los Talas y una condonación parcial en El Algarrobal.
- **Tests**: `circuito-deuda.test.ts` (14), `interes-pago-tardio.test.ts` (8 propiedades/casos). Los
  627 tests de base existentes pasan sin cambiar un resultado esperado.

**Pendiente (anotado):** exigir respaldo para condonar, configurable por barrio (legal-ph); hoja de
condonaciones en la exportación (contador); cargar en `knowledge/` los arts. 768-771, 886 y 900-903
CCyC y la remisión de deuda. La imputación manual línea por línea (`imputarPago`) no registra interés:
no la usa ninguna pantalla.

**Para retomar:** `pnpm db:up && pnpm db:migrate && pnpm db:setup && pnpm db:seed`.

---

## 2026-11-02 — T4: la demo a escala real (BL-004, BL-010, BL-016, BL-020 b)

**Rama `feat/demo-escala`.** Decisión completa en `docs/arquitectura/08-demo-a-escala.md` (ADR-0008).

**Qué quedó:**
- **Seed nuevo** (`packages/data/scripts/seed-demo.ts`): «Estudio Demo — Administración» con Los
  Aromos (asoc. civil, coeficiente, 460 UF, genérico de demo, tasa propia 2,5 % y un período en
  borrador), Las Cortaderas (asoc. civil, 340, transferencia-QR, «No se cobra»), Los Talas (S.A.,
  cuota fija, 700, transferencia-QR, paginado y evolución) y El Algarrobal (S.A., cuota fija, 500,
  genérico de demo). Mes anterior emitido y cobrado; mes actual emitido con saldo arrastrado e
  interés. Semilla fija; nada del piloto (se sacó la traza de 510 lotes). Tarda ~1:17.
- **`0060` `liquidacion.importe_exigible`**: con saldo anterior `calculado` (desde `saldo_uf`) la
  cuenta corriente ya no lo cuenta dos veces. El servicio lee ese saldo él mismo; solo por script.
- **`0061` `barrio.zona_horaria`** + `app.en_hora_del_barrio`: las 4 pantallas con hora (y
  distribución) muestran la hora del barrio.
- **Tablero**: panel «Cobranza» (deuda vencida + saldo pendiente).
- **Cupón generico-demo**: nota «Solo para LINK y Pago Mis Cuentas» (ux-designer).
- **Gate de volumen**: `pnpm test:volumen`, `tests/volumen/`, topes en `tests/volumen/topes.ts`,
  tiempos en `docs/devops/04-tiempos-del-gate.md`; paso nuevo en CI después de `test:db`.
- **Lote de liquidación**: generar el borrador de 700 UF pasó de 30 s a ~7 s (dos sentencias en vez
  de fila por fila), sin cambiar un resultado esperado de ningún test.
- **Tests que vaciaban la demo** (`documentos-rls`, `distribucion-rls`, `tenancy-rls`): acotados.

**Panel:** ux-designer (cupón y panel), security-engineer y code-reviewer (sin bloqueantes; se
aplicaron los Medios: el saldo calculado lo lee el servicio, la exportación compara contra lo
exigible, la deuda traída a mano cuenta como vencida, el vencimiento del mes actual queda a una
semana si el 10 ya pasó).

**Pendiente (anotado, no hecho):**
- Que «Generar el borrador» desde la pantalla arrastre el saldo de la cuenta corriente sola
  (hoy el saldo calculado entra solo por script).
- Interés por pago fuera de término que canceló todo, y días de atraso por unidad.
- `app.en_hora_del_barrio` devuelve `null` si el barrio no es visible; hoy no pasa (mismas policies).
- El tablero trae el saldo de todas las unidades para contar; a futuro, agregar en SQL.

**Para retomar:** `pnpm db:up && pnpm db:migrate && pnpm db:setup && pnpm db:seed`.

---

## 2026-11-02 — Preparación de T2: bug del respaldo, zod 4, código de pago por UF y QR

**Estado: EN PR, sin mergear** — rama `feat/preparacion-t2` desde `main` b2d62ac. Lo que no depende
de los insumos de Roela.

### BL-019 — «No se pudo pedir la URL de subida» en el adjunto del respaldo
- **Causa:** a `apps/web/.env.local` le faltan `S3_SUBIDA_COMPROBANTE_ACCESS_KEY_ID` y
  `S3_SUBIDA_COMPROBANTE_SECRET_ACCESS_KEY`. El archivo es anterior a `0041`, que agregó esa
  credencial. **Las dos ya estaban en `apps/web/.env.local.example`.** Sin ellas, el adapter S3 lanza
  antes de firmar, la acción dejaba escapar el `Error` y la pantalla decía «Probá de nuevo», como si
  fuera la red. La política de MinIO, `minio-init` y `revisarClave` estaban bien: lo prueba una subida
  real a los dos prefijos de respaldo en `packages/almacenamiento/test/s3.test.ts`.
- **⚠ Lo que tiene que hacer el titular (una sola vez):** copiar esas dos líneas de
  `apps/web/.env.local.example` a `apps/web/.env.local`. En local los valores del `.example` sirven tal
  cual, porque son los que `docker-compose.yml` le da a MinIO. **No hace falta recrear contenedores**:
  `pnpm db:up` vuelve a correr `minio-init`, que aprovisiona la cuenta y la política. **Es el mismo bug
  para el comprobante de un pago y de una orden de pago.**
- **Arreglo en el código:**
  - Sin la credencial, la acción devuelve una `falla` con código `subida_no_configurada` que dice qué
    falta. Ya no lanza, y las tres subidas se comportan igual.
  - `pnpm dev` (`verificar-credenciales`) **avisa** las variables que el `.example` tiene y el archivo
    real no, sin frenar el arranque.
  - Tests: `apps/web/src/servidor/almacenamiento.test.ts`, `tools/infra/credenciales.test.ts`, y la
    subida real de respaldos en `test:storage` (que no está en el gate).
- Staging y producción no se tocan: la tercera credencial sigue pendiente ahí
  (`docs/devops/01-entornos.md` §2.3.1).

### BL-008 — zod 4
`^4.1.13` en los cinco paquetes, como en sistema-contable. Ningún test cambió su resultado esperado.
Tres ajustes para que el comportamiento no cambie:
1. `errorMap`/`required_error` → `error`, con el mismo mensaje.
2. `z.string().uuid()` → `z.guid()`. zod 4 exige el formato RFC estricto en `uuid()`; `guid()` es la
   regla permisiva que tenía zod 3.
3. `confirmarCuotaEnCero`: en zod 4 un `.default()` adentro de `.optional()` se aplica igual cuando
   falta la clave, y la confirmación pasaba de "no se preguntó" a "dijo que no". Ahora tiene un esquema
   opcional sin default.

### BL-012 — código de pago por UF (ADR-0007, `0059`)
- La UF guarda un **número** estable (lo asigna la base, único en el barrio, no cambia nunca). Lo
  impreso es número + formato del barrio + dígito verificador **Damm**. El formato (largo 6, sin
  prefijo, guion) es configuración del barrio, cerrada para `app_request`.
- Va en todos los medios. En transferencia-qr reemplaza a la «Referencia», que era el comprobante, y
  va en el QR (campo 62: `05` el código, `01` el comprobante). En generico-demo ocupa el renglón del
  «Convenio»: el humo del PDF mostró que no había lugar para un quinto renglón.
- Las UF que ya existían lo recibieron en la migración, en orden natural de manzana y lote
  (`collate "C"`). Las del seed las numera el trigger, en el orden en que el seed las inserta (corre
  después de migrar).
- **Regla operativa:** el código es único dentro del barrio. Si una cuenta recauda para varios barrios,
  cada uno necesita un prefijo distinto (ADR-0007 §4). Pendiente para `ux-designer`: «Pago
  electrónico» y «Código de pago» conviven en el cupón de `generico-demo` (§5).

### BL-013 — QR contra EMVCo
- Moneda `032` y CRC-16/CCITT-FALSE: **el generador estaba bien**. El error (moneda `203`) era **solo
  del fixture** del test, que ahora se arma con los mismos helpers. Lector TLV propio (`emvco.ts`) y
  test de propiedades sobre el payload real.
- **Anotado y sin resolver a propósito:** faltan los campos obligatorios de EMVCo `52`, `58`, `59` y
  `60`. Se dejan afuera para que el QR entre en 25 mm; el día que haya un convenio real los tiene que
  agregar su adapter (ADR-0007 §3).

---

## 2026-11-02 — T1: la mora se configura (administración → barrio, vigencias con motivo, interés día por día)

**Estado: EN PR, sin mergear** — rama `feat/mora-configurable` desde `main` 4de3ec8 (la historia
reescrita del PR #25). Decisión completa en **`docs/arquitectura/06-mora-configurable.md` (ADR-0006)**.
Migraciones `0056`/`0057`/`0058`, aplicadas solo en la base local de docker (en producción no hay nada).

### Qué quedó
- **Siete parámetros** (cobra interés, tasa compensatoria, tasa punitoria, días y forma de la gracia,
  tolerancia de saldado, orden de imputación) en `parametro_valor`: un solo `nodo_id` (administración o
  barrio), append-only, `vigente_desde` + motivo ≥ 15, NULL en el barrio = vuelve a heredar, anulación
  de lo programado en `parametro_anulacion`. La resolución vive **solo** en
  `app.parametro_resuelto(nodo, clave, fecha)`. Escritura solo por `app.fijar_parametro` /
  `app.anular_parametro_programado`; editan `admin_plataforma`/`admin_barrio` (el **operador no**).
- **Respaldo obligatorio** de las tasas (tipo + referencia + adjunto opcional, clave de storage
  `barrios/{id}/…` o `administraciones/{id}/parametros/respaldos/…`). La política de subida de MinIO
  en `docker-compose.yml` se amplió a esos prefijos; **en staging/prod sigue pendiente la tercera
  credencial** (`docs/devops/01-entornos.md` §2.3.1, ya actualizado).
- **Interés día por día** (`@admin-barrios/shared/interes-mora`): cada día con la tasa de ese día,
  gracia/forma/tolerancia al inicio de la ventana, truncado una vez. **Paridad al centavo con
  `calcularMora`** probada con fast-check. La liquidación resuelve por la ventana (ya no por
  `current_date`, que era un bug: regenerar otro día cambiaba el interés) y guarda lo usado en
  `liquidacion.parametros_mora`; «Cobra: No» = interés NULL + `mora_no_se_cobra`.
- **Pantallas**: `/[barrio]/configuracion` y `/[barrio]/configuracion/general` (piezas nuevas en
  `packages/ui/src/parametros.tsx`), bloque «Interés por mora» en la revisión (`revision/bloque-mora.tsx`),
  puesto «Interés por mora» en el tablero, «no se cobra» en la grilla y en la boleta.
- **`tasa_mora` y `barrio.orden_imputacion` ya no existen**: migrados con su comportamiento exacto
  (`0057` §7), borrados en `0058`. `fifo_estricto` → `capital_primero` (hacían lo mismo).

### Lo que NO entró, a propósito
- **«Moroso desde» / «Gestión legal desde»**: no existe hoy ningún cálculo de morosidad con umbrales
  fijos en días (el listado de mora usa tramos en períodos), y legal-ph objeta los rótulos.
- El chip «A confirmar» de la maqueta (era para el panel, ya resuelto).

### Panel y revisiones (todo escrito en el ADR)
- Antes de construir: `arquitecto-software`, `dba-data`, `legal-ph`; decisiones del titular el mismo
  día. Legal-ph: **no están cargados** los arts. 768-771, 793-794 y 900-903 del CCyC en
  `knowledge/cordoba/` → los valores iniciales son de producto y **ninguna pantalla cita artículos**.
  Pendiente: cargar esas fuentes.
- `security-engineer` (M1, M2, M3, B1-B3 arreglados; B4, B5 anotados) y `code-reviewer` (1 alta, 2
  medias y 5 menores arreglados; 3 menores anotados en ADR §13).

### Tests y verificación
- Tests de propiedades nuevos (`packages/shared/src/interes-mora.test.ts`, 500 casos cada uno):
  paridad con `calcularMora`, nunca negativo, monótono en días, monótono en tasa, «Cobra: No» ⇒ no se
  cobra, vigencias = suma exacta de las mitades, no retroactivo. Más `parametros-mora.test.ts` (unit:
  ida y vuelta porcentaje↔fracción) y `packages/data/test/parametros-mora.test.ts` (db: registro,
  herencia, reglas, permisos, aislamiento, append-only, anulación).
- Ningún test existente de liquidación o cobros cambió su resultado esperado de plata: el 1.500,00 del
  test de mora sigue igual. Cambiaron **setups** (la tasa ya no se inserta en `tasa_mora`) y una
  **marca** (el test "sin tasa" ahora afirma `mora_no_se_cobra` en vez de `mora_pendiente_definicion`,
  con `interes_mora` NULL igual que antes).
- **Lo que no se probó en pantalla**: guardar desde los formularios, la confirmación de «Cobra: Sí» y
  la subida del adjunto. Los servicios están cubiertos por tests contra Postgres real; los formularios
  los tiene que recorrer el usuario (los eventos inyectados dan falsos negativos).

### Riesgos conocidos (ADR §11-§13)
- Si un barrio cambia de administración, re-imputar pagos viejos usa el orden de la administración
  nueva (si el barrio no tiene uno propio).
- `current_date` depende del huso de la sesión (UTC vs. Argentina, de 21 a 24 h): fijar `timezone`.
- Seed: la demo arma general 3 % con «Cobra: Sí», un 3,2 % programado para el mes que viene, Los
  Aromos con 2,5 % propio y Las Cortaderas con «Cobra: No» propio. Las liquidaciones del seed no
  computan días de atraso, así que el bloque de la revisión muestra los parámetros con interés $ 0.

---

## 2026-09-01 — El gate son SIETE pasos, no dos (y el fixture que quedó viejo en silencio)

**Estado: MERGEADO** en `feat/cobros-backend` — PR
[#23](https://github.com/juampim11/admin-barrios/pull/23), merge `e3c0058` (2026-09-01), con el gate
de CI en verde **después** del merge (2m48s sobre el propio merge commit).

> **El `CHANGELOG.md` NO se toca, y conviene que quede dicho por qué** —es la misma aclaración que
> dejó el PR #22 y sigue valiendo—: las entradas de Distribución viven bajo `[Sin desplegar]` y se
> quedan ahí, porque **el merge integra pero no publica**. La versión se corta al desplegar
> (`docs/devops/02-sdlc-git-flow.md` §5). Que no venga el próximo a "corregir" el changelog creyendo
> que quedó atrasado.
>
> Sigue siendo cierto, y es lo que hace que ese renglón importe: **nunca se desplegó nada**. Cero
> tags de git, `CHANGELOG.md` con una sola sección. Por eso los dos bugs de descarga que `0055`
> arregló (`paquete_id` y `orden_pago_id`) no estuvieron nunca en producción.

### ⚠ La lección operativa, que vale para cualquier tanda

**Correr `pnpm test` y `pnpm test:db` NO es correr el gate.** `ci.yml` tiene **siete** pasos, y esos
dos son solo dos de ellos:

| # | Paso | ¿Lo cubre `pnpm test` + `test:db`? |
|---|---|---|
| 1 | `pnpm typecheck` | sí |
| 2 | `pnpm test` (proyecto `unit`) | sí |
| 3 | **`pnpm test:pdf`** (`packages/documentos/test/**`) | **NO** |
| 4 | `pnpm db:migrate && pnpm db:setup` | **NO** |
| 5 | `pnpm test:db` (proyecto `db`) | sí |
| 6 | **`pnpm tokens:css` + `git diff --exit-code`** | **NO** |
| 7 | **`pnpm build`** (con `APP_ENTORNO=staging`) | **NO** |

`packages/documentos/test/**` son **cinco archivos** que solo corren en el proyecto `pdf`, y ahí es
donde reventó el PR #23. `test:pdf` necesita `CHROME_PATH`; en local:

```
export CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"
```

> 📌 **Nota aparte:** `pnpm test:storage` (`packages/almacenamiento/test/**`) **no está en `ci.yml`**.
> No es lo que rompió el PR, pero es un proyecto de test que el gate no corre nunca.

### El bug: un fixture que quedó viejo sin que nada lo dijera

`informes-pdf.test.ts` armaba sus 30 grupos de egresos con **literales sueltos**. Cuando el esquema
del informe ganó `naturaleza` y `respaldo` como obligatorios (`69f144a`, Fase 1 de esta misma tanda),
ese fixture quedó inválido — y **no lo señaló el compilador**, porque el objeto entra a
`informeMuestra()` por un `as never`. Explotó recién en CI, como `ZodError` en tiempo de render.

**El test estaba desactualizado, no la regla.** No se tocó el esquema ni se relajó el `superRefine`.

**El arreglo va más allá del síntoma:** el helper `grupo()` del fixture —que ya derivaba
`naturaleza` de `respaldo` correctamente— era **privado del módulo**, así que el test no podía usarlo
y escribía literales. Ahora se exporta como **`grupoDeMuestra()`** y el test lo usa. El día que
aparezca un campo obligatorio nuevo, rompe **la compilación en un solo lugar** en vez de dejar que
cada fixture falle por su cuenta en runtime.

Valores elegidos: **`ordinario` y `respaldo: null`**, que es lo que corresponde a un rubro de gasto
corriente y lo único que mantiene el invariante — los 30 × 260.000 dan los mismos 7.800.000 que el
fixture base, así que `resultadoOrdinario` sigue cuadrando. Ese test es sobre **paginación**, no
sobre la naturaleza del gasto.

**Se verificó que no hay otros.** Buscando por `lineasDeOrigen:` —el marcador único de
`GrupoImporte`— quedan cuatro archivos que construyen uno, y **los cuatro declaran `naturaleza`**.
Los cuatro proyectos de test (`unit`, `db`, `pdf`, `storage`) corren en verde.

### Deuda menor, no bloqueante

**`pnpm/action-setup@v4` corre sobre Node 20, que GitHub marcó como deprecado** y avisa en cada run
del gate. No rompe nada hoy. Va a una tanda de mantenimiento de CI junto con revisar
`actions/setup-node@v5` y si `test:storage` entra al gate. Ojo con no confundir dos cosas: el aviso
es sobre el **runtime de la action**, no sobre el `node-version: 22` que el workflow usa para correr
el proyecto — cambiar uno no arregla el otro.

---

## 2026-08-31 — El panel sobre la Fase 2, y la migración `0055`

**Estado: MERGEADO** en `feat/cobros-backend` — PR
[#23](https://github.com/juampim11/admin-barrios/pull/23), merge `e3c0058` (2026-09-01). `0055` ya
está en la rama base: quien la tome **no tiene que aplicarla a mano**, sale con `pnpm db:migrate`.

La Fase 2 pasó por el panel completo sobre el **diff entero del módulo** (18 commits, `9cd1a3c..HEAD`),
como pide CLAUDE.md §3.1 para un cambio de PII/permisos. Salieron siete cosas de correctitud. Esta
entrada existe porque **lo que más importa no se deduce del diff**.

### 🔴 Lo que hay que entender antes de tocar `envio_liquidacion`

**Dos bugs que se tapaban entre sí, y por eso se arreglaron juntos.**

- **H-1 — una fila envenenada mataba el lote entero.** `reclamarEnvio()` siempre escribía un
  `mensaje_id` nuevo; `0054` lo congela una vez puesto. Una fila reintentada a mano (`fallado →
  pendiente`) ya tenía uno, así que el segundo claim **lanzaba** en vez de devolver `false` — y como
  el claim vivía fuera del `try` del bucle, la excepción subía y marcaba fallado **el trabajo**: los
  destinatarios que venían después no recibían nada, y cada reintento moría en la misma fila.
- **M-1 — de `enviando` sí se salía, en dos saltos.** El trigger validaba **salto por salto, no la
  historia**: `enviando → fallado → pendiente` devolvía a la cola una fila en estado *desconocido*.

> **Y acá está el punto que no se ve en ningún diff:** que nunca se hubiera visto un correo duplicado
> **no era mérito de la máquina de estados — lo tapaba H-1.** Arreglar H-1 con el `coalesce` obvio y
> no tocar M-1 habría convertido la protección accidental en la puerta del segundo correo al vecino.

**Lo cierra ENV-1**, y `arquitecto-software` llegó a una solución más chica que la que se le propuso:
no hace falta ninguna columna nueva, porque **`intento` ya era el registro de "esta fila estuvo en
vuelo"** (sube solo en el claim). Lo que faltaba era atarlo al estado con un `CHECK` pareado —el mismo
patrón que la tabla ya usaba en `envio_aceptado_chk`—:

```sql
check (estado <> 'pendiente' or (mensaje_id is null and intento = 0))
```

Al ser un `CHECK` y no una guarda del trigger, **no depende de la lista de transiciones**: aunque un
`0060` reponga `fallado → pendiente`, una fila fallada tiene `intento >= 1` y se rechaza igual.

### Lo que trae `0055` (aplicada y verificada contra Postgres real)

| # | Qué | Estado antes |
|---|---|---|
| ENV-1 + `fallado` terminal | la puerta de una vía | M-1 abierta |
| `intento` solo lo mueve el claim; no se pasa a `enviando` sin `Message-ID` | vuelven `intento` un hecho | convención de código |
| `app.descarga_antes_insert()`: ramas `paquete_id` **y `orden_pago_id`** | descargas | **500 siempre** |
| gate de rol de `armar_paquete_periodo` | igual que la policy de la tabla | asimetría |
| `periodo_id` / `email_snapshot` / `email_hash` los escribe la base | M-2, M-3 | los declaraba el llamador |
| `informe_documento_id` validado; manifiesto no acepta doc ajeno | B-2, B-1 | sin validar |
| `trabajo_id` congelado; `error_codigo` con tope | B-3 | libres |

### ⚠ Dos trampas que ya costaron tiempo

1. **`app.descarga_antes_insert()` tiene CINCO referencias posibles y derivaba solo TRES.** `0049`
   agregó `orden_pago_id` con su columna, su índice y su `CHECK`, y **no tocó la función**. `0052`
   repitió exactamente lo mismo con `paquete_id`. Resultado: la descarga del ZIP y la del
   comprobante/factura de una orden de pago **fallaban siempre**, y nadie lo vio porque **ningún test
   ejercita esas rutas**. Lo encontró un pase manual con navegador, no el gate. *Si agregás una sexta
   referencia, tocá la función.*
2. **Un test puede consagrar un bug.** `distribucion-envio.test.ts` tenía *"fallado SÍ puede volver a
   pendiente"* escrito como criterio de aceptación, y `distribucion-panorama.test.ts` afirmaba que un
   `operador` **puede** encolar el armado del paquete. Los dos estaban verdes y los dos afirmaban lo
   contrario de lo correcto.

### Decisiones de producto (panel `product-owner` + `ux-designer`, 2026-08-31)

Los dos contestaron las mismas dos preguntas y **se contradijeron en una**. Queda escrito porque la
decisión no se deduce del código:

- **Reintento por destinatario: NO va.** Reintentar mandaría a `email_snapshot`, que está congelada
  — la dirección que ya se sabe que no anda. Sería *corregir el padrón* **más un click**, pagando por
  ese click volver parcial `uq_envio_periodo_contacto`. Y hay un reintento que ya funciona gratis:
  una **casilla nueva** es otro `unidad_contacto_id`, así que al reencolar nace una fila nueva.
- **`fallado → cancelado`: NO va** *(decisión del usuario, siguiendo a `product-owner`;
  `ux-designer` opinaba lo contrario)*. `cancelado` significa "se canceló antes de intentar"
  (`intento = 0`); desde `fallado` significaría "puede haber salido". Un mismo estado contestando dos
  cosas distintas. El problema que motivaba la propuesta —el sello trabado— se resolvió **en la UI,
  con cero SQL**, con un tercer valor de sello.
  > Dato para el día que se revisite: **agregar la arista sería seguro**, porque ENV-1 ya impide
  > `fallado → cancelado → pendiente` (esa fila tiene `intento >= 1`). La objeción es semántica, no
  > de riesgo.

### La zona horaria: pendiente explícito, no resuelto

`paquete_distribucion.armado_at` se muestra **en UTC y rotulado como UTC**. **No se convierte**, y no
es un olvido: **`barrio` no tiene columna de zona horaria**, y elegir `America/Argentina/…` sería
hornear la del piloto (§1.6). El formateo ya pasa por `formatearFechaHora()` de
`@admin-barrios/shared/fechas`, así que el día que exista `barrio.zona_horaria` el cambio es de una
línea, en el servicio.

⚠ **El patrón crudo que se reemplazó sigue vivo en cuatro pantallas ya mergeadas** —`cobros/[unidad]`,
`liquidacion/[periodo]/documentos` y las dos de `ordenes-pago`—: `valor.slice(0, 16).replace("T", " ")`
muestra **UTC sin decirlo**, y ese `replace` es **código muerto** (el texto de un `timestamptz` de
Postgres separa con espacio, no con `T`). No entraron acá por ser de otro módulo.

### Nada de esto está desplegado

Verificado antes de decidir la urgencia del bug de `orden_pago`: `CHANGELOG.md` solo tiene
`[Sin desplegar]`, **cero tags de git**, y el propio HANDOFF dice *"el merge integra, no publica"*.
Así que la descarga rota de Proveedores/OP **no está en producción** y no necesitó un fix urgente
aparte.

### Próximo paso — ✅ hecho

Se mergeó en `e3c0058`. El pase manual por la pantalla se hizo antes del PR, con datos sembrados.
⚠ **Sigue vigente para quien retome:** las corridas de los agentes y el `DELETE` sin filtrar de
`documentos-rls.test.ts` **vacían `documento_emitido`** de la base de demo, así que después de correr
la suite hace falta `pnpm db:seed` para volver a ver la pantalla con datos.

---

## 2026-08-30 — Distribución de liquidaciones (§4.8): la pantalla, el gate y el ADR-0005

**Estado: MERGEADO** en `feat/cobros-backend` — PR
[#23](https://github.com/juampim11/admin-barrios/pull/23), merge `e3c0058` (2026-09-01).

> ⚠ **Esta rama vive en un worktree**, no en el directorio principal:
> `C:/Proyectos_Desa/admin-barrios/.claude/worktrees/informe-mensual`. El directorio principal está
> en `feat/cobros-backend`. Quien retome tiene que pararse en el worktree o hacer checkout de la
> rama; `git log` en el principal no muestra nada de esto.

Cierra la **Fase 2** de la distribución. Los pasos 1-6 (tablas, servicios, adapter de correo,
handlers del worker, cableado) ya estaban commiteados hasta `7f93442`; esta tanda agrega la pantalla,
el tercer cerrojo del gate y la documentación.

**Decisión completa y su porqué:
[`docs/arquitectura/05-distribucion-de-liquidaciones.md`](docs/arquitectura/05-distribucion-de-liquidaciones.md)
(ADR-0005).** Acá va solo lo que hace falta para retomar.

### Los tres commits de esta tanda

| Commit | Qué |
|---|---|
| `2ff642e` | `refactor(web)`: el polling sale de `documentos/generacion.tsx` a `[periodo]/seguimiento.ts`, **sin cambiarle un número** |
| `3dc90fc` | `feat(distribucion)`: la pantalla de los tres pasos, el panorama, las acciones, la ruta del ZIP y sus tests |
| `d9811ff` | `test(arquitectura)`: DIST-3 — la librería de ZIP solo desde el handler del paquete |

### Verificación (contra Postgres real, antes de cada commit)

- `pnpm typecheck` — limpio, 10/10 proyectos.
- `pnpm test` — **769** tests, 37 archivos (era 768: +1 por DIST-3).
- `pnpm test:db` — **555** tests, 33 archivos (era 549 en 32: +6 del panorama).
- **DIST-3 se verificó inyectando una violación** (`import { ZipFile } from "yazl"` en
  `emision-informe.ts`): falla con su mensaje. Una regla que nunca falla es decorativa.

### 🔴 LA CONDICIÓN DURA QUE SIGUE EN PIE — leer antes de tocar la pantalla

**La pantalla NO dice una palabra sobre la expiración del ZIP, y no puede decirla todavía.** Se
verificó, no se asumió:

| Dónde debería estar la regla | Qué hay hoy |
|---|---|
| `docker-compose.yml` (`minio-init`) | crea bucket y tres cuentas. **Ningún `mc ilm`** |
| Infraestructura como código | **no existe** (`terraform/`, `infra/`, `iac/`, `pulumi/`: ninguno) |
| Permiso de borrado | ni web ni worker tienen `s3:DeleteObject`, **a propósito** |
| `ObjectStorage` | **no expone `remove()`** (ADR-0000 §3.3) |

Un cartel que diga *"se elimina a los N días"* sería una promesa que **nada cumple**, y alguien podría
no guardar su copia confiando en ella. El día que la regla exista se cambian **juntos** el texto de
`recorrido.tsx`, el docstring de `page.tsx` y el ADR-0005 §5.2.

### Lo que quedó construido

- **`packages/data`**: `panoramaDeDistribucion()` (**no lanza**, a diferencia de
  `leerContextoDeDistribucion()`: "todavía no hay informe" es un estado que la pantalla dibuja),
  `leerUltimoTrabajoDelPeriodoPorTipo()`, `encolarTrabajoDelPeriodo()`, `ROLES_QUE_DISTRIBUYEN`
  (= admin_plataforma + admin_barrio, **sin `operador`**), y las reglas de traducción de los cinco
  rechazos del trigger `0053`.
- **`apps/web`**: `liquidacion/[periodo]/distribucion/` (page + isla `recorrido.tsx` + su módulo CSS),
  `acciones/distribucion.ts` (3 acciones), `api/paquetes/[periodoId]/route.ts`, y el frente nuevo en
  `pasos.tsx`.
- **Test nuevo**: `packages/data/test/distribucion-panorama.test.ts` (6 casos).

### Tres cosas que quien retome tiene que saber

1. **El encolado NO tiene compuertas en TypeScript, y es deliberado.** El gate de rol y las cuatro
   precondiciones materiales viven en `app.trabajo_antes_insert()` (`0053`), que es lo único que no
   se puede saltear: el rol de request inserta en `trabajo` directo. **No agregar chequeos al
   servicio "por las dudas"** — sería una segunda definición de las mismas reglas.
2. **La ruta es `api/paquetes/[periodoId]`, no `[paqueteId]`.** `prepararDescargaDePaquete()` resuelve
   siempre el **último** paquete; una ruta por id dejaría bajar un ZIP superado conservando la URL
   vieja. El nombre del segmento dice lo que la ruta acepta.
3. **`destinatarios` cuenta UNIDADES, no filas de contacto.** Una unidad con dos casillas es un
   destinatario. El test lo fija con ese fixture exacto.

### Lo que NO entró (declarado, no olvidado)

- **Los rebotes.** `envio_liquidacion.estado` incluye `rebotado` y **ningún productor lo escribe**.
  Se corrigió `docs/diseno/01-alcance-modulos.md` §4.8, que lo prometía como resuelto. Ganchos
  puestos: `mensaje_id` por envío y `SMTP_DOMINIO_REBOTES` (VERP), configurado y todavía no leído.
  El gate lo protege con DIST-2. Necesita panel propio antes de existir.
- **La expiración del ZIP** (ver arriba).
- **Reintentar un envío `fallado` desde la pantalla**: hoy se vuelve a encolar la distribución
  entera, que es seguro (a quien ya recibió no se le escribe dos veces) pero poco fino.
- **La UI no se ejerció en un navegador** en esta sesión: la verificación fue typecheck + las tres
  suites. Un paso por la pantalla real antes del PR sería sano.

### Próximo paso sugerido — ✅ hecho

Se abrió contra `feat/cobros-backend` y se mergeó (`e3c0058`). ⚠ El conteo de "17 commits propios"
quedó viejo apenas se siguió trabajando sobre la rama: **el número final fue 27**. Sirve de
recordatorio de que un conteo escrito en la bitácora envejece — el que vale es el del merge.

---

## 2026-08-26 — Módulo de Exportación de movimientos (§4.8), de cero

**Estado: RESUELTO Y MERGEADO** en `feat/cobros-backend` — PR
[#21](https://github.com/juampim11/admin-barrios/pull/21), merge `76822c0` (2026-08-27), con el
`gate` de CI en verde. Cuatro commits por causa: `ffa2929` backend + seguridad, `43689c1`
ruta/serializador/gate, `e3f96e4` UI, `abf27b3` documentación.

> **Todavía sin desplegar.** El `CHANGELOG.md` lo mantiene bajo `[Sin desplegar]`: el merge integra,
> no publica. La versión se corta al desplegar (`docs/devops/02-sdlc-git-flow.md` §5).

> **Alcance:** solo la **Exportación de movimientos**. La **Distribución de liquidaciones** comparte
> §4.8 en el doc de alcance pero **no** entró en esta tanda: sigue pendiente entera (ZIP a carpeta +
> email 1-a-1 con dos adjuntos + log de envíos).

**Decisión completa y su porqué: [`docs/arquitectura/04-exportacion-de-movimientos.md`](docs/arquitectura/04-exportacion-de-movimientos.md) (ADR-0004).**
Acá va solo lo que hace falta para retomar.

### Diseño, cerrado en dos paneles antes de escribir código

- **Dominio** (`administrador-consorcios` + `contador`): **dos hojas de ingresos, no una** — por cobro
  (percibido, cruza contra el extracto bancario) y por imputación (con fila residual «a cuenta» para
  que **sume igual** que la primera). La segunda **no se llama «devengado»**. **Tres columnas de fecha
  separadas** para egresos, y `periodo` como columna de agrupación. **El borrador se exporta**,
  marcado `PROVISORIO`.
- **Técnico** (`arquitecto-software` + `security-engineer`): **síncrono, no cola**; **traza en tabla
  propia**; **XLSX y no CSV**; gate de rol en la base con `operador` afuera; saneado de fórmula
  bloqueante.

### Lo que quedó construido

- **Migraciones `0050`/`0051`** — `exportacion_movimientos` (traza append-only, sin PII/montos/IP) y
  `barrio.auditor_exporta_movimientos` con su grant de columna **en la misma migración que la crea**.
- **`packages/shared`**: `planilla.ts` (saneado de fórmula + de nombre de archivo) y
  `montoANumeroDePlanilla()` en `dinero.ts`. Subpath `./planilla`.
- **`packages/data/servicios/exportaciones.ts`**: `contarMovimientos` (COUNT previo, para el 413),
  `registrarExportacion` (**es el gate de rol**), `leerLibroDeMovimientos`, `puedeExportarMovimientos`.
- **`apps/web/src/servidor/export/`**: `dataset.ts` (puro, agnóstico de formato) y `xlsx.ts` (único
  archivo que importa `exceljs`).
- **Ruta** `GET /api/exportaciones/movimientos` y **pantalla** `/[barrio]/liquidacion/exportar`
  (form nativo, 230 B de JS).
- **Cuatro reglas nuevas en el gate** (EX-1 a EX-4).

### Tres cosas que conviene saber antes de tocar esto

1. **`INSERT … RETURNING` no sirve en esta tabla.** Bajo RLS exige pasar también la policy de
   `select`, y el `contador` —que es quien más va a usar la feature— puede insertar pero
   deliberadamente **no** puede leer la traza. El sello de extracción sale de un `select now()` en la
   misma transacción, que es el mismo instante (encontrado corriendo los tests, no razonándolo).
2. **`barrio` no tiene columna `nombre`**: vive en `tenant_node`. Lo encontró el test de integración
   de las tres capas, no los de RLS ni los del dataset — ninguno de los dos llamaba a la consulta de
   cabecera. Es el motivo por el que ese archivo (`apps/web/test/exportacion-movimientos.db.test.ts`)
   existe.
3. **`revoke` + `grant (columnas)` no es incremental.** Toda migración que toque el grant de `barrio`
   tiene que volver a nombrar las **17** columnas escribibles. Hay un test que verifica el conjunto
   exacto; si falta una, la escritura correspondiente se rompe en silencio.

### Verificación

496 tests `db` contra Postgres real (28 archivos), 722 `unit` (34), `typecheck` y `build` limpios.

### Lo que sigue (gatillos escritos)

- **Tres huecos de datos** declarados como columna vacía honesta, no suplidos: el gasto simple **no
  tiene fecha propia**; **no existe la fecha de la factura del proveedor**; **no hay orden de
  imputación de un pago parcial** por barrio. Los dos primeros se cierran con dos columnas nuevas en
  el alta de gasto y de orden de pago — dato que el administrador tiene a la vista cuando carga.
- **Regla 5 del gate acotada a `dinero.ts`**, no extendida a todo `packages/shared`: falla sobre usos
  correctos (aritmética de meses, `pg.types`, geometría en mm/pt). Tarea aparte, con un predicado más
  angosto (`Number(` solo cuando el argumento matchea `monto|importe|total|saldo|…`).
- **Sin rate limiting** en el repo. El tope de filas (50.000) y el de rango (24 meses) acotan el caso;
  un export concurrente por usuario queda como endurecimiento deseable.
- **`auditor_exporta_movimientos` no tiene pantalla**: se escribe vía `app_job`/soporte, igual que las
  otras dos columnas de gobierno del barrio.

---

## 2026-08-21 — Módulo de Proveedores / Órdenes de pago (§4.6), de cero

**Estado: RESUELTO Y COMMITEADO**, en dos commits separados a propósito
(`c1e8977` feature, `14bbde0` fix de seguridad preexistente — ver más abajo por qué).

**Diseño**, cerrado en dos paneles antes de escribir una sola migración: `administrador-consorcios` +
`legal-ph` (estados y transiciones — `pendiente → aprobada/rechazada → pagada/anulada → conciliada`,
sin vuelta atrás; cuatro-ojos configurable por barrio, no autoconfigurable por `admin_barrio`;
`operador` excluido solo de `pendiente → aprobada`, no de `→ pagada`) y `arquitecto-software` +
`dba-data` + `security-engineer` (dirección de FK productor→efecto — `gasto_periodo.orden_pago_id`,
nunca al revés, porque una OP puede producir hasta DOS filas de `gasto_periodo`: el cargo original y
un ajuste; fail-closed contra un período ya emitido heredado de `app.periodo_editable()`, sin
duplicarlo; "bloquear, no inventar" cuando la reversión no tiene dónde asentarse).

`orden_pago` genera su `gasto_periodo` en `aprobada` (criterio devengado, no `pagada` — el argumento
completo está en el comentario de cabecera de `0044_ordenes_pago_reglas.sql` y en doc
`10-informe-mensual-y-mora.md` §B). `proveedor` reusa el patrón CBU/alias de `medio_pago_barrio`.

**Migraciones `0043`-`0047`**, aplicadas y verificadas contra Postgres real:
- `0043` — tablas `proveedor` y `orden_pago`.
- `0044` — FKs anti-cruce, `app.orden_pago_transicion()` (el trigger completo: congelamiento,
  gates de rol por transición, cuatro-ojos, generación/reversión de `gasto_periodo`), RLS.
- `0045` — `gasto_periodo.orden_pago_id`/`gasto_periodo_origen_id`, el `check` de monto reescrito
  para admitir el ajuste negativo.
- `0046` — generaliza `subida_comprobante_solicitada` (mismo patrón que `0039`) para aceptar
  `orden_pago_id` además de `unidad_funcional_id`.
- `0047` — **dos secciones, dos commits**: la columna `barrio.orden_pago_cuatro_ojos` (feature,
  `c1e8977`) y el `revoke`/`grant` de columna que la protege (fix, `14bbde0` — ver abajo).

**Hallazgo lateral, separado en su propio commit por instrucción explícita**: al resolver quién puede
escribir `orden_pago_cuatro_ojos`, `security-engineer` encontró que `barrio` ya tenía `grant update`
de TABLA ENTERA a `app_request` desde `0003_dominio_rls.sql` — sin restricción de columna, así que
`admin_barrio`/`operador` ya podían escribir cualquier columna, incluida `orden_imputacion`
(`0036_orden_imputacion_barrio.sql`, tanda de Cobros, ya commiteada). El fix (`revoke` + `grant update`
con lista explícita de columnas, mismo patrón que `0017_cargos_endurecimiento.sql`) excluye las dos.
Commit `14bbde0`, separado del commit de la feature (`c1e8977`) aunque viva en el mismo archivo SQL:
es un bug preexistente en código ya commiteado, no parte de esta tanda.

**Dos bugs reales encontrados y corregidos durante el testing** (no solo fixtures de test):
1. El trigger congelaba `medio_pago` con la misma tupla estricta que el resto de las columnas de
   negocio, lo que rompía el propio circuito feliz: la transición a `pagada` necesita setear
   `medio_pago` por primera vez. Se le dio la misma excepción null→valor que ya tenía
   `comprobante_adjunto`.
2. `app.orden_pago_transicion()` reusaba el mensaje literal `'transición de estado inválida: % → %'`
   de `app.periodo_transicion()` — como `errores.ts` traduce por texto y la regla de período está
   antes en el catálogo, la orden de pago habría salido siempre con el mensaje de un período. Mensaje
   propio (`'... para una orden de pago: % → %'`) + regla nueva.

**`packages/data/src/errores.ts`**: 11 reglas nuevas para los mensajes que levanta el trigger (gates
de rol, congelamiento, cuatro-ojos, motivo de anulación, sin-período-para-la-reversión) — sin esto,
todas caían a "No se pudo completar la operación." **3 códigos nuevos** en
`packages/shared/src/errores.ts`: `orden_pago_no_se_edita`, `orden_pago_motivo_requerido`,
`orden_pago_sin_periodo_reversion`.

**Nota agregada a `docs/diseno/04-requisitos-dominio.md`**: el gate de fondo de reserva (art. 2064
inc. c) queda **explícitamente fuera** de esta tanda — el usuario lo pidió señalado, no modelado.

**Verificación final, contra Postgres real** (`pnpm test:db`): **26 archivos, 447 tests**, verde,
incluidos los 3 archivos nuevos (`proveedores.test.ts`, `ordenes-pago.test.ts`,
`ordenes-pago-rls.test.ts`, 25 tests). `pnpm test`: 31 archivos, 663 tests. `typecheck`: limpio.

**Sin tocar, a propósito**: pantallas de `apps/web` para este módulo (alta de proveedor, cola de
aprobación, historial de OP) — esta tanda fue solo el backend (dominio + servicios + RLS).

---

## 2026-08-20 — Deuda 3 cerrada: `crearLiquidacionEmitida` ya no usa `Math.random() % 12`

**Estado: RESUELTO Y COMMITEADO.** Cierra la §6.bis de este archivo (más abajo, marcada
✅ RESUELTA con el detalle completo) — `crearLiquidacionEmitida` arma el período con el mismo
contador determinístico que ya usa `crearLiquidacion()` en `cobros-imputacion.test.ts`, en vez de
`Math.random() % 12`.

**Auditado antes de tocar código, como quedó pedido**: la deuda original solo nombraba
`estado-cuenta.test.ts`, pero había **una segunda copia** de la misma función, con el mismo
`Math.random() % 12`, en `saldos-uf.test.ts` — no mencionada en la §6.bis original. Mismo patrón que
ya había aparecido antes en esta tanda con helpers duplicados: se corrigieron las dos, no una.

El mecanismo se calcó del que ya funciona (`crearLiquidacion()`, `cobros-imputacion.test.ts`):
`contadorPeriodo += 1`, `mes = (contadorPeriodo % 12) + 1`, `año = base + Math.floor(contadorPeriodo
/ 12)` — un contador de módulo que nunca repite un `(año, mes)` sin importar cuántas veces se llame
dentro del archivo, y rueda al año siguiente solo pasado el mes 12. Cada archivo conserva su propio
año base (2051 en `estado-cuenta.test.ts`, 2052 en `saldos-uf.test.ts`, sin cambiar): no hace falta
que coincidan entre archivos, porque cada uno arma su propio árbol de tenancía y su propio
`barrio_id` en `beforeAll` — el conflicto real es dentro de un mismo archivo, no entre archivos.

`grep` confirmó, después del cambio, que no queda ninguna otra copia del patrón en todo el repo.

`pnpm test:db`: **23 archivos, 422 tests**, verde — mismo número que antes del cambio (no se rompió
ni se agregó ningún caso; era un fix de fragilidad de fixture, no de comportamiento). `pnpm test`:
31 archivos, 663 tests, sin cambios.

---

## 2026-08-20 — Deuda 2 de `instrumentation.ts`, sin tocar: que Next llame a `register()` y aborte si lanza

**Estado: SIN RESOLVER, a propósito, y separada de la deuda 1 (entrada de arriba) para que no se lea
como cerrada.** Es la mitad de la deuda original del §6 de este archivo (más abajo) que **sigue** sin
verificación de ningún tipo.

Lo que falta probar: (a) que Next **efectivamente invoque** `register()` de `instrumentation.ts` al
levantar el servidor de este proyecto en particular, y (b) que un `throw` adentro de `register()`
**aborte** el arranque del proceso en vez de quedar logueado y dejar que el servidor siga sirviendo
500 en cada request. Las dos son garantías del **runtime de Next**, no del código propio — un test de
Vitest no levanta un servidor de Next de verdad, así que no hay forma de observarlas sin spawnear un
proceso `next start`/`next dev` real y mirar su código de salida o pegarle a un health-check que
ejercite la base. Esa infraestructura **no existe hoy en el repo** — se construiría de cero.

Confirmado al auditar (no asumido): Next 15.1.3, sin `experimental.instrumentationHook` en
`next.config.mjs` — la convención de `instrumentation.ts` es estable desde Next 15, no hace falta
flag. Eso dice que el mecanismo está bien cableado según la convención documentada de Next; no dice
que este repo lo haya verificado corriendo un proceso real.

**Sigue siendo, como decía la entrada original, trabajo de `devops`**: un health-check que toque una
ruta que ejercite los recursos (no un endpoint que responde 200 sin abrir la base), y algún mecanismo
de smoke-test o de monitoreo de arranque que confirme que un `throw` en `register()` efectivamente
tumba el contenedor. Ver el §6 original más abajo para el resto del contexto.

---

## 2026-08-20 — `verificarArranque()`, contra Postgres real — y una vuelta 1 más fuerte de lo que parecía

**Estado: RESUELTO Y COMMITEADO.** Cierra la mitad de la deuda 1 del §6 de este archivo (más abajo):
`verificarArranque()` (`apps/web/src/servidor/db.ts`, lo que dispara `instrumentation.ts` al arrancar)
ya tiene test contra Postgres real, `apps/web/test/db.db.test.ts` — primer test de `apps/web` contra
la base, mismo patrón que `packages/data/test/usuario-demo.test.ts`. La OTRA mitad —que Next llame a
`register()` de verdad y aborte si lanza— **sigue sin resolver**, entrada propia arriba
("Deuda 2 de `instrumentation.ts`, sin tocar"), separada a propósito para que esta no se lea como si
cerrara las dos.

### El hallazgo que cambió los casos de prueba, encontrado antes de escribir el primer test

`crearAuthProvider()` (`packages/auth/src/registro.ts`) **lanza para CUALQUIER `APP_ENTORNO` no-local,
sin importar `AUTH_PROVIDER`** — hoy no existe ningún adapter real implementado (ADR-0002 §2.5 punto
1, abierto), así que el único que existe (`dev-suplantacion`) se niega fuera de `local`, y cualquier
otro nombre "no tiene adapter implementado". Como `recursos()` arma el `AuthProvider` ANTES que el
pool, **un entorno no-local nunca llega vivo al cuerpo de `verificarArranque()` hoy** — se corta en la
vuelta 1, un paso antes de que el chequeo de `usuario_demo` (vuelta 3) corra.

Consecuencia concreta para el test: "no-local con `usuario_demo` presente: lanza" habría pasado igual
sin tocar nada más, pero **por el motivo equivocado** (la vuelta 1, ya cubierta en
`packages/auth/src/registro.test.ts`), sin ejercitar ni una línea del chequeo de `usuario_demo`. Se
resolvió mockeando `crearAuthProvider` (`vi.doMock("@admin-barrios/auth", …)`) **solo** para los dos
casos no-local, dejando pasar un provider falso para llegar al cuerpo real de `verificarArranque()` —
el caso local queda 100% código real, sin mocks, porque ahí sí se alcanza sin rodeos.

### Los cuatro casos, y dos hallazgos más en el camino (ninguno a ojo)

1. **Local, `usuario_demo` con filas → no lanza** (la vuelta 3 no aplica en local). Código real.
2. **Local, con `DATABASE_URL_APP` apuntando a la conexión BYPASSRLS → lanza.** Agregado para el punto
   de "¿el orden de los chequeos importa?": el de RLS corre **siempre**, sin condicionar por
   `entorno` — una conexión mal configurada se detecta en local igual que en cualquier lado.
3. **No-local (mockeado), RLS ok y `usuario_demo` vacía → no lanza.**
4. **No-local (mockeado), `usuario_demo` con filas → lanza** — la vuelta 3, ejercitada en aislamiento
   de la vuelta 1 por primera vez.

Dos hallazgos de fixture, encontrados corriendo el test y no previstos al escribirlo:

- **El "cerrojo 5" de `configuracion.ts`** rechaza el proceso si `DATABASE_URL`/`DATABASE_URL_JOB`
  están presentes en el entorno, sin importar qué tenga `DATABASE_URL_APP` — y el `.env` de la raíz
  los deja seteados para el resto de los tests `db`. El primer intento del caso 2 "pasaba", pero el
  mensaje que hacía matchear `/BYPASSRLS/` era el del cerrojo 5 explicando por qué esa variable es
  peligrosa, no el del chequeo real de RLS. Se corrigió borrando esas dos variables (y las `S3_*`
  parciales, mismo problema) antes de cada import — ver el comentario de cabecera del archivo.
- **La base local de desarrollo tiene el elenco real del seed** (`pnpm db:seed`) — `usuario_demo` NO
  está vacía por default, como se esperaría en un entorno de trabajo normal. El caso 3 vacía la tabla
  y la restaura exactamente después (capturando las filas antes de borrar), en vez de asumir que
  estaba vacía — verificado a mano que quedó igual (3 filas, las mismas) después de correr el test.

### Lo que hizo falta agregar fuera del test mismo

- `@types/pg` como devDependency de `apps/web` (typecheck fallaba: `pg` no tenía declaraciones).
- El alias de `server-only` → su entrada vacía, ya usado por el proyecto `unit`, ahora también en el
  proyecto `db` de `vitest.config.ts` (`servidor/db.ts` abre con `import "server-only"`).
- `apps/web/test/**/*.db.test.ts` al `include` del proyecto `db`, con el mismo sufijo que ya usa
  `apps/worker/test/**/*.db.test.ts` — sin él, colisionaría con el proyecto `unit`
  (`apps/*/src/**/*.test.ts` agarra cualquier `.test.ts`, sufijo incluido, si viviera bajo `src/`; por
  eso el archivo vive en `apps/web/test/`, no en `apps/web/src/servidor/`).

---

## 2026-08-20 — El hover del botón primario, con tres variantes sobre la mesa

**Estado: RESUELTO Y COMMITEADO (`5e9138a`, sobre `feat/cobros-backend`).** *(Actualizado al cerrar:
esta entrada nació como exploración sin código tocado; el usuario eligió la variante 1 mirando el
artifact y quedó aplicada el mismo día — ver `boton.tsx` §"Por dónde se retoma" abajo, ya ejecutado.)*
Queda la auditoría completa para quien necesite el porqué de las otras dos variantes descartadas.

**Cómo empezó**: una auditoría + propuesta, en un artifact, esperando que el usuario eligiera una
variante mirando la pantalla (mismo criterio que ya dejó escrito §3.bis, más abajo en este archivo:
"es una decisión de identidad visual, no de accesibilidad, y se toma con el usuario mirando la
pantalla").

**El primer paso fue verificar, no asumir.** El pedido llegó como "el botón primario da 3,74:1 hoy",
calcado de la deuda vieja de §3.bis. Leyendo el código real (`packages/ui/src/boton.tsx`,
`formulario.module.css`, `liquidacion.module.css`) esa deuda **ya está resuelta en reposo** —
`--primary-hover` (5,47:1) es el fondo de los tres. Lo que sigue roto, y es real y vigente, es el
`:hover`: las tres implementaciones vuelven a `--primary` puro (3,74:1) apenas el mouse pasa por
encima. Se corrigió la anotación de §3.bis para que no vuelva a confundir a quien la lea.

**Tres variantes, todas reusando tokens ya existentes en `packages/design-tokens` (cero colores
nuevos), todas con el ratio calculado con la fórmula de luminancia relativa de WCAG, no a ojo:**

1. **Tono dedicado para `:hover`** — pasa a `--marca-superficie` (#115E59, ya existe, hoy solo la usa
   el panel de marca de la entrada). Reposo 5,47:1 → hover **7,58:1**.
2. **Fondo fijo + elevación** — el fondo no se mueve de `--primary-hover` en ningún estado (contraste
   invariante, **5,47:1 siempre**); el feedback de interacción es sombra + traslado vertical sutil.
3. **Fondo fijo + anillo reusando `--focus-ring`** — mismo criterio que la 2, pero el hover extiende el
   mismo anillo translúcido que ya usa `:focus-visible` en todo el kit (regla f.3 de doc 06).

**Un hallazgo al pasar, no cosmético:** la primera idea para la variante 3 era un anillo con `--accent`
(el ámbar de marca, #F59E0B) — contra `--surface` blanco da **2,15:1**, por debajo del mínimo 3:1 que
WCAG 1.4.11 pide para un elemento gráfico. Oscurecerlo lo suficiente para pasar (≈20%, a ~#C47E09,
recién 3,31:1) lo corre del tono de marca. Se descartó esa versión antes de mostrarla como opción
seria, y se usó el teal de foco en su lugar — ya vetado en el repo para exactamente este propósito.

**Artifact con las tres, aplicadas sobre "Registrar pago" en un mock del encabezado real de
`cobros/page.tsx`** (interactivo: se puede pasar el mouse de verdad), más la tabla comparativa de los
cuatro estados (hoy + las tres variantes) con el ratio exacto de cada uno.

### Por dónde se retoma — LOS TRES PASOS DE ABAJO YA SE HICIERON (`5e9138a`)

1. ~~El usuario elige una variante mirando el artifact.~~ Elegida: variante 1 (tono dedicado,
   `--marca-superficie`, 7,58:1 en hover).
2. ~~Aplicarla es un cambio de una clase por archivo en los tres lugares...~~ Aplicado en `boton.tsx`,
   `formulario.module.css` y `liquidacion.module.css` — con un ajuste que apareció al aplicarlo, no
   previsto acá: el texto en `:hover` también tenía que pasar de `--primary-fg` a
   `--marca-superficie-fg` (son colores DISTINTOS en oscuro; dejar `--primary-fg` daba 1,11:1 sobre
   `--marca-superficie`, medido antes de aplicar el cambio).
3. ~~Actualizar `contraste.test.ts`...~~ Hecho: el par de hover quedó clavado (reusa la entrada ya
   existente de `marcaSuperficieFg`/`marcaSuperficie`), se sumó el par de reposo que no estaba
   protegido en ningún lado (`primaryFg`/`primaryHover`), y se retiró el bloque de deuda conocida
   (ningún botón real usa ya el par `primaryFg`/`primary`).

---

## 2026-08-20 — El handler `emitir_recibo_pago`, de punta a punta: migración 0042, tope de reintentos, y el primer test de `apps/worker`

**Estado: backend del recibo de pago COMPLETO y VERDE, en 2 commits sobre `feat/cobros-backend`,
NO PUSHEADO.** 663 tests unit + 418 db (contra Postgres real), típecheck limpio en los 9 proyectos
del workspace con script propio.

Cierra el ciclo que abrió la plantilla del recibo (aprobada antes en esta misma tanda: A5, centrada,
sin franja, espacio de logo ya compatible con una feature futura sin cambios de layout) con el
handler que la usa de verdad: `emitirReciboDePago()` (`apps/worker/src/emision-recibo.ts`), registrado
en `HANDLERS` de `main.ts` junto a `emitir_documentos_periodo`.

### El problema de fondo, y cómo se resolvió

`recibo_emitido.numero_recibo` es secuencial por barrio, pero el PDF se renderiza FUERA de
transacción (mismo patrón "objeto primero, fila después" que la boleta) y el número tiene que estar
impreso DENTRO del PDF. Eso es una dependencia circular: no se puede tener el número antes de
renderizar sin separar "reservarlo" de "insertar la fila".

**Migración `0042_reserva_numero_recibo.sql`** la resuelve: extrae `app.reservar_numero_recibo(pago_id)`
del trigger `app.recibo_antes()`, invocable ANTES del render; el trigger ahora RESPETA
`new.numero_recibo` si ya viene seteado (en vez de reasignarlo siempre) — patrón "reservar antes de
renderizar" que ya anotaba ADR-0001 §13. Confirmado con un test de integración real
(`apps/worker/test/emision-recibo.db.test.ts`): reserva un número vía `conUsuario()` con el rol
`operador` real, registra el recibo nombrando ese número explícito en el `insert`, y lee la fila de
vuelta para confirmar que el trigger NO lo reasignó — no alcanzaba con leer el código, porque el grant
de columna que la migración ensancha (`numero_recibo` no estaba en el `grant insert` de `0039`) solo
se valida de verdad bajo el rol `app_request`.

### La decisión de Nivel 1 (huecos de numeración), y por qué no es una decisión de código

Separar la reserva del insert abre una ventana real: si el proceso muere en el medio, el número queda
consumido sin recibo asociado — un hueco en la secuencia del barrio. Se convocó primero al panel
técnico (`arquitecto-software` + `dba-data` + `security-engineer`) y, porque la pregunta de fondo
("¿un hueco tiene consecuencia legal/fiscal real?") excede lo técnico, después a `legal-ph` +
`contador` en paralelo. Los dos coincidieron: el recibo de pago NO es el documento que el CCyC
reviste de formalidad especial (eso es el certificado de deuda, art. 2048 — no el recibo) y ya es
explícitamente no fiscal por decisión de producto (`07-liquidacion-pdf.md §C.1`); el hueco es un
**vacío de fuente, no una autorización normativa**, y piden validar con profesional matriculado antes
de tratarlo como definitivo. El usuario aprobó Nivel 1 (riesgo aceptado, sin garantía de cero huecos)
sobre esa base — **no se implementó Nivel 2** (idempotencia completa con columnas
`numero_reservado`/`reservado_at` en `trabajo`) porque ningún agente de dominio lo exigió. El detalle
completo, con la redacción exacta del riesgo aceptado, quedó en `docs/diseno/03-modelo-datos.md §B.4`
(commit aparte, ver abajo) y en el comentario de cabecera de la migración misma.

### Mitigación operacional, aparte de la pregunta legal

`security-engineer` marcó un vector aparte: sin tope, un pago cuyo render falla siempre se puede
reencolar a mano indefinidamente, quemando un número de `recibo_secuencia` en cada intento sin
completar nunca un recibo. `MAX_INTENTOS_TRABAJO` (`packages/shared/src/trabajos.ts`, valor 5) le
pone techo — `tomarTrabajo()` (`cola.ts`) ahora cuenta el HISTÓRICO completo de filas de un
`(referencia_id, tipo)`, no el `intento` de una sola fila (un reencolado manual inserta una fila
NUEVA, con `intento` en 0 otra vez — `uq_trabajo_pendiente` solo bloquea mientras hay una fila
`encolado`/`corriendo`). Un trabajo sobre el tope se marca `fallado` sin invocar ningún handler, y no
bloquea a otro trabajo sano detrás en la misma pasada — los tres casos están cubiertos por test.

### `apps/worker` tiene test por primera vez en el proyecto

`apps/worker` no tenía NINGÚN test hasta esta tanda. Dos archivos nuevos, ambos contra Postgres real
(`vitest.config.ts`, proyecto `db`, sufijo `*.db.test.ts` — mismo criterio que `*.pdf.test.ts` del
proyecto `pdf`, para no ambigüar con un futuro test que sí necesite Chromium):

- `apps/worker/test/cola.db.test.ts` — el tope de reintentos, con la conexión BYPASSRLS real.
- `apps/worker/test/emision-recibo.db.test.ts` — la reserva/registro del recibo vía `conUsuario()`
  con el rol real, no una llamada SQL aislada (a pedido explícito, mismo criterio que confirmó el bug
  de `revisarClave()` con un test real en vez de solo lectura de código).

### Qué NO entró en esta tanda

- Pantalla que dispare `emitir_recibo_pago` desde `apps/web`: el handler está listo y encolar ya
  existe (`encolarEmisionDeRecibo()`), pero no hay botón.
- `apps/worker/scripts/preview-recibo.ts` (el script que generó los PNG para la revisión visual del
  diseño) y `.preview-recibo/` (sus salidas) quedaron FUERA de los dos commits, a propósito: son
  herramienta y salida de una revisión puntual, no parte del backend.

### Por dónde se retoma

1. La pantalla de `apps/web` que dispare la emisión del recibo (botón + acción de servidor).
2. Antes de mergear: pasar `code-reviewer`/`tester` sobre el diff completo — no pasó por ninguno de
   los dos todavía, solo por el panel de diseño y de riesgo.
3. La validación con profesional matriculado de la decisión de Nivel 1, si en algún momento se
   encara — queda escrita como pendiente, no como resuelta.

---

## 2026-08-20 — La subida del comprobante: POST presignado, con la credencial resuelta en local y pendiente en real

**Estado: backend COMPLETO y VERDE, en 4 commits sobre `feat/cobros-backend`
(`febfe7c`→`9eef2af`), NO PUSHEADO todavía.** 655 tests unit + 20 storage (contra MinIO real) +
413 db (contra Postgres real) — 1088 en total, típecheck limpio en los 9 proyectos del workspace.

Cierra el bloqueante que dejó abierto la entrada anterior: la credencial S3 de `apps/web` era de
solo lectura y no podía firmar el POST de subida del comprobante. Pasó por panel
(`arquitecto-software` + `security-engineer`, 2026-08-18) antes de escribirse, con 5 puntos
acordados — los 5 están implementados:

1. `prepararSubidaDeComprobante()` (`packages/data/src/servicios/documentos.ts`) deriva el barrio de
   `unidadFuncionalId` bajo RLS y registra el pedido en `subida_comprobante_solicitada`
   **antes** de devolver la `storageKey` — mismo principio que `prepararDescarga*`, en la dirección
   contraria (acá la clave se inventa, no se lee).
2. `ObjectStorage.urlFirmadaDeSubida()` firma con `createPresignedPost`, condiciones `eq` EXACTAS
   sobre `key`/`Content-Type` (nunca `starts-with`) + `content-length-range`, `TTL_SUBIDA_SEGUNDOS =
   180` (más corto que el techo de 600s por ser escritura, más largo que los 90s de descarga por el
   tamaño — hasta 10 MB transferidos directo por el navegador).
3. Migración `0041`: tabla `subida_comprobante_solicitada` (RLS, FK compuesta anti-cruce contra
   `unidad_funcional`) y `uq_pago_comprobante_adjunto` en `pago` — sin tocar `0032_pago.sql`.
4. Huérfanos sin purga automática y sin validación de magic bytes: decisiones aceptadas, escritas en
   el docstring de `urlFirmadaDeSubida()` en `packages/almacenamiento/src/index.ts`.
5. La credencial local (MinIO) quedó aprovisionada en `docker-compose.yml`
   (`app_web_subida_comprobante_dev`, solo `PutObject` en `pagos/comprobantes/*`); la del entorno
   real quedó **documentada como pendiente**, no resuelta — `docs/devops/01-entornos.md §2.3.1`,
   depende de una decisión de hosting que todavía no se tomó.

### Un hallazgo real en el camino, no cosmético

Al agregar `@aws-sdk/s3-presigned-post`, dos tests (uno preexistente) empezaron a fallar:
`instanceof S3ServiceException` dejó de reconocer un `NoSuchKey` real. Confirmado con
`git stash`/`pop` que era una regresión genuina, y la causa: `s3-presigned-post` pinea
`@aws-sdk/client-s3` a una versión EXACTA (sin `^`), distinta de la que ya resolvía
`packages/almacenamiento`, y pnpm terminaba con dos copias de la misma clase en el árbol. Se
resolvió subiendo `@aws-sdk/client-s3`/`s3-request-presigner` a la misma versión (`^3.1112.0`), no
con un workaround — las tres dependencias de AWS SDK convergen a una sola resolución.

### Un bug real, aparte, en un commit separado (a pedido)

`urlFirmada()` tenía `ResponseContentType: "application/pdf"` hardcodeado desde antes de que
`claveDeComprobante()` admitiera `.jpg`/`.png`: una foto de depósito se descargaba anunciada como
PDF. Cerrado en `9eef2af`, con dos tests contra MinIO real que confirman el content-type correcto
por extensión.

### Lo que NO se resolvió y hay que saber que está

- **La credencial del entorno real**, a propósito (ver punto 5 arriba) — es la próxima decisión de
  hosting, no una omisión de esta tanda.
- **No hay pantalla todavía.** `formulario.tsx` (el que sube el archivo desde el navegador,
  consumiendo `prepararSubidaDeComprobanteAction` + el `url`/`campos` que devuelve) es la próxima
  tanda — las constantes que va a necesitar (`TAMANO_MAXIMO_COMPROBANTE_BYTES`,
  `CONTENT_TYPES_COMPROBANTE`) ya están en `packages/shared/src/cobros.ts`, puestas ahí a pedido
  específicamente para esto.
- Dos fixtures de test (`pagos-rls.test.ts`, `cobros-imputacion.test.ts`) reusaban una misma storage
  key de comprobante entre pagos — correcto antes de `uq_pago_comprobante_adjunto`, no después. Se
  corrigieron generando un token nuevo por llamada; si aparece un tercer archivo con el mismo patrón
  (`grep -rn AbCdEfGhIjKlMnOpQrStUv packages/data/test/`), es el mismo síntoma.

### Por dónde se retoma

1. **`formulario.tsx`** de subida de comprobante en `apps/web` — la pieza de UI que falta para que
   todo esto sea usable desde una pantalla.
2. **Antes de mergear**: decidir si conviene una pasada de `code-reviewer`/`tester` sobre el diff
   completo, además del panel que ya lo revisó en la etapa de diseño (nada de esto pasó por
   `code-reviewer` todavía). No se pusheó ni se tocó ningún PR.
3. La decisión de hosting real, que destraba §2.3.1 de `docs/devops/01-entornos.md`.

---

## 2026-08-18 — El backend de Cobros, pasado por panel antes de escribirse, y probado contra Postgres real

**Estado: backend COMPLETO y VERDE en local (388/388 tests, 17/17 archivos), NO COMMITEADO
todavía.** Todo lo de abajo son cambios en el working tree de `main`, sin commit — quien retome esto
tiene que decidir cómo lo corta en commits/PR, no asumir que ya está en el historial. Migraciones
aplicadas contra `admin-barrios-postgres` (local); en ningún otro entorno.

Implementa `docs/diseno/01-alcance-modulos.md §4.4` (Cobros) y el modelo real de
`docs/diseno/03-modelo-datos.md §B.4`, que se reescribió para reflejar lo construido — el boceto de
Fase 6B y el código ya no coincidían en tres puntos y ese doc es la fuente de verdad de diseño, no el
código solo.

### Qué entró

Migraciones `0032`→`0040` (detalle fila por fila en `packages/data/README.md`): tabla `pago`
(anclada a `unidad_funcional_id`, anulación pareada/congelada, `CHECK` de
origen/registrador/comprobante), `pago_imputacion` (contra `liquidacion`, con su propia anulación,
candado de concurrencia `for update` de `pago` y `liquidacion` en ese orden, sobre-imputación
bloqueada), `barrio.orden_imputacion` + `app.resolver_imputacion()` (falla cerrado sin criterio
configurado), `app.v_estado_cuenta_uf` (`security_invoker = true`) + `saldo_uf` (saldo por unidad
mantenido incremental por trigger, para la grilla del barrio), `recibo_emitido` + `recibo_secuencia`
(numeración de recibo **secuencial por barrio**, no un identity global), `descarga_documento`
generalizada (URL firmada, TTL≤600s, ahora también sirve `pago`/`recibo_emitido`), y `trabajo.tipo`
migrado de enum nativo a `text`+`CHECK`. Servicios nuevos: `packages/data/src/servicios/pagos.ts` y
`cobros.ts`.

### El proceso, porque importa para la próxima vez que se toque dinero+RLS

Pasó por panel completo (`arquitecto-software`, `security-engineer`, `dba-data`) **antes** de
escribirse una sola migración, según el protocolo obligatorio de `CLAUDE.md §3.1`. El panel encontró
y corrigió, sobre el plan original:

- El grano de `pago_imputacion` estaba mal (contra `item_liquidacion`, se corrigió a `liquidacion`).
- **Hallazgo bloqueante real**, no cosmético: sin `security_invoker = true`, `v_estado_cuenta_uf`
  iba a filtrar el estado de cuenta de TODOS los barrios en cualquier Postgres donde el dueño del
  esquema sea superusuario (dev/CI incluido) — sería la primera `CREATE VIEW` del esquema y no había
  precedente que lo cubriera.
- El fix propuesto para el `ALTER TYPE … ADD VALUE` de `trabajo.tipo` (partir en dos migraciones)
  **no alcanzaba** — lo descartó `dba-data` después de leer el migrador real
  (`drizzle-orm/pg-core/dialect.js`) y confirmar contra Postgres que `pnpm db:migrate` aplica todas
  las migraciones pendientes de una corrida en una sola transacción. Se resolvió con `text`+`CHECK`
  en vez de enum nativo — ver la regla nueva que quedó escrita en doc 03 §B.4.
- Condición de carrera real en la imputación (dos pagos concurrentes contra la misma liquidación):
  se cerró con `for update`, verificado con un test de dos conexiones reales, no solo con el `CHECK`
  aritmético.

### Lo que NO se resolvió y hay que saber que está

- **Deuda de test** (`### 6.bis` de este mismo archivo): `crearLiquidacionEmitida` en
  `estado-cuenta.test.ts` arma el período con `Math.random() % 12`, sin garantía de unicidad contra
  `uq_periodo_barrio`. No explota hoy porque los cuatro archivos de test nuevos limpian entre tests,
  pero es una fragilidad dormida.
- **Pendiente de producto/dominio, no de código:** con `pago_imputacion` apuntando a `liquidacion`
  (no a `item_liquidacion`), los criterios `capital_primero` y `fifo_estricto` de
  `orden_imputacion` se comportan **igual** hoy — falta hablar con `administrador-consorcios` antes
  de que alguien elija entre dos opciones que no hacen nada distinto.
- Proveedores/Órdenes de pago y el motor de conciliación automática quedaron **fuera de esta tanda**
  a propósito — son el próximo módulo, no una omisión.

### Por dónde se retoma

1. **UI**: pantalla de estado de cuenta, alta de pago manual, descarga de recibo — no se tocó
   `apps/web` en esta tanda, es el paso siguiente.
2. **Antes de mergear**: decidir el corte de commits/PR (nada de esto está commiteado), y considerar
   si conviene otra pasada de `code-reviewer`/`tester` sobre el diff completo antes del PR, además
   del panel que ya lo revisó en la etapa de diseño.
3. Las dos deudas de arriba (el `Math.random()` de test, y la charla pendiente con
   `administrador-consorcios` sobre los criterios de imputación).

## 2026-08-07 — La pantalla de entrada, la tipografía que nunca se cargó, y dos reglas de gate que nacieron rotas

**Estado: MERGEADO a `main` (PR #18, merge `a8aaac6`), con el gate de CI en verde.** Implementado y
**mirado por el usuario**, que aprobó el layout —la verificación final de una pantalla sigue siendo
suya, no de un test—. Gate: **653 unitarios**, **359 contra Postgres**, y el build de la web deja
`/entrar` **dinámica**. Tres commits: `336e980` (lo que bloqueaba el diseño), `d6f43ee` (la pantalla)
y `0c4cef1` (documentación). Revisado por `code-reviewer`, atacado por `tester` y cerrado por
`documentador`; los hallazgos de los dos primeros están aplicados y son los §8, §9 y §10 de abajo.
Cierra el punto 7 de la entrada anterior.

Se venía a hacer la pantalla de login. Para poder hacerla hubo que arreglar antes tres cosas del
sistema de diseño que **nadie había mirado nunca**, y cada una de las tres había estado ahí desde el
principio.

### 1. Geist estaba declarada desde el primer día y jamás se había cargado

Los tokens la nombran desde que existe el sistema de diseño, pero los archivos de la fuente no estaban
en el repo: **la aplicación entera venía corriendo con la pila de reserva del sistema**. Nadie lo vio
porque una fuente que falta no rompe nada, cambia de forma.

No alcanzaba con instalarla. El token decía `Geist` como **nombre literal**, y la familia se registra
con un nombre generado, así que pedirla por su nombre bonito seguiría sin encontrar nada: ahora el
token apunta a la **variable que publica el paquete**, con el literal como reserva. Los archivos
**viajan con la aplicación: cero CDN en tiempo de ejecución**, la misma regla que el PDF ya cumplía
(ADR-0001). Una demo que depende de una red ajena para verse como se diseñó no es una demo.

### 2. Faltaba un color que sirviera de fondo, y por eso nace `marcaSuperficie`

No había **ningún** token que se pudiera usar como superficie a sangre para poner texto encima.
`primary` está calibrado como **tinta**, no como fondo: da **3,74** con blanco. Entra
`marcaSuperficie` con sus dos niveles de texto (`marcaSuperficieFg` y `marcaSuperficieFgTenue`) y su
par claro/oscuro.

En oscuro la superficie de marca es **tenue, y NO el menta del primario**, y eso está escrito con su
motivo y con un test que lo sostiene: un panel entero de menta proyectado en una sala encandila, y la
demo se muestra proyectada. La decisión de que `primary` no sirve de fondo también quedó como
afirmación verificable, para que nadie la "simplifique" pintando el panel con el primario.

### 3. Tres defectos de contraste, encontrados al medir la paleta por primera vez

Ninguno de los tres se veía a ojo y ninguno estaba verificado por nada:

- **`warning` sobre `warningSubtle`: 4,46**, contra un mínimo de 4,5. Cuatro centésimas por debajo, y
  **justo el par para el que esos dos tokens existen**. Corregido a 4,74.
- **`success` sobre `successSubtle`: 4,49.** Corregido a 5,6.
- **El texto de un botón primario: 3,74.** Este **no se corrigió**, y está escrito abajo como deuda.

### 3.bis ⚠ La deuda de contraste del botón primario — decisión del usuario, no de un test

Arreglarlo significa **oscurecer el teal de "Verdemar"**, la dirección visual que el usuario ratificó
el 2026-08-03, y eso **cambia todos los botones de la aplicación**. Es una decisión de identidad
visual, no de accesibilidad, y se toma con el usuario mirando la pantalla.

Mientras tanto el test hace lo único que corresponde: **clava el valor medido con cota por arriba y
por abajo**. No puede empeorar en silencio, y tampoco puede desaparecer del radar — si alguien lo
mejora, el test falla y obliga a venir a borrar la deuda, que es exactamente lo que tiene que pasar.

**Dato útil para cuando se decida:** `primaryHover` (**#0F766E**), que **ya está en la paleta**, da
5,47 con blanco. O sea que el arreglo probablemente sea correr la escala un escalón, no inventar un
color nuevo. *(Esto además corrige una línea del CHANGELOG que decía que el botón primario ya llegaba
a AA: era optimista, medido da 3,74.)*

> **✅ Resuelta para el REPOSO — antes del 2026-08-20.** Quien lea esto hoy: la deuda de arriba es
> historia, no un pendiente. `Boton` (`packages/ui/src/boton.tsx`, variante `primario`), `.botonPrimario`
> (`formulario.module.css`) y `.nuevo` (`liquidacion.module.css`) usan los tres `--primary-hover` como
> fondo en reposo (5,47:1) — verificado leyendo el código real el 2026-08-20, no por este comentario.
> **Lo que sigue abierto es otra cosa, no esto**: el estado `:hover` de esos mismos tres componentes
> vuelve a `--primary` puro (3,74:1) — ver la entrada del 2026-08-20 más arriba en este archivo
> ("El hover del botón primario, con tres variantes sobre la mesa").

### 4. `contraste.test.ts` es nuevo, porque el sistema afirmaba accesibilidad sin verificarla

Mide **pares declarados**, no todos contra todos: un par que nadie usa no es un defecto, y un test que
se queja de combinaciones imposibles se termina apagando. Umbral **4,5** —el AA de texto normal— para
todos, sin aflojarlo a 3:1 "por ser texto grande": la mitad de estos pares termina en un renglón de
12 px, y afinar el umbral por pieza es exactamente cómo un sistema de diseño se degrada de a poco.

### 5. `apps/web/src/servidor/` no tenía ni un test, y ahí vive el cerrojo 5

Es el módulo que **rechaza las credenciales que no le tocan** (`DATABASE_URL` del dueño del esquema y
`DATABASE_URL_JOB` con `BYPASSRLS`). Estaba verificado **solo sobre el `docker-compose.yml`**: se
comprobaba que el archivo no las pasara, **no que el proceso las rechazara si llegaban igual** — que
es justo el caso contra el que el cerrojo existe, porque la amenaza es lo que no escribimos nosotros
(una dependencia comprometida, un `postinstall`, un SSRF a `/proc/self/environ`).

Para poder testearlo hubo que **resolver `server-only` a su entrada vacía** en la configuración de
Vitest —la misma que usa React del lado del servidor—, y ensanchar el tipo del parámetro, que exigía
`NODE_ENV` sin usarlo.

### 6. ⚠ Deuda que NO se resolvió y hay que saber que está: `instrumentation.ts` no lo verifica nadie

Desde que los recursos de `apps/web` pasaron a armarse **perezosamente** (para que compilar dejara de
exigir credenciales de producción), `apps/web/src/instrumentation.ts` quedó como la **única** pieza
que sostiene la **vuelta 1 del candado del ADR-0002 §2.4** — y de esa pieza **no se verifica nada**.

Un test puro no puede probar dos cosas que son justo las que importan: que Next efectivamente llame a
`register()` al levantar el servidor, ni que un rechazo ahí **aborte** el arranque en vez de quedar
logueado. **Si Next loguea y sigue**, el contenedor queda verde, el health-check pasa, el despliegue
se da por bueno y **cada request devuelve 500**.

**Es trabajo de `devops`**, e incluye que el health-check **toque una ruta que ejercite los
recursos** — un endpoint que responde 200 sin abrir la base no prueba que el proceso pueda atender.

> **⚠ Esta deuda era DOS cosas, y el 2026-08-20 se cerró solo una.** `verificarArranque()` (la lógica
> que `instrumentation.ts` dispara — los dos chequeos: RLS sujeta siempre, `usuario_demo` vacía fuera
> de `local`) **ya tiene test contra Postgres real**, ver la entrada del 2026-08-20 más arriba
> ("`verificarArranque()`, contra Postgres real — y una vuelta 1 más fuerte de lo que parecía"). Lo
> que sigue exactamente como está descripto acá arriba —sin resolver— es la otra mitad: que Next
> **efectivamente llame** a `register()` al arrancar, y que un `throw` ahí **aborte** el proceso en
> vez de quedar logueado. Esa mitad tiene su propia entrada separada, también del 2026-08-20
> ("Deuda 2 de `instrumentation.ts`, sin tocar"), para que no se lea como resuelta.

### 6.bis ✅ RESUELTA 2026-08-20 — `crearLiquidacionEmitida` no garantizaba unicidad de período

*(Texto original de la deuda, sin tocar, para el historial — ver el cierre justo abajo.)*

`packages/data/test/estado-cuenta.test.ts` arma el período de cada liquidación con
`Math.random() % 12`, contra un `barrio_id` que comparten los cuatro `it()` del archivo. Eso no
garantiza unicidad contra `uq_periodo_barrio` (`periodo_expensa`): con dos corridas de la misma
franja de meses sobre el mismo barrio, hay una colisión real posible.

**Hoy no explota** porque el módulo de Cobros (2026-08-16/17) le agregó limpieza por test
(`afterEach`) a los cuatro archivos nuevos, y cada `it()` arranca sin períodos de una corrida
anterior con los que colisionar. Pero si un test futuro llega a crear **dos** liquidaciones dentro
del mismo `it()` sin pasar por el helper con contador determinístico (el que ya usa
`crearLiquidacion` de `cobros-imputacion.test.ts`), la colisión puede volver a aparecer — y esta vez
sin la limpieza entre tests para taparla.

**El arreglo, cuando alguien lo haga:** cambiar `crearLiquidacionEmitida` al mismo contador
incremental que ya prueba que funciona en el otro archivo, en vez de depender de que la
probabilidad de colisión sea baja.

> **El cierre.** Auditado antes de tocar nada: NO era una sola copia, eran **dos** — el texto de
> arriba solo nombraba `estado-cuenta.test.ts`, pero `saldos-uf.test.ts` tenía la misma función,
> el mismo `Math.random() % 12`, el mismo problema, sin que la deuda la mencionara. Las dos se
> cambiaron al mismo contador determinístico de `crearLiquidacion()` (`cobros-imputacion.test.ts`):
> `contadorPeriodo += 1; mes = (contadorPeriodo % 12) + 1; año = base + Math.floor(contadorPeriodo /
> 12)` — sin inventar un mecanismo nuevo, el que ya prueba que funciona ahí. Cada archivo conserva su
> año base propio (2051 / 2052, igual que antes) — no hace falta que coincidan entre archivos porque
> cada uno arma su propio `arbol`/`barrio_id` en `beforeAll`, así que el conflicto que importa es
> DENTRO de un mismo archivo, no entre archivos. Confirmado con `grep` que no queda ninguna otra
> copia de `Math.random() % 12` en todo el repo. `pnpm test:db`: 23 archivos, 422 tests, verde.

### 7. La pantalla de entrada, como portada del producto

Es lo primero que se ve en la demo y hasta acá se leía como una herramienta de desarrollo: borde
punteado, un pie con `APP_ENTORNO` y el número de migración, y un texto escrito para mí que hablaba de
"descubrir agujeros de aislamiento".

Ahora: **panel de marca a sangre** con la marca y una línea descriptiva, nada más; y a la derecha la
tarjeta, con **la declaración de que es una demostración arriba de todo**, «Entrar», y el elenco con
**el rol como protagonista**. Eso último no es adorno: un estudio con varios barrios y varios empleados
entiende en cinco segundos que el sistema aísla por persona viendo que la administradora ve todo, el
operador un solo barrio y la contadora solo lee.

**Sin ningún campo de credencial, ni siquiera decorativo**, y el motivo va escrito porque es la clase
de cosa que alguien "agrega para que se vea más real": **un campo que no verifica es una afirmación
falsa sobre la seguridad del producto**, y uno de texto libre convertiría el formulario en un delator
del elenco (se tipea un nombre y el sistema contesta si existe). La honestidad se reescribió **como
capacidad** —«elegí desde qué rol mirar»— en vez de como disculpa.

### 8. ⚠ La lección de la tanda: **una regla de gate no está terminada hasta que se la vio FALLAR**

Entraron cuatro reglas nuevas de arquitectura (10b a 10e) y **dos nacieron rotas**. No es que fallaran:
**pasaban en verde sobre exactamente el código que decían prohibir**. Eso en este repo es peor que un
bug, porque una regla que se lee como cerrojo y es un cartel invita a confiar.

- **10e** contaba etiquetas `<form` literales y exigía dos. La forma vieja —un formulario por persona—
  tenía el `<form>` **adentro del `.map()`**: una sola etiqueta literal en el archivo. Verde sobre lo
  prohibido.
- **10d** exigía que la palabra "demostración" apareciera en el archivo, y **sobrevivía a borrar la
  banda entera**: la palabra aparece cuatro veces más por otros motivos.
- **10c** enumeraba lo prohibido, y `tester` la esquivó **dos veces**: `type={"password"}` y
  `type={"pass" + "word"}`.

Las dos reglas que salen de acá, y valen para cualquier cerrojo futuro:

1. **Una regla de gate no está terminada hasta que se la vio fallar contra el código que prohíbe.**
   Suponer que funciona es lo mismo que no tenerla, con la desventaja de que además tranquiliza. Las
   cuatro de esta tanda se verificaron haciéndolas fallar.
2. **Enumerar lo prohibido es una carrera que se pierde siempre.** Cuando se pueda, **afirmar en
   positivo lo que sí tiene que ser cierto**. Acá: en vez de listar tipos de campo prohibidos, la
   regla dice que **esa pantalla no tiene ni un `<input>`** —el identificador viaja en el botón
   `submit`— y que `packages/ui` no tiene ninguna pieza de credencial. Una condición sobre la etiqueta
   entera no se rodea con una concatenación, y de yapa mata el envío implícito.

*(La cuarta, **10b**, no estaba rota pero sí era ciega: iba por regex y no veía un `import()` dinámico.
Ahora usa el mismo caminante de especificadores que las reglas 1, 2 y 2b. Existe porque sin ella la
pantalla podía fabricarse su propia `EntradaHttp` con un `Host` inventado y apagar sola la vuelta 2 del
candado.)*

### 9. Dos justificaciones que yo había escrito eran falsas, y se corrigieron en vez de borrarse

Un diagnóstico inflado no es inofensivo: manda al próximo a buscar algo que no existe.

- Escribí que un formulario por persona dejaba que **un doble clic entrara con quien no era**. Falso:
  el doble clic cae sobre el mismo elemento y manda el mismo identificador.
- Escribí que el pool huérfano **filtraba "sin límite"**. Falso: `pg.Pool` no abre nada en el
  constructor, era basura recolectable. *(El reordenamiento —armar el provider de identidad **antes**
  que el pool— se hizo igual, y sigue siendo correcto; lo que estaba mal era el tamaño del problema.)*

### 10. Desborde real, encontrado atacando la pantalla con datos hostiles

Un nombre o un alcance **largo y sin espacios** rompía el ancho a 320 px: **hasta 3126 px medidos**. Y
esto **no es dato del seed, es dato que carga el cliente** —el nombre de una persona y el de un
barrio—, así que no alcanza con "en la demo no pasa". Los tres textos de la tarjeta cortan palabra.
Verificado con un nombre de 75 caracteres y un texto de 324 sin un solo espacio: 320 px exactos.

### 11. El formato del rol tiene un solo dueño

Estaba escrito a mano en tres literales del seed y parseado en la pantalla: la convención existía tres
veces como prosa y **cero veces como código**. Ahora la arma y la parte
`packages/data/src/servicios/usuarios-demo.ts`, el servicio devuelve `rol` y `alcance` ya separados, y
la etiqueta que ve el cliente **se deriva del mismo `rol` que se inserta en `membership`** — no se
afirma en un test que coincidan: se hace imposible que digan cosas distintas. Un chip que dijera
OPERADOR mientras la RLS aplica `contador` es un problema de **credibilidad delante del cliente**,
no un bug cosmético.

### 12. Pendientes declarados

1. **La variante «este entorno no tiene pantalla de ingreso» no se pudo ver en pantalla.** El único
   proveedor implementado es el de demostración, y con cualquier otro la fábrica lanza **antes** de
   renderizar. El texto existe y está escrito; que se vea bien es lo que no se verificó.
2. **Login real con usuarios ficticios: dimensionado, no hecho.** `arquitecto-software` lo estimó en
   **3 jornadas**, de las que **sobrevive el 70 %** cuando se elija el proveedor definitivo: lo que
   queda es lo más caro —la tabla `usuario` y el puente hacia `membership`, que es el punto 2 del
   ADR-0002 §2.5—, y lo que se tira es el verificador de contraseñas y la firma de la cookie.
   **Decisión del usuario: primero la pantalla, y el login como tarea propia.** Anotar también lo que
   implica en la demo: **tipear una contraseña en vivo en cada cambio de personaje**, delante del
   cliente.
3. **Las apps de Vercel y Supabase colgadas del repo siguen sin revisar** (punto 8 de la entrada del
   2026-08-06). No bloquean nada; siguen siendo dos aplicaciones de terceros con permisos sobre el
   código y sin justificación escrita.
4. **La deuda de contraste del botón primario** (§3.bis) y **el `instrumentation.ts` sin verificar**
   (§6), que son las dos que hay que tener presentes al planificar la próxima.

**⚠ Lo único que está esperando una respuesta del usuario y bloquea trabajo futuro es el §3.bis** (el
teal de los botones). No es urgente, pero es la clase de decisión que conviene tomar **antes** de
construir más pantallas: cuanto más botones existan, más caro sale cambiarlo. El dato que necesita
para decidir está escrito ahí: `primaryHover` (#0F766E) ya cumple, así que probablemente sea correr la
escala un escalón y no inventar un color.

### 13. Por dónde se retoma

El orden que el usuario fijó el 2026-08-06 sigue igual, ya sin el login adelante:

1. **Cuenta corriente por unidad** — además de valer por sí sola, llena el hueco a propósito de la
   boleta.
2. **Cobros** — sin esto no hay total cobrado, mora real ni saldo.
3. **ABM de barrio** — denominación, logo, CUIT y datos del emisor; hoy solo los escribe el seed.
4. **Importación de facturas y tickets.**

### 14. Cómo quedó la máquina al cerrar

Docker levantado (Postgres y MinIO), base migrada y **sembrada**, y el servidor de desarrollo de la
web corriendo en el **:4000**. Si quien retoma no lo encuentra así, `docker compose up -d`,
`pnpm db:migrate`, `pnpm db:seed` y `pnpm --filter @admin-barrios/web dev`.

⚠ **Después de esta tanda hay que volver a sembrar sí o sí**: el orden del elenco y la etiqueta de rol
salen del seed, y una base sembrada con la versión anterior muestra la administradora última y sin
chip.

---

## 2026-08-06 — La boleta pasa a ser el mock aprobado, y el medio de cobro es del barrio

**Estado:** implementado y **mirado**. Gate: **602 unitarios**, **359 contra Postgres**, **33 de
PDF** — todos verdes. Las dos hojas se renderizaron y se miraron: **una página cada una**. El punto
de §5 de la entrada anterior ("el layout del PDF, y ya NO está bloqueado") queda cerrado, incluida la
advertencia práctica de que no se sabía cómo mirar un PDF generado por nosotros: ahora se sabe y se
hizo.

Entraron dos cosas y **la segunda vale más que la primera**.

### 1. El layout — se PORTÓ el mock, no se parcheó la plantilla

El mock aprobado (`tmp/mock-boleta/mock-v2.html`) se llevó **entero** a la plantilla; no se ajustó la
plantilla vieja para que se le pareciera. Lo que cambia en la hoja:

- Los títulos son **«Detalle del período»** y **«Composición del gasto»**.
- **La aclaración de cada concepto va en renglón propio**, debajo del concepto, y no apretada al lado.
- **El pie dejó de ser un cupón suelto**: ahora es una sección con nombre, **«Cómo pagar esta
  boleta»**. Un cupón sin encabezado obliga al vecino a deducir para qué sirve ese rectángulo.
- Entró la **tarjeta de evolución mensual** — chica, al costado, con barras angostas y altas: mes
  anterior, mes actual y la última variación.

⚠ **La tarjeta sigue la cuota ORDINARIA, no el total, y no es un detalle de implementación.** El
total lleva extraordinarias en cuotas, bonificaciones que se ganan o se pierden, saldo anterior e
intereses: una tira sobre eso sube y baja por motivos que no contestan la única pregunta del bloque
("cuánto aumentó la expensa"). Y sobre todo, **el vecino compara lo que ve contra lo que pagó**: si
la barra del mes no coincide con el número que él transfirió, el gráfico entero pierde autoridad.
Está escrito en el esquema (`shared/documentos/vista-boleta.ts`), junto con las dos verificaciones
que lo sostienen: la tira **termina en el período de esta boleta** y los períodos son
**consecutivos** (una tira con huecos dibuja barras contiguas y miente sobre el ritmo del aumento).

### 2. El medio de cobranza es configuración del barrio — esto es lo que importa

Estaba **hardcodeado** en `apps/worker/src/main.ts` (`const medio = crearMedioGenericoDemo()`): un
literal a nivel módulo, para todos los barrios de todos los administradores. La abstracción
`MedioCobranza` existía desde el ADR-0001 §4.4 —puerto, registro y resolución por clave— y **no la
usaba nadie**. Portabilidad como promesa sin evidencia.

Ahora sale de **`barrio.medio_cobranza_clave`** (migración **`0031`**, `text` y no un `enum` a
propósito: agregar un adapter no puede exigir una migración, y la clave se valida al resolver). Y hay
**dos adapters**, que es lo que cobra la promesa:

| Adapter | Qué imprime | Troquel |
|---|---|---|
| `generico-demo` | cupón de caja, código de barras | **Sí** |
| `transferencia-qr` | QR + CBU + alias | **No** |

**En la demo se cambia una fila y la hoja cambia de forma de pago, sin tocar la plantilla ni el
generador.** Los dos barrios sembrados usan medios distintos a propósito (Los Talas va por
`transferencia-qr`, Los Aromos se queda con el default): si los dos cobraran igual, la demostración
estaría afirmando que hay una sola forma de cobrar. Es la regla 6 de `CLAUDE.md` aplicada al dato
sembrado.

El troquel y sus rótulos dejaron de estar escritos a mano en la plantilla y los declara el adapter
(`bloquePago.presentacion`), porque **es el único que sabe qué hace su red**. Con un medio 100 %
electrónico, *"PRESENTÁ ESTA PARTE EN LA CAJA"* es **falso** y la línea de tijera promete un trámite
que no existe — el mismo error que "Prorrateo del mes" en un barrio de cuota fija, pero impreso en el
papel que recibe el vecino. El `.default()` del campo reproduce exactamente el papel de hoy, así que
ninguna vista `boleta/1` ya emitida cambia de forma.

### 3. No se inventa ningún código de barras *(decisión del usuario, 2026-08-05)*

La demo muestra que el sistema **se adapta** al medio de cobro que el barrio tenga o incorpore; **no
replica la boleta del piloto**, de cuya operatoria —cómo se genera el código, cómo procesa la red de
cobranza— no tenemos los detalles. Ver `relevamiento-liquidacion.md` §9.7.1.

Lo que sostiene esa afirmación se extrajo a **`packages/documentos/src/cobranza/inercia.ts`**, para
que los dos adapters compartan **una sola copia** en vez de dos que se pueden desincronizar. Y
`transferencia-qr` la afirma **en positivo**, no por omisión: el CBU tiene que dar
`cbuValido() === false`, el QR tiene que llevar el CVU inexistente y **ninguna URL**, y **no puede
haber código de barras presente**.

De paso se borró `MEDIOS_SIN_VALOR_DE_PAGO`, una lista que decía ser verificada por
`solicitudDeBoleta()` y **no lo era** —un `grep` sobre el repo devolvía su propia declaración y nada
más—. Una salvaguarda que se lee como activa y no lo está es peor que no tenerla, porque el próximo
que agregue un adapter va a confiar en ella. Las reales son dos: cada adapter afirma
`sinValorDePago` en su `verificar()`, y el renderizador estampa la marca de agua leyendo ese flag.

### 4. Las dos fechas de vencimiento ya pueden llevar importes distintos

Había una regla que **exigía que los dos importes fueran iguales** ("la fecha tope no es un segundo
vencimiento con recargo: lleva el mismo importe"). El cuidado era bueno —sin modelo de recargo, dos
importes distintos serían la plantilla inventando un punitorio—, pero **el origen de la regla estaba
mal**: salía de mirar el papel del barrio piloto, que no cobra recargo. Generalizar la política de un
barrio a una restricción del modelo deja al producto sin poder representar al barrio de al lado, que
sí lo cobra. Se levantó, y `fechaTope` dejó de estar hardcodeada en `null`. **El doc 09 §B.6 quedó
corregido.**

### 5. Deuda y pendientes conocidos — van escritos como tales

1. **El hueco de abajo a la izquierda de la boleta queda a propósito.** Lo va a llenar la **cuenta
   corriente por unidad** cuando exista ese módulo. **Decisión del usuario: no es un defecto**, y no
   hay que "arreglarlo" estirando nada.
2. **El código de barras se imprime pero no se decodifica.** Los trazos del SVG se aplastan por un
   escalado no uniforme (`preserveAspectRatio="none"`) en
   `packages/documentos/src/simbolos.ts`, ~líneas 227-228. **Decisión del usuario: queda así** hasta
   que haya definición de producto sobre el convenio de cobranza — hoy no hay a qué ser fiel.
3. **El barrio Los Aromos no muestra tarjeta de evolución**, porque el seed le da un solo período y
   la tira necesita **dos puntos como mínimo**. Es el comportamiento correcto (`evolucion: null` ⇒ no
   se dibuja), pero conviene saberlo antes de mostrarlo y creer que se rompió.
4. **Renombrar `tope` → `segundoVencimiento` sigue siendo deuda.** El nombre viaja adentro de cada
   `vista` congelada de `documento_emitido` y `vistaBoletaSchema.version` es un
   `z.literal("boleta/1")`: renombrar obliga a **subir a `boleta/2` y escribir el lector
   multi-versión, que no existe**. No es pereza, es el orden de las cosas.
5. **La denominación del barrio de valor fijo pasó a `"expensa"` en el seed.** Se vio en la boleta
   emitida: `sugerirDenominacionConcepto("sa")` devolvía `"cuota social / aporte"`, que **no es una
   denominación sino dos opciones** guardadas en un campo que se imprime — el renglón salía *"Cuota
   social / aporte ordinaria 07/2026"* y el rótulo del bloque de comparación, en versalitas de 12 pt,
   *"CÓMO CAMBIÓ TU CUOTA SOCIAL / APORTE"*. Ahora devuelve un solo sustantivo y la alternativa viaja
   aparte. **Esto invalida la línea de la entrada del 2026-08-04** que decía que el barrio demo Los
   Talas dice "cuota social / aporte": ya no.

### 6. ⚠ La lección más cara de la sesión — esto es lo que hay que leer antes de tocar la boleta

**El plan de implementación decía "la plantilla" seguido de una lista de ajustes, y eso se ejecutó
como parche en vez de como port del mock.** Costó **media sesión** de ida y vuelta, y el usuario lo
dijo textual:

> *"es una mezcla de un formato (EL MOCK) con el de la plantilla"*

Las reglas que quedan, y valen para cualquier pieza visual, no solo para la boleta:

1. **Si hay un mock aprobado, el mock ES el entregable.** El plan lo escribe con esas palabras —*"se
   porta el mock"*, nunca *"se ajusta la plantilla"*—. Si eso implica reescribir el archivo entero,
   se reescribe.
2. **El criterio de aceptación es visual:** renderizar y poner el resultado **al lado del mock**. Y
   renderizar **todas las variantes** —acá eran dos medios de cobro, con troquel y sin—, porque el
   presupuesto vertical se rompe en una sola y en la otra no se ve.
3. **Nunca dar por verificado extrayendo texto del PDF.** El texto puede estar entero y la hoja estar
   rota. **Se mira.**
4. **Antes de conservar algo de la plantilla vieja, hay que justificar por qué el mock NO lo tiene.**
   Caso testigo de esta sesión: las filas de vencimiento e importe se dejaron en el cupón *"porque el
   cajero cobra lo que el papel dice"*, y resultó que **el talón también está adentro del recorte** y
   ya las imprimía. La misma cifra salía **dos veces en el mismo pedazo de papel**, en dos formatos
   distintos.
5. **La hoja A4 está al límite.** Cada milímetro de aire que se le da al cuerpo **se lo saca a la
   zona del detalle**, y el renderizador **corta la emisión** antes que recortar una línea de dinero.
   Un plan que promete "más aire" sin decir **de dónde sale** está mintiendo.

### 7. Por dónde se retoma — **la pantalla de login** *(decisión del usuario al cerrar)*

Es lo primero que se ve en la demo, y hoy es lo único del recorrido que nadie miró con criterio de
producto. Detrás siguen, en este orden:

1. **Cuenta corriente por unidad** — además de valer por sí sola, es la que llena el hueco del punto
   5.1 de la boleta.
2. **Cobros** — sin esto no hay total cobrado, mora real ni saldo.
3. **ABM de barrio** — la denominación, el logo, el CUIT y los datos del emisor; hoy solo los escribe
   el seed.
4. **Importación de facturas y tickets.**

### 8. Deuda de devops encontrada al cerrar: dos apps de proveedor colgadas del repo

Al mirar por qué el PR #17 no arrancaba el gate apareció que **cada commit crea tres check-suites**:
la de GitHub Actions —la nuestra, la que `main` exige— y las de las apps de **Vercel** y **Supabase**,
instaladas en el repositorio.

Hoy **no bloquean nada**: la protección de `main` exige solo el check `gate`, y esas dos quedan en
`queued` sin consecuencia. Se anota igual por dos motivos:

1. **Contradice el ADR-0000.** El proyecto es agnóstico de proveedor de datos, auth y storage, y la
   decisión está tomada y documentada: Postgres propio con Drizzle, no Supabase. Una app de Supabase
   con acceso al repo es la clase de atadura que ese ADR vino a evitar, aunque hoy no ejecute nada.
2. **Es una superficie de acceso que nadie revisó.** Son dos aplicaciones de terceros con permisos
   sobre el código. Si quedaron de una prueba vieja, hay que sacarlas; si alguna se va a usar
   (Vercel es el candidato plausible para el hosting de la web), va escrita en `docs/devops/` con su
   motivo, y no simplemente instalada.

**Qué hacer:** revisar en *Settings → Integrations → GitHub Apps* del repo, desinstalar lo que no
tenga justificación escrita, y documentar lo que quede. Es tarea de `devops` con `security-engineer`,
y no es urgente.

**Contexto de por qué se descubrió:** el 2026-08-06 GitHub tuvo un **incidente crítico de Actions**
(desde las 15:22 UTC) que descartó ~85 % de los webhooks, así que ni el push ni el PR dispararon el
gate y el merge quedó bloqueado por un check que nunca llegó a existir. **No había nada roto en el
repo**: permisos, workflow, runner y facturación se verificaron uno por uno. Queda como recordatorio
de que, ante un gate ausente, lo primero es mirar `githubstatus.com`.

---

## 2026-08-05 — El alta pregunta el modelo, y el candado que faltaba sobre lo ya emitido

**Estado:** implementado, revisado por panel (`analista-funcional`, `arquitecto-software`,
`ux-designer`, `security-engineer`), revisado el diff por `code-reviewer` y atacado por `tester`.
Gate: **566 unitarios**, **359 contra Postgres**, build de la web OK. Base de desarrollo reseteada y
sembrada de cero, así que la migración nueva quedó verificada aplicando desde el principio.

**Falta la verificación visual del usuario**: el formulario nuevo tiene un grupo de radios y un aviso
que aparece al elegir, y eso no se puede probar con automatización (ver la lección 3 de la entrada
anterior — sigue vigente y volvió a respetarse: nadie tocó el navegador).

### 1. Lo que se vino a arreglar (punto 1 de la entrada anterior)

`crearPeriodoSchema` no aceptaba `modelo`, así que la columna se quedaba con su `default 'variable'`
(migración `0006`) y **todo período creado desde la pantalla nacía repartiendo gastos**. Ahora el alta
lo pregunta, con las dos opciones a la vista y su consecuencia escrita.

Tres decisiones del panel que conviene no revisitar sin leer el porqué:

1. **El campo va requerido y SIN default.** Es la misma decisión que la `0014` tomó con
   `clasificacion_fiscal` y la que ya tenía `redondeo`: `variable` no es la opción neutra, es
   *repartir los gastos del mes*, tan concreta como la otra. Un formulario que no mande el campo
   tiene que rebotar. El compilador cazó los seis lugares que no lo mandaban.
2. **Sin período anterior no se preselecciona nada.** Con período anterior sí, declarando el origen.
   El `default` de la columna es una decisión de esquema (compatibilidad con las filas previas a la
   `0006`), no de producto, y `docs/diseno/08-criterios-de-reparto.md` §B es explícito: *"nunca
   sugerir un criterio por defecto: el criterio viene del instrumento"*.
3. **Se avisa, no se bloquea**, cuando se elige valor fijo y el barrio no tiene valor cargado. Dos
   motivos independientes: bloquear sería un **callejón sin salida** —el acceso a la pantalla del
   valor aparece solo si el barrio ya tiene algún período de valor fijo, así que no podría crear el
   período por falta de valor ni cargar el valor por falta de período—, y la operatoria real crea el
   mes antes de tener el valor. Tampoco es un pedido de confirmación: acá no falla nada, y ponerle
   ceremonia a algo repetible enseña a apretar "sí" sin leer.

### 2. Lo que apareció y no se venía a buscar

**Un período ya emitido se podía reescribir sin dejar rastro.** Lo encontró `security-engineer`.
`app.periodo_transicion` arranca con `if new.estado = old.estado then return new`, así que un `update`
que **no toca el estado** pasaba entero en cualquier estado, y la policy de `update` lo habilita a los
tres roles de gestión. No era teórico: **la boleta no guarda el modelo**, lo relee de la fila cada vez
que se arma (`vista-boleta.ts`), así que cambiarlo en un período emitido cambia lo que dice un
documento que el vecino ya recibió — con `app.validar_emision` sin volver a correr y todos los
controles cuadrando. El patrón textual de la `0029`.

Lo cierra la **migración `0030`**, que congela `modelo`, `periodo`, `barrio_id`, las dos versiones de
cálculo, `denominacion_concepto` y la firma (`emitida_at`/`emitida_por`). En borrador no congela nada,
y eso tiene su propio test: el borrador es derivado y regenerable, y un candado demasiado ancho habría
roto el recorrido normal, que es peor que el agujero.

⚠ **Dos cosas de la `0030` que hay que saber antes de tocarla:**

- **La guarda mira los DOS estados, viejo y nuevo.** La primera versión miraba solo `old.estado` y
  `tester` la esquivó con una sola sentencia que **emite y muta a la vez**
  (`set estado = 'emitida', modelo = 'fija'`): entraba con `old.estado = 'borrador'`, el trigger
  devolvía en la primera línea, y quedaba escrito el valor nuevo con el estado `emitida`.
  `app.validar_emision` no lo compensa porque corre en un `before` y lee la fila vieja. Los dos
  exploits quedaron como test —nacieron en rojo, se dieron vuelta al taparlo.
- **El nombre del trigger es una dependencia funcional.** Postgres ordena por nombre alfabético;
  `trg_periodo_emitido_inmutable` tiene que correr **antes** que `trg_periodo_transicion`, porque esa
  es la que escribe la firma que este congela. Renombrar cualquiera de los dos de forma que se
  invierta el orden **rompe emitir**. Está escrito en la migración.

### 3. Lo demás que entró

- **`CampoOpciones`** en el kit de formularios, con el remonte ante el `reset` de React 19 resuelto
  adentro del componente (como `CampoSeleccion`) y no delegado a cada pantalla. La pantalla del valor
  de la expensa **sigue con su copia a mano** y habría que migrarla: no se hizo en esta vuelta porque
  el usuario la verificó a ojo el 2026-08-04 y no conviene tocarla en el mismo movimiento.
- **`comoSeLlama` / `laX` / `deLaX` / `mayus`** subieron a `componentes/etiquetas.tsx`. `laX` miraba la
  última letra de la frase y escribía *"el cuota social"* y *"el contribución"*; ahora el género sale
  del sustantivo núcleo. Y `deLaX` existe porque faltaba la contracción: tres textos nuevos decían
  *"el valor de el aporte"*.
- **Destino `cuota`** en `DestinoDeAccion`: cuando falta el valor, mandaba a *"Ir al padrón"*.
- **Textos que asumían el prorrateo**, incluido uno que yo di por falso y no lo era: el aviso de
  coeficientes **corresponde en los dos modelos** —la versión cerrada define qué unidades entran, y
  las extraordinarias se reparten igual—; lo falso era el motivo, no el aviso.

### 4. Deuda nueva, anotada y no resuelta

1. **El default de la columna `modelo` sigue en la base.** El estado final correcto es
   `alter column modelo drop default`, como hizo la `0014` con `clasificacion_fiscal`. El radio está
   medido: `seed-demo.ts:419` y `:542`, y `ataques-escritura.test.ts` insertan sin `modelo`. Es
   migración de `dba-data`, no de esta tarea.
2. **Elegir un modelo distinto al del período anterior no pide confirmación en la base.**
   `security-engineer` lo pedía con el mecanismo de la `0025`, porque una Server Action es un POST
   público y la pantalla es ergonomía, no control. Se decidió que hoy alcanza con que la pantalla lo
   haga explícito: un borrador es visible y regenerable, y el modelo se ve en la revisión antes de
   emitir. Si aparece la pantalla de editar período, esto pasa a bloqueante.
3. **Editar el modelo de un período en borrador no tiene pantalla.** Hoy la salida es borrarlo y
   crearlo de nuevo — **conviene verificar que esa ruta exista en la UI**; si no existe, es un
   callejón chico pero real.
4. `MODELO_EXPENSA.fija = "Cuota fija"` dice "cuota" en un barrio que llama "aporte" a lo que cobra.
   Es rótulo de chip, no nombre de tabla. Toca el listado y el tablero.
5. **`expensas-liquidacion.test.ts` limpia al salir de cada caso**, así que si un caso falla se lleva
   su limpieza puesta y **el siguiente puede pasar en verde sin haber probado nada**. Lo detectó
   `tester` en carne propia armando el fixture nuevo (que quedó con `beforeEach`). Vale revisar toda
   la sección de cuota fija de ese archivo.
6. **`CampoOpciones` entró a `apps/web` y no a `packages/ui`**, contra la regla 1 del ADR-0003. La
   razón práctica es que el kit de formularios entero vive ahí y partirlo sería peor, pero **no está
   escrito en el ADR ni gateado**. O se escribe la excepción, o es deuda que crece.
7. Sigue sin crearse el comando `/relevar` que el usuario pidió, y sigue faltando el harness de DOM.

### 4.bis Cuándo vence un período respecto de su mes *(dato del usuario, 2026-08-05)*

Verificando las boletas de ejemplo el usuario aportó un hecho de la operatoria que **no estaba escrito
en ninguna parte**: *"se liquida el período de abril, en el mismo mes de abril y con vencimiento en
abril"*. La demostración lo contradecía — **los dos barrios sembrados vencían igual**, con el primer
vencimiento 45 días después del 1° del período.

No es una preferencia del piloto, **se desprende del modelo**: prorrateando no se puede saber cuánto
paga cada unidad hasta que el mes cerró, así que el cobro cae después; con un valor fijo el importe ya
estaba decidido y el mes se factura dentro de sí mismo. Detalle y tabla en `relevamiento-liquidacion.md`
§9.12.

Se corrigieron dos cosas: **el seed siembra ahora las dos operatorias**, una por barrio (si los dos
vencieran igual, la demo afirmaría que hay una sola forma de cobrar), y **la ayuda del campo del mes
en el alta depende del modelo** — decía *"no el mes en que se cobra"*, que en un barrio de valor fijo
es exactamente al revés.

Verificado sobre el modelo de la boleta, no sobre el esquema: el barrio de valor fijo emite
*"período 07/2026 · vence 15/07/2026"* y el que prorratea *"07/2026 · vence 15/08/2026"*.

**Y después el usuario corrigió el encuadre**: *"aquí hay una boleta, no se necesita chromium"*. Son
dos cosas distintas y yo las había mezclado — **generar** la boleta del sistema necesita motor de
render (`pnpm demo:boleta` falla acá porque no hay `CHROME_PATH`); **mirar** una boleta no necesita
nada. Hay tres reales del piloto en `_referencias/Boletas ejemplos/` y se leen con `pdfplumber`.

Leerlas dio más de lo que se fue a buscar, y está todo en `relevamiento-liquidacion.md` §9.12.1:

1. **El vencimiento es el día 10 del propio mes**, en las tres (períodos 03, 04 y 08 de 2026).
2. La segunda fecha va 3-4 días después y el papel la llama *fecha tope de recaudación*, sin recargo.
   ⚠ **Acá me equivoqué dos veces**: primero sembré 15 y 25 adivinando; después, al ver el papel,
   dejé `segundo_vencimiento` en `null` "para ser fiel". Lo segundo es peor y el usuario lo corrigió:
   *"vamos al concepto… primer vencimiento, segundo vencimiento. Por más que al 2do no haya
   intereses"*. Dejar el campo en `null` no es apegarse al piloto, **es quitarle una capacidad al
   producto para parecerse a él**. Quedó con las dos fechas (10 y 13).
3. La estructura de renglones del piloto (el concepto lleva el período en el nombre, la extraordinaria
   viene en cuotas `2/2`, hay una bonificación recurrente), la hoja **Letter y no A4**, y el talón
   desprendible.
4. ⚠ **El bloque de pago del convenio bancario ESTÁ en las boletas reales** —"Ente Recaudador",
   cuenta corriente, código de barras y `Código LINK / Pago mis Cuentas`—. Tener las muestras **no
   decide** el §9.7, pero ahora la pregunta al administrador se hace con el papel en la mano.

**Sigue sin mirarse un PDF generado por nosotros**, que es otra cosa y hace falta para el layout.

### 5. Lo que sigue — **el layout del PDF, y ya NO está bloqueado**

Era el punto 2 de la entrada anterior, con la advertencia de que antes había que decidir el bloque de
pago del convenio bancario. **Esa decisión se tomó el 2026-08-05** y el bloqueo se levantó:

> *"No tiene que ser la boleta de Diego, porque hay info que no tenemos. Lo que le presentemos tiene
> que demostrar la capacidad de adaptarse al sistema de cobro que se tenga (o que se vaya a
> incorporar). (…) no tiene que replicar algo, para una demo, que no tenemos detalles de la
> operatoria, generación de código de barras, proceso de Roela, etc."*

No contesta las preguntas del bloque 1: **las saca del camino crítico**. El objetivo del PDF deja de
ser *que se parezca* y pasa a ser **que se adapte** — el bloque de pago como pieza intercambiable,
que es lo que ya modela `crearMedioGenericoDemo()` y la abstracción de cobranza de
`packages/documentos`. **No se genera ningún código de barras**, ni válido ni de mentira. Detalle en
`relevamiento-liquidacion.md` §9.7.1, y el encabezado de `preguntas-a-la-administracion.md` quedó
corregido (decía "lo que frena").

**Insumos que ya están sobre la mesa** para arrancar:

- `_referencias/boleta_sistema/boleta-expensas-layout.html` — la propuesta de formato, que **al
  usuario le gusta cómo está formateada** y quedó pendiente de analizar. ⛔ El `PROMPT.md` de esa
  carpeta **no se ejecuta** (regla general de `CLAUDE.md`): se lee como insumo y se compara pieza por
  pieza contra lo decidido.
- `_referencias/Boletas ejemplos/` — tres boletas reales del piloto, más liquidaciones de gastos. Lo
  medido está en §9.12.1: hoja **Letter y no A4**, talón desprendible, el concepto lleva el período
  en el nombre, la extraordinaria viene en cuotas (`2/2`) y hay una bonificación recurrente.
- El doc 09 (`docs/diseno/09-boleta-de-expensas.md`), que es la fuente de verdad del diseño.

⚠ **Y una cosa práctica que hay que resolver antes**: `pnpm demo:boleta` **no corre en la máquina del
usuario** —no hay Chromium ni `CHROME_PATH`—, así que no se puede ver el PDF generado sin instalarlo o
generarlo por el worker en Docker. El usuario **sí vio** boletas generadas por nosotros antes, así
que el camino existe; hay que reconstruir cómo.

---

## 2026-08-04 (cierre) — Por dónde se retoma, y qué dejó esta sesión

**Estado:** repo limpio, todo commiteado. Gate: **562 unitarios**, **336 contra Postgres**, build de
la web OK. El usuario dio la sesión por buena para la demo: *"seguro aparecerán cosas a mejorar"*.

### Lo que arranca la próxima sesión, en este orden (acordado con el usuario)

**1. El alta de período no acepta el modelo de expensa.** `crearPeriodoSchema` no lo tiene, así que
**todo período nuevo nace en prorrateo**. En un barrio de cuota fija, crear un mes desde la pantalla
lo convierte en uno que reparte gastos — y con eso desaparece el acceso al valor de la expensa, que
se muestra según el modelo de los períodos. Hoy está tapado porque los períodos del barrio demo los
sembró el script.

Está anotado desde el panel del piloto (relevamiento §9.6) y sigue abierto. Es chico, y es **lo único
que puede romperse en vivo delante del administrador**. Ojo al construirlo: el modelo se guarda **por
período** a propósito (un barrio puede cambiar de criterio sin perder cómo se liquidó cada mes), y un
período `fija` sin versión de valor cargada no se puede liquidar — la pantalla tiene que decirlo
antes, no dejar crear un mes que después no cierra.

**2. El layout del PDF de la boleta**, contra `_referencias/boleta_sistema/` y el doc 09. El usuario
lo venía difiriendo con *"el layout es para el final"*, y estamos en el final.

⚠ **Antes de tocarlo hay que decidir el bloque de pago del convenio bancario** — el riesgo número uno
del relevamiento §9.7: *"sin él no es su boleta"*. Sin esa respuesta el layout se hace dos veces. La
regla ya escrita: mostrarla **sin** código de barras diciendo "esto lo trae el convenio" es
aceptable; **con uno inventado es peor que no mostrarla**. Sigue sin contestar en
`preguntas-a-la-administracion.md` bloque 1.

### Qué se hizo hoy, en una línea cada cosa

- **La pantalla del valor de la expensa** (barrios de importe fijo): se define **por porcentaje**, con
  el efecto del redondeo a la vista antes de confirmar. Detalle en `relevamiento-liquidacion.md` §9.11.
- **Cuatro defectos de dinero que ya estaban** y que esta pantalla destapó, todos con regresión: la
  boleta de un mes podía salir con el valor del mes siguiente; un aumento cargado sobre un borrador ya
  generado **no se aplicaba**; el valor podía quedar negativo; y un porcentaje mal tipeado **hacía
  explotar la Server Action**.
- **Cambiar de barrio aterriza en la portada** (regla del usuario), y el vocabulario de lo que se
  cobra sale del barrio, no del código.
- **Regla 15 del gate**: un `var(--token)` inexistente ya no pasa en silencio.

### Las tres lecciones que costaron tiempo hoy

**1. Un `refine` de Zod corre aunque el `regex` anterior haya fallado.** Zod v3 acumula issues en una
cadena de `ZodString`, no corta. Si el `refine` hace aritmética, recibe el texto crudo — y **una
excepción adentro de un validador no la atrapa `safeParse`**: sube hasta la Server Action y sale como
error genérico. Introduje ese crash *arreglando* otro hallazgo. **Verificá la forma adentro del mismo
predicado**, nunca en un `.regex()` encadenado antes.

**2. Un `var(--token)` que no existe no es un error: descarta la declaración entera en silencio.** Sin
advertencia, sin fallar el build. Siete de ocho tokens de la pantalla de documentos estaban
inventados y nadie lo vio en meses; se descubrió porque un síntoma llegó a ser visible. Ahora lo caza
la regla 15 — que se probó **contra el bug real** antes de darla por buena: un candado que nunca se
vio fallar no es un candado.

**3. Los formularios de esta app no se pueden verificar con la automatización del navegador.** Los
eventos inyectados no disparan los manejadores de React, así que dan **falsos negativos**: perdí más
de una hora persiguiendo un bug inexistente y llegué a revertir código sano. El usuario lo descartó en
cinco segundos escribiendo un importe. Y dos veces le rompí el entorno mientras verificaba —`build`
con el servidor levantado, y matar el proceso a la fuerza—, que es lo que produce el cartel *"Jest
worker encountered child process exceptions"*. Verificar por navegador **solo lo que renderiza el
servidor**; lo interactivo lo mira el usuario. Salida: `pnpm dev:limpio`.

### Deuda anotada, no resuelta

1. Un mes de cuota fija **se puede emitir sin cargar un solo gasto** y nadie se entera (§9.6). Debería
   bloquear el cierre del informe, no la emisión.
2. Las columnas del ajuste de valor (`0028`) **se pueden reescribir sin dejar rastro**: las policies
   de `0007` dan `update`/`delete` a los roles de gestión y no hay trigger de inmutabilidad ni tabla
   de eventos. Comparar con `concepto_boleta_unidad_evento`, que sí es append-only.
3. Un **operador** puede redefinir el valor de todo el barrio sin tope, mientras tiene tope para un
   cargo sobre una unidad.
4. **No hay harness de DOM** (`jsdom`/`happy-dom`): no existe forma automatizada de atrapar los bugs
   de hidratación de formularios. Es la pieza de infraestructura de test que más falta, y es
   justamente la que hoy me dejó ciego.
5. Falta el **ABM de barrio** donde elegir la denominación de lo que se cobra; la columna existe y la
   pantalla ya la usa, pero hoy solo la escribe el seed.
6. Sigue sin crearse el comando `/relevar` que el usuario pidió.

---

## 2026-08-04 (tarde) — La pantalla de la cuota, y el bug que destapó

**Estado:** implementado, revisado por panel y con gate verde: **561 unitarios**, **334 contra
Postgres**, build de la web OK. **Falta la verificación visual del usuario** (ver "Lo que no pude
verificar", abajo).

Cierra el hueco que quedaba del relevamiento: el modelo `fija` se podía liquidar pero **la cuota no
tenía pantalla** — solo entraba por el script de siembra, o sea que cambiar cuánto paga cada vecino
era tocar la base. El registro completo está en **`docs/producto/relevamiento-liquidacion.md` §9.11**.

### El titular

> **El directorio no decide un importe: decide un porcentaje.** No dice "que la cuota sea $383.904",
> dice *"le damos el 3,2 %"*. La pantalla pide el porcentaje y hace la cuenta; el importe absoluto
> queda para el primer período y para el ajuste que se fijó en pesos.

Se guardan **tres** cosas y ninguna se deduce de las otras: el **importe** (lo que se cobra), el
**porcentaje** (la explicación) y el **redondeo** (una decisión que cambia lo que se cobra). Migración
`0028`, con `version_anterior_id` para poder rehacer la cuenta años después.

### ⚠ El bug que ya estaba y que esta pantalla vuelve probable

**El borrador tomaba "la versión de cuota abierta", sin mirar de qué mes era el período.** Con la
pantalla, el camino normal pasa a ser definir en agosto la cuota que rige **desde septiembre**, y
desde ese momento la abierta es la de septiembre: generar después el borrador de agosto sacaba la
boleta de agosto con la cuota de septiembre. Sin error, sin aviso, y con `app.validar_emision`
cuadrando perfecto porque comparaba contra la misma versión equivocada.

Corregido en `packages/data/src/servicios/liquidacion.ts`: se usa la vigente **al primer día del mes
que se liquida**. Test de regresión en `expensas-liquidacion.test.ts`.

### Lo que el panel encontró y quedó arreglado

| | Hallazgo | Dónde quedó el candado |
|---|---|---|
| ALTA | La boleta con la cuota del mes siguiente | `liquidacion.ts`, por fecha del período |
| ALTA | Cuota en $0 para todo el barrio sin confirmar | `cuota_en_cero`, con la puerta de `0025` |
| ALTA | Un porcentaje con coma **hacía explotar la Server Action** | `esPorcentajeDeAjusteValido`, un solo `refine` |
| MEDIA | Cuota negativa mostrada como "Cuota nueva" | piso de −100 % en `ajustarCuota` **y** en el esquema |
| MEDIA | Fecha retroactiva → 23505 con mensaje al revés | `cuota_retroactiva` |
| MEDIA | La vista previa afirmaba números que el servidor rechaza | el predicado se **exporta** y la previa lo llama |
| — | Un 0 % al mil **duplicaba** una cuota de $500 | `redondeo_desproporcionado` |

**La lección transversal, para quien siga:** el bug de la Server Action lo introduje yo *arreglando*
otro hallazgo. Los `.refine()` de una cadena de `ZodString` **corren aunque el `.regex()` anterior
haya fallado** (Zod v3 acumula issues, no corta), y una excepción adentro de un validador **no la
atrapa `safeParse`**: sube hasta la acción y sale como error genérico. Si un `refine` hace aritmética,
verificá la forma **adentro del mismo predicado**, nunca en un `.regex()` encadenado antes.

### Deuda anotada, no resuelta

1. **Las columnas de `0028` son reescribibles sin dejar rastro.** Las policies de `0007` dan `update`
   y `delete` sobre `cuota_fija_version`/`cuota_fija` a los roles de gestión, y no hay trigger de
   inmutabilidad ni tabla de eventos: un operador puede reescribir el porcentaje o un importe ya
   facturado sin huella. Comparar con `concepto_boleta_unidad_evento`, que sí es append-only. Es
   preexistente de `0007`, pero `0028` apoya una promesa de auditoría sobre esas columnas.
2. **Un operador puede redefinir la cuota de todo el barrio.** Es consistente con el resto del dominio
   (`coeficiente_version` igual), pero tiene tope para *un* cargo sobre *una* unidad y ninguno para
   multiplicar la cuota de las 510.
3. **El repo no tiene harness de DOM.** Sin `jsdom`/`happy-dom` no hay forma automatizada de atrapar
   los bugs de hidratación de formularios —el de `CampoSeleccion` del 2026-07-28 se documentó como
   "medido a ojo"—. Es la pieza de infraestructura de test que más falta.

### Segunda vuelta, del recorrido del usuario (misma tarde)

El usuario probó la pantalla y encontró cuatro cosas. Las cuatro corregidas:

1. ⚠ **`checked` + `defaultChecked` en el mismo radio.** Lo agregué yo intentando que el grupo
   sobreviviera al `form.reset()` de React 19. React **rechaza** esa combinación con un error de
   consola, y el overlay de Next que lo muestra **bloquea la pantalla**. La salida correcta es
   remontar el grupo con un `key` que cambia cuando responde el servidor —mismo criterio que
   `CampoSeleccion`—, no agregar el segundo prop.
2. **No había cómo llegar a la pantalla.** El único acceso era un enlace dentro del panel de
   suficiencia del resumen del período, que solo aparece en ciertas condiciones. Ahora hay un botón
   en el encabezado de **Liquidación**, al lado de «Nuevo período», y **solo si el barrio liquida por
   importe fijo**: en uno que prorratea, ese botón no significa nada.
3. **«Rige desde» pasó a ser un mes, no un día.** El valor se decide por período —"la de septiembre
   es tal"— y da igual si se carga el 28 de agosto o el 2 de septiembre. Un día a mitad de mes
   partía el período en dos versiones sin que nadie lo quisiera. El esquema ahora pide `YYYY-MM`
   (`rigeDesde`) y el servicio guarda el día 1, que es contra lo que compara la liquidación.
4. **No se dice "cuota" en ninguna parte.** Lo que se cobra se llama distinto en cada barrio
   —expensa, cuota social, aporte, contribución— y el barrio lo declara en `denominacion_concepto`,
   que es lo que sale impreso en la boleta. La pantalla usa esa palabra. Las tablas siguen
   llamándose `cuota_fija`: ese es el nombre del **modelo de cálculo**, no de lo que se cobra.

De paso quedó cerrado un agujero que había marcado el tester: **`CampoTexto` con
`modoDeTeclado="decimal"` ahora traduce la coma a punto mientras se escribe**, igual que `CampoMonto`.
Sin eso, un teclado es-AR en el celular escribía `3,2`, la vista previa desaparecía sin decir por qué
y el error llegaba recién al confirmar.

### Tercera vuelta, y dos causas encontradas

**Los formularios estaban sanos.** Lo que fallaba era la medición: la automatización del navegador
corre en un mundo aislado y no dispara los eventos que React escucha. El usuario lo confirmó a ojo en
cinco segundos (la máscara de dinero enmascara). **Moraleja para la próxima: un formulario de esta
app no se puede verificar con eventos inyectados** — o lo mira una persona, o hace falta el harness de
DOM que sigue faltando (deuda 3, abajo).

⚠ **La otra causa la provoqué yo: `next build` mientras el usuario tenía la aplicación abierta.**
*(Y después volvió a pasar sin ningún build de por medio: la segunda vez fue por matar el proceso a
la fuerza para liberar el puerto 4000, que deja procesos hijos huérfanos y la carpeta a medio
escribir. Las tres formas de llegar al mismo cartel están ahora listadas en la guía de prueba, y
`pnpm dev:limpio` —que ya existía— es la salida en los tres casos.)*
`build` y `dev` comparten el directorio `.next`, así que el build se lo pisa al servidor de
desarrollo por debajo. El síntoma en la pantalla del usuario fue un *Runtime Error* incomprensible
—«Jest worker encountered 2 child process exceptions»— y la aplicación quedó **inutilizable**: no
navegaba, no volvía atrás, no tomaba una URL escrita a mano. **Regla operativa: no correr
`pnpm --filter @admin-barrios/web build` con el dev server levantado.** Si hace falta el build, se
para el server primero y se vuelve a levantar después.

Lo demás que salió de esta vuelta:

- **Faltaba la salida** (observación A-1 otra vez): la pantalla nació sin «Volver a Liquidación».
  Puesto.
- **El selector de barrio conserva la sección**, así que saltar a un barrio que **prorratea** dejaba
  a la persona en esta ruta, ofreciéndole definir un valor fijo que ese barrio no usa. Ahora la
  pantalla lo detecta y explica —"este barrio reparte los gastos del mes"— con la salida a
  Liquidación, en vez de un 404 o, peor, un formulario que no significa nada.
- **La máscara de dinero completa los centavos al salir del campo.** Mientras se escribe no puede
  —`2.500` sería `2.500,00` a mitad de tipeo—, pero al dejar el campo ya no hay nada que tipear y el
  valor que viaja **ya dice** `250000000.00`: que lo visible diga `250.000.000` y lo que se guarda
  diga otra cosa es exactamente la duda de si los centavos entraron.

### Cuarta vuelta — el cambio de barrio va a la portada

**Regla del usuario (2026-08-04):** cambiar de barrio aterriza en la **portada del barrio nuevo** —hoy
el tablero—, no en la sección en la que se estaba. Revisa lo que decían el doc 06 §c.6.3 y el ADR-0003
§6, que quedaron actualizados con el motivo.

Lo que rompió la regla anterior: `…/liquidacion/cuota` existe en un barrio de importe fijo y **no
significa nada** en uno que prorratea, así que cambiar de barrio desde ahí dejaba a la persona frente
a un formulario para definir un valor que ese barrio no usa. Y ese fue el primero, no el único
posible: cada sección que dependa del modelo de expensa, de la figura jurídica o de un módulo que un
barrio tiene y otro no vuelve a abrir el mismo agujero, **en silencio**. Sostenerla exigía que
`packages/ui` supiera qué secciones aplican a cada barrio — dominio adentro de presentación, que el
ADR-0003 §11 prohíbe.

`destinoPara()` quedó en una línea (`return barrio.href`) y el `href` lo arma el layout con
**`portadaDelBarrio()`** (`apps/web/src/rutas.ts`): un solo lugar decide cuál es la portada, porque va
a cambiar.

**Ojo:** la pantalla del valor **igual** conserva su guarda —si el barrio prorratea, explica y ofrece
la salida—. No es redundante: la ruta se puede alcanzar escribiéndola, por un enlace viejo o por un
favorito.

### Quinta vuelta — el aumento que no se aplicaba, y los botones que mentían

⚠ **El defecto de dinero, encontrado por el usuario en pantalla.** Cargó el aumento del 3,25 % con
vigencia desde 08/2026 y el período de agosto **siguió mostrando el valor viejo** ($382.000 × 510),
antes y después de regenerar el borrador. Sin error y sin aviso.

La causa: el período estaba en borrador y **ya generado una vez**, así que su
`cuota_fija_version_id` había quedado apuntando a la versión de junio; el cálculo respetaba esa
versión fijada (`periodo.cuota_fija_version_id ?? buscar`) y la lectura del resumen leía la misma
columna. Los dos, coherentes entre sí y equivocados.

**El principio que se violaba** es el que la propia pantalla de revisión enuncia: *un borrador es
derivado y regenerable, se vuelve a calcular con los gastos y los cargos de ahora*. El valor de la
expensa también es "de ahora". Congelar tiene sentido **al emitir**, que es cuando el número se le
comunicó a alguien.

**Cómo quedó:** la pregunta *"qué versión de valor le corresponde a este período"* tiene ahora **una
sola** definición y vive en la base — `app.cuota_fija_version_del_periodo` (migración `0029`)—, y la
hacen los dos consumidores. Que estuviera respondida en dos lugares es lo que permitió que
divergieran: uno tomaba "la abierta", el otro "la fijada". Dos tests de regresión: el aumento
posterior se aplica al regenerar, y un período emitido conserva el suyo aunque se carguen diez
versiones después.

**Los botones del cierre del mes.** Decían «Cargar un gasto» y «Aplicar un cargo» con el ícono de
«＋», y lo que hacían era **ir a** la sección. Además, dos de los cuatro frentes no tenían botón: no
había forma de entrar a mirar el detalle de una sección desde el resumen, que es lo que hace
navegable el mes. Ahora los cuatro llevan el nombre de su sección y una flecha, y el que además es el
paso que falta va destacado.

**Lo que un test impidió romper, y vale anotarlo:** al unificar los verbos puse "Ir a revisar y
emitir" también para el estado *listo para generar*, y se puso rojo un test que verifica que ahí el
botón **no diga "emitir"** — generar y emitir son dos acciones con precondiciones distintas y una es
irreversible. El test tenía razón; quedó "Ir a generar el borrador".

### Sexta vuelta — el token que no existía, y la regla que lo caza

⚠ **`documentos.module.css` tenía siete de ocho tokens inventados** (`--space-3`, `--space-2`,
`--color-border`, `--color-text`, `--color-surface`, `--color-brand`, `--color-text-muted`: ninguno
existe; los reales son `--space-base`, `--border`, `--text-primary`…).

**Por qué nadie lo vio:** un `var()` a una variable inexistente **no es un error**. La declaración
entera se descarta en silencio — no hay advertencia en consola, no falla el build, y el renglón de
CSS simplemente no está. Lo encontró el usuario porque el síntoma llegó a ser visible: la barra de
avance encimada al «50 de 510», que era el `gap` descartado. De arrastre, los enlaces de descarga
estaban sin borde, sin fondo y sin color.

**Regla 15 del gate**, y se probó contra el bug real antes de darla por buena: se volvió a poner
`--space-3` a mano, el test se puso rojo nombrando el archivo, y recién ahí se restauró. Un candado
que nunca se vio fallar no es un candado. Las dos únicas excepciones —`--acento-claro` y
`--acento-oscuro`— están enumeradas con su motivo: son **datos del tenant**, se inyectan en runtime
desde el layout y no pueden vivir en la hoja de estilos.

**Vale revisar el resto del repo con esta lupa**: la auditoría cubrió `apps/web/src`, y los CSS de
`packages/ui` son Tailwind (otro mecanismo), pero el hallazgo sugiere mirar cualquier `.css` que
quede fuera de esos dos mundos.

**Lo otro de la misma pantalla:** ahora muestra el **tiempo transcurrido** y la barra se mueve **cada
10 documentos** en vez de cada 50. El lote sigue siendo de 50 porque es memoria medida (ADR-0001
§3.2: ~520 MB de techo) — bajarlo para que la barra se mueva sería pagar con el presupuesto del
contenedor un problema de pantalla. Lo que cambió es **cada cuánto se reporta**, adentro del lote:
~5 `UPDATE` más por chunk, nada al lado de los 50 `put` que ya se hacen.

### Pendiente que dejó el usuario

**La denominación de lo que se cobra debería elegirse en el alta del barrio.** La columna
`barrio.denominacion_concepto` ya existe y la pantalla del valor ya la usa; lo que no existe es el
**ABM de barrio** donde definirla. Hoy solo la escribe el seed. Para Las Corzuelas es "expensa"; el
barrio demo Los Talas dice "cuota social / aporte" y por eso la pantalla dice eso.

---

## 2026-08-04 — La vuelta de liquidación: el mes dejó de ser una escalera

**Estado:** implementado y verificado en pantalla. Gate: **524 unitarios**, 320 contra Postgres.

Salió de que el usuario probó la pantalla del período con A-1..A-6 ya resueltas y **le seguía
haciendo ruido**. Convocó al equipo; el relevamiento completo está en
**`docs/producto/relevamiento-liquidacion.md`** y es la fuente de esto. El titular:

> **El mes no es una escalera de cuatro escalones. Son dos frentes que se llenan todo el mes —en
> paralelo y por gente distinta— y un cierre de tres momentos.**

### Lo que estaba mal, y no era lo que parecía

- **`pasoSugerido` contestaba una pregunta sin respuesta.** `"cargos"` era un valor **inalcanzable**:
  un cargo se aplica el día 1 o el 28, así que no existe un estado del mes en el que "aplicar cargos"
  sea *el* paso que falta. No se arreglaba con un `if`.
- ⚠ **La pantalla podía mandar a emitir cuando la emisión estaba garantizada a fallar.** El borrador
  es un nodo **derivado**: cargar un gasto, aplicar un cargo o mover el padrón lo invalidan y
  `app.validar_emision` rechaza. Aparecía recién como un error de Postgres al apretar el botón.
- ⚠ **La nota verde daba seguridad falsa**: cubría 3 de las ~12 condiciones que la base verifica.
- **El paso de cargos había desaparecido entre dos honestidades**: no marcarlo "hecho" (sería mentir)
  y no sugerirlo (no hay trabajo pendiente ahí). Un recorrido con solo *hecho* y *pendiente* no tiene
  celda para *"opcional, y este mes no hubo"*.

### Lo que quedó

- **`estadoDelCierre`** reemplaza a `pasoSugerido`: devuelve **situación + bloqueos + acción +
  frentes**, con 18 tests. Los **frentes abiertos** (cargar un gasto / aplicar un cargo) se ofrecen en
  **toda** situación editable.
- **La ficha de cierre** («Para cerrar 08/2026») reemplaza al recorrido numerado **y** al panel «Por
  dónde sigue». Eran dos componentes contestando lo mismo y contradiciéndose a 40 píxeles.
- **Cada bloqueo se dice antes**, con la cifra y qué lo levanta. «Generar el borrador» dejó de
  compartir botón con «Emitir».
- **Nace el panel de cargos del período** y **`PanelDesplegable`** como único gesto de carga en las
  dos pantallas. La barra pasó a **pestañas de una línea**.

### Dos decisiones de diseño que conviene no re-litigar

1. **No es un modal, y no por gusto.** El ciclo de confirmación de monto inusual vive **adentro** del
   formulario; en un diálogo pasa a necesitar cuatro invariantes nuevas sobre el freno que atrapa el
   cero de más. *La forma correcta de no degradarlo es no moverlo.* El modal sí tiene lugar: lo
   **irreversible** (emitir).
2. **El equipo no coincidió entre sí**, y está escrito por qué (relevamiento §8).
   `administrador-consorcios` quería mixto —formulario fijo en gastos, modal en cargos— con un dato
   que vale guardar: **en gastos hace falta ver la lista mientras se carga** (control anti-duplicado
   y el total como brújula), en cargos no (se carga a ciegas contra el papel).

### Backlog que salió de acá y **no** se construyó

Todo en `observaciones-del-recorrido.md` §C (C-3.bis, C-7, C-8, C-9) y en el relevamiento §3 y §6.
Lo más grande: **la cobranza del mes anterior bloquea la liquidación del mes** —la boleta lleva el
saldo anterior— y no hay un renglón de eso en el recorrido. Y seis preguntas abiertas que dependen de
la operatoria o del encuadre legal, derivadas a quien corresponde.

---

## 2026-08-04 — Sidebar, login y **tres defectos que solo aparecieron al mirar la pantalla**

**Estado:** implementado y verificado **a ojo, en el navegador**, no solo con el gate. El usuario
avisó que "no se ve todo lo que dice que está desarrollado" y tenía razón sobre el síntoma: el
`.next` estaba pisado porque `pnpm build` y el servidor de desarrollo comparten esa carpeta y se
corrieron entrelazados. **Nunca correr `pnpm build` con `pnpm dev` levantado.**

### Lo construido

- **Barra lateral del barrio** (pieza 2, doc 06 §c.2): `packages/ui/src/barra-lateral.tsx`. El
  selector arriba, el acento del tenant en el borde, las tres secciones que **existen** —nada de
  ítems muertos (§c.6.4)— y el activo con tres señales (fondo, barra y `aria-current`).
  `navegacion.tsx` quedó reducido a lo único que le toca: **quién está activo**.
- **Pantalla de ingreso** (pieza 4): `packages/ui/src/ingreso.tsx`. La tarjeta de cada persona es un
  botón entero, no una flecha al costado — la misma lección de A-2.
- **Breakpoints como token**, que estaban bloqueando todo lo responsive. Van con **valor literal** en
  el `@theme`: un `@media` no acepta `var()`, y un `--breakpoint-lg: var(--bp-lg)` compila a algo
  inválido y la variante `lg:` **se pierde en silencio**. Es la excepción documentada al guardián
  UI-7, acotada por regex a `--breakpoint-*` con valor en `rem`.

### Los tres defectos que el gate no podía ver

**1. Los botones primarios salían sin texto.** Un rectángulo teal, sin una letra. La causa no era el
botón: desde que `globals.css` importa los estilos del kit, la hoja tiene **capas**, y el CSS **sin
capa le gana al CSS en capa** sin importar especificidad. El `a { color: … }` suelto de `globals.css`
le ganaba a **cualquier** utilidad de color del kit aplicada a un `<a>` — y el `Boton` con `href` es
un `<a>`. `.text-primary-fg` estaba en la hoja y perdía sin decir nada. Los reseteos de elemento
pasaron a `@layer base`. **Es sistémico**: valía para toda utilidad futura del kit sobre `a`, `p`,
`h1..h4` o `:focus-visible`.

**2. El botón primario violaba AA en claro.** Lo había hecho con `bg-primary` (#0D9488), que sobre
blanco da **3,73:1**. El propio repo ya tenía escrita esa trampa en `globals.css` y resuelta en
`.botonPrimario`: el fondo va con `--marca-aa` (#0F766E, 5,48:1). Se copió la decisión existente en
vez de inventar otra.

**3. `pnpm db:seed` había dejado de limpiar, y duplicaba el demo en cada corrida.** En la pantalla se
veían **dos barrios con el mismo nombre**, uno con los acentos rotos de antes de la reparación. La
limpieza buscaba el demo anterior **por nombre**; al reparar el encoding el nombre cambió, la
búsqueda no encontró nada y sembró un juego entero encima. Ahora el administrador demo tiene **id
fijo** —como los usuarios del elenco— y la limpieza no depende de ningún texto. Verificado corriendo
el seed tres veces seguidas: sigue habiendo un administrador y dos barrios.

> Los tres son del mismo tipo: **compilan, pasan los tests y solo se ven mirando**. Es el argumento
> de por qué la verificación visual no es un trámite al final.

### Ajustes de detalle que salieron de mirar

- El selector truncaba el nombre del barrio (`Barrio Demo…`). Ahora envuelve en dos renglones: en la
  barra el ancho es fijo, y un nombre cortado deja sin respuesta a la única pregunta que esa pieza
  existe para contestar.
- La pista `Ctrl K` se achicó y se alineó arriba para no competir con el nombre.

---

## 2026-08-04 (noche) — Tanda 1 commiteada, y las cinco trabas del recorrido resueltas

**Estado:** dos commits en `feat/boleta-de-expensas`. Gate completo en verde: **489 unitarios**,
**320 contra Postgres**, `pnpm build`. Falta **la verificación visual**, que la hace el usuario.

| Commit | Qué |
|---|---|
| `af8ed89` | La tanda 1 de ADR-0003 (lo de Codex, con los acentos ya reparados) + regla 14 del gate |
| `3417a82` | Las observaciones A-1 a A-5 del recorrido + primera pieza del kit + −48 kB de JS |

### Lo que se resolvió

**A-1 a A-5** (`docs/producto/observaciones-del-recorrido.md`, marcadas como resueltas ahí). Dos
decisiones de esas cinco merecen quedar escritas porque son juicios de diseño y no obviedades:

- **A-4 se resolvió con un ancla y no con un diálogo.** La pantalla de gastos se usa en ráfaga —seis,
  ocho gastos seguidos con las facturas al lado— y un modal que hay que abrir ocho veces es peor que
  un formulario que ya está. Lo que faltaba no era esconder el formulario: era **nombrar la acción**.
  Si al usuario no le cierra, el cambio a `Dialog` es chico y el kit ya tiene dónde ponerlo.
- **En A-2, "Continuar liquidación" lleva al resumen y no al paso donde quedó.** Deducir el paso a
  partir de los datos (hay gastos pero no liquidaciones ⇒ revisión) es una regla de negocio, y una
  regla de negocio escrita en un componente es lo que ADR-0002 §5.2 prohíbe y ningún test detecta.

**B-1 y B-1.bis — la máscara de dinero.** `enmascararMontoTipeado` y `normalizarMontoTipeado` en
`@admin-barrios/shared/dinero`, con 12 tests. `CampoMonto` muestra `2.500.000,00` en un input **sin
`name`** y manda `2500000.00` por un `hidden`: la comodidad de la pantalla no le cuesta rigor al
esquema, que **sigue exigiendo dos decimales** porque es lo que garantiza que el dinero llegue exacto
a `numeric(14,2)`. El cursor se recoloca contando dígitos, así que se puede corregir un cero en el
medio de un importe grande — que es justo el error que el campo existe para evitar.

> La regla del punto: con una coma presente, la coma es el decimal. Sin coma, un punto es decimal
> **solo si atrás quedan dos dígitos o menos**. Es lo que distingue `1.23` (un peso veintitrés) de
> `1.234` (mil doscientos treinta y cuatro), y lo que hace que el decimal se pueda escribir con el
> teclado numérico del celular, donde la única tecla de separador es el punto.

**Kit (ADR-0003 §4):** `Boton` (pieza 12) + `BarraDeAcciones`, el estrato de cliente
`@admin-barrios/ui/cliente/boton-de-accion`, iconos de flecha y suma, y el **atajo `Ctrl`/`⌘`+`K`**
del selector (doc 06 §c.6.3). El alto de control dejó de ser un número suelto y es token
(`control.sm`/`control.base` = el objetivo táctil de 44px).

### El hallazgo que no estaba en la lista: −48 kB de JavaScript por pantalla

`index.ts` del kit reexporta `shell.tsx`, que importaba `SelectorDeBarrio`. Resultado: **cualquier**
pantalla que importara aunque sea un botón se llevaba la isla de cliente y su primitiva. La lista de
períodos —lectura pura, cero interacción— tenía **155 kB** de First Load JS; quedó en **106 kB**. La
isla ahora entra como prop desde el layout, que la importa por su subruta `cliente/*`, con lo cual
además **la frontera se lee en el import**, que es lo que ADR-0003 §4 pedía. Cerrojo **UI-8** para que
no vuelva.

### La ronda de revisión, que cambió la máscara de raíz

`code-reviewer` y `tester` (protocolo §3.1) encontraron **cuatro defectos de dinero** que los tests
que yo había escrito no cubrían. El peor lo encontró el tester probando tecleo real:

> **Borrar un dígito dividía el importe por mil.** `2.500.000` menos una tecla daba `2.500,00`. Con
> todo importe de cuatro dígitos o más, con una sola tecla, en el gesto de corrección más frecuente
> que hay. Y lo caro no es el factor mil: es que **el resultado parece un importe normal**.

La causa era la regla que yo había elegido —*"un punto con dos dígitos o menos atrás es decimal"*,
para que el teclado numérico del celular pudiera escribir centavos—. La máscara escribe el punto de
miles y después **no puede distinguirlo del que tipeó la persona**.

**La regla nueva no tiene heurística: el punto es SIEMPRE miles, la coma es SIEMPRE el decimal.** El
punto del teclado numérico se traduce a coma **en el campo** (`onBeforeInput`), que es el único lugar
que sabe qué tecla se apretó; la función pura ve el texto final y ahí los dos puntos son idénticos.
Va en `beforeinput` y no en `keydown` porque los teclados virtuales de Android no reportan la tecla.

Los otros tres, todos arreglados y con test:

- **Pegar `1,234,567.89` guardaba $1,23** en silencio, con un monto válido que ninguna capa de abajo
  podía atrapar. Ahora un punto después de la última coma se interpreta como formato yanqui — acá los
  miles van antes del decimal y nunca después, así que no es ambiguo.
- **Dos comas seguidas** dejaban el campo inválido **y trabado** (dejaba de aceptar teclas).
- **Empezar por la coma multiplicaba por cien**: la coma desaparecía del campo y `,50` entraba como
  cincuenta pesos.

Y una regresión propia que encontré antes de que la reportaran: con el campo **controlado**, el
importe quedaba escrito después de guardar. React resetea solo los formularios **no controlados**, y
un `useState` se le escapa; en una pantalla que se usa en ráfaga, eso es un importe viejo esperando a
que alguien no lo mire.

**Otros hallazgos aplicados:** cambiar de barrio desde un período caía en **404** (arrastraba el id
de período del barrio A a la URL del B — no había fuga, había callejón, y en las cinco pantallas
donde se pasa el mes); "Volver y corregir" se podía apretar con el envío en vuelo y no cancelaba
nada; un `Boton` con `href` y deshabilitado se veía apagado y navegaba igual; el botón "Salir" era el
único control del kit sin foco visible; **seis archivos habían entrado con BOM** justo en el commit
que agrega el gate anti-mojibake, y la regla 14 no lo detectaba — ahora sí (**14b**).

### Lo que quedó pendiente, y por qué

- **La verificación visual de todo esto.** Es lo primero al retomar.
- **El login sobre el kit** (pieza 4 del inventario). Se decidió **no** rehacerlo a ciegas: la
  pantalla funciona, el valor era estético y era lo más riesgoso de la lista sin poder mirarla. Se
  prefirió gastar el turno en B-1, que es un defecto real y se verifica con tests.
- **Geist self-hosted** (pieza 1): necesita bajar los archivos de fuente. Hoy corre con la pila de
  reserva.
- **El sidebar del shell** (pieza 2 / doc 06 §c.2): cambia el layout entero. Es una decisión que
  conviene tomar con el usuario mirando la pantalla.
- ⚠ **El kit no tiene breakpoints y por lo tanto no puede hacer nada responsive.** El `@theme`
  generado apaga los de Tailwind (`--breakpoint-*: initial`) y no define otros: un `sm:` no compila y
  **se pierde en silencio**. Hay que crearlos como token, con la vuelta de que Tailwind los necesita
  como **valor literal** —un `@media` no acepta `var()`—, o sea que van a ser la primera excepción
  legítima al guardián UI-7. Está anotado en el código, en `selector-de-barrio.tsx`.
- Los títulos de los tests de ADR-0003 que Codex había escrito sin tildes quedaron corregidos: era el
  mismo problema del encoding esquivado por el otro lado, y ahora `AGENTS.md` lo dice explícitamente.
- **Quedan medidas hardcodeadas en el kit** que no tienen token todavía: el ancho del contenido
  (`80rem`, que además duplica el de `ui.module.css`), el punto de acento del barrio (`0.7rem`) y el
  ancho del menú del selector (`18rem`). El caso que sí duplicaba un token existente —el alto del
  botón de salir— quedó arreglado. Conviene resolverlas junto con los breakpoints, que es el mismo
  tema: medidas de layout que hoy no son token.
- **El foco al apretar "Volver y corregir"** cae al `<body>`: `volverACorregir` no cambia el
  `resultado`, así que `useFocoEnElPrimerError` no se dispara, y el botón que tenía el foco se
  desmonta. Quien navega con teclado consigue la salida pero aterriza al principio del documento.
  Está identificado y no arreglado: es una pieza de foco que conviene escribir con la pantalla
  delante.

### Verificación de esta tanda

- `pnpm typecheck` · `pnpm test` (**504** unitarios) · `pnpm build` · `pnpm test:db` (**320**)
- **Prueba de humo real contra el servidor de desarrollo**: las 11 rutas del administrador devuelven
  200, y se verificó en el HTML que estén la vuelta a Liquidación, el botón "Nuevo gasto" con su
  ancla, la tarjeta del mes abierto, la columna "Abrir", el campo oculto canónico del monto —y que el
  visible **no** tenga `name`— y los acentos en pantalla.
- Lo que **no** está verificado es cómo se ve. Eso lo hace el usuario.

---

## 2026-08-04 — Los acentos rotos de la tanda 1, y el candado que lo impide

**Estado:** reparado en working tree, sobre lo de la tanda 1 (sigue sin commit).

### Qué pasó

El usuario vio la pantalla de "Mis barrios" con los nombres del elenco partidos —cada letra
acentuada convertida en dos símbolos, y la raya del nombre del estudio en tres— y avisó: *"algo que
Codex siempre hace: rompe todas las palabras con acento/tilde"*. No era la
pantalla: **los archivos estaban doble-codificados en disco** (UTF-8 guardado como cp1252). Tres
archivos, todos reescritos completos en la tanda 1:

| Archivo | Alcance del daño |
|---|---|
| `packages/data/scripts/seed-demo.ts` | **192 secuencias** — nombres del elenco, apellidos del padrón, la razón social del estudio. **Dato que se ve en pantalla.** |
| `apps/web/next.config.mjs` | 21 secuencias, todas en comentarios |
| `apps/web/src/app/globals.css` | 15 secuencias, todas en comentarios |

Dato que confirma la causa: al reparar los dos últimos, el diff contra `HEAD` **se achicó a la línea
que Codex realmente quería cambiar**. O sea, no fue un cambio de contenido: fue el archivo entero
reescrito con el encoding equivocado.

### Qué se hizo

1. **Reparación** carácter por carácter (cp1252 → bytes → UTF-8), solo sobre secuencias que
   round-trippean; el resto quedó intacto. Verificado: cero coincidencias de mojibake en el repo.
2. **`pnpm db:seed`** de nuevo — la base tenía los nombres rotos, no solo el script.
3. **Regla 14 en el gate** (`apps/web/src/arquitectura.test.ts`): ningún archivo de texto del repo
   —`ts/tsx/js/mjs/cjs/css/json/md/sql/yaml`— puede contener las firmas del doble-encodeo. Se probó
   en negativo (se sembró un archivo roto, el test lo nombró) antes de darlo por bueno.
4. **Regla dura 6** en `CLAUDE.md` §1, repetida textual en `AGENTS.md` §1 porque es Codex quien la
   rompe: si la herramienta no garantiza el encoding al reescribir un archivo entero, **se edita el
   fragmento, no el archivo**. Y **no** se esquiva sacando los acentos.

> **Nota sobre lo segundo:** los tests nuevos de ADR-0003 §5 quedaron con títulos sin acento
> (`"la frontera de packages/ui esta gateada"`, `"UI-1 -- ..."`). Es el mismo problema esquivado por
> el otro lado. No se tocó ahora para no ensuciar el diff de la tanda 1; corregirlo es cosmético y
> entra con la tanda 2.

### Verificación corrida

- `pnpm test` — **476** unitarios (475 + la regla 14)
- Prueba en negativo de la regla 14: falla y **nombra el archivo** infractor
- `pnpm db:seed` — el elenco vuelve a decir `Martín Coria`, `Valeria Ríos`

---

## 2026-08-04 — Tanda 1 ADR-0003: setup del kit UI + shell multi-barrio

**Estado:** implementado en working tree, sin commit. Se trabajó con las personas del equipo en secuencia según `AGENTS.md`/`CLAUDE.md` §3.1. La verificación visual queda fuera de Codex por indicación del usuario: **no intentar más pruebas de visualización; las hace él**.

### Qué quedó hecho

- Nuevo paquete `packages/ui` con Tailwind v4 acotado al kit, `@base-ui/react` como primitiva headless, exports explícitos, shell de administración, chips, iconos y `SelectorDeBarrio` como isla cliente.
- `pnpm tokens:css` ahora emite también `packages/ui/src/theme.generated.css`; el theme de Tailwind se genera desde tokens y el gate verifica que no tenga hex/px sueltos.
- `apps/web` importa los estilos del kit, transpila `@admin-barrios/ui` y mantiene `page.tsx`/`layout.tsx` como Server Components. El layout admin usa el shell nuevo y el layout de barrio resuelve `leerBarrio` + `listarBarriosAccesibles` bajo `conSesion` antes de pasar props al selector.
- El seed demo agrega `Barrio Demo Las Cortaderas` como segundo barrio del mismo administrador, sin períodos cargados, con unidades/obligados/coeficientes/tasa de mora/documento base. Sirve para probar selector, aislamiento y estados vacíos sin duplicar la liquidación demo.
- `apps/web/src/arquitectura.test.ts` ganó los cerrojos de ADR-0003 §5 para Base UI, grafo de `packages/ui`, frontera con `packages/documentos`, rutas sin `"use client"`, `.module.css` fuera del kit, prohibiciones de formateo/entorno en UI y guardián de theme generado.
- ADR-0003 y `CLAUDE.md` quedaron alineados al paquete real de Base UI usado por la implementación: `@base-ui/react` / `@base-ui/*`.

### Verificación corrida

- `pnpm tokens:css`
- `pnpm typecheck`
- `pnpm test` — 475 unitarios
- `pnpm build`
- `pnpm db:up`, `pnpm db:reset`, `pnpm db:migrate`, `pnpm db:setup`, `pnpm db:seed`
- `pnpm test:db` — 320 tests contra Postgres

### Notas para retomar

- Hubo un primer `pnpm test:db` con `ECONNREFUSED` porque la base todavía no estaba levantada; después de `db:up` + setup pasó completo.
- El dev server local llegó a responder en `http://localhost:4000`. Next dejó en stderr un aviso no bloqueante al generar rutas estáticas de `/[barrio]/tablero`: `Unexpected end of JSON input`. `pnpm build` igual pasó; si aparece de nuevo al navegar, investigarlo como tarea aparte.
- No continuar con pruebas visuales desde Codex salvo que el usuario lo pida explícitamente.

---
## 2026-08-03 — Cierre de sesión: por dónde se retoma

**Estado del repo:** rama `feat/boleta-de-expensas`, tres commits nuevos, gate en verde
(468 unitarios · 320 contra Postgres · 9 de almacenamiento · build). Sin pushear.

| Commit | Qué |
|---|---|
| `ee004a6` | **La tanda C**: las boletas se generan y se descargan desde la pantalla |
| `d905986` | Las **once observaciones** del recorrido del usuario + la regla de la máscara de dinero |
| `e84f7f6` | **ADR-0003** (sistema de UI) + el candado del prototipo "Consorcia" |

### Lo primero al retomar

`docs/producto/guia-de-prueba.md` sigue siendo el punto de entrada (el usuario prueba el producto, no
lee código). **Cambió el arranque**: para el paso 6 hace falta un comando más, en otra terminal.

```
docker compose up -d                 # base y almacenamiento
docker compose --profile app up -d   # la aplicación web
pnpm db:seed
pnpm worker:dev                      # ← NUEVO, solo para generar/bajar boletas
```

Si el contenedor `app` sale con error, es porque cambiaron dependencias; el comando de rescate está en
la guía y **no toca la base**.

### Por dónde sigue el trabajo

**Tanda 1 de ADR-0003 §7** — setup del sistema de UI + shell. Incluye el **segundo barrio del seed**,
que dejó de ser una tarea de demo: sin él el selector de barrio no es demostrable ni se puede probar
el aislamiento (observación E-1 del usuario).

Después: el spike **login → shell → elegir barrio** (no el dashboard — obligaría a decidir la librería
de gráficos, que está en backlog), y recién el resto del kit con las pantallas re-enmarcadas.

Fuera de esa fila, dos cosas anotadas: **corregir los contrastes propios** (`--border` en 1,23:1 y dos
colores de morosidad apenas debajo de 4,5:1 — los dos viajan al papel, así que se arreglan de una
vez), y el **`CampoDeDinero`**, que entra como pieza 11 del kit v0.

### Lo que NO hay que hacer al retomar

- **No ejecutar `design_handoff_consorcia/PROMPT.md`.** Ver ADR-0003 §9; el aviso está en cinco
  lugares.
- **No revisitar "Verdemar"** dentro de una tarea de implementación: fue ratificada por el usuario y
  tiñe el sistema entero.
- **No rediseñar la navegación por criterio propio**: el modelo está escrito en doc 06 §c.6 y las
  correcciones concretas, en `docs/producto/observaciones-del-recorrido.md`.

### Preguntas abiertas que solo contesta el usuario

Siguen sin respuesta y ordenan decisiones de fondo (detalle en
`docs/producto/analisis-handoff-consorcia.md` §8): si en Las Corzuelas se cobra **por gastos del mes o
por cuota fija** del directorio (el wizard de tres pasos no tiene lugar para el modelo fijo), y si el
**reparto por rubro con excepciones por sector** vuelve al alcance — lo bajó él mismo a caso de borde
el 2026-07-25 y el prototipo lo trae como regla central.

Y las seis de `docs/producto/preguntas-a-la-administracion.md`, que van a **Diego Galizzi**, no al
usuario.

---

## 2026-08-03 — Se decidió el sistema de UI (ADR-0003) y el estatus del prototipo "Consorcia"

**Nada implementado todavía.** Esta entrada registra decisiones tomadas por el usuario, con el
análisis que las respalda. Quien retome, arranca por la **tanda 1** de ADR-0003 §7.

### Lo que se decidió

**ADR-0003 — `docs/arquitectura/03-sistema-de-ui.md`** (aceptado, decisión del usuario). Seis piezas:

1. **Base UI**, no Radix. La propuesta original decía "default razonable: Radix" — correcto al
   escribirse, **invertido por el tiempo**: Base UI estable desde dic 2025, y **default del generador
   shadcn desde jul 2026**. Verificado con fuentes.
2. **Tailwind v4 SOLO dentro de `packages/ui`.** Ni "Tailwind por defecto" (deja las pantallas como
   legado sin fecha) ni CSS Modules para todo (paga 2–3× donde está el cuello de botella). El límite
   **lo hace cumplir el build**: el `@source` acotado hace que una clase de utilidad en `apps/web`
   no compile y se vea rota. Los 18 `.module.css` existentes **se congelan, no se migran**.
3. **Los tokens TS siguen siendo la única fuente.** Se agrega un *sink* (`theme.generated.css`,
   generado, cada valor un `var()` al token existente) y **se apaga la paleta default de Tailwind** —
   sin eso, `bg-red-500` es la segunda fuente de verdad por la puerta de atrás.
4. **Sin react-hook-form.** El puente con `useActionState` sigue artesanal, y adoptarlo obligaría a
   tirar y recomprar el ciclo de confirmación de montos (con su test de tres vueltas). Se extiende
   `useFormulario` con validación en cliente usando **el mismo esquema Zod**.
5. **TanStack Table v8** (v9 está en beta) **solo donde hay ≥2 interacciones reales**. En la demo:
   una sola tabla interactiva, el padrón.
6. **Toast global → backlog.** Las confirmaciones de dinero van pegadas al formulario a propósito.

**Cuatro correcciones a la propuesta** que el ADR escribe como reglas, porque chocaban con lo ya
construido: `Intl.NumberFormat` (prohibido por CI — degrada `es-AR` a `en-US` en silencio), date-fns
como API de formateo, el "wizard" que confundía estados del período con pasos de formulario, y el
toast.

**Nueve cerrojos nuevos del gate** (ADR-0003 §5), a implementar en la tanda 1 **antes** de la segunda
pantalla. El más importante y el más barato: **`packages/documentos` jamás alcanza `packages/ui` ni
`react`** — un componente de pantalla en una plantilla de PDF es un reflow silencioso de un documento
emitido.

**Verdemar (teal) ratificada** por el usuario como dirección visual. No se revisita dentro de una
tarea de implementación.

### El estatus del prototipo, que es lo que el usuario pidió blindar

`design_handoff_consorcia/` es **insumo de producto, no fuente de verdad** (ADR-0003 §9). El pedido
textual fue que quede *"extremadamente documentado al detalle para que si usamos Codex, no cometa ni
un solo error"*. Por eso el candado está en **cinco lugares**, no en uno:

| Dónde | Qué dice |
|---|---|
| `design_handoff_consorcia/PROMPT.md` | Encabezado ⛔ **NO EJECUTAR**, con la tabla de qué gana el repo |
| `design_handoff_consorcia/README.md` | Mismo encabezado, mismo detalle |
| `docs/arquitectura/03-sistema-de-ui.md` §9 | El estatus **vinculante** |
| `CLAUDE.md` §2.1 | Las 13 reglas duras de UI + el estatus |
| `AGENTS.md` §2.1 | Lo mismo para Codex, con las 5 que más se violan por costumbre |

**Lo único adoptado del prototipo: el modelo de navegación** — decisión explícita del usuario
(*"la forma en que resuelve la navegabilidad de pantallas/módulos es acertada y no debemos
descartarlo"*). Escrito en **doc 06 §c.6**: dos alcances con un solo chrome; el selector que se
adapta a 1 / 2–9 / 10+ barrios (con **uno** es un título, no un control); cambiar de barrio conserva
la sección; a un rol no se le muestran acciones que no puede ejecutar; y la entrada a un período es
su resumen.

### Los análisis que respaldan esto

- **`docs/producto/analisis-handoff-consorcia.md`** — panel de cuatro (producto, arquitectura,
  diseño, operatoria de consorcios) sobre el prototipo. Incluye los errores verificados ejecutando:
  `fixtures.ts` hace en coma flotante la multiplicación que su propio `acceptance.md` prohíbe y ya
  está fuera del rango seguro con sus propios números; y sus cuatro divisiones dan exactas, así que
  **no puede probar la regla de redondeo que dice probar**.
- **`_referencias/front/paquete-de-decision-front.md`** — síntesis del panel de front (con
  verificación web de versiones a agosto 2026).
- **`_referencias/front/competencia-consorcioabierto.md`** — análisis competitivo traído por el
  usuario. Lo que más importa: **atacaron la conciliación eliminándola** (circuito cerrado con cuenta
  de pago propia), no automatizándola. Y una lectura estratégica para el front: **una empresa con
  14.000 consorcios no puede rediseñarse**; que un producto de cinco pantallas se vea moderno es lo
  único barato para nosotros y carísimo para ellos.

### Dos cosas que este análisis destapó del propio repo

1. **Fallas de accesibilidad vigentes, nuestras:** `--border` da 1,23:1 (mínimo para un componente de
   interfaz: 3:1), y los colores `morosidad.alDia` (4,49:1) y `morosidad.vencido` (4,46:1) quedan
   apenas por debajo de 4,5:1. **Estos dos viajan al papel** (`boleta.ts`), así que corregirlos
   arregla pantalla y boleta de una vez.
2. **No hay ni una fuente instalada.** Geist está declarada y no existe; todo corre con la pila de
   reserva. Consecuencia: **el reflow por cambio de tipografía que ADR-0001 §6 anticipa todavía no
   ocurrió**, y este es el momento más barato de la vida del proyecto para elegirla — antes de
   embeber la fuente y antes de la primera boleta que reciba un vecino real.

### Por dónde se sigue

**Tanda 1 de ADR-0003 §7**, que incluye el **segundo barrio del seed**: sin él, el selector de barrio
no es demostrable (observación E-1 del recorrido). Después el spike **login → shell → elegir barrio**
—no el dashboard, que obligaría a decidir la librería de gráficos que está en backlog— y recién
entonces el resto del kit.

---

## 2026-08-03 — La tanda C: los documentos se bajan desde la pantalla (Claude Code, panel + `backend-dev`/`frontend-dev`)

Rama `feat/boleta-de-expensas`. **El recorrido completo del ADR-0002 ya no necesita una terminal**: se
genera el período, se emite, se generan los documentos y se descargan. Verificado de punta a punta
contra la base y el almacenamiento reales: **50 boletas en 13,2 s**, 50 objetos en MinIO, 50 filas.

### Cómo se levanta ahora (cambió: hay un comando más, y es opcional)

```
docker compose up -d                 # base y almacenamiento
docker compose --profile app up -d   # la aplicación web
pnpm db:seed
pnpm worker:dev                      # ← NUEVO, en otra terminal, solo para el paso 6
```

El worker corre **en la máquina, no en un contenedor**, y usa el Chrome que ya está instalado. Es una
decisión de recursos, no de comodidad: la imagen con Chromium adentro pesa ~750 MB y su pico de ~650 MB
lo reclama la VM de WSL2 y **no lo devuelve** hasta reiniciar Docker Desktop. Existe igual el servicio
`worker` en `docker-compose.yml`, en un **perfil propio que no se levanta con nada de lo de arriba**,
para cuando haga falta correr contra el mismo Chromium que va a producción.

### Lo que se construyó

| Pieza | Dónde |
|---|---|
| `ObjectStorage` + adapter S3/MinIO | `packages/almacenamiento/` (nuevo) |
| `trabajo`, `documento_emitido`, `descarga_documento` | `0026_documentos_y_cola.sql` + `0027_..._reglas.sql` |
| Encolar / leer estado / registrar / preparar descarga | `packages/data/src/servicios/{trabajos,documentos}.ts` |
| El worker | `apps/worker/` (nuevo) |
| Pantalla, rutas de API y acción | `apps/web/.../[periodo]/documentos/`, `app/api/{trabajos,documentos}/`, `servidor/almacenamiento.ts` |

### El panel de diseño corrió ANTES de escribir una línea, y cambió cosas

`arquitecto-software`, `security-engineer` y `devops`, en paralelo, sobre los ADR y el código. Los tres
informes valieron el rato. Lo que cambiaron:

1. **Los dos ADR se contradicen sobre la forma de la `storage_key`** (ADR-0001 §6 lleva
   `liquidaciones/{id}/`, el `check` de ADR-0002 §6.4 no). Se resolvió con una sola forma:
   `barrios/{barrio}/periodos/{periodo}/{boletas|informes|listados}/{token}.pdf`, con token de 128 bits.
   **Hay que corregir los dos ADR**: quedó pendiente.
2. **`documento_liquidacion` no tenía dónde poner el informe ni el listado** (colgaba de
   `liquidacion_id not null`, y los dos son del período). Se renombró a **`documento_emitido`**, con
   `tipo` y `liquidacion_id` nullable atado por un `check`. Un nombre que miente sobre lo que la tabla
   contiene es una trampa para el próximo.
3. **Contradicción interna del ADR-0002**: §6.2a dice que el rol de request no tiene `update` sobre
   `trabajo`, y §6.4 punto 3 manda avanzar `hechos` adentro del mismo `conUsuario` — que corre como rol
   de request. Ganan las policies: el progreso lo avanza el worker con la conexión de jobs, y
   **`trabajo.hechos` es un indicador de pantalla**, no la verdad. La verdad es `count(documento_emitido)`.
4. **El trigger que deriva el barrio NO es `security definer`.** El precedente del repo
   (`app.resolver_aplicaciones`, dueño `app_job`, ver `0022`) es justo el que no había que copiar: un
   definer que saltea la RLS derivaría el barrio de un período que el solicitante no puede ver, y la
   diferencia de mensajes convertiría el encolado en un **oráculo**. Corriendo como invoker, "no existe"
   y "no es tuyo" son literalmente el mismo caso.
5. **La firma de `ObjectStorage` del ADR-0000 §3.3 no alcanzaba** para lo que el ADR-0002 exige (`put`
   condicional, encabezados en el presign). Se amplió; **hay que versionar la corrección en el ADR-0000**.
6. **`getStream` existe pero todavía no se usa**: es para el día que el listado nominado se sirva por la
   aplicación en vez de con URL firmada, que es lo que recomendó `security-engineer` para ese documento
   —una copia es la deuda con nombre de todo el barrio— y que **no está implementado** porque el listado
   todavía no se emite.

### Los tres controles que sostienen la descarga, con su test

Están en `packages/data/test/documentos-rls.test.ts` (13 tests) y `packages/almacenamiento/test/s3.test.ts`
(7). El razonamiento de fondo, que conviene no perder: **presignar no consulta a nadie** —se calcula
localmente con la credencial, que alcanza al bucket entero—, así que lo único entre "esta boleta" y
"todas las boletas de todos los barrios" es el `select` bajo RLS.

1. **La ruta recibe `documentoId`, jamás una clave.** `prepararDescarga()` lee bajo RLS y **escribe el
   registro de la descarga antes de que la URL exista**: si el registro falla, no hay URL.
2. **`trabajo.barrio_id` es una aserción, nunca un filtro.** El worker no lo pone en ningún `where`: lo
   compara contra lo que devolvió la consulta y **frena** si no coincide. Con un `where`, una fila
   corrupta filtraría distinto y nadie se enteraría.
3. **Gate por tipo en la policy**, más `revoke select (vista)` por columna. El caso que importa es el
   `auditor`: hoy pasaría por `readable_tenant_ids()` sin este gate.

Más: **un `GET` anónimo contra el bucket devuelve 403**, con test. Diez líneas, y es lo único que atrapa
a alguien que corrió `mc anonymous set download` para probar algo.

### Dos cosas que aparecieron trabajando y hay que saber

- **El snapshot de Drizzle estaba desincronizado desde la `0025`** (esa migración se escribió a mano y
  nunca se actualizó el snapshot), así que `drizzle-kit generate` metía tres `ALTER TABLE` ya aplicados
  dentro de la migración nueva. Se sacaron a mano y **el snapshot de la `0026` deja el generador
  sincronizado otra vez**. Si volvés a ver `ALTER TABLE` viejos en una migración generada, es esto.
- **`drizzle-kit` se come la barra invertida de un `\.` en un `check`** escrito en un template de
  TypeScript, porque `\.` es una secuencia de escape inválida y se colapsa a `.` — que en una expresión
  regular acepta cualquier carácter. Hay que escribir `\\.`. Se ve idéntico en el diff.

### Alcance recortado a propósito, y por qué

**La tanda C son las boletas, no los tres documentos.** El informe mensual y el listado de saldos
pendientes tienen plantilla y modelo de vista, pero **no tienen quién arme sus datos desde la base**:
el único armador que existe es `vista-boleta.ts`. Son dos servicios de lectura nuevos y no triviales
(el listado tiene agregados por antigüedad y k-anonimato). El `tipo` y su gate de rol ya están en el
esquema, así que el día que se emitan, el control ya está puesto.

### Verificación

`pnpm typecheck` · `pnpm test` (**468**) · `pnpm test:db` (**320**) · `pnpm test:storage` (**9**, nuevo,
contra MinIO real) · `pnpm build`. Y la cadena entera de migraciones aplicada **desde cero** en una base
limpia, para verificar que `0026`/`0027` no dependen del estado de la base de desarrollo.

Además, contra la aplicación corriendo, después de las correcciones:

- **50 boletas generadas y descargadas desde el contenedor**: `302` → `localhost:9000` → `200`,
  140 KB, `%PDF-1.7`. Es el camino de la guía de prueba, no el de desarrollo.
- **El barrido recuperó un trabajo huérfano de verdad.** No fue un escenario armado: durante las
  pruebas quedó un trabajo real en `corriendo` con su worker muerto, se lo envejeció para no esperar
  diez minutos, y el barrido lo pasó a `fallado` con el mensaje que la pantalla sabe usar. Antes de la
  corrección, ese período quedaba intocable para siempre.
- **Regenerar sobre un período completo: 0 documentos, cero filas nuevas.**

Un meta-test del repo atrapó un error propio en el camino: la policy de `select` de `descarga_documento`
tenía el gate de rol pero no `readable_tenant_ids()`. Corregido antes de cerrar.

### Lo que salió de la revisión, y por qué vale leerlo

`code-reviewer` devolvió **cuatro bloqueantes** y `tester` —que ejercitó la tanda contra la aplicación
real, no leyendo código— devolvió **cuatro más del borde**. Los ocho corregidos. Seis no se hubieran
visto mirando la pantalla.

1. **Un trabajo que moría en `corriendo` dejaba el período bloqueado para siempre.** `caducarRezagados`
   barría `encolado` y nada más; el índice único sigue contando `corriendo` como pendiente, y el rol de
   request no puede tocar `trabajo` — o sea que no había salida desde la aplicación. Se llegaba con un
   reinicio del proceso durante los 13 segundos del lote. Ahora son **dos redes**: el apagado espera al
   lote en vuelo (30 s de techo) y el barrido cierra lo que quedó colgado (ventana de 10 minutos).
   Verificado por `tester` envejeciendo `iniciado_at`.
2. **Una promesa sin `catch` terminaba el proceso.** El `try/catch` envolvía al handler pero no a
   `tomarTrabajo` ni al barrido; un parpadeo de la base ahí era una promesa rechazada sin capturar, y
   el servicio arranca con `restart: "no"`. Ahora hay `catch` en los dos disparadores y un
   `unhandledRejection` como última red.
3. **Fuga de conexión en el `LISTEN`.** Si `connect()` resolvía y el `listen` fallaba, el cliente
   quedaba tomado; con el pool en 2 y sin `connectionTimeoutMillis`, dos vueltas de reintento dejaban
   al worker **colgado pidiendo trabajo, sin error y sin log**. Se corrigió el `release`, el
   `release(e)` del handler de error, el tamaño del pool (3) y el timeout — que ahora tiene
   `crearPoolJob` por defecto, igual que `crearPoolRequest`.
4. **"Generar los que falten" regeneraba todo.** No había filtro por lo ya emitido: tras una falla
   parcial quedaban **dos boletas por unidad**, distinguibles solo por la hora. Ahora está
   `liquidacionesConBoleta()` y el guard de early-exit del ADR-0001 §5 punto 6. Verificado en vivo:
   segunda corrida sobre un período completo = **0 documentos, 185 ms, cero filas nuevas**.
5. **La regla del "período emitido" vivía solo en TypeScript.** `insert into trabajo (tipo,
   referencia_id)` sobre un **borrador** era aceptado por la base: el servicio lo comprobaba, pero el
   servicio no es el control. Un borrador con liquidaciones se hubiera renderizado y registrado como
   emitido, sobre cifras que todavía se editan — justo lo que la pantalla promete que no puede pasar.
   Ahora lo verifica `app.trabajo_antes_insert()`, con test (C2).
6. **La regla 11 del gate tenía un agujero.** Miraba el identificador `DbJob`, y
   `crearDbJob(crearPoolJob({url}))` no lo menciona: la inferencia se lo pone. Pasaba en verde
   mientras el aislamiento se evaporaba. Ahora mira también las dos fábricas.
7. **Un uuid mal escrito en la URL devolvía 500 con código de soporte.** Un enlace roto no es una
   caída. Se traduce al **mismo** rechazo que un uuid válido inexistente, a propósito: un código
   distinto para "mal formado" es un oráculo.
8. **La contadora veía el botón de generar y lo podía apretar**, para recibir un cartel rojo con
   código de incidente. La base lo rechazaba (o sea: no era un agujero), pero ofrecerle una acción de
   escritura a un rol de solo lectura y después retarlo es tratar como incidente algo que el sistema
   ya sabía.

Y dos textos que dejaron de ser ciertos **por culpa del arreglo 4**, corregidos: la nota de éxito
decía *"se generaron 50 documentos"* cuando no se había generado ninguno, y la ayuda del botón prometía
documentos nuevos "con su propia fecha".

**Y la novena, que es la que más dolía y apareció en la segunda pasada de `tester`: con la web en un
contenedor, el enlace de descarga apuntaba a un host que el navegador no puede resolver.** El
contenedor alcanza el almacenamiento como `http://minio:9000` —un nombre que solo existe adentro de la
red de contenedores— y esa era la dirección que se firmaba y se devolvía **al navegador del host**. El
botón de descargar no llegaba a ningún lado, y solo en el camino documentado: con la web corriendo en
la máquina, la misma línea de código andaba.

Lo que hace que este no se arregle "reescribiendo el host": **la firma incluye el encabezado `host`**,
así que cambiar `minio:9000` por `localhost:9000` después de firmar invalida la URL. Hay que firmar
desde el principio con el host que va a usar el navegador. El adapter tiene ahora **dos clientes**: el
que habla de verdad con el almacenamiento y el que **solo firma**, que puede apuntar a una dirección
que este proceso ni siquiera alcanza (presignar es cálculo local, no abre conexión). Se configura con
`S3_ENDPOINT_PUBLICO`, que en un entorno real no se declara porque las dos direcciones coinciden.
Con dos tests: uno verifica que la URL lleva la dirección pública, y el otro **la usa contra el
almacenamiento real** — porque que la cadena se vea bien no prueba nada si la firma se calculó con el
otro host.

**Y una décima, encontrada al cerrar y que no reportó nadie:** `pnpm db:seed` **no limpiaba las tres
tablas nuevas**. Su limpieza corre con `session_replication_role = replica`, que apaga también las
claves foráneas, así que el barrio se borraba igual y quedaban documentos y trabajos **apuntando a un
barrio que ya no existe** — en silencio, acumulándose en cada sembrado. Corregido y verificado.

**Además, algo que rompía tu flujo y no tenía que ver con la tanda:** `docker compose --profile app
up -d` **dejó de levantar** en cuanto la web ganó una dependencia. pnpm quiere purgar los
`node_modules` del volumen anónimo, pide confirmación, no hay TTY y aborta — con un error que no
menciona dependencias por ningún lado. Arreglado en los dos `Dockerfile.dev`
(`npm_config_confirm_modules_purge=false`) y documentado en la guía el comando de rescate, que **no
toca la base**.

### Pendientes de esta tanda, anotados

- **Corregir ADR-0000 §3.3** (la firma de `ObjectStorage`) y **ADR-0001 §6 / ADR-0002 §6.4** (la forma
  de la clave y el nombre de la tabla). Los tres quedaron desactualizados por decisiones de hoy.
- **`plantilla_hash` es el hash del CSS que emitió la plantilla**, no del módulo entero: un cambio en el
  armado del markup que no toque una regla de estilo **no lo mueve**. La columna promete más de lo que
  cumple; está dicho en el código, no disimulado.
- **Un intento y nada más** (ADR-0002 §12). Reintentar = encolar un trabajo nuevo, que es seguro: el
  `put` condicional y `storage_key unique` hacen que no se pise nada.
- **Versionado / object-lock del bucket**: el `put` condicional es un flag del cliente, así que quien
  tenga la credencial del worker puede sobreescribir un objeto. El control real es del lado del bucket
  y hoy no está.
- **`retencion_meses` se cita en doc 07 §G.2 y ADR-0001 §6 y no existe en el esquema**, y ni la web ni
  el worker tienen permiso de borrado — o sea que no hay quién purgue. Hay que dejar de escribirlo como
  si estuviera resuelto.
- **La imagen del worker no fija la versión de Chromium** (instala la que traiga el snapshot de Debian).
  Para producción hay que fijarla con `@puppeteer/browsers`. Está anotado en el propio Dockerfile.
- **Objetos huérfanos en el almacenamiento, y un camino que nadie ejercita.** `tester` terminó con 252
  objetos contra 100 filas. Es el trade-off documentado (objeto primero, fila después), pero con
  `APP_WORKER_CHUNK=50` y 50 unidades **el período entero es un solo chunk**: un corte entre los 50
  `put` y la transacción deja hasta 50 objetos (~6,8 MB) huérfanos por intento. Y como el chunk cubre
  todo el padrón de la demo, **el camino de "completar lo que falta" parcialmente no lo prueba nadie**
  con estos datos: o entran las 50 filas o ninguna. Vale sembrar un barrio con más unidades que el
  chunk, o bajar el chunk en desarrollo, para que ese camino se ejercite.
- **Una fila registrada por error en `documento_emitido` es permanente.** Para borrarla hay que
  deshabilitar dos triggers `append-only` (el suyo y el de `descarga_documento`, que la referencia).
  Es el diseño funcionando, pero conviene que esté escrito: **no hay forma soportada de retractar un
  documento registrado por error**, ni siendo dueño del esquema.
- **`HEAD /api/documentos/{id}` acuña una URL y deja fila de auditoría.** Next deriva `HEAD` de `GET`.
  Inofensivo, pero el registro cuenta como pedido de descarga algo que fue un `HEAD`.
- **`node --watch` no reinicia el worker después de un crash** (solo ante cambios de archivo), y el
  servicio de compose tiene `restart: "no"`. En desarrollo hay que volver a levantarlo a mano; en
  producción lo resuelve el orquestador. Está anotado porque el síntoma —"la pantalla dice generando y
  no avanza"— no apunta a esto.

### Y lo que ordena lo que sigue: la lista del recorrido del usuario

Está en **`docs/producto/observaciones-del-recorrido.md`** (nueva). Es la lista que el HANDOFF anterior
pedía y que estaba bloqueando el rediseño de la navegación: **11 observaciones**, casi todas de
navegación, más una regla de base nueva (máscara de miles y decimales en todo campo de dinero) y el
hallazgo de que **el paso 8 de la guía no se puede probar** — hay un solo barrio y lo ven los tres
usuarios, así que cambiar de usuario no demuestra el aislamiento. El seed necesita un segundo barrio
con elenco distinto.

---

## 2026-07-28 — Cierre de sesión: por dónde se retoma (Claude Code)

**Lo primero al retomar: `docs/producto/guia-de-prueba.md`.** Es el paso a paso de la aplicación
escrito mirando la pantalla, no el código, y verificado contra el seed. El usuario pidió
explícitamente partir de ahí. Si algo no coincide con lo que se ve, **la guía está vieja y hay que
corregirla**, no ignorarla.

### Cómo se levanta todo

```
docker compose up -d                 # base y almacenamiento
docker compose --profile app up -d   # la aplicación web
pnpm db:seed                          # deja el barrio demo en su estado conocido
```
La aplicación queda en `http://localhost:4000`. Para los PDF hace falta
`CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"`.

### Estado del seed (verificado)

Un barrio, *Barrio Demo Los Aromos*, 50 unidades. **06/2026 emitida** (5 gastos por $9.875.500,
50 liquidaciones, cargos y bonificaciones). **07/2026 en borrador** (3 gastos por $6.520.250, uno
extraordinario sin acta, 2 cargos aplicados, 0 liquidaciones — "generar el borrador" tiene algo que
hacer). Tres usuarios de demostración: `admin@estudio.test` (Valeria Ríos, admin del estudio),
`operador@estudio.test` (Martín Coria) y `contador@estudio.test` (Silvia Aguirre, solo lectura).

### Lo que quedó andando

El recorrido completo desde el navegador: crear el período, cargar gastos, aplicar cargos y
descuentos, generar el borrador, revisarlo y emitir. Gate en verde: **467 unitarios · 306 contra
Postgres · 40 de PDF**.

### La devolución del usuario, que es la que ordena lo que sigue

Textual: *"no está siendo muy intuitivo el UI como se va construyendo"*. El diagnóstico que le di y
que conviene sostener: **la interfaz se construyó de adentro hacia afuera** —primero el motor, después
las pantallas para operarlo— así que refleja cómo funciona el sistema y no cómo trabaja una persona.
Un administrador no piensa "voy a la solapa Liquidación, elijo el período, paso 1": piensa "tengo que
cerrar julio".

**Quedó pedido que él recorra la guía y anote dónde se traba.** Esa lista es el insumo para rehacer
la navegación con fundamento en vez de con criterio propio. **No rediseñar la interfaz antes de tener
esa lista.**

### Lo que falta para cerrar el bloque de pantallas

La **tanda C**: bajar los documentos desde la pantalla. Hoy las boletas se generan por comando
(`pnpm demo:boleta` → `tmp/boletas`). Necesita las tres piezas de infraestructura prometidas en los
ADR y todavía inexistentes: `ObjectStorage`, el encolador de trabajos y `apps/worker`.

### Pendientes anotados, chicos y visibles

- Cuando la base rechaza por una regla sin traducción propia, el mensaje es genérico: cargar 120
  jornadas de quincho con tope 100 dice "alguno de los datos no cumple una regla del sistema", sin
  decir cuál es el límite.
- Los importes que interpola la base salen sin formato (`$ 3420000.00` al lado de `$ 38.000,00`).
- Un barrio nuevo necesita que se le cargue `monto_max_cargo_operador` o sus operadores no pueden
  aplicar cargos (falla cerrado, a propósito). Falta la pantalla de configuración del barrio.
- La lista de riesgos menores de la revisión de `code-reviewer` sobre las pantallas: el motivo de una
  anulación que se pierde al reintentar, el `<form>` pelado sin `noValidate`, `cantidad` marcado como
  requerido sin validador que lo exija, el acuse de emisión que se desmonta al revalidar, y el
  `.trim()` de `opcionalDeFormulario`.
- La portada visual del informe mensual (doc 10 §I), postergada a propósito hasta que el producto
  tenga pantallas.

---

## 2026-07-28 — Las pantallas de carga y emisión: el recorrido entero anda (Claude Code, `frontend-dev`)

Rama `feat/boleta-de-expensas`. Cierra el primer recorrido del ADR-0002: **crear un período → cargar
los gastos del mes → aplicar un cargo o un descuento a una unidad → generar el borrador → revisarlo →
emitir**, sin abrir una terminal. Recorrido completo verificado en el navegador, incluidos los caminos
que fallan; capturas en `tmp/capturas/20-*` a `51-*`.

### Las pantallas

| Ruta | Qué hace |
|---|---|
| `/[barrio]/liquidacion/nuevo` | Alta del período. Ruta propia y no modal: el formulario tiene errores por campo y una salida por código, y adentro de un `<details>` el error vive en un bloque que se puede cerrar. |
| `…/[periodo]/gastos` | Cargar y quitar gastos, con el total recalculado y las extraordinarias sin acta marcadas. |
| `…/[periodo]/cargos` | Aplicar un concepto a una unidad, anular con motivo, y el catálogo del barrio con su valor vigente. |
| `…/[periodo]/revision` | Generar el borrador, la grilla por unidad, y emitir. |

Más `PasosDelPeriodo` (el recorrido dibujado, en las cuatro pantallas del período) y el botón
**Nuevo período** en el listado.

### Lo que hay que saber para tocarlo

- **Las Server Actions viven en `apps/web/src/acciones/liquidacion.ts`**, las siete. Los pasos 2 y 3 de
  la regla del ADR-0002 §4.2 (`conSesion` + una llamada al servicio) están una sola vez, en
  `ejecutar.ts`; el `parse` y el `revalidatePath` quedan a la vista en cada acción a propósito.
- **`revalidatePath` va con el patrón de ruta**, no con la URL concreta: armar la URL exigiría un
  `barrioId` en el request, que es justo el dato del que el aislamiento no depende (§3.4).
- **El kit de formularios es `componentes/formulario.tsx`, y es el único módulo de cliente nuevo.**
  Las pantallas de lectura siguen costando cero JavaScript. Hace cumplir por construcción: error en el
  campo con `aria-invalid`+`aria-describedby`, foco al primer error, identificador de correlación
  seleccionable de un click, y la confirmación dibujada distinto de un error.

### La confirmación del cargo inusual, conectada

Contra el `cargo_requiere_confirmacion` de la entrada de abajo. La tabla está en
`apps/web/src/acciones/confirmacion.ts` y es **explícita**: un código es confirmable porque alguien lo
escribió ahí, nunca por heurística sobre el texto. `tope_operador`, `concepto_requiere_admin` y
`sin_limite_de_aplicacion` **no** están, y hay un test que lo fija: significan "esto lo tiene que hacer
otra persona", y ofrecerle una casilla a quien no tiene derecho a marcarla es peor que el error.

El reintento necesita **tres** condiciones (`conConfirmacion`): la casilla marcada, el código que se
está confirmando, y que ese código esté en la tabla. Falta una y los valores salen intactos, el
servicio vuelve a rechazar y la pantalla vuelve a preguntar. `confirmacion.test.ts` prueba las tres por
separado. **No es un control de seguridad** —quien arme el POST a mano manda lo que quiera, y el
candado real está en `app.cbu_antes()`—: lo que garantiza es que la **UI no confirme sola**.

### Lo que salió de la revisión de código, y por qué vale leerlo

`code-reviewer` devolvió **seis bloqueantes** y `security-engineer` uno con dientes. Los siete
corregidos; cinco no los hubiera encontrado mirando la pantalla, y dos son trampas puestas para el
próximo que toque el archivo.

1. **La confirmación se quedaba pegada.** La acción devolvía al navegador los valores **ya mergeados**
   con `confirmarMontoInusual`, y el pedido de confirmación los reemitía como campos ocultos: desde el
   segundo pedido el campo viajaba solo y la casilla pasaba a ser decorativa. La base registraba
   "alguien revisó y confirmó" sobre un envío en el que nadie marcó nada — el dato que después
   contesta un reclamo. Ahora `ejecutar` recibe los **crudos**, el merge alimenta solo al `parse`, y
   `CAMPOS_DE_CONFIRMACION` filtra los campos de toda confirmación registrada como cinturón. Con test
   del **ciclo de tres vueltas**: el de antes probaba `conConfirmacion` aislada, y el agujero estaba
   un renglón más afuera.
2. **El `catch` estaba adentro de la transacción.** `conUsuario` corre sobre `db.transaction`: un
   retorno normal es un `COMMIT`. Un error lanzado desde TypeScript **después** de escribir —un
   `rechazar()` de dominio tras un `insert`— quedaba **confirmado** mientras la pantalla decía que
   falló. Hoy no era alcanzable (los `rechazar()` posteriores a una escritura son todos de "cero filas
   afectadas") pero es el módulo por el que pasan las siete escrituras de dinero.
3. **`CampoSeleccion` perdía el valor en todo reintento.** React 19 hace `form.reset()` al terminar la
   acción, y aplica el `defaultValue` de un `<select>` **solo al montar**: un default nuevo no llega al
   DOM. Los `<input>` volvían con lo tipeado y los desplegables al placeholder. Se arregla **adentro
   del componente** —escucha el `reset` de su propio `<form>` y se remonta— y no con un `key` en cada
   llamador, porque los cuatro llamadores ya se lo habían olvidado.
4. **Un rechazo confirmable sin entrada en la tabla no mostraba nada.** El cliente volvía a consultar
   la tabla por su cuenta; con un despliegue nuevo y una pestaña vieja las dos copias difieren, caía a
   la rama normal —donde el aviso solo mira `falla`— y quedaba **sin escritura, sin cartel y con el
   botón rehabilitado**. Ahora la `Confirmacion` la resuelve `ejecutar` y **viaja adentro del
   resultado**: se decide una vez, del lado que decide.
5. **"Total a cobrar" era el total de las primeras 500.** Justo arriba del botón irreversible, al lado
   de "Boletas que quedan emitidas" que **sí** es el conteo completo: dos hechos distintos presentados
   como uno. Ahora va `null` cuando la grilla no cubre el período, y el formulario dice por qué.
6. **`visiblesDe` trataba `null` como cero.** Con todas las unidades sin tasa de mora —el caso que la
   propia pantalla anuncia— el pie afirmaba *"todas las liquidaciones las tienen en cero: interés por
   mora"*. Ahora "en cero" y "sin definir" son dos listas distintas y se declaran por separado. Con
   test (`grilla.test.ts`), porque los datos del seed no lo ejercitan: la mora sale `0.00`, no `null`.
7. **`barrioId` duplicado** en el alta durante el estado `confirmar` — ganaba el del intento anterior
   en vez del que renderizó el servidor.

Y uno más, encontrado al volver a mirar la pantalla con la base resembrada: **el encuadre de la
confirmación contradecía al mensaje del servidor.** El texto fijo decía "el sistema comparó contra lo
que esa unidad paga por mes" y arriba, en la misma tarjeta, el servidor decía "esa unidad todavía no
tiene ninguna boleta para comparar" — es el tercer caso de `0025`, el de la unidad sin historia.
Ahora ese renglón **no dice nada sobre por qué saltó la alarma**: habla solo de qué significa
confirmar. El porqué lo sabe el servidor y nadie más, y ya viene escrito con su cifra.

Y **`useFormulario(accion)`**, que es la corrección estructural que hace que esto no vuelva. Las tres
líneas de estrechamiento (`campos`, `previos`, `confirmacion`) estaban copiadas en seis formularios y
**tres ya se habían olvidado de algún estado**; el foco era otra llamada que había que acordarse de
agregar y los tres formularios chicos no la tenían. Ahora es un `switch` exhaustivo en un solo lugar:
una variante nueva no compila hasta que alguien decida qué le corresponde.

### Dos bugs encontrados mirando la pantalla, no leyendo el código

1. **Un campo opcional era imposible de dejar vacío.** El navegador manda `""` para un `<input>`
   vacío, `null` no existe en un `FormData`, y `.nullable()` solo acepta `null`: dejar en blanco un
   vencimiento devolvía *"fecha inválida (esperado YYYY-MM-DD)"* sobre un campo rotulado "opcional".
   Arreglado con `opcionalDeFormulario()` en `packages/shared/src/escrituras.ts`, aplicado a los ocho
   campos opcionales que vienen de un formulario. **Es el único archivo fuera de `apps/web` que toqué.**
2. **La grilla de revisión mostraba una fila de ceros con un total de $9.562,10.** Había arrancado con
   una versión "simplificada" de siete columnas, y la plata estaba en dos de las tres que el recorte
   dejó afuera. La lección no es que faltaban columnas: es que dos definiciones de las mismas columnas
   divergen siempre. Ahora hay una sola, en `[periodo]/grilla.tsx`, y la usan el resumen y la revisión.

### Pendientes anotados, no disimulados

- **El mensaje de `cbu_cantidad_chk` es genérico.** Cargar 120 jornadas de quincho (el tope es 100)
  devuelve *"Alguno de los datos no cumple una regla del sistema y no se guardó"*, que no dice cuál es
  el límite. Es del catálogo de `packages/data/src/errores.ts`, no de la pantalla.
- **Los importes que interpola la base no vienen formateados**: el mensaje del cargo inusual dice
  `$ 4560000.00` al lado de un `$ 38.000,00` nuestro. El contrato pide mostrar `mensaje` tal cual, así
  que la pantalla no lo puede arreglar sin romperlo.
- **El desplegable de unidades trae el padrón entero** (techo 500). El día que un barrio no entre, el
  control correcto es una búsqueda, no un `<select>`.
- **La grilla empuja el botón de emitir muy abajo** con 50 unidades (~5.500 px). Es deliberado —que se
  vea antes de apretar— pero con 200 unidades hay que revisarlo.
- **Objetivos táctiles de la barra superior por debajo de 44 px** (`Salir` 36, `Mis barrios` 22,
  `admin-barrios` 28): son de `(admin)/admin.module.css`, anteriores a esta tanda. Medido con
  `tmp/accesibilidad-escritura.mjs`.
- No se construyó el alta del catálogo de conceptos (`crearConceptoBoleta`, `registrarValorConcepto`):
  el ADR-0002 §8 la deja fuera del incremento. Las pantallas lo dicen donde corresponde.

### Verificación

Gate: `pnpm typecheck` (6/6), `pnpm test` (**467**), `pnpm test:db` (**306**), `pnpm build` — todo en
verde, sobre base reseteada y resembrada.

Y tres herramientas en `tmp/`, que no son código de producto pero son las que encontraron casi todo:

| Script | Qué verifica |
|---|---|
| `capturas-escritura.mjs` | El recorrido entero en el navegador **incluidos los caminos que fallan**, con dos sondas de regresión: que la confirmación no quede pegada como campo oculto y que un rechazo no vacíe los desplegables. |
| `accesibilidad-escritura.mjs` | Etiquetas asociadas, `aria-describedby` en los inválidos, objetivos táctiles, regiones vivas, foco **tabulando de verdad** y desborde horizontal. Sin hallazgos en las cuatro pantallas. |
| `crop2.mjs` | Recorta una región de una captura para poder mirarla de cerca. |

---

## 2026-07-28 — Tope de los cargos de boleta (Claude Code, `backend-dev`)

Decisión de producto del usuario, sobre el hallazgo de `tester` en `ataques-escritura` §8: el tope del
barrio **solo miraba descuentos**, y por el camino legítimo se emitió una boleta de **$3.100.000 sobre
una expensa de $100.000** (veinte cargos de $150.000 a la misma unidad, todos válidos de a uno).

Decisión textual del usuario: *"Un operador tiene tope por unidad y período, igual que con los
descuentos. Un administrador no tiene tope, pero el sistema le pide confirmar cuando el cargo supera
varias veces la expensa de esa unidad. Frena el error de tipeo sin trabar la operatoria."*

Diseño completo en `docs/diseno/08-criterios-de-reparto.md` **§AD**. Lo esencial:

| | Tope del operador | Confirmación por monto inusual |
|---|---|---|
| Qué es | autorización ("no podés") | freno al tipeo ("¿seguro?") |
| A quién | a quien no es admin del barrio | a **todos los roles** |
| Se levanta | no: lo aplica un administrador | confirmando explícitamente |
| Dónde | `limite_aplicacion_barrio.monto_max_cargo_operador` (nulo = falla cerrado) | `multiplo_confirmacion_cargo`, **default 3** |

Los dos son **acumulados por unidad y período**: partir el cargo en varios chicos es exactamente cómo
se llegó a los $3.100.000.

### Para quien construya la pantalla

- **Código de error nuevo: `cargo_requiere_confirmacion`.** Es el único que significa "esto no está
  mal, necesita que confirmes". El mensaje trae la cifra concreta (*"este cargo es 31 veces la expensa
  de esta unidad"*) y `datos` trae `multiplo` / `importe` / `expensa` (o `acumulado` / `referencia`).
  Se reintenta con `confirmarMontoInusual: true` en los parámetros.
- `tope_operador` y `sin_limite_de_aplicacion` **no** se reintentan: los aplica un administrador.
- **La pantalla no puede mandar la confirmación de arranque.** El campo es opcional en el tipo a
  propósito, y el candado vive en `app.cbu_antes()`: mandarla siempre la convierte en un cartel.

### Archivos

| Qué | Dónde |
|---|---|
| Migración (columnas, `app.cbu_expensa_de_referencia`, `app.cbu_antes` v5) | `packages/data/migrations/0025_tope_de_cargos.sql` |
| Esquema Drizzle | `packages/data/src/schema/cargos.ts` |
| Código de error y parámetro Zod | `packages/shared/src/errores.ts`, `packages/shared/src/escrituras.ts` |
| Traducción de los seis mensajes nuevos | `packages/data/src/errores.ts` |
| Servicio | `packages/data/src/servicios/cargos.ts` |
| Tests de los cuatro caminos | `packages/data/test/ataques-escritura.test.ts` §8 |

### Cambios de comportamiento que hay que saber

1. **Un `operador` ya no aplica cargos si el barrio no cargó `monto_max_cargo_operador`.** Antes sí
   (los cargos eran el único camino sin techo). El seed y las tres suites de test ya cargan la
   columna; **un barrio existente en producción necesita cargarla o sus operadores quedan sin aplicar
   cargos** — es el fallo cerrado pedido, no un olvido.
2. **Una unidad sin ninguna boleta previa pide confirmación** si el barrio tampoco declaró tope de
   cargos. No hay con qué comparar y no se asume que es normal (§AD, punto 4 de la cadena).

Gate: `typecheck` y `test:db` (306) en verde, seed corriendo. **Los 2 unitarios rojos y el error de
`apps/web/src/acciones/resultado.ts` son de la rama de pantallas que se está construyendo en paralelo,
no de esta tanda** (falta `revision.module.css`).

---

## 2026-07-27 — Informe mensual y listado de saldos pendientes, construidos (Claude Code, `frontend-dev`)

Implementa el doc 10 y cierra los defectos de §B.1. Rama `feat/boleta-de-expensas`. **Salen los tres
PDF de la familia** (boleta + informe + listado) con el mismo motor, los mismos tokens y la misma
marca de dos niveles. Gate: **261 unitarios + 34 del proyecto `pdf`**, `typecheck` y `build` en verde.

### Lo construido

| Pieza | Dónde |
|---|---|
| `DatoFaltante` — el hueco como valor de primera clase, con motivo y responsable | `packages/shared/src/documentos/faltantes.ts` |
| `VistaInformeMensual` + Zod | `packages/shared/src/documentos/vista-informe-mensual.ts` |
| `VistaListadoMora` + Zod | `packages/shared/src/documentos/vista-listado-mora.ts` |
| Sustrato común de las tres plantillas (escapado, fuentes, hoja con corridos, celdas) | `packages/documentos/src/plantillas/comun.ts` |
| Plantillas `informe-mensual.ts` y `listado-mora.ts` | `packages/documentos/src/plantillas/` |
| `solicitudDeInformeMensual` / `solicitudDeListadoMora` | `packages/documentos/src/emision-informes.ts` |

### Cinco defectos que ahora son imposibles de cometer, no cosas para acordarse

1. **El resultado del período** es campo obligatorio y el invariante lo ata a `ingresos − egresos`.
2. **Devengado y percibido** son secciones separadas por tipo, con un **puente explícito** entre las
   dos y su diferencia sin explicar declarada. Un renglón faltante **no se trata como cero**: el
   puente no puede declararse cerrado con un hueco adentro.
3. **Un solo cuadro de fondos.** El tipo no admite el segundo.
4. **Piso de desagregación del 5 %** y **honorarios de administración con renglón propio siempre**,
   los dos verificados en el `superRefine`.
5. **Nombres de personas:** `ProveedorImpreso` es una unión discriminada y la variante
   `persona_humana` **no tiene campo de nombre** — lleva una cantidad ("3 personas"). La razón social
   de una empresa sí se publica.

### El listado: la decisión del cliente, hecha configuración

Nominado en el piloto (decisión del usuario, doc 10 §E.1), **configurable** vía `PoliticaListado`
(`modo`, `destinatarios`, `pisoImporte`, `excluirPlanAlDia`), congelada con el documento. Lo que hace
que la versión agregada sea segura y no una promesa: **`detalle` es una unión discriminada y la rama
`agregado` no tiene `filas`** — ni titular, ni manzana/lote, ni uuid, ni hash. Todo el schema es
`.strict()`, porque la vista se congela en `jsonb` y un schema permisivo persiste lo que la plantilla
no imprime. Más: **k-anonimato con piso duro 5** sobre tramos, instancias y concentración; importes
agregados redondeados al mil **incluida la evolución** (con la variación exacta, el total anterior
sale por diferencia); marca `USO INTERNO — CONTIENE DATOS PERSONALES` e identificador de copia
derivados del modo, sin parámetro que los apague.

**Del panel de `security-engineer`, aplicado:** grupo `exposicion` nuevo en el lenguaje prohibido
(*listado de morosos, escrache, publicación en cartelera, se publicará el nombre…*), que **bloquea la
emisión**; el título impreso es la constante `TITULO_LISTADO_MORA = "Estado de saldos pendientes"` y
no se configura; el nombre del titular **no pasa** por el filtro (un apellido prohibido bloquearía
todo el listado y dejaría el apellido en el log); `destinatarios ≠ directorio` **se rechaza en
runtime** hasta que exista el vínculo usuario → unidad funcional (doc 07 §F, ADR-0001 §13).

**Del panel de `administrador-consorcios`:** los tramos de antigüedad se cuentan en **períodos, no en
días**; el catálogo de instancias es cerrado; la etapa que operativamente se llama "intimación
fehaciente" se imprime `aviso_formal` porque las dos palabras están en la lista prohibida; y el orden
del listado es **de trabajo** —las instancias recuperables primero, las terminales al final— con el
invariante verificándolo, no una convención.

### Cambios de contrato del motor (los revisa `arquitecto-software`)

1. **`paginasEsperadas: number | "variable"`.** Un listado tiene tantas páginas como unidades tenga
   el barrio: exigirle un número sería inventarlo. **Renuncia al lote** y el adapter lo hace cumplir.
2. **`selloPorPagina`** — folio y marca de agua estampados con `pdf-lib` **después** de partir. Hacía
   falta por dos motivos del mismo origen: Chromium no implementa las cajas de margen de `@page` (no
   hay `counter(page)`) y `footerTemplate` es por pasada, no por documento; y la capa DOM de marca de
   agua es **una por `<article>`**, así que en un documento de seis páginas aparecía una sola vez, en
   el medio de la tercera, y las otras cinco se imprimían sin marca.

### Correcciones a doc 09 §E que este documento obligó (de `ux-designer`)

- **Ancho útil 178 mm y margen izquierdo de 18** para los multipágina que se archivan (la boleta se
  queda en 182 y 14/14: no se archiva y su código de barras necesita el ancho entero).
- **`printMinLegibleZona1` → `printMinLegibleTitular`**: el piso de 14 pt está atado al **rol**, no a
  la zona 1 de la boleta.
- **`fontSizePrint["3xl"] = 24` deja de estar reservado**: es "la cifra que titula un documento que
  nadie paga". `4xl` queda exclusivo del TOTAL A PAGAR.
- Franja de acento **sólo en la primera página**; las 2..n se identifican por el encabezado corrido.

### Trampas verificadas en este entorno (para que nadie las vuelva a descubrir)

- **`table-layout:fixed` es obligatorio en la hoja.** Con layout automático, la celda que contiene el
  documento **se ensancha para acomodar su contenido** (un `flex` con doce cajas de 40 mm de mínimo
  pide 480 mm) y el documento entero se sale del papel. Lo atrapó la guarda de desbordes del
  renderizador antes de que saliera un PDF.
- **Un contenedor `flex` sólo se parte entre líneas**, y Chromium empuja el resto entero a la página
  siguiente: las cajas de denominadores dejaban seis centímetros de hueco en el medio del informe.
  Con `inline-block` el corte lo decide el flujo normal.
- **La trama a 45° para "dato pendiente" no sobrevive al rasterizador.** Se resolvía como gris sólido
  en unas celdas y desaparecía en otras **en la misma hoja**, con cualquier paso probado. Se cambió
  por fondo `slate.100` + subrayado punteado, que es reproducible.
- **El `thead`/`tfoot` repetido no puede llevar `position`, `overflow` ni `transform`**: Chromium
  deja de repetirlo. Y los márgenes laterales los tiene que poner el `padding` del documento, porque
  el padding **vertical** de una caja partida sólo aparece en la primera y en la última página.

### Lo que el material real no tiene, y cómo quedó marcado

Todo lo que falta viaja como `DatoFaltante` **con su motivo y quién lo carga**, y se imprime con el
patrón de celda pendiente + recuento al pie de la sección. En el informe: **fondo de reserva** (no
aparece en ninguno de los cuatro meses) y saldos pendientes al corte. En el listado: **composición
del saldo, antigüedad, gestiones y fecha de derivación** — el sistema de origen no los guarda.

Y tres cosas que el informe real publica y **no se pudieron verificar**, ahora señaladas en el propio
documento (`Observacion`): el bloque financiero de 05/2026 **repite las cinco cifras de 04/2026** sin
una diferencia; la deuda con proveedores **abre distinta de como cerró el mes anterior** en los
cuatro meses; y el bloque de caja de 05/2026 **daría un saldo negativo**. El invariante exige la
observación: si la deuda abre distinta y no hay marcador, **no se emite**.

### Lo que encontró la revisión, y que ya está corregido

`code-reviewer` verificó cada hallazgo ejecutando código contra los modelos reales. Los cinco
bloqueantes eran reales y **todos están corregidos, con un test que los cubre**. Cuatro de los cinco
estaban en los invariantes **alrededor** de la estructura, no en la estructura: la unión discriminada
y el `ProveedorImpreso` hacían lo que prometían.

1. **El agregado publicaba por debajo de k por la puerta de al lado.** El piso cubría tramos,
   instancias y concentración, pero **no `resumen.unidades`** — que es lo que se imprime más grande en
   la página 1. Un agregado con las dos listas de celdas vacías publicaba "$ 100.000,00 — 3 unidades
   con saldo al corte". Ahora el conteo del documento y el del corte anterior están sujetos a k.
2. **La supresión de celdas, que el docstring prohíbe, pasaba validación.** El control de que los
   tramos suman el total estaba condicionado a `modo === "nominado"`, o sea **apagado justo donde
   importa**, y no existía el de unidades. Suprimir una celda chica y publicar el resto la dejaba
   calculable por resta. Ahora corre en los dos modos, con tolerancia de redondeo en agregado.
3. **`concentracion` escapaba a todo control**: ni redondeo (siendo el bloque de mayor saldo, o sea
   la huella más cruzable) ni verificación de su porcentaje contra su propio numerador y denominador.
4. **El filtro de lenguaje prohibido no veía los `motivo` de los huecos**, que se imprimen enteros al
   pie. Una fila con `faltante("no se registró desde cuándo el moroso dejó de pagar; se iniciarán
   acciones legales")` **se emitía**. `motivosFaltantes()` entra ahora a las dos funciones de textos
   impresos.
5. **El informe perdía el pie legal del emisor** cuando `leyendas` estaba vacío: la guarda miraba
   `leyendas` y el bloque imprimía `leyendas + marca.pie`. Las dos copias del mismo bloque habían
   divergido; ahora es `cierreDelDocumento()` en `comun.ts`.

De los riesgos, corregidos también: el **presupuesto de anchos del listado sumaba 208 mm sobre 178**
—con todas las columnas presentes el titular quedaba en 9 mm y los nombres se aplastaban, y la guarda
de desbordes no lo ve porque un nombre que envuelve no desborda—, así que **multas y cargos comparten
columna** (se desagregan en la segunda línea) y `anchos()` **falla** si el presupuesto no cierra; una
celda de columna accesoria que faltaba salía **en blanco** en vez de marcada; una **antigüedad
desconocida se ordenaba como la más fresca** (empataba con `un_periodo`); `sellar()` era **fail-open**
ante un desajuste de índice; el **folio caía a 6 mm del borde**, dentro de la zona no imprimible de
una impresora hogareña, y ahora sale de `doc.margenesMm`; el piso del 5 % **no cubría grupos
negativos** (peso negativo nunca supera el piso) y ahora se mide en valor absoluto; y un
`diferenciaSinExplicar: 0,00` **esquivaba** el "un hueco no es un cero". Además, con un hueco en el
cuadro de fondos el puente quedaba sin verificar y sin decirlo: ahora exige observación, igual que la
rueda de proveedores.

**Y los tests que no probaban nada**, corregidos: el de redondeo rompía dos campos y afirmaba un solo
regex (ahora es uno por campo, y cubre `concentracion` y `tramos`) · `URL_EXTERNA` **nunca se
ejercitaba**, porque los fixtures no tienen logo y la plantilla jamás emitía un `<img src>` (ahora hay
fixture con logo `data:` y un auto-test del detector) · faltaban los bordes del piso del 5 % (exacto,
apenas por debajo, y grupo negativo) y el caso `leyendas: []`.

### Pendiente, anotado y no corregido

- **Retención propia del listado nominado.** `security-engineer` recomienda default de purga (12
  meses o cierre de ejercicio), contra el "no purgar nunca" del ADR-0001 §6, y evaluar **no persistir
  la vista nominada completa** en `jsonb`. Es decisión de `arquitecto-software` + `dba-data`.
- **Gate de rol en la base**: nominado sólo `admin_plataforma`/`admin_barrio`; agregado suma
  `operador` y `contador`. Hoy no está implementado — la emisión no lo verifica.
- **El agregado tiene que salir de su propia query**, no de proyectar el nominado en memoria: si el
  objeto nominado existe en el camino, termina en un log o en un cache.
- El **pie corrido flota a media página en la última hoja** (comportamiento de `tfoot` de Chromium
  cuando el contenido termina antes); el folio, que lo estampa `pdf-lib`, sí queda al pie.
- La derivación de **510 unidades** del piloto sale de dividir las cuotas ordinarias por la cuota de
  la boleta de 04/2026 —da entera en los cuatro meses— y viaja publicada como derivación, con su
  observación. **Falta confirmarla contra el padrón.**
- Preguntas abiertas para la administración (tasa del recargo, importe unitario de la bonificación,
  concepto de ~8 renglones que hoy son sólo razón social, correlato de egreso de los amenities): ver
  `docs/producto/preguntas-a-la-administracion.md`.

---

## 2026-07-27 — El informe mensual real del piloto y la política de mora (Claude Code, `documentador`)

Análisis del **segundo documento** del material real del barrio piloto (Las Corzuelas, S.A.): el
"Estado de cuentas" mensual que viaja junto a la boleta ya analizada en el doc 09, más el listado de
mora del mismo envío. Rama `feat/boleta-de-expensas`. **Solo documentación: no se tocó código.**

**Dónde quedó:** [`docs/diseno/10-informe-mensual-y-mora.md`](docs/diseno/10-informe-mensual-y-mora.md)
(nuevo), índice `docs/diseno/README.md` y `CHANGELOG.md`.

### Regla de privacidad aplicada (importante para quien siga)

El material fuente tiene **~100 propietarios morosos con nombre, manzana/lote e importe**, y renglones
de gasto donde el proveedor es un **empleado nombrado**. Vive en `_referencias/`, que está en
`.gitignore`. **No entró al repo ni un nombre, ni un lote individual, ni un importe de una unidad.**

Decisión que conviene conocer: **tampoco se transcribieron los importes agregados del barrio.** Están
permitidos (son de gestión, no personales), pero los hallazgos del doc 10 son **estructurales** —qué
cuadro falta, qué no cierra contra qué— y se sostienen sin las magnitudes. Las magnitudes viven en
`_referencias/` y quien las necesite las mira ahí. Está dicho explícitamente en el §A del doc 10 para
que no se lea como un olvido. **Si alguien agrega cifras después, la regla del §A dice cómo.**

### Lo que quedó escrito

| § del doc 10 | Qué |
|---|---|
| **§A** | La regla de privacidad del documento — qué nunca puede entrar y qué sí, y cómo se cita |
| **§B** | Qué es el informe hoy (híbrido: devengado + deuda a proveedores + caja + banco) y **los 9 hallazgos verificados** |
| **§C** | El desfasaje de dos meses: de dónde sale, hasta dónde se acorta, y **informe cerrado vs. tablero vivo** |
| **§D** | Qué se publica del gasto y qué no: regla de corte, dos niveles, dos reglas duras, el caso mixto |
| **§E** | La política de publicación de la mora, configurable |
| **§F** | Los 5 huecos del modelo de datos, con tabla y columna |
| **§G/§H** | 8 preguntas para la administración + derivaciones a `legal-ph` y `contador` |

### Las cuatro cosas que hay que retener

1. **La meta del informe es un mes, no tiempo real.** Los dos meses de hoy son tres esperas
   encadenadas (extracto bancario → imputación manual de cientos de acreditaciones → comprobantes de
   proveedores) más un criterio de completitud que la administración **no quiere** aflojar y que es
   defendible. Lo que baja a un mes: conciliación automática de ingresos (ataca la espera grande),
   devengar **por orden de pago** en vez de por factura recibida, cierre con checklist bloqueante y
   stock de mora calculado.
2. **Informe cerrado y tablero vivo son artefactos distintos, y hay que construir los dos.** El
   informe es una rendición: se emite, se distribuye y no se edita. El tablero es gestión: siempre
   disponible, cifras rotuladas provisorias, sin exigencia de completitud. **Confundirlos es la causa
   de que hoy el informe llegue tarde y el tablero no exista** — cuando el único artefacto es el
   informe, se presiona para que salga antes, contra el criterio que impide que salga antes.
3. **La mora nominada es decisión del usuario y se respeta; el software la vuelve configurable.** En
   su barrio va con nombre y manzana/lote, por resolución del órgano competente, para incentivar el
   pago. El producto se vende a barrios con la política opuesta → modo `nominado`/`agregado`,
   destinatarios, piso de importe, exclusión de quien tiene plan al día, y registro de quién publicó
   qué con qué fecha de corte. **Documento y distribución siempre separados de la boleta**, porque la
   boleta la recibe el inquilino, que paga las ordinarias y no es el deudor.
4. **Nadie del equipo puede dictaminar sobre la legalidad de publicar el listado nominado.** La
   normativa de protección de datos personales **no está cargada** en `knowledge/` (hay CCyC/PH, 19550,
   IGJ/IPJ, expensas, asambleas, IIBB y jurisprudencia de ejecutividad — nada de datos personales).
   `legal-ph` va a responder "no tengo esa fuente cargada" y **eso es correcto**. Lo que respalda la
   práctica es una resolución del órgano del barrio: un hecho verificable, **no un dictamen**.

### Pendientes que este material dejó abiertos

**Huecos del modelo de datos** (doc 10 §F) — anotados, **ninguno implementado**:

| # | Hueco | Dónde |
|---|---|---|
| F-1 | Falta subtipo del ingreso ajeno (el enum es plano) → el desglose que el doc 04 §B.2 **ya exige** no se puede emitir | `app.clasificacion_fiscal` (`0004`) |
| F-2 | Falta el **CUIT del proveedor** en el gasto (hoy solo `proveedor_nombre` texto libre) — y es el dato que decide si el nombre se publica (§D.4) | `gasto_periodo` (`0004`) |
| F-3 | **El más caro.** La clasificación fiscal se escribe solo si hay `gasto_id` → **toda línea de cargo queda sin clasificar**, y el cargo por alquiler de amenity es justo el ingreso que podría cambiar el encuadre fiscal del barrio | `item_liquidacion.clasificacion_fiscal` (`0008`) |
| F-4 | El catálogo de conceptos tiene `activo` pero no vigencia → **un cero se lee igual si el concepto no tuvo movimiento que si dejó de existir** | `concepto` (`0004`) |
| F-5 | Falta el renglón **partida presupuestada / otorgado / excedente** de las bonificaciones (doc 08 §N.bis lo decidió y lo dejó sin lugar donde vivir) | no existe |

> F-1, F-3 y F-5 **ya los había detectado el doc 08** desde el lado de la emisión. Aparecer dos veces
> por caminos independientes los saca de "pendiente" y los pone en "requisito".

**Para preguntarle a la administración** (doc 10 §G, 8 preguntas). Las tres que más definen diseño:
qué compone la **brecha entre débitos bancarios y pagos a proveedores** (define el modelo de egresos);
si el barrio **recauda fondo de reserva** (hoy no aparece en el informe y la ausencia admite dos
lecturas opuestas); y **cuánto de los dos meses es esperar el extracto y cuánto imputar los pagos**
(confirma o corrige el supuesto de que la conciliación automática es lo que destraba el mes).

**Derivaciones abiertas:** a `legal-ph` — publicación de mora (**bloqueada hasta cargar la fuente**),
contenido mínimo de la rendición **por figura jurídica** (el piloto es S.A., rinde ante directorio y
asamblea de accionistas, no ante asamblea de PH), y si el detalle individual de gastos es exigible o
es cortesía. A `contador` — el puente devengado↔percibido, si **devengar por orden de pago** es
defendible como cambio de criterio, previsión por incobrabilidad, y el subtipo de ingreso ajeno (ya
derivado en doc 08 §Z, **sigue abierto**).

### Qué NO se tocó

`packages/`, `docs/diseno/09-boleta-de-expensas.md` y `docs/arquitectura/01-generacion-de-documentos.md`
— hay trabajo en paralelo sobre esos archivos. En `docs/diseno/README.md` se agregó **solo** la fila
del doc 10, por el mismo motivo.

---

## 2026-07-26 — Generación de documentos, fase 1: sale un PDF de verdad (Claude Code, `backend-dev`)

Primera implementación de **ADR-0001**. Rama `feat/boleta-de-expensas`. **Sale un PDF real, de punta a
punta, desde la base**: `pnpm demo:boleta` emite las 50 boletas del período del seed en **8 s en una
sola pasada** (161 ms por boleta con el navegador frío incluido), ~120 KB cada una.

### Lo construido

| Pieza | Dónde |
|---|---|
| `VistaBoleta` + `BloquePago` — modelo de vista puro, Zod | `packages/shared/src/documentos/` |
| Formato de dinero y fecha **sin `Intl`** (`formatearMonto`, `formatearDecimal`, `formatearFecha`) | `packages/shared/src/{dinero,fechas}.ts` |
| Plantilla `VistaBoleta → HTML`, símbolos, lenguaje prohibido, `MedioCobranza` + `generico-demo`, `GeneradorDocumento` | `packages/documentos/` |
| Adapter Chromium (un pase por lote + split con `pdf-lib`) | `packages/documentos/src/adapters/chromium.ts` |
| Armador desde la base bajo RLS, sin N+1 (4 consultas para N boletas) | `packages/data/src/servicios/vista-boleta.ts` |
| `pnpm demo:boleta` | `packages/data/scripts/demo-boleta.ts` |

**Gate:** 138 tests unitarios + 97 contra Postgres + 18 del proyecto nuevo `pdf`. `pnpm test` no paga
Chromium; el paso de CI nuevo va después de "Tests puros".

### Decisiones que el ADR no cerraba (y por qué)

1. **`packages/cobranza` se pliega dentro de `packages/documentos`** (`src/cobranza/`). El ADR §11 lo
   preveía como paquete propio; con un solo adapter, un paquete más era configuración sin beneficio.
   El **modelo de vista sí quedó en `shared`**, como manda el ADR §3: es lo que permite que `data` lo
   arme sin depender de `documentos`.
2. **`DocumentoSolicitado` lleva `estilos` + `cuerpo`, no un `html` único** (§4.2 lo ilustraba como
   una cadena). Es lo que permite emitir el CSS y las fuentes **una vez por lote**, que es de dónde
   sale la diferencia de 6×. Para el email y la vista web está `htmlCompleto()`.
3. **La geometría de los símbolos no viaja en `InstrumentoPago`** (§4.4 la ilustraba con
   `anchoModuloMm` y `zonaMudaModulos` por instrumento). La impone `simbolos.ts`, así todo adapter
   futuro hereda las guardas gratis en vez de tener que copiarlas.
4. **`MarcaDocumento` es de dos niveles** (barrio + emisor), siguiendo doc 09 §E.9.0, que corrigió el
   modelo de un solo nivel de ADR §4.3 el mismo día.
5. **`leible` puede ser `null`** (el payload de un QR no se imprime) y, cuando no lo es, tiene que ser
   idéntico a `carga` **salvo los espacios de agrupación**: `"0000 0000 0174"` es legítimo,
   `"0000 0000 0175"` no.
6. **El código de pago electrónico (LINK/PMC) es un instrumento de TEXTO, no un código de barras.**
   Es como está en la boleta real (doc 09 §A) y en el wireframe de §E.2.3: se tipea, no se escanea.
   Un símbolo de más al pie le comía 25 mm a la zona del detalle sin darle nada a nadie.
7. **Guarda de desborde en el renderizador** (no estaba en el ADR y hizo falta en el primer PDF real):
   si una zona de alto acotado no entra, la emisión **falla** con el nombre de la zona. Sin esto, el
   primer PDF contra datos reales perdió en silencio un concepto del detalle mientras el total de la
   zona 2 lo seguía incluyendo — una cifra sin la línea que la explica.
8. **Conflicto de documentos, resuelto a favor del ADR:** §10 del ADR manda marca de agua obligatoria
   cuando el medio es `generico-demo`; doc 09 §E.15.4 pide **no** poner marca de agua diagonal porque
   "mata el efecto comercial". Se implementó la del ADR (diagonal, al 16 % de opacidad, estampada por
   el renderizador). **Si para la reunión de venta se prefiere el criterio de §E.15.4, es una decisión
   de `product-owner` + `security-engineer`, no de implementación** — y hay que escribirla en el ADR.

### Lo que falta para que la boleta se vea como manda doc 09 §E

Ordenado por lo que más cambia la hoja:

1. **El dorso (página 2).** Es lo primero. Hoy la boleta es **una sola página** y el detalle entra
   raspando con los 5 conceptos del seed. Sin dorso no hay: por qué cambió contra el mes anterior,
   la explicación de la bonificación, el desglose del saldo anterior, ni el desborde del detalle con
   `(1) sigue al dorso`. El contrato ya lo contempla (`detalle.continuaAlDorso`,
   `DocumentoSolicitado.paginasEsperadas`), así que es plantilla, no rediseño.
2. **La zona 5 mide ~60 mm y el presupuesto de §E.2.2 reservaba 44** (era el de P1, un solo cupón).
   P-DEMO son tres instrumentos (§E.10.1 le da 73 mm). La diferencia sale de la zona 3, exactamente
   como manda §E.10.2. La zona 2 pasó a tomar el alto que necesita; **el troquel sigue anclado al
   borde inferior** porque el bloque de pago cierra la columna flex.
3. **Marca del barrio y del emisor (§E.9).** No hay columnas: hoy sale el nombre de `tenant_node`, sin
   logo, con acento **gris neutro** (`acentoImpreso(null)`) y sin CUIT ni domicilio del emisor. La
   caja de logo, el logotipo tipográfico y la degradación de contraste ya están implementados y
   testeados: falta el dato y `ObjectStorage` para resolverlo a `data:`.
4. **Fuentes propias embebidas.** Hoy se usa la pila local (`Liberation`/`DejaVu`/Arial), que no sale a
   la red pero **no es Geist**. El mecanismo está (`estilosBoleta(fuentes)` con `@font-face` en
   `data:` y rechazo de cualquier URL); faltan los archivos vendorizados.
5. **Tokens de impresión.** §E.5.2 pide `fontSizePrint`, `printFitWidthFactor`,
   `printMinLegibleZona1` y `print.instrumentoInk` en `packages/design-tokens`. La plantilla usa hoy
   los valores en pt a mano. Primero el token, después el uso (doc 06 §g.2).
6. **Fecha tope de la red** (§E.11 ítem 1): sin campo propio, sale `null` y la zona 1 dice "Sin fecha
   tope informada". **No se usa el segundo vencimiento**, que significa otra cosa (§B.6).
7. **Renglón de bonificación NO aplicada** (§E.11 ítem 5): el contrato lo contempla
   (`RenglonComposicion.informativo`), pero **no tiene dónde guardarse**. Es el Caso B entero.
8. **Rol del destinatario** (§E.11 ítem 9): `unidad.rolDestinatario` es opcional y hoy **no se
   imprime**, porque sería una suposición.
9. **Numeración de comprobante con serie y correlativo** (§E.11 ítem 4) y el **snapshot de la marca
   del administrador con mandato vigente** (§E.14 punto 8): hoy se lee el mandato vigente, así que una
   boleta vieja mostraría la administración de hoy.

Todos estos huecos viajan **enumerados dentro de la propia vista**, en `VistaBoleta.faltantes`
(`FALTANTES_CONOCIDOS` en `packages/data/src/servicios/vista-boleta.ts`): el día que el dato exista se
sabe exactamente qué boletas se emitieron sin él.

### Trampas verificadas en este entorno (para que nadie las vuelva a descubrir)

- **`bwip-js` antepone un `0` en silencio** con cantidad impar de dígitos en Interleaved 2 of 5: el
  símbolo de `"1234567"` es **byte a byte idéntico** al de `"01234567"` y el lector devuelve el
  segundo. Guarda en `revisarCargaSimbolo()`, con round-trip real (`zxing-wasm`) que lo demuestra.
- **`bwip-js` deforma el QR si se le pasa `height`**: devuelve una matriz de 58 × 71 módulos para un
  símbolo cuadrado. Escalarla a un cuadrado lo vuelve ilegible. Al QR no se le pasa `height`.
- El **fondo transparente** es el default de `bwip-js`. El renderizador fuerza `#FFFFFF` opaco sobre
  toda la caja, zona muda incluida, y no hay parámetro para cambiarlo.
- Un **código de 58 dígitos ocupa los 182 mm útiles enteros** con X-dimension 0,323 mm (el
  renderizador la achica sola hasta el piso de 0,25 mm y falla si no entra). No hay columna lateral
  posible al costado del código: su zona muda es parte de su propio SVG.

### Lo que encontró la revisión, y que ya está corregido

`code-reviewer` y `security-engineer` revisaron el diff. Los tres bloqueantes eran reales y estaban
verificados con evidencia, no inferidos. **Todos corregidos, con un test que los cubre.**

1. **El código de barras salía ILEGIBLE.** El SVG mide los 182 mm útiles enteros y compartía fila
   flex con el QR: se derramaba fuera de su contenedor (688 px de contenido en 511 px de caja) y el
   QR —posterior en el DOM— **se imprimía encima del último 24 % del símbolo**, zona muda incluida.
   ZXing no leía nada. La hoja se veía impecable.
   - **Arreglo:** los símbolos lineales van en un renglón propio a ancho completo. La regla de doc 09
     §E.6 ("nada se pone al costado del código") ahora la hace cumplir el CSS, no un comentario.
   - **Dos guardas nuevas, las dos verificadas reintroduciendo el bug a propósito:**
     `buscarDesbordes` mira **ancho** además de alto y corta la emisión con el número exacto
     (688 vs 511 px), y `test/canario-cupon.test.ts` renderiza la boleta, **recorta la zona del cupón
     de la página** y se la pasa a un lector de verdad. `codigo-de-barras.test.ts` no podía atraparlo:
     verifica la **carga** regenerando el símbolo aparte, y la falla estaba en la **geometría**.
2. **La participación impresa usaba otro denominador que el que cobró.** `leerSumaCoeficientes`
   sumaba `coeficiente` entero; el prorrateo suma solo las unidades con `baja_at is null`. Con una
   unidad dada de baja después de cerrar la versión, el porcentaje impreso quedaba **por debajo** del
   real y la cuenta dejaba de rehacerse con calculadora, por mucho más que el "$ 0,01" que promete la
   leyenda fija. Ahora es exactamente la misma consulta, con test contra Postgres.
3. **El interés se explicaba con datos inventados.** `tasaImpresa(… ?? "0")`, `dias ?? 0` y
   `fecha_corte_mora ?? fecha_emision` fabricaban el respaldo de una cifra de dinero — y el camino
   **cotidiano** (unidad al día, con tasa cargada) llegaba sin fecha de corte, así que la hoja
   imprimía `current_date` del servidor como si fuera un hecho. Los tres campos son ahora nullables y
   la hoja imprime solo lo que existe. Ídem `emision.fecha`: un período en borrador **no tiene** fecha
   de emisión y ya no se rellena con la de hoy.

**Además, de la misma revisión:** gate de rol para emitir (`admin_plataforma`/`admin_barrio`/
`operador` vía `app.has_role_on` en la misma consulta, sin round-trip: `app.accessible_tenant_ids()`
mira que haya membresía, **no el rol**, así que un `propietario` pasaba las policies) · la banda de
"vista previa" ya no se cae por un `slice(0,3)` silencioso · sin `numero_comprobante` el adapter **no
arma el instrumento** (con `null` todas las boletas del período recibían el mismo código, byte a
byte) · un importe negativo ya no se codifica como una deuda del mismo monto · `permitida()` filtra
por **mediatype** (un `data:text/html` es un documento nuevo) · JavaScript apagado en el contenido
(`setJavaScriptEnabled(false)` **antes** de `setContent`, que es una navegación — verificado con un
script que intenta borrar el documento) · el filtro de lenguaje prohibido corre **al emitir** y no en
`parsearVistaBoleta`, porque ahí el día que crezca la lista dejaría de poder abrirse toda boleta vieja
que la contenga (ADR-0001 §6) · la vista previa de una boleta ya no lee el período entero.

**Y los tests que no probaban nada**, corregidos: el de "no depende de `Intl`" (setear `LANG` no
cambia nada: ahora se verifica sobre la implementación) · el del prorrateo (usaba una regex sobre el
string del coeficiente que solo funcionaba con parte entera cero: usa `coeficienteAEntero`) · varios
`.toThrow()` pelados sin matcher. **Y el hueco más grande: `vista-boleta.ts` no tenía ni un test** —
ahora tiene `packages/data/test/vista-boleta.test.ts`, contra Postgres real, cubriendo los tres
bloqueantes y el gate de rol.

**Estado del gate:** 146 unitarios + 105 contra Postgres + 26 del proyecto `pdf`, todos en verde;
`pnpm build` limpio; 50 boletas reales emitidas en 5 s.

### Pendiente, anotado y no corregido

- **`app.resolver_aplicaciones` es `security definer` con dueño `app_job` (BYPASSRLS) y está
  granteada a `app_request`** (`0017`, ya en `main`). Es el único lugar donde el aislamiento no lo
  garantiza la policy sino el cuerpo de la función. No lo toca esta rama; merece una auditoría propia
  de `dba-data` + `security-engineer`.
- Alinear las **policies** con el gate de rol es tarea de `dba-data`, y **no es copiar el patrón de
  `0016`**: el portal del residente va a querer que un propietario lea *su propia* liquidación, o sea
  "solo su unidad", no "nada".
- `partir()` compara el total de páginas del lote, no documento por documento. Hoy cierra porque
  `paginasEsperadas` vale siempre 1; **el día que el dorso lo haga valer 2**, un documento que rinde 1
  y otro que rinde 3 pasarían el chequeo. Hay que marcar cada artículo con su índice antes de eso.
- Casos borde que hacen fallar el `superRefine` con un mensaje de Zod en vez de uno de negocio:
  liquidación sin ítems, y `coeficienteImpreso` sin piso (una participación de 0,0000 % mientras se
  cobra) ni tope (un `version_id` equivocado imprimiría más de 100 %).

---

## 2026-07-25 — Cargos y descuentos de boleta: implementación + inversión del modelo de confianza (Claude Code)

Implementa §AB del doc 08 y **cambia una decisión de diseño** a partir de la auditoría.

**Lo construido** (`0015`, `0016`, `0017`):

- Tres tablas: `concepto_boleta` (catálogo del barrio), `concepto_boleta_valor` (valores con
  vigencia) y `concepto_boleta_unidad` (la aplicación a una unidad en un período), más
  `concepto_boleta_unidad_evento` (append-only) y `limite_aplicacion_barrio`.
- `clase_item` en `item_liquidacion` (`prorrateo` / `cuota_fija` / `cargo` / `descuento`): **el
  invariante del cuadre pasa a ser una sub-suma** — lo repartido sigue siendo exactamente el gasto,
  y cargos y descuentos van por afuera, con biyección 1 a 1 contra sus aplicaciones y subtotales
  verificados **por unidad** (un cargo en la boleta equivocada no mueve el total del período).
- FK de tres columnas `(liquidacion_id, periodo_id, unidad_funcional_id)`: una línea no puede caer en
  la boleta de otro vecino.
- La aplicación **no cuelga de `liquidacion`**: regenerar el borrador no evapora lo cargado a mano.

**El cambio de diseño (importante para quien retome):** la primera versión dejaba que el request
escribiera el snapshot del catálogo y el importe. Era explotable en un renglón de SQL. Ahora:

| Lo manda el request | Lo escribe la base |
|---|---|
| concepto, unidad, período, `fecha_hecho`, `cantidad`, `detalle`, `origen_evaluacion` | todo el snapshot (`clase`, `metodo`, nombre, parámetros, `tope`, `financiamiento`), la firma, la base de cálculo y el importe |

`app_request` **no tiene UPDATE** sobre `concepto_boleta_unidad` salvo las tres columnas de la
anulación. El importe lo resuelve `app.resolver_aplicaciones(periodo)` (definer, propiedad de
`app_job`), en **una sola pasada para todo el período**. La aritmética del dinero vive en **una sola
definición**, `app.cbu_importe_bruto()`, usada por el cálculo y por el CHECK.

**Trampa de infraestructura que hay que recordar:** una función `security definer` cuyo dueño no sea
superusuario **queda sujeta a `force row level security`**. En dev no se nota (el dueño es
superusuario); en un Postgres administrado rompe. Por eso las definer de este módulo son propiedad de
`app_job`, que tiene BYPASSRLS. Hay un test con rol `operador` que lo detectaría.

**Decisiones de dominio que quedaron escritas:** la base del descuento es *cuota fija + ordinarias*,
nunca el fondo de reserva ni la extraordinaria; el descuento al cumplidor se presupuesta (el barrio
arma el presupuesto sobre la expensa **con** el descuento, así que no lo absorbe); `cuenta_corriente`
como origen de la evaluación está **inhabilitado** hasta que exista el módulo de cobros, porque el
sistema todavía no puede afirmar que verificó nada.

**Estado:** 97 tests contra Postgres real + 43 unitarios, todos en verde; seed emitiendo con cargo y
descuento reales.

**Pendiente conocido (no bloqueante, anotado por la auditoría):** `limite_aplicacion_barrio` no
registra quién subió el techo ni cuándo (un administrador se lo puede subir sin rastro); los **cargos**
no tienen tope de ninguna clase; `financiamiento = 'fondo_reserva'` debería pasar por `legal-ph` y
`contador` antes de quedar como opción; `orden_impresion` no se congela en la aplicación.

**Próximo:** la UI de carga (§AB), la regla guardada con simulador comparativo, y el comprobante
separado de la extraordinaria con su propio vencimiento e imputación (atado al módulo de cobros).

---

## 2026-07-25 — Cierre de los tres agujeros de seguridad + encuadre fiscal explícito (Claude Code)

Primera tanda de implementación salida del panel (`docs/diseno/08-criterios-de-reparto.md` §T y §S-6).

- **`0012_sin_clasificar.sql`**: valor nuevo del enum, **solo en su archivo**.
- **`0013_seguridad_periodo.sql`**: `periodo_editable` falla cerrado (con excepción explícita para el
  borrado en cascada); un período **nace en borrador** y no puede insertarse ya emitido; la firma de
  quién emitió sale de `app.current_user_id()` y no del request.
- **`0014_sin_default_fiscal.sql`**: se elimina el default `no_alcanzado` de `concepto`. Dar de alta un
  concepto ahora **exige declarar el encuadre**.
- `emitirPeriodo()` **ya no recibe el usuario**: hay que llamarla dentro de `conUsuario()`. El seed se
  adaptó (emite con identidad).

**Aprendizaje operativo que corrige al panel:** `drizzle-kit migrate` envuelve **todas las migraciones
pendientes en UNA transacción**, así que separar el `ALTER TYPE ... ADD VALUE` en su propio archivo
**no alcanza** — el valor nuevo tampoco se puede usar en un archivo posterior de la misma corrida. Por
eso el default se **elimina** en vez de cambiarse, que además es más estricto.

**Estado:** 74 tests contra Postgres real (6 nuevos) + 43 unitarios, todos en verde; seed funcionando.

**Próximo:** la estructura de cargos y descuentos (§AB del doc 08): tres tablas, `clase_item` por
columna generada, FK compuesta de tres columnas contra el cruce de unidades, y `validar_emision` v3.

---

## 2026-07-25 — Correcciones del usuario sobre el reparto (Claude Code)

**El usuario administra barrios reales; donde su operatoria contradice a un agente, manda la suya.**
Quedaron asentadas en `docs/diseno/08-criterios-de-reparto.md` §A.0.

1. **Los gastos comunes son comunes a todos**: no se reparten por concepto. Lo que varía es **cómo se
   cobra la expensa** (a nivel barrio), y la suma total cubre todos los gastos. → El criterio por
   concepto **baja a caso de borde futuro** (contradice al `administrador-consorcios`, que lo había
   puesto como modo normal).
2. **Extraordinaria como ítem de la boleta = parte de la expensa común del mes**, sin vencimiento, mora
   ni deuda diferenciados. → Confirma el comportamiento actual: no hay nada que construir.
3. **Extraordinaria con boleta propia = TODO diferenciado** (vencimiento, intereses, imputación y
   seguimiento). Caso real: la obra de gas de Las Corzuelas (Guazú Pytá). → **Cierra la pregunta
   abierta**: no alcanza un PDF aparte. Se elimina el "paso 2 barato" y se confirma el comprobante
   cobrable propio, pegado al módulo de cobros.
4. **Requisito nuevo: conceptos prefijados por unidad** — descuento por vecino cumplidor (% o monto
   fijo) y cargos por uso (pádel, tenis, quincho, Club House). **Rompe el invariante de cuadre**: un
   descuento recauda menos que el gasto y un alquiler es plata que no es un gasto repartido. Hay que
   **redefinir** el invariante, no aflojarlo. Diseño en curso.

**Nota fiscal:** el alquiler de amenities es **ingreso ajeno a las expensas** (`provincial/02`) y va
separado en la clasificación. `contador` tiene que confirmar si **vuelve contribuyente de IIBB a un
barrio que no lo era** — es lo más urgente de su lista.

**Diseño resuelto (Parte II del doc 08):** tres tablas con el patrón catálogo -> valor versionado ->
aplicación; `monto_resuelto` firmado; el invariante se **redefine** (`repartido = gastado` como
sub-suma intacta + biyección 1:1 para cargos y descuentos), no se afloja; exclusiones duras (fondo de
reserva, extraordinaria, interés y saldo **nunca** son base de descuento; los descuentos no se
componen; piso cero). **Un check que escribimos nosotros — `item_liquidacion_origen_chk` — bloquea hoy
el requisito entero** y hay que reemplazarlo por `clase_item`. Orden definitivo en el doc 08 §P.

**Decisiones del usuario (2026-07-25), en el doc 08 §N.bis:**
- **Financiamiento del descuento = modo (a) partida presupuestada**, con regla propia de
  dimensionamiento: **la partida se calcula como si todas las unidades calificaran**, para que la
  expensa **neta** cubra los gastos. Quien no califica paga el bruto, y esa diferencia **es la
  penalidad** (la intención declarada: en vez de recargo al que paga tarde, descuento al que paga
  bien). Consecuencia a reportar: si alguien no califica, el barrio recauda **más** que sus gastos y
  ese excedente necesita destino declarado.
- **"Vecino cumplidor" = familia A**: sin saldo pendiente al cierre del período anterior; se recupera
  **automáticamente** al ponerse al día. Lo calcula el sistema, con override motivado.

---

## 2026-07-25 — Panel: criterios de reparto y boleta separada (Claude Code)

**Origen:** dos huecos que marcó el usuario — la extraordinaria puede ir en la misma boleta o en un
comprobante individual; y el monto puede repartirse de varias formas (partes iguales, superficie con
escala, % por UF…). Panel: `administrador-consorcios`, `legal-ph`, `analista-funcional`,
`arquitecto-software`. **Todo está en `docs/diseno/08-criterios-de-reparto.md`.**

**Lo que hay que saber sin leer el doc entero:**
- **Cuatro de las seis formas de repartir YA funcionan** en el motor y en la base (% de reglamento,
  superficie lineal, mixta como vector, monto fijo vía `modelo='fija'`). **Ninguna tiene pantalla.**
- **`partes_iguales` no se puede** hoy con `base='parte_indivisa'`: con N que no divide exacto en 9
  decimales la versión **no cierra** (0,333333333×3 ≠ 1). Es una línea de enum.
- **El criterio por concepto no existe y no tiene workaround** — es la brecha dura. En barrios SA /
  asociación civil es **el modo normal de operar**, no un caso de borde.
- **Guardamos el resultado del reparto, no la regla.** Si cambia una superficie o entra una unidad,
  nadie puede re-derivar ni auditar. Las escalas se expresan en **módulos** y **no suman exacto 1**,
  así que ni siquiera entran por la validación actual.
- **Dos decisiones estructurales a fijar ANTES del módulo de cobros** (su costo se multiplica si se
  postergan): la **mora se computa por obligación con su propio vencimiento** (no por boleta ni por
  período), y **la deuda se imputa al comprobante, nunca al par (período, unidad)**.
- **Guardrail anti-motor-de-reglas:** el criterio nunca se guarda como `jsonb` con condiciones; método
  = enum, parámetros = tablas tipadas. *"Esa fricción es la feature."*
- El cuadre **no se complica**: todos los criterios son vectores de pesos y el motor ya garantiza que
  la suma cierre. Regla: *el control de cuadre verifica aritmética, nunca ejecuta la regla*.

**Orden de construcción acordado:** 0) UI de lo que ya funciona · 1) `partes_iguales` · 2) extraordinaria
como PDF aparte del mismo período · 3) la regla guardada · 4) reparto por concepto · 5) boleta separada
de verdad (con el módulo de cobros) · 6) fijo + variable.

**Pendiente del usuario:** si la boleta individual de la extraordinaria necesita **vencimiento e
imputación propios** (paso 5, migración cara) o alcanza con un **PDF aparte del mismo período**
(paso 2, barato). También sigue abierta la del doc 07 §G.1 (si el residente ve que una extraordinaria
no tiene respaldo).

---

## 2026-07-24 — Correcciones de dominio: dos modelos de expensa y extraordinaria sin acta (Claude Code)

**Origen:** dos correcciones del usuario sobre la operatoria real.

**1. Hay DOS modelos de expensa, y se elige por período** (`periodo_expensa.modelo`):
- `variable`: lo que se cobra sale de los **gastos del mes**, prorrateados por coeficiente (lo que ya
  estaba).
- `fija`: **cuota mensual** que fija el directorio o el administrador. Se versiona en
  `cuota_fija_version` (+ `cuota_fija` con el importe por unidad: todas iguales o distintas, lo decide
  el barrio), con la anterior cerrándose sola al entrar una nueva. Los gastos **ordinarios** se
  registran igual (reporte y libro) pero **no se cobran de nuevo**; las **extraordinarias sí se
  prorratean aparte**, porque son eventos puntuales.
- El modelo va en el período, no en el barrio: cambiar de criterio no reescribe la historia.
- El **cuadre al emitir** se bifurca: `variable` → repartido = gastos; `fija` → repartido = cuotas
  fijas de las unidades activas + extraordinarias. Además, en modelo fijo, **toda unidad activa
  necesita su cuota** o no se emite.

**2. Una extraordinaria puede existir SIN acta de asamblea.** Se sacó el bloqueo. Ahora la base
**marca** el gasto (`sin_respaldo_asamblea`, lo pone el trigger — no la app, así vale para la UI, una
importación o un job) y `generarLiquidaciones()` devuelve `extraordinariasSinRespaldo` para que la UI
avise. El encuadre legal del art. 2048 **no cambia**: sigue pesando al reclamar la deuda (doc 04), y el
sistema sigue sin asumir que la deuda es ejecutable.

**Migraciones:** `0006_modelos_expensa.sql` (generada) y `0007_modelos_expensa_reglas.sql` (a mano:
cuadre por modelo, vigencia de la cuota fija, la marca de la extraordinaria, FKs compuestas y RLS de
las dos tablas nuevas, y un check que impide mezclar una línea de cuota fija con un gasto prorrateado).

**Tests:** 101 en total — 35 unitarios (5 nuevos del modelo fijo + 1 de la extraordinaria sin acta) y
66 contra Postgres real (6 nuevos).

**Pendiente relacionado:** el **modo demo sigue siendo modelo variable**; falta un barrio demo con
cuota fija cuando haya que mostrarlo.

---

## 2026-07-24 — Fase 6C: expensas y liquidación mensual (0004/0005) (Claude Code)

**Rama:** `feat/expensas-liquidacion` (de `main`).

**Qué se cerró:**
- **`0004_expensas.sql`**: `concepto` (ordinaria/extraordinaria + `clasificacion_fiscal` +
  `es_fondo_reserva`), `tasa_mora` versionada, `periodo_expensa` (estado, vencimientos, versión de
  coeficientes congelada, `total_gastos`), `gasto_periodo`, `liquidacion` (subtotales separados, saldo
  anterior, interés, `mora_pendiente_definicion`) e `item_liquidacion` **con el origen de cada línea**.
- **`0005_expensas_rls.sql`**: FKs compuestas `(id, barrio_id)` como en el padrón, más los controles:
  - **extraordinaria exige acta** (art. 2048);
  - **período emitido inmutable** (gastos, liquidaciones y líneas);
  - **no se emite descuadrado**, ni con unidades activas sin liquidar, ni con la versión de
    coeficientes abierta;
  - **transiciones válidas** borrador/revisada -> emitida -> distribuida, sin vuelta atrás;
  - `app.tasa_mora_vigente(barrio, fecha)`; RLS de las 6 tablas.
- **`packages/shared/liquidacion.ts`** (cálculo puro): `calcularLiquidacion()` reparte **cada gasto por
  separado** (resto a la última unidad) para que la suma cobrada sea **idéntica** al gasto del período,
  con subtotales por tipo y fondo; `calcularMora()` con interés simple y, **sin tasa cargada, devuelve
  el motivo en vez de un número**; `transicionValida()` para los estados.
- **`packages/data/src/servicios/liquidacion.ts`**: lee coeficientes/gastos/tasa, llama al cálculo puro
  y persiste; `generarLiquidaciones()` es **regenerable** (borra y recalcula, solo en borrador) y
  `emitirPeriodo()` delega la validación pesada en el trigger de la base.
- **Modo demo con un período EMITIDO** (5 conceptos, tasa 3%, 50 liquidaciones), generado con el mismo
  servicio que usa la app: si algo se rompe, se rompe en el seed y no en una demostración.
- **60 tests contra Postgres real** (13 nuevos) + **30 unitarios** (13 nuevos del cálculo).

**Dos bugs propios que encontraron los tests (documentados en el SQL):**
1. El trigger de "período editable" usaba un `CASE` con `new.liquidacion_id`: plpgsql resuelve todas las
   ramas y fallaba en `gasto_periodo`, que no tiene ese campo. Quedó con `IF/ELSIF`.
2. `item_liquidacion.gasto_id` con `on delete restrict` impedía borrar un período en borrador. Ahora es
   `cascade`: la línea no sobrevive al gasto que la originó (y tras emitir, el trigger no deja borrar).

**Qué NO se hizo (lo próximo):**
- **Cobros y pagos** (`0006`): estado de cuenta por unidad, imputación con orden configurable, pagos
  manuales con `usuario_registrador`, comprobante y **flag antiduplicado**. Con eso, el `saldo_anterior`
  y los días de atraso dejan de ser un parámetro y salen de los datos.
- **PDF por unidad** (HTML->PDF en Docker) y **distribución** (ZIP + email 1-a-1 con registro de envíos).
- **Primera pantalla real** (padrón y liquidación) sobre estos datos.

**Próximo paso sugerido:** cobros/pagos (`0006`), que cierra el circuito del mes; después el PDF.

---

## 2026-07-24 — Fase 6C: padrón del barrio (0002/0003) + modo demo (Claude Code)

**Rama:** `feat/dominio-barrio` (de `main`, que ya tiene 6B + 6C Etapa 0 + la decisión de alcance).

**Qué se cerró:**
- **`0002_dominio.sql`** (generada del esquema Drizzle) — `barrio` (5 ejes + flags de ejecutividad +
  `denominacion_concepto`), `barrio_atributo_vigencia`, `unidad_funcional`, `unidad_contacto`,
  `obligado`, `unidad_obligado`, `coeficiente_version`, `coeficiente`, `documento_barrio`,
  `mandato_administracion`. El `barrio` **extiende** al nodo de tenancía (misma PK), así no hay dos
  identidades del mismo barrio.
- **`0003_dominio_rls.sql`** (a mano) — lo que la base hace cumplir sola:
  - **FKs compuestas `(id, barrio_id)`**: imposible cruzar datos de dos barrios, ni con `app_job`.
  - **Vigencia de los 5 ejes**: la tabla es la fuente de verdad, las columnas son cache; el trigger
    cierra la vigencia anterior **antes** del insert (el índice único de "una sola abierta" se valida
    en el insert, así que cerrarla en un AFTER llegaba tarde) y sincroniza la columna;
    `app.valor_eje_vigente(barrio, eje, fecha)` para los actos con fecha.
  - **Cuadre de coeficientes**: no se cierra una versión que no cuadra (exacto = 1 en parte indivisa;
    pesos relativos en superficie/lote/mixto, art. 2081) ni si falta alguna unidad activa —
    **incluidas las baldías** (art. 2077). Cerrada = inmutable y no se reabre.
  - **RLS de las 10 tablas** con el mismo patrón (lee el subárbol accesible; escribe rol
    administrativo/operativo del barrio) y **sin DELETE**: todas las bajas son lógicas.
- **`packages/shared/barrio`**: los 5 ejes como constantes + Zod (una sola fuente para UI y base),
  `sugerirDenominacionConcepto()` que devuelve **null si no hay fuente cargada** (no inventa cómo se
  llama el concepto en fideicomiso/geodesia) y `faltantesParaViaEjecutiva()` que **nunca afirma** que
  la deuda sea ejecutable: enumera lo que falta acreditar.
- **Modo demo** (`pnpm db:seed`, idempotente): 1 administrador + 1 barrio PH especial en Villa Allende,
  50 unidades (13 baldías/en construcción), 55 obligados (uno de cada diez lotes con poseedor además
  del propietario), contactos, coeficientes por superficie **cerrados y sumando exactamente 1**, y dos
  documentos del barrio. Todo ficticio, sin PII real.
- **47 tests contra Postgres real** (20 nuevos), verdes y repetibles con la base ya sembrada.

**Qué NO se hizo (lo próximo):**
- **Expensas y liquidación** (`0004`): período, conceptos con clasificación fiscal, prorrateo,
  fondo de reserva, mora versionada, estados de la liquidación.
- Pagos/cobros, PDF por unidad, distribución, conciliación.
- **Primera pantalla real (padrón)** sobre estos datos.

**Próximo paso sugerido:** `0004_expensas.sql` + el servicio de liquidación usando `prorratear()` de
`packages/shared` (ya probado: la suma de las partes cierra siempre), y recién después la UI del padrón.

---

## 2026-07-24 — Decisión de alcance: el módulo contable sale del MVP (Claude Code)

**Decisión del usuario:** el **módulo contable no entra al MVP inicial** — hacerlo bien es
prácticamente un ERP (libro contable, resumen fiscal por concepto, balance según figura jurídica).
**Se evalúa más adelante.**

**Qué queda en el MVP en su lugar:** **exportación de movimientos** — planilla CSV/Excel de ingresos y
egresos del período, cada línea con su concepto, barrio y período, para que el administrador se la
entregue a su contador (que es como se resuelve hoy).

**Qué NO cambia:** el **dato** sigue guardando la `clasificacion_fiscal` por concepto (doc 03 §B.3), así
que evaluar el módulo contable más adelante no obliga a recargar ni a migrar nada. El agente `contador`
y `knowledge/cordoba/` siguen igual: se usan para encuadrar, no para construir un módulo ahora.

**Docs actualizados:** `docs/diseno/01-alcance-modulos.md` (§1.1 tabla de módulos y §4.8),
`docs/diseno/05-roadmap.md` (MVP paso 7 y resumen ejecutivo), `CHANGELOG.md`.

---

## 2026-07-24 — Fase 6C (Etapa 0): monorepo + tenancy con RLS probada en Docker (Claude Code)

**Rama:** `feat/fase-6c-fundaciones` (nace de `main`, que ya tiene el merge de 6B). Sin push.

**Qué se cerró:**
- **Monorepo pnpm workspaces** (decisión tomada; cierra el punto abierto del ADR §10):
  `apps/web` + `packages/{shared,data,design-tokens}`, `tsconfig.base.json` estricto
  (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`), Vitest con dos
  proyectos (`unit` sin base / `db` contra Postgres real).
  - Los paquetes se consumen como **TS fuente** (sin build previo) y los imports llevan **extensión
    `.ts` explícita**: así los resuelven igual Node (type-stripping nativo de Node 22), Vitest y Next,
    sin sumar `tsx`/`ts-node`. `hoist=false` en `.npmrc`: cada paquete solo importa lo que declara.
- **`packages/shared`** — dominio puro: dinero como **string decimal + aritmética en centavos
  (`bigint`)**, nunca `number` (0.1+0.2 no puede decidir una expensa); `prorratear()` con el resto a
  la última unidad, así **la suma de las partes siempre cierra igual al total**; `CifraTrazable`
  (monto + origen: barrio/período/UF/coeficiente/detalle); helpers de subárbol de tenancía.
- **`packages/data`** — Drizzle + Postgres, con dos migraciones aplicadas y probadas:
  - `0000_tenancy.sql` (generada del esquema TS): `tenant_node` (uuid + `nid` identity + materialized
    path + soft-delete), `membership`, `tenant_grant`, enums en schema `app`, índices (incluido
    `path text_pattern_ops` y el parcial `where activo`).
  - `0001_tenancy_rls.sql` (escrita a mano): `app.current_user_id()`, `accessible_tenant_ids()`,
    `has_role_on()` (STABLE + SECURITY DEFINER + `search_path` fijo), trigger de path en INSERT,
    trigger de **re-parentado** que reescribe el subárbol y rechaza ciclos, roles `app_request`
    (sujeto a RLS) / `app_job` (BYPASSRLS) **sin contraseña en el repo**, y todas las policies.
  - Cliente: `conUsuario(db, userId, fn)` = transacción + `set_config('app.user_id', …, true)`.
- **27 tests contra Postgres real** (`pnpm test:db`), todos en verde: hermanos que no se ven, no se ve
  hacia arriba, administradores distintos aislados, membresía inactiva, soft-delete, **`1.7` vs
  `1.70`**, escritura por rol, propietario que no puede auto-ascenderse, baja lógica (sin DELETE),
  `tenant_grant` visible solo por sus dos puntas, `app_job` que ve todo, re-parentado + ciclo, y
  **`app.current_user_id()` en sus dos modos** (`SET LOCAL` y `auth.uid()` estilo Supabase) más la
  prueba de que la identidad **no queda pegada** a la conexión del pool.
- **`apps/web`** (Next 15 + React 19) mínima pero real: consume los tokens vía CSS vars generadas
  (`pnpm tokens:css`), muestra un prorrateo con `tabular-nums` y los chips de morosidad. `pnpm build`
  en verde. Servicio `app` del `docker-compose.yml` activado (Dockerfile de desarrollo con pnpm).

**Hallazgos que corrigieron el diseño de 6B (importan para 6C/6D):**
1. **`insert … returning` fallaba contra la propia RLS.** `accessible_tenant_ids()` es `STABLE`: se
   evalúa con la foto previa a la sentencia, así que la fila recién insertada "no existe" para ella y
   el RETURNING violaba la policy de SELECT. Solución: la policy de lectura de `tenant_node` acepta
   también `parent_id ∈ accesibles` (no amplía el acceso — si se ve el padre, el hijo ya está en su
   subárbol) **y** exige `deleted_at is null` en esa rama, para que un tenant dado de baja no
   reaparezca por la puerta del padre. **A tener en cuenta al escribir `0002_dominio.sql`.**
2. **El trigger de path lee bajo RLS**: colgar un nodo de un barrio ajeno falla con "parent_id
   inexistente" en vez de un error de policy. Se dejó así a propósito (el sistema no confirma la
   existencia de tenants ajenos) y el test lo documenta.
3. **`app_request` no tiene privilegio de DELETE** además de no tener policy: doble candado para que
   un dato financiero no se evapore desde la app.

**Qué NO se hizo (queda para lo próximo):**
- **`0002_dominio.sql`**: barrio con los 5 ejes versionados + `barrio_atributo_vigencia`, UF,
  `unidad_obligado` multi-obligado desde el día uno, coeficiente con cuadre, expensa, pago con origen.
- **Seed de modo demo** (~50 UF, un período liquidado) — depende de `0002`.
- **Portar el motor puro de conciliación** del gas con sus tests (doc 02).

**Estado de integración (2026-07-24) — TODO EN `main`:**
- **PR #1** (`feat/fase-6b-diseno-producto` → `main`): Fase 6B, mergeado. **PR #2**
  (`feat/fase-6c-fundaciones` → `main`): Fase 6C Etapa 0, mergeado **con el CI en verde**. Las dos
  ramas quedaron borradas; `main` = `Merge PR #2`.
- Se mergeó en ese orden a propósito: con 6B ya en `main`, el diff del PR de 6C muestra **solo el
  código nuevo** (55 archivos) y no los 95 de documentación.
- **CI en GitHub Actions** (`.github/workflows/ci.yml`), verde en el PR y en `main`: tipos → tests
  puros → migraciones y roles → **tests de RLS contra un Postgres real del runner** → tokens al día →
  build de la web. Corre en cada push de rama de trabajo **y** en el PR (`concurrency` evita el run
  duplicado), así el gate funciona incluso si GitHub tiene caídos los Pull Requests — cosa que pasó
  justo hoy (`major_outage`, HTTP 500 al crear PRs) y demoró la integración ~40 minutos.
- Los `push` a `main` de acá en más pasan siempre por PR: es lo que pide `docs/devops/02-sdlc-git-flow.md` §4.

**Cómo levantar todo (queda documentado en `README.md` y `packages/data/README.md`):**
`pnpm install` → `cp .env.example .env` → `pnpm db:up` → `pnpm db:migrate` → `pnpm db:setup` →
`pnpm dev`. Verificación: `pnpm typecheck && pnpm test && pnpm test:db && pnpm build`.

**Próximo paso sugerido:** `0002_dominio.sql` (padrón del barrio) con sus policies por `barrio_id`,
tests de aislamiento a nivel dominio y el seed de modo demo; después, el motor de conciliación.

---

## 2026-07-23 — Fase 6B: diseño de producto + roster técnico (Claude Code)

**Qué se cerró:**
- **Roster técnico de ingeniería (perfiles super-senior)** dado de alta con la estructura portable
  (persona en `agents/personas/`, wrapper en `agents/wrappers-claude/`, copia activa en
  `.claude/agents/`): `product-owner`, `analista-funcional`, `arquitecto-software`, `tech-lead`,
  `ux-designer`, `backend-dev`, `frontend-dev`, `devops`, `qa-funcional`, `qa-automation`,
  `security-engineer`, `dba-data` (12). `mobile-dev` queda para el arranque de React Native. Roster
  sincronizado en `agents/README.md`, `CLAUDE.md` §3 y `AGENTS.md` (que delega al README).
- **5 documentos de diseño en `docs/diseno/`** (+ `README.md` índice), producidos con el equipo y con
  los agentes de dominio (`legal-ph`/`contador`/`administrador-consorcios`) citando la base
  `knowledge/cordoba/` con marca de confianza:
  - `01-alcance-modulos.md`: corte de **MVP básico y mostrable** + operatoria por módulo + multi-figura
    como **5 ejes versionados** + mobile residente-primero.
  - `02-reuso-conciliacion.md`: reúso del motor puro de conciliación del gas (matcher/reglas/reversas/
    FIFO + `nodemailer`/`exceljs`), qué adaptar/descartar, y **pasos de migración** accionables.
  - `03-modelo-datos.md`: **multi-tenancy jerárquica por materialized path** (`tenant_node`+`membership`)
    con RLS por subárbol vía `app.current_user_id()`; dominio del barrio fundado en
    `REQUISITOS-MODELO-DATOS.md` (5 ejes, obligados múltiples, deuda anclada a la UF, pago con origen +
    antiduplicado, mandato de administración versionado, excepciones de aislamiento art. 2084); PDF por
    HTML→PDF en Docker.
  - `04-requisitos-dominio.md`: requisitos **legales y fiscales por figura** con fuente + marca; regla
    rectora "**nunca asumir deuda ejecutable**"; IIBB (Ley 10117, efecto `[A VERIFICAR — CRÍTICO]`),
    conceptos alcanzados/no alcanzados, superposición tasa/expensa (adicional 25% URE).
  - `05-roadmap.md`: MVP en Docker → incrementos → mobile; modo demo (seed ~50 UF); multi-banco
    por-cliente; hosting NO bloquea; **resumen ejecutivo + 3 primeros pasos**.
- `CHANGELOG.md` (`[Sin desplegar]`) actualizado.

**Decisiones tomadas por el usuario en esta fase:**
- MVP = **básico y mostrable** (padrón, expensas+liquidación mensual, liquidación PDF por UF, cobros,
  pagos manuales, proveedores/OP, reporte mensual, **exportación contable**, distribución ZIP+email
  trazable, conciliación de ingresos **no bloqueante**, modo demo). Egresos: registro/órdenes de pago +
  libro exportable; **conciliación de egresos → Inc. 2**. Comunicaciones/reservas/accesos/reclamos/
  reportes avanzados → Inc. 2.
- Tenancy por **materialized path** (sin extensiones; `ltree` opcional a futuro).
- App mobile **residente primero**.

**Qué NO se hizo (fuera de alcance, es Fase 6C):**
- No se scaffoldeó el monorepo ni el esquema real (sigue sin `package.json`); el diseño deja las
  migraciones previstas (`0001_tenancy.sql`, `0002_dominio.sql`) pero no se crearon.
- No se cargó código de producción ni se portó todavía el motor de conciliación (solo el plan de
  migración en `02`).
- **Sin commits/push** (regla del usuario para esta sesión).

**Pendientes / a validar (marcados en los docs):**
- Cerrar con fuente los `[A VERIFICAR]`/`[NO ENCONTRADO]` de `knowledge/cordoba/` (sobre todo: efecto
  del inciso de la Ley 10117, criterio de adecuación de la IPJ Córdoba, jurisprudencia del TSJ/Cámaras
  de Córdoba, tarifarias municipales vigentes). Hasta entonces van como suposición.
- Confirmaciones abiertas del ADR: hosting final, gestor de monorepo (sugerido pnpm), adapter de Auth.
- Puntos `[validar]` del modelo de datos (enum de roles, `tenant_path` denormalizado, motor de PDF
  Playwright vs `@react-pdf/renderer`, si se permite mover barrios entre administradores).

**Revisión de cierre 6B (2026-07-23):**
- **Doc 06 `06-direccion-visual.md`** agregado (ux-designer, con [fe]/[po]): 7 principios, design tokens
  con **modo oscuro desde el día uno** y 3 direcciones de paleta (recomendada **A "Verdemar"** teal+ámbar,
  para romper con el azul-admin y dejar libres los matices semánticos/morosidad), navegación multi-barrio
  con selector persistente + color por barrio, wireframes de 5 pantallas (dashboard, wizard de
  liquidación, estado de cuenta UF, cola de excepciones, distribución), patrones (`CifraTrazable`, Zod
  compartido, estados vacíos con guía), accesibilidad **WCAG AA**, y la regla 6C (toda UI con skill
  `frontend-design` + estos tokens).
- **Ratificación visual (revisión 6B — cierra los 3 pendientes):**
  - **Paleta = A "Verdemar"** (marca teal `#0D9488`, acento ámbar `#F59E0B`). B y C **descartadas** con
    motivo (B: bordó convive mal con el rojo semántico de mora; C: lectura demasiado *consumer* para el
    público administrador).
  - **Tipografía = Geist** (principal) + **Geist Mono** con `tabular-nums` para **toda** columna/cifra
    de dinero (alineación en tablas = requisito). Self-hosted, sin CDN.
  - **Acento por barrio = aprobado** con regla de sutileza: solo línea del selector + tinte leve del
    header; nunca en acciones/estados; nunca reemplaza la marca; hue en banda 230°–335° que excluye
    marca y semánticos; contraste AA. Algoritmo en doc 06 §b.5.
  - **Tokens definitivos materializados** en `packages/design-tokens/` (`tokens.ts`, `semantic.ts` con
    light+dark, `barrio-accent.ts`, `README.md`). La Fase 6C construye la UI desde ahí (el `package.json`
    y el generador de CSS vars se agregan con el scaffold del monorepo).
  - **No queda ninguna decisión visual abierta para 6C.**
- **Confirmado:** conciliación de egresos → Inc. 2 (doc 01, nota como decisión confirmada).
- **Decisión tomada — 5 ejes del barrio (doc 03 §B.1):** modelo **híbrido** — columna enum con el valor
  **vigente** (lectura caliente + validación) + tabla `barrio_atributo_vigencia` como **historial**
  (auditoría / valor a una fecha); trigger sincroniza la columna (cache derivado; la tabla de vigencias
  es la fuente de verdad).
- **Nota para 6C (doc 05):** `unidad_obligado` multi-obligado + histórico se crea en el esquema desde el
  día uno aunque la UI del MVP cargue un solo obligado (evita migración cara con datos ya cargados).

**Próximo paso sugerido:** Fase 6C — scaffold del monorepo + `packages/data` con `0001_tenancy.sql`
probado en Docker (ambos modos de `app.current_user_id()`), modelo de dominio del barrio con RLS + seed
de modo demo, y portar el motor puro de conciliación con sus tests.

---

## 2026-07-22 — Fase 6A: andamiaje de stack/infra + agentes de dominio (Claude Code)

**Qué se cerró:**
- ADR de stack e infraestructura: `docs/arquitectura/00-stack-infra.md`. Decisión: TypeScript +
  Next.js (App Router) + Zod, reusados tal cual del sistema de gas (`trazabilidad-obra-gas`);
  agnóstico de proveedor vía tres abstracciones (datos con Drizzle+RLS, auth detrás de
  `AuthProvider`, storage S3-compatible detrás de `ObjectStorage`); migraciones con `drizzle-kit`
  (SQL plano, no atado a Supabase/Prisma). Documentado qué se reusa tal cual del sistema de gas y qué
  no (llamadas directas al SDK de Supabase, RLS con `auth.uid()` directo, hacks de bundle serverless
  de Vercel — el de `outputFileTracingIncludes` para fuentes de pdfjs deja de ser necesario en Docker).
- `docker-compose.yml` + `Dockerfile.dev` + `.env.example`: Postgres + MinIO local, servicio `app`
  bajo perfil `app` (se activa recién cuando exista el Next.js real en Fase 6B).
- Tres agentes de dominio dados de alta con la estructura portable del template (persona en
  `agents/personas/`, wrapper en `agents/wrappers-claude/`, copiados a `.claude/agents/` — ya
  activos en Claude Code): `administrador-consorcios`, `legal-ph`, `contador`. `legal-ph` y
  `contador` llevan guardrails duros: solo responden con base en `knowledge/<jurisdicción-activa>/`,
  citan fuente, distinguen por figura jurídica del barrio (PH especial/conjunto inmobiliario, SA,
  asociación civil, fideicomiso), y cierran con "Validar con profesional matriculado".
- Estructura de conocimiento jurisdiccional: `knowledge/JURISDICCION-ACTIVA.md` (activa: `cordoba`) +
  `knowledge/cordoba/{nacional,provincial,municipal,jurisprudencia}/` con placeholders (**sin
  normativa real cargada todavía**) + `docs/agents/guia-carga-conocimiento.md` (qué cargar en cada
  carpeta para Córdoba y de dónde sacarlo, fuente oficial, sin transcribir texto normativo).
- `CLAUDE.md`/`AGENTS.md` sincronizados: reglas duras concretas (agnóstico de proveedor, guardrails
  de `legal-ph`/`contador`, PII/RLS multi-tenant, trazabilidad de cifras de dinero, sin secretos),
  tabla de sub-agentes con los 3 nuevos.

**Qué NO se hizo (explícitamente fuera de alcance de esta fase, es Fase 6B):**
- Diseño de producto y modelo de datos (tablas, esquema Drizzle real, roles/usuarios).
- No se scaffoldeó código de Next.js ni el monorepo (`apps/`, `packages/`) — el ADR deja la forma
  prevista pero no se creó `package.json` todavía.
- No se decidió el adapter concreto de Auth (Supabase Auth vs Cognito vs GoTrue self-hosted) ni el
  hosting final (AWS vs Vercel/Supabase vs self-hosted) — el ADR es válido para los tres, queda
  abierto hasta que el usuario lo confirme.

**A confirmar por el usuario antes de seguir (ver ADR §10):**
- Proveedor de hosting final.
- Gestor de monorepo (sugerido: pnpm workspaces, no es decisión cerrada).
- Qué fuentes de Córdoba cargar en `knowledge/` (ver `docs/agents/guia-carga-conocimiento.md`) — sin
  esto, `legal-ph` y `contador` van a responder "no tengo esa fuente cargada" ante casi todo, que es
  el comportamiento correcto del guardrail, no un bug.

**Próximo paso sugerido:** Fase 6B — diseño de producto y modelo de datos (con `administrador-
consorcios` para la operatoria, `legal-ph`/`contador` en panel para lo que dependa de figura jurídica),
recién ahí se scaffoldea `package.json`/monorepo y se activa el servicio `app` del `docker-compose.yml`.
