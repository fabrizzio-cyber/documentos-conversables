/**
 * Motor PDF offline (Node 24 + navegadores móviles / PWA) para `documento-conversable/1`.
 *
 * Diseño editorial de la casa (Fabrizio Zavala · Innovación Legal):
 *  - Paleta: azul institucional #2B3357, dorado #C9A253, tinta profunda #1B2238, pie #6B7080.
 *  - Tipografías OFL empaquetadas localmente (sin CDN): Charis SIL Regular/Bold + Montserrat Regular.
 *  - Maquetación A4 con justificado tipográfico limpio, listas numeradas con sangría francesa,
 *    casillas vectoriales marcadas/desmarcadas, espacio de firma y campos AcroForm rellenables
 *    en los datos sensibles dejados en blanco (como la cédula) o en modo «modelo en blanco».
 */
import { PDFDocument, rgb, fontkit } from "./vendor/pdf-bundle.mjs";
import { parsearBloques, resolverCuerpo, validarRespuestas } from "./parser.mjs";

const A4_W = 595.28;
const A4_H = 841.89;
const MARGEN_X = 62.36;          // 22 mm
const MARGEN_SUP = 56.0;         // ~19.7 mm
const MARGEN_INF = 62.0;         // ~21.8 mm (reserva pie de página limpio)
const ANCHO_UTIL = A4_W - MARGEN_X * 2;

const COLOR_AZUL = rgb(0x2b / 255, 0x33 / 255, 0x57 / 255);      // #2B3357
const COLOR_DORADO = rgb(0xc9 / 255, 0xa2 / 255, 0x53 / 255);    // #C9A253
const COLOR_TINTA = rgb(0x1b / 255, 0x22 / 255, 0x38 / 255);     // #1B2238
const COLOR_NEGRITA = rgb(0x11 / 255, 0x15 / 255, 0x24 / 255);   // #111524
const COLOR_PIE = rgb(0x6b / 255, 0x70 / 255, 0x80 / 255);       // #6B7080
const COLOR_LINEA_PIE = rgb(0xd9 / 255, 0xd4 / 255, 0xc7 / 255); // #D9D4C7
const COLOR_ACRO_BG = rgb(0xf6 / 255, 0xf7 / 255, 0xfa / 255);
const COLOR_ACRO_BORDE = rgb(0xb8 / 255, 0xc0 / 255, 0xd4 / 255);
const COLOR_BLANCO = rgb(1, 1, 1);

const TAM_CUERPO = 10.3;
const INTERLINEADO = 14.6;

/**
 * Divide un párrafo con **negritas** y marcadores <<ACRO:id:ancho:etiqueta>> en tokens medibles.
 */
function tokenizarLinea(texto) {
  const tokens = [];
  const re = /(\*\*[^*]+\*\*|<<ACRO:([a-z0-9_]+):(\d+):([^>]+)>>)/g;
  let ultimo = 0;

  const emitirPalabras = (segmento, bold) => {
    const partes = segmento.split(/(\s+)/);
    for (const p of partes) {
      if (!p) continue;
      if (/^\s+$/.test(p)) {
        tokens.push({ tipo: "espacio", texto: " ", bold });
      } else {
        tokens.push({ tipo: "palabra", texto: p, bold });
      }
    }
  };

  for (const m of texto.matchAll(re)) {
    if (m.index > ultimo) emitirPalabras(texto.slice(ultimo, m.index), false);
    if (m[0].startsWith("**")) {
      emitirPalabras(m[0].slice(2, -2), true);
    } else {
      tokens.push({
        tipo: "acro",
        id: m[2],
        ancho: Number(m[3]) || 110,
        etiqueta: m[4],
        bold: false,
      });
    }
    ultimo = m.index + m[0].length;
  }
  if (ultimo < texto.length) emitirPalabras(texto.slice(ultimo), false);
  return tokens;
}

/**
 * Envuelve tokens en líneas que caben en `anchoMax`, calculando el ancho exacto de cada token.
 */
function envolverTokens(tokens, anchoMax, fontReg, fontBold, tam) {
  const medir = (tok) => {
    if (tok.tipo === "acro") return tok.ancho;
    const f = tok.bold ? fontBold : fontReg;
    return f.widthOfTextAtSize(tok.texto, tam);
  };

  const lineas = [];
  let actual = [];
  let anchoActual = 0;

  for (const tok of tokens) {
    if (tok.tipo === "espacio" && actual.length === 0) continue;
    const w = medir(tok);
    if (actual.length > 0 && anchoActual + w > anchoMax && tok.tipo !== "espacio") {
      // Quitar espacio final antes de cerrar línea
      while (actual.length && actual[actual.length - 1].tipo === "espacio") {
        anchoActual -= actual.pop().ancho;
      }
      lineas.push({ tokens: actual, ancho: anchoActual });
      actual = [];
      anchoActual = 0;
    }
    if (tok.tipo === "espacio" && actual.length === 0) continue;
    actual.push({ ...tok, ancho: w });
    anchoActual += w;
  }
  while (actual.length && actual[actual.length - 1].tipo === "espacio") {
    anchoActual -= actual.pop().ancho;
  }
  if (actual.length) lineas.push({ tokens: actual, ancho: anchoActual });
  return lineas;
}

/**
 * Carga las 3 fuentes OFL de la casa. En Node lee del disco; en navegador usa `fetch`.
 */
export async function cargarFuentesCasa(baseUrlFuentes = null) {
  const nombres = ["CharisSIL-Regular.ttf", "CharisSIL-Bold.ttf", "Montserrat-Regular.ttf"];
  if (typeof window === "undefined" && typeof process !== "undefined" && process.versions?.node) {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const dir = baseUrlFuentes || path.join(path.dirname(fileURLToPath(import.meta.url)), "fuentes");
    return {
      charisRegular: new Uint8Array(fs.readFileSync(path.join(dir, nombres[0]))),
      charisBold: new Uint8Array(fs.readFileSync(path.join(dir, nombres[1]))),
      montserrat: new Uint8Array(fs.readFileSync(path.join(dir, nombres[2]))),
    };
  }
  const raiz = (baseUrlFuentes || "../motor/fuentes").replace(/\/$/, "");
  const [r1, r2, r3] = await Promise.all(
    nombres.map(async (n) => {
      const resp = await fetch(`${raiz}/${n}`);
      if (!resp.ok) throw new Error(`No se pudo cargar la tipografía ${n} (${resp.status})`);
      return new Uint8Array(await resp.arrayBuffer());
    })
  );
  return { charisRegular: r1, charisBold: r2, montserrat: r3 };
}

/**
 * Genera el PDF editorial con la marca de la casa y campos AcroForm rellenables.
 *
 * @param {object} doc - Resultado de `parsearDocumento(md)`
 * @param {object} respuestas - Valores proporcionados por la persona (sin datos sensibles)
 * @param {object} opciones
 *   - respuestasPrevias: mapa de respuestas a `condicion_previa` (`si`|`no`|`no_se`)
 *   - modoEnBlanco: true para descargar el modelo vacío rellenable
 *   - fuentes: objeto `{ charisRegular, charisBold, montserrat }` (si se omite, se carga automático)
 *   - baseUrlFuentes: ruta/URL base a `/motor/fuentes`
 *   - fechaReferencia: Date opcional para pruebas deterministas
 * @returns {Promise<{ bytes: Uint8Array, paginas: number, camposAcroForm: string[], validacion: object }>}
 */
export async function generarPdfDocumento(doc, respuestas = {}, opciones = {}) {
  const {
    respuestasPrevias = {},
    modoEnBlanco = false,
    permitirSensibles = false,
    fuentes = null,
    baseUrlFuentes = null,
    fechaReferencia = new Date(),
  } = opciones;

  const validacion = validarRespuestas(doc, respuestas, respuestasPrevias, {
    modoEnBlanco,
    permitirSensibles,
    fechaReferencia,
  });
  const textoResuelto = resolverCuerpo(doc, validacion.valores, { modoEnBlanco, marcarAcroForm: true });
  const bloques = parsearBloques(textoResuelto);

  const bytesFuentes = fuentes || (await cargarFuentesCasa(baseUrlFuentes));

  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(doc.meta.titulo || "Documento jurídico");
  pdf.setAuthor("Estudio Jurídico Fabrizio Zavala · fabriziozavala.com");
  pdf.setSubject(doc.meta.subtitulo || "Modelo referencial gratuito");
  pdf.setCreator("documentos-conversables (estándar documento-conversable/1)");

  const fReg = await pdf.embedFont(bytesFuentes.charisRegular);
  const fBold = await pdf.embedFont(bytesFuentes.charisBold);
  const fMont = await pdf.embedFont(bytesFuentes.montserrat);
  const form = pdf.getForm();
  const acroContador = new Map();
  const camposAcroForm = [];

  const paginas = [];
  let page = null;
  let y = 0;

  function nuevaPagina() {
    page = pdf.addPage([A4_W, A4_H]);
    paginas.push(page);
    // Franja superior sobria de la marca (azul #2B3357 + hilo dorado #C9A253)
    page.drawRectangle({ x: MARGEN_X, y: A4_H - 28, width: ANCHO_UTIL, height: 1.8, color: COLOR_AZUL });
    page.drawRectangle({ x: MARGEN_X, y: A4_H - 30.8, width: ANCHO_UTIL * 0.28, height: 0.9, color: COLOR_DORADO });
    y = A4_H - MARGEN_SUP;
  }

  function asegurarEspacio(altoNecesario) {
    if (!page || y - altoNecesario < MARGEN_INF) {
      nuevaPagina();
    }
  }

  function dibujarLinea(linea, xInicio, anchoMax, justificar) {
    const toks = linea.tokens;
    const numEspacios = toks.filter((t) => t.tipo === "espacio").length;
    const extraPorEspacio =
      justificar && numEspacios > 0 && linea.ancho > anchoMax * 0.65
        ? Math.min((anchoMax - linea.ancho) / numEspacios, 5.5)
        : 0;

    let x = xInicio;
    for (const tok of toks) {
      if (tok.tipo === "espacio") {
        x += tok.ancho + extraPorEspacio;
        continue;
      }
      if (tok.tipo === "acro") {
        const n = (acroContador.get(tok.id) || 0) + 1;
        acroContador.set(tok.id, n);
        const nombreCampo = n === 1 ? tok.id : `${tok.id}_${n}`;
        camposAcroForm.push(nombreCampo);
        const field = form.createTextField(nombreCampo);
        field.addToPage(page, {
          x,
          y: y - 2.6,
          width: tok.ancho,
          height: 13.0,
          textColor: COLOR_TINTA,
          backgroundColor: COLOR_ACRO_BG,
          borderColor: COLOR_ACRO_BORDE,
          borderWidth: 0.6,
        });
        try {
          field.setFontSize(9.5);
          field.updateAppearances(fReg);
        } catch {
          // Si el lector regenera apariencia, el campo sigue siendo editable
        }
        // Línea base sutil para impresión en papel (escribir a mano)
        page.drawLine({
          start: { x, y: y - 2.2 },
          end: { x: x + tok.ancho, y: y - 2.2 },
          thickness: 0.65,
          color: COLOR_AZUL,
        });
        x += tok.ancho;
        continue;
      }
      const f = tok.bold ? fBold : fReg;
      const col = tok.bold ? COLOR_NEGRITA : COLOR_TINTA;
      page.drawText(tok.texto, { x, y, size: TAM_CUERPO, font: f, color: col });
      x += tok.ancho;
    }
    y -= INTERLINEADO;
  }

  function dibujarParrafo(texto, { x = MARGEN_X, ancho = ANCHO_UTIL, justificar = true, margenInferior = 3.6 } = {}) {
    const tokens = tokenizarLinea(texto);
    const lineas = envolverTokens(tokens, ancho, fReg, fBold, TAM_CUERPO);
    // Evitar viudas/huérfanas al menos en bloques cortos (<=3 líneas)
    if (lineas.length <= 3) asegurarEspacio(lineas.length * INTERLINEADO + margenInferior);
    lineas.forEach((lin, idx) => {
      asegurarEspacio(INTERLINEADO);
      const esUltima = idx === lineas.length - 1;
      dibujarLinea(lin, x, ancho, justificar && !esUltima);
    });
    y -= margenInferior;
  }

  function dibujarCasillaVectorial(x, yBase, marcada) {
    const lado = 8.4;
    const yBox = yBase + 0.5;
    if (marcada) {
      page.drawRectangle({ x, y: yBox, width: lado, height: lado, color: COLOR_AZUL, borderColor: COLOR_AZUL, borderWidth: 0.9 });
      // Visto limpio en blanco dentro de la casilla
      page.drawLine({ start: { x: x + 1.8, y: yBox + 4.1 }, end: { x: x + 3.6, y: yBox + 2.1 }, thickness: 1.25, color: COLOR_BLANCO });
      page.drawLine({ start: { x: x + 3.5, y: yBox + 2.1 }, end: { x: x + 6.9, y: yBox + 6.5 }, thickness: 1.25, color: COLOR_BLANCO });
    } else {
      page.drawRectangle({ x, y: yBox, width: lado, height: lado, borderColor: COLOR_TINTA, borderWidth: 0.9 });
    }
  }

  nuevaPagina();

  for (let bi = 0; bi < bloques.length; bi++) {
    const b = bloques[bi];

    if (b.tipo === "espacio") {
      y -= 4.2;
      continue;
    }
    if (b.tipo === "espacio_firma") {
      // Asegurar que el bloque de firma completo quede junto en la misma página
      asegurarEspacio(78);
      y -= 26;
      continue;
    }
    if (b.tipo === "linea_firma") {
      asegurarEspacio(48);
      page.drawLine({
        start: { x: MARGEN_X, y: y + 4 },
        end: { x: MARGEN_X + 185, y: y + 4 },
        thickness: 0.85,
        color: COLOR_AZUL,
      });
      y -= 13;
      continue;
    }
    if (b.tipo === "regla") {
      asegurarEspacio(16);
      page.drawLine({
        start: { x: MARGEN_X, y: y + 2 },
        end: { x: A4_W - MARGEN_X, y: y + 2 },
        thickness: 0.6,
        color: COLOR_LINEA_PIE,
      });
      y -= 12;
      continue;
    }
    if (b.tipo === "casillas") {
      const xBox = MARGEN_X + 10;
      const xTexto = xBox + 15.5;
      const anchoItem = ANCHO_UTIL - (xTexto - MARGEN_X);
      for (const item of b.items) {
        const toks = tokenizarLinea(item.texto);
        const lins = envolverTokens(toks, anchoItem, fReg, fBold, TAM_CUERPO);
        asegurarEspacio(lins.length * INTERLINEADO + 3);
        dibujarCasillaVectorial(xBox, y, item.marcada);
        lins.forEach((lin, idx) => {
          dibujarLinea(lin, xTexto, anchoItem, idx < lins.length - 1);
        });
        y -= 2.4;
      }
      y -= 3.5;
      continue;
    }
    if (b.tipo === "lista_numerada") {
      const xNum = MARGEN_X + 11;
      const xTexto = xNum + 15;
      const anchoItem = ANCHO_UTIL - (xTexto - MARGEN_X);
      for (const item of b.items) {
        const toks = tokenizarLinea(item.texto);
        const lins = envolverTokens(toks, anchoItem, fReg, fBold, TAM_CUERPO);
        asegurarEspacio(lins.length * INTERLINEADO + 3);
        page.drawText(`${item.numero}.`, { x: xNum, y, size: TAM_CUERPO, font: fBold, color: COLOR_AZUL });
        lins.forEach((lin, idx) => {
          dibujarLinea(lin, xTexto, anchoItem, idx < lins.length - 1);
        });
        y -= 2.4;
      }
      y -= 3.5;
      continue;
    }
    if (b.tipo === "parrafo") {
      // Encabezados cortos o bloques de destinatario/firma no se justifican
      const esCorto = b.texto.length < 78 && !b.texto.startsWith("**1.") && !b.texto.startsWith("**2.") && !b.texto.startsWith("**3.");
      // Si es «Atentamente,», mantener junto con la firma
      if (/^Atentamente,?$/i.test(b.texto)) {
        asegurarEspacio(96);
      }
      // Evitar encabezado huérfano antes de una lista numerada o de casillas
      const sig = bloques[bi + 1]?.tipo === "espacio" ? bloques[bi + 2] : bloques[bi + 1];
      if (sig && (sig.tipo === "lista_numerada" || sig.tipo === "casillas") && b.texto.length < 140) {
        asegurarEspacio(88);
      }
      dibujarParrafo(b.texto, { justificar: !esCorto, margenInferior: esCorto ? 1.8 : 4.0 });
    }
  }

  // Pie de página editorial en todas las páginas (Montserrat 7.5 pt)
  const pieTexto = doc.meta.pie_pagina || doc.meta.aviso || "";
  const tamPie = 7.4;
  const totalPags = paginas.length;
  paginas.forEach((pg, idx) => {
    pg.drawLine({
      start: { x: MARGEN_X, y: 46 },
      end: { x: A4_W - MARGEN_X, y: 46 },
      thickness: 0.55,
      color: COLOR_LINEA_PIE,
    });
    const sufijo = totalPags > 1 ? ` · Página ${idx + 1} de ${totalPags}` : "";
    const completo = pieTexto + sufijo;
    const linsPie = envolverTokens(tokenizarLinea(completo), ANCHO_UTIL, fMont, fMont, tamPie);
    let yPie = 35;
    for (const lp of linsPie.slice(0, 2)) {
      const txt = lp.tokens.map((t) => t.texto).join("");
      const w = fMont.widthOfTextAtSize(txt, tamPie);
      pg.drawText(txt, {
        x: MARGEN_X + Math.max(0, (ANCHO_UTIL - w) / 2),
        y: yPie,
        size: tamPie,
        font: fMont,
        color: COLOR_PIE,
      });
      yPie -= 10;
    }
  });

  const bytes = await pdf.save();
  return { bytes, paginas: totalPags, camposAcroForm, validacion };
}
