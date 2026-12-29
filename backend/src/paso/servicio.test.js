import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"

const carpeta = mkdtempSync(join(tmpdir(), "paso-servicio-"))
process.env.PASO_ARCHIVOS = "1"
process.env.PASO_DATOS = carpeta
process.env.API_SERVICIO_SECRETO = "servicio-de-prueba-con-32-caracteres"
const { app } = await import("../server.js")

function firma(metodo, ruta, perfil, exp = Math.floor(Date.now() / 1000) + 60) {
  const cuerpo = JSON.stringify({
    perfil,
    cuenta: `${perfil}@colbeef.com`,
    nombre: perfil,
    metodo,
    ruta,
    exp,
  })
  const payload = Buffer.from(cuerpo).toString("base64url")
  const sello = createHmac("sha256", process.env.API_SERVICIO_SECRETO).update(payload).digest("hex")
  return `${payload}.${sello}`
}

let base
let servidor

test.before(async () => {
  servidor = app.listen(0, "127.0.0.1")
  await new Promise((resolve) => servidor.once("listening", resolve))
  base = `http://127.0.0.1:${servidor.address().port}`
})

test.after(async () => {
  await new Promise((resolve, reject) => servidor.close((error) => (error ? reject(error) : resolve())))
})

test("Logística no entra a la revisión de Contabilidad", async () => {
  const ruta = "/api/paso/revision"
  const respuesta = await fetch(`${base}${ruta}`, {
    headers: { "x-firma-servicio": firma("GET", ruta, "logistica") },
  })
  assert.equal(respuesta.status, 403)
})

test("Contabilidad no guarda documentos de Logística", async () => {
  const ruta = "/api/paso/documentos"
  const respuesta = await fetch(`${base}${ruta}`, {
    method: "PUT",
    headers: {
      "content-type": "application/json",
      "x-firma-servicio": firma("PUT", ruta, "contabilidad"),
    },
    body: JSON.stringify({ registros: [] }),
  })
  assert.equal(respuesta.status, 403)
})

test("Contabilidad sí lee su revisión", async () => {
  const ruta = "/api/paso/revision"
  const respuesta = await fetch(`${base}${ruta}`, {
    headers: { "x-firma-servicio": firma("GET", ruta, "contabilidad") },
  })
  assert.equal(respuesta.status, 200)
  const cuerpo = await respuesta.json()
  assert.equal(Array.isArray(cuerpo.realizados), true)
})

test("una firma vencida o de otra ruta no abre sesión", async () => {
  const ruta = "/api/paso/revision"
  const vencida = await fetch(`${base}${ruta}`, {
    headers: { "x-firma-servicio": firma("GET", ruta, "contabilidad", Math.floor(Date.now() / 1000) - 10) },
  })
  assert.equal(vencida.status, 401)
  const otra = await fetch(`${base}${ruta}`, {
    headers: { "x-firma-servicio": firma("GET", "/api/paso/despachos", "contabilidad") },
  })
  assert.equal(otra.status, 401)
})
