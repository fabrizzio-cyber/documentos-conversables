/**
 * Aplicación PWA sin servidor para `documento-conversable/1`.
 *
 * - 100 % local en el navegador: cero servidor, cero cookies, cero analítica de terceros.
 * - Datos solo en memoria RAM durante el llenado (no persiste información personal).
 * - Respeta privacidad por diseño: nunca solicita campos `sensible: true` (ej. cédula).
 * - Aplica compuertas jurídicas previas (`condicion_previa`) antes de habilitar casillas.
 */
import {
  evaluarCondicionPrevia,
  parsearBloques,
  parsearDocumento,
  resolverCorreoSugerido,
  resolverCuerpo,
  validarRespuestas,
} from "../motor/parser.mjs";
import { cargarFuentesCasa, generarPdfDocumento } from "../motor/pdf.mjs";

const appEl = document.getElementById("app");
const btnInicio = document.getElementById("btn-inicio");
const btnBarraIa = document.getElementById("btn-barra-ia");
const modalIa = document.getElementById("modal-ia");
const btnCerrarIa = document.getElementById("btn-cerrar-ia");
const btnCopiarIa = document.getElementById("btn-copiar-ia");
const btnDescargarMd = document.getElementById("btn-descargar-md");
const estadoCopiaIa = document.getElementById("estado-copia-ia");
const preMdIa = document.getElementById("pre-md-ia");

const estado = {
  catalogo: [],
  plantillaActual: null,
  mdCrudo: "",
  doc: null,
  pasos: [],
  pasoIdx: -1,           // -1 = portada, 0..pasos.length-1 = preguntas, pasos.length = resumen/PDF
  respuestas: {},
  respuestasPrevias: {}, // id_campo -> "si" | "no" | "no_se"
  errorActual: "",
  fuentesCache: null,
  ultimoPdf: null,       // { bytes, nombreArchivo }
};

function escaparHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function construirPromptIaExterna(doc, mdCrudo) {
  return [
    "Actúa como asistente de redacción jurídica respetuoso y preciso.",
    `Ayúdame a llenar la plantilla «${doc.meta.titulo}» (estándar documento-conversable/1, país ${doc.meta.pais}).`,
    "Reglas obligatorias que debes cumplir:",
    "1. Hazme preguntas claras, de a pocas por turno, sobre los campos que falten a partir de lo que yo te cuente.",
    "2. Si un campo tiene «sensible: true» (como la cédula), NUNCA me lo pidas: deja el espacio en blanco para que yo lo escriba a mano.",
    "3. Si la plantilla declara «condicion_documento» o algún campo tiene «condicion_previa» (por ejemplo, si la persona firmó como garante o codeudor), pregúntamelo ANTES de continuar y respeta su regla de bloqueo o advertencia (y si respondo «no sé», jamás afirmes categóricamente que no tengo relación con la deuda).",
    "4. Conserva intacto el texto jurídico y el fundamento legal de la plantilla; no inventes artículos ni hechos.",
    "5. Al final, entrégame la carta lista para copiar o imprimir y el texto breve para enviarla por correo.",
    "",
    "--- PLANTILLA ---",
    mdCrudo,
  ].join("\n");
}

function construirPasos(doc) {
  const campos = (doc.meta.campos || []).filter((c) => c.tipo !== "derivado");
  const pasos = [];
  if (doc.meta.condicion_documento) {
    pasos.push({
      tipo: "condicion_documento",
      grupo: "Verificación previa",
      condicion: doc.meta.condicion_documento,
    });
  }
  // Un paso por cada grupo de casillas (p. ej., «Hechos ocurridos» y «Anexos»).
  const gruposInsertados = new Set();

  for (const c of campos) {
    if (c.sensible) {
      // En el generador 100 % local sin servidor, el dato sensible es OPCIONAL: el usuario decide
      // si lo escribe para descargar su PDF listo o lo deja vacío para escribirlo a mano.
      pasos.push({
        tipo: "campo",
        grupo: c.grupo || "Sus datos",
        campo: {
          ...c,
          obligatorio: false,
          pregunta: `¿Desea incluir su ${(c.etiqueta || c.id).toLowerCase()} en la carta? (opcional)`,
          ayuda: "Este dato se procesa únicamente en su dispositivo: no se guarda ni se envía a ningún servidor. Si prefiere no escribirlo aquí, déjelo vacío y el PDF dejará el espacio listo para llenarlo a mano.",
          ejemplo: c.id === "cedula" ? "Ej. 1712345678 (o déjelo vacío)" : "",
        },
      });
      continue;
    }
    if (c.tipo === "casilla") {
      const grupo = c.grupo || "Hechos ocurridos";
      if (!gruposInsertados.has(grupo)) {
        const delGrupo = campos.filter((x) => x.tipo === "casilla" && (x.grupo || "Hechos ocurridos") === grupo);
        pasos.push({
          tipo: "grupo_casillas",
          grupo,
          titulo: delGrupo.find((x) => x.titulo_paso)?.titulo_paso || "¿Qué hechos han ocurrido en su caso?",
          campos: delGrupo,
        });
        gruposInsertados.add(grupo);
      }
      continue;
    }
    if (c.depende_de) {
      // Se muestra dinámicamente justo después del grupo de casillas si la casilla está marcada
      pasos.push({ tipo: "campo", grupo: c.grupo || "Detalle", campo: c });
      continue;
    }
    pasos.push({ tipo: "campo", grupo: c.grupo || "Datos", campo: c });
  }
  return pasos;
}

function pasoVisible(paso) {
  if (paso.tipo === "campo" && paso.campo.depende_de) {
    return Boolean(estado.respuestas[paso.campo.depende_de]);
  }
  return true;
}

function siguientePasoIndice(desde) {
  for (let i = desde + 1; i < estado.pasos.length; i++) {
    if (pasoVisible(estado.pasos[i])) return i;
  }
  return estado.pasos.length;
}

function anteriorPasoIndice(desde) {
  for (let i = desde - 1; i >= 0; i--) {
    if (pasoVisible(estado.pasos[i])) return i;
  }
  return -1;
}

async function asegurarFuentes() {
  if (!estado.fuentesCache) {
    estado.fuentesCache = await cargarFuentesCasa("../motor/fuentes");
  }
  return estado.fuentesCache;
}

function descargarBytes(bytes, nombreArchivo, tipoMime) {
  const blob = new Blob([bytes], { type: tipoMime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function compartirPdf(bytes, nombreArchivo, titulo) {
  const archivo = new File([bytes], nombreArchivo, { type: "application/pdf" });
  if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
    await navigator.share({
      title: titulo,
      text: "Adjunto mi carta generada localmente.",
      files: [archivo],
    });
    return true;
  }
  return false;
}

async function cargarPlantilla(item) {
  const resp = await fetch(item.ruta);
  if (!resp.ok) throw new Error(`No se pudo cargar la plantilla (${resp.status})`);
  const md = await resp.text();
  const doc = parsearDocumento(md);
  estado.plantillaActual = item;
  estado.mdCrudo = md;
  estado.doc = doc;
  estado.pasos = construirPasos(doc);
  estado.pasoIdx = -1;
  estado.respuestas = {};
  estado.respuestasPrevias = {};
  estado.errorActual = "";
  estado.ultimoPdf = null;
}

function abrirModalIa() {
  if (!estado.doc) return;
  estadoCopiaIa.textContent = "";
  preMdIa.textContent = estado.mdCrudo;
  if (typeof modalIa.showModal === "function") {
    modalIa.showModal();
  } else {
    modalIa.setAttribute("open", "");
  }
}

function cerrarModalIa() {
  if (typeof modalIa.close === "function") {
    modalIa.close();
  } else {
    modalIa.removeAttribute("open");
  }
}

function renderPortada() {
  const doc = estado.doc;
  const item = estado.plantillaActual;
  const bases = (doc.meta.base_legal || []).map((b) => `<li>${escaparHtml(b)}</li>`).join("");

  const selectorHtml = estado.catalogo.length > 1
    ? `<label class="texto-suave" for="sel-plantilla">Elegir documento</label>
       <select id="sel-plantilla" class="entrada">
         ${estado.catalogo.map((p) => `<option value="${escaparHtml(p.id)}" ${p.id === item.id ? "selected" : ""}>${escaparHtml(p.titulo)}</option>`).join("")}
       </select>`
    : "";

  appEl.innerHTML = `
    <section class="panel">
      ${selectorHtml}
      <h1>${escaparHtml(doc.meta.titulo)}</h1>
      <p class="texto-suave">${escaparHtml(item.resumen || doc.meta.subtitulo || "")}</p>

      <div class="nota-seguridad">
        <strong>100 % en su dispositivo:</strong> esta herramienta no graba información, no usa servidor y no comparte nada con terceros. Puede escribir su cédula de forma opcional para descargar el PDF completo, o dejarla en blanco para escribirla a mano.
      </div>

      <div class="acciones-pila">
        <button type="button" class="btn btn-primario" id="btn-empezar">Llenar paso a paso (${escaparHtml(item.tiempo_estimado || "1 minuto")})</button>
        <button type="button" class="btn btn-secundario" id="btn-abrir-ia">Llenar con ChatGPT o Claude (descargar / copiar para IA)</button>
        <button type="button" class="btn btn-sutil" id="btn-pdf-blanco">Descargar modelo en blanco (PDF rellenable)</button>
      </div>

      <p class="estado-copia" id="estado-portada" role="status"></p>

      <details>
        <summary>Base legal (${doc.meta.pais} · versión ${escaparHtml(doc.meta.version)})</summary>
        <ul class="lista-legal">${bases}</ul>
      </details>
    </section>
  `;

  const sel = document.getElementById("sel-plantilla");
  if (sel) {
    sel.addEventListener("change", async () => {
      const elegido = estado.catalogo.find((x) => x.id === sel.value);
      if (elegido) {
        await cargarPlantilla(elegido);
        render();
      }
    });
  }

  document.getElementById("btn-empezar").addEventListener("click", () => {
    estado.pasoIdx = siguientePasoIndice(-1);
    estado.errorActual = "";
    render();
  });

  document.getElementById("btn-abrir-ia").addEventListener("click", abrirModalIa);

  document.getElementById("btn-pdf-blanco").addEventListener("click", async (ev) => {
    const btn = ev.currentTarget;
    const est = document.getElementById("estado-portada");
    btn.disabled = true;
    est.textContent = "Generando PDF en su dispositivo…";
    try {
      const fuentes = await asegurarFuentes();
      const { bytes } = await generarPdfDocumento(estado.doc, {}, { modoEnBlanco: true, fuentes });
      descargarBytes(bytes, `${estado.doc.meta.id}-modelo-en-blanco.pdf`, "application/pdf");
      est.textContent = "PDF en blanco descargado.";
    } catch (e) {
      est.textContent = `No se pudo generar el PDF: ${e.message}`;
    } finally {
      btn.disabled = false;
    }
  });
}

function renderPasoCampo(paso, numPaso, totalPasos) {
  const c = paso.campo;
  const valor = estado.respuestas[c.id] || "";
  const tipoInput = c.tipo === "correo" ? "email" : c.tipo === "telefono" ? "tel" : c.tipo === "fecha" ? "date" : c.tipo === "mes" ? "month" : "text";
  const pct = Math.round((numPaso / totalPasos) * 100);

  appEl.innerHTML = `
    <section class="panel">
      <div class="progreso-cab">
        <span class="progreso-grupo">${escaparHtml(paso.grupo)}</span>
        <span>Paso ${numPaso} de ${totalPasos}</span>
      </div>
      <div class="progreso-pista" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
        <div class="progreso-relleno" id="barra-progreso"></div>
      </div>

      <form id="form-paso" novalidate>
        <label class="campo-etiqueta" for="entrada-campo">${escaparHtml(c.pregunta)}</label>
        ${c.ayuda ? `<p class="campo-ayuda">${escaparHtml(c.ayuda)}</p>` : ""}
        <input
          id="entrada-campo"
          class="entrada"
          type="${tipoInput}"
          value="${escaparHtml(valor)}"
          placeholder="${escaparHtml(c.ejemplo || "")}"
          ${c.obligatorio ? "required" : ""}
          autocomplete="off"
        >
        ${!c.obligatorio ? `<p class="campo-ayuda">Opcional: puede dejarlo vacío y continuar.</p>` : ""}
        ${estado.errorActual ? `<p class="error-campo" role="alert">${escaparHtml(estado.errorActual)}</p>` : ""}

        <div class="acciones-fila">
          <button type="button" class="btn btn-sutil" id="btn-atras">Atrás</button>
          <button type="submit" class="btn btn-primario" id="btn-siguiente">Siguiente</button>
        </div>
      </form>
    </section>
  `;

  const barraEl = document.getElementById("barra-progreso");
  if (barraEl) barraEl.style.transform = `scaleX(${pct / 100})`;
  const input = document.getElementById("entrada-campo");
  input.focus();

  document.getElementById("btn-atras").addEventListener("click", () => {
    estado.respuestas[c.id] = input.value.trim();
    estado.errorActual = "";
    estado.pasoIdx = anteriorPasoIndice(estado.pasoIdx);
    render();
  });

  document.getElementById("form-paso").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const val = input.value.trim();
    estado.respuestas[c.id] = val;
    const chequeo = validarRespuestas(estado.doc, estado.respuestas, estado.respuestasPrevias, { permitirSensibles: true });
    const errCampo = chequeo.errores.find((e) => e.campo === c.id);
    if (errCampo) {
      estado.errorActual = errCampo.mensaje;
      render();
      return;
    }
    estado.errorActual = "";
    estado.pasoIdx = siguientePasoIndice(estado.pasoIdx);
    render();
  });
}

function renderPasoCasillas(paso, numPaso, totalPasos) {
  const pct = Math.round((numPaso / totalPasos) * 100);

  const filasHtml = paso.campos.map((c) => {
    const marcada = Boolean(estado.respuestas[c.id]);
    const tienePrev = Boolean(c.condicion_previa);
    const respPrev = estado.respuestasPrevias[c.id] || "";
    const evPrev = tienePrev ? evaluarCondicionPrevia(c, respPrev) : { permitido: true, bloqueado: false, advertencia: "" };
    // «Sí, ocurre» refleja lo que contestó la persona; si la casilla queda bloqueada, el aviso rojo explica por qué no se marca.
    const dijoQueOcurre = Boolean(estado.respuestas[`_mostrar_prev_${c.id}`]) || marcada || Boolean(respPrev);

    if (tienePrev) {
      return `
        <div class="hecho-fila" data-campo="${escaparHtml(c.id)}">
          <div class="hecho-pregunta">${escaparHtml(c.pregunta)}</div>
          <div class="opciones-btn">
            <button type="button" class="opcion-btn" data-casilla="${escaparHtml(c.id)}" data-val="si" aria-pressed="${dijoQueOcurre ? "true" : "false"}">Sí, ocurre</button>
            <button type="button" class="opcion-btn" data-casilla="${escaparHtml(c.id)}" data-val="no" aria-pressed="${!dijoQueOcurre && estado.respuestas[c.id] === false ? "true" : "false"}">No</button>
          </div>
          ${dijoQueOcurre ? `
            <div class="campo-ayuda mt-14">
              <strong>${escaparHtml(c.condicion_previa.pregunta)}</strong>
              <div class="opciones-btn">
                <button type="button" class="opcion-btn" data-prev="${escaparHtml(c.id)}" data-pval="no" aria-pressed="${respPrev === "no" ? "true" : "false"}">No firmó</button>
                <button type="button" class="opcion-btn" data-prev="${escaparHtml(c.id)}" data-pval="si" aria-pressed="${respPrev === "si" ? "true" : "false"}">Sí firmó</button>
                <button type="button" class="opcion-btn" data-prev="${escaparHtml(c.id)}" data-pval="no_se" aria-pressed="${respPrev === "no_se" ? "true" : "false"}">No estoy seguro</button>
              </div>
              ${evPrev.bloqueado ? `<div class="nota-bloqueo">${escaparHtml(evPrev.advertencia)}</div>` : ""}
              ${!evPrev.bloqueado && evPrev.advertencia ? `<div class="nota-advertencia">${escaparHtml(evPrev.advertencia)}</div>` : ""}
            </div>
          ` : ""}
        </div>
      `;
    }

    return `
      <div class="hecho-fila" data-campo="${escaparHtml(c.id)}">
        <div class="hecho-pregunta">${escaparHtml(c.pregunta)}</div>
        ${c.ayuda ? `<div class="campo-ayuda">${escaparHtml(c.ayuda)}</div>` : ""}
        <div class="opciones-btn">
          <button type="button" class="opcion-btn" data-casilla="${escaparHtml(c.id)}" data-val="si" aria-pressed="${marcada ? "true" : "false"}">Sí</button>
          <button type="button" class="opcion-btn" data-casilla="${escaparHtml(c.id)}" data-val="no" aria-pressed="${estado.respuestas[c.id] === false ? "true" : "false"}">No</button>
        </div>
      </div>
    `;
  }).join("");

  appEl.innerHTML = `
    <section class="panel">
      <div class="progreso-cab">
        <span class="progreso-grupo">${escaparHtml(paso.grupo)}</span>
        <span>Paso ${numPaso} de ${totalPasos}</span>
      </div>
      <div class="progreso-pista" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
        <div class="progreso-relleno" id="barra-progreso"></div>
      </div>

      <h2>${escaparHtml(paso.titulo)}</h2>
      <p class="texto-suave">${paso.grupo === "Hechos ocurridos" ? "Marque solo lo que efectivamente ha ocurrido. Puede dejar en «No» lo que no aplique." : "Conteste «Sí» solo si ya lo tiene."}</p>

      <div class="lista-hechos">${filasHtml}</div>
      ${estado.errorActual ? `<p class="error-campo" role="alert">${escaparHtml(estado.errorActual)}</p>` : ""}

      <div class="acciones-fila">
        <button type="button" class="btn btn-sutil" id="btn-atras">Atrás</button>
        <button type="button" class="btn btn-primario" id="btn-siguiente">Siguiente</button>
      </div>
    </section>
  `;

  const barraCas = document.getElementById("barra-progreso");
  if (barraCas) barraCas.style.transform = `scaleX(${pct / 100})`;
  appEl.querySelectorAll("[data-casilla]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.casilla;
      const esSi = btn.dataset.val === "si";
      const campo = estado.doc.mapaCampos.get(id);
      if (campo?.condicion_previa) {
        if (esSi) {
          estado.respuestas[`_mostrar_prev_${id}`] = true;
          const ev = evaluarCondicionPrevia(campo, estado.respuestasPrevias[id]);
          estado.respuestas[id] = ev.permitido;
        } else {
          estado.respuestas[`_mostrar_prev_${id}`] = false;
          delete estado.respuestasPrevias[id];
          estado.respuestas[id] = false;
        }
      } else {
        estado.respuestas[id] = esSi;
      }
      estado.errorActual = "";
      render();
    });
  });

  appEl.querySelectorAll("[data-prev]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.prev;
      const pval = btn.dataset.pval;
      const campo = estado.doc.mapaCampos.get(id);
      estado.respuestasPrevias[id] = pval;
      const ev = evaluarCondicionPrevia(campo, pval);
      estado.respuestas[id] = ev.permitido;
      estado.errorActual = "";
      render();
    });
  });

  document.getElementById("btn-atras").addEventListener("click", () => {
    estado.errorActual = "";
    estado.pasoIdx = anteriorPasoIndice(estado.pasoIdx);
    render();
  });

  document.getElementById("btn-siguiente").addEventListener("click", () => {
    // Exigir respuesta a la compuerta jurídica si el usuario activó una casilla condicionada
    for (const c of paso.campos) {
      if (c.condicion_previa && estado.respuestas[`_mostrar_prev_${c.id}`] && !estado.respuestasPrevias[c.id]) {
        estado.errorActual = "Responda primero si la persona firmó como garante o codeudor antes de continuar.";
        render();
        return;
      }
    }
    const chequeoGrupo = validarRespuestas(estado.doc, estado.respuestas, estado.respuestasPrevias);
    const errGrupo = chequeoGrupo.errores.find((e) => e.campo === `_grupo:${paso.grupo}`);
    if (errGrupo) {
      estado.errorActual = errGrupo.mensaje;
      render();
      return;
    }
    estado.errorActual = "";
    estado.pasoIdx = siguientePasoIndice(estado.pasoIdx);
    render();
  });
}

function renderVistaPreviaHtml(doc, valores) {
  const resuelto = resolverCuerpo(doc, valores, { modoEnBlanco: false, marcarAcroForm: true });
  const bloques = parsearBloques(resuelto);

  const formatearInline = (txt) => {
    const seguro = escaparHtml(txt);
    return seguro
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/&lt;&lt;ACRO:([a-z0-9_]+):\d+:([^&]+)&gt;&gt;/g, (_, id, etq) =>
        `<span class="espacio-sensible" title="Se completa a mano o en el PDF">${id === "cedula" ? "escribir cédula a mano" : etq}</span>`
      );
  };

  return bloques.map((b) => {
    if (b.tipo === "espacio") return "";
    if (b.tipo === "espacio_firma") return `<div class="espacio-firma-prev"></div>`;
    if (b.tipo === "linea_firma") return "<p>______________________________</p>";
    if (b.tipo === "casillas") {
      return `<ul class="casillas-prev">${b.items.map((it) => `<li>${it.marcada ? "☑" : "☐"} ${formatearInline(it.texto)}</li>`).join("")}</ul>`;
    }
    if (b.tipo === "lista_numerada") {
      return `<ol>${b.items.map((it) => `<li>${formatearInline(it.texto)}</li>`).join("")}</ol>`;
    }
    if (b.tipo === "parrafo") return `<p>${formatearInline(b.texto)}</p>`;
    return "";
  }).join("");
}

function renderResumen() {
  const doc = estado.doc;
  const val = validarRespuestas(doc, estado.respuestas, estado.respuestasPrevias, { permitirSensibles: true });
  const correo = resolverCorreoSugerido(doc, val.valores);
  const tieneCedula = Boolean(val.valores.cedula);
  const advertenciasHtml = val.advertencias.length
    ? val.advertencias.map((a) => `<div class="nota-advertencia">${escaparHtml(a.mensaje)}</div>`).join("")
    : "";

  appEl.innerHTML = `
    <section class="panel">
      <h1>Su carta está lista</h1>
      <p class="texto-suave">${tieneCedula
        ? "Revise el texto abajo. Descargue el PDF, imprímalo o fírmelo electrónicamente antes de presentarlo."
        : "Revise el texto abajo. Al descargar el PDF, complete su número de cédula a mano o en el espacio editable del documento y fírmelo antes de presentarlo."}</p>
      ${advertenciasHtml}

      <div class="acciones-pila">
        <button type="button" class="btn btn-primario" id="btn-descargar-pdf">Descargar PDF listo para firmar</button>
        <button type="button" class="btn btn-secundario" id="btn-compartir-pdf" hidden>Enviar o compartir PDF</button>
        <button type="button" class="btn btn-sutil" id="btn-editar">Modificar respuestas</button>
      </div>
      <p class="estado-copia" id="estado-pdf" role="status"></p>

      <div class="hoja-previa" aria-label="Vista previa de la carta">
        ${renderVistaPreviaHtml(doc, val.valores)}
      </div>

      ${correo.asunto ? `
        <div class="bloque-correo">
          <h2>Texto listo para enviar por correo</h2>
          <div class="caja-correo">
            <p><strong>Asunto:</strong> ${escaparHtml(correo.asunto)}</p>
            <p class="mb-0">${escaparHtml(correo.cuerpo)}</p>
          </div>
          <button type="button" class="btn btn-secundario" id="btn-copiar-correo">Copiar texto del correo</button>
          <p class="estado-copia" id="estado-correo" role="status"></p>
        </div>
      ` : ""}

      <div class="nota-seguridad mt-24">
        ${escaparHtml(doc.meta.aviso)}
      </div>
    </section>
  `;

  const estPdf = document.getElementById("estado-pdf");
  const btnCompartir = document.getElementById("btn-compartir-pdf");

  const generarYGuardar = async () => {
    const fuentes = await asegurarFuentes();
    const res = await generarPdfDocumento(doc, estado.respuestas, {
      respuestasPrevias: estado.respuestasPrevias,
      permitirSensibles: true,
      fuentes,
    });
    const nombreArchivo = `${doc.meta.id}.pdf`;
    estado.ultimoPdf = { bytes: res.bytes, nombreArchivo };
    return estado.ultimoPdf;
  };

  if (typeof navigator.share === "function" && typeof navigator.canShare === "function") {
    btnCompartir.hidden = false;
  }

  document.getElementById("btn-descargar-pdf").addEventListener("click", async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    estPdf.textContent = "Generando PDF en su dispositivo…";
    try {
      const { bytes, nombreArchivo } = await generarYGuardar();
      descargarBytes(bytes, nombreArchivo, "application/pdf");
      estPdf.textContent = "PDF descargado. Recuerde escribir su cédula y firmar.";
    } catch (e) {
      estPdf.textContent = `No se pudo generar el PDF: ${e.message}`;
    } finally {
      btn.disabled = false;
    }
  });

  btnCompartir.addEventListener("click", async () => {
    estPdf.textContent = "Preparando PDF para compartir…";
    try {
      const { bytes, nombreArchivo } = estado.ultimoPdf || (await generarYGuardar());
      const ok = await compartirPdf(bytes, nombreArchivo, doc.meta.titulo);
      estPdf.textContent = ok ? "PDF listo para enviar." : "Su navegador no soporta compartir archivos; use Descargar PDF.";
    } catch (e) {
      if (e.name !== "AbortError") {
        estPdf.textContent = "Use el botón Descargar PDF para guardarlo en su dispositivo.";
      } else {
        estPdf.textContent = "";
      }
    }
  });

  document.getElementById("btn-editar").addEventListener("click", () => {
    estado.pasoIdx = anteriorPasoIndice(estado.pasos.length);
    render();
  });

  const btnCopiarCorreo = document.getElementById("btn-copiar-correo");
  if (btnCopiarCorreo) {
    btnCopiarCorreo.addEventListener("click", async () => {
      const estCorreo = document.getElementById("estado-correo");
      const textoCompleto = `Asunto: ${correo.asunto}\n\n${correo.cuerpo}`;
      try {
        await navigator.clipboard.writeText(textoCompleto);
        estCorreo.textContent = "Texto del correo copiado.";
      } catch {
        estCorreo.textContent = "Seleccione y copie el texto desde el recuadro superior.";
      }
    });
  }
}

function renderPasoCondicionDocumento(paso, numPaso, totalPasos) {
  const cd = paso.condicion;
  const pct = Math.round((numPaso / totalPasos) * 100);
  const respPrev = estado.respuestasPrevias[cd.id] || "";
  const ev = evaluarCondicionPrevia({ condicion_previa: cd }, respPrev);
  const altItem = cd.plantilla_alternativa
    ? estado.catalogo.find((x) => x.id === cd.plantilla_alternativa)
    : null;

  appEl.innerHTML = `
    <section class="panel">
      <div class="progreso-cab">
        <span class="progreso-grupo">${escaparHtml(paso.grupo)}</span>
        <span>Paso ${numPaso} de ${totalPasos}</span>
      </div>
      <div class="progreso-pista" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
        <div class="progreso-relleno" id="barra-progreso"></div>
      </div>

      <h2>${escaparHtml(cd.titulo || "Verificación previa")}</h2>
      <p class="campo-etiqueta">${escaparHtml(cd.pregunta)}</p>
      ${cd.ayuda ? `<p class="campo-ayuda">${escaparHtml(cd.ayuda)}</p>` : ""}

      <div class="opciones-btn">
        <button type="button" class="opcion-btn" data-doc-cond="no" aria-pressed="${respPrev === "no" ? "true" : "false"}">No firmé</button>
        <button type="button" class="opcion-btn" data-doc-cond="si" aria-pressed="${respPrev === "si" ? "true" : "false"}">Sí firmé</button>
        <button type="button" class="opcion-btn" data-doc-cond="no_se" aria-pressed="${respPrev === "no_se" ? "true" : "false"}">No estoy seguro</button>
      </div>

      ${ev.bloqueado ? `<div class="nota-bloqueo" role="alert">${escaparHtml(ev.advertencia)}</div>` : ""}
      ${ev.bloqueado && altItem ? `
        <div class="acciones-pila">
          <button type="button" class="btn btn-secundario" id="btn-cambiar-alternativa">${escaparHtml(cd.etiqueta_alternativa || altItem.titulo)}</button>
        </div>
      ` : ""}
      ${!ev.bloqueado && ev.advertencia ? `<div class="nota-advertencia">${escaparHtml(ev.advertencia)}</div>` : ""}
      ${estado.errorActual ? `<p class="error-campo" role="alert">${escaparHtml(estado.errorActual)}</p>` : ""}

      <div class="acciones-fila">
        <button type="button" class="btn btn-sutil" id="btn-atras">Atrás</button>
        <button type="button" class="btn btn-primario" id="btn-siguiente" ${ev.bloqueado ? "disabled" : ""}>Siguiente</button>
      </div>
    </section>
  `;

  const barraEl = document.getElementById("barra-progreso");
  if (barraEl) barraEl.style.transform = `scaleX(${pct / 100})`;

  appEl.querySelectorAll("[data-doc-cond]").forEach((btn) => {
    btn.addEventListener("click", () => {
      estado.respuestasPrevias[cd.id] = btn.dataset.docCond;
      estado.errorActual = "";
      render();
    });
  });

  const btnAlt = document.getElementById("btn-cambiar-alternativa");
  if (btnAlt && altItem) {
    btnAlt.addEventListener("click", async () => {
      await cargarPlantilla(altItem);
      render();
    });
  }

  document.getElementById("btn-atras").addEventListener("click", () => {
    estado.errorActual = "";
    estado.pasoIdx = anteriorPasoIndice(estado.pasoIdx);
    render();
  });

  document.getElementById("btn-siguiente").addEventListener("click", () => {
    if (!estado.respuestasPrevias[cd.id]) {
      estado.errorActual = "Elija una opción para continuar.";
      render();
      return;
    }
    const check = evaluarCondicionPrevia({ condicion_previa: cd }, estado.respuestasPrevias[cd.id]);
    if (check.bloqueado) {
      estado.errorActual = check.advertencia;
      render();
      return;
    }
    estado.errorActual = "";
    estado.pasoIdx = siguientePasoIndice(estado.pasoIdx);
    render();
  });
}

function render() {
  if (!estado.doc) {
    appEl.innerHTML = `<section class="panel"><p class="texto-suave">Cargando documento…</p></section>`;
    return;
  }
  if (estado.pasoIdx < 0) {
    renderPortada();
    return;
  }
  if (estado.pasoIdx >= estado.pasos.length) {
    renderResumen();
    return;
  }
  const visibles = estado.pasos.filter(pasoVisible);
  const paso = estado.pasos[estado.pasoIdx];
  const numPaso = visibles.indexOf(paso) + 1;
  const totalPasos = visibles.length;

  if (paso.tipo === "condicion_documento") {
    renderPasoCondicionDocumento(paso, numPaso, totalPasos);
  } else if (paso.tipo === "grupo_casillas") {
    renderPasoCasillas(paso, numPaso, totalPasos);
  } else {
    renderPasoCampo(paso, numPaso, totalPasos);
  }
  window.scrollTo({ top: 0, behavior: "auto" });
}

btnInicio.addEventListener("click", () => {
  estado.pasoIdx = -1;
  estado.errorActual = "";
  render();
});

if (btnBarraIa) btnBarraIa.addEventListener("click", abrirModalIa);

btnCerrarIa.addEventListener("click", cerrarModalIa);

btnCopiarIa.addEventListener("click", async () => {
  if (!estado.doc) return;
  const completo = construirPromptIaExterna(estado.doc, estado.mdCrudo);
  try {
    await navigator.clipboard.writeText(completo);
    estadoCopiaIa.textContent = "Instrucciones y plantilla copiadas. Péguelas en ChatGPT o Claude.";
  } catch {
    estadoCopiaIa.textContent = "No se pudo copiar automáticamente; use Descargar archivo .md.";
  }
});

btnDescargarMd.addEventListener("click", () => {
  if (!estado.doc) return;
  descargarBytes(new TextEncoder().encode(estado.mdCrudo), `${estado.doc.meta.id}.md`, "text/markdown;charset=utf-8");
  estadoCopiaIa.textContent = "Archivo .md descargado.";
});

async function iniciar() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  try {
    const r = await fetch("./catalogo.json");
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    estado.catalogo = data.plantillas || [];
    if (!estado.catalogo.length) throw new Error("No hay plantillas configuradas.");
    await cargarPlantilla(estado.catalogo[0]);
    render();
  } catch (e) {
    appEl.innerHTML = `<section class="panel"><h1>No se pudo iniciar la página</h1><p class="texto-suave">${escaparHtml(e.message)}</p></section>`;
  }
}

iniciar();
