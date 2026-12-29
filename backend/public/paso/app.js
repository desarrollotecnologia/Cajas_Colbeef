const vista = document.querySelector("#vista")
const lede = document.querySelector("#lede")
const salir = document.querySelector("#salir")

let sesion = { perfil: null, usuario: null }
let refrescoContable = 0
const memoriaPestanas = {}

function escapar(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (caracter) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[caracter])
}

function ruta() {
  const hash = location.hash.replace(/^#/, "")
  const [seccion, id] = hash.split("/")
  return { seccion, id }
}

async function api(url, opciones = {}) {
  const respuesta = await fetch(url, opciones)
  const tipo = respuesta.headers.get("content-type") || ""
  const cuerpo = tipo.includes("json") ? await respuesta.json().catch(() => ({})) : {}
  if (!respuesta.ok) throw new Error(cuerpo.error || "No se pudo completar la solicitud.")
  return cuerpo
}

function panel(html) {
  vista.innerHTML = `<section class="panel glass">${html}</section>`
}

function recordarDesplegables(raiz) {
  if (!raiz) return
  const clave = raiz.querySelector("[data-vista]")?.dataset.vista || "vista"
  if (!memoriaPestanas[clave]) memoriaPestanas[clave] = { pestana: "", abiertos: {} }
  const memoria = memoriaPestanas[clave]
  raiz.querySelectorAll("details[data-desplegable]").forEach((detalle) => {
    if (detalle.dataset.desplegable in memoria.abiertos) detalle.open = memoria.abiertos[detalle.dataset.desplegable]
    if (detalle.dataset.toggleListo) return
    detalle.dataset.toggleListo = "1"
    detalle.addEventListener("toggle", () => {
      memoria.abiertos[detalle.dataset.desplegable] = detalle.open
    })
  })
}

function enlazarPestanas(raiz) {
  if (!raiz || raiz.dataset.pestanasListas) return
  raiz.dataset.pestanasListas = "1"
  const clave = raiz.querySelector("[data-vista]")?.dataset.vista || "vista"
  if (!memoriaPestanas[clave]) memoriaPestanas[clave] = { pestana: "", abiertos: {} }
  const memoria = memoriaPestanas[clave]
  const mostrar = (id) => {
    raiz.querySelectorAll("[data-panel]").forEach((panelVista) => {
      panelVista.hidden = panelVista.dataset.panel !== id
    })
    raiz.querySelectorAll(".pestana").forEach((boton) => {
      boton.classList.toggle("activa", boton.dataset.pestana === id)
      boton.setAttribute("aria-selected", boton.dataset.pestana === id ? "true" : "false")
    })
    memoria.pestana = id
  }
  raiz.querySelectorAll(".pestana").forEach((boton) => {
    boton.addEventListener("click", () => mostrar(boton.dataset.pestana))
  })
  raiz.querySelectorAll("details[data-desplegable]").forEach((detalle) => {
    if (detalle.dataset.desplegable in memoria.abiertos) detalle.open = memoria.abiertos[detalle.dataset.desplegable]
    detalle.addEventListener("toggle", () => {
      memoria.abiertos[detalle.dataset.desplegable] = detalle.open
    })
  })
  mostrar(memoria.pestana || raiz.querySelector(".pestana")?.dataset.pestana || "")
  recordarDesplegables(raiz)
}

const NOMBRES = { logistica: "Logística", contabilidad: "Contabilidad", admin: "Administrador" }

function destino(perfil) {
  if (perfil === "logistica") return "logistica"
  if (perfil === "admin") return "admin"
  return "contabilidad"
}

function regresoAdmin() {
  return sesion.perfil === "admin" ? `<p class="regreso"><a href="#admin">Volver al inicio</a></p>` : ""
}

function fechaIsoVisible(valor) {
  const texto = String(valor || "")
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    const [anio, mes, dia] = texto.split("-")
    return `${dia}/${mes}/${anio}`
  }
  return fechaDia(valor) || texto
}

function envolverTabla(html, opciones = {}) {
  const pista = opciones.pista === false
    ? ""
    : `<p class="pista-desplazamiento">Desplaza hacia los lados para ver más columnas</p>`
  return `<div class="tabla-envoltorio">${pista}${html}</div>`
}

function mostrarIngreso() {
  if (location.hash) history.replaceState(null, "", location.pathname + location.search)
}

function entrada() {
  detenerRefresco()
  lede.textContent = "Cada rol entra con su usuario. El administrador puede abrir las dos pantallas."
  salir.hidden = true
  mostrarIngreso()
  panel(`
    <div class="panel-cabecera">
      <h2>Ingresar</h2>
      <p class="ayuda">Usa tu usuario o correo y la clave asignada.</p>
    </div>
    <form id="login" class="form-ingreso">
      <label>Usuario<input id="usuario" name="usuario" type="text" maxlength="80" autocomplete="username" required /></label>
      <label>Clave<input id="clave" name="clave" type="password" maxlength="80" autocomplete="current-password" required /></label>
      <div class="acciones"><button class="btn btn-primary" type="submit">Entrar</button></div>
      <p class="aviso" id="aviso" role="alert" aria-live="polite"></p>
    </form>
  `)
  vista.querySelector("#login").addEventListener("submit", async (evento) => {
    evento.preventDefault()
    const aviso = vista.querySelector("#aviso")
    const datos = new FormData(evento.target)
    aviso.textContent = ""
    try {
      sesion = await api("/api/paso/sesion", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ usuario: datos.get("usuario"), clave: datos.get("clave") }),
      })
      const siguiente = destino(sesion.perfil)
      if (location.hash === `#${siguiente}`) dibujar()
      else location.hash = siguiente
    } catch (error) {
      aviso.textContent = error.message
    }
  })
}

const COLUMNAS = [
  ["FECHA", "fecha", "fecha"],
  ["LOTE", "lote", "texto"],
  ["CLIENTE DESPOSTE", "clienteDesposte", "texto"],
  ["CLIENTE", "cliente", "texto"],
  ["CANTIDAD", "cantidad", "cantidad"],
  ["CAJAS", "cajas", "empaque"],
  ["CANASTILLAS", "canastillas", "empaque"],
  ["PRODUCTO", "producto", "texto"],
  ["PESO LOTE (KG)", "pesoLote", "kilos"],
  ["PLACA DEL VEHÍCULO", "placa", "texto"],
  ["CONDUCTOR VEHICULO", "conductor", "texto"],
  ["DOCUMENTO SIMED", "documentoSiimed", "documento"],
  ["REFERENCIA", "referencia", "texto"],
  ["GUIA TRANSPORTE", "guiaTransporte", "texto"],
  ["RUTA / SUCURSAL / DESTINO", "rutaSucursalDestino", "texto"],
  ["PROPIETARIO", "propietario", "texto"],
  ["TIPO CONSERVACION", "tipoConservacion", "texto"],
]

const EMPAQUES = [
  ["cajas", "Cajas", "Cj"],
  ["canastillas", "Canastillas", "Ca"],
]

const kilos = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const enteros = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 })

function fechaDia(valor) {
  if (!valor) return ""
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return ""
  const partes = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(fecha)
  const tomar = (tipo) => partes.find((parte) => parte.type === tipo)?.value
  return `${tomar("day")}/${tomar("month")}/${tomar("year")}`
}

function textoCelda(fila, tipo, campo) {
  const valor = fila[campo]
  if (valor === null || valor === undefined || valor === "") return "—"
  if (tipo === "fecha") return fechaDia(valor) || "—"
  if (tipo === "kilos") return kilos.format(Number(valor))
  if (tipo === "entero") return enteros.format(Number(valor))
  return String(valor)
}

const REFERENCIAS = [
  ["30-10-24", "30-10-24 · Caja bandeja carne"],
  ["30-10-25", "30-10-25 · Caja cartón Colbeef negra"],
  ["30-10-26", "30-10-26 · Caja cartón Colbeef verde"],
  ["30-10-45", "30-10-45 · Caja bandeja 25 kg"],
  ["30-10-100019", "30-10-100019 · Olímpica"],
]

const REFERENCIA_CANASTILLA = "Canastilla"

function esOlimpica(cliente) {
  return /olimp/i.test(String(cliente || ""))
}

function usaReferenciaDeCaja(cajasActivo, canastillasActivo) {
  if (cajasActivo) return true
  if (canastillasActivo) return false
  return true
}

function referenciaCajaActual(valor, cliente) {
  if (esOlimpica(cliente)) return "30-10-100019"
  return REFERENCIAS.some(([codigo]) => codigo === valor) ? valor : "30-10-24"
}

function htmlReferencia(fila, editable, cajasActivo, canastillasActivo) {
  if (!usaReferenciaDeCaja(cajasActivo, canastillasActivo)) {
    return `<span class="ref-fija" data-ref-canastilla="1">${REFERENCIA_CANASTILLA}</span>`
  }
  if (esOlimpica(fila.cliente)) return `<span class="ref-fija">30-10-100019</span>`
  const actual = referenciaCajaActual(fila.referencia, fila.cliente)
  if (!editable) return `<span class="ref-fija">${escapar(actual)}</span>`
  const opciones = REFERENCIAS.map(([codigo, etiqueta]) => `<option value="${codigo}"${codigo === actual ? " selected" : ""}>${etiqueta}</option>`).join("")
  return `<label class="sr-only">Referencia de caja para ${escapar(fila.cliente || "cliente")}</label><select class="ref" aria-label="Referencia de caja">${opciones}</select>`
}

function celdaReferencia(fila, editable) {
  const cajasActivo = Boolean(fila.cajasActivo)
  const canastillasActivo = Boolean(fila.canastillasActivo)
  const usaCaja = usaReferenciaDeCaja(cajasActivo, canastillasActivo)
  const refCaja = referenciaCajaActual(fila.referencia, fila.cliente)
  const actual = usaCaja ? refCaja : REFERENCIA_CANASTILLA
  const clase = editable && !esOlimpica(fila.cliente) && usaCaja ? "celda-editable" : "celda-sirt"
  return `<td class="${clase} ref-celda" data-fecha="${escapar(fila.fecha || "")}" data-cliente="${escapar(fila.cliente || "")}" data-ref="${escapar(actual)}" data-ref-caja="${escapar(refCaja)}">${htmlReferencia(fila, editable, cajasActivo, canastillasActivo)}</td>`
}

function celdaCantidad(fila, editable) {
  const valor = fila.cantidad === null || fila.cantidad === undefined || fila.cantidad === "" ? "" : String(fila.cantidad)
  if (!editable) return `<td class="celda-sirt num">${valor === "" ? "—" : escapar(enteros.format(Number(valor)))}</td>`
  return `<td class="celda-editable num"><label class="sr-only">Cantidad</label><input class="cant" type="number" inputmode="numeric" min="0" step="1" value="${escapar(valor)}" aria-label="Cantidad" /></td>`
}

function celdaEmpaque(fila, campo, editable) {
  const activo = Boolean(fila[`${campo}Activo`])
  const cantidad = fila[`${campo}Cantidad`]
  const meta = EMPAQUES.find(([codigo]) => codigo === campo) || [campo, campo, campo]
  const etiqueta = meta[1]
  const corto = meta[2] || etiqueta
  if (!editable) {
    if (!activo) return `<td class="celda-sirt">—</td>`
    return `<td class="celda-sirt num">${escapar(cantidad ?? "—")}</td>`
  }
  return `<td class="celda-editable">
    <div class="empaque" data-tipo="${campo}">
      <label class="empaque-check"><input class="emp-activo" type="checkbox" ${activo ? "checked" : ""} aria-label="${etiqueta}" /><span>${corto}</span></label>
      <input class="emp-cant" type="number" inputmode="numeric" min="1" step="1" value="${activo && cantidad != null ? escapar(cantidad) : ""}" ${activo ? "" : "hidden"} aria-label="Cantidad de ${etiqueta}" />
    </div>
  </td>`
}

function celdaRecortada(texto, clase = "celda-sirt") {
  const limpio = String(texto)
  if (limpio === "—" || limpio.length <= 18) return `<td class="${clase}">${escapar(limpio)}</td>`
  const corto = limpio.slice(0, 18).trimEnd()
  return `<td class="${clase}"><details class="recorte"><summary>${escapar(corto)}…</summary><p>${escapar(limpio)}</p></details></td>`
}

function tablaDespachos(registros, editable) {
  const encabezados = COLUMNAS.map(([titulo, , tipo]) => `<th class="${tipo === "cantidad" || tipo === "kilos" || tipo === "empaque" ? "num" : ""}">${titulo}</th>`).join("")
  const filas = registros.map((fila) => {
    const celdas = COLUMNAS.map(([, campo, tipo]) => {
      if (campo === "referencia") return celdaReferencia(fila, editable)
      if (tipo === "cantidad") return celdaCantidad(fila, editable)
      if (tipo === "empaque") return celdaEmpaque(fila, campo, editable)
      if (tipo === "documento") {
        if (!editable) {
          return `<td class="celda-sirt">${fila.documentoSiimed
            ? `<span class="etiqueta-estado listo">Listo</span> ${escapar(fila.documentoSiimed)}`
            : `<span class="etiqueta-estado pendiente">Sin documento</span>`}</td>`
        }
        return `<td class="celda-editable"><label class="sr-only">Documento SIMED</label><input class="doc" data-detalle="${fila.detalleId}" data-vehiculo="${fila.vehiculoId}" data-fecha="${escapar(fila.fecha || "")}" data-cliente="${escapar(fila.cliente)}" value="${escapar(fila.documentoSiimed || "")}" maxlength="40" placeholder="H7-403" aria-label="Documento SIMED" /></td>`
      }
      const clase = tipo === "kilos" ? "celda-sirt num" : "celda-sirt"
      return celdaRecortada(textoCelda(fila, tipo, campo), clase)
    }).join("")
    return `<tr class="${fila.documentoSiimed ? "listo" : "pendiente"}" data-estado="${fila.documentoSiimed ? "listo" : "pendiente"}" data-detalle="${fila.detalleId}" data-vehiculo="${fila.vehiculoId}">${celdas}</tr>`
  }).join("")
  return envolverTabla(`<div class="tabla-marco tabla-ancha"><table><thead><tr>${encabezados}</tr></thead><tbody>${filas}</tbody></table></div>`)
}

async function pantallaDespachos() {
  const editable = ruta().seccion !== "contabilidad" && (sesion.perfil === "logistica" || sesion.perfil === "admin")
  lede.textContent = `${sesion.usuario} · ${NOMBRES[sesion.perfil]}`
  salir.hidden = false
  panel(`
    ${regresoAdmin()}
    <div class="panel-cabecera">
      <h2>${editable ? "Documento SIMED" : "Verificación de documentos"}</h2>
      <p class="ayuda">${editable
        ? "La fecha, el cliente, la cantidad y el resto salen de SIRT. El documento SIMED y la referencia de la caja los escribe Logística. Contabilidad carga el Excel."
        : "Revisa el documento SIMED que escribió Logística. Lo vacío todavía no tiene identificador."}</p>
    </div>
    <div class="pestanas" role="tablist" data-vista="logistica">
      <button type="button" class="pestana activa" data-pestana="realizados">Realizados</button>
      <button type="button" class="pestana" data-pestana="documento">Documento SIMED</button>
    </div>
    <section data-panel="realizados">
      <details class="desplegable realizado" data-desplegable="realizados" open>
        <summary>Realizados <span id="realizados-cuenta"></span></summary>
        <div class="cuerpo" id="realizados-tabla"><p class="estado estado-carga">Cargando los realizados.</p></div>
      </details>
    </section>
    <section data-panel="documento" hidden>
      <details class="desplegable" data-desplegable="despachos" open>
        <summary>Despachos <span id="despachos-cuenta"></span></summary>
        <div class="cuerpo">
          <form id="consulta" class="barra-filtros">
            ${filtroPeriodo()}
            <button class="btn btn-secondary" type="submit">Consultar</button>
          </form>
          <p class="leyenda" aria-hidden="true">
            <span class="leyenda-item"><span class="leyenda-muestra sirt"></span> Dato SIRT</span>
            <span class="leyenda-item"><span class="leyenda-muestra editable"></span> Editable</span>
            <span class="leyenda-item"><span class="leyenda-muestra pendiente"></span> Pendiente</span>
          </p>
          <p class="aviso" id="aviso" role="alert" aria-live="polite"></p>
          <div id="tabla"></div>
        </div>
      </details>
    </section>
  `)
  enlazarPestanas(vista.querySelector(".panel"))
  enlazarPeriodo(vista.querySelector("#consulta"))
  cargarRealizados()
  vista.querySelector("#consulta").addEventListener("submit", async (evento) => {
    evento.preventDefault()
    const aviso = vista.querySelector("#aviso")
    const periodo = periodoDe(evento.target)
    aviso.textContent = ""
    aviso.className = "aviso"
    vista.querySelector("#tabla").innerHTML = `<p class="estado estado-carga">Consultando los despachos.</p>`
    try {
      const cuerpo = await api(`/api/paso/despachos?${periodo.consulta}`)
      if (!cuerpo.registros.length) {
        const cuenta = vista.querySelector("#despachos-cuenta")
        if (cuenta) cuenta.textContent = "0"
        vista.querySelector("#tabla").innerHTML = `<p class="ayuda">${periodo.modo === "mes" ? "No hay despachos en ese mes." : "No hay despachos para esa fecha."}</p>`
        return
      }
      const pendientes = cuerpo.registros.filter((fila) => !fila.documentoSiimed).length
      const listos = cuerpo.registros.length - pendientes
      const periodoTexto = periodo.modo === "mes"
        ? `${fechaIsoVisible(cuerpo.desde)} al ${fechaIsoVisible(cuerpo.hasta)}`
        : fechaIsoVisible(cuerpo.desde || cuerpo.fecha)
      const resumen = `
        <div class="barra-resultados">
          <div class="resumen-consulta">
            <span>Período: <strong>${escapar(periodoTexto)}</strong></span>
            <span class="chip chip-info">${cuerpo.registros.length} clientes</span>
            <span class="chip chip-ok">${listos} con documento</span>
            <span class="chip ${pendientes ? "chip-warn" : "chip-ok"}">${pendientes} sin documento</span>
            <span class="estado estado-pendiente" id="cambios" hidden>Cambios sin guardar</span>
          </div>
          ${editable ? `<button class="btn btn-primary" id="guardar" type="button">Guardar</button>` : ""}
        </div>`
      const cuentaDespachos = vista.querySelector("#despachos-cuenta")
      if (cuentaDespachos) cuentaDespachos.textContent = String(cuerpo.registros.length)
      vista.querySelector("#tabla").innerHTML = `${resumen}${tablaDespachos(cuerpo.registros, editable)}<p class="estado" id="aviso-tabla" role="status" aria-live="polite"></p>`
      vista.querySelector("#guardar")?.addEventListener("click", guardarDocumentos)
      if (editable) enlazarEdicionDespachos()
      pegarEncabezado()
    } catch (error) {
      aviso.textContent = error.message
      aviso.className = "aviso estado-error"
      vista.querySelector("#tabla").innerHTML = ""
    }
  })
}

function marcarFilaCambiada(fila) {
  if (!fila) return
  fila.dataset.cambiada = "1"
  const cambios = vista.querySelector("#cambios")
  if (cambios) cambios.hidden = false
  const aviso = vista.querySelector("#aviso-tabla")
  if (aviso) {
    aviso.textContent = ""
    aviso.className = "estado"
  }
}

function sincronizarEmpaque(grupo) {
  const activo = grupo.querySelector(".emp-activo")
  const cantidad = grupo.querySelector(".emp-cant")
  if (!activo || !cantidad) return
  if (activo.checked) {
    cantidad.hidden = false
    cantidad.focus()
  } else {
    cantidad.hidden = true
    cantidad.value = ""
    cantidad.classList.remove("campo-invalido")
  }
}

function sincronizarReferenciaFila(fila) {
  const celda = fila?.querySelector(".ref-celda")
  if (!celda) return
  const cliente = celda.dataset.cliente || ""
  const selectActual = celda.querySelector(".ref")
  if (selectActual?.value) {
    celda.dataset.refCaja = selectActual.value
    celda.dataset.ref = selectActual.value
  }
  const cajasActivo = Boolean(fila.querySelector('.empaque[data-tipo="cajas"] .emp-activo')?.checked)
  const canastillasActivo = Boolean(fila.querySelector('.empaque[data-tipo="canastillas"] .emp-activo')?.checked)
  if (usaReferenciaDeCaja(cajasActivo, canastillasActivo)) {
    const referencia = referenciaCajaActual(celda.dataset.refCaja || celda.dataset.ref, cliente)
    celda.dataset.ref = referencia
    celda.dataset.refCaja = referencia
    const editable = !esOlimpica(cliente)
    celda.className = `${editable ? "celda-editable" : "celda-sirt"} ref-celda`
    celda.innerHTML = htmlReferencia({ cliente, referencia }, true, true, false)
    const select = celda.querySelector(".ref")
    select?.addEventListener("input", () => marcarFilaCambiada(fila))
    select?.addEventListener("change", () => {
      celda.dataset.ref = select.value
      celda.dataset.refCaja = select.value
      marcarFilaCambiada(fila)
    })
  } else {
    celda.dataset.ref = REFERENCIA_CANASTILLA
    celda.className = "celda-sirt ref-celda"
    celda.innerHTML = htmlReferencia({ cliente, referencia: REFERENCIA_CANASTILLA }, true, false, true)
  }
}

function enlazarEdicionDespachos() {
  vista.querySelectorAll(".doc, .ref, .cant, .emp-activo, .emp-cant").forEach((campo) => {
    const avisar = () => marcarFilaCambiada(campo.closest("tr"))
    campo.addEventListener("input", avisar)
    campo.addEventListener("change", avisar)
  })
  vista.querySelectorAll(".empaque").forEach((grupo) => {
    const activo = grupo.querySelector(".emp-activo")
    activo?.addEventListener("change", () => {
      const fila = grupo.closest("tr")
      sincronizarEmpaque(grupo)
      sincronizarReferenciaFila(fila)
      marcarFilaCambiada(fila)
    })
  })
  vista.querySelectorAll("tr[data-detalle]").forEach((fila) => sincronizarReferenciaFila(fila))
}

function empaqueDeFila(fila, tipo) {
  const grupo = fila.querySelector(`.empaque[data-tipo="${tipo}"]`)
  if (!grupo) return { activo: false, cantidad: null }
  const activo = Boolean(grupo.querySelector(".emp-activo")?.checked)
  const campo = grupo.querySelector(".emp-cant")
  if (!activo) {
    campo?.classList.remove("campo-invalido")
    return { activo: false, cantidad: null }
  }
  const crudo = String(campo?.value || "").trim()
  const cantidad = crudo === "" ? null : Number(crudo)
  const valido = Number.isInteger(cantidad) && cantidad > 0
  campo?.classList.toggle("campo-invalido", !valido)
  return { activo: true, cantidad: valido ? cantidad : null, invalido: !valido }
}

function filasRealizados(lista, { conEliminar = false } = {}) {
  const filas = lista || []
  if (!filas.length) return ""
  const admin = conEliminar && sesion.perfil === "admin"
  const cabeza = admin
    ? `<tr><th>DÍA DEL CARGUE</th><th>DOCUMENTO</th><th>CLIENTE</th><th>REFERENCIA</th><th class="num">CANTIDAD</th><th></th></tr>`
    : `<tr><th>DÍA DEL CARGUE</th><th>DOCUMENTO</th><th>CLIENTE</th><th>REFERENCIA</th><th class="num">CANTIDAD</th></tr>`
  const cuerpo = filas.map((fila) => {
    const base = `<td>${escapar(diaVisible(fila.fecha) || "—")}</td><td>${escapar(fila.documento)}</td><td>${escapar(fila.cliente || "—")}</td><td>${escapar(fila.referencia || "—")}</td><td class="num">${escapar(fila.cantidad ?? "—")}</td>`
    if (!admin) return `<tr>${base}</tr>`
    return `<tr>${base}<td class="acciones"><button class="btn btn-ghost" type="button" data-borrar-doc="${fila.detalleId}" data-borrar-veh="${fila.vehiculoId}" data-borrar-nombre="${escapar(fila.documento)}">Eliminar</button></td></tr>`
  }).join("")
  return `<div class="tabla-marco tabla-diferencias"><table><thead>${cabeza}</thead><tbody>${cuerpo}</tbody></table></div>`
}

function enlazarBorrarRealizados(contenedor, alBorrar) {
  if (sesion.perfil !== "admin" || !contenedor) return
  contenedor.querySelectorAll("[data-borrar-doc]").forEach((boton) => {
    boton.addEventListener("click", async () => {
      const documento = boton.dataset.borrarNombre || "este documento"
      if (!confirm(`Eliminar el documento ${documento}?`)) return
      boton.disabled = true
      try {
        await api(`/api/paso/documentos/${encodeURIComponent(boton.dataset.borrarDoc)}/${encodeURIComponent(boton.dataset.borrarVeh)}`, { method: "DELETE" })
        if (alBorrar) await alBorrar()
      } catch (error) {
        alert(error.message)
        boton.disabled = false
      }
    })
  })
}

async function cargarRealizados() {
  const tabla = vista.querySelector("#realizados-tabla")
  const cuenta = vista.querySelector("#realizados-cuenta")
  if (!tabla) return
  try {
    const cuerpo = await api("/api/paso/realizados")
    const filas = cuerpo.realizados || []
    if (cuenta) cuenta.textContent = String(filas.length)
    tabla.innerHTML = filas.length
      ? envolverTabla(filasRealizados(filas, { conEliminar: true }), { pista: false })
      : `<p class="ayuda">Todavía no hay cargues guardados.</p>`
    enlazarBorrarRealizados(tabla, cargarRealizados)
  } catch (error) {
    tabla.innerHTML = `<p class="estado estado-error">${escapar(error.message)}</p>`
  }
}

function filtroPeriodo() {
  return `
    <label>Ver por<select name="modo"><option value="dia">Día</option><option value="mes">Mes</option></select></label>
    <label data-modo="dia">Día<input name="fecha" type="date" required /></label>
    <label data-modo="mes" hidden>Mes<input name="mes" type="month" /></label>
  `
}

function enlazarPeriodo(formulario) {
  const modo = formulario.querySelector("[name=modo]")
  const aplicar = () => {
    const mes = modo.value === "mes"
    formulario.querySelectorAll("[data-modo]").forEach((etiqueta) => {
      const activo = etiqueta.dataset.modo === (mes ? "mes" : "dia")
      etiqueta.hidden = !activo
      etiqueta.querySelector("input").required = activo
    })
  }
  modo.addEventListener("change", aplicar)
  aplicar()
}

function periodoDe(formulario) {
  const modo = formulario.querySelector("[name=modo]").value === "mes" ? "mes" : "dia"
  const valor = formulario.querySelector(modo === "mes" ? "[name=mes]" : "[name=fecha]").value
  return { modo, consulta: `${modo === "mes" ? "mes" : "fecha"}=${encodeURIComponent(valor)}` }
}

async function guardarDocumentos() {
  const aviso = vista.querySelector("#aviso-tabla")
  const boton = vista.querySelector("#guardar")
  vista.querySelectorAll(".campo-invalido").forEach((campo) => campo.classList.remove("campo-invalido"))
  let invalidos = 0
  const registros = [...vista.querySelectorAll("tr[data-detalle]")].map((fila) => {
    const doc = fila.querySelector(".doc")
    const cant = fila.querySelector(".cant")
    const celdaRef = fila.querySelector(".ref-celda")
    const cliente = doc?.dataset.cliente || celdaRef?.dataset.cliente || ""
    const fecha = doc?.dataset.fecha || celdaRef?.dataset.fecha || vista.querySelector("#consulta [name=fecha]")?.value || ""
    const cantidadCruda = String(cant?.value ?? "").trim()
    let cantidad = null
    if (cantidadCruda !== "") {
      cantidad = Number(cantidadCruda)
      if (!Number.isInteger(cantidad) || cantidad < 0) {
        cant?.classList.add("campo-invalido")
        invalidos += 1
        cantidad = null
      }
    }
    const cajas = empaqueDeFila(fila, "cajas")
    const canastillas = empaqueDeFila(fila, "canastillas")
    if (cajas.invalido || canastillas.invalido) invalidos += 1
    let referencia = null
    if (!usaReferenciaDeCaja(cajas.activo, canastillas.activo) && canastillas.activo) {
      referencia = REFERENCIA_CANASTILLA
    } else if (/olimp/i.test(cliente)) {
      referencia = "30-10-100019"
    } else if (usaReferenciaDeCaja(cajas.activo, canastillas.activo)) {
      referencia = fila.querySelector(".ref")?.value || celdaRef?.dataset.refCaja || celdaRef?.dataset.ref || "30-10-24"
    }
    return {
      detalleId: Number(doc?.dataset.detalle || fila.dataset.detalle),
      vehiculoId: Number(doc?.dataset.vehiculo || fila.dataset.vehiculo),
      documentoSiimed: doc?.value || "",
      fecha,
      cliente,
      cantidad,
      cajasActivo: cajas.activo,
      cajasCantidad: cajas.cantidad,
      canastillasActivo: canastillas.activo,
      canastillasCantidad: canastillas.cantidad,
      bultosActivo: false,
      bultosCantidad: null,
      referencia,
      _cambiada: fila.dataset.cambiada === "1",
    }
  })
  if (invalidos) {
    aviso.textContent = "Revisa las cantidades en rojo: enteros válidos y, si el empaque está marcado, un número mayor a 0."
    aviso.className = "estado estado-error"
    return
  }
  const aEnviar = registros.filter((registro) => registro._cambiada)
  if (!aEnviar.length) {
    aviso.textContent = "No hay cambios para guardar."
    aviso.className = "estado estado-pendiente"
    return
  }
  boton.disabled = true
  aviso.textContent = "Guardando…"
  aviso.className = "estado estado-carga"
  try {
    await api("/api/paso/documentos", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        registros: aEnviar.map(({ _cambiada, ...registro }) => registro),
      }),
    })
    aviso.textContent = "Documentos, cantidades y empaque guardados. Contabilidad ya puede verificarlos."
    aviso.className = "estado estado-ok"
    const cambios = vista.querySelector("#cambios")
    if (cambios) cambios.hidden = true
    vista.querySelectorAll("tr[data-cambiada]").forEach((fila) => delete fila.dataset.cambiada)
    cargarRealizados()
  } catch (error) {
    aviso.textContent = error.message
    aviso.className = "estado estado-error"
  } finally {
    boton.disabled = false
  }
}

function diaVisible(valor) {
  if (!valor) return ""
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return ""
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(fecha)
}

function fechaVisible(valor) {
  if (!valor) return ""
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return ""
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(fecha)
}

let mesContable = ""

function bloqueMes() {
  return `
    <form id="mes" class="acciones">
      <label>Mes<input id="mes-valor" name="mes" type="month" value="${escapar(mesContable)}" required /></label>
      <button class="btn btn-primary" type="submit">Ver mes</button>
    </form>
    <p class="ayuda">Muestra del día 1 al último día del mes que elijas.</p>
    <div id="mes-tabla"></div>
  `
}

async function cargarMes(aviso) {
  const tabla = vista.querySelector("#mes-tabla")
  if (!tabla || !mesContable) return
  tabla.innerHTML = `<p class="ayuda">Consultando el mes.</p>`
  try {
    const cuerpo = await api(`/api/paso/despachos?mes=${encodeURIComponent(mesContable)}`)
    if (!cuerpo.registros.length) {
      tabla.innerHTML = `<p class="ayuda">No hay despachos entre el ${escapar(cuerpo.desde)} y el ${escapar(cuerpo.hasta)}.</p>`
      return
    }
    tabla.innerHTML = `<p class="ayuda">${escapar(cuerpo.desde)} al ${escapar(cuerpo.hasta)} · ${cuerpo.registros.length} clientes.</p>${tablaDespachos(cuerpo.registros, false)}`
  } catch (error) {
    if (aviso) aviso.textContent = error.message
    tabla.innerHTML = ""
  }
}

function enlazarMes() {
  const formulario = vista.querySelector("#mes")
  if (!formulario) return
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault()
    mesContable = vista.querySelector("#mes-valor").value
    await cargarMes(vista.querySelector("#aviso"))
  })
  if (mesContable) cargarMes(vista.querySelector("#aviso"))
}

function firmaResultado(resultado, realizados) {
  const cruce = (resultado?.filas || []).map((fila) => `${fila.requiereRevision ? 1 : 0}:${fila.motivo || ""}`).join("|")
  const hechos = (realizados || []).map((fila) => `${fila.documento}:${fila.fecha || ""}`).join("|")
  return `${cruce}#${hechos}`
}

function vistaRevision(guardado) {
  const conservado = Boolean(guardado?.archivo)
  const archivo = conservado
    ? `<p class="ayuda">Archivo en uso: <strong>${escapar(guardado.archivo)}</strong>${guardado.fecha ? ` · cargado ${escapar(fechaVisible(guardado.fecha))}` : ""}. Al recargar, y cada 15 segundos, el cruce se actualiza con lo que guardó Logística.</p>`
    : `<p class="ayuda">Carga el Excel una vez. Después queda guardado y el cruce se actualiza con lo que registra Logística.</p>`
  return `
    ${regresoAdmin()}
    <div class="panel-cabecera">
      <h2>Paso de comprobantes entre empresas</h2>
      <p class="ayuda">Cada renglón se relaciona con Logística por el documento SIMED y por la referencia de la caja.</p>
    </div>
    <div class="pestanas" role="tablist" data-vista="contabilidad">
      <button type="button" class="pestana activa" data-pestana="realizados">Realizados</button>
      <button type="button" class="pestana" data-pestana="cruce">Cruce</button>
    </div>
    <section data-panel="realizados">
      <details class="desplegable realizado" data-desplegable="realizados" open>
        <summary>Realizados <span id="realizados-cuenta-revision"></span></summary>
        <div class="cuerpo" id="realizados-revision"></div>
      </details>
    </section>
    <section data-panel="cruce" hidden>
      <div class="revision-fija">
        ${archivo}
        <form id="plano" class="barra-filtros"${conservado ? ` data-conservado="1"` : ""}>
          <label>${conservado ? "Reemplazar archivo" : "Archivo Excel"}<input name="excel" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"${conservado ? "" : " required"} /></label>
          <button class="btn btn-primary" type="submit">${conservado ? "Reemplazar y cruzar" : "Cargar y cruzar"}</button>
          <p class="aviso" id="aviso" role="alert" aria-live="polite"></p>
        </form>
      </div>
      <div id="resultado" data-firma="${escapar(firmaResultado(guardado?.resultado, guardado?.realizados))}"></div>
    </section>
  `
}

function apartadoRealizados(lista) {
  const filas = lista || []
  const cuerpo = filas.length
    ? filasRealizados(filas, { conEliminar: true })
    : `<p class="ayuda">Logística todavía no registra documentos.</p>`
  return `<details class="desplegable realizado"><summary>Realizados <span>${filas.length}</span></summary><div class="cuerpo">${cuerpo}</div></details>`
}

function leyendaRevision() {
  return `<p class="leyenda" aria-hidden="true"><span class="leyenda-item"><span class="leyenda-muestra pendiente"></span> Celda con diferencia</span><span class="leyenda-item"><span class="leyenda-muestra sirt"></span> Dato del Excel</span></p>`
}

function bloqueResultado(guardado) {
  const resultado = guardado?.resultado
  if (resultado?.encabezados?.length) return tablaRevision(resultado)
  return `<p class="ayuda">Carga el Excel para cruzarlo con el documento SIMED y la referencia que registró Logística.</p>`
}

function detenerRefresco() {
  if (refrescoContable) clearInterval(refrescoContable)
  refrescoContable = 0
}

function pintarResultado(guardado) {
  const zona = vista.querySelector("#resultado")
  const realizados = vista.querySelector("#realizados-revision")
  if (!zona && !realizados) return
  if (zona) {
    zona.dataset.firma = firmaResultado(guardado?.resultado, guardado?.realizados)
    zona.innerHTML = bloqueResultado(guardado)
  }
  if (realizados) {
    const filas = guardado?.realizados || []
    const cuenta = vista.querySelector("#realizados-cuenta-revision")
    if (cuenta) cuenta.textContent = String(filas.length)
    realizados.innerHTML = filas.length
      ? filasRealizados(filas, { conEliminar: true })
      : `<p class="ayuda">Logística todavía no registra documentos.</p>`
    enlazarBorrarRealizados(realizados, async () => {
      const nuevo = await api("/api/paso/revision")
      pintarResultado(nuevo)
    })
  }
  recordarDesplegables(vista.querySelector(".panel"))
  enlazarCeldas()
}

async function pantallaContabilidad() {
  detenerRefresco()
  lede.textContent = `${sesion.usuario} · ${NOMBRES[sesion.perfil]}`
  salir.hidden = false
  panel(`<h2>Paso de comprobantes entre empresas</h2><p class="ayuda">Cargando.</p>`)
  let guardado = { resultado: null }
  try {
    guardado = await api("/api/paso/revision")
  } catch (error) {
    guardado = { resultado: null, aviso: error.message }
  }
  panel(vistaRevision(guardado))
  enlazarPestanas(vista.querySelector(".panel"))
  pintarResultado(guardado)
  if (guardado.aviso) {
    const aviso = vista.querySelector("#aviso")
    if (aviso) aviso.textContent = guardado.aviso
  }
  enlazarRevision()
}

function iniciarRefresco() {
  detenerRefresco()
  if (!vista.querySelector("#plano")?.dataset.conservado) return
  refrescoContable = setInterval(async () => {
    if (ruta().seccion !== "contabilidad") {
      detenerRefresco()
      return
    }
    try {
      const nuevo = await api("/api/paso/revision")
      const zona = vista.querySelector("#resultado")
      if (!zona || !nuevo?.resultado) return
      if (zona.dataset.firma === firmaResultado(nuevo.resultado, nuevo.realizados)) return
      pintarResultado(nuevo)
    } catch {
      /* la próxima vuelta vuelve a intentar */
    }
  }, 15000)
}

function pegarEncabezado() {
  const marco = document.querySelector(".tabla-ancha")
  const celdas = marco?.querySelectorAll("thead th")
  if (!celdas?.length) return
  const caja = marco.getBoundingClientRect()
  const alto = celdas[0].offsetHeight
  const desplazamiento = Math.min(Math.max(-caja.top, 0), Math.max(caja.height - alto, 0))
  const valor = desplazamiento ? `translateY(${desplazamiento}px)` : ""
  celdas.forEach((celda) => { celda.style.transform = valor })
}

function enlazarCeldas() {
  pegarEncabezado()
  vista.querySelectorAll("td.diferencia").forEach((celda) => {
    const mostrar = () => {
      vista.querySelectorAll("td.diferencia.sel").forEach((otra) => otra.classList.remove("sel"))
      celda.classList.add("sel")
      const detalle = vista.querySelector("#detalle")
      if (detalle) detalle.textContent = celda.dataset.detalle || ""
    }
    celda.addEventListener("click", mostrar)
    celda.addEventListener("keydown", (evento) => {
      if (evento.key === "Enter" || evento.key === " ") {
        evento.preventDefault()
        mostrar()
      }
    })
  })
}

function enlazarRevision() {
  iniciarRefresco()
  vista.querySelector("#plano")?.addEventListener("submit", async (evento) => {
    evento.preventDefault()
    const aviso = vista.querySelector("#aviso")
    const boton = evento.target.querySelector("button")
    aviso.textContent = ""
    boton.disabled = true
    try {
      const respuesta = await fetch("/api/paso/revision", { method: "POST", body: new FormData(evento.target) })
      const cuerpo = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) throw new Error(cuerpo.error || "No se pudo cruzar el archivo.")
      panel(vistaRevision(cuerpo))
      enlazarPestanas(vista.querySelector(".panel"))
      pintarResultado(cuerpo)
      enlazarRevision()
    } catch (error) {
      aviso.textContent = error.message
      boton.disabled = false
    }
  })
}

async function pantallaCarga(id, opciones = {}) {
  lede.textContent = `${sesion.usuario} · ${NOMBRES[sesion.perfil]}`
  salir.hidden = false
  panel(`<h2>Documento de Logística</h2><p class="ayuda">Cargando.</p>`)
  try {
    const carga = await api(`/api/paso/cargas/${encodeURIComponent(id)}`)
    const resultado = carga.resultado
    const revision = resultado?.encabezados?.length ? tablaRevision(resultado) : `<p class="ayuda">Sube el archivo de Contabilidad para cruzarlo con el documento de Logística.</p>`
    panel(`
      ${opciones.inicio ? regresoAdmin() : `<p><a href="#contabilidad">Volver</a></p>`}
      <h2>Revisión del documento</h2>
      <p class="ayuda">Logística subió ${escapar(carga.archivo)} el ${escapar(fechaVisible(carga.fechaCarga))}. El cruce usa tipo de documento, comprobante y número, y la secuencia del renglón.</p>
      ${revision}
      <form id="plano">
        <label>Paso de comprobantes entre empresas<input name="excel" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required /></label>
        <p class="ayuda">Sube el Excel con la hoja Hoja1: tipo de documento, comprobante, número, secuencia, identificación y centro de costo.</p>
        <div class="acciones"><button class="btn btn-primary" type="submit">Subir y comparar</button></div>
        <p class="aviso" id="aviso"></p>
      </form>
    `)
    vista.querySelectorAll("td.diferencia").forEach((celda) => {
      celda.addEventListener("click", () => {
        vista.querySelectorAll("td.diferencia.sel").forEach((otra) => otra.classList.remove("sel"))
        celda.classList.add("sel")
        const detalle = vista.querySelector("#detalle")
        if (detalle) detalle.textContent = celda.dataset.detalle || ""
      })
    })
    vista.querySelector("#plano").addEventListener("submit", async (evento) => {
      evento.preventDefault()
      const aviso = vista.querySelector("#aviso")
      const boton = evento.target.querySelector("button")
      aviso.textContent = ""
      boton.disabled = true
      try {
        const respuesta = await fetch(`/api/paso/cargas/${encodeURIComponent(id)}/excel`, { method: "POST", body: new FormData(evento.target) })
        const cuerpo = await respuesta.json().catch(() => ({}))
        if (!respuesta.ok) throw new Error(cuerpo.error || "No se pudo comparar el archivo.")
        await pantallaCarga(id, opciones)
      } catch (error) {
        aviso.textContent = error.message
        boton.disabled = false
      }
    })
  } catch (error) {
    panel(`<p><a href="#contabilidad">Volver</a></p><h2>Documento de Logística</h2><p class="aviso">${escapar(error.message)}</p>`)
  }
}

const COLUMNAS_REVISION = [
  "TIPO DE DOCUMENTO",
  "COMPROBANTE",
  "NÚMERO",
  "CÓDIGO LÍNEA",
  "CÓDIGO GRUPO",
  "CÓDIGO PRODUCTO",
  "CÓD. CENTRO DE COSTO",
  "CÓDIGO SUBCENTRO",
  "CÓDIGO BODEGA",
  "DESCRIPCIÓN MOVIMIENTO",
  "CANTIDAD",
  "FECHA DOCUMENTO",
]

const COLUMNA_REGISTRO_LOGISTICA = "FECHA REGISTRO LOGÍSTICA"

function tablaRevision(resultado) {
  const encabezados = resultado.encabezados || []
  const indices = Object.fromEntries(COLUMNAS_REVISION.map((nombre) => [nombre, encabezados.indexOf(nombre)]))
  const columnasCruce = new Set(["TIPO DE DOCUMENTO", "COMPROBANTE", "NÚMERO", "CÓDIGO LÍNEA", "CÓDIGO GRUPO", "CÓDIGO PRODUCTO"])
  const conDiferencias = (resultado.filas || []).filter((fila) => fila.requiereRevision)
  const aviso = resultado.resumen?.sinDiferencias
    ? `<p class="chip chip-ok">Sin diferencias</p>`
    : `<p class="chip chip-alerta">${conDiferencias.length} renglones con diferencias</p>`
  const apartado = conDiferencias.length
    ? `<details class="desplegable" data-desplegable="diferencias" open>
        <summary>Diferencias <span>${conDiferencias.length}</span></summary>
        <div class="cuerpo">
          <div class="tabla-marco tabla-diferencias"><table><thead><tr><th>DOCUMENTO</th><th>REFERENCIA</th><th>CLIENTE</th><th>CENTRO CARGADO</th><th>CENTRO CORRECTO</th><th>QUÉ REVISAR</th></tr></thead><tbody>${conDiferencias.map((fila) => `<tr class="alerta"><td>${escapar(`${fila.valores?.[0] || ""}${fila.valores?.[1] || ""}-${fila.valores?.[2] || ""}`)}</td><td>${escapar(fila.referencia || "—")}</td><td>${escapar(fila.cliente || "Sin cliente en el H7")}</td><td>${escapar(fila.centroRegistrado || "Vacío")}</td><td>${escapar(fila.centroEsperado || "—")}</td><td class="motivo">${escapar(fila.motivo)}</td></tr>`).join("")}</tbody></table></div>
        </div>
      </details>`
    : `<details class="desplegable" data-desplegable="diferencias" open><summary>Diferencias <span>0</span></summary><div class="cuerpo"><p class="ayuda">No hay diferencias.</p></div></details>`
  const pendientes = (resultado.pendientesLogistica || []).map((linea) => `<li>${escapar(linea.clave)} · ${escapar(linea.motivo)}</li>`).join("")
  const titulos = [...COLUMNAS_REVISION, COLUMNA_REGISTRO_LOGISTICA]
  const cuerpo = (resultado.filas || []).map((fila) => {
    const celdas = COLUMNAS_REVISION.map((encabezado) => {
      const indice = indices[encabezado]
      const valor = indice >= 0 ? (fila.valores?.[indice] ?? "") : ""
      let detalle = ""
      if (encabezado === "CÓD. CENTRO DE COSTO" && fila.diferencias?.centro) detalle = fila.diferencias.centro.motivo
      if (encabezado === "CANTIDAD" && fila.diferencias?.cantidad) detalle = fila.diferencias.cantidad.motivo
      if (fila.diferencias?.cruce && columnasCruce.has(encabezado)) detalle = fila.diferencias.cruce
      const marca = detalle ? ` class="diferencia" tabindex="0" role="button" data-detalle="${escapar(detalle)}" aria-label="Ver detalle de la diferencia"` : ""
      return `<td${marca}>${escapar(valor === "" ? "—" : valor)}</td>`
    }).join("")
    const registro = fechaVisible(fila.fechaRegistroLogistica) || "—"
    return `<tr>${celdas}<td>${escapar(registro)}</td></tr>`
  }).join("")
  return `
    <div class="revision-resumen">
      <div class="barra-resultados">
        <div class="resumen-consulta">${aviso}<span class="chip chip-info">${(resultado.filas || []).length} renglones</span></div>
      </div>
      ${leyendaRevision()}
      ${apartado}
      ${resultado.resumen?.sinDiferencias ? "" : `<p id="detalle" class="ayuda">Selecciona una celda marcada para ver el detalle.</p>`}
      ${pendientes ? `<details class="desplegable" data-desplegable="pendientes"><summary>Pendiente de cruce <span>${(resultado.pendientesLogistica || []).length}</span></summary><div class="cuerpo"><ul>${pendientes}</ul></div></details>` : ""}
    </div>
    <details class="desplegable" data-desplegable="excel">
      <summary>Excel cruzado <span>${(resultado.filas || []).length}</span></summary>
      <div class="cuerpo">
        ${envolverTabla(`<div class="tabla-marco tabla-ancha"><table><thead><tr>${titulos.map((encabezado) => `<th>${escapar(encabezado)}</th>`).join("")}</tr></thead><tbody>${cuerpo}</tbody></table></div>`)}
      </div>
    </details>
  `
}

function pantallaLogistica(confirmacion) {
  lede.textContent = `${sesion.usuario} · ${NOMBRES[sesion.perfil]}`
  salir.hidden = false
  const hecho = confirmacion
    ? `<div class="dato"><strong>Documento cargado</strong><span>${escapar(confirmacion.archivo)} · ${escapar(fechaVisible(confirmacion.fechaCarga))}</span><span>${escapar(confirmacion.estado)}</span></div>`
    : ""
  panel(`
    ${regresoAdmin()}
    <h2>Cargar documento de SIMED</h2>
    <p class="ayuda">Sube el documento de SIMED. Contabilidad carga su propio archivo y revisa el cruce.</p>
    ${hecho}
    <form id="carga">
      <label>Documento de SIMED<input name="documento" type="file" accept="application/json,.json" required /></label>
      <div class="acciones"><button class="btn btn-primary" type="submit">Cargar</button></div>
      <p class="aviso" id="aviso"></p>
    </form>
  `)
  vista.querySelector("#carga").addEventListener("submit", async (evento) => {
    evento.preventDefault()
    const aviso = vista.querySelector("#aviso")
    const boton = evento.target.querySelector("button")
    aviso.textContent = ""
    boton.disabled = true
    try {
      const respuesta = await fetch("/api/paso/cargas", { method: "POST", body: new FormData(evento.target) })
      const cuerpo = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) throw new Error(cuerpo.error || "No se pudo cargar el documento.")
      pantallaLogistica(cuerpo)
    } catch (error) {
      aviso.textContent = error.message
      boton.disabled = false
    }
  })
}

function pantallaAdmin() {
  lede.textContent = `${sesion.usuario} · Administrador`
  salir.hidden = false
  panel(`
    <div class="panel-cabecera">
      <h2>Administrador</h2>
      <p class="ayuda">Abre la carga de Logística, la revisión de Contabilidad o las cuentas de acceso.</p>
    </div>
    <div class="perfiles">
      <a class="btn btn-primary" href="#usuarios">Usuarios</a>
      <a class="btn btn-secondary" href="#logistica">Registrar documento y referencia</a>
      <a class="btn btn-ghost" href="#contabilidad">Cargar el Excel y revisar</a>
    </div>
    <p class="secreto"><a href="#uso">Uso del programa</a></p>
  `)
}

const PERFILES_USUARIO = [
  ["logistica", "Logística"],
  ["contabilidad", "Contabilidad"],
  ["admin", "Administrador"],
]

function pantallaUso() {
  lede.textContent = `${sesion.usuario} · Administrador`
  salir.hidden = false
  panel(`
    <p class="regreso"><a href="#admin">Volver al inicio</a></p>
    <div class="panel-cabecera">
      <h2>Uso del programa</h2>
      <p class="ayuda">Esta guía solo la ve el administrador.</p>
    </div>
    <h3>Logística</h3>
    <p class="ayuda">Elige la fecha y consulta. La tabla sale de SIRT: cliente, cantidad, lote y el resto. Logística solo escribe el documento SIMED, por ejemplo H7-403, y confirma la referencia de la caja. Olímpica queda siempre en 30-10-100019. Los demás parten de 30-10-24 y pueden elegir 30-10-25, 30-10-26 o 30-10-45. Si un texto es largo, la flecha lo abre. Guardar deja el documento listo para Contabilidad. La fecha del cargue se guarda sola y no se muestra en esta tabla.</p>
    <h3>Contabilidad</h3>
    <p class="ayuda">Sube una vez el Excel de paso de comprobantes. Queda guardado: al recargar, y cada 15 segundos, se vuelve a cruzar con lo que Logística haya guardado. El encabezado de las columnas se queda fijo al bajar. Hacia los lados solo se mueve la tabla. El centro de costo correcto es 309 para Olímpica y 600 para los demás. Las unidades se comparan con las que Logística registró para ese documento y esa referencia. Si falta el cruce o no coinciden, la celda queda marcada y el detalle está en Diferencias. Realizados lista los documentos que ya se cargaron, con el día, el cliente, la referencia y la cantidad.</p>
    <h3>Administrador</h3>
    <p class="ayuda">Puede abrir Logística y Contabilidad. En Usuarios crea, edita y elimina las cuentas. Siempre debe quedar al menos un administrador, y no se puede borrar la cuenta con la que se entró. En Realizados puede eliminar un documento cargado por error. Esta guía no aparece para los otros roles.</p>
  `)
}

async function pantallaUsuarios() {
  lede.textContent = `${sesion.usuario} · Administrador`
  salir.hidden = false
  panel(`<h2>Usuarios</h2><p class="ayuda">Cargando.</p>`)
  try {
    const cuentas = await api("/api/paso/usuarios")
    dibujarUsuarios(cuentas)
  } catch (error) {
    panel(`<p><a href="#admin">Volver al inicio</a></p><h2>Usuarios</h2><p class="aviso">${escapar(error.message)}</p>`)
  }
}

function dibujarUsuarios(cuentas, edicion = null) {
  const opciones = PERFILES_USUARIO.map(([valor, etiqueta]) => `<option value="${valor}"${edicion?.perfil === valor ? " selected" : ""}>${etiqueta}</option>`).join("")
  const filas = cuentas.map((cuenta) => `
    <tr>
      <td>${escapar(cuenta.usuario)}</td>
      <td>${escapar(cuenta.nombre)}</td>
      <td>${escapar(NOMBRES[cuenta.perfil] || cuenta.perfil)}</td>
      <td class="acciones">
        <button class="btn btn-ghost" type="button" data-editar="${escapar(cuenta.usuario)}">Editar</button>
        <button class="btn btn-ghost" type="button" data-eliminar="${escapar(cuenta.usuario)}"${cuenta.usuario === sesion.cuenta ? " disabled" : ""}>Eliminar</button>
      </td>
    </tr>
  `).join("")
  panel(`
    <p class="regreso"><a href="#admin">Volver al inicio</a></p>
    <div class="panel-cabecera">
      <h2>Usuarios</h2>
      <p class="ayuda">${edicion ? `Editando ${escapar(edicion.usuario)}. Deja la clave vacía si no quieres cambiarla.` : "El usuario admite letras, números, un punto y arroba, de 3 a 40 caracteres."}</p>
    </div>
    <div class="pestanas" role="tablist" data-vista="usuarios">
      <button type="button" class="pestana activa" data-pestana="cuentas">Usuarios</button>
    </div>
    <section data-panel="cuentas">
      <details class="desplegable" data-desplegable="cuentas" open>
        <summary>Cuentas <span>${cuentas.length}</span></summary>
        <div class="cuerpo">
          <form id="cuenta" class="rejilla-cuenta">
            <input type="hidden" name="original" value="${escapar(edicion?.usuario || "")}" />
            <label>Usuario<input name="usuario" type="text" maxlength="40" required value="${escapar(edicion?.usuario || "")}" /></label>
            <label>Nombre<input name="nombre" type="text" maxlength="80" required value="${escapar(edicion?.nombre || "")}" /></label>
            <label>Perfil<select name="perfil">${opciones}</select></label>
            <label>Clave<input name="clave" type="password" maxlength="80" ${edicion ? "" : "required"} placeholder="${edicion ? "Sin cambio" : ""}" /></label>
            <div class="acciones">
              <button class="btn btn-primary" type="submit">${edicion ? "Guardar cambios" : "Agregar"}</button>
              ${edicion ? `<button class="btn btn-ghost" type="button" id="cancelar-cuenta">Cancelar</button>` : ""}
            </div>
            <p class="aviso" id="aviso" role="alert" aria-live="polite"></p>
          </form>
          ${envolverTabla(`<div class="tabla-marco tabla-diferencias"><table><thead><tr><th>USUARIO</th><th>NOMBRE</th><th>PERFIL</th><th></th></tr></thead><tbody>${filas}</tbody></table></div>`, { pista: false })}
        </div>
      </details>
    </section>
  `)
  enlazarPestanas(vista.querySelector(".panel"))
  vista.querySelector("#cancelar-cuenta")?.addEventListener("click", () => dibujarUsuarios(cuentas))
  vista.querySelectorAll("[data-editar]").forEach((boton) => {
    boton.addEventListener("click", () => dibujarUsuarios(cuentas, cuentas.find((cuenta) => cuenta.usuario === boton.dataset.editar)))
  })
  vista.querySelectorAll("[data-eliminar]").forEach((boton) => {
    boton.addEventListener("click", async () => {
      if (!confirm(`Eliminar el usuario ${boton.dataset.eliminar}?`)) return
      try {
        await api(`/api/paso/usuarios/${encodeURIComponent(boton.dataset.eliminar)}`, { method: "DELETE" })
        await pantallaUsuarios()
      } catch (error) {
        vista.querySelector("#aviso").textContent = error.message
      }
    })
  })
  vista.querySelector("#cuenta").addEventListener("submit", async (evento) => {
    evento.preventDefault()
    const aviso = vista.querySelector("#aviso")
    const datos = new FormData(evento.target)
    const original = datos.get("original")
    const cuerpo = {
      usuario: datos.get("usuario"),
      nombre: datos.get("nombre"),
      perfil: datos.get("perfil"),
      clave: datos.get("clave"),
    }
    aviso.textContent = ""
    try {
      if (original) await api(`/api/paso/usuarios/${encodeURIComponent(original)}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) })
      else await api("/api/paso/usuarios", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) })
      await pantallaUsuarios()
    } catch (error) {
      aviso.textContent = error.message
    }
  })
}

function puede(seccion) {
  if (sesion.perfil === "admin") return true
  if (sesion.perfil === "logistica") return seccion === "logistica"
  return seccion === "contabilidad"
}

async function dibujar() {
  detenerRefresco()
  const { seccion, id } = ruta()
  if (!sesion.perfil) {
    entrada()
    return
  }
  if (!puede(seccion)) {
    location.hash = destino(sesion.perfil)
    return
  }
  if (seccion === "contabilidad") {
    pantallaContabilidad()
    return
  }
  if (seccion === "logistica") {
    pantallaDespachos()
    return
  }
  if (seccion === "admin") {
    pantallaAdmin()
    return
  }
  if (seccion === "usuarios") {
    pantallaUsuarios()
    return
  }
  if (seccion === "uso") {
    pantallaUso()
    return
  }
  pantallaDespachos()
}

salir.addEventListener("click", async () => {
  const regreso = typeof sesion.volver === "string" && /^https?:\/\//i.test(sesion.volver) ? sesion.volver : ""
  await api("/api/paso/sesion", { method: "DELETE" }).catch(() => {})
  if (regreso) {
    location.href = regreso
    return
  }
  sesion = { perfil: null, usuario: null }
  entrada()
})

window.addEventListener("hashchange", dibujar)
window.addEventListener("scroll", pegarEncabezado, { passive: true })
window.addEventListener("resize", pegarEncabezado)

const actual = await api("/api/paso/sesion")
sesion = actual.perfil ? actual : { perfil: null, usuario: null }
if (sesion.perfil && location.hash !== `#${destino(sesion.perfil)}` && !puede(ruta().seccion)) location.hash = destino(sesion.perfil)
else if (sesion.perfil && !location.hash) location.hash = destino(sesion.perfil)
else dibujar()
