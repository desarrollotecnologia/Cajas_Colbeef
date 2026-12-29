import { createHmac, timingSafeEqual } from "node:crypto"
import { abrirSesion, cerrarSesion, perfilValido, tokenDe } from "./sesion.js"

const VENTANA_SEGUNDOS = 90

function fallo(estado, mensaje) {
  const error = new Error(mensaje)
  error.estado = estado
  return error
}

function rutaPedida(req) {
  return String(req.originalUrl || req.url || "").split("?")[0]
}

function leerFirma(token, metodo, ruta) {
  const secreto = process.env.API_SERVICIO_SECRETO || ""
  if (!secreto) throw fallo(503, "Cajas no tiene credencial de servicio.")
  if (!token || !String(token).includes(".")) throw fallo(401, "La credencial de servicio no es válida.")
  const corte = String(token).lastIndexOf(".")
  const payload = String(token).slice(0, corte)
  const firma = String(token).slice(corte + 1)
  const esperado = createHmac("sha256", secreto).update(payload).digest("hex")
  const recibida = Buffer.from(firma)
  const calculada = Buffer.from(esperado)
  if (recibida.length !== calculada.length || !timingSafeEqual(recibida, calculada)) {
    throw fallo(401, "La credencial de servicio no es válida.")
  }
  let datos
  try {
    const pad = "=".repeat((4 - (payload.length % 4)) % 4)
    datos = JSON.parse(Buffer.from(payload + pad, "base64url").toString("utf8"))
  } catch {
    throw fallo(401, "La credencial de servicio no es válida.")
  }
  if (!datos || typeof datos !== "object") throw fallo(401, "La credencial de servicio no es válida.")
  const exp = Number(datos.exp || 0)
  const ahora = Date.now() / 1000
  if (!Number.isFinite(exp) || exp < ahora || exp > ahora + VENTANA_SEGUNDOS) {
    throw fallo(401, "La credencial de servicio venció.")
  }
  if (String(datos.metodo || "").toUpperCase() !== String(metodo || "").toUpperCase() || String(datos.ruta || "") !== ruta) {
    throw fallo(401, "La credencial de servicio no corresponde a esta solicitud.")
  }
  const perfil = String(datos.perfil || "")
  const cuenta = String(datos.cuenta || "").trim().toLowerCase()
  const nombre = String(datos.nombre || cuenta).trim()
  if (!cuenta || !nombre || cuenta.length > 190 || nombre.length > 200 || !perfilValido(perfil)) {
    throw fallo(401, "La credencial de servicio no es válida.")
  }
  return { perfil, cuenta, nombre }
}

export function adjuntarServicio(req, res, next) {
  const firma = req.get("x-firma-servicio")
  if (!firma || tokenDe(req)) {
    next()
    return
  }
  try {
    const identidad = leerFirma(firma, req.method, rutaPedida(req))
    const token = abrirSesion(identidad.perfil, identidad.nombre, identidad.cuenta)
    const cookie = `paso=${encodeURIComponent(token)}`
    req.headers.cookie = req.headers.cookie ? `${req.headers.cookie}; ${cookie}` : cookie
    res.on("finish", () => cerrarSesion(token))
    next()
  } catch (error) {
    res.status(error.estado || 401).json({ error: error.message || "La credencial de servicio no es válida." })
  }
}
