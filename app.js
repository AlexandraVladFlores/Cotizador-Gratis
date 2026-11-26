/*
  COTIZADOR DE NEGOCIOS
  Todo se guarda en el teléfono (localStorage); no necesita servidor.
*/

// ==================== Donaciones ====================
// Pega tu enlace de PayPal.Me entre las comillas.
// Mientras esté vacío, el pie de donación no se muestra.
const ENLACE_PAYPAL = 'https://paypal.me/LauraAlexandra97';

// ==================== Utilidades ====================

const $ = id => document.getElementById(id);

// Evita que el texto escrito rompa el HTML
function esc(texto) {
  const reemplazos = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(texto ?? '').replace(/[&<>"']/g, c => reemplazos[c]);
}

function num(valor) {
  return parseFloat(valor) || 0;
}

function dinero(valor) {
  return '$' + num(valor).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function leerGuardado(clave, valorPorDefecto) {
  try {
    const texto = localStorage.getItem(clave);
    return texto ? JSON.parse(texto) : valorPorDefecto;
  } catch (error) {
    return valorPorDefecto;
  }
}

function guardar(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch (error) {
    avisar('No se pudo guardar. Revisa el espacio del teléfono.');
  }
}

// Mensaje corto en pantalla, con un icono según el tipo
function avisar(mensaje) {
  let icono = '✅';
  if (/^(No |Escribe|Agrega|Necesitas|Ese archivo)/.test(mensaje)) icono = '⚠️';
  else if (/^(Creando|Preparando)/.test(mensaje)) icono = '⏳';
  else if (/^Revisa/.test(mensaje)) icono = '👉';

  const caja = $('aviso');
  caja.innerHTML = `<span aria-hidden="true">${icono}</span><span>${esc(mensaje)}</span>`;
  caja.classList.add('visible');
  clearTimeout(avisar.temporizador);
  avisar.temporizador = setTimeout(() => caja.classList.remove('visible'), 3200);
}

// Ventana de éxito: se cierra sola o al tocarla
function celebrar(titulo, mensaje = '') {
  $('aviso').classList.remove('visible');
  $('exitoTitulo').textContent = titulo;
  $('exitoMensaje').textContent = mensaje;
  $('exito').hidden = true;
  void $('exito').offsetWidth; // reinicia la animación
  $('exito').hidden = false;
  clearTimeout(celebrar.temporizador);
  celebrar.temporizador = setTimeout(cerrarExito, 2200);
}

function cerrarExito() {
  clearTimeout(celebrar.temporizador);
  $('exito').hidden = true;
}

$('exito').addEventListener('click', cerrarExito);

// Ventana de confirmación. Responde true (aceptar) o false (cancelar)
function preguntar({ icono, titulo, mensaje, aceptar, peligro = false }) {
  const ventana = $('ventana');
  if (!ventana.hidden) return Promise.resolve(false); // ya hay una abierta

  $('ventanaIcono').textContent = icono;
  $('ventanaTitulo').textContent = titulo;
  $('ventanaMensaje').textContent = mensaje;
  $('ventanaAceptar').textContent = aceptar;
  $('ventanaAceptar').className = 'boton ' + (peligro ? 'boton-eliminar' : 'boton-principal');

  const focoAnterior = document.activeElement;
  ventana.hidden = false;
  document.body.classList.add('con-ventana');
  $('ventanaCancelar').focus();

  return new Promise(resolver => {
    const cerrar = respuesta => {
      ventana.hidden = true;
      document.body.classList.remove('con-ventana');
      ventana.onclick = null;
      document.removeEventListener('keydown', alTeclear);
      if (focoAnterior && focoAnterior.focus) focoAnterior.focus({ preventScroll: true });
      resolver(respuesta);
    };
    const alTeclear = evento => {
      if (evento.key === 'Escape') cerrar(false);
      if (evento.key === 'Tab') { // el foco se queda en la ventana
        evento.preventDefault();
        const otro = document.activeElement === $('ventanaCancelar') ? 'ventanaAceptar' : 'ventanaCancelar';
        $(otro).focus();
      }
    };
    ventana.onclick = evento => {
      if (evento.target.id === 'ventanaAceptar') cerrar(true);
      // tocar fuera de la ventana también cancela
      if (evento.target.id === 'ventanaCancelar' || evento.target === ventana) cerrar(false);
    };
    document.addEventListener('keydown', alTeclear);
  });
}

// Lee y escribe valores usando rutas como "cliente.nombre"
function leerRuta(objeto, ruta) {
  return ruta.split('.').reduce((o, clave) => (o == null ? undefined : o[clave]), objeto);
}

function escribirRuta(objeto, ruta, valor) {
  const partes = ruta.split('.');
  const ultima = partes.pop();
  const destino = partes.reduce((o, clave) => o[clave], objeto);
  destino[ultima] = valor;
}

// ----- Fechas (formato interno AAAA-MM-DD) -----
function hoyISO() {
  return new Date().toLocaleDateString('sv-SE');
}

function formatearFecha(iso) {
  if (!iso) return 'Por definir';
  const [anio, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${anio}`;
}

function sumarDias(iso, dias) {
  const [anio, mes, dia] = (iso || hoyISO()).split('-').map(Number);
  return new Date(anio, mes - 1, dia + dias).toLocaleDateString('sv-SE');
}

function limpiarNombreArchivo(texto) {
  return (texto || 'Cliente')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]/g, '_');
}

// ==================== Datos guardados ====================

const CLAVE_NEGOCIO = 'cotizador_negocio';
const CLAVE_HISTORIAL = 'cotizador_historial';
const CLAVE_NUMERO_FOLIO = 'cotizador_numero_folio';
const CLAVE_BORRADOR = 'cotizador_borrador';

const NEGOCIO_BASE = {
  nombre: '',
  giro: '',
  rfc: '',
  direccion: '',
  telefono: '',
  correo: '',
  logo: '',
  tema: 'clasico',
  pagoBanco: '',
  pagoTitular: '',
  pagoClabe: '',
  prefijoFolio: 'COT',
  ivaPorcentaje: 16,
  vigenciaDias: 7,
  anticipoPorcentaje: 50,
  condiciones:
    'Precios en pesos mexicanos (MXN).\n' +
    'Se requiere el anticipo indicado para apartar o iniciar el pedido.\n' +
    'El saldo se liquida contra entrega.\n' +
    'Cualquier cambio posterior a la aceptación puede modificar el precio.',
  catalogo: []
};

const ESTADOS = ['Pendiente', 'Aceptada', 'Rechazada'];

let negocio = { ...NEGOCIO_BASE, ...leerGuardado(CLAVE_NEGOCIO, {}) };
// Los productos creados antes solo tenían "descripcion": ahora ese texto es el nombre
function normalizarProducto(p) {
  if (p.nombre) return { ...p, descripcion: p.descripcion || '' };
  return { ...p, nombre: p.descripcion || '', descripcion: '' };
}
negocio.catalogo = negocio.catalogo.map(normalizarProducto);

let historial = leerGuardado(CLAVE_HISTORIAL, []);
let numeroFolio = leerGuardado(CLAVE_NUMERO_FOLIO, 1);
let cotizacion;

function folioDesdeNumero(numero) {
  const anio = new Date().getFullYear();
  return `${negocio.prefijoFolio || 'COT'}-${anio}-${String(numero).padStart(4, '0')}`;
}

function crearCotizacion() {
  return {
    folio: folioDesdeNumero(numeroFolio),
    fecha: hoyISO(),
    estado: 'Pendiente',
    cliente: { nombre: '', empresa: '', telefono: '', correo: '', direccion: '' },
    asunto: '',
    fechaEntrega: '',
    vigenciaDias: negocio.vigenciaDias,
    items: [],
    descuentoPorcentaje: 0,
    envio: 0,
    aplicaIva: false,
    ivaPorcentaje: negocio.ivaPorcentaje,
    anticipoPorcentaje: negocio.anticipoPorcentaje,
    notas: '',
    condiciones: negocio.condiciones,
    mostrarPago: true
  };
}

function guardarBorrador() {
  guardar(CLAVE_BORRADOR, cotizacion);
}

// ==================== Temas de colores ====================

const TEMAS = ['clasico', 'calido', 'electro', 'formal'];

function aplicarTema(tema) {
  const elegido = TEMAS.includes(tema) ? tema : 'clasico';
  document.documentElement.dataset.tema = elegido;

  // Color de la barra del teléfono
  const barra = getComputedStyle(document.documentElement).getPropertyValue('--barra').trim();
  document.querySelector('meta[name="theme-color"]').setAttribute('content', barra);

  document.querySelectorAll('[data-tema-opcion]').forEach(boton => {
    boton.setAttribute('aria-pressed', String(boton.dataset.temaOpcion === elegido));
  });
}

// ==================== Cálculos ====================

function calcular(c) {
  const subtotal = c.items.reduce((suma, i) => suma + i.cantidad * i.precio, 0);
  const porcDescuento = Math.min(100, Math.max(0, num(c.descuentoPorcentaje)));
  const descuento = subtotal * porcDescuento / 100;
  const envio = Math.max(0, num(c.envio));
  const base = subtotal - descuento + envio;
  const porcIva = num(c.ivaPorcentaje ?? negocio.ivaPorcentaje);
  const iva = c.aplicaIva ? base * porcIva / 100 : 0;
  const total = base + iva;
  const porcAnticipo = Math.min(100, Math.max(0, num(c.anticipoPorcentaje)));
  const anticipo = total * porcAnticipo / 100;
  return {
    subtotal, porcDescuento, descuento, envio,
    porcIva, iva, total, porcAnticipo, anticipo,
    saldo: total - anticipo
  };
}

// ==================== Navegación ====================

const TITULOS = {
  cotizar: 'Nueva cotización',
  vista: 'Vista previa',
  productos: 'Mis productos creados',
  historial: 'Historial',
  negocio: 'Mi negocio'
};

function mostrarPantalla(nombre) {
  document.querySelectorAll('.pantalla').forEach(p => p.classList.remove('activa'));
  $('pantalla-' + nombre).classList.add('activa');

  document.querySelectorAll('.opcion-menu').forEach(boton => {
    boton.classList.toggle('activa', boton.dataset.pantalla === nombre);
  });

  $('tituloPantalla').textContent = TITULOS[nombre];
  window.scrollTo(0, 0);

  if (nombre === 'vista') $('documento').innerHTML = htmlDocumento(cotizacion);
  if (nombre === 'productos') dibujarCatalogo();
  if (nombre === 'historial') dibujarHistorial();
  if (nombre === 'negocio') cargarFormularioNegocio();
}

document.querySelectorAll('.opcion-menu').forEach(boton => {
  boton.addEventListener('click', () => mostrarPantalla(boton.dataset.pantalla));
});

$('botonIrVista').addEventListener('click', () => mostrarPantalla('vista'));

// ==================== Pantalla: Cotizar ====================

// Pasa los datos de la cotización a los campos del formulario
function cargarFormulario() {
  // Las cotizaciones creadas antes no tenían esta opción
  if (cotizacion.mostrarPago === undefined) cotizacion.mostrarPago = true;
  document.querySelectorAll('[data-campo]').forEach(campo => {
    const valor = leerRuta(cotizacion, campo.dataset.campo);
    if (campo.type === 'checkbox') campo.checked = !!valor;
    else campo.value = valor ?? '';
  });
  $('folioActual').textContent = cotizacion.folio;
  dibujarItems();
  actualizarTotales();
}

// Guarda lo que se escribe en la cotización actual
function alCambiarCampo(evento) {
  const ruta = evento.target.dataset.campo;
  if (!ruta) return;
  const valor = evento.target.type === 'checkbox' ? evento.target.checked : evento.target.value;
  escribirRuta(cotizacion, ruta, valor);
  actualizarTotales();
  guardarBorrador();
}

$('pantalla-cotizar').addEventListener('input', alCambiarCampo);
$('pantalla-cotizar').addEventListener('change', alCambiarCampo);

// ----- Catálogo en el selector -----
// Devuelve los productos de la A a la Z, recordando su posición original (i)
function productosOrdenados() {
  return negocio.catalogo
    .map((p, i) => ({ ...p, i }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base', numeric: true }));
}

function dibujarSelectorCatalogo() {
  const opciones = productosOrdenados().map(({ i, ...p }) =>
    `<option value="${i}">${esc(p.nombre)} (${dinero(p.precio)} / ${esc(p.unidad)})</option>`
  ).join('');
  $('itemCatalogo').innerHTML = '<option value="">-- Escribir manualmente --</option>' + opciones;
}

$('itemCatalogo').addEventListener('change', () => {
  const indice = $('itemCatalogo').value;
  if (indice === '') return;
  const producto = negocio.catalogo[indice];
  // En la cotización aparecen el nombre y la descripción (en una sola línea)
  $('itemDescripcion').value = [producto.nombre, producto.descripcion.replace(/\s+/g, ' ').trim()]
    .filter(Boolean).join(' - ');
  $('itemUnidad').value = producto.unidad;
  $('itemPrecio').value = producto.precio;
  $('itemCantidad').value = 1;
});

// ----- Agregar y quitar conceptos -----
$('botonAgregar').addEventListener('click', () => {
  const descripcion = $('itemDescripcion').value.trim();
  const cantidad = parseFloat($('itemCantidad').value);
  const precio = parseFloat($('itemPrecio').value);

  if (!descripcion || isNaN(cantidad) || isNaN(precio) || cantidad <= 0 || precio < 0) {
    avisar('Escribe la descripción, la cantidad y el precio.');
    return;
  }

  cotizacion.items.push({ descripcion, unidad: $('itemUnidad').value, cantidad, precio });

  $('itemCatalogo').value = '';
  $('itemDescripcion').value = '';
  $('itemCantidad').value = 1;
  $('itemPrecio').value = '';

  dibujarItems();
  actualizarTotales();
  guardarBorrador();
  avisar('Concepto agregado');
});

$('listaItems').addEventListener('click', evento => {
  const boton = evento.target.closest('[data-borrar]');
  if (!boton) return;
  cotizacion.items.splice(Number(boton.dataset.borrar), 1);
  dibujarItems();
  actualizarTotales();
  guardarBorrador();
});

function dibujarItems() {
  $('listaItems').innerHTML = cotizacion.items.map((item, i) => `
    <div class="item">
      <div>
        ${esc(item.descripcion)}<br>
        <small>${item.cantidad} ${esc(item.unidad)} × ${dinero(item.precio)}</small>
      </div>
      <span class="item-importe">${dinero(item.cantidad * item.precio)}</span>
      <button type="button" class="boton-borrar" data-borrar="${i}" aria-label="Quitar">✕</button>
    </div>
  `).join('');
}

function actualizarTotales() {
  const t = calcular(cotizacion);
  let html = `<div><span>Subtotal</span><span>${dinero(t.subtotal)}</span></div>`;
  if (t.descuento > 0) html += `<div><span>Descuento (${t.porcDescuento}%)</span><span>-${dinero(t.descuento)}</span></div>`;
  if (t.envio > 0) html += `<div><span>Envío</span><span>${dinero(t.envio)}</span></div>`;
  if (cotizacion.aplicaIva) html += `<div><span>IVA (${t.porcIva}%)</span><span>${dinero(t.iva)}</span></div>`;
  html += `<div class="total"><span>TOTAL</span><span>${dinero(t.total)}</span></div>`;
  $('resumenTotales').innerHTML = html;
}

// ==================== Documento formal ====================

function htmlDocumento(c) {
  const t = calcular(c);
  const n = negocio;

  const filas = c.items.map((item, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${esc(item.descripcion)}</td>
      <td>${esc(item.unidad)}</td>
      <td class="der">${item.cantidad}</td>
      <td class="der">${dinero(item.precio)}</td>
      <td class="der">${dinero(item.cantidad * item.precio)}</td>
    </tr>
  `).join('') || '<tr><td colspan="6" class="centro">Sin conceptos</td></tr>';

  const datosNegocio = [
    n.direccion,
    n.telefono && 'Tel. ' + n.telefono,
    n.correo,
    n.rfc && 'RFC: ' + n.rfc
  ].filter(Boolean).map(linea => `<p>${esc(linea)}</p>`).join('');

  const datosCliente = [
    c.cliente.empresa,
    c.cliente.telefono && 'Tel. ' + c.cliente.telefono,
    c.cliente.correo,
    c.cliente.direccion
  ].filter(Boolean).map(linea => `<p>${esc(linea)}</p>`).join('');

  const diasVigencia = Math.round(num(c.vigenciaDias));
  const validaHasta = formatearFecha(sumarDias(c.fecha, diasVigencia));

  let totales = `<div><span>Subtotal</span><span>${dinero(t.subtotal)}</span></div>`;
  if (t.descuento > 0) totales += `<div><span>Descuento (${t.porcDescuento}%)</span><span>-${dinero(t.descuento)}</span></div>`;
  if (t.envio > 0) totales += `<div><span>Envío</span><span>${dinero(t.envio)}</span></div>`;
  if (c.aplicaIva) totales += `<div><span>IVA (${t.porcIva}%)</span><span>${dinero(t.iva)}</span></div>`;
  totales += `<div class="gran-total"><span>TOTAL</span><span>${dinero(t.total)}</span></div>`;
  if (t.porcAnticipo > 0) {
    totales += `<div class="anticipo"><span>Anticipo (${t.porcAnticipo}%)</span><span>${dinero(t.anticipo)}</span></div>`;
    totales += `<div><span>Saldo restante</span><span>${dinero(t.saldo)}</span></div>`;
  }

  const notas = c.notas.trim()
    ? `<div class="doc-texto"><h5>Notas</h5>${esc(c.notas).replace(/\n/g, '<br>')}</div>` : '';
  const condiciones = c.condiciones.trim()
    ? `<div class="doc-texto"><h5>Condiciones</h5>${esc(c.condiciones).replace(/\n/g, '<br>')}</div>` : '';

  const lineasPago = [
    ['Banco', n.pagoBanco],
    ['Titular', n.pagoTitular],
    ['CLABE', n.pagoClabe]
  ].filter(([, valor]) => String(valor || '').trim())
    .map(([nombre, valor]) => `<p><strong>${nombre}:</strong> ${esc(valor)}</p>`).join('');
  const datosPago = c.mostrarPago !== false && lineasPago
    ? `<div class="doc-texto doc-pago"><h5>Datos de pago</h5>${lineasPago}</div>` : '';

  return `
    <div class="documento">
      <div class="doc-encabezado">
        <div class="doc-negocio">
          ${n.logo ? `<img class="doc-logo" src="${n.logo}" alt="">` : ''}
          <h2>${esc(n.nombre || 'NOMBRE DE TU NEGOCIO')}</h2>
          ${n.giro ? `<p><em>${esc(n.giro)}</em></p>` : ''}
          ${datosNegocio}
        </div>
        <div class="doc-titulo">
          <h2>COTIZACIÓN</h2>
          <p><strong>Folio:</strong> ${esc(c.folio)}</p>
          <p><strong>Fecha:</strong> ${formatearFecha(c.fecha)}</p>
          <p><strong>Válida hasta:</strong> ${validaHasta}</p>
        </div>
      </div>

      <div class="doc-bloques">
        <div class="doc-bloque">
          <h5>Cliente</h5>
          <p><strong>${esc(c.cliente.nombre || '---')}</strong></p>
          ${datosCliente}
        </div>
        <div class="doc-bloque">
          <h5>Detalle</h5>
          <p><strong>Asunto:</strong> ${esc(c.asunto || '---')}</p>
          <p><strong>Entrega / ejecución:</strong> ${formatearFecha(c.fechaEntrega)}</p>
          <p><strong>Vigencia:</strong> ${diasVigencia} días</p>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>#</th><th>Descripción</th><th>Unidad</th>
            <th class="der">Cant.</th><th class="der">P. unit.</th><th class="der">Importe</th>
          </tr>
        </thead>
        <tbody>${filas}</tbody>
      </table>

      <div class="doc-totales">${totales}</div>

      ${datosPago}
      ${notas}
      ${condiciones}

      <div class="doc-firmas">
        <div class="doc-firma">Atentamente<br>${esc(n.nombre || 'Nombre del negocio')}</div>
        <div class="doc-firma">Aceptada por<br>${esc(c.cliente.nombre || 'Cliente')}</div>
      </div>

      <div class="doc-pie">Gracias por su preferencia.</div>
    </div>
  `;
}

// ==================== Guardar, PDF y compartir ====================

// Muestra una ruedita en el botón mientras se prepara el PDF
function ocupado(boton, activo) {
  boton.classList.toggle('cargando', activo);
  boton.disabled = activo;
}

function guardarCotizacion() {
  if (cotizacion.items.length === 0) {
    avisar('Agrega al menos un concepto.');
    return false;
  }

  const copia = JSON.parse(JSON.stringify(cotizacion));
  const posicion = historial.findIndex(h => h.folio === copia.folio);

  if (posicion >= 0) {
    historial[posicion] = copia;      // ya existía: se actualiza
  } else {
    historial.unshift(copia);         // nueva: se agrega arriba
    numeroFolio++;
    guardar(CLAVE_NUMERO_FOLIO, numeroFolio);
  }

  guardar(CLAVE_HISTORIAL, historial);
  celebrar(posicion >= 0 ? '¡Cotización actualizada!' : '¡Cotización guardada!', `Folio ${copia.folio}`);
  return true;
}

function opcionesPdf(nombreArchivo) {
  return {
    margin: [10, 10, 10, 10],
    filename: nombreArchivo,
    image: { type: 'jpeg', quality: 0.98 },
    // scrollX y scrollY en 0 evitan que la hoja salga recorrida y cortada
    html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', scrollX: 0, scrollY: 0 },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', '.doc-totales', '.doc-pago', '.doc-firmas'] }
  };
}

function nombreDelPdf() {
  return `${cotizacion.folio}_${limpiarNombreArchivo(cotizacion.cliente.nombre)}.pdf`;
}

// Crea un elemento temporal con el documento para convertirlo
function elementoParaPdf() {
  const caja = document.createElement('div');
  caja.innerHTML = htmlDocumento(cotizacion);
  return caja;
}

function hayLibreriaPdf() {
  if (typeof html2pdf === 'undefined') {
    avisar('Necesitas internet la primera vez para generar el PDF.');
    return false;
  }
  return true;
}

$('botonGuardar').addEventListener('click', guardarCotizacion);

$('botonPdf').addEventListener('click', async () => {
  if (cotizacion.items.length === 0) { avisar('Agrega al menos un concepto.'); return; }
  if (!hayLibreriaPdf()) return;

  avisar('Creando PDF...');
  window.scrollTo(0, 0); // la hoja se captura desde arriba
  ocupado($('botonPdf'), true);
  try {
    await html2pdf().set(opcionesPdf(nombreDelPdf())).from(elementoParaPdf()).save();
    avisar('PDF descargado');
  } catch (error) {
    avisar('No se pudo crear el PDF. Intenta de nuevo.');
  } finally {
    ocupado($('botonPdf'), false);
  }
});

$('botonCompartir').addEventListener('click', async () => {
  if (cotizacion.items.length === 0) { avisar('Agrega al menos un concepto.'); return; }
  if (!hayLibreriaPdf()) return;

  const t = calcular(cotizacion);
  const resumen =
    `*${negocio.nombre || 'COTIZACIÓN'} - COTIZACIÓN*\n` +
    `*Folio:* ${cotizacion.folio}\n` +
    `*Cliente:* ${cotizacion.cliente.nombre || '---'}\n` +
    `*TOTAL:* ${dinero(t.total)}\n` +
    (t.porcAnticipo > 0 ? `*Anticipo (${t.porcAnticipo}%):* ${dinero(t.anticipo)}` : '');

  avisar('Preparando archivo...');
  window.scrollTo(0, 0); // la hoja se captura desde arriba
  ocupado($('botonCompartir'), true);
  try {
    const nombre = nombreDelPdf();
    const blob = await html2pdf().set(opcionesPdf(nombre)).from(elementoParaPdf()).outputPdf('blob');
    const archivo = new File([blob], nombre, { type: 'application/pdf' });

    // Si el teléfono permite compartir archivos, se abre el menú de compartir
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      await navigator.share({ title: `Cotización ${cotizacion.folio}`, text: resumen, files: [archivo] });
      return;
    }

    // Plan B: descargar el PDF y abrir WhatsApp con el resumen
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 4000);

    avisar('PDF descargado. Adjúntalo en WhatsApp.');
    window.open('https://wa.me/?text=' + encodeURIComponent(resumen), '_blank');
  } catch (error) {
    if (error && error.name === 'AbortError') return; // la persona canceló
    avisar('No se pudo compartir. Intenta de nuevo.');
  } finally {
    ocupado($('botonCompartir'), false);
  }
});

// El mismo botón está en "Cotizar" y en "Vista previa"
async function nuevaCotizacion() {
  const seguro = await preguntar({
    icono: '✨',
    titulo: '¿Nueva cotización?',
    mensaje: 'Se limpiarán los campos. Lo que no hayas guardado se perderá.',
    aceptar: 'Sí, empezar'
  });
  if (!seguro) return;
  cotizacion = crearCotizacion();
  guardarBorrador();
  cargarFormulario();

  // Limpia también el concepto que se estaba escribiendo
  $('itemCatalogo').value = '';
  $('itemDescripcion').value = '';
  $('itemUnidad').selectedIndex = 0;
  $('itemCantidad').value = 1;
  $('itemPrecio').value = '';

  mostrarPantalla('cotizar');
}

$('botonNueva').addEventListener('click', nuevaCotizacion);
$('botonNuevaCotizar').addEventListener('click', nuevaCotizacion);

// ==================== Pantalla: Historial ====================

function dibujarHistorial() {
  const filtro = $('buscarHistorial').value.trim().toLowerCase();

  const visibles = historial.filter(h => {
    const texto = `${h.folio} ${h.cliente.nombre} ${h.cliente.empresa} ${h.asunto}`.toLowerCase();
    return texto.includes(filtro);
  });

  if (visibles.length === 0) {
    $('listaHistorial').innerHTML = '<p class="vacio">No hay cotizaciones guardadas.</p>';
    return;
  }

  $('listaHistorial').innerHTML = visibles.map(h => `
    <article class="tarjeta-historial">
      <header>
        <span>${esc(h.folio)} · ${formatearFecha(h.fecha)}</span>
        <span class="estado estado-${h.estado}">${h.estado}</span>
      </header>
      <h4>${esc(h.cliente.nombre || 'Sin nombre')}</h4>
      <div>${esc(h.asunto || '')}</div>
      <div class="monto">${dinero(calcular(h).total)}</div>
      <div class="botones-historial">
        <button type="button" class="boton boton-secundario boton-pequeno" data-accion="abrir" data-folio="${esc(h.folio)}"><span class="icono" aria-hidden="true">📂</span>Abrir</button>
        <button type="button" class="boton boton-secundario boton-pequeno" data-accion="duplicar" data-folio="${esc(h.folio)}"><span class="icono" aria-hidden="true">📑</span>Duplicar</button>
        <button type="button" class="boton boton-secundario boton-pequeno" data-accion="estado" data-folio="${esc(h.folio)}"><span class="icono" aria-hidden="true">🔄</span>Cambiar estado</button>
        <button type="button" class="boton boton-peligro boton-pequeno" data-accion="borrar" data-folio="${esc(h.folio)}"><span class="icono" aria-hidden="true">🗑️</span>Eliminar</button>
      </div>
    </article>
  `).join('');
}

$('buscarHistorial').addEventListener('input', dibujarHistorial);

$('listaHistorial').addEventListener('click', async evento => {
  const boton = evento.target.closest('[data-accion]');
  if (!boton) return;

  const folio = boton.dataset.folio;
  const posicion = historial.findIndex(h => h.folio === folio);
  if (posicion < 0) return;

  const accion = boton.dataset.accion;

  if (accion === 'abrir') {
    cotizacion = JSON.parse(JSON.stringify(historial[posicion]));
    guardarBorrador();
    cargarFormulario();
    mostrarPantalla('cotizar');
  }

  if (accion === 'duplicar') {
    cotizacion = JSON.parse(JSON.stringify(historial[posicion]));
    cotizacion.folio = folioDesdeNumero(numeroFolio);
    cotizacion.fecha = hoyISO();
    cotizacion.estado = 'Pendiente';
    guardarBorrador();
    cargarFormulario();
    mostrarPantalla('cotizar');
    avisar('Copia creada. Recuerda guardarla.');
  }

  if (accion === 'estado') {
    const actual = ESTADOS.indexOf(historial[posicion].estado);
    historial[posicion].estado = ESTADOS[(actual + 1) % ESTADOS.length];
    guardar(CLAVE_HISTORIAL, historial);
    dibujarHistorial();
  }

  if (accion === 'borrar') {
    const seguro = await preguntar({
      icono: '🗑️',
      titulo: '¿Eliminar cotización?',
      mensaje: `Se borrará la cotización ${folio}. No se puede deshacer.`,
      aceptar: 'Eliminar',
      peligro: true
    });
    if (!seguro) return;
    historial.splice(posicion, 1);
    guardar(CLAVE_HISTORIAL, historial);
    dibujarHistorial();
    celebrar('¡Cotización eliminada!');
  }
});

// ==================== Pantalla: Mi negocio ====================

function cargarFormularioNegocio() {
  document.querySelectorAll('[data-negocio]').forEach(campo => {
    campo.value = negocio[campo.dataset.negocio] ?? '';
  });
  dibujarLogo();
}

$('pantalla-negocio').addEventListener('input', evento => {
  const campo = evento.target.dataset.negocio;
  if (!campo) return;
  negocio[campo] = evento.target.type === 'number' ? num(evento.target.value) : evento.target.value;
  guardar(CLAVE_NEGOCIO, negocio);
});

// ----- Datos de pago -----
// La CLABE tiene 18 dígitos y el último sirve para detectar errores al escribirla
function clabeValida(texto) {
  const clabe = texto.replace(/[\s-]/g, '');
  if (!/^\d{18}$/.test(clabe)) return false;
  const pesos = [3, 7, 1];
  let suma = 0;
  for (let i = 0; i < 17; i++) suma += (Number(clabe[i]) * pesos[i % 3]) % 10;
  return (10 - (suma % 10)) % 10 === Number(clabe[17]);
}

$('botonGuardarPago').addEventListener('click', () => {
  const clabe = String(negocio.pagoClabe || '').trim();
  if (!negocio.pagoBanco.trim() && !negocio.pagoTitular.trim() && !clabe) {
    avisar('Escribe tus datos de pago.');
    return;
  }
  if (clabe && !clabeValida(clabe)) {
    avisar('Revisa la CLABE: no coincide. Son 18 dígitos.');
    return;
  }
  guardar(CLAVE_NEGOCIO, negocio);
  celebrar('¡Datos de pago guardados!', 'Revisa que sean correctos en la vista previa.');
});

// ----- Tema de colores -----
$('selectorTema').addEventListener('click', evento => {
  const boton = evento.target.closest('[data-tema-opcion]');
  if (!boton) return;
  negocio.tema = boton.dataset.temaOpcion;
  guardar(CLAVE_NEGOCIO, negocio);
  aplicarTema(negocio.tema);
  avisar('Tema aplicado');
});

// ----- Logotipo (se reduce para no llenar el almacenamiento) -----
$('archivoLogo').addEventListener('change', evento => {
  const archivo = evento.target.files[0];
  if (!archivo) return;

  const lector = new FileReader();
  lector.onload = () => {
    const imagen = new Image();
    imagen.onload = () => {
      const maximo = 300;
      const escala = Math.min(1, maximo / Math.max(imagen.width, imagen.height));
      const lienzo = document.createElement('canvas');
      lienzo.width = Math.round(imagen.width * escala);
      lienzo.height = Math.round(imagen.height * escala);
      lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
      negocio.logo = lienzo.toDataURL('image/png');
      guardar(CLAVE_NEGOCIO, negocio);
      dibujarLogo();
      avisar('Logotipo guardado');
    };
    imagen.src = lector.result;
  };
  lector.readAsDataURL(archivo);
});

function dibujarLogo() {
  $('vistaLogo').innerHTML = negocio.logo
    ? `<img src="${negocio.logo}" alt="Logotipo"><button type="button" class="boton boton-peligro boton-pequeno" id="quitarLogo">🗑️ Quitar logotipo</button>`
    : '';
}

$('vistaLogo').addEventListener('click', evento => {
  if (evento.target.id !== 'quitarLogo') return;
  negocio.logo = '';
  guardar(CLAVE_NEGOCIO, negocio);
  dibujarLogo();
});

// ----- Catálogo: crear y editar -----
let productoEnEdicion = null; // el producto que se está editando, o null

// Cambia el formulario entre "crear" y "editar" y llena sus campos
function modoProducto(producto) {
  productoEnEdicion = producto;
  $('catalogoNombre').value = producto ? producto.nombre : '';
  $('catalogoDescripcion').value = producto ? producto.descripcion : '';
  $('catalogoUnidad').value = producto ? producto.unidad : 'Pieza';
  $('catalogoPrecio').value = producto ? producto.precio : '';
  $('tituloProducto').textContent = producto ? '✏️ Editar producto' : 'Crear producto o servicio';
  $('botonAgregarCatalogo').textContent = producto ? '💾 Guardar cambios' : '+ Guardar en catálogo';
  $('botonCancelarEdicion').hidden = !producto;
}

$('botonCancelarEdicion').addEventListener('click', () => {
  modoProducto(null);
  avisar('Edición cancelada');
});

$('botonAgregarCatalogo').addEventListener('click', () => {
  const nombre = $('catalogoNombre').value.trim();
  const descripcion = $('catalogoDescripcion').value.trim();
  const precio = parseFloat($('catalogoPrecio').value);

  if (!nombre || isNaN(precio) || precio < 0) {
    avisar('Escribe el nombre y el precio.');
    return;
  }

  const datos = { nombre, descripcion, unidad: $('catalogoUnidad').value, precio };
  const editando = negocio.catalogo.includes(productoEnEdicion);
  if (editando) Object.assign(productoEnEdicion, datos);
  else negocio.catalogo.push(datos);
  guardar(CLAVE_NEGOCIO, negocio);

  modoProducto(null);
  dibujarCatalogo();
  dibujarSelectorCatalogo();
  celebrar(editando ? '¡Producto editado!' : '¡Producto guardado!', nombre);
});

$('listaCatalogo').addEventListener('click', async evento => {
  const usar = evento.target.closest('[data-usar]');
  if (usar) {
    // Llena el formulario de la cotización con el producto elegido
    $('itemCatalogo').value = usar.dataset.usar;
    $('itemCatalogo').dispatchEvent(new Event('change'));
    mostrarPantalla('cotizar');
    $('itemCatalogo').closest('.tarjeta').scrollIntoView();
    window.scrollBy(0, -80); // para que la barra superior no lo tape
    avisar('Revisa la cantidad y toca "Agregar concepto".');
    return;
  }

  const editar = evento.target.closest('[data-editar]');
  if (editar) {
    modoProducto(negocio.catalogo[Number(editar.dataset.editar)]);
    $('formularioProducto').scrollIntoView();
    window.scrollBy(0, -80);
    $('catalogoNombre').focus({ preventScroll: true });
    return;
  }

  const boton = evento.target.closest('[data-borrar]');
  if (!boton) return;
  const posicion = Number(boton.dataset.borrar);
  const seguro = await preguntar({
    icono: '🗑️',
    titulo: '¿Eliminar producto?',
    mensaje: `Se borrará "${negocio.catalogo[posicion].nombre}". No se puede deshacer.`,
    aceptar: 'Eliminar',
    peligro: true
  });
  if (!seguro) return;
  if (negocio.catalogo[posicion] === productoEnEdicion) modoProducto(null);
  negocio.catalogo.splice(posicion, 1);
  guardar(CLAVE_NEGOCIO, negocio);
  dibujarCatalogo();
  dibujarSelectorCatalogo();
  celebrar('¡Producto eliminado!');
});

$('buscarProducto').addEventListener('input', dibujarCatalogo);

// Quita acentos para ordenar y buscar ("Árbol" cuenta como "A")
function sinAcentos(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// Letra del grupo: la Ñ tiene el suyo; números y símbolos van en "#"
function letraInicial(texto) {
  const primera = texto.trim().charAt(0).toUpperCase();
  if (primera === 'Ñ') return 'Ñ';
  const letra = sinAcentos(primera).toUpperCase();
  return /^[A-Z]$/.test(letra) ? letra : '#';
}

function dibujarCatalogo() {
  const filtro = sinAcentos($('buscarProducto').value.trim());
  const visibles = productosOrdenados().filter(p => sinAcentos(`${p.nombre} ${p.descripcion}`).includes(filtro));
  $('totalProductos').textContent = `(${negocio.catalogo.length})`;

  if (visibles.length === 0) {
    $('listaCatalogo').innerHTML = `<p class="vacio">${
      negocio.catalogo.length ? 'No se encontraron productos.' : 'Todavía no has creado productos.'
    }</p>`;
    return;
  }

  let letraAnterior = '';
  $('listaCatalogo').innerHTML = visibles.map(p => {
    const letra = letraInicial(p.nombre);
    const titulo = letra !== letraAnterior ? `<div class="letra">${letra}</div>` : '';
    letraAnterior = letra;
    return `${titulo}
    <div class="item item-producto">
      <div class="item-nombre">
        <strong>${esc(p.nombre)}</strong>
        ${p.descripcion ? `<div class="item-detalle">${esc(p.descripcion)}</div>` : ''}
        <small>${dinero(p.precio)} · por ${esc(p.unidad.toLowerCase())}</small>
      </div>
      <div class="item-acciones">
        <button type="button" class="boton boton-secundario boton-pequeno" data-usar="${p.i}">➕ Cotizar</button>
        <button type="button" class="boton boton-secundario boton-pequeno" data-editar="${p.i}">✏️ Editar</button>
        <button type="button" class="boton-borrar" data-borrar="${p.i}" aria-label="Eliminar">✕</button>
      </div>
    </div>`;
  }).join('');
}

// ==================== Copia de seguridad ====================

const MARCA_RESPALDO = 'cotizador-negocios';

$('botonRespaldo').addEventListener('click', () => {
  const respaldo = {
    app: MARCA_RESPALDO,
    version: 1,
    creado: new Date().toISOString(),
    negocio,
    historial,
    numeroFolio,
    borrador: cotizacion
  };
  const blob = new Blob([JSON.stringify(respaldo)], { type: 'application/json' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = `respaldo-cotizador-${hoyISO()}.json`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 4000);
  avisar('Respaldo creado. Revisa tus Descargas.');
});

// ----- Revisión del archivo antes de usarlo -----
const esObjeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);

// Toma solo los campos conocidos y respeta el tipo (texto, número o sí/no)
function copiarCampos(base, datos) {
  const limpio = { ...base };
  Object.keys(base).forEach(clave => {
    const valor = datos[clave];
    if (valor === undefined || valor === null) return;
    if (typeof base[clave] === 'string') limpio[clave] = String(valor);
    if (typeof base[clave] === 'number') limpio[clave] = num(valor);
    if (typeof base[clave] === 'boolean') limpio[clave] = valor === true;
  });
  return limpio;
}

function limpiarConcepto(dato) {
  if (!esObjeto(dato)) throw new Error('Concepto no válido');
  return copiarCampos({ descripcion: '', unidad: 'Pieza', cantidad: 0, precio: 0 }, dato);
}

function limpiarCotizacion(dato) {
  if (!esObjeto(dato) || !Array.isArray(dato.items)) throw new Error('Cotización no válida');
  const base = crearCotizacion();
  const limpia = copiarCampos(base, dato);
  // Estos campos pueden venir como texto o número según cómo se capturaron
  ['vigenciaDias', 'descuentoPorcentaje', 'envio', 'ivaPorcentaje', 'anticipoPorcentaje']
    .forEach(clave => { limpia[clave] = num(dato[clave] ?? base[clave]); });
  limpia.cliente = copiarCampos(base.cliente, esObjeto(dato.cliente) ? dato.cliente : {});
  limpia.items = dato.items.map(limpiarConcepto);
  if (!ESTADOS.includes(limpia.estado)) limpia.estado = 'Pendiente';
  return limpia;
}

function limpiarRespaldo(dato) {
  if (!esObjeto(dato) || dato.app !== MARCA_RESPALDO ||
      !esObjeto(dato.negocio) || !Array.isArray(dato.historial)) {
    throw new Error('No es un respaldo de esta app');
  }
  const datosNegocio = copiarCampos(NEGOCIO_BASE, dato.negocio);
  const catalogo = Array.isArray(dato.negocio.catalogo) ? dato.negocio.catalogo : [];
  datosNegocio.catalogo = catalogo.map(p => {
    if (!esObjeto(p)) throw new Error('Producto no válido');
    return normalizarProducto(
      copiarCampos({ nombre: '', descripcion: '', unidad: 'Pieza', precio: 0 }, p)
    );
  });
  // El logotipo solo se acepta si es una imagen como las que guarda la app
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(datosNegocio.logo)) datosNegocio.logo = '';

  return {
    negocio: datosNegocio,
    historial: dato.historial.map(limpiarCotizacion),
    numeroFolio: Math.max(1, Math.floor(num(dato.numeroFolio))),
    borrador: dato.borrador ? limpiarCotizacion(dato.borrador) : null
  };
}

// Escribe todo; si algo falla, deja los datos como estaban
function escribirRespaldo(datos) {
  const nuevos = {
    [CLAVE_NEGOCIO]: datos.negocio,
    [CLAVE_HISTORIAL]: datos.historial,
    [CLAVE_NUMERO_FOLIO]: datos.numeroFolio,
    [CLAVE_BORRADOR]: datos.borrador
  };
  const anteriores = Object.keys(nuevos).map(clave => [clave, localStorage.getItem(clave)]);
  try {
    Object.entries(nuevos).forEach(([clave, valor]) => localStorage.setItem(clave, JSON.stringify(valor)));
  } catch (error) {
    anteriores.forEach(([clave]) => localStorage.removeItem(clave));
    anteriores.forEach(([clave, texto]) => { if (texto !== null) localStorage.setItem(clave, texto); });
    throw error;
  }
}

$('botonRestaurar').addEventListener('click', () => $('archivoRespaldo').click());

$('archivoRespaldo').addEventListener('change', async evento => {
  const archivo = evento.target.files[0];
  evento.target.value = ''; // permite volver a elegir el mismo archivo
  if (!archivo) return;

  let datos;
  try {
    datos = limpiarRespaldo(JSON.parse(await archivo.text()));
  } catch (error) {
    avisar('Ese archivo no es un respaldo válido.');
    return;
  }

  const pregunta =
    `El respaldo tiene ${datos.negocio.catalogo.length} productos y ` +
    `${datos.historial.length} cotizaciones guardadas.\n\n` +
    'Reemplazará TODOS los datos actuales de la app. ¿Continuar?';
  const seguro = await preguntar({
    icono: '📥',
    titulo: '¿Restaurar respaldo?',
    mensaje: pregunta,
    aceptar: 'Restaurar',
    peligro: true
  });
  if (!seguro) return;

  try {
    // El folio y el borrador se preparan con el negocio ya restaurado
    negocio = datos.negocio;
    numeroFolio = datos.numeroFolio;
    datos.borrador = datos.borrador || crearCotizacion();
    escribirRespaldo(datos);
  } catch (error) {
    negocio = { ...NEGOCIO_BASE, ...leerGuardado(CLAVE_NEGOCIO, {}) };
    numeroFolio = leerGuardado(CLAVE_NUMERO_FOLIO, 1);
    avisar('No se pudo restaurar. Revisa el espacio del teléfono.');
    return;
  }

  historial = datos.historial;
  cotizacion = datos.borrador;
  modoProducto(null);
  aplicarTema(negocio.tema);
  dibujarSelectorCatalogo();
  cargarFormulario();
  cargarFormularioNegocio();
  celebrar('¡Respaldo restaurado!');
});

// ==================== Inicio ====================

// Pie de donación
if (ENLACE_PAYPAL) {
  $('botonDonar').href = ENLACE_PAYPAL;
  $('pieDonacion').hidden = false;
}

// Recupera la cotización que se estaba haciendo (si cerraron la app)
cotizacion = leerGuardado(CLAVE_BORRADOR, null) || crearCotizacion();

aplicarTema(negocio.tema);
dibujarSelectorCatalogo();
cargarFormulario();

// Permite usar la app sin internet (solo funciona en https o localhost)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}