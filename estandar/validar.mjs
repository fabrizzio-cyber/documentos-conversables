#!/usr/bin/env node
/**
 * Validador oficial del estándar `documento-conversable/1`.
 *
 * Verifica:
 *  1. Conformidad con `estandar/esquema.json` (campos obligatorios, tipos, formatos, enumeraciones).
 *  2. Privacidad por diseño: ningún campo `sensible: true` puede declarar `pregunta` ni `obligatorio: true`.
 *  3. Condiciones previas jurídicas bien formadas (`pregunta`, `bloquea_si`, `mensaje_bloqueo`).
 *  4. Integridad de marcas en el cuerpo: toda marca `[[id]]` o `[[casilla:id]]` existe en `campos`,
 *     y los tipos coinciden (`[[casilla:id]]` solo apunta a `tipo: casilla`).
 *  5. Ausencia de secciones prohibidas («Uso interno», rutas internas, correos o teléfonos privados).
 *
 * Uso CLI:
 *   node estandar/validar.mjs plantillas/ec/carta-cese-cobranza-abusiva.md
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parsearDocumento } from "../motor/parser.mjs";

const TIPOS_VALIDOS = new Set(["texto", "fecha", "mes", "correo", "telefono", "casilla", "seleccion", "derivado"]);
const MARCAS_RESERVADAS = new Set(["solo_en_blanco"]);
const FIRMAS_VALIDAS = new Set(["persona_afectada", "partes", "abogado"]);
const IDIOMAS_VALIDOS = new Set(["es", "en", "zh"]);
const RESPUESTAS_COND = new Set(["si", "no", "no_se"]);
const FORMULAS_VALIDAS = new Set(["fecha_larga_hoy", "mayusculas:entidad"]);

const PROHIBIDOS_CONTENIDO = [
  { re: /\buso interno\b/i, msg: "El documento público no puede contener una sección o nota de «Uso interno»." },
  { re: /\/Users\/|\/home\/ubuntu\/|\/opt\/fzlegal\/|\/srv\/smalldata\//i, msg: "Contiene rutas internas de servidor o equipo." },
  { re: /\b(?:sk-|nvapi-|gsk_)[A-Za-z0-9_-]{12,}/, msg: "Contiene un patrón parecido a una clave de API." },
];

export function validarDocumento(contenidoMd, nombreArchivo = "<memoria>") {
  const errores = [];
  let doc;
  try {
    doc = parsearDocumento(contenidoMd);
  } catch (e) {
    return { valido: false, errores: [`Error de estructura/YAML: ${e.message}`], doc: null };
  }

  const m = doc.meta || {};

  // 1. Metadatos obligatorios
  if (m.estandar !== "documento-conversable/1") {
    errores.push(`«estandar» debe ser exactamente "documento-conversable/1" (recibido: ${JSON.stringify(m.estandar)}).`);
  }
  if (typeof m.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(m.id)) {
    errores.push("«id» es obligatorio y debe usar minúsculas y guiones (kebab-case).");
  }
  if (typeof m.titulo !== "string" || m.titulo.trim().length < 5) {
    errores.push("«titulo» es obligatorio (mínimo 5 caracteres).");
  }
  if (typeof m.pais !== "string" || !/^[A-Z]{2}$/.test(m.pais)) {
    errores.push("«pais» es obligatorio en formato ISO alfa-2 mayúsculas (ej. EC).");
  }
  if (!IDIOMAS_VALIDOS.has(m.idioma)) {
    errores.push(`«idioma» debe ser uno de: ${[...IDIOMAS_VALIDOS].join(", ")}.`);
  }
  if (typeof m.version !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(m.version)) {
    errores.push("«version» es obligatoria en formato AAAA-MM-DD.");
  }
  if (!FIRMAS_VALIDAS.has(m.firma)) {
    errores.push(`«firma» debe ser uno de: ${[...FIRMAS_VALIDAS].join(", ")}.`);
  }
  if (typeof m.aviso !== "string" || m.aviso.trim().length < 20) {
    errores.push("«aviso» es obligatorio (mínimo 20 caracteres explicando carácter referencial).");
  }
  if (!Array.isArray(m.base_legal) || m.base_legal.length < 1 || m.base_legal.some((x) => typeof x !== "string" || x.trim().length < 8)) {
    errores.push("«base_legal» debe listar al menos una norma verificable (mínimo 8 caracteres por cita).");
  }
  if (!Array.isArray(m.campos) || m.campos.length < 1) {
    errores.push("«campos» debe ser una lista no vacía.");
  }

  // 2. Validación de cada campo
  const ids = new Set();
  const idsCasillas = new Set();
  for (const c of Array.isArray(m.campos) ? m.campos : []) {
    if (!c || typeof c !== "object") {
      errores.push("Cada entrada en «campos» debe ser un objeto.");
      continue;
    }
    if (typeof c.id !== "string" || !/^[a-z][a-z0-9_]*$/.test(c.id)) {
      errores.push(`Campo con «id» inválido: ${JSON.stringify(c.id)}.`);
      continue;
    }
    if (ids.has(c.id)) {
      errores.push(`Campo duplicado: «${c.id}».`);
    }
    ids.add(c.id);

    if (!TIPOS_VALIDOS.has(c.tipo)) {
      errores.push(`Campo «${c.id}» tiene tipo inválido: ${JSON.stringify(c.tipo)}.`);
    }
    if (c.tipo === "casilla") idsCasillas.add(c.id);

    // Regla dura de privacidad
    if (c.sensible === true) {
      if (c.pregunta) {
        errores.push(`Privacidad violada en «${c.id}»: un campo sensible:true NO puede tener «pregunta» (nunca se pide en pantalla ni a la IA).`);
      }
      if (c.obligatorio === true) {
        errores.push(`Privacidad violada en «${c.id}»: un campo sensible:true NO puede ser «obligatorio: true».`);
      }
    } else if (c.tipo !== "derivado") {
      if (typeof c.pregunta !== "string" || c.pregunta.trim().length < 5) {
        errores.push(`Campo «${c.id}» (no sensible, no derivado) debe declarar una «pregunta» clara.`);
      }
    }

    if (c.tipo === "derivado") {
      if (!FORMULAS_VALIDAS.has(c.formula)) {
        errores.push(`Campo derivado «${c.id}» debe usar una «formula» soportada (${[...FORMULAS_VALIDAS].join(", ")}).`);
      }
      if (c.pregunta) {
        errores.push(`Campo derivado «${c.id}» no debe declarar «pregunta» (se calcula automáticamente).`);
      }
    }

    if (c.tipo === "seleccion" && (!Array.isArray(c.opciones) || c.opciones.length < 2)) {
      errores.push(`Campo selección «${c.id}» debe definir al menos 2 «opciones».`);
    }

    if (c.condicion_previa) {
      const cp = c.condicion_previa;
      if (typeof cp !== "object" || typeof cp.pregunta !== "string" || cp.pregunta.trim().length < 10) {
        errores.push(`«condicion_previa» de «${c.id}» debe incluir una pregunta clara.`);
      }
      if (!Array.isArray(cp.bloquea_si) || cp.bloquea_si.length < 1 || cp.bloquea_si.some((x) => !RESPUESTAS_COND.has(x))) {
        errores.push(`«condicion_previa.bloquea_si» de «${c.id}» debe usar valores en: si, no, no_se.`);
      }
      if (typeof cp.mensaje_bloqueo !== "string" || cp.mensaje_bloqueo.trim().length < 10) {
        errores.push(`«condicion_previa» de «${c.id}» debe incluir «mensaje_bloqueo».`);
      }
    }

    if (c.depende_de && !ids.has(c.depende_de)) {
      // Se revalida tras recolectar todos los IDs
    }
  }

  // Revalidar depende_de
  for (const c of Array.isArray(m.campos) ? m.campos : []) {
    if (c?.depende_de && !idsCasillas.has(c.depende_de)) {
      errores.push(`Campo «${c.id}» declara depende_de «${c.depende_de}», que no existe como casilla.`);
    }
  }

  // Condición previa a nivel de todo el documento (opcional)
  if (m.condicion_documento) {
    const cd = m.condicion_documento;
    if (typeof cd !== "object" || typeof cd.id !== "string" || !/^[a-z][a-z0-9_]*$/.test(cd.id)) {
      errores.push("«condicion_documento.id» debe ser un identificador válido en minúsculas y guiones bajos.");
    }
    if (typeof cd.pregunta !== "string" || cd.pregunta.trim().length < 10) {
      errores.push("«condicion_documento.pregunta» es obligatoria (mínimo 10 caracteres).");
    }
    if (!Array.isArray(cd.bloquea_si) || cd.bloquea_si.length < 1 || cd.bloquea_si.some((x) => !RESPUESTAS_COND.has(x))) {
      errores.push("«condicion_documento.bloquea_si» debe usar valores en: si, no, no_se.");
    }
    if (typeof cd.mensaje_bloqueo !== "string" || cd.mensaje_bloqueo.trim().length < 10) {
      errores.push("«condicion_documento.mensaje_bloqueo» es obligatorio.");
    }
  }

  // 3. Cuerpo y marcas [[...]]
  if (!doc.cuerpo || doc.cuerpo.length < 40) {
    errores.push("El cuerpo del documento está vacío o es demasiado breve.");
  }

  const usadas = new Set();
  for (const match of doc.cuerpo.matchAll(/\[\[(?:(casilla|si|si_condicion):)?([a-z][a-z0-9_]*)\]\]/g)) {
    const prefijo = match[1] || "";
    const id = match[2];
    if (!prefijo && MARCAS_RESERVADAS.has(id)) continue;
    if (prefijo === "si_condicion") {
      if (!RESPUESTAS_COND.has(id)) {
        errores.push(`Valor inválido en marca «${match[0]}»: use si, no o no_se.`);
      }
      if (!m.condicion_documento) {
        errores.push(`La marca «${match[0]}» requiere declarar «condicion_documento» en la ficha.`);
      }
      continue;
    }
    if (!ids.has(id)) {
      errores.push(`Marca huérfana en el cuerpo: «${match[0]}» no está declarada en «campos».`);
      continue;
    }
    if (prefijo === "casilla" && !idsCasillas.has(id)) {
      errores.push(`La marca «${match[0]}» apunta al campo «${id}», que no es de tipo «casilla».`);
    }
    usadas.add(id);
  }

  // Bloques [[solo_en_blanco]] y [[si_condicion:...]] equilibrados
  const aperturas = (doc.cuerpo.match(/\[\[solo_en_blanco\]\]/g) || []).length;
  const cierres = (doc.cuerpo.match(/\[\[\/solo_en_blanco\]\]/g) || []).length;
  if (aperturas !== cierres) errores.push("Los bloques [[solo_en_blanco]]…[[/solo_en_blanco]] no están equilibrados.");
  const apCond = (doc.cuerpo.match(/\[\[si_condicion:(?:si|no|no_se)\]\]/g) || []).length;
  const ciCond = (doc.cuerpo.match(/\[\[\/si_condicion\]\]/g) || []).length;
  if (apCond !== ciCond) errores.push("Los bloques [[si_condicion:...]]…[[/si_condicion]] no están equilibrados.");

  // minimo_casillas debe apuntar a un grupo con casillas
  if (m.minimo_casillas) {
    const g = m.minimo_casillas.grupo;
    const n = (m.campos || []).filter((c) => c?.tipo === "casilla" && c.grupo === g).length;
    if (!g || !(Number(m.minimo_casillas.cantidad) >= 1) || n < Number(m.minimo_casillas.cantidad)) {
      errores.push(`«minimo_casillas» apunta al grupo «${g}», que no tiene suficientes casillas.`);
    }
  }

  // Todo campo no derivado debe usarse en el cuerpo (salvo que alimente una fórmula derivada)
  const referenciadosPorFormula = new Set(
    (m.campos || [])
      .filter((c) => c?.tipo === "derivado" && typeof c.formula === "string" && c.formula.includes(":"))
      .map((c) => c.formula.split(":")[1])
  );
  for (const c of Array.isArray(m.campos) ? m.campos : []) {
    if (c?.id && !usadas.has(c.id) && !referenciadosPorFormula.has(c.id)) {
      errores.push(`Campo declarado «${c.id}» nunca se utiliza en el cuerpo del documento.`);
    }
  }

  // 4. Reglas de higiene pública
  for (const regla of PROHIBIDOS_CONTENIDO) {
    if (regla.re.test(contenidoMd)) {
      errores.push(regla.msg);
    }
  }

  return { valido: errores.length === 0, errores, doc, archivo: nombreArchivo };
}

// Ejecución CLI directa
const esCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (esCli) {
  const rutas = process.argv.slice(2);
  if (!rutas.length) {
    console.error("Uso: node estandar/validar.mjs <archivo.md> [...]");
    process.exit(2);
  }
  let todoOk = true;
  for (const ruta of rutas) {
    const abs = path.resolve(ruta);
    const contenido = fs.readFileSync(abs, "utf-8");
    const res = validarDocumento(contenido, ruta);
    if (res.valido) {
      console.log(`[OK]    ${ruta} (${res.doc.meta.id} · v${res.doc.meta.version} · ${res.doc.meta.campos.length} campos)`);
    } else {
      todoOk = false;
      console.error(`[ERROR] ${ruta}`);
      for (const e of res.errores) console.error(`  - ${e}`);
    }
  }
  process.exit(todoOk ? 0 : 1);
}
