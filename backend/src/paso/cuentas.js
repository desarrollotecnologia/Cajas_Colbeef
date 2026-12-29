import { timingSafeEqual } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { actualizarCuentaMysql, eliminarCuentaMysql, insertarCuentaMysql, leerCuentasMysql, usarMysql } from "./mysql.js"

const PERFILES = new Set(["logistica", "contabilidad", "admin"])

function rutaCuentas() {
  return process.env.PASO_USUARIOS || join(dirname(fileURLToPath(import.meta.url)), "..", "..", "usuarios.json")
}

function normalizar(valor) {
  return String(valor || "").trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
}

function accesoDe(valor) {
  return normalizar(valor).replace(/\s+/g, "")
}

function rechazo(estado, mensaje) {
  const error = new Error(mensaje)
  error.estado = estado
  return error
}

function leerArchivo() {
  try {
    const cuentas = JSON.parse(readFileSync(rutaCuentas(), "utf8"))
    return Array.isArray(cuentas) ? cuentas : []
  } catch {
    return []
  }
}

async function leerCuentas() {
  if (!usarMysql()) return leerArchivo()
  let cuentas = await leerCuentasMysql()
  if (cuentas.length) return cuentas
  const archivo = leerArchivo()
  for (const cuenta of archivo) {
    if (!cuenta?.usuario || !cuenta?.clave || !PERFILES.has(cuenta.perfil)) continue
    await insertarCuentaMysql({
      usuario: String(cuenta.usuario).slice(0, 40),
      nombre: String(cuenta.nombre || cuenta.usuario).slice(0, 80),
      perfil: cuenta.perfil,
      clave: String(cuenta.clave),
    })
  }
  cuentas = await leerCuentasMysql()
  return cuentas.length ? cuentas : archivo
}

function guardarCuentas(cuentas) {
  writeFileSync(rutaCuentas(), JSON.stringify(cuentas, null, 2), "utf8")
}

function cuentaValida({ usuario, nombre, perfil, clave }, exigeClave) {
  const acceso = accesoDe(usuario)
  if (!/^[a-z0-9.@]{3,40}$/.test(acceso)) throw rechazo(400, "El usuario admite letras, números, un punto y arroba, de 3 a 40 caracteres.")
  const visible = String(nombre || "").trim()
  if (visible.length < 2 || visible.length > 80) throw rechazo(400, "El nombre debe tener entre 2 y 80 caracteres.")
  if (!PERFILES.has(perfil)) throw rechazo(400, "El perfil debe ser Logística, Contabilidad o Administrador.")
  const secreta = String(clave || "")
  if (exigeClave && (secreta.length < 4 || secreta.length > 80)) throw rechazo(400, "La clave debe tener entre 4 y 80 caracteres.")
  if (!exigeClave && secreta && (secreta.length < 4 || secreta.length > 80)) throw rechazo(400, "La clave debe tener entre 4 y 80 caracteres.")
  return { acceso, visible, perfil, secreta }
}

async function reflejar(cuentas) {
  if (usarMysql()) guardarCuentas(cuentas)
}

export async function listarCuentas() {
  const cuentas = await leerCuentas()
  return cuentas.map(({ usuario, nombre, perfil }) => ({ usuario, nombre, perfil }))
}

export async function crearCuenta(datos) {
  const cuenta = cuentaValida(datos, true)
  const cuentas = await leerCuentas()
  if (cuentas.some((item) => accesoDe(item.usuario) === cuenta.acceso)) throw rechazo(409, "Ese usuario ya existe.")
  const nueva = { usuario: cuenta.acceso, nombre: cuenta.visible, perfil: cuenta.perfil, clave: cuenta.secreta }
  if (usarMysql()) await insertarCuentaMysql(nueva)
  cuentas.push(nueva)
  if (usarMysql()) await reflejar(cuentas)
  else guardarCuentas(cuentas)
  return { usuario: cuenta.acceso, nombre: cuenta.visible, perfil: cuenta.perfil }
}

export async function actualizarCuenta(usuario, datos) {
  const cuentas = await leerCuentas()
  const indice = cuentas.findIndex((item) => accesoDe(item.usuario) === accesoDe(usuario))
  if (indice < 0) throw rechazo(404, "No existe ese usuario.")
  const cuenta = cuentaValida({ ...datos, clave: datos.clave || cuentas[indice].clave }, false)
  if (cuentas.some((item, posicion) => posicion !== indice && accesoDe(item.usuario) === cuenta.acceso)) {
    throw rechazo(409, "Ese usuario ya existe.")
  }
  const administradores = cuentas.filter((item) => item.perfil === "admin").length
  if (cuentas[indice].perfil === "admin" && cuenta.perfil !== "admin" && administradores < 2) {
    throw rechazo(400, "Debe quedar al menos un administrador.")
  }
  const anterior = cuentas[indice].usuario
  cuentas[indice] = {
    usuario: cuenta.acceso,
    nombre: cuenta.visible,
    perfil: cuenta.perfil,
    clave: datos.clave ? cuenta.secreta : cuentas[indice].clave,
  }
  if (usarMysql()) await actualizarCuentaMysql(anterior, cuentas[indice])
  if (usarMysql()) await reflejar(cuentas)
  else guardarCuentas(cuentas)
  return { usuario: cuenta.acceso, nombre: cuenta.visible, perfil: cuenta.perfil }
}

export async function eliminarCuenta(usuario) {
  const cuentas = await leerCuentas()
  const indice = cuentas.findIndex((item) => accesoDe(item.usuario) === accesoDe(usuario))
  if (indice < 0) throw rechazo(404, "No existe ese usuario.")
  const administradores = cuentas.filter((item) => item.perfil === "admin").length
  if (cuentas[indice].perfil === "admin" && administradores < 2) throw rechazo(400, "Debe quedar al menos un administrador.")
  const borrada = cuentas[indice].usuario
  cuentas.splice(indice, 1)
  if (usarMysql()) await eliminarCuentaMysql(borrada)
  if (usarMysql()) await reflejar(cuentas)
  else guardarCuentas(cuentas)
}

function mismas(izquierda, derecha) {
  const a = Buffer.from(izquierda)
  const b = Buffer.from(derecha)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function autenticar(usuario, clave) {
  const cuentas = await leerCuentas()
  const buscado = accesoDe(usuario)
  const claveIngresada = String(clave || "")
  const cuenta = cuentas.find((item) => accesoDe(item.usuario) === buscado)
  if (!cuenta || !PERFILES.has(cuenta.perfil) || !mismas(String(cuenta.clave || ""), claveIngresada)) return null
  return {
    usuario: String(cuenta.nombre || cuenta.usuario).trim(),
    perfil: cuenta.perfil,
    cuenta: String(cuenta.usuario),
  }
}
