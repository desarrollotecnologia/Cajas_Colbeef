import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const archivo = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data", "paso", "excel-logistica.json")

let filasExcel

function cargar() {
  if (filasExcel) return filasExcel
  try {
    filasExcel = JSON.parse(readFileSync(archivo, "utf8"))
  } catch {
    filasExcel = []
  }
  return filasExcel
}

function dia(valor) {
  if (!valor) return ""
  if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor
  const fecha = valor instanceof Date ? valor : new Date(valor)
  if (Number.isNaN(fecha.getTime())) return ""
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(fecha)
}

function normalizar(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}

function mismoCliente(sirt, excel) {
  const amplio = normalizar(sirt)
  const corto = normalizar(excel)
  if (!amplio || !corto) return false
  if (amplio.includes(corto) || corto.includes(amplio)) return true
  return corto.split(" ").filter((parte) => parte.length >= 6).some((parte) => amplio.includes(parte))
}

function mismaCantidad(sirt, excel) {
  if (excel.cantidad === null || excel.cantidad === undefined) return true
  return Number(sirt.cantidad) === Number(excel.cantidad)
}

function buscar(fila, fuente, usadas) {
  const fecha = dia(fila.fecha)
  const candidatos = fuente.filter((item, indice) => {
    if (usadas.has(indice) || !mismaCantidad(fila, item) || !mismoCliente(fila.cliente, item.cliente)) return false
    return item.fechaRealizacion === fecha || item.fecha === fecha
  })
  const preferido = candidatos.find((item) => item.fechaRealizacion === fecha) || candidatos[0]
  if (!preferido) return null
  usadas.add(fuente.indexOf(preferido))
  return preferido
}

export function documentosNuevos(anteriores, completos) {
  const nuevos = []
  const referencias = []
  const vistas = new Set()
  for (let i = 0; i < completos.length; i += 1) {
    if (anteriores[i]?.documentoSiimed || !completos[i].documentoSiimed) continue
    const fecha = dia(completos[i].fecha)
    nuevos.push({
      detalleId: Number(completos[i].detalleId),
      vehiculoId: Number(completos[i].vehiculoId),
      documento: completos[i].documentoSiimed,
      referencia: completos[i].referencia || null,
      cliente: completos[i].cliente || null,
      cantidad: completos[i].cantidad ?? null,
      cajasActivo: Boolean(completos[i].cajasActivo),
      cajasCantidad: completos[i].cajasCantidad ?? null,
      canastillasActivo: Boolean(completos[i].canastillasActivo),
      canastillasCantidad: completos[i].canastillasCantidad ?? null,
      bultosActivo: Boolean(completos[i].bultosActivo),
      bultosCantidad: completos[i].bultosCantidad ?? null,
    })
    if (!fecha || !completos[i].referencia || !completos[i].cliente) continue
    const llave = `${fecha}|${completos[i].cliente}|${completos[i].referencia}`
    if (vistas.has(llave)) continue
    vistas.add(llave)
    referencias.push({ fecha, cliente: completos[i].cliente, referencia: completos[i].referencia })
  }
  return { nuevos, referencias }
}

export function completarDesdeExcel(registros) {
  const fuente = cargar()
  if (!fuente.length || !registros?.length) return registros
  const usadas = new Set()
  return registros.map((fila) => {
    if (fila.documentoSiimed) return fila
    const pareja = buscar(fila, fuente, usadas)
    if (!pareja) return fila
    return {
      ...fila,
      documentoSiimed: pareja.documento,
      referencia: pareja.referencia || fila.referencia,
    }
  })
}
