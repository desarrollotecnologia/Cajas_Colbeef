import assert from "node:assert/strict"
import test from "node:test"
import { destinoPuente, firmarTokenPuente, verificarTokenPuente } from "./puente.js"

const SECRETO = "secreto-prueba-puente"

test("acepta un token firmado vigente con perfil válido", () => {
  const token = firmarTokenPuente({
    cuenta: "logistica",
    nombre: "Logística",
    perfil: "logistica",
    volver: "http://localhost:8501/?retoma=abc",
    exp: Math.floor(Date.now() / 1000) + 600,
  }, SECRETO)
  const identidad = verificarTokenPuente(token, SECRETO)
  assert.equal(identidad.perfil, "logistica")
  assert.equal(identidad.cuenta, "logistica")
  assert.equal(identidad.nombre, "Logística")
  assert.equal(identidad.volver, "http://localhost:8501/?retoma=abc")
})

test("rechaza firma rota", () => {
  const token = firmarTokenPuente({
    cuenta: "x",
    nombre: "X",
    perfil: "contabilidad",
    exp: Math.floor(Date.now() / 1000) + 600,
  }, SECRETO)
  assert.throws(() => verificarTokenPuente(`${token}x`, SECRETO), /firma/i)
})

test("rechaza token vencido", () => {
  const token = firmarTokenPuente({
    cuenta: "x",
    nombre: "X",
    perfil: "admin",
    exp: Math.floor(Date.now() / 1000) - 10,
  }, SECRETO)
  assert.throws(() => verificarTokenPuente(token, SECRETO), /venció/i)
})

test("rechaza perfil inválido", () => {
  const token = firmarTokenPuente({
    cuenta: "x",
    nombre: "X",
    perfil: "operador",
    exp: Math.floor(Date.now() / 1000) + 600,
  }, SECRETO)
  assert.throws(() => verificarTokenPuente(token, SECRETO), /perfil/i)
})

test("destinoPuente apunta al hash del rol", () => {
  assert.equal(destinoPuente("logistica"), "/#logistica")
  assert.equal(destinoPuente("contabilidad"), "/#contabilidad")
  assert.equal(destinoPuente("admin"), "/#admin")
})

test("sin secreto responde 503", () => {
  assert.throws(() => verificarTokenPuente("a.b", ""), (error) => error.estado === 503)
})
