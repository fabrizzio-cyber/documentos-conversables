---
estandar: documento-conversable/1
id: carta-tercero-cese-cobranza
titulo: Carta para que dejen de llamarle por una deuda que no es suya
subtitulo: Solicitud de cese de comunicaciones de cobro, eliminación de datos y origen de la información para familiares o terceros (Ecuador)
pais: EC
idioma: es
version: 2026-12-02
firma: persona_afectada
aviso: >
  Modelo referencial gratuito del Estudio del abogado Fabrizio Zavala (fabriziozavala.com).
  Revise que todos los datos sean correctos antes de firmar. Sus datos se procesan únicamente
  en su dispositivo y no se envían a ningún servidor; incluir su cédula es opcional (si la deja
  en blanco, podrá completarla a mano o en su lector local antes de presentar la carta). Para
  un caso concreto, consulte a un abogado.
pie_pagina: "Modelo gratuito del Estudio del abogado Fabrizio Zavala · fabriziozavala.com. Guía general: para un caso concreto, solicite una cita."
base_legal:
  - "Ley Orgánica de Protección de Datos Personales, arts. 7, 10, 13, 15 y 16 (RO 5S-459, 26-V-2021)"
  - "Ley Orgánica de Defensa del Consumidor, art. 49 (agregado por la Disposición Reformatoria Primera, número 7, de la Ley Orgánica para Defender los Derechos de los Clientes del Sistema Financiero Nacional y Evitar Cobros Indebidos y Servicios No Solicitados, RO S-1, 11-II-2022)"
  - "Resolución SPDP-SPD-2026-0052-R de la Superintendencia de Protección de Datos Personales, arts. 11 y 13 (firmada el 25-XI-2026; pendiente de publicación en el Registro Oficial)"
asunto_correo: "Solicitud de cese de comunicaciones de cobro por deuda ajena, eliminación de datos y derecho de acceso — [[nombre_afectado]]"
cuerpo_correo: >
  Señores [[entidad]], Delegado de Protección de Datos / Atención al Cliente:
  Adjunto mi solicitud formal firmada para que cesen de inmediato las comunicaciones de cobro
  dirigidas a mi número [[telefono_llamado]] por una obligación ajena, se eliminen mis datos
  personales de sus bases de cobranza y se me informe qué datos míos poseen y de dónde los
  obtuvieron, dentro del plazo legal de quince días. Solicito constancia de recepción y respuesta
  escrita a [[correo_notificacion]]. Atentamente, [[nombre_afectado]].
condicion_documento:
  id: firmo_garante_tercero
  titulo: Verificación previa obligatoria
  pregunta: "¿Usted firmó algún documento como garante o codeudor de esa deuda?"
  ayuda: "Esta carta es para personas ajenas a la obligación (familiares, referencias o terceros) que no suscribieron la deuda ni garantía alguna."
  bloquea_si: [si]
  advierte_si: [no_se]
  mensaje_bloqueo: "Si usted firmó como garante o codeudor, la ley sí permite cobrarle (siempre dentro de los horarios y límites legales). Esta carta no aplica a su caso; le conviene usar la carta para titulares de la deuda o solicitar una cita."
  mensaje_advertencia: "Antes de firmar y presentar esta carta, verifique si suscribió algún documento como garante o codeudor de esa obligación."
  plantilla_alternativa: carta-cese-cobranza-abusiva
  etiqueta_alternativa: "Cambiar a la carta para el titular o garante de la deuda"
minimo_casillas:
  grupo: "Hechos ocurridos"
  cantidad: 1
  mensaje: "Marque al menos un hecho que haya ocurrido para sustentar su solicitud."
campos:
  - id: ciudad
    etiqueta: Ciudad
    pregunta: "¿En qué ciudad firma la carta?"
    ejemplo: "Quito"
    grupo: "Datos de la carta"
    tipo: texto
    obligatorio: true
    valor_en_blanco: "[Ciudad]"
  - id: fecha_larga
    etiqueta: Fecha
    tipo: derivado
    formula: fecha_larga_hoy
    valor_en_blanco: "[día] de [mes] de [año]"
  - id: entidad
    etiqueta: Entidad destinataria
    pregunta: "¿A qué entidad dirige la carta?"
    ayuda: "Escriba el nombre del banco, cooperativa o casa comercial dueña de la deuda. Si le llama una empresa de cobranza, la carta se dirige a la entidad dueña de la deuda (puede mencionar a la cobradora si la conoce)."
    ejemplo: "Banco Ejemplo S. A."
    grupo: "Datos de la carta"
    tipo: texto
    obligatorio: true
    valor_en_blanco: "[NOMBRE DE LA ENTIDAD O DE LA EMPRESA DE COBRANZA]"
  - id: entidad_mayusculas
    etiqueta: Entidad en mayúsculas
    tipo: derivado
    formula: "mayusculas:entidad"
    valor_en_blanco: "[NOMBRE DE LA ENTIDAD O DE LA EMPRESA DE COBRANZA]"
  - id: nombre_afectado
    etiqueta: Nombres y apellidos
    pregunta: "Escriba sus nombres y apellidos completos"
    ayuda: "Quien firma esta carta es la persona que recibe las llamadas o mensajes por una deuda ajena."
    ejemplo: "Rosa Elena Morales Paredes"
    grupo: "Sus datos"
    tipo: texto
    obligatorio: true
    valor_en_blanco: "[Nombres y apellidos]"
  - id: cedula
    etiqueta: Cédula de ciudadanía
    tipo: texto
    sensible: true
    valor_en_blanco: "[número]"
  - id: telefono_llamado
    etiqueta: Número telefónico al que llaman
    pregunta: "¿A qué número de teléfono suyo están llamando o escribiendo?"
    ayuda: "Es indispensable indicar su propio número para que la entidad lo identifique y lo elimine de sus bases de cobranza."
    ejemplo: "0990000000"
    grupo: "Sus datos"
    tipo: telefono
    obligatorio: true
    valor_en_blanco: "[teléfono al que llaman]"
  - id: deudor_referencia
    etiqueta: Referencia a la deuda (opcional)
    pregunta: "¿Cómo se refieren a la deuda cuando le llaman? (opcional)"
    ayuda: "Por ejemplo: «la deuda de mi hijo» o «la cuenta de un excompañero de trabajo». No hace falta escribir el nombre completo ni la cédula de la otra persona; puede dejarlo vacío."
    ejemplo: "la deuda de mi hijo"
    grupo: "Sus datos"
    tipo: texto
    obligatorio: false
    valor_en_blanco: "[referencia opcional]"
  - id: fecha_inicio_hechos
    etiqueta: Mes desde cuándo ocurren las comunicaciones
    pregunta: "¿Desde qué mes comenzaron a llamarle o escribirle?"
    ayuda: "Basta con el mes y el año aproximados; no hace falta el día exacto."
    ejemplo: "2026-10"
    grupo: "Hechos ocurridos"
    tipo: mes
    obligatorio: true
    valor_en_blanco: "[mes y año]"
  - id: cobro_deuda_ajena
    etiqueta: Comunicaciones por una deuda ajena
    pregunta: "¿Le llaman o escriben para cobrar o requerir el pago de una deuda que corresponde a otra persona?"
    grupo: "Hechos ocurridos"
    tipo: casilla
  - id: mas_de_una_al_dia
    etiqueta: Más de una comunicación al día
    pregunta: "¿Le llaman o escriben más de una vez al día por el mismo medio?"
    grupo: "Hechos ocurridos"
    tipo: casilla
  - id: fuera_de_horario
    etiqueta: Fuera de horario permitido
    pregunta: "¿Le llaman o escriben antes de las 7h00 o después de las 20h00?"
    grupo: "Hechos ocurridos"
    tipo: casilla
  - id: fines_de_semana_feriados
    etiqueta: Fines de semana o feriados
    pregunta: "¿Le llaman o escriben en fines de semana o feriados?"
    grupo: "Hechos ocurridos"
    tipo: casilla
  - id: numeros_no_identificables
    etiqueta: Números no identificables
    pregunta: "¿Recibe llamadas de cobro desde números privados o no identificables?"
    grupo: "Hechos ocurridos"
    tipo: casilla
  - id: hostigamiento_intimidacion
    etiqueta: Comunicaciones reiteradas o con tono intimidatorio
    pregunta: "¿Las llamadas o mensajes son insistentes y repetitivos o utilizan tono intimidatorio?"
    grupo: "Hechos ocurridos"
    tipo: casilla
  - id: tiene_registro
    etiqueta: Registro de comunicaciones
    pregunta: "¿Tiene anotadas la fecha, la hora y el número de las llamadas o mensajes para adjuntarlos a la carta?"
    ayuda: "Si aún no lo tiene, conteste «No»: la carta no mencionará ese anexo. Le conviene empezar a anotarlo desde hoy."
    titulo_paso: "¿Qué documentos acompaña a la carta?"
    grupo: "Anexos"
    tipo: casilla
  - id: correo_notificacion
    etiqueta: Correo electrónico autorizado
    pregunta: "¿En qué correo electrónico autoriza recibir la respuesta a esta solicitud?"
    ejemplo: "nombre@ejemplo.com"
    grupo: "Notificaciones"
    tipo: correo
    obligatorio: true
    valor_en_blanco: "[correo electrónico]"
  - id: telefono_notificacion
    etiqueta: Teléfono de contacto para esta solicitud
    pregunta: "¿Qué número de teléfono indica únicamente para seguimiento de esta solicitud?"
    ejemplo: "0990000000"
    grupo: "Notificaciones"
    tipo: telefono
    obligatorio: true
    valor_en_blanco: "[teléfono]"
---

[[ciudad]], [[fecha_larga]]

Señores
**[[entidad_mayusculas]]**
Delegado de Protección de Datos / Atención al Cliente / Defensor del Cliente
Presente.

**Referencia:** cese de comunicaciones de cobro por deuda ajena, eliminación de datos personales y solicitud de acceso

De mi consideración:

Yo, [[nombre_afectado]], con cédula de ciudadanía n.º [[cedula]], por mis propios derechos y como titular de la línea telefónica [[telefono_llamado]], me dirijo a ustedes porque [[si_condicion:no]]no soy deudor, codeudor ni garante de la obligación que pretenden cobrar y no he autorizado el tratamiento de mis datos personales para gestiones de cobranza[[/si_condicion]][[si_condicion:no_se]]no reconozco haber suscrito obligación alguna como deudor, codeudor o garante ni he autorizado el tratamiento de mis datos personales para gestiones de cobranza; de existir algún documento suscrito por mi persona, requiero que me sea exhibido de inmediato[[/si_condicion]].

**1. Hechos.** Desde [[fecha_inicio_hechos]], ustedes, o la empresa que gestiona cobranzas en su nombre, han dirigido comunicaciones a mi número [[telefono_llamado]][[si:deudor_referencia]] en relación con [[deudor_referencia]][[/si]][[solo_en_blanco]] (marque las que correspondan)[[/solo_en_blanco]]:

- [[casilla:cobro_deuda_ajena]] Llamadas o mensajes para cobrar o requerir el pago de una obligación que corresponde a otra persona.
- [[casilla:mas_de_una_al_dia]] Más de una comunicación al día por el mismo medio.
- [[casilla:fuera_de_horario]] Llamadas o mensajes antes de las 7h00 o después de las 20h00.
- [[casilla:fines_de_semana_feriados]] Llamadas o mensajes en fines de semana o feriados.
- [[casilla:numeros_no_identificables]] Llamadas desde números no identificables.
- [[casilla:hostigamiento_intimidacion]] Comunicaciones insistentes y repetitivas o con tono intimidatorio.

- [[casilla:tiene_registro]] Adjunto el registro de fecha, hora y número de cada comunicación recibida.

**2. Fundamento.** El artículo 49 de la Ley Orgánica de Defensa del Consumidor —agregado por la Disposición Reformatoria Primera, número 7, de la Ley Orgánica para Defender los Derechos de los Clientes del Sistema Financiero Nacional y Evitar Cobros Indebidos y Servicios No Solicitados (Registro Oficial, Suplemento 1, del 11 de febrero de 2022)— prohíbe hostigar, intimidar o molestar de manera insistente y repetitiva con ocasión de la gestión de cobro de una deuda, fija los límites de frecuencia, horario, días e identificación del número, y califica expresamente como hostigamiento la comunicación con objeto de cobro a personas distintas del deudor, codeudor o garantes.

Asimismo, conforme a los artículos 7, 10, 13, 15 y 16 de la Ley Orgánica de Protección de Datos Personales, todo tratamiento de datos personales exige una base legitimadora válida y el titular tiene derecho gratuito a conocer qué datos suyos se tratan y su origen (derecho de acceso, artículo 13), a exigir su eliminación cuando no exista base legítima o finalidad vinculada (artículo 15) y a oponerse al tratamiento (artículo 16), solicitudes que deben ser atendidas en el plazo de quince días. Este criterio ha sido desarrollado por la Superintendencia de Protección de Datos Personales en los artículos 11 y 13 de la Resolución SPDP-SPD-2026-0052-R (firmada el 25 de noviembre de 2026; pendiente de publicación en el Registro Oficial), que prohíbe el tratamiento de datos y cualquier gestión de cobranza dirigida a sujetos ajenos a la relación crediticia, tanto por el responsable como por sus encargados.

**3. Petición.** Por lo expuesto, en ejercicio de mis derechos como titular de datos personales, solicito:

1. Que cesen de inmediato toda llamada, mensaje o comunicación de cobro dirigida a mi número [[telefono_llamado]] y a cualquier otro medio de contacto mío por una obligación que no me corresponde.
2. Que eliminen mi número telefónico y cualquier otro dato personal mío de sus bases de datos de cobranza y de las de las empresas encargadas que actúen en su nombre, y que me confirmen por escrito dicha eliminación (artículo 15 de la Ley Orgánica de Protección de Datos Personales).
3. Que me informen por escrito qué datos personales míos constan en sus registros y de dónde los obtuvieron (artículo 13 de la Ley Orgánica de Protección de Datos Personales).
4. Que atiendan esta solicitud de forma gratuita dentro del plazo legal de quince días previsto en los artículos 13, 15 y 16 de la Ley Orgánica de Protección de Datos Personales.

De no atenderse esta petición dentro del plazo legal, acudiré ante la Superintendencia de Protección de Datos Personales y la Defensoría del Pueblo.

Para recibir respuesta escrita a esta solicitud autorizo únicamente: [[correo_notificacion]] · [[telefono_notificacion]].

Atentamente,

&nbsp;

______________________________
[[nombre_afectado]]
C. C. [[cedula]]
