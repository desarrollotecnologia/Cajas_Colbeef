import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { eliminarDocumentoMysql, guardarDocumentosMysql, leerDocumentosMysql, usarMysql } from "./mysql.js"

const raiz = process.env.PASO_DATOS || join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data", "paso")

function ruta() {
  return join(raiz, "documentos.json")
}

export function claveDocumento(detalleId, vehiculoId) {
  return `${detalleId}:${vehiculoId}`
}

function leerArchivo() {
  mkdirSync(raiz, { recursive: true })
  try {
    return JSON.parse(readFileSync(ruta(), "utf8"))
  } catch {
    return {}
  }
}

export async function leerDocumentos() {
  if (usarMysql()) return leerDocumentosMysql()
  return leerArchivo()
}

export async function guardarDocumentos(registros, usuario) {
  if (usarMysql()) {
    await guardarDocumentosMysql(registros, usuario)
    return leerDocumentos()
  }
  const guardados = leerArchivo()
  const fecha = new Date().toISOString()
  for (const registro of registros) {
    const clave = claveDocumento(registro.detalleId, registro.vehiculoId)
    if (!registro.documento) {
      delete guardados[clave]
      continue
    }
    guardados[clave] = {
      documento: registro.documento,
      referencia: registro.referencia || null,
      cliente: registro.cliente || null,
      cantidad: registro.cantidad ?? null,
      cajasActivo: Boolean(registro.cajasActivo),
      cajasCantidad: registro.cajasActivo ? registro.cajasCantidad ?? null : null,
      canastillasActivo: Boolean(registro.canastillasActivo),
      canastillasCantidad: registro.canastillasActivo ? registro.canastillasCantidad ?? null : null,
      bultosActivo: Boolean(registro.bultosActivo),
      bultosCantidad: registro.bultosActivo ? registro.bultosCantidad ?? null : null,
      usuario,
      fecha,
    }
  }
  writeFileSync(ruta(), JSON.stringify(guardados), "utf8")
  return guardados
}

export function diaEnBogota(valor) {
  if (!valor) return ""
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) {
    const texto = String(valor)
    return /^\d{4}-\d{2}-\d{2}/.test(texto) ? texto.slice(0, 10) : ""
  }
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(fecha)
}

function compararDocumento(a, b) {
  const partes = (valor) => {
    const texto = String(valor || "").trim().toUpperCase()
    const corte = texto.match(/^(.*?)(\d+)$/)
    return corte ? [corte[1], Number(corte[2])] : [texto, 0]
  }
  const [prefijoA, numeroA] = partes(a.documento)
  const [prefijoB, numeroB] = partes(b.documento)
  const prefijo = prefijoA.localeCompare(prefijoB, "es")
  if (prefijo) return prefijo
  return numeroA - numeroB
}

export async function listarRealizados(guardados, filtro = {}) {
  const fuente = guardados || await leerDocumentos()
  return Object.entries(fuente)
    .filter(([, item]) => item?.documento)
    .map(([clave, item]) => {
      const [detalle, vehiculo] = clave.split(":")
      return {
        detalleId: Number(detalle),
        vehiculoId: Number(vehiculo),
        documento: item.documento,
        referencia: item.referencia || null,
        cliente: item.cliente || null,
        cantidad: item.cantidad ?? null,
        usuario: item.usuario || null,
        fecha: item.fecha || null,
      }
    })
    .filter((item) => {
      const dia = diaEnBogota(item.fecha)
      if (filtro.fecha) return dia === filtro.fecha
      if (filtro.mes) return dia.startsWith(`${filtro.mes}-`)
      return true
    })
    .sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")) || compararDocumento(a, b))
}

export async function eliminarDocumento(detalleId, vehiculoId) {
  const detalle = Number(detalleId)
  const vehiculo = Number(vehiculoId)
  if (!Number.isInteger(detalle) || !Number.isInteger(vehiculo) || vehiculo < 1) {
    const error = new Error("No se pudo identificar el documento.")
    error.estado = 400
    throw error
  }
  if (usarMysql()) {
    const borrados = await eliminarDocumentoMysql(detalle, vehiculo)
    if (!borrados) {
      const error = new Error("No existe ese documento.")
      error.estado = 404
      throw error
    }
    return { ok: true }
  }
  const guardados = leerArchivo()
  const clave = claveDocumento(detalle, vehiculo)
  if (!guardados[clave]?.documento) {
    const error = new Error("No existe ese documento.")
    error.estado = 404
    throw error
  }
  delete guardados[clave]
  writeFileSync(ruta(), JSON.stringify(guardados), "utf8")
  return { ok: true }
}

export async function registrosParaCruce(guardados) {
  const fuente = guardados || await leerDocumentos()
  return Object.entries(fuente)
    .filter(([, item]) => item?.documento)
    .map(([clave, item]) => ({
      detalleId: Number(clave.split(":")[0]) || null,
      documento: item.documento,
      referencia: item.referencia || null,
      cliente: item.cliente || null,
      cantidad: item.cantidad ?? null,
      fechaRegistro: item.fecha || null,
    }))
}

function empaqueVacio() {
  return {
    cajasActivo: false,
    cajasCantidad: null,
    canastillasActivo: false,
    canastillasCantidad: null,
    bultosActivo: false,
    bultosCantidad: null,
  }
}

export async function aplicarDocumentos(registros, guardados) {
  const fuente = guardados || await leerDocumentos()
  return registros.map((fila) => {
    const guardado = fuente[claveDocumento(fila.detalleId, fila.vehiculoId)]
    if (!guardado) {
      return {
        ...fila,
        documentoSiimed: fila.documentoSiimed || null,
        documentoUsuario: null,
        documentoFecha: null,
        ...empaqueVacio(),
      }
    }
    return {
      ...fila,
      documentoSiimed: guardado.documento || fila.documentoSiimed || null,
      documentoUsuario: guardado.usuario || null,
      documentoFecha: guardado.fecha || null,
      cantidad: guardado.cantidad !== null && guardado.cantidad !== undefined ? guardado.cantidad : fila.cantidad,
      cajasActivo: Boolean(guardado.cajasActivo),
      cajasCantidad: guardado.cajasActivo ? guardado.cajasCantidad ?? null : null,
      canastillasActivo: Boolean(guardado.canastillasActivo),
      canastillasCantidad: guardado.canastillasActivo ? guardado.canastillasCantidad ?? null : null,
      bultosActivo: Boolean(guardado.bultosActivo),
      bultosCantidad: guardado.bultosActivo ? guardado.bultosCantidad ?? null : null,
    }
  })
}
