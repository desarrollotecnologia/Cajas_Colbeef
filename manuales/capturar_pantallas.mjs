/**
 * Captura pantallas reales de Cajas, Inventarios y Contabilidad.
 * No imprime claves.
 */
import { spawn } from "node:child_process"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { createRequire } from "node:module"

const require = createRequire(join(dirname(fileURLToPath(import.meta.url)), "..", "backend", "package.json"))
const mysql = require("mysql2/promise")

const RAIZ = dirname(fileURLToPath(import.meta.url))
const IMG = join(RAIZ, "img")
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
const PUERTO = 9333
mkdirSync(IMG, { recursive: true })

function leerEnv(ruta) {
  const datos = {}
  let texto = ""
  try { texto = readFileSync(ruta, "utf8") } catch { return datos }
  for (const linea of texto.split(/\r?\n/)) {
    const limpio = linea.trim()
    if (!limpio || limpio.startsWith("#")) continue
    const corte = limpio.indexOf("=")
    if (corte < 1) continue
    datos[limpio.slice(0, corte).trim()] = limpio.slice(corte + 1).trim()
  }
  return datos
}

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

class Navegador {
  constructor(ws) {
    this.ws = ws
    this.id = 0
    this.pendientes = new Map()
    ws.addEventListener("message", (evento) => {
      const mensaje = JSON.parse(evento.data)
      if (mensaje.id && this.pendientes.has(mensaje.id)) {
        const { resolve, reject } = this.pendientes.get(mensaje.id)
        this.pendientes.delete(mensaje.id)
        if (mensaje.error) reject(new Error(mensaje.error.message))
        else resolve(mensaje.result)
      }
    })
  }

  enviar(method, params = {}) {
    const id = ++this.id
    this.ws.send(JSON.stringify({ id, method, params }))
    return new Promise((resolve, reject) => this.pendientes.set(id, { resolve, reject }))
  }

  async evaluar(expresion) {
    const resultado = await this.enviar("Runtime.evaluate", {
      expression: expresion,
      awaitPromise: true,
      returnByValue: true,
    })
    if (resultado.exceptionDetails) {
      const detalle = resultado.exceptionDetails.exception?.description || resultado.exceptionDetails.text
      throw new Error(detalle || "No se pudo leer la pantalla.")
    }
    return resultado.result?.value
  }

  async ir(url) {
    await this.enviar("Page.navigate", { url })
    await esperar(1200)
  }

  async esperarTexto(texto, intentos = 20) {
    for (let i = 0; i < intentos; i++) {
      const hay = await this.evaluar(`document.body && document.body.innerText.includes(${JSON.stringify(texto)})`)
      if (hay) return true
      await esperar(500)
    }
    return false
  }

  async captura(nombre, completa = true) {
    const resultado = await this.enviar("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: completa,
      fromSurface: true,
    })
    const ruta = join(IMG, nombre)
    writeFileSync(ruta, Buffer.from(resultado.data, "base64"))
    console.log(nombre)
    return ruta
  }
}

async function conectarChrome() {
  for (let i = 0; i < 30; i++) {
    try {
      const lista = await fetch(`http://127.0.0.1:${PUERTO}/json/list`).then((r) => r.json())
      const pagina = lista.find((item) => item.type === "page" && item.webSocketDebuggerUrl)
      if (pagina) {
        const ws = new WebSocket(pagina.webSocketDebuggerUrl)
        await new Promise((resolve, reject) => {
          ws.addEventListener("open", resolve)
          ws.addEventListener("error", reject)
        })
        const nav = new Navegador(ws)
        await nav.enviar("Page.enable")
        await nav.enviar("Runtime.enable")
        await nav.enviar("Emulation.setDeviceMetricsOverride", {
          width: 1440,
          height: 960,
          deviceScaleFactor: 1,
          mobile: false,
        })
        return nav
      }
    } catch {}
    await esperar(300)
  }
  throw new Error("Chrome no abrió el puerto de captura.")
}

async function cuentasCajas() {
  const env = leerEnv(join(RAIZ, "..", "backend", ".env"))
  const db = await mysql.createConnection({
    host: env.MYSQL_HOST,
    port: Number(env.MYSQL_PORT || 3306),
    user: env.MYSQL_USER,
    password: env.MYSQL_PASSWORD,
    database: env.MYSQL_DB,
  })
  const [filas] = await db.query("SELECT usuario, perfil, clave FROM cuenta")
  await db.end()
  const porPerfil = {}
  for (const fila of filas) {
    if (!porPerfil[fila.perfil] || fila.usuario === fila.perfil) porPerfil[fila.perfil] = fila
  }
  if (!porPerfil.admin) {
    const admin = filas.find((fila) => fila.perfil === "admin")
    if (admin) porPerfil.admin = admin
  }
  return porPerfil
}

async function cuentaInventario(rol) {
  const env = leerEnv("C:\\Users\\serversoft\\Inventarios\\.env")
  const db = await mysql.createConnection({
    host: env.DB_HOST,
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
  })
  const [filas] = await db.query(
    "SELECT nombre, rol, password FROM usuarios WHERE rol = ? AND (activo = 1 OR activo IS NULL) ORDER BY id LIMIT 1",
    [rol],
  )
  await db.end()
  return filas[0] || null
}

async function entrarCajas(nav, cuenta) {
  await nav.ir("http://192.168.20.205:3002/")
  await nav.esperarTexto("Ingresar")
  await nav.evaluar(`
    const usuario = document.querySelector("#usuario");
    const clave = document.querySelector("#clave");
    usuario.value = ${JSON.stringify(cuenta.usuario)};
    clave.value = ${JSON.stringify(cuenta.clave)};
    usuario.dispatchEvent(new Event("input", { bubbles: true }));
    clave.dispatchEvent(new Event("input", { bubbles: true }));
    document.querySelector("#login").requestSubmit();
    true
  `)
  await esperar(1500)
}

async function salirCajas(nav) {
  await nav.evaluar(`document.querySelector("#salir")?.click(); true`)
  await esperar(800)
}

async function llenarStreamlit(nav, usuario, clave) {
  await nav.evaluar(`
    const inputs = [...document.querySelectorAll("input")];
    const usuario = inputs.find((item) => item.getAttribute("aria-label") === "Usuario" || item.type === "text");
    const clave = inputs.find((item) => item.type === "password");
    const poner = (campo, valor) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(campo, valor);
      campo.dispatchEvent(new Event("input", { bubbles: true }));
      campo.dispatchEvent(new Event("change", { bubbles: true }));
    };
    poner(usuario, ${JSON.stringify(usuario)});
    poner(clave, ${JSON.stringify(clave)});
    true
  `)
  await esperar(400)
  await nav.evaluar(`
    const boton = [...document.querySelectorAll("button")].find((item) => item.innerText.includes("INGRESAR"));
    boton?.click();
    true
  `)
  await esperar(2500)
}

async function abrirMenuInventario(nav, texto) {
  await nav.evaluar(`window.scrollTo(0, 0); true`)
  const abierto = await nav.evaluar(`
    const etiquetas = [...document.querySelectorAll('[data-testid="stSidebar"] label, [data-testid="stRadio"] label')];
    const opcion = etiquetas.find((item) => item.innerText.includes(${JSON.stringify(texto)}));
    opcion?.click();
    Boolean(opcion)
  `)
  await esperar(3000)
  return abierto
}

async function abrirPestanaInventario(nav, texto) {
  await nav.evaluar(`
    (() => {
      const etiquetas = [...document.querySelectorAll("label")];
      const pestana = etiquetas.find((item) => item.innerText.trim() === ${JSON.stringify(texto)});
      pestana?.click();
      return Boolean(pestana);
    })()
  `)
  await esperar(2800)
}

async function capturar() {
  const perfilTmp = join(RAIZ, ".chrome-captura")
  const chrome = spawn(CHROME, [
    "--headless=new",
    "--disable-gpu",
    `--remote-debugging-port=${PUERTO}`,
    `--user-data-dir=${perfilTmp}`,
    "--window-size=1440,960",
    "about:blank",
  ], { stdio: "ignore" })

  const nav = await conectarChrome()
  try {
    await nav.ir("http://192.168.20.205:8000/index.html")
    await nav.esperarTexto("Iniciar sesión")
    await nav.captura("01-workcolbeef-ingreso.png", false)

    await nav.ir("http://192.168.20.205:8501/")
    await nav.esperarTexto("INGRESAR AL SISTEMA")
    await nav.captura("02-inventarios-ingreso.png", false)

    await nav.ir("http://192.168.20.205:7000/login?next=/cajas/vista")
    await nav.esperarTexto("Bienvenido")
    await nav.captura("03-contabilidad-ingreso.png", false)

    await nav.ir("http://192.168.20.205:3002/")
    await nav.esperarTexto("Ingresar")
    await nav.captura("04-cajas-ingreso.png", false)

    const cuentas = await cuentasCajas()

    if (cuentas.logistica) {
      await entrarCajas(nav, cuentas.logistica)
      if (await nav.esperarTexto("Realizados")) {
        await nav.captura("10-logistica-realizados.png")
        await nav.evaluar(`document.querySelector('[data-pestana="documento"]')?.click(); true`)
        await esperar(800)
        await nav.captura("11-logistica-documento.png")
        await nav.evaluar(`
          const fecha = document.querySelector('input[name="fecha"]');
          const modo = document.querySelector('select[name="modo"]');
          if (modo) { modo.value = "dia"; modo.dispatchEvent(new Event("change", { bubbles: true })); }
          if (fecha) { fecha.value = "2026-12-28"; fecha.dispatchEvent(new Event("input", { bubbles: true })); }
          document.querySelector("#consulta")?.requestSubmit();
          true
        `)
        await nav.esperarTexto("Guardar", 24)
        await esperar(800)
        await nav.captura("12-logistica-despachos.png")
        await nav.evaluar(`
          (() => {
            const marcos = [...document.querySelectorAll(".tabla-marco")].filter((el) => el.offsetParent);
            const marco = marcos[marcos.length - 1];
            if (marco) marco.scrollLeft = marco.scrollWidth;
            marco?.scrollIntoView({ block: "center" });
            return marco ? marco.scrollLeft : -1;
          })()
        `)
        await esperar(500)
        await nav.captura("13-logistica-documento-referencia.png", false)
      } else {
        console.log("logistica-no-entro")
      }
      await salirCajas(nav)
    }

    if (cuentas.contabilidad) {
      await entrarCajas(nav, cuentas.contabilidad)
      if (await nav.esperarTexto("Realizados")) {
        await nav.captura("20-contabilidad-realizados.png")
        await nav.evaluar(`document.querySelector('[data-pestana="cruce"]')?.click(); true`)
        await esperar(1500)
        await nav.captura("21-contabilidad-cruce.png")
        await nav.evaluar(`document.querySelector("#cajas-desplegable-diferencias, details")?.setAttribute("open", ""); true`)
        await esperar(400)
        await nav.captura("22-contabilidad-diferencias.png")
      } else {
        console.log("contabilidad-no-entro")
      }
      await salirCajas(nav)
    }

    if (cuentas.admin) {
      await entrarCajas(nav, cuentas.admin)
      if (await nav.esperarTexto("Administrador")) {
        await nav.captura("30-admin-inicio.png")
        await nav.evaluar(`location.hash = "#usuarios"; true`)
        await esperar(1200)
        await nav.captura("31-admin-usuarios.png")
        await nav.evaluar(`location.hash = "#uso"; true`)
        await esperar(800)
        await nav.captura("32-admin-uso.png")
        await nav.evaluar(`location.hash = "#logistica"; true`)
        await esperar(1200)
        await nav.captura("33-admin-logistica.png")
        await nav.evaluar(`location.hash = "#contabilidad"; true`)
        await esperar(1500)
        await nav.captura("34-admin-contabilidad.png")
      } else {
        console.log("admin-no-entro")
      }
      await salirCajas(nav)
    }

    const operador = await cuentaInventario("Operador")
    if (operador) {
      await nav.ir("http://192.168.20.205:8501/")
      await nav.esperarTexto("INGRESAR AL SISTEMA")
      await llenarStreamlit(nav, operador.nombre, operador.password)
      if (await nav.esperarTexto("Menú Principal", 16) || await nav.esperarTexto("Cajas", 8)) {
        await nav.captura("40-inventarios-menu.png", false)
        await abrirMenuInventario(nav, "Cajas")
        const enCajas = await nav.esperarTexto("Paso de comprobantes", 16)
        if (!enCajas) console.log("inventarios-cajas-no-abrio")
        await nav.captura("41-inventarios-logistica-realizados.png", false)
        await abrirPestanaInventario(nav, "Documento SIMED")
        await nav.captura("42-inventarios-logistica-documento.png", false)
        await nav.evaluar(`
          (() => {
            const consultar = [...document.querySelectorAll("button")].find((item) => item.innerText.trim() === "Consultar");
            consultar?.click();
            return true;
          })()
        `)
        await nav.esperarTexto("Guardar", 20)
        await esperar(1000)
        await nav.captura("43-inventarios-logistica-despachos.png", false)
        await nav.evaluar(`window.scrollTo(0, document.body.scrollHeight); true`)
        await esperar(600)
        await nav.captura("44-inventarios-logistica-tabla.png", false)
      } else {
        console.log("inventarios-operador-no-entro")
        await nav.captura("40-inventarios-menu.png", false)
      }
    }

    const adminInv = await cuentaInventario("Administrador")
    if (adminInv) {
      await nav.ir("http://192.168.20.205:8501/")
      await esperar(1500)
      if (await nav.esperarTexto("INGRESAR AL SISTEMA", 6)) {
        await llenarStreamlit(nav, adminInv.nombre, adminInv.password)
      }
      if (await nav.esperarTexto("Cajas", 12)) {
        await abrirMenuInventario(nav, "Cajas")
        await nav.esperarTexto("Paso de comprobantes", 16)
        await nav.captura("50-inventarios-admin-cajas.png", false)
        await abrirPestanaInventario(nav, "Cruce")
        await nav.captura("51-inventarios-admin-cruce.png")
        await abrirPestanaInventario(nav, "Cuentas")
        await nav.captura("52-inventarios-admin-cuentas.png")
      } else {
        console.log("inventarios-admin-no-entro")
      }
    }

    try {
    const envConta = leerEnv("C:\\Users\\serversoft\\Documents\\Contabilidad\\.env")
    await nav.ir("http://192.168.20.205:7000/login?next=/cajas/vista")
    await nav.esperarTexto("Bienvenido")
    await nav.evaluar(`
      const usuario = document.querySelector('input[name="usuario"]');
      const clave = document.querySelector('input[name="clave"]');
      usuario.value = ${JSON.stringify(envConta.APP_USER || "")};
      clave.value = ${JSON.stringify(envConta.APP_PASSWORD || "")};
      document.querySelector("form")?.requestSubmit();
      true
    `)
    await esperar(2000)
    const entro = await nav.evaluar(`location.pathname.includes("/cajas") || document.body.innerText.includes("Cajas")`)
    if (entro) {
      if (!(await nav.evaluar(`location.pathname.includes("/cajas")`))) {
        await nav.ir("http://192.168.20.205:7000/cajas/vista")
        await esperar(1500)
      }
      await nav.captura("60-contabilidad-modulo.png", false)
      await nav.captura("61-contabilidad-cajas-realizados.png")
      await nav.evaluar(`document.querySelector('[data-pestana="cruce"]')?.click(); true`)
      await esperar(1200)
      await nav.captura("62-contabilidad-cajas-cruce.png")
      const adminConta = await nav.evaluar(`Boolean(document.querySelector('[data-pestana="usuarios"]'))`)
      if (adminConta) {
        await nav.evaluar(`document.querySelector('[data-pestana="documento"]')?.click(); true`)
        await esperar(800)
        await nav.captura("63-contabilidad-admin-documento.png")
        await nav.evaluar(`document.querySelector('[data-pestana="usuarios"]')?.click(); true`)
        await esperar(1000)
        await nav.captura("64-contabilidad-admin-usuarios.png")
      }
    } else {
      console.log("contabilidad-app-no-entro")
      await nav.captura("60-contabilidad-modulo.png", false)
    }
    } catch (error) {
      console.log("contabilidad-app-error")
      console.log(error.message)
    }
  } finally {
    chrome.kill()
  }
}

capturar().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
