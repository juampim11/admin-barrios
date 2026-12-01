/**
 * De un error de Postgres a algo que le sirva a una persona — **lista de permitidos, no `e.message`**.
 *
 * ## Por qué existe este archivo
 *
 * Todo el módulo de expensas hace cumplir sus reglas en la base: `raise exception` en los triggers,
 * `check`, `unique` y FK. Eso es exactamente lo que se quería (un control que la app no puede
 * saltear), pero deja un problema propio: **el mensaje crudo no se puede mostrar**.
 *
 * Dos motivos, los dos concretos y verificables en este esquema:
 *
 * 1. **Filtra datos que la RLS no dejaba ver.** Los `raise exception` interpolan valores de filas
 *    (`'el concepto "%" no tiene valor vigente al %'`, `'el descuento puede llegar a % y el tope del
 *    operador es %'`), y un `unique_violation` trae el valor en conflicto en su `detail`. La RLS
 *    filtra el `select`; no filtra el mensaje de error (ADR-0002 §4.2).
 * 2. **No le dice a nadie qué hacer.** `new row violates row-level security policy for table
 *    "gasto_periodo"` es correcto y es inútil: el administrador ve un error y no sabe si tiene que
 *    corregir un dato, pedirle a otra persona que lo haga, o avisar que algo está roto.
 *
 * ## Cómo funciona
 *
 * Una tabla de reglas. Cada regla dice **cuándo** aplica (por nombre de constraint, por SQLSTATE, o
 * por un patrón sobre el mensaje) y **qué se muestra**: un texto escrito por nosotros y una
 * sugerencia. Los valores del error original solo salen si la regla los pide **explícitamente**, y
 * cada una de esas decisiones está justificada en su comentario. El default —cuando nada matchea— es
 * un texto genérico con un identificador de correlación.
 *
 * **El error original nunca se pierde:** viaja en `cause` del `ErrorDeNegocio` y se registra con
 * `registrarParaElLog()`. Lo que no hace es llegar a una pantalla.
 *
 * ## Dónde se aplica
 *
 * En los propios servicios de escritura, con `enBase()`. No en el llamador. Es la regla del enunciado
 * de esta tanda: *ninguna escritura puede depender de que el llamador se acuerde de algo*. Si la
 * traducción viviera en la Server Action, la primera ruta nueva —o el worker, o un script— la
 * saltearía sin que nada fallara.
 */

import { randomUUID } from "node:crypto";
import { ErrorDeNegocio, type CodigoError } from "@admin-barrios/shared/errores";
import { formatearMonto } from "@admin-barrios/shared/dinero";
import { describirErrorParaLog, limpiarParaLog } from "@admin-barrios/shared/error-para-log";

/** Lo que expone un error de `pg`. No se importa el tipo del driver: acá alcanza la forma. */
type ErrorPostgres = {
  readonly code?: string;
  readonly constraint?: string;
  readonly table?: string;
  readonly column?: string;
  readonly message?: string;
  readonly detail?: string;
};

/**
 * Busca el error del driver en la cadena de `cause`.
 *
 * Hace falta porque Drizzle puede envolver el error del driver, y una versión que hoy no envuelve
 * puede envolver mañana. Sin este recorrido, un cambio de versión de Drizzle degradaría **todas** las
 * traducciones a "desconocido" en silencio: el gate seguiría verde y las pantallas empezarían a
 * mostrar el texto genérico. Hay un test que lo cubre con el error anidado.
 */
function errorDePostgres(e: unknown): ErrorPostgres | null {
  let actual: unknown = e;
  for (let i = 0; i < 5 && actual !== null && typeof actual === "object"; i++) {
    const posible = actual as ErrorPostgres & { cause?: unknown };
    if (typeof posible.code === "string" && /^[0-9A-Z]{5}$/.test(posible.code)) return posible;
    actual = posible.cause;
  }
  return null;
}

type Regla = {
  readonly codigo: CodigoError;
  /** Nombre exacto del constraint que violó. Es la señal más precisa que da Postgres. */
  readonly constraint?: string;
  /** SQLSTATE. Se usa solo cuando no hay constraint (RLS, permisos). */
  readonly sqlstate?: string;
  /**
   * Patrón sobre el mensaje. **Solo para los `raise exception` que escribimos nosotros**, cuyo texto
   * está fijado en una migración ya aplicada y por lo tanto no cambia. Nunca sobre mensajes del
   * motor, que dependen de la versión y del idioma del servidor.
   */
  readonly patron?: RegExp;
  /**
   * El texto que ve la persona. Recibe los grupos capturados por `patron`, y cada regla decide cuáles
   * usa: **capturar no es mostrar**. Ver la justificación en cada caso.
   */
  readonly mensaje: (g: readonly string[]) => string;
  readonly sugerencia: string;
  /** Valores seguros que se adjuntan para que la UI los pueda resaltar. Mismo criterio. */
  readonly datos?: (g: readonly string[]) => Record<string, string>;
};

/**
 * El catálogo. **Cerrado**: lo que no está acá se degrada a `desconocido`.
 *
 * El orden importa: se devuelve la primera que matchea, y las reglas por `constraint` van antes que
 * las de SQLSTATE porque son más precisas (una violación de `uq_periodo_barrio` también es un `23505`).
 */
const REGLAS: readonly Regla[] = [
  // Planes de pago: la cuota del estudio y la rendición (encargo P2b, `0097`).
  {
    codigo: "sin_permiso",
    patron: /^la rendición la carga la administración del barrio/,
    mensaje: () => "La rendición la carga la administración del barrio.",
    sugerencia: "Pedíselo a quien administra el barrio.",
  },
  {
    codigo: "dato_invalido",
    constraint: "uq_plan_rendicion_ingreso_sha",
    mensaje: () => "Ese comprobante ya está cargado en otro ingreso del barrio.",
    sugerencia: "Cada transferencia o depósito se carga una sola vez, con su propio comprobante.",
  },
  {
    codigo: "dato_invalido",
    patron: /^ese PDF ya respalda otra rendición confirmada del barrio/,
    mensaje: () => "Ese PDF ya respalda otra rendición confirmada del barrio.",
    sugerencia: "Adjuntá la rendición firmada de este período.",
  },
  {
    codigo: "dato_invalido",
    patron: /^la rendición se confirma con los pagos de todas sus cuotas/,
    mensaje: () => "La rendición se confirma con los pagos de todas sus cuotas.",
    sugerencia: "Confirmala con «Confirmar la rendición».",
  },
  {
    codigo: "sin_permiso",
    patron: /^esa cuota del plan la cobra el estudio: solo se imputa por la rendición/,
    mensaje: () => "Esa cuota del plan la cobra el estudio: solo entra por la rendición.",
    sugerencia: "Imputá el pago a la expensa o a otra deuda del barrio.",
  },
  {
    codigo: "sin_permiso",
    patron: /^el pago de una rendición confirmada no se anula/,
    mensaje: () => "El pago de una rendición confirmada no se anula.",
    sugerencia: "La rendición queda como se confirmó.",
  },
  {
    codigo: "sin_permiso",
    patron: /^un pago de rendición lo registra la confirmación/,
    mensaje: () => "El pago de una rendición lo registra la confirmación de la rendición.",
    sugerencia: "Cargalo desde «Rendiciones de estudios».",
  },
  {
    codigo: "sin_permiso",
    patron: /^la rendición no existe o no es de un barrio que administres/,
    mensaje: () => "Esa rendición no existe o no es de un barrio que administres.",
    sugerencia: "Volvé a la lista de rendiciones.",
  },
  {
    codigo: "sin_permiso",
    patron: /^la rendición se confirma con «Confirmar la rendición»/,
    mensaje: () => "La rendición se confirma con «Confirmar la rendición».",
    sugerencia: "Revisá que cuadre y confirmala.",
  },
  {
    codigo: "dato_invalido",
    patron: /^ese estudio no existe o no trabaja con la administración de este barrio/,
    mensaje: () => "Ese estudio no trabaja con la administración de este barrio.",
    sugerencia: "Vinculalo primero en Estudios jurídicos.",
  },
  {
    codigo: "dato_invalido",
    patron: /^la rendición ya está confirmada/,
    mensaje: () => "La rendición ya está confirmada: no se modifica.",
    sugerencia: "Recargá la pantalla.",
  },
  {
    codigo: "dato_invalido",
    patron: /^de una rendición solo cambian el período y el PDF/,
    mensaje: () => "De una rendición solo cambian el período y el PDF.",
    sugerencia: "Recargá la pantalla.",
  },
  {
    codigo: "dato_invalido",
    patron: /^una cuota o un ingreso de la rendición no se edita/,
    mensaje: () => "Una cuota o un ingreso de la rendición no se edita: se quita y se carga de nuevo.",
    sugerencia: "Quitalo y cargalo otra vez.",
  },
  {
    codigo: "referencia_inexistente",
    patron: /^esa cuota no existe o no es de este barrio/,
    mensaje: () => "Esa cuota no existe o no es de este barrio.",
    sugerencia: "Elegí una de la lista.",
  },
  {
    codigo: "dato_invalido",
    patron: /^esa cuota no la cobra el estudio de esta rendición/,
    mensaje: () => "Esa cuota no la cobra el estudio de esta rendición.",
    sugerencia: "Elegí una cuota de un plan que cobre este estudio.",
  },
  {
    codigo: "dato_invalido",
    patron: /^esa cuota es de un plan que ya no está vigente/,
    mensaje: () => "Esa cuota es de un plan que ya no está vigente.",
    sugerencia: "Elegí una cuota de un plan vigente.",
  },
  {
    codigo: "dato_invalido",
    patron: /^esa cuota todavía no se emitió/,
    mensaje: () => "Esa cuota todavía no se emitió: se rinde desde el mes en que vence.",
    sugerencia: "Esperá a que se emita el mes de la cuota.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el importe es mayor que lo que le falta pagar a esa cuota/,
    mensaje: () => "El importe es mayor que lo que le falta pagar a esa cuota.",
    sugerencia: "Corregí el importe: si cobró parte, va como pago parcial.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el ingreso tiene que ser a la cuenta del barrio/,
    mensaje: () => "El ingreso tiene que ser a la cuenta del barrio.",
    sugerencia: "Revisá la cuenta del barrio en su configuración.",
  },
  {
    codigo: "dato_invalido",
    patron: /^la fecha del ingreso no puede ser futura/,
    mensaje: () => "La fecha del ingreso no puede ser futura.",
    sugerencia: "Corregí la fecha.",
  },
  {
    codigo: "dato_invalido",
    patron: /^un ingreso tiene fecha futura/,
    mensaje: () => "Un ingreso tiene fecha futura.",
    sugerencia: "Corregí la fecha del ingreso.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el plan tiene cuotas en una rendición en borrador/,
    mensaje: () => "El plan tiene cuotas en una rendición en borrador.",
    sugerencia: "Confirmá la rendición o quitá esas cuotas antes de declararlo caído.",
  },
  {
    codigo: "dato_invalido",
    patron: /^falta la rendición firmada por el estudio/,
    mensaje: () => "Falta la rendición firmada por el estudio (PDF).",
    sugerencia: "Adjuntá el PDF que mandó el estudio.",
  },
  {
    codigo: "dato_invalido",
    patron: /^la rendición necesita al menos una cuota y un ingreso/,
    mensaje: () => "La rendición necesita al menos una cuota y un ingreso.",
    sugerencia: "Cargá las cuotas que cobró el estudio y cómo llegó la plata.",
  },
  {
    codigo: "dato_invalido",
    patron: /^las cuotas suman ([0-9.]+) y los ingresos ([0-9.]+)/,
    mensaje: (g) => `Las cuotas suman $ ${formatearMonto(g[1] ?? "0.00")} y los ingresos $ ${formatearMonto(g[2] ?? "0.00")}.`,
    sugerencia: "Se confirma cuando las cuotas y los ingresos suman lo mismo.",
  },
  {
    codigo: "dato_invalido",
    patron: /^una cuota de la rendición no la cobra este estudio/,
    mensaje: () => "Una cuota de la rendición no la cobra este estudio.",
    sugerencia: "Quitala para confirmar.",
  },
  {
    codigo: "dato_invalido",
    patron: /^una cuota de la rendición es de un plan que ya no está vigente/,
    mensaje: () => "Una cuota de la rendición es de un plan que ya no está vigente (se cumplió o cayó).",
    sugerencia: "Quitala para confirmar.",
  },
  {
    codigo: "dato_invalido",
    patron: /^una cuota de la rendición ya no tiene ese saldo/,
    mensaje: () => "Una cuota de la rendición ya no tiene ese saldo: otra rendición la cubrió.",
    sugerencia: "Revisá el importe de esa cuota.",
  },
  {
    codigo: "dato_invalido",
    patron: /^una cuota de la rendición no es de este barrio/,
    mensaje: () => "Una cuota de la rendición no es de este barrio.",
    sugerencia: "Quitala para confirmar.",
  },
  // Planes de pago: el modelo de cláusulas y los documentos (encargo P2a-3, `0096`).
  {
    codigo: "dato_invalido",
    patron: /^el plan cambió mientras se armaba el PDF/,
    mensaje: () => "El plan cambió de estado mientras se armaba el PDF (por ejemplo, se aprobó).",
    sugerencia: "Volvé a pedir el PDF: va a salir con las cifras de ahora.",
  },
  {
    codigo: "sin_permiso",
    patron: /^el PDF del plan lo registra solo el trabajo que lo arma/,
    mensaje: () => "El PDF del plan lo registra solo el sistema, mientras lo arma.",
    sugerencia: "Pedilo con «Armar el PDF» en la ficha de la unidad.",
  },
  {
    codigo: "dato_invalido",
    patron: /^cada cláusula lleva un título/,
    mensaje: () => "Cada cláusula lleva un título (hasta 120 caracteres) y su texto (hasta 4000).",
    sugerencia: "Completá la cláusula que quedó vacía o borrala.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el estudio del modelo no trabaja con la administración/,
    mensaje: () => "Ese estudio no trabaja con la administración.",
    sugerencia: "Vinculalo primero en Estudios jurídicos.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el modelo no cambia de administración ni de estudio/,
    mensaje: () => "Un modelo no cambia de administración ni de estudio.",
    sugerencia: "Recargá la pantalla.",
  },
  {
    codigo: "dato_invalido",
    constraint: "uq_plan_modelo_general",
    mensaje: () => "La administración ya tiene su modelo general.",
    sugerencia: "Recargá la pantalla y editalo.",
  },
  {
    codigo: "dato_invalido",
    constraint: "uq_plan_modelo_estudio",
    mensaje: () => "Ese estudio ya tiene su modelo.",
    sugerencia: "Recargá la pantalla y editalo.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el plan está rechazado o retirado: no lleva documentos nuevos/,
    mensaje: () => "El plan está rechazado o retirado: no lleva documentos nuevos.",
    sugerencia: "Recargá la ficha de la unidad.",
  },
  {
    codigo: "dato_invalido",
    patron: /^no hay un modelo de cláusulas para este plan/,
    mensaje: () => "Todavía no hay un modelo de cláusulas para este plan.",
    sugerencia: "Crealo en Configuración general › Estudios jurídicos, o armá solo el anexo.",
  },
  {
    codigo: "sin_permiso",
    patron: /^no tenés permiso para armar los documentos de este plan/,
    mensaje: () => "No podés armar los documentos de este plan.",
    sugerencia: "Lo hace la administración del barrio.",
  },
  {
    codigo: "dato_invalido",
    constraint: "plan_documento_clave_chk",
    mensaje: () => "El archivo no es de este plan.",
    sugerencia: "Volvé a elegir el archivo desde la ficha de la unidad.",
  },
  {
    codigo: "dato_invalido",
    constraint: "uq_plan_documento_clave",
    mensaje: () => "Ese archivo ya está agregado al plan.",
    sugerencia: "Recargá la ficha de la unidad.",
  },
  // Planes de pago: el acta de la quita y el estudio del catálogo (encargo P2a-2, `0095`).
  {
    codigo: "dato_invalido",
    patron: /^el plan tiene quita y el barrio exige el acta para aprobarla/,
    mensaje: () => "El plan tiene una quita y el barrio exige el acta de aprobación para perdonarla.",
    sugerencia: "Cargá la referencia del acta (y el archivo, si lo tenés) y volvé a aprobarlo.",
  },
  {
    codigo: "dato_invalido",
    patron: /^(el acta adjunta no es una que se haya subido para este barrio|el acta necesita su referencia)/,
    mensaje: () => "El acta no está completa: falta su referencia o el archivo no es de este barrio.",
    sugerencia: "Escribí el número y la fecha del acta y volvé a subir el archivo.",
  },
  {
    codigo: "dato_invalido",
    constraint: "plan_pago_acta_adjunto_chk",
    mensaje: () => "El archivo del acta no es de este barrio.",
    sugerencia: "Volvé a subir el acta desde esta pantalla.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el acta se carga en un plan a medida pendiente/,
    mensaje: () => "El acta se carga en un plan a medida que todavía está pendiente.",
    sugerencia: "Recargá la ficha de la unidad.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el estudio del plan no trabaja con la administración/,
    mensaje: () => "Ese estudio no trabaja con la administración.",
    sugerencia: "Elegí otro o vinculalo en Estudios jurídicos.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el estudio del plan no trabaja en uno de sus barrios/,
    mensaje: () => "El estudio del plan no trabaja en alguno de los barrios elegidos.",
    sugerencia: "Sacá ese barrio del plan, o agregá el estudio al barrio en Estudios jurídicos.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el estudio está en un plan del catálogo de este barrio/,
    mensaje: () => "Ese estudio está en un plan del catálogo de este barrio.",
    sugerencia: "Primero cambiá el estudio de ese plan, o dalo de baja, en Planes de pago.",
  },
  // Planes de pago (encargo P1, `0093`). Los textos de los triggers no llevan datos.
  {
    codigo: "sin_permiso",
    patron: /^(ese pago|esa imputación) cubrió deuda que está en un plan vigente/,
    mensaje: () => "Lo que querés anular cubrió deuda que está en un plan de pagos vigente o cumplido.",
    sugerencia: "Mientras el plan siga, no se anula. Si el plan no se cumple, se declara caído.",
  },
  {
    codigo: "sin_permiso",
    patron: /^el pago de un plan no se anula/,
    mensaje: () => "El pago de un plan de pagos no se anula.",
    sugerencia: "Si el plan no se cumple, se declara caído.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el plan cae con (\d+) cuotas impagas vencidas: hay (\d+)/,
    mensaje: (g) => `El plan cae con ${g[1] ?? ""} cuotas impagas vencidas, y tiene ${g[2] ?? ""}.`,
    sugerencia: "Esperá a que se cumpla la condición o registrá la gestión.",
  },
  {
    codigo: "dato_invalido",
    patron: /^(la deuda incluida tiene mora registrada después de la fecha de firma|el pago de la firma .* no es la deuda incluida)/,
    mensaje: () => "La deuda del plan cambió desde que se calculó.",
    sugerencia: "Volvé a armar el plan con la deuda de hoy.",
  },
  {
    codigo: "dato_invalido",
    patron: /^la unidad tiene pagos posteriores a la fecha de firma/,
    mensaje: () => "La unidad tiene pagos posteriores a esa fecha de firma.",
    sugerencia: "Firmá el plan con la fecha de hoy.",
  },
  {
    codigo: "dato_invalido",
    patron: /^las cuotas vencen después de la firma/,
    mensaje: () => "Una cuota vence antes de la firma o el mismo día.",
    sugerencia: "Corregí el cronograma: las cuotas vencen después de la firma.",
  },
  {
    codigo: "sin_permiso",
    patron: /^(el pago de un plan lo imputa solo su plan|el pago de un plan se imputa entero|la caída de (este plan ya se cerró|un plan se hace entera))/,
    mensaje: () => "El pago de un plan lo maneja solo el plan.",
    sugerencia: "Se firma o se declara caído desde el plan, no a mano.",
  },
  // F4 tramo 1 (`0098`): el orden de imputación entre la cuota del plan y la expensa.
  {
    codigo: "dato_invalido",
    patron: /^el orden de imputación lo elige quien registra un pago a mano/,
    mensaje: () => "Qué se paga primero lo elige quien registra un pago a mano.",
    sugerencia: "Un pago que entra por el extracto o una importación se imputa la más vieja primero y queda para revisar.",
  },
  {
    codigo: "sin_permiso",
    patron: /^la marca «para revisar» la pone la imputación automática/,
    mensaje: () => "La marca «Para revisar» la pone el sistema al imputar.",
    sugerencia: "No se cambia a mano.",
  },
  {
    codigo: "referencia_inexistente",
    patron: /^las reglas generales de los planes son de una administración/,
    mensaje: () => "Las reglas generales de los planes son de una administración.",
    sugerencia: "Elegí la administración en Configuración general y volvé a intentar.",
  },
  {
    codigo: "dato_invalido",
    patron: /^la deuda cambió desde que se armó el plan/,
    mensaje: () => "La deuda cambió desde que se armó el plan.",
    sugerencia: "Volvé a armar las cuotas con la deuda de hoy.",
  },
  // Mora y estudios jurídicos (encargo E-a, `0091`). Los textos de los triggers no llevan datos.
  {
    codigo: "unidad_ya_derivada",
    constraint: "uq_derivacion_vigente",
    mensaje: () => "Alguna de las unidades ya está derivada a un estudio.",
    sugerencia: "Recargá la lista: puede que otra persona la haya derivado recién.",
  },
  // F4 tramo 4: los planes que ya no están en el estado de la acción (antes caían en el genérico).
  {
    codigo: "dato_invalido",
    patron: /^solo un plan vigente se declara caído/,
    mensaje: () => "El plan ya no está vigente: no se declara caído.",
    sugerencia: "Recargá la ficha: puede que se haya cumplido o que ya haya caído.",
  },
  {
    codigo: "dato_invalido",
    patron: /^solo un plan pendiente se rechaza o se retira/,
    mensaje: () => "El plan ya no está pendiente: no se rechaza ni se retira.",
    sugerencia: "Recargá la ficha: puede que ya se haya aprobado, rechazado o retirado.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el plan ya no está pendiente: se firma una sola vez/,
    mensaje: () => "El plan ya no está pendiente: se aprueba una sola vez.",
    sugerencia: "Recargá la ficha: puede que ya se haya aprobado o cerrado.",
  },
  // F4 tramo 3 (`0100`): anular una rendición y los cuatro ojos.
  {
    codigo: "dato_invalido",
    patron: /^la rendición ya está anulada/,
    mensaje: () => "La rendición ya está anulada.",
    sugerencia: "Una anulación no se repite ni se deshace.",
  },
  {
    codigo: "dato_invalido",
    patron: /^la rendición está anulada: no se modifica/,
    mensaje: () => "La rendición está anulada: no se modifica.",
    sugerencia: "Si hace falta, cargá una rendición nueva.",
  },
  {
    codigo: "dato_invalido",
    patron: /^(la rendición está en borrador: se corrige sin anularla|una rendición en borrador no se anula)/,
    mensaje: () => "La rendición está en borrador: se corrige sin anularla.",
    sugerencia: "Quitá o agregá cuotas e ingresos antes de confirmarla.",
  },
  {
    codigo: "dato_invalido",
    patron: /^la anulación de una rendición necesita un motivo/,
    mensaje: () => "Contá por qué se anula la rendición.",
    sugerencia: "El motivo queda con la rendición, a la vista de quien la abra.",
  },
  {
    codigo: "dato_invalido",
    patron: /^la rendición cumplió un plan de una unidad que ya tiene otro plan abierto/,
    mensaje: () => "La rendición cumplió un plan de una unidad que ya tiene otro plan abierto.",
    sugerencia: "Resolvé ese plan (aprobalo, rechazalo o retiralo) antes de anular la rendición.",
  },
  {
    codigo: "dato_invalido",
    patron: /^la deuda que cubrió la rendición está ahora en otro plan vigente o cumplido/,
    mensaje: () => "La deuda que cubrió la rendición está ahora en otro plan vigente o cumplido: no se anula.",
    sugerencia: "Anularla reabriría deuda que ese plan ya canceló. Si hace falta corregirla, hablalo con quien administra los planes.",
  },
  {
    codigo: "sin_permiso",
    patron: /^la confirma otra persona de la administración/,
    mensaje: () => "La confirma otra persona de la administración.",
    sugerencia: "El barrio pide que la rendición la confirme alguien distinto de quien la cargó.",
  },
  // F4 tramo 2 (`0099`): controles de planes y rendiciones.
  {
    codigo: "plan_abierto_ya_existe",
    constraint: "uq_plan_pago_abierto_por_unidad",
    mensaje: () => "La unidad ya tiene un plan abierto: aprobalo, rechazalo o retiralo antes de armar otro.",
    sugerencia: "Está en la ficha de la unidad, pestaña «Plan de pagos».",
  },
  {
    codigo: "derivacion_con_plan_abierto",
    patron: /^la unidad tiene un plan de pagos abierto: no se deriva mientras siga/,
    mensaje: () => "La unidad tiene un plan de pagos abierto: no se deriva mientras siga.",
    sugerencia: "Si el plan cae o se retira, la unidad vuelve a la lista para derivar.",
  },
  {
    codigo: "cuota_en_otra_rendicion",
    patron: /^esa cuota ya está en otra rendición en borrador/,
    mensaje: () => "Esa cuota ya está en otra rendición en borrador.",
    sugerencia: "Terminá aquella rendición o sacá la cuota de ahí antes de cargarla en esta.",
  },
  {
    codigo: "cuota_en_otra_rendicion",
    patron: /^esa cuota ya quedó paga por otra rendición/,
    mensaje: () => "Esa cuota ya quedó paga por otra rendición.",
    sugerencia: "No le falta nada: no se vuelve a rendir.",
  },
  {
    codigo: "estudio_ya_existe",
    constraint: "uq_estudio_juridico_cuit",
    mensaje: () => "Ya hay un estudio con ese CUIT en el sistema.",
    sugerencia: "Buscalo por su CUIT en «Agregar un estudio» y vinculalo: no hace falta crearlo de nuevo.",
  },
  {
    codigo: "dato_invalido",
    constraint: "uq_estudio_barrio_por_defecto",
    mensaje: () => "Este barrio ya tiene un estudio por defecto.",
    sugerencia: "Recargá la pantalla y volvé a elegir el de por defecto.",
  },
  {
    codigo: "estudio_fuera_del_barrio",
    patron: /^el estudio no (trabaja en este barrio|está vinculado con la administración de este barrio)/,
    mensaje: () => "Ese estudio no trabaja en el barrio de la unidad.",
    sugerencia: "Elegí uno de los estudios del barrio, o sumalo en Configuración del barrio › Mora y estudios.",
  },
  {
    codigo: "estudio_con_derivaciones",
    patron: /^el estudio tiene unidades derivadas/,
    mensaje: () => "El estudio tiene unidades derivadas.",
    sugerencia: "Primero retirá esas unidades o pasalas a otro estudio.",
  },
  {
    codigo: "derivacion_ya_retirada",
    patron: /^la derivación ya se retiró/,
    mensaje: () => "Esa derivación ya se retiró.",
    sugerencia: "Recargá la pantalla.",
  },
  // ── Período ─────────────────────────────────────────────────────────────────────────────────
  {
    codigo: "periodo_ya_existe",
    constraint: "uq_periodo_barrio",
    // No se muestra el `detail` del unique, que trae el par (barrio_id, periodo) en crudo. El período
    // lo acaba de tipear la persona: no hace falta devolvérselo desde la base.
    mensaje: () => "Este barrio ya tiene un período con ese mes.",
    sugerencia: "Abrí el período que ya existe, o elegí otro mes.",
  },
  {
    codigo: "periodo_no_editable",
    // `app.periodo_editable` (migración 0013 §1). El estado sí se muestra: es del período que la
    // persona está mirando y que ya puede leer, y sin él el mensaje no explica nada.
    patron: /^el período ya está (\w+)\s*: no se edita/,
    mensaje: (g) => `El período ya está ${g[1] ?? "emitido"}: no se puede modificar.`,
    sugerencia:
      "Un período emitido no se corrige: la diferencia se registra en el período siguiente. " +
      "Si todavía no se distribuyó y hay un error grave, hablalo con quien administra el barrio.",
    datos: (g) => ({ estado: g[1] ?? "" }),
  },
  {
    codigo: "periodo_no_editable",
    // Falla cerrado de `app.periodo_editable`: no pudo determinar el período o el período no existe.
    // No se muestra el uuid: no aporta nada a quien mira la pantalla y sí al log.
    patron: /^(no se pudo determinar el período de la fila|el período .* no existe): se rechaza por seguridad/,
    mensaje: () => "No se pudo verificar a qué período pertenece este dato, así que no se guardó.",
    sugerencia: "Recargá la pantalla y volvé a intentar. Si sigue pasando, es un problema del sistema.",
  },
  {
    codigo: "transicion_invalida",
    patron: /^transición de estado inválida: (\w+) → (\w+)/,
    mensaje: (g) => `Un período ${g[1] ?? ""} no puede pasar a ${g[2] ?? ""}.`,
    sugerencia: "Recargá la pantalla: el período ya cambió de estado, probablemente desde otra sesión.",
  },
  {
    codigo: "coeficientes_sin_cerrar",
    patron: /^la versión de coeficientes del período no está cerrada/,
    mensaje: () => "La versión de coeficientes del barrio todavía está abierta.",
    sugerencia:
      "Hay que cerrar la versión de coeficientes antes de emitir: mientras esté abierta, los " +
      "porcentajes pueden cambiar y las boletas dejarían de poder rehacerse.",
  },
  {
    codigo: "sin_coeficientes",
    patron: /^el período no tiene versión de coeficientes/,
    mensaje: () => "El período no tiene una versión de coeficientes asignada.",
    sugerencia: "Generá el borrador antes de emitir: ahí se fija contra qué versión se liquidó.",
  },
  {
    codigo: "periodo_no_cuadra",
    // Las cifras SÍ se muestran: son agregados del período que se está emitiendo, y quien emite ya
    // tiene rol de gestión sobre ese barrio (`ROLES_QUE_EMITEN`), o sea que puede leer los gastos y
    // las liquidaciones de las que salen. Sin los números, "no cuadra" no se puede investigar.
    patron: /^el período no cuadra \(modelo (\w+)\): esperado ([\d.-]+) y repartido ([\d.-]+) \(diferencia ([\d.-]+)\)/,
    mensaje: (g) =>
      `El período no cuadra: hay $ ${g[2] ?? "?"} para repartir y las boletas suman $ ${g[3] ?? "?"} ` +
      `(diferencia de $ ${g[4] ?? "?"}).`,
    sugerencia:
      "Volvé a generar el borrador. Si la diferencia sigue, es que se cargó o se borró un gasto " +
      "después de generarlo.",
    datos: (g) => ({ esperado: g[2] ?? "", repartido: g[3] ?? "", diferencia: g[4] ?? "" }),
  },
  // Antes de la regla genérica de «no cuadra»: estos dos tienen una salida concreta (encargo 16b).
  {
    codigo: "borrador_desactualizado",
    patron: /^el período no cuadra: hay (\d+) conceptos marcados como aplicados solos que el catálogo no aplica solos/,
    mensaje: () => "Un concepto que se aplicaba solo cambió después de calcular el mes.",
    sugerencia: "Volvé a calcular el mes para que salga con el catálogo de ahora, y después emití.",
  },
  {
    codigo: "borrador_desactualizado",
    patron: /^el período no cuadra: hay (\d+) renglones de planilla cuya cantidad no es la suma de sus usos/,
    mensaje: () => "Hay usos de planilla que no coinciden con lo cargado en la boleta.",
    sugerencia: "Anulá ese renglón en «Conceptos del mes» y volvé a subir la planilla.",
  },
  {
    codigo: "periodo_no_cuadra",
    patron: /^el período no cuadra: (.+)$/,
    // ⚠ **ESTA REGLA ES UN PASO DIRECTO: muestra lo que sea que la función interpole**, incluidos
    // importes. Hoy son agregados del período que se está emitiendo —cargos contra aplicaciones,
    // cuotas fijas contra su versión, subtotales contra sus líneas— y quien emite tiene rol de
    // gestión sobre ese barrio, así que ya los puede leer. Por eso está bien HOY.
    //
    // Lo que hay que saber antes de tocar `app.validar_emision`: **agregar un `raise exception` con
    // el prefijo "el período no cuadra:" es modificar el canal de errores de la aplicación.** Si ese
    // mensaje nuevo interpola algo que no sea un agregado del propio período —el nombre de un
    // obligado, el detalle de un cargo, un dato de otra tabla— sale a la pantalla sin que nadie lo
    // revise. En ese caso hay que escribirle su propia regla ARRIBA de esta.
    mensaje: (g) => `El período no cuadra: ${g[1] ?? ""}`,
    sugerencia: "Volvé a generar el borrador y revisá la grilla antes de emitir.",
  },
  {
    // `app.validar_aplicaciones` (0017 §8) — la tercera capa anti-adulteración. Dispara cuando
    // alguien logró meter un importe infiel en `concepto_boleta_unidad`: es el evento más grave que
    // este módulo puede detectar, y caía a "No se pudo completar la operación." Sale con nombre.
    codigo: "periodo_no_cuadra",
    patron: /^hay (\d+) descuentos calculados sobre una base que no es la de su liquidación/,
    mensaje: (g) =>
      `Hay ${g[1] ?? "?"} descuentos calculados sobre una base que no es la de la boleta de esa unidad.`,
    sugerencia:
      "Volvé a generar el borrador: el importe de un descuento lo calcula el sistema contra la propia " +
      "liquidación. Si después de regenerar sigue apareciendo, avisá con el código de referencia: " +
      "significa que esas filas se escribieron por fuera del sistema.",
  },
  {
    codigo: "periodo_no_cuadra",
    patron: /^hay (\d+) aplicaciones cuyo importe no coincide con el valor aprobado del catálogo/,
    mensaje: (g) =>
      `Hay ${g[1] ?? "?"} cargos o descuentos cuyo importe no coincide con el valor aprobado del catálogo.`,
    sugerencia:
      "El período no se emite así. Anulá esas aplicaciones y volvé a cargarlas. Si vuelve a pasar, " +
      "avisá con el código de referencia.",
  },
  // ── Activación del barrio y deuda anterior (encargo 17, `0086`–`0087`) ──────────────────────────
  {
    codigo: "periodo_incompleto",
    patron: /^el barrio todavía no está activado: no se puede emitir/,
    mensaje: () => "El barrio todavía no está activado: no se puede emitir.",
    sugerencia: "Terminá los pasos de «Activar el barrio» en el Tablero (padrón, conceptos y deuda anterior) y activalo.",
  },
  {
    codigo: "sin_permiso",
    patron: /^(la deuda anterior la carga la administración|el barrio lo activa su administración|la deuda anterior (a la activación|del barrio) se (carga|reemplaza)|un saldo a favor de la activación entra)/,
    mensaje: () => "Activar el barrio y cargar su deuda anterior es de la administración del barrio.",
    sugerencia: "Pedíselo a quien administra el barrio. La deuda anterior entra solo con la planilla de deuda.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el barrio ya emitió su primer mes/,
    mensaje: () => "El barrio ya emitió su primer mes: la deuda anterior no se reemplaza con otra planilla.",
    sugerencia:
      "Se corrige con un ajuste que queda registrado. Hoy se hace desde «Conceptos del mes» → «Aplicar un concepto», en el mes " +
      "siguiente: un cargo si faltó deuda, un descuento si sobró, con el motivo.",
  },
  {
    codigo: "dato_invalido",
    patron: /^la deuda anterior ya tiene cobros registrados/,
    mensaje: () => "La deuda anterior ya tiene cobros registrados: no se reemplaza con otra planilla.",
    sugerencia:
      "Se corrige con un ajuste que queda registrado. Hoy se hace desde «Conceptos del mes» → «Aplicar un concepto», en el mes " +
      "siguiente: un cargo si faltó deuda, un descuento si sobró, con el motivo.",
  },
  {
    codigo: "dato_invalido",
    patron: /^la tasa para la deuda anterior no es la vigente del barrio/,
    mensaje: () => "Elegiste para la deuda anterior una tasa distinta de la vigente del barrio: falta el motivo.",
    sugerencia: "Escribí por qué se usa otra tasa. Queda guardado con la activación.",
    datos: () => ({ campo: "motivo" }),
  },
  {
    codigo: "dato_invalido",
    patron: /^el barrio todavía no está activado: no se registran cobros/,
    mensaje: () => "El barrio todavía no está activado: no se registran cobros hasta activarlo.",
    sugerencia: "Terminá «Activar el barrio» en el Tablero. Recién ahí la deuda anterior tiene su tasa y los cobros se imputan bien.",
  },
  {
    codigo: "sin_permiso",
    patron: /^anular un saldo a favor de la activación es de la administración/,
    mensaje: () => "Anular un saldo a favor de la activación es de la administración del barrio.",
    sugerencia: "Pedíselo a quien administra el barrio: ese saldo no se puede volver a cargar a mano.",
  },
  {
    codigo: "dato_invalido",
    patron: /^este barrio ya operaba antes de la activación/,
    mensaje: () => "Este barrio ya operaba en el sistema: no trae deuda anterior por planilla.",
    sugerencia: "La deuda de un barrio que ya emite está en su cuenta corriente. Si falta algo, se corrige con un ajuste registrado.",
  },
  {
    codigo: "dato_invalido",
    patron: /^falta la deuda anterior/,
    mensaje: () => "Falta resolver la deuda anterior del barrio.",
    sugerencia: "Subí la planilla de deuda o indicá que el barrio no trae deuda, y después activalo.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el barrio no tiene (primer mes a devengar|unidades en el padrón)/,
    mensaje: (g) =>
      g[1] === "primer mes a devengar"
        ? "El barrio no tiene cargado el primer mes que va a devengar."
        : "El barrio no tiene unidades en el padrón.",
    sugerencia: "Completá ese paso de «Activar el barrio» y volvé a intentar.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el barrio ya está activado/,
    mensaje: () => "El barrio ya está activado: la activación no se cambia.",
    sugerencia: "Recargá el tablero.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el primer mes a devengar no puede ser anterior a la deuda que ya se cargó/,
    mensaje: () => "El primer mes a devengar no puede quedar adentro de la deuda anterior que ya se cargó.",
    sugerencia: "Volvé a subir la planilla de deuda sin los meses que ahora va a devengar el sistema, y después cambiá el primer mes.",
  },
  {
    codigo: "dato_invalido",
    patron: /^la deuda anterior (tiene|nombra|trae|se carga como)|^la planilla de deuda tiene más de/,
    mensaje: () => "La planilla de deuda tiene datos que no se pudieron cargar: no entró ningún renglón.",
    sugerencia: "Volvé a subirla y revisá la vista previa. Si sigue pasando, avisá con el código de referencia.",
  },
  {
    codigo: "periodo_incompleto",
    patron: /^el período liquida por cuota fija pero no tiene una versión de cuota asignada/,
    mensaje: () => "El período cobra cuota fija y no tiene asignada una versión de cuotas.",
    sugerencia: "Generá el borrador antes de emitir: ahí se fija contra qué versión de cuotas se liquidó.",
  },
  {
    codigo: "periodo_no_encontrado",
    // `app.resolver_aplicaciones` con un período inexistente. No se muestra el uuid: no le dice nada
    // a quien mira la pantalla y sí queda en el log.
    patron: /^el período \S+ no existe$/,
    mensaje: () => "El período no existe o no tenés acceso.",
    sugerencia: "Volvé al listado de períodos del barrio y entrá de nuevo.",
  },
  {
    codigo: "transicion_invalida",
    patron: /^un período nace en borrador/,
    mensaje: () => "Un período se crea en borrador: emitir es un paso posterior, no un estado inicial.",
    sugerencia: "Creá el período, cargale los gastos, generá el borrador y recién ahí emitilo.",
  },
  {
    codigo: "periodo_incompleto",
    patron: /^faltan liquidaciones: (\d+) unidades activas y (\d+) liquidaciones/,
    mensaje: (g) =>
      `Faltan boletas: el barrio tiene ${g[1] ?? "?"} unidades activas y hay ${g[2] ?? "?"} boletas generadas.`,
    sugerencia:
      "Volvé a generar el borrador. Si la diferencia sigue, hay unidades sin coeficiente en la " +
      "versión con la que se liquidó, o se dio de alta una unidad después de generar.",
    datos: (g) => ({ unidades: g[1] ?? "", liquidaciones: g[2] ?? "" }),
  },
  {
    codigo: "periodo_incompleto",
    patron: /^faltan (\d+) cuotas fijas/,
    mensaje: (g) => `Hay ${g[1] ?? "?"} unidades activas sin cuota fija asignada.`,
    sugerencia: "Cargá la cuota de esas unidades en la versión vigente y volvé a generar el borrador.",
  },
  {
    codigo: "periodo_incompleto",
    patron: /^hay (\d+) conceptos aplicados sin resolver/,
    mensaje: (g) => `Hay ${g[1] ?? "?"} cargos o descuentos aplicados a los que no se les calculó el importe.`,
    sugerencia: "Volvé a generar el borrador: el importe de un cargo lo calcula el sistema al generarlo.",
  },
  {
    codigo: "neto_negativo",
    patron: /^hay unidades cuyo neto del período quedaría negativo/,
    mensaje: () => "Hay unidades cuya boleta quedaría en negativo.",
    sugerencia:
      "Una boleta negativa no es un descuento: es una nota de crédito, que es otro documento. " +
      "Revisá los descuentos aplicados a esas unidades.",
  },

  // ── Cargos y descuentos ─────────────────────────────────────────────────────────────────────
  {
    codigo: "concepto_no_encontrado",
    patron: /^el concepto de boleta no existe/,
    mensaje: () => "Ese concepto no existe o no es de este barrio.",
    sugerencia: "Recargá la lista de conceptos y elegí uno de nuevo.",
  },
  {
    codigo: "concepto_sin_valor_vigente",
    // El nombre del concepto se muestra: es del catálogo del barrio sobre el que la persona está
    // trabajando y que acaba de elegir de una lista que ya leyó bajo RLS. La fecha también es suya.
    patron: /^el concepto "(.+)" no tiene valor vigente al (\d{4}-\d{2}-\d{2})/,
    mensaje: (g) => `El concepto “${g[1] ?? ""}” no tiene un valor cargado al ${g[2] ?? ""}.`,
    sugerencia:
      "Cargá el valor vigente del concepto para esa fecha antes de aplicarlo. El importe sale del " +
      "catálogo, no de esta pantalla.",
    datos: (g) => ({ concepto: g[1] ?? "", fecha: g[2] ?? "" }),
  },
  {
    codigo: "concepto_requiere_admin",
    patron: /^el concepto "(.+)" solo lo puede aplicar un administrador del barrio/,
    mensaje: (g) => `El concepto “${g[1] ?? ""}” solo lo puede aplicar un administrador del barrio.`,
    sugerencia: "Pedile a quien administra el barrio que lo aplique.",
    datos: (g) => ({ concepto: g[1] ?? "" }),
  },
  {
    codigo: "sin_limite_de_aplicacion",
    patron: /^el barrio no tiene límite de aplicación vigente/,
    mensaje: () => "El barrio no tiene definido hasta qué monto puede aplicar descuentos un operador.",
    sugerencia:
      "Hasta que quien administra el barrio cargue ese límite, los descuentos los tiene que aplicar " +
      "un administrador. Es a propósito: sin techo definido, no hay techo.",
  },
  {
    codigo: "tope_operador",
    // Los dos montos se muestran: el del descuento lo acaba de elegir la persona y el tope es una
    // política del barrio en el que trabaja. Sin los números el mensaje no dice qué pedir.
    patron: /^el descuento puede llegar a (.+) y el tope del operador es ([\d.]+)/,
    mensaje: (g) => `Ese descuento puede llegar a $ ${g[1] ?? "?"} y tu tope es $ ${g[2] ?? "?"}.`,
    sugerencia: "Lo tiene que aplicar un administrador del barrio.",
    datos: (g) => ({ maximo: g[1] ?? "", tope: g[2] ?? "" }),
  },
  {
    codigo: "tope_operador",
    // Anclada como todas las demás. Sin el `^` era la única regla que podía matchear en el medio de
    // un mensaje escrito para otra cosa — no filtraba (no usa grupos), pero sí podía robarle el
    // match a una regla posterior más específica.
    patron: /^el porcentaje .* supera el máximo del operador/,
    mensaje: () => "El porcentaje de ese descuento supera el máximo que podés aplicar.",
    sugerencia: "Lo tiene que aplicar un administrador del barrio.",
  },
  {
    codigo: "tope_operador",
    patron: /^los descuentos de esta unidad en el período ya suman hasta ([\d.]+) y el tope del operador es ([\d.]+)/,
    mensaje: (g) =>
      `Los descuentos de esa unidad en el período ya suman hasta $ ${g[1] ?? "?"} y tu tope es $ ${g[2] ?? "?"}.`,
    sugerencia:
      "El tope es por unidad y por período, no por descuento: partirlo en varios conceptos chicos no " +
      "lo evade. Lo tiene que aplicar un administrador del barrio.",
    datos: (g) => ({ acumulado: g[1] ?? "", tope: g[2] ?? "" }),
  },
  // ── Importe a cargar cada vez, planilla de usos y grupos (encargo 16b, `0083`/`0084`) ───────
  {
    codigo: "sin_limite_de_aplicacion",
    patron: /^el barrio no tiene límite de importe libre vigente/,
    mensaje: () => "El barrio no tiene definido hasta qué importe puede cargar a mano un operador.",
    sugerencia: "Hasta que quien administra el barrio cargue ese límite, los importes a mano los carga un administrador.",
  },
  {
    codigo: "tope_operador",
    patron: /^el importe de ([\d.]+) \(con lo ya cargado a esta unidad en el período, ([\d.]+)\) supera el límite de importe libre del operador \(([\d.]+)\)/,
    mensaje: (g) => `Ese importe, con lo ya cargado a la unidad en el mes, suma $ ${g[2] ?? "?"} y tu límite para importes a mano es $ ${g[3] ?? "?"}.`,
    sugerencia: "Pedile a un administrador del barrio que lo cargue.",
    datos: (g) => ({ acumulado: g[2] ?? "", tope: g[3] ?? "" }),
  },
  {
    codigo: "dato_invalido",
    patron: /^el concepto "(.+)" lleva el importe a cargar cada vez/,
    mensaje: (g) => `«${g[1] ?? "Ese concepto"}» lleva el importe a cargar cada vez: escribí un importe mayor que cero.`,
    sugerencia: "Completá el importe.",
  },
  {
    codigo: "dato_invalido",
    patron: /^de un grupo de unidades solo se cambia el nombre|^un miembro de un grupo no se edita/,
    mensaje: () => "De un grupo se cambia el nombre y sus unidades, nada más.",
    sugerencia: "Recargá la pantalla y volvé a intentar.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el detalle de usos es de una aplicación que vino de una planilla|^la aplicación del uso no existe/,
    mensaje: () => "Ese uso no corresponde a una carga por planilla de este barrio.",
    sugerencia: "Recargá la pantalla y volvé a subir la planilla.",
  },
  // ── Cargos: tope del operador y confirmación por monto inusual (migración 0025) ─────────────
  //
  // Los dos primeros son AUTORIZACIÓN (`tope_operador` / `sin_limite_de_aplicacion`): no hay nada que
  // reintentar, lo tiene que aplicar un administrador. Los tres siguientes son otra cosa y por eso
  // tienen código propio (`cargo_requiere_confirmacion`): el cargo es válido y quien lo aplica puede
  // seguir, pero tiene que decir que sí a un importe que el sistema encontró raro.
  {
    codigo: "sin_limite_de_aplicacion",
    patron: /^el barrio no tiene tope de cargos vigente/,
    mensaje: () => "El barrio no tiene definido hasta qué monto puede aplicar cargos un operador.",
    sugerencia:
      "Hasta que quien administra el barrio cargue ese tope, los cargos los tiene que aplicar un " +
      "administrador. Es a propósito: sin techo definido, no hay techo.",
  },
  {
    codigo: "tope_operador",
    // Las dos cifras se muestran: el importe sale del precio del catálogo que la persona acaba de
    // elegir (por la cantidad que tipeó) y el tope es una política del barrio en el que trabaja.
    patron: /^el cargo de ([\d.]+) supera el tope de cargos del operador \(([\d.]+)\)/,
    mensaje: (g) => `Ese cargo es de $ ${g[1] ?? "?"} y tu tope por cargo es $ ${g[2] ?? "?"}.`,
    sugerencia: "Lo tiene que aplicar un administrador del barrio.",
    datos: (g) => ({ importe: g[1] ?? "", tope: g[2] ?? "" }),
  },
  {
    codigo: "tope_operador",
    patron: /^los cargos de esta unidad en el período ya suman ([\d.]+) y el tope de cargos del operador es ([\d.]+)/,
    mensaje: (g) =>
      `Los cargos de esa unidad en el período sumarían $ ${g[1] ?? "?"} y tu tope es $ ${g[2] ?? "?"}.`,
    sugerencia:
      "El tope es por unidad y por período, no por cargo: partirlo en varios chicos no lo evade. " +
      "Lo tiene que aplicar un administrador del barrio.",
    datos: (g) => ({ acumulado: g[1] ?? "", tope: g[2] ?? "" }),
  },
  {
    // El caso que el usuario pidió que se viera con la cifra concreta: "este cargo es 31 veces la
    // expensa de esta unidad". El múltiplo, el importe y la expensa se muestran los tres — sin ellos
    // el mensaje sería "confirmá", que es exactamente el cartel que no se quería. Los tres son datos
    // que quien aplica ya puede leer: el importe lo acaba de armar, y la expensa de esa unidad está
    // en su propia boleta, que un rol de gestión del barrio ve bajo RLS.
    codigo: "cargo_requiere_confirmacion",
    patron: /^este cargo es ([\d.]+) veces la expensa de esta unidad \(([\d.]+) contra ([\d.]+)\)/,
    mensaje: (g) =>
      `Ese cargo es ${g[1] ?? "?"} veces la expensa de esa unidad: $ ${g[2] ?? "?"} contra $ ${g[3] ?? "?"}.`,
    sugerencia:
      "Si el importe es el correcto, confirmalo y se aplica. Si no, revisá la cantidad y el precio " +
      "del concepto: un cero de más es el error más común de esta pantalla.",
    datos: (g) => ({ multiplo: g[1] ?? "", importe: g[2] ?? "", expensa: g[3] ?? "" }),
  },
  {
    codigo: "cargo_requiere_confirmacion",
    patron: /^los cargos de esta unidad en el período suman ([\d.]+) veces su expensa \(([\d.]+) contra ([\d.]+)\)/,
    mensaje: (g) =>
      `Con este, los cargos de esa unidad en el período suman ${g[1] ?? "?"} veces su expensa: ` +
      `$ ${g[2] ?? "?"} contra $ ${g[3] ?? "?"}.`,
    sugerencia:
      "Mirá la lista de cargos de esa unidad antes de confirmar: puede haber uno cargado dos veces. " +
      "Si está todo bien, confirmalo y se aplica.",
    datos: (g) => ({ multiplo: g[1] ?? "", acumulado: g[2] ?? "", expensa: g[3] ?? "" }),
  },
  {
    // La unidad todavía no tiene ninguna boleta contra la cual comparar. **No se falla abierto**: se
    // pide confirmación igual, contra la única referencia que el barrio declaró (su tope de cargos) o
    // contra ninguna, que es el caso del barrio recién dado de alta.
    codigo: "cargo_requiere_confirmacion",
    patron:
      /^esta unidad todavía no tiene ninguna boleta contra la cual comparar y los cargos del período suman ([\d.]+) \(referencia del barrio: ([\d.]+|ninguna)\)/,
    mensaje: (g) =>
      g[2] === "ninguna"
        ? `Esa unidad todavía no tiene ninguna boleta y el barrio no tiene tope de cargos cargado: ` +
          `no hay con qué comparar estos $ ${g[1] ?? "?"}.`
        : `Esa unidad todavía no tiene ninguna boleta para comparar, y los cargos del período suman ` +
          `$ ${g[1] ?? "?"} (el barrio considera de rutina hasta $ ${g[2] ?? "?"}).`,
    sugerencia:
      "Es el primer período de esa unidad: el sistema no tiene una expensa anterior contra la cual " +
      "medir. Revisá el importe y confirmalo para aplicarlo.",
    datos: (g) => ({ acumulado: g[1] ?? "", referencia: g[2] ?? "" }),
  },
  {
    codigo: "dato_invalido",
    // Inalcanzable hoy (`cbu_parametro_chk` garantiza el parámetro de cada método). Tiene mensaje
    // propio para el día que se agregue un método nuevo: el modo de falla es "no se aplica", y quien
    // lo vea tiene que entender por qué en vez de recibir un código de soporte.
    patron: /^no se puede determinar el importe de este cargo/,
    mensaje: () => "No se pudo determinar cuánto cuesta ese cargo, así que no se aplicó.",
    sugerencia: "Revisá el valor cargado en el concepto. Si está bien, avisá con el código de referencia.",
  },
  {
    codigo: "descuento_duplicado",
    constraint: "uq_cbu_descuento_unico",
    mensaje: () => "Esa unidad ya tiene ese descuento aplicado en este período.",
    sugerencia: "Si querés cambiarlo, anulá el que está y aplicá uno nuevo. Un descuento no se edita.",
  },
  {
    codigo: "aplicacion_no_se_edita",
    patron: /^una aplicación no se edita/,
    mensaje: () => "Un cargo o descuento aplicado no se edita.",
    sugerencia: "Anulalo con un motivo y volvé a cargarlo. Editarlo borraría la evidencia de qué se aprobó.",
  },
  {
    codigo: "aplicacion_ya_anulada",
    patron: /^una anulación no se revierte/,
    mensaje: () => "Ese cargo ya está anulado, y una anulación no se revierte.",
    sugerencia: "Si hay que volver a cobrarlo, aplicá el concepto de nuevo.",
  },
  {
    // Migración 0021, AGUJERO 1. El candado vive en la base justamente porque un script o un job no
    // pasan por el `where anulado_at is null` del servicio: para ellos, este es el único mensaje.
    codigo: "aplicacion_ya_anulada",
    patron: /^el motivo de una anulación no se reescribe/,
    mensaje: () => "El motivo de una anulación no se puede cambiar.",
    sugerencia:
      "Quedó registrado cuando se anuló y es la única explicación de por qué ese importe no se cobró. " +
      "Si hay que aclarar algo, va como nota del período.",
  },
  {
    codigo: "registro_inmutable",
    patron: /^el registro de eventos es append-only/,
    mensaje: () => "El registro de auditoría no se modifica ni se borra.",
    sugerencia: "Es a propósito: es lo que permite reconstruir quién aplicó y quién anuló cada cargo.",
  },
  {
    codigo: "aplicacion_huerfana",
    // La etiqueta de la unidad (manzana-lote) y el nombre del concepto son del barrio en el que la
    // persona trabaja: los ve en el padrón y en el catálogo. Sin ellos hay que buscar a mano entre
    // cientos de aplicaciones cuál es la que rompe.
    patron: /^la unidad (.+) tiene aplicado "(.+)" pero no se le liquidó nada/,
    mensaje: (g) =>
      `La unidad ${g[1] ?? ""} tiene aplicado “${g[2] ?? ""}” pero no se le generó boleta ` +
      `(probablemente esté dada de baja).`,
    sugerencia: "Anulá esa aplicación, o revisá el padrón si la unidad tendría que estar activa.",
    datos: (g) => ({ unidad: g[1] ?? "", concepto: g[2] ?? "" }),
  },
  {
    codigo: "concepto_duplicado",
    constraint: "uq_concepto_boleta_barrio_nombre",
    mensaje: () => "Ya existe un concepto con ese nombre en el barrio.",
    sugerencia: "Usá el que ya existe, o elegí otro nombre.",
  },
  {
    codigo: "concepto_duplicado",
    constraint: "uq_concepto_barrio_nombre",
    mensaje: () => "Ya existe un concepto de gasto con ese nombre en el barrio.",
    sugerencia: "Usá el que ya existe, o elegí otro nombre.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el tope es el techo de un descuento/,
    mensaje: () => "El tope es el techo de un descuento: en un cargo recortaría lo que hay que cobrar.",
    sugerencia: "Sacá el tope, o cambiá el concepto a descuento.",
  },
  {
    codigo: "dato_invalido",
    constraint: "cbv_tope_obligatorio_chk",
    mensaje: () => "Un descuento por porcentaje necesita un tope.",
    sugerencia:
      "Sin techo, el descuento crece con la expensa: el 5 % de hoy es otro número el mes que hay una obra.",
  },
  {
    // El piso de cero de cada descuento, al resolverlo en la generación (0017). Antes salía con el
    // mensaje genérico de "un dato no cumple una regla" (encargo 8, test del piso de cero).
    codigo: "neto_negativo",
    constraint: "cbu_no_supera_base_chk",
    mensaje: () => "Hay un descuento más grande que la expensa de su unidad: la boleta quedaría en negativo.",
    sugerencia:
      "Un descuento no puede superar la expensa ordinaria de la unidad. Revisá el importe del descuento " +
      "aplicado, o anulalo; una devolución mayor es una nota de crédito, que es otro documento.",
  },
  {
    codigo: "dato_invalido",
    constraint: "concepto_boleta_valor_parametro_chk",
    mensaje: () => "El valor cargado no corresponde al método del concepto.",
    sugerencia: "Un monto fijo lleva monto, un porcentaje lleva porcentaje, y precio × cantidad lleva precio.",
  },

  // ── Coherencia de tenant y referencias ──────────────────────────────────────────────────────
  //
  // Las FKs compuestas `(id, barrio_id)` de 0005 y 0016 son las que hacen **estructuralmente
  // imposible** que un gasto, un cargo o una línea de boleta cruce de barrio. El precio de que el
  // candado sea declarativo es que el mensaje del motor es ilegible; eso se arregla acá.
  // Migración 0023 §2. Estos cuatro los levanta `app.cbu_antes()` **antes** que las FK compuestas y
  // antes que `app.periodo_editable()`, que era por donde se filtraba el estado de un período ajeno.
  //
  // Los dos primeros son el mensaje UNIFORME: se emiten cuando el usuario no tiene acceso al barrio
  // de la referencia, y por eso "no existe" y "es de otro barrio" tienen que verse igual. Comparten
  // `codigo` con los dos siguientes **a propósito**: si tuvieran uno propio, el `codigo` sería el
  // oráculo que el mensaje dejó de ser.
  {
    codigo: "referencia_de_otro_barrio",
    patron: /^el período no existe o no es de este barrio/,
    mensaje: () => "Ese período no existe o no es de este barrio.",
    sugerencia: "Volvé a la pantalla del período y elegí un concepto del catálogo de ese barrio.",
  },
  {
    codigo: "referencia_de_otro_barrio",
    patron: /^la unidad no existe o no es de este barrio/,
    mensaje: () => "Esa unidad no existe o no es de este barrio.",
    sugerencia: "Elegí una unidad del padrón de este barrio.",
  },
  {
    codigo: "referencia_de_otro_barrio",
    patron: /^el período no es del mismo barrio que el concepto elegido/,
    mensaje: () => "Ese período no es del mismo barrio que el concepto elegido.",
    sugerencia: "Volvé a la pantalla del período y elegí un concepto del catálogo de ese barrio.",
  },
  {
    codigo: "referencia_de_otro_barrio",
    patron: /^la unidad no es del mismo barrio que el concepto elegido/,
    mensaje: () => "Esa unidad no es del mismo barrio que el concepto elegido.",
    sugerencia: "Elegí una unidad del padrón del barrio al que pertenece el concepto.",
  },
  {
    codigo: "referencia_de_otro_barrio",
    constraint: "fk_cbu_periodo_barrio",
    mensaje: () => "Ese período no es del mismo barrio que el concepto elegido.",
    sugerencia: "Volvé a la pantalla del período y elegí un concepto del catálogo de ese barrio.",
  },
  {
    codigo: "referencia_de_otro_barrio",
    constraint: "fk_cbu_uf_barrio",
    mensaje: () => "Esa unidad no es del mismo barrio que el concepto elegido.",
    sugerencia: "Elegí una unidad del padrón de este barrio.",
  },
  {
    codigo: "referencia_de_otro_barrio",
    constraint: "fk_gasto_concepto_barrio",
    mensaje: () => "Ese concepto de gasto no es de este barrio.",
    sugerencia: "Elegí un concepto del catálogo del barrio del período.",
  },
  {
    codigo: "referencia_de_otro_barrio",
    constraint: "fk_gasto_acta_barrio",
    mensaje: () => "Esa acta no es de este barrio.",
    sugerencia: "Elegí un documento del barrio del período.",
  },
  {
    codigo: "referencia_de_otro_barrio",
    constraint: "fk_gasto_periodo_barrio",
    mensaje: () => "El gasto no corresponde al barrio del período.",
    sugerencia: "Recargá la pantalla y volvé a intentar.",
  },
  {
    // Migración 0020 §1. El `%` interpola el TIPO del nodo (un enum de tres valores: administrador,
    // barrio, subsector), no un dato de nadie — pero igual no se muestra: no significa nada para
    // quien está cargando un mandato.
    codigo: "dato_invalido",
    patron: /^el mandato tiene que apuntar a un nodo de tipo administrador/,
    mensaje: () => "El administrador del mandato tiene que ser un estudio, no un barrio ni un sector.",
    sugerencia: "Elegí el estudio que administra el barrio.",
  },
  {
    codigo: "dato_invalido",
    patron: /^el administrador del mandato tiene que ser un ancestro del barrio/,
    mensaje: () => "Ese estudio no administra este barrio.",
    sugerencia:
      "Que un estudio administre un barrio de otro árbol es una excepción de aislamiento y va por " +
      "otro camino, que registra quién la otorgó y por qué.",
  },
  {
    codigo: "dato_invalido",
    patron: /^no se pudo resolver el nodo del mandato/,
    mensaje: () => "No se pudo verificar el estudio del mandato, así que no se guardó.",
    sugerencia: "Recargá la pantalla y volvé a intentar.",
  },
  {
    codigo: "referencia_inexistente",
    sqlstate: "23503",
    mensaje: () => "Uno de los datos elegidos ya no existe.",
    sugerencia: "Recargá la pantalla: puede haberse borrado desde otra sesión.",
  },

  // ── Cobros: pagos e imputaciones (migraciones 0032-0040) ───────────────────────────────────────
  //
  // `app.pago_antes()` y `app.pago_imputacion_antes()` levantan mensajes DELIBERADAMENTE distintos
  // de los de `concepto_boleta_unidad` (0021) aunque digan casi lo mismo — "una anulación no se
  // revierte" a secas ya estaba tomado por los cargos, y las reglas de acá abajo matchean por texto:
  // si dos dominios compartieran el mensaje, el pago se explicaría con la frase de un cargo.
  {
    codigo: "sin_permiso",
    patron: /^no tenés permiso para (registrar|modificar) pagos en este barrio/,
    mensaje: () => "No tenés permiso para registrar ni modificar pagos en este barrio.",
    sugerencia: "Registrar pagos es de un administrador del barrio o de un operador.",
  },
  {
    codigo: "pago_no_se_edita",
    patron: /^un pago no se edita/,
    mensaje: () => "Un pago no se edita.",
    sugerencia: "Anulalo con un motivo y cargalo de nuevo. Editarlo borraría la evidencia de qué se registró.",
  },
  {
    codigo: "pago_ya_anulado",
    patron: /^la anulación de un pago no se revierte/,
    mensaje: () => "Ese pago ya está anulado, y una anulación no se revierte.",
    sugerencia: "Si hay que volver a registrarlo, cargá el pago de nuevo.",
  },
  {
    codigo: "pago_ya_anulado",
    patron: /^el motivo de la anulación de un pago no se reescribe/,
    mensaje: () => "El motivo de la anulación de un pago no se puede cambiar.",
    sugerencia:
      "Quedó registrado cuando se anuló y es la única explicación de por qué ese cobro se dejó sin " +
      "efecto. Si hay que aclarar algo, va como nota aparte.",
  },
  {
    codigo: "referencia_de_otro_barrio",
    patron: /^el pago no existe o no es de este barrio/,
    mensaje: () => "Ese pago no existe o no es de este barrio.",
    sugerencia: "Volvé a la lista de pagos del barrio y elegí de nuevo.",
  },
  {
    codigo: "dato_invalido",
    patron: /^ese pago está anulado: no se le puede imputar nada/,
    mensaje: () => "Ese pago está anulado: no se le puede imputar nada.",
    sugerencia: "Si el pago era válido, cargalo de nuevo y recién ahí imputalo.",
  },
  {
    codigo: "sin_permiso",
    patron: /^no tenés permiso para modificar imputaciones en este barrio/,
    mensaje: () => "No tenés permiso para modificar imputaciones en este barrio.",
    sugerencia: "Anular una imputación es de un administrador del barrio o de un operador.",
  },
  {
    codigo: "sin_permiso",
    patron: /^no tenés permiso para imputar pagos en este barrio/,
    mensaje: () => "No tenés permiso para imputar pagos en este barrio.",
    sugerencia: "Imputar pagos es de un administrador del barrio o de un operador.",
  },
  {
    codigo: "imputacion_no_se_edita",
    patron: /^una imputación no se edita/,
    mensaje: () => "Una imputación no se edita.",
    sugerencia: "Anulala con un motivo y cargá otra. Editarla borraría la evidencia de qué se aplicó.",
  },
  {
    codigo: "imputacion_ya_anulada",
    patron: /^la anulación de una imputación no se revierte/,
    mensaje: () => "Esa imputación ya está anulada, y una anulación no se revierte.",
    sugerencia: "Si hay que volver a imputar el pago, cargá una imputación nueva.",
  },
  {
    codigo: "imputacion_ya_anulada",
    patron: /^el motivo de la anulación de una imputación no se reescribe/,
    mensaje: () => "El motivo de la anulación de una imputación no se puede cambiar.",
    sugerencia:
      "Quedó registrado cuando se anuló y es la única explicación de por qué esa imputación se dejó " +
      "sin efecto. Si hay que aclarar algo, va como nota aparte.",
  },
  {
    codigo: "referencia_de_otro_barrio",
    patron: /^la liquidación no existe o no es del mismo barrio que el pago/,
    mensaje: () => "Esa liquidación no existe o no es del mismo barrio que el pago.",
    sugerencia: "Elegí una liquidación de la misma unidad y del mismo barrio que el pago.",
  },
  {
    codigo: "liquidacion_no_emitida",
    patron: /^esa liquidación todavía no está emitida/,
    mensaje: () => "Esa liquidación todavía no está emitida: no se le puede imputar un pago.",
    sugerencia:
      "Una liquidación en borrador puede cambiar o desaparecer al regenerar el período. Emitilo, y " +
      "recién ahí imputá el pago.",
  },
  {
    // Las dos cifras se muestran: son del propio barrio del pago y de la liquidación que la persona
    // ya puede leer bajo RLS.
    codigo: "imputacion_supera_liquidacion",
    patron: /^el importe imputado \(([\d.]+)\) supera el saldo pendiente de la liquidación \(([\d.]+)\)/,
    mensaje: (g) =>
      `Ese importe ($ ${g[1] ?? "?"}) supera el saldo pendiente de la liquidación ($ ${g[2] ?? "?"}).`,
    sugerencia: "Imputá hasta el saldo pendiente. El resto se puede imputar contra otra liquidación.",
    datos: (g) => ({ importe: g[1] ?? "", saldo: g[2] ?? "" }),
  },
  {
    codigo: "imputacion_supera_pago",
    patron: /^el importe imputado \(([\d.]+)\) supera lo que le queda sin asignar a este pago \(([\d.]+)\)/,
    mensaje: (g) =>
      `Ese importe ($ ${g[1] ?? "?"}) supera lo que le queda sin asignar a este pago ($ ${g[2] ?? "?"}).`,
    sugerencia: "Imputá hasta el remanente del pago, o cargá un pago nuevo por la diferencia.",
    datos: (g) => ({ importe: g[1] ?? "", remanente: g[2] ?? "" }),
  },
  // ── Cómo se devenga (encargo 16, `0079`) ────────────────────────────────────────────────────
  {
    codigo: "devengado_mes_emitido",
    patron: /^cómo se devenga no se cambia para un mes ya emitido/,
    mensaje: () => "Ese mes ya está emitido, o hay uno emitido después: un cambio no toca lo emitido.",
    sugerencia: "Elegí un mes posterior al último emitido.",
  },
  {
    codigo: "dato_invalido",
    patron: /^cómo se devenga rige desde el primer día de un mes/,
    mensaje: () => "Cómo se devenga rige desde el comienzo de un mes.",
    sugerencia: "Elegí el mes desde el que rige el cambio.",
  },
  {
    codigo: "dato_invalido",
    patron: /^cómo se devenga se define en cada barrio/,
    mensaje: () => "Cómo se devenga se define en cada barrio, no en la administración.",
    sugerencia: "Entrá a la configuración del barrio.",
  },
  {
    codigo: "periodo_no_editable",
    patron: /^cómo se devengó un período (\w+) no se puede cambiar/,
    mensaje: () => "El mes ya está emitido: cómo se devengó no se puede cambiar.",
    sugerencia: "Un cambio en «Cómo se devenga» rige desde un mes sin emitir.",
  },
  {
    codigo: "parametro_no_anulable",
    patron: /^un cambio de cómo se devenga no se anula/,
    mensaje: () => "Un cambio de «Cómo se devenga» no se anula.",
    sugerencia: "Para deshacerlo, guardá otro valor desde ese mes: queda en el historial con su motivo.",
  },
  {
    codigo: "dato_invalido",
    patron: /^una excepción de la bonificación no se edita/,
    mensaje: () => "Una excepción de la bonificación no se edita: se saca y se carga otra.",
    sugerencia: "Sacá la excepción y cargala de nuevo con el motivo correcto.",
  },
  // ── Parámetros de mora (ADR-0006) ───────────────────────────────────────────────────────────
  {
    codigo: "parametro_retroactivo",
    patron: /^un cambio de parámetro rige desde hoy o una fecha futura/,
    mensaje: () => "Un cambio rige desde hoy o una fecha futura, nunca hacia atrás.",
    sugerencia:
      "Elegí hoy o una fecha posterior. Lo emitido o imputado antes de esa fecha no cambia: para corregir algo pasado se hace un ajuste, no un cambio de parámetro.",
  },
  {
    codigo: "parametro_motivo_corto",
    patron: /^el cambio de parámetro necesita un motivo de al menos 15 caracteres/,
    mensaje: () => "El cambio necesita un motivo de al menos 15 caracteres.",
    sugerencia: "Escribí por qué cambia: queda en el historial y es lo que se contesta cuando alguien pregunta.",
  },
  {
    codigo: "parametro_requiere_respaldo",
    patron: /^una tasa necesita su respaldo/,
    mensaje: () => "Una tasa necesita su respaldo: de qué instrumento sale y su referencia.",
    sugerencia: "Elegí el tipo (reglamento, acta de asamblea, acta de comisión u otro) y escribí la referencia, por ejemplo «Reglamento, art. 12».",
  },
  {
    codigo: "parametro_sin_tasa",
    patron: /^antes de cobrar interés hay que cargar la tasa compensatoria/,
    mensaje: () => "Antes de cobrar interés hay que cargar la tasa compensatoria.",
    sugerencia: "Cargá la tasa (con su respaldo) desde esa misma fecha o antes, y después pasá «Cobra interés por mora» a Sí.",
  },
  {
    codigo: "parametro_no_anulable",
    patron: /^ese cambio ya rige: no se anula/,
    mensaje: () => "Ese cambio ya rige: no se anula.",
    sugerencia: "Para cambiarlo, fijá un valor nuevo desde hoy. Lo que ya rigió queda en el historial.",
  },
  {
    codigo: "parametro_no_anulable",
    patron: /^ese cambio programado ya estaba anulado/,
    mensaje: () => "Ese cambio programado ya estaba anulado.",
    sugerencia: "Recargá la pantalla: el historial ya lo muestra anulado.",
  },
  {
    codigo: "parametro_sin_tasa",
    patron: /^mientras se cobre interés, la tasa compensatoria no puede quedar en cero/,
    mensaje: () => "Mientras se cobre interés, la tasa compensatoria no puede quedar en cero.",
    sugerencia: "Si no se va a cobrar interés, pasá primero «Cobra interés por mora» a No desde esa fecha, y después cambiá la tasa.",
  },
  {
    codigo: "parametro_no_anulable",
    patron: /^ese cambio ya se usó en una liquidación emitida/,
    mensaje: () => "Ese cambio ya se usó en una liquidación emitida: no se anula.",
    sugerencia: "Fijá un valor nuevo desde la fecha que corresponda. Lo emitido conserva con qué se calculó.",
  },
  {
    codigo: "sin_permiso",
    patron: /^un parámetro lo carga una persona con sesión/,
    mensaje: () => "Solo la administración cambia los parámetros de mora.",
    sugerencia: "Los cambios se hacen desde la configuración, con tu sesión.",
  },
  {
    codigo: "parametro_adjunto_ajeno",
    patron: /^el adjunto del respaldo no es uno que se haya subido para este lugar/,
    mensaje: () => "El adjunto del respaldo no se subió para esta configuración.",
    sugerencia: "Volvé a elegir el archivo desde este mismo formulario.",
  },
  {
    codigo: "sin_permiso",
    patron: /^solo la administración cambia los parámetros de mora/,
    mensaje: () => "Solo la administración cambia los parámetros de mora.",
    sugerencia: "Pedíselo a quien administra el barrio. Podés ver los valores y su historial, pero no cambiarlos.",
  },
  {
    codigo: "dato_invalido",
    patron: /^valor de parámetro inválido: (.+)$/,
    // El texto lo escribimos nosotros en `app.validar_parametro` y no interpola filas.
    mensaje: (g) => `El valor no sirve: ${g[1] ?? "revisalo"}.`,
    sugerencia: "Corregí el valor y volvé a guardar.",
  },
  {
    codigo: "referencia_inexistente",
    patron: /^el barrio o la administración no existe, o no tenés acceso/,
    mensaje: () => "Ese barrio o esa administración no existe, o no tenés acceso.",
    sugerencia: "Volvé a la lista de barrios.",
  },
  {
    codigo: "orden_imputacion_no_configurado",
    patron: /^el barrio no tiene orden de imputación configurado/,
    mensaje: () => "El barrio no tiene configurado un criterio de imputación automática.",
    sugerencia:
      "Configurá el orden de imputación del barrio, o imputá este pago manualmente, línea por línea.",
  },

  // ── Alta de barrio y padrón (T3, migración 0065) ────────────────────────────────────────────
  {
    codigo: "unidad_ya_existe",
    constraint: "uq_uf_barrio_manzana_lote_ci",
    mensaje: () => "Ya hay una unidad con esa manzana y lote en el barrio (sin contar mayúsculas ni espacios).",
    sugerencia: "Revisá la manzana y el lote. Si es la misma unidad, editala desde su ficha.",
  },
  {
    codigo: "unidad_ya_existe",
    constraint: "uq_uf_barrio_manzana_lote",
    mensaje: () => "Ya hay una unidad con esa manzana y lote en el barrio.",
    sugerencia: "Revisá la manzana y el lote. Si es la misma unidad, editala desde su ficha.",
  },
  // ── Vencimientos del barrio y datos del padrón (encargo 15, migración 0078) ───────────────
  {
    codigo: "numero_accion_repetido",
    constraint: "uq_uf_barrio_numero_accion",
    mensaje: () => "Ya hay otra unidad del barrio con ese número de acción.",
    sugerencia: "El número de acción es único en el barrio. Revisá el dato, o sacáselo primero a la otra unidad.",
  },
  {
    codigo: "fecha_corte_invalida",
    constraint: "periodo_fecha_corte_chk",
    mensaje: () => "La fecha de corte no puede ser anterior al último vencimiento del mes.",
    sugerencia: "Poné una fecha de corte igual o posterior al último vencimiento, o dejala vacía (sin corte).",
  },
  {
    codigo: "sin_permiso",
    patron: /^los vencimientos del barrio los configura la administración/,
    mensaje: () => "Los vencimientos del barrio los configura la administración del barrio.",
    sugerencia: "Lo pueden hacer quienes tienen rol de administrador del barrio o de la plataforma.",
  },
  {
    codigo: "cuenta_repetida",
    patron: /^el (CBU|alias) (\S+) ya lo usa otra unidad o un barrio de la administración/,
    mensaje: (g) => `${g[1] === "CBU" ? "El CBU" : "El alias"} ${g[2]} ya lo usa otra unidad (o el barrio) de la administración.`,
    sugerencia: "Cada unidad tiene su propia cuenta. Revisá el dato: suele ser un número copiado de la fila de al lado.",
  },
  {
    codigo: "saldo_inicial_usado",
    patron: /^el saldo inicial de la unidad ya se usó en una boleta emitida/,
    mensaje: () => "El saldo inicial de la unidad ya salió en una boleta emitida: no se cambia.",
    sugerencia: "Se carga una sola vez. Si estaba mal, la diferencia se corrige con un cargo o un descuento en el período siguiente.",
  },
  {
    codigo: "sin_permiso",
    patron: /^el padrón lo modifica la administración del barrio/,
    mensaje: () => "El padrón lo modifica la administración del barrio.",
    sugerencia: "Lo pueden hacer quienes tienen rol de administrador del barrio o de la plataforma. Con tu rol se ve, sin botones.",
  },

  // ── Permisos ────────────────────────────────────────────────────────────────────────────────
  {
    codigo: "sin_permiso",
    patron: /^no tenés permiso para liquidar este período/,
    mensaje: () => "No tenés permiso para liquidar este período.",
    sugerencia: "Liquidar y emitir es de un administrador del barrio o de un operador.",
  },
  {
    codigo: "sin_permiso",
    patron: /^no hay usuario en la sesión/,
    // Es un bug nuestro si aparece: significa que se escribió sin pasar por `conUsuario()`. Igual se
    // traduce, porque el modo de falla visible tiene que ser útil y no un volcado.
    mensaje: () => "La sesión no está activa.",
    sugerencia: "Volvé a entrar y repetí la operación.",
  },
  {
    codigo: "sin_permiso",
    // 42501 = insufficient_privilege. Cubre dos cosas que para quien mira son la misma: la policy de
    // RLS rechazó la fila, o el rol no tiene el grant sobre esa columna (el caso del importe de un
    // cargo, que `app_request` perdió a propósito en 0017 §7).
    sqlstate: "42501",
    mensaje: () => "No tenés permiso para hacer esto en este barrio.",
    sugerencia:
      "Si creés que deberías tenerlo, pedile a quien administra el barrio que revise tu rol. " +
      "Puede ser también que estés mirando un barrio al que ya no tenés acceso.",
  },

  // ── Emisión de documentos (ADR-0002 §6) ─────────────────────────────────────────────────────
  {
    // `uq_trabajo_pendiente`: un solo trabajo encolado o corriendo por (período, tipo). Esto NO es
    // un error de quien apretó el botón: es la idempotencia haciendo su trabajo, y el mensaje tiene
    // que decir eso — "ya existe y no se puede repetir" mandaría a alguien a buscar qué hizo mal.
    codigo: "trabajo_ya_encolado",
    constraint: "uq_trabajo_pendiente",
    // **El texto dejó de nombrar "los documentos" cuando `0053` sumó tres tipos de trabajo.** La
    // restricción es por (período, tipo), así que este rechazo lo puede disparar el informe, el ZIP
    // o la distribución — y decirle "los documentos ya se están generando" a quien apretó "Enviar"
    // es contestarle sobre otra cosa.
    mensaje: () => "Ese paso ya está en curso para este período.",
    sugerencia: "Esperá a que termine: la pantalla se actualiza sola cuando está listo.",
  },
  {
    // Falla cerrado de `app.trabajo_antes_insert()`. **Un solo mensaje para "no existe" y para "no
    // es tuyo"**: distinguirlos convertiría el encolado en un oráculo que dice si un período de otro
    // barrio existe. El trigger corre bajo la RLS del solicitante justamente para que los dos casos
    // sean el mismo caso, y el mensaje no puede deshacer eso.
    codigo: "periodo_no_encontrado",
    patron: /^no se pudo derivar el barrio de la referencia: se rechaza por seguridad/,
    mensaje: () => "El período no existe o no tenés acceso.",
    sugerencia: "Volvé al listado de períodos del barrio y entrá de nuevo.",
  },
  {
    // El mismo control que ya hace el servicio, pero desde la base: acá el mensaje puede ser preciso
    // porque el trigger solo llega a esta línea si el período **existe y es accesible**.
    codigo: "transicion_invalida",
    patron: /^el período no está emitido: los documentos salen de lo que quedó emitido/,
    mensaje: () => "Todavía no se pueden generar los documentos: el período no está emitido.",
    sugerencia:
      "Terminá de revisar el borrador y emití el período. Los documentos salen de lo que quedó emitido.",
  },
  {
    codigo: "documento_no_encontrado",
    patron: /^no se pudo derivar el barrio del documento: se rechaza por seguridad/,
    mensaje: () => "El documento no existe o no tenés acceso.",
    sugerencia: "Volvé a la lista de documentos del período y probá de nuevo.",
  },
  {
    codigo: "sin_permiso",
    patron: /^el alcance y la identidad de un trabajo no se modifican después de encolarlo/,
    mensaje: () => "No se puede cambiar un trabajo de emisión que ya fue encolado.",
    sugerencia: "Si hace falta emitir de nuevo, encolá un trabajo nuevo.",
  },

  // ── Distribución de liquidaciones (migraciones `0052`-`0054`) ─────────────────────────────────
  {
    /*
     * El gate de rol de `distribuir_liquidaciones` (`0053`). **Es más chico que el de emitir**, y el
     * mensaje lo dice en vez de esconderlo: quien es `operador` puede generar los documentos y se va
     * a encontrar con que no puede mandarlos, y eso no es un error suyo ni una falla — es que mandar
     * PII afuera del sistema no hereda la autorización de escribir un PDF adentro.
     */
    codigo: "sin_permiso",
    patron: /^no tenés permiso para distribuir: la distribución envía datos personales fuera del sistema/,
    mensaje: () => "No tenés permiso para distribuir las liquidaciones de este barrio.",
    sugerencia:
      "Distribuir manda datos personales a casillas de correo externas, así que es de un administrador " +
      "del barrio. Generar los documentos y armar el paquete sí podés.",
  },
  {
    codigo: "periodo_incompleto",
    patron: /^el período no tiene boletas emitidas: no hay qué (distribuir|empaquetar)/,
    mensaje: () => "El período todavía no tiene boletas emitidas.",
    sugerencia: "Generá los documentos del período: son el adjunto principal de cada envío.",
  },
  {
    codigo: "periodo_incompleto",
    patron: /^el período no tiene informe mensual emitido: es el segundo adjunto del envío/,
    mensaje: () => "El período todavía no tiene su informe mensual emitido.",
    sugerencia: "Emitilo desde esta misma pantalla: es el segundo adjunto que recibe cada vecino.",
  },
  {
    codigo: "periodo_sin_paquete",
    patron: /^todavía no se armó el paquete del período: se distribuye después de empaquetar/,
    mensaje: () => "Todavía no se armó el paquete del período.",
    sugerencia:
      "Armá el ZIP antes de mandar los correos: es la copia que queda archivada de lo que se envió.",
  },

  // ── Proveedores / Órdenes de pago (migraciones `0043`-`0047`) ──────────────────────────────────
  {
    codigo: "sin_permiso",
    patron: /^no tenés permiso para (cargar|modificar) órdenes de pago en este barrio/,
    mensaje: () => "No tenés permiso para cargar ni modificar órdenes de pago en este barrio.",
    sugerencia: "Cargar órdenes de pago es de un administrador del barrio o de un operador.",
  },
  {
    codigo: "sin_permiso",
    patron: /^aprobar una orden de pago es de un administrador del barrio/,
    mensaje: () => "Aprobar una orden de pago es de un administrador del barrio.",
    sugerencia: "Pedile a quien administra el barrio que la apruebe.",
  },
  {
    codigo: "sin_permiso",
    patron: /^rechazar una orden de pago es de un administrador del barrio/,
    mensaje: () => "Rechazar una orden de pago es de un administrador del barrio.",
    sugerencia: "Pedile a quien administra el barrio que la rechace.",
  },
  {
    // Control de cuatro-ojos (configurable por barrio, `barrio.orden_pago_cuatro_ojos`): quien la
    // cargó no puede ser quien la aprueba. Distinto de "no tenés permiso" a secas: otra persona con
    // el mismo rol sí puede — por eso el mensaje lo aclara en vez de sonar a un permiso que falta.
    codigo: "sin_permiso",
    patron: /^quien aprueba no puede ser quien cargó la orden \(control de cuatro ojos activo en este barrio\)/,
    mensaje: () => "Este barrio tiene activo el control de cuatro ojos: quien la cargó no puede aprobarla.",
    sugerencia: "Pedile a otro administrador del barrio que la apruebe.",
  },
  {
    codigo: "orden_pago_no_se_edita",
    patron: /^una orden de pago fuera de pendiente no se edita/,
    mensaje: () => "Una orden de pago fuera de pendiente no se edita.",
    sugerencia: "Anulala con un motivo y cargá una nueva. Editarla borraría la evidencia de qué se aprobó.",
  },
  {
    codigo: "orden_pago_no_se_edita",
    patron: /^el medio de pago ya registrado no se reemplaza/,
    mensaje: () => "El medio de pago ya registrado en esta orden no se puede reemplazar.",
    sugerencia: "Anulala con un motivo y cargá una nueva orden con el medio correcto.",
  },
  {
    codigo: "orden_pago_no_se_edita",
    patron: /^el comprobante ya adjunto no se reemplaza/,
    mensaje: () => "El comprobante ya adjunto a esta orden no se puede reemplazar.",
    sugerencia: "Anulala con un motivo y cargá una nueva orden con el comprobante correcto.",
  },
  {
    codigo: "orden_pago_no_se_edita",
    patron: /^la factura ya adjunta no se reemplaza/,
    mensaje: () => "La factura ya adjunta a esta orden no se puede reemplazar.",
    sugerencia: "Anulala con un motivo y cargá una nueva orden con la factura correcta.",
  },
  {
    // Texto propio, ver el comentario en `0044_ordenes_pago_reglas.sql`: no comparte mensaje con la
    // transición inválida de `periodo_expensa`, para que cada una traduzca con su propia regla.
    codigo: "transicion_invalida",
    patron: /^transición de estado inválida para una orden de pago: (\w+) → (\w+)/,
    mensaje: (g) => `Una orden de pago en ${g[1] ?? ""} no puede pasar a ${g[2] ?? ""}.`,
    sugerencia: "Recargá la pantalla: la orden ya cambió de estado, probablemente desde otra sesión.",
  },
  {
    codigo: "orden_pago_motivo_requerido",
    patron: /^una anulación de orden de pago necesita motivo/,
    mensaje: () => "Una anulación de orden de pago necesita un motivo.",
    sugerencia: "Escribí el motivo de la anulación y volvé a intentar.",
  },
  {
    codigo: "orden_pago_sin_periodo_reversion",
    patron: /^no hay un período en borrador para asentar la reversión de esta orden de pago/,
    mensaje: () => "No hay un período en borrador donde asentar la reversión de esta orden de pago.",
    sugerencia: "Abrí el período corriente del barrio y volvé a anular la orden.",
  },
  {
    codigo: "orden_pago_sin_periodo_reversion",
    patron: /^hay más de un período en borrador en este barrio/,
    mensaje: () => "Hay más de un período en borrador en este barrio: no se puede determinar dónde asentar el ajuste.",
    sugerencia: "Cerrá o emití los períodos en borrador de más antes de anular esta orden.",
  },
  {
    codigo: "orden_pago_motivo_requerido",
    patron: /^un rechazo de orden de pago necesita motivo/,
    mensaje: () => "Para rechazar la orden hay que decir por qué.",
    sugerencia: "Escribí el motivo: queda en la orden, a la vista de quien la cargó.",
  },
  {
    codigo: "pago_concurrente",
    patron: /^se está registrando otro pago de esta unidad/,
    mensaje: () => "Se está registrando otro pago de esta unidad; probá de nuevo.",
    sugerencia: "No se registró nada. En unos segundos volvé a enviar el pago: va a usar las cifras al día.",
  },
  {
    codigo: "obligado_no_titular",
    patron: /^el obligado del pago no es titular de la unidad a la fecha del pago/,
    mensaje: () => "Esa persona no es titular de la unidad a la fecha del pago.",
    sugerencia: "Elegí uno de los titulares de la unidad a esa fecha, o registrá el pago sin «A nombre de».",
  },
  {
    codigo: "periodo_no_editable",
    patron: /^los vencimientos de un período \S+ no se pueden cambiar/,
    mensaje: () => "El mes ya está emitido: sus vencimientos son los de las boletas.",
    sugerencia: "De los vencimientos corre el interés: después de emitir no se cambian.",
  },
  {
    codigo: "pago_con_condonacion_solo_admin",
    patron: /^anular un pago con interés condonado es de la administración del barrio/,
    mensaje: () => "Lo anula un administrador porque tiene interés condonado.",
    sugerencia: "Anular el pago anula también la condonación del interés, y eso es de la administración del barrio. Pedíselo a un administrador.",
  },
  {
    codigo: "dato_invalido",
    patron: /^una condonación solo se anula junto con el pago con el que se registró/,
    mensaje: () => "Una condonación de interés solo se anula junto con el pago con el que se registró.",
    sugerencia: "Para dejarla sin efecto, anulá el pago.",
  },
  {
    codigo: "gasto_de_orden_pago",
    patron: /^un gasto que vino de una orden de pago no se borra ni se modifica/,
    mensaje: () => "Ese gasto vino de una orden de pago: no se quita ni se le cambia el importe desde la lista de gastos.",
    sugerencia: "Si la orden no correspondía, anulala desde Órdenes de pago y el ajuste se asienta solo.",
  },

  // ── Genéricos del motor, al final ───────────────────────────────────────────────────────────
  {
    codigo: "dato_invalido",
    sqlstate: "23514",
    // NUNCA se muestra el nombre del constraint ni el `detail`: el detail de un check trae la fila
    // entera (`Failing row contains (…)`), con los importes y los textos de una fila que quien
    // escribe puede no tener derecho a leer.
    mensaje: () => "Alguno de los datos no cumple una regla del sistema y no se guardó.",
    sugerencia: "Revisá los importes y las fechas. Si todo parece correcto, avisá con el código de referencia.",
  },
  {
    // Un valor con `vigente_desde` ANTERIOR al abierto choca contra el índice parcial de "un solo
    // valor abierto por concepto". El mensaje genérico de 23505 —"ese dato ya existe"— decía lo
    // contrario de lo que pasó: la persona no repitió nada, quiso cargar un precio retroactivo.
    codigo: "dato_invalido",
    constraint: "uq_concepto_boleta_valor_abierta",
    mensaje: () => "No se puede cargar un valor con fecha anterior al que ya está vigente.",
    sugerencia:
      "El catálogo se versiona hacia adelante: cargá el valor nuevo con una fecha posterior a la del " +
      "valor vigente. Corregir el pasado cambiaría lo que ya se cobró.",
  },
  {
    // Dos personas generando el borrador del mismo período a la vez. "Ese dato ya existe" manda a
    // recargar una pantalla; lo que hay que decir es que hay otra generación en curso.
    codigo: "periodo_no_editable",
    constraint: "uq_liquidacion_periodo_uf",
    mensaje: () => "Otra persona está generando el borrador de este período en este momento.",
    sugerencia: "Esperá unos segundos y recargá para ver el resultado.",
  },
  {
    codigo: "dato_invalido",
    sqlstate: "23505",
    mensaje: () => "Ese dato ya existe y no se puede repetir.",
    sugerencia: "Recargá la pantalla para ver el que ya está cargado.",
  },
  {
    // `numeric_value_out_of_range`. Un cero de más en un importe daba un código de soporte, que es
    // el peor mensaje posible para el error de tipeo más común de una pantalla de carga.
    codigo: "dato_invalido",
    sqlstate: "22003",
    mensaje: () => "Ese número es demasiado grande para el campo.",
    sugerencia: "Revisá que no haya un cero de más ni un punto donde iba una coma.",
  },
  {
    codigo: "dato_invalido",
    sqlstate: "22P02", // invalid_text_representation: un uuid o un numeric mal formado.
    mensaje: () => "Alguno de los datos tiene un formato que el sistema no entiende.",
    sugerencia: "Recargá la pantalla y volvé a cargar el formulario.",
  },
];

/** Prueba una regla contra un error ya identificado como de Postgres. */
function coincide(regla: Regla, e: ErrorPostgres): readonly string[] | null {
  if (regla.constraint) return e.constraint === regla.constraint ? [] : null;
  if (regla.patron) {
    const m = regla.patron.exec(e.message ?? "");
    return m ? (m as unknown as readonly string[]) : null;
  }
  if (regla.sqlstate) return e.code === regla.sqlstate ? [] : null;
  return null;
}

/**
 * Deja el error original en el log del servidor, indexado por el mismo identificador que ve la
 * persona en pantalla.
 *
 * Es la contraparte de no mostrar nada: el error original queda acá, **salvo el `detail` de Postgres**, que
 * se omite a propósito porque trae valores de filas (datos personales). Se registran el código, la constraint,
 * la tabla y la columna: qué regla falló y en qué campo. Límite: el `mensaje` de algunos errores trae el valor
 * ofensor (22P02 `invalid input syntax…: "valor"`, 22001, los `raise exception` propios); no se recorta. Se escribe con `console.error` a propósito —es lo
 * que el runtime de Next y el worker recogen sin configuración— y **nunca** en una tabla que después
 * lea una pantalla (misma trampa que la columna `error` de `trabajo`, ADR-0002 §4.2).
 */
function registrarParaElLog(correlacion: string, e: unknown, pg: ErrorPostgres | null): void {
  console.error(
    JSON.stringify({
      evento: "error_de_escritura",
      correlacion,
      sqlstate: pg?.code ?? null,
      constraint: pg?.constraint ?? null,
      tabla: pg?.table ?? null,
      // Qué campo falló (sin su valor).
      columna: pg?.column ?? null,
      // Sin datos de conexión: un error de red o de autenticación trae host, puerto, usuario o base (S5b).
      mensaje: pg?.message ? limpiarParaLog(pg.message) : describirErrorParaLog(e),
      // Sin `detail` de Postgres a propósito (S9): trae el valor de la fila («Key (email)=(x@y)…»).
    }),
  );
}

/**
 * Traduce cualquier fallo a un `ErrorDeNegocio`.
 *
 * Los `ErrorDeNegocio` pasan de largo (ya están traducidos: los lanzan los propios servicios cuando
 * la regla la conocen ellos, como "el período no existe o no es accesible").
 */
export function traducirError(e: unknown): ErrorDeNegocio {
  if (e instanceof ErrorDeNegocio) return e;

  const correlacion = randomUUID();
  const pg = errorDePostgres(e);
  registrarParaElLog(correlacion, e, pg);

  if (pg) {
    for (const regla of REGLAS) {
      const grupos = coincide(regla, pg);
      if (grupos) {
        return new ErrorDeNegocio({
          codigo: regla.codigo,
          mensaje: regla.mensaje(grupos),
          sugerencia: regla.sugerencia,
          correlacion,
          datos: regla.datos?.(grupos) ?? {},
          causa: e,
        });
      }
    }
  }

  return new ErrorDeNegocio({
    codigo: "desconocido",
    mensaje: "No se pudo completar la operación.",
    sugerencia: `Volvé a intentar. Si sigue pasando, pasale este código a quien te da soporte: ${correlacion}`,
    correlacion,
    causa: e,
  });
}

/**
 * Envuelve una escritura para que **nunca** salga de acá un error de la BASE sin traducir.
 *
 * Los `ZodError` quedan afuera a propósito: no son fallos, son la respuesta a un formulario mal
 * completado, y sus `issues` por campo son lo que la pantalla necesita. Por eso el `.parse()` de cada
 * servicio va antes de esta llamada y no adentro.
 *
 * Se usa en el cuerpo de cada servicio de escritura y no en el llamador: la traducción es parte del
 * contrato del servicio, no una cortesía que la pantalla tiene que acordarse de pedir.
 */
export async function enBase<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    throw traducirError(e);
  }
}

/**
 * Atajo para los rechazos que decide el propio servicio (no la base).
 *
 * Su caso más importante es el que ninguna policy señala: bajo RLS, un `update … where id = $1`
 * sobre una fila que el usuario no puede ver **actualiza cero filas y no lanza nada**. Sin esta
 * función, el servicio devolvería éxito y la pantalla diría "listo" sin que hubiera pasado nada.
 */
export function rechazar(
  codigo: CodigoError,
  mensaje: string,
  sugerencia: string,
  datos?: Record<string, string>,
  causa?: unknown,
): never {
  const correlacion = randomUUID();

  // Un `desconocido` que sale de acá es, por definición, un camino que **no debería haber pasado**
  // (un `insert` que no insertó y no rebotó, un throw inesperado del motor puro). `traducirError()`
  // no lo va a loguear después, porque corta apenas ve un `ErrorDeNegocio` ya armado. Si no se
  // registra acá no se registra en ningún lado, y la traducción dejaría de "no filtrar" para pasar a
  // **esconder** — que es la trampa que este archivo documenta, vista desde adentro.
  if (codigo === "desconocido" || causa !== undefined) {
    registrarParaElLog(correlacion, causa ?? new Error(mensaje), errorDePostgres(causa));
  }

  throw new ErrorDeNegocio({
    codigo,
    mensaje,
    sugerencia,
    correlacion,
    ...(datos ? { datos } : {}),
    ...(causa !== undefined ? { causa } : {}),
  });
}

/**
 * El rechazo de "el período no existe o no tenés acceso", que aparece **idéntico en tres servicios**
 * (cargar un gasto, generar el borrador y emitir).
 *
 * Se extrae solo este: los demás "cero filas → rechazar" comparten la forma pero no el contenido —el
 * código y la sugerencia son distintos en cada uno, y esa diferencia es justamente el valor—. Este,
 * en cambio, es la misma frase tres veces, y que puedan divergir es el único riesgo real.
 *
 * "No existe" y "no tenés acceso" viajan juntos **a propósito**: si el servicio los distinguiera, el
 * uuid de un período ajeno sería un oráculo de existencia.
 */
export function rechazarPeriodoInaccesible(): never {
  rechazar(
    "periodo_no_encontrado",
    "El período no existe o no tenés acceso.",
    "Volvé al listado de períodos del barrio y entrá de nuevo.",
  );
}
