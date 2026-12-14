import { createHmac, timingSafeEqual } from "node:crypto"
import { perfilValido } from "./sesion.js"

function errorPuente(estado, mensaje) {
  const error = new Error(mensaje)
  error.estado = estado
  throw error
}

/**
 * Verifica el token HMAC que firman Inventarios y Contabilidad.
 * Formato: base64url(JSON).hex(hmac-sha256(payload))
 */
export function verificarTokenPuente(token, secreto = process.env.PUENTE_SECRETO) {
  if (!secreto) errorPuente(503, "El puente no está configurado (falta PUENTE_SECRETO).")
  const texto = String(token || "").trim()
  const corte = texto.lastIndexOf(".")
  if (corte < 1) errorPuente(401, "El enlace de entrada a Cajas no es válido.")
  const payload = texto.slice(0, corte)
  const firma = texto.slice(corte + 1)
  const esperado = createHmac("sha256", secreto).update(payload).digest("hex")
  const a = Buffer.from(firma)
  const b = Buffer.from(esperado)
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    errorPuente(401, "La firma del enlace a Cajas no es válida.")
  }
  let datos
  try {
    datos = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))
  } catch {
    errorPuente(401, "El enlace de entrada a Cajas está dañado.")
  }
  const exp = Number(datos?.exp || 0)
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    errorPuente(401, "El enlace a Cajas ya venció. Vuelve a entrar desde la otra aplicación.")
  }
  const perfil = String(datos?.perfil || "").trim()
  if (!perfilValido(perfil)) errorPuente(403, "El perfil del enlace a Cajas no es válido.")
  const cuenta = String(datos?.cuenta || "").trim()
  const nombre = String(datos?.nombre || "").trim() || cuenta || "Usuario"
  if (!cuenta && !nombre) errorPuente(401, "El enlace a Cajas no identifica al usuario.")
  const volver = String(datos?.volver || "").trim() || null
  if (volver && !/^https?:\/\//i.test(volver)) {
    errorPuente(400, "La URL de regreso del enlace no es válida.")
  }
  return {
    perfil,
    cuenta: cuenta || nombre,
    nombre,
    volver,
    exp,
  }
}

export function destinoPuente(perfil) {
  if (perfil === "logistica") return "/#logistica"
  if (perfil === "contabilidad") return "/#contabilidad"
  return "/#admin"
}

/** Firma un token de prueba (solo tests). */
export function firmarTokenPuente(datos, secreto = process.env.PUENTE_SECRETO) {
  const cuerpo = JSON.stringify(datos)
  const payload = Buffer.from(cuerpo, "utf8").toString("base64url")
  const firma = createHmac("sha256", secreto).update(payload).digest("hex")
  return `${payload}.${firma}`
}
