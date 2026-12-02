/**
 * Motor de lectura, validación de respuestas y resolución de plantillas
 * en estándar `documento-conversable/1`.
 *
 * Cero dependencias externas: funciona idéntico en Node 24 y en navegadores móviles (PWA).
 */

const MESES_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/**
 * Formatea una fecha (Date o "AAAA-MM-DD") en español formal: "1 de diciembre de 2026".
 */
export function formatearFechaLarga(fecha = new Date()) {
  let d;
  if (fecha instanceof Date) {
    d = fecha;
  } else if (typeof fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fecha.trim())) {
    const [anio, mes, dia] = fecha.trim().split("-").map(Number);
    if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return fecha.trim();
    return `${dia} de ${MESES_ES[mes - 1]} de ${anio}`;
  } else {
    return String(fecha || "").trim();
  }
  return `${d.getDate()} de ${MESES_ES[d.getMonth()]} de ${d.getFullYear()}`;
}

/**
 * Formatea un campo `tipo: mes`.
 *  - "AAAA-MM"     → "octubre de 2026"          (para «Desde octubre de 2026»)
 *  - "AAAA-MM-DD"  → "el 15 de octubre de 2026"  (para «Desde el 15 de octubre de 2026»)
 *  - texto libre (p. ej., lo que propone una IA: «octubre de 2026») se conserva tal cual.
 * Devuelve { texto, valido }.
 */
export function formatearMes(valor) {
  const t = String(valor || "").trim();
  let m = t.match(/^(\d{4})-(\d{2})$/);
  if (m) {
    const mes = Number(m[2]);
    if (mes < 1 || mes > 12) return { texto: t, valido: false };
    return { texto: `${MESES_ES[mes - 1]} de ${m[1]}`, valido: true };
  }
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const dt = new Date(a, mes - 1, d);
    if (dt.getFullYear() !== a || dt.getMonth() !== mes - 1 || dt.getDate() !== d) return { texto: t, valido: false };
    return { texto: `el ${d} de ${MESES_ES[mes - 1]} de ${a}`, valido: true };
  }
  return { texto: t, valido: true };
}

/**
 * Convierte un valor escalar YAML simple en su tipo nativo JS.
 */
function parsearEscalar(crudo) {
  const s = crudo.trim();
  if (!s) return "";
  if (s === "true") return true;
  if (s === "false") return false;
  if (s === "null" || s === "~") return null;
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    const inner = s.slice(1, -1);
    return s.startsWith('"')
      ? inner.replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\\\/g, "\\")
      : inner.replace(/''/g, "'");
  }
  if (s.startsWith("[") && s.endsWith("]")) {
    const contenido = s.slice(1, -1).trim();
    if (!contenido) return [];
    return contenido.split(",").map((x) => parsearEscalar(x));
  }
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s);
  return s;
}

/**
 * Quita comentarios YAML al final de una línea respetando comillas.
 */
function limpiarComentario(linea) {
  let enComilla = null;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (enComilla) {
      if (ch === enComilla && linea[i - 1] !== "\\") enComilla = null;
    } else if (ch === '"' || ch === "'") {
      enComilla = ch;
    } else if (ch === "#" && (i === 0 || /\s/.test(linea[i - 1]))) {
      return linea.slice(0, i).trimEnd();
    }
  }
  return linea.trimEnd();
}

/**
 * Parser YAML determinista enfocado al subconjunto usado por `documento-conversable/1`:
 * mapas anidados, listas de escalares o mapas, bloques multilínea (`>` y `|`), comillas y booleanos.
 */
export function parsearYaml(texto) {
  const lineasCrudas = texto.replace(/\r\n/g, "\n").split("\n");
  const lineas = [];
  for (let i = 0; i < lineasCrudas.length; i++) {
    const raw = lineasCrudas[i];
    if (/^\s*$/.test(raw) || /^\s*#/.test(raw)) {
      lineas.push({ num: i + 1, vacia: true, indent: 0, texto: "" });
      continue;
    }
    const limpia = limpiarComentario(raw);
    const indent = limpia.match(/^ */)[0].length;
    lineas.push({ num: i + 1, vacia: false, indent, texto: limpia.slice(indent), raw });
  }

  let idx = 0;
  function saltarVacias() {
    while (idx < lineas.length && lineas[idx].vacia) idx++;
  }

  function leerBloqueMultilinea(indentBase, estilo) {
    const partes = [];
    let indentBloque = null;
    while (idx < lineas.length) {
      const l = lineas[idx];
      if (l.vacia) {
        partes.push("");
        idx++;
        continue;
      }
      if (l.indent <= indentBase) break;
      if (indentBloque === null) indentBloque = l.indent;
      partes.push(l.raw.slice(Math.min(indentBloque, l.raw.length)));
      idx++;
    }
    while (partes.length && partes[partes.length - 1] === "") partes.pop();
    if (estilo === "|") return partes.join("\n");
    // Folded scalar (`>`): une líneas simples con espacio, conserva párrafos vacíos como salto
    const out = [];
    let parrafo = [];
    for (const p of partes) {
      if (p.trim() === "") {
        if (parrafo.length) {
          out.push(parrafo.join(" "));
          parrafo = [];
        }
        out.push("");
      } else {
        parrafo.push(p.trim());
      }
    }
    if (parrafo.length) out.push(parrafo.join(" "));
    return out.join("\n").trim();
  }

  function parsearNodo(indentEsperado) {
    saltarVacias();
    if (idx >= lineas.length) return null;
    if (lineas[idx].texto.startsWith("- ") || lineas[idx].texto === "-") {
      return parsearLista(lineas[idx].indent);
    }
    return parsearMapa(indentEsperado);
  }

  function parsearLista(indentLista) {
    const arr = [];
    while (true) {
      saltarVacias();
      if (idx >= lineas.length) break;
      const l = lineas[idx];
      if (l.indent < indentLista) break;
      if (l.indent !== indentLista || !(l.texto.startsWith("- ") || l.texto === "-")) break;
      const resto = l.texto === "-" ? "" : l.texto.slice(2).trim();
      idx++;
      if (!resto) {
        saltarVacias();
        if (idx < lineas.length && lineas[idx].indent > indentLista) {
          arr.push(parsearNodo(lineas[idx].indent));
        } else {
          arr.push(null);
        }
        continue;
      }
      // ¿Elemento de lista que inicia un objeto (`- id: ciudad`)?
      const mObj = resto.match(/^([a-zA-Z0-9_-]+)\s*:(?:\s*(.*))?$/);
      if (mObj) {
        const obj = {};
        const clave = mObj[1];
        const val = (mObj[2] || "").trim();
        if (val === ">" || val === "|") {
          obj[clave] = leerBloqueMultilinea(indentLista + 1, val);
        } else if (val === "") {
          saltarVacias();
          if (idx < lineas.length && lineas[idx].indent > indentLista + 2) {
            obj[clave] = parsearNodo(lineas[idx].indent);
          } else {
            obj[clave] = "";
          }
        } else {
          obj[clave] = parsearEscalar(val);
        }
        // Resto de propiedades del mismo elemento de lista
        saltarVacias();
        if (idx < lineas.length && lineas[idx].indent > indentLista) {
          const extra = parsearMapa(lineas[idx].indent);
          Object.assign(obj, extra);
        }
        arr.push(obj);
      } else {
        arr.push(parsearEscalar(resto));
      }
    }
    return arr;
  }

  function parsearMapa(indentMapa) {
    const obj = {};
    while (true) {
      saltarVacias();
      if (idx >= lineas.length) break;
      const l = lineas[idx];
      if (l.indent < indentMapa) break;
      if (l.indent > indentMapa) {
        throw new Error(`Indentación YAML inesperada en línea ${l.num}: "${l.texto}"`);
      }
      if (l.texto.startsWith("- ")) break;
      const m = l.texto.match(/^([a-zA-Z0-9_-]+)\s*:(?:\s*(.*))?$/);
      if (!m) {
        throw new Error(`Línea YAML inválida en línea ${l.num}: "${l.texto}"`);
      }
      const clave = m[1];
      const val = (m[2] || "").trim();
      idx++;
      if (val === ">" || val === "|") {
        obj[clave] = leerBloqueMultilinea(indentMapa, val);
      } else if (val === "") {
        saltarVacias();
        if (idx < lineas.length && lineas[idx].indent > indentMapa) {
          obj[clave] = parsearNodo(lineas[idx].indent);
        } else {
          obj[clave] = "";
        }
      } else {
        obj[clave] = parsearEscalar(val);
      }
    }
    return obj;
  }

  saltarVacias();
  if (idx >= lineas.length) return {};
  return parsearMapa(lineas[idx].indent);
}

/**
 * Lee un archivo Markdown en estándar `documento-conversable/1`.
 * Devuelve `{ meta, cuerpo, mapaCampos }`.
 */
export function parsearDocumento(contenidoMd) {
  const norm = String(contenidoMd || "").replace(/\r\n/g, "\n");
  const m = norm.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) {
    throw new Error("El documento debe iniciar con una ficha YAML delimitada por líneas '---'.");
  }
  const meta = parsearYaml(m[1]);
  const cuerpo = m[2].trim();
  const mapaCampos = new Map();
  if (Array.isArray(meta.campos)) {
    for (const c of meta.campos) {
      if (c && typeof c.id === "string") mapaCampos.set(c.id, c);
    }
  }
  return { meta, cuerpo, mapaCampos };
}

/**
 * Evalúa la compuerta jurídica previa de un campo (ej. garante/codeudor).
 * respuestaPrev: "si" | "no" | "no_se" | undefined
 */
export function evaluarCondicionPrevia(campo, respuestaPrev) {
  const cp = campo?.condicion_previa;
  if (!cp) return { permitido: true, bloqueado: false, advertencia: "" };
  const r = String(respuestaPrev || "").toLowerCase();
  if (!r) return { permitido: false, bloqueado: false, pendiente: true, advertencia: "" };
  if (Array.isArray(cp.bloquea_si) && cp.bloquea_si.includes(r)) {
    return { permitido: false, bloqueado: true, advertencia: cp.mensaje_bloqueo };
  }
  if (Array.isArray(cp.advierte_si) && cp.advierte_si.includes(r)) {
    return { permitido: true, bloqueado: false, advertencia: cp.mensaje_advertencia || "" };
  }
  return { permitido: true, bloqueado: false, advertencia: "" };
}

/**
 * Valida las respuestas del usuario contra la ficha de campos.
 * Reglas duras:
 *  - Los campos `sensible: true` se ignoran siempre (jamás se incorporan al texto).
 *  - Si una casilla está bloqueada por su `condicion_previa`, se fuerza a `false`.
 */
export function validarRespuestas(
  doc,
  respuestas = {},
  respuestasPrevias = {},
  { modoEnBlanco = false, permitirSensibles = false, fechaReferencia = new Date() } = {}
) {
  const errores = [];
  const advertencias = [];
  const valores = {};

  for (const campo of doc.meta.campos || []) {
    if (campo.sensible && !permitirSensibles) {
      // Para IA externa / MCP: jamás se incorpora un campo sensible.
      valores[campo.id] = "";
      continue;
    }
    if (campo.tipo === "derivado") continue;

    if (campo.depende_de && !valores[campo.depende_de]) {
      valores[campo.id] = "";
      continue;
    }

    if (campo.tipo === "casilla") {
      const ev = evaluarCondicionPrevia(campo, respuestasPrevias[campo.id]);
      if (ev.bloqueado) {
        valores[campo.id] = false;
        if (respuestas[campo.id]) {
          advertencias.push({ campo: campo.id, mensaje: ev.advertencia });
        }
      } else {
        valores[campo.id] = Boolean(respuestas[campo.id]);
        if (valores[campo.id] && ev.advertencia) {
          advertencias.push({ campo: campo.id, mensaje: ev.advertencia });
        }
      }
      continue;
    }

    const crudo = respuestas[campo.id];
    const texto = crudo == null ? "" : String(crudo).trim();

    if (!modoEnBlanco && campo.obligatorio && !texto) {
      errores.push({ campo: campo.id, mensaje: `Falta completar: ${campo.etiqueta || campo.pregunta || campo.id}.` });
      valores[campo.id] = "";
      continue;
    }

    if (texto) {
      if (campo.tipo === "mes") {
        const r = formatearMes(texto);
        if (!r.valido) errores.push({ campo: campo.id, mensaje: `La fecha indicada en «${campo.etiqueta || campo.id}» no es válida.` });
        valores[campo.id] = r.texto;
      } else if (campo.tipo === "fecha" && /^\d{4}-\d{2}-\d{2}$/.test(texto)) {
        const [a, m, d] = texto.split("-").map(Number);
        const dt = new Date(a, m - 1, d);
        if (dt.getFullYear() !== a || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
          errores.push({ campo: campo.id, mensaje: `La fecha indicada en «${campo.etiqueta || campo.id}» no es válida.` });
        }
        valores[campo.id] = formatearFechaLarga(texto);
      } else if (campo.tipo === "correo" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto)) {
        errores.push({ campo: campo.id, mensaje: "El correo electrónico no tiene un formato válido." });
        valores[campo.id] = texto;
      } else if (campo.tipo === "telefono" && texto.replace(/[^\d+]/g, "").length < 7) {
        errores.push({ campo: campo.id, mensaje: "El número de teléfono parece incompleto." });
        valores[campo.id] = texto;
      } else if (campo.patron && !new RegExp(campo.patron).test(texto)) {
        errores.push({ campo: campo.id, mensaje: `El valor de «${campo.etiqueta || campo.id}» no cumple el formato esperado.` });
        valores[campo.id] = texto;
      } else {
        valores[campo.id] = texto;
      }
    } else {
      valores[campo.id] = "";
    }
  }

  // Compuerta previa a nivel de documento (p. ej., verificar si el tercero firmó como garante)
  let bloqueadoDocumento = false;
  const condDoc = doc.meta.condicion_documento;
  if (condDoc) {
    const respDoc = String(respuestasPrevias[condDoc.id] || respuestasPrevias._documento || "").toLowerCase();
    valores._condicion_documento = respDoc;
    if (!modoEnBlanco) {
      if (!respDoc) {
        errores.push({ campo: `_condicion:${condDoc.id}`, mensaje: "Responda primero la verificación previa antes de continuar." });
      } else {
        const evDoc = evaluarCondicionPrevia({ condicion_previa: condDoc }, respDoc);
        if (evDoc.bloqueado) {
          bloqueadoDocumento = true;
          errores.push({ campo: `_condicion:${condDoc.id}`, mensaje: evDoc.advertencia });
        } else if (evDoc.advertencia) {
          advertencias.push({ campo: condDoc.id, mensaje: evDoc.advertencia });
        }
      }
    }
  }

  // Mínimo de casillas marcadas en un grupo (p. ej., al menos un hecho en la carta llena)
  const minimo = doc.meta.minimo_casillas;
  if (!modoEnBlanco && minimo && minimo.grupo && Number(minimo.cantidad) > 0) {
    const marcadas = (doc.meta.campos || []).filter((c) => c.tipo === "casilla" && c.grupo === minimo.grupo && valores[c.id]).length;
    if (marcadas < Number(minimo.cantidad)) {
      errores.push({ campo: `_grupo:${minimo.grupo}`, mensaje: minimo.mensaje || `Marque al menos ${minimo.cantidad} opción en «${minimo.grupo}».` });
    }
  }

  // Campos derivados deterministas
  for (const campo of doc.meta.campos || []) {
    if (campo.tipo !== "derivado") continue;
    if (campo.formula === "fecha_larga_hoy") {
      valores[campo.id] = modoEnBlanco ? (campo.valor_en_blanco || "[día] de [mes] de [año]") : formatearFechaLarga(fechaReferencia);
    } else if (campo.formula && campo.formula.startsWith("mayusculas:")) {
      const ref = campo.formula.split(":")[1];
      const base = valores[ref] || "";
      valores[campo.id] = base ? base.toUpperCase() : (campo.valor_en_blanco || "");
    }
  }

  return { valido: errores.length === 0, bloqueadoDocumento, errores, advertencias, valores };
}

/**
 * Resuelve el cuerpo Markdown sustituyendo `[[si:id]]...[[/si]]`, `[[casilla:id]]` y `[[id]]`.
 * Para campos vacíos o `sensible: true`, inserta un marcador especial `<<ACRO:id:etiqueta>>`
 * si `marcarAcroForm` es true (usado por el motor PDF) o el texto en blanco legible.
 */
export function resolverCuerpo(doc, valores, { modoEnBlanco = false, marcarAcroForm = false } = {}) {
  let texto = doc.cuerpo;

  // 0. Fragmentos solo para el modelo en blanco: [[solo_en_blanco]]...[[/solo_en_blanco]]
  texto = texto.replace(/\[\[solo_en_blanco\]\]([\s\S]*?)\[\[\/solo_en_blanco\]\]/g, (_, contenido) => (modoEnBlanco ? contenido : ""));

  // 0b. Variantes según condicion_documento: [[si_condicion:no]]...[[/si_condicion]]
  const condVal = modoEnBlanco ? "no" : String(valores._condicion_documento || "no").toLowerCase();
  texto = texto.replace(/\[\[si_condicion:(si|no|no_se)\]\]([\s\S]*?)\[\[\/si_condicion\]\]/g, (_, esperado, contenido) =>
    condVal === esperado ? contenido : ""
  );

  // 1. Condicionales [[si:id]]...[[/si]]
  texto = texto.replace(/\[\[si:([a-z][a-z0-9_]*)\]\]([\s\S]*?)\[\[\/si\]\]/g, (_, id, contenido) => {
    const val = valores[id];
    if (modoEnBlanco) return contenido;
    return val ? contenido : "";
  });

  // 2. Casillas [[casilla:id]]
  texto = texto.replace(/\[\[casilla:([a-z][a-z0-9_]*)\]\]/g, (_, id) => {
    const marcada = !modoEnBlanco && Boolean(valores[id]);
    return marcada ? "<<BOX:1>>" : "<<BOX:0>>";
  });

  // 2b. En el documento llenado solo constan los hechos que ocurrieron: se omiten las casillas no marcadas.
  if (!modoEnBlanco) {
    texto = texto.replace(/^-\s*<<BOX:0>>.*(?:\n|$)/gm, "");
    texto = texto.replace(/\n{3,}/g, "\n\n");
  }

  // 3. Campos [[id]]
  texto = texto.replace(/\[\[([a-z][a-z0-9_]*)\]\]/g, (_, id) => {
    const campo = doc.mapaCampos.get(id);
    if (!campo) return `[[${id}]]`;
    const val = valores[id];
    if (!val) {
      const etq = campo.valor_en_blanco || `[${campo.etiqueta || id}]`;
      if (marcarAcroForm) {
        const ancho = campo.sensible ? 115 : (id === "entidad" ? 210 : 120);
        return `<<ACRO:${id}:${ancho}:${etq}>>`;
      }
      return etq;
    }
    return String(val);
  });

  return texto;
}

/**
 * Convierte el cuerpo resuelto en bloques semánticos listos para el renderizador PDF o vista previa HTML.
 */
export function parsearBloques(textoResuelto) {
  const lineas = textoResuelto.replace(/\r\n/g, "\n").split("\n");
  const bloques = [];
  let i = 0;

  while (i < lineas.length) {
    const l = lineas[i];
    if (!l.trim()) {
      bloques.push({ tipo: "espacio" });
      i++;
      continue;
    }
    if (l.trim() === "---") {
      bloques.push({ tipo: "regla" });
      i++;
      continue;
    }
    if (l.trim() === "&nbsp;") {
      bloques.push({ tipo: "espacio_firma" });
      i++;
      continue;
    }
    if (/^_{10,}$/.test(l.trim())) {
      bloques.push({ tipo: "linea_firma" });
      i++;
      continue;
    }
    const mCas = l.match(/^-\s*<<BOX:(0|1)>>\s*(.+)$/);
    if (mCas) {
      const items = [];
      while (i < lineas.length) {
        const m = lineas[i].match(/^-\s*<<BOX:(0|1)>>\s*(.+)$/);
        if (!m) break;
        items.push({ marcada: m[1] === "1", texto: m[2].trim() });
        i++;
      }
      bloques.push({ tipo: "casillas", items });
      continue;
    }
    const mNum = l.match(/^(\d+)\.\s+(.+)$/);
    if (mNum) {
      const items = [];
      while (i < lineas.length) {
        const m = lineas[i].match(/^(\d+)\.\s+(.+)$/);
        if (!m) break;
        items.push({ numero: m[1], texto: m[2].trim() });
        i++;
      }
      bloques.push({ tipo: "lista_numerada", items });
      continue;
    }
    // Párrafo normal (puede tener **negritas** y <<ACRO:...>>)
    bloques.push({ tipo: "parrafo", texto: l.trim() });
    i++;
  }
  return bloques;
}

/**
 * Genera un correo sugerido listo para copiar/pegar sustituyendo los campos en `asunto_correo` y `cuerpo_correo`.
 */
export function resolverCorreoSugerido(doc, valores) {
  const sustituir = (tpl) =>
    String(tpl || "").replace(/\[\[([a-z][a-z0-9_]*)\]\]/g, (_, id) => {
      const campo = doc.mapaCampos.get(id);
      if (!campo || campo.sensible) return "[completar]";
      return valores[id] || campo.valor_en_blanco || `[${campo.etiqueta || id}]`;
    });
  return {
    asunto: sustituir(doc.meta.asunto_correo),
    cuerpo: sustituir(doc.meta.cuerpo_correo),
  };
}
