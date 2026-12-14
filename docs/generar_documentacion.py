# -*- coding: utf-8 -*-
"""Genera documentación Boxbeef / Paso de comprobantes en DOCX y PPTX."""
from pathlib import Path
from datetime import date

from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from pptx import Presentation
from pptx.util import Inches as PInches, Pt as PPt
from pptx.dml.color import RGBColor as PRGB

OUT = Path(__file__).resolve().parent
FECHA = date.today().strftime("%d/%m/%Y")
TITULO = "Colbeef — Paso de comprobantes entre empresas (Boxbeef)"


def set_style(doc):
    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(11)
    style._element.rPr.rFonts.set(qn("w:eastAsia"), "Calibri")


def h(doc, text, level=1):
    doc.add_heading(text, level=level)


def p(doc, text, bold=False):
    para = doc.add_paragraph()
    run = para.add_run(text)
    run.bold = bold
    return para


def bullets(doc, items):
    for item in items:
        doc.add_paragraph(item, style="List Bullet")


def numbered(doc, items):
    for item in items:
        doc.add_paragraph(item, style="List Number")


def table(doc, headers, rows):
    t = doc.add_table(rows=1 + len(rows), cols=len(headers))
    t.style = "Table Grid"
    for i, header in enumerate(headers):
        cell = t.rows[0].cells[i]
        cell.text = header
        for run in cell.paragraphs[0].runs:
            run.bold = True
    for r, row in enumerate(rows):
        for c, value in enumerate(row):
            t.rows[r + 1].cells[c].text = str(value)
    doc.add_paragraph()
    return t


def captura(doc, desc):
    p(doc, f"[CAPTURA: {desc}]", bold=True)


def pendiente(doc, texto):
    p(doc, f"[PENDIENTE DE CONFIRMAR] {texto}")


def portada(doc, titulo, subtitulo):
    set_style(doc)
    t = doc.add_paragraph()
    t.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = t.add_run(TITULO)
    r.bold = True
    r.font.size = Pt(18)
    s = doc.add_paragraph()
    s.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sr = s.add_run(titulo)
    sr.bold = True
    sr.font.size = Pt(16)
    u = doc.add_paragraph()
    u.alignment = WD_ALIGN_PARAGRAPH.CENTER
    u.add_run(subtitulo)
    f = doc.add_paragraph()
    f.alignment = WD_ALIGN_PARAGRAPH.CENTER
    f.add_run(f"Versión del software: 1.0.0 · Fecha del documento: {FECHA}")
    p(doc, "Documento generado a partir del código del proyecto. No incluye contraseñas, tokens ni datos reales de operación.")
    doc.add_page_break()


# ---------------------------------------------------------------------------
# 1. Documentación técnica
# ---------------------------------------------------------------------------
def doc_proyecto():
    doc = Document()
    portada(doc, "Documentación del proyecto", "Documento técnico")

    h(doc, "1. Objetivo, alcance y descripción general")
    p(doc, "Objetivo: permitir que Logística registre el documento SIMED y la referencia de empaque sobre despachos leídos de SIRT, y que Contabilidad cruce un Excel de paso de comprobantes contra esos registros para validar centro de costo y cantidades.")
    p(doc, "Alcance incluido (según código):")
    bullets(doc, [
        "Consulta de despachos fuera de planta desde SIRT (solo lectura).",
        "Registro local de documento SIMED, cantidad, cajas/canastillas y referencia.",
        "Listado Realizados de documentos ya guardados.",
        "Carga y cruce del Excel contable; vista de diferencias.",
        "Administración de cuentas de acceso (crear, editar, eliminar).",
    ])
    p(doc, "Fuera de alcance / no implementado en UI:")
    bullets(doc, [
        "Aprobación manual de renglones.",
        "Botón de exportación en la interfaz web.",
        "Escritura o modificación de datos en SIRT.",
        "Columna Bultos en pantalla (existe en API/BD, no en UI).",
    ])
    pendiente(doc, "Uso productivo de las cargas SIMED individuales (/api/paso/cargas): existen en API pero el enrutador web actual no abre esa pantalla.")

    h(doc, "2. Tecnologías y versiones")
    table(doc, ["Componente", "Declarado / resuelto", "Uso"], [
        ["Node.js", "Sin engines en package.json [PENDIENTE DE CONFIRMAR versión de runtime]", "Servidor"],
        ["boxbeef", "1.0.0", "Paquete de la aplicación"],
        ["express", "^4.21.2 (lock 4.22.3)", "HTTP, API y estáticos"],
        ["exceljs", "^4.4.0", "Lectura Excel contable y exportación despachos"],
        ["mysql2", "^3.24.6", "Persistencia MySQL/MariaDB"],
        ["pg", "^8.16.0 (lock 8.23.1)", "Lectura PostgreSQL/SIRT"],
        ["Frontend", "HTML/CSS/JS nativo (ES modules)", "Interfaz en /paso"],
    ])

    h(doc, "3. Arquitectura")
    p(doc, "La aplicación es un monolito Node (Express) que sirve el frontend estático y la API. Lee despachos de SIRT (PostgreSQL, solo lectura) y guarda anotaciones locales en MySQL (o archivos JSON si PASO_ARCHIVOS=1).")
    p(doc, "Diagrama (Mermaid — pegar en un visor compatible):")
    p(doc, """```mermaid
flowchart LR
  U[Usuario navegador] --> FE[Frontend /paso]
  FE --> API[Express /api/paso]
  API --> SIRT[(SIRT PostgreSQL\nsolo lectura)]
  API --> MY[(MySQL boxbeef\ndocumento / referencia / archivo)]
  API --> FS[Archivos locales\nusuarios, sesiones, cargas]
```""")
    captura(doc, "Diagrama de arquitectura renderizado (opcional)")

    h(doc, "4. Estructura de carpetas")
    table(doc, ["Ruta", "Contenido"], [
        ["backend/", "Aplicación Node"],
        ["backend/src/server.js", "Arranque HTTP"],
        ["backend/src/paso/", "Lógica de Paso: rutas, cuentas, documentos, validación"],
        ["backend/src/paso/migraciones/", "SQL de empaque (también se aplica al arrancar)"],
        ["backend/public/paso/", "UI: index.html, app.js, estilos.css"],
        ["backend/data/paso/", "Datos locales (gitignore): JSON, Excel, cargas"],
        ["backend/usuarios.json", "Cuentas (no versionado; ver usuarios.ejemplo.json)"],
        ["docs/", "Documentación generada"],
        ["subir.bat / traer.bat", "Scripts Git auxiliares"],
    ])

    h(doc, "5. Base de datos")
    h(doc, "5.1 MySQL (aplicación)", 2)
    p(doc, "Se crea/actualiza al arrancar si MYSQL_HOST está definido y PASO_ARCHIVOS ≠ 1.")
    table(doc, ["Tabla", "Clave", "Campos principales"], [
        ["documento", "detalle_id + vehiculo_id", "documento, referencia, cliente, cantidad, cajas_*/canastillas_*/bultos_*, usuario, fecha"],
        ["referencia_caja", "fecha + cliente", "referencia, usuario, actualizado"],
        ["archivo_contable", "id (=1 flujo global)", "nombre, fecha, contenido (BLOB), resultado (JSON)"],
    ])
    h(doc, "5.2 Diagrama entidad-relación (Mermaid)", 2)
    p(doc, """```mermaid
erDiagram
  DOCUMENTO {
    bigint detalle_id PK
    bigint vehiculo_id PK
    varchar documento
    varchar referencia
    varchar cliente
    decimal cantidad
    tinyint cajas_activo
    int cajas_cantidad
    tinyint canastillas_activo
    int canastillas_cantidad
    varchar usuario
    varchar fecha
  }
  REFERENCIA_CAJA {
    char fecha PK
    varchar cliente PK
    varchar referencia
    varchar usuario
    varchar actualizado
  }
  ARCHIVO_CONTABLE {
    tinyint id PK
    varchar nombre
    varchar fecha
    longblob contenido
    longtext resultado
  }
```""")
    p(doc, "No hay FK formales entre tablas; la relación de negocio es lógica (documento SIMED + referencia ↔ filas del Excel).")
    h(doc, "5.3 SIRT (PostgreSQL, solo lectura)", 2)
    p(doc, "Esquemas usados: desposte, organizaciones, trazabilidad_proceso, recursos_humanos. Filtro típico: tipo de despacho 13, con salida y cajas despachadas; excluye prealist/desembarco y destino CAVA/BODEGA COLBEEF.")
    pendiente(doc, "Inventario completo de columnas SIRT usadas en producción (el SQL está en despachos.js).")

    h(doc, "6. API")
    p(doc, "Base: http://127.0.0.1:PORT. Cookie de sesión: paso (HttpOnly, SameSite=Lax).")
    h(doc, "6.1 Generales", 2)
    table(doc, ["Método", "Ruta", "Rol", "Descripción"], [
        ["GET", "/api/salud", "Ninguno", "Comprueba SIRT en solo lectura"],
        ["GET", "/api/despachos-fuera-de-planta", "Ninguno", "Lista despachos SIRT (filtros/paginación)"],
        ["GET", "/api/despachos-fuera-de-planta/excel", "Ninguno", "Exporta beef-box.xlsx (sin anotaciones locales)"],
    ])
    h(doc, "6.2 Paso", 2)
    table(doc, ["Método", "Ruta", "Rol", "Descripción"], [
        ["POST", "/api/paso/sesion", "Credenciales", "Iniciar sesión"],
        ["GET", "/api/paso/sesion", "Ninguno", "Estado de sesión"],
        ["DELETE", "/api/paso/sesion", "Cookie", "Cerrar sesión"],
        ["GET", "/api/paso/usuarios", "admin", "Listar cuentas"],
        ["POST", "/api/paso/usuarios", "admin", "Crear cuenta"],
        ["PUT", "/api/paso/usuarios/:usuario", "admin", "Editar cuenta"],
        ["DELETE", "/api/paso/usuarios/:usuario", "admin", "Eliminar cuenta"],
        ["GET", "/api/paso/despachos", "sesión", "Despachos + documentos locales"],
        ["PUT", "/api/paso/documentos", "logistica|admin", "Guardar SIMED/cantidad/empaque/ref"],
        ["GET", "/api/paso/realizados", "sesión", "Documentos guardados"],
        ["GET", "/api/paso/revision", "contabilidad|admin", "Cruce global (puede recalcular)"],
        ["POST", "/api/paso/revision", "contabilidad|admin", "Subir Excel y cruzar"],
        ["POST", "/api/paso/cargas", "logistica|admin", "Carga SIMED individual (API)"],
        ["GET", "/api/paso/cargas", "contabilidad|admin", "Listar cargas (API)"],
        ["GET", "/api/paso/cargas/:id", "contabilidad|admin", "Detalle carga (API)"],
        ["POST", "/api/paso/cargas/:id/excel", "contabilidad|admin", "Cruzar Excel vs SIMED de carga"],
    ])
    p(doc, "Nota: admin puede usar las rutas de logística y contabilidad (exigir admite admin).")

    h(doc, "7. Reglas de negocio y fórmulas")
    bullets(doc, [
        "Agrupación en pantalla Logística: por día + cliente (totalizarPorCliente).",
        "Referencias de caja válidas: 30-10-24, 30-10-25, 30-10-26, 30-10-45, 30-10-100019.",
        "Si el nombre del cliente coincide con Olímpica y se usa empaque de caja → referencia fija 30-10-100019.",
        "Si solo Canastillas (sin Cajas) → referencia = Canastilla (incluye Olímpica).",
        "Si Cajas (con o sin canastillas) → desplegable de referencias de caja (Olímpica fija).",
        "Centro de costo esperado en cruce: 309 Olímpica; 600 resto.",
        "Cruce documento: tipo + comprobante + número (normalizado).",
        "Cruce referencia: código línea + grupo + producto → ej. 30-10-24.",
        "Cantidades: se comparan unidades del Excel vs cantidad guardada por Logística (no vs suma de cajas/canastillas).",
        "Empaque marcado exige cantidad entera ≥ 1.",
        "Documento SIMED vacío al guardar elimina el registro local de esa clave detalle+vehículo.",
    ])
    p(doc, "Ejemplo: Excel H7-403 con línea/grupo/producto 30/10/24 y cantidad 12; Logística guardó H7-403, referencia 30-10-24, cantidad 12, cliente no Olímpica → centro esperado 600; si el Excel trae 600 y 12 → sin diferencia de centro ni cantidad.")

    h(doc, "8. Autenticación, roles y permisos")
    p(doc, "Cuentas en archivo JSON (PASO_USUARIOS o backend/usuarios.json). Perfiles: logistica, contabilidad, admin.")
    table(doc, ["Módulo", "Logística", "Contabilidad", "Admin"], [
        ["Ingreso", "Entrar", "Entrar", "Entrar"],
        ["Documento SIMED", "Ver/Crear/Editar/Eliminar local*", "—", "Igual que Logística"],
        ["Realizados", "Ver", "Ver", "Ver"],
        ["Paso de comprobantes", "—", "Ver/Cargar/Reemplazar", "Igual que Contabilidad"],
        ["Usuarios", "—", "—", "Ver/Crear/Editar/Eliminar"],
        ["Uso del programa", "—", "—", "Ver"],
        ["Aprobar", "No existe", "No existe", "No existe"],
        ["Exportar (UI)", "No", "No", "No"],
    ])
    p(doc, "*Eliminar local = vaciar documento SIMED y Guardar. No borra el despacho en SIRT. No se puede eliminar al último admin ni la cuenta con la que se inició sesión.")

    h(doc, "9. Instalación, variables de entorno, despliegue y respaldos")
    numbered(doc, [
        "Instalar Node.js compatible con ES modules.",
        "En backend: npm install.",
        "Copiar .env.example a .env y completar valores (sin compartir secretos).",
        "Asegurar MySQL/MariaDB con base y usuario, o usar PASO_ARCHIVOS=1 para modo archivos.",
        "Asegurar acceso de lectura a SIRT (PostgreSQL).",
        "Crear usuarios.json a partir de usuarios.ejemplo.json.",
        "npm start → escucha en 127.0.0.1:PORT (por defecto 3000).",
    ])
    table(doc, ["Variable", "Propósito"], [
        ["POSTGRES_HOST / DB / USER / PASSWORD / PORT", "Conexión SIRT"],
        ["MYSQL_HOST / DB / USER / PASSWORD / PORT", "Persistencia local"],
        ["PORT", "Puerto HTTP"],
        ["PASO_ARCHIVOS", "Si =1, usa JSON/archivos en lugar de MySQL"],
        ["PASO_USUARIOS", "Ruta alternativa del JSON de cuentas"],
        ["PASO_DATOS", "Ruta alternativa de data/paso"],
    ])
    pendiente(doc, "Procedimiento exacto de despliegue productivo (proxy, HTTPS, servicio Windows/Linux).")
    p(doc, "Respaldos sugeridos (no automatizados en el código): dump MySQL (documento, referencia_caja, archivo_contable); copia de usuarios.json, sesiones y carpeta data/paso; el Excel contable vive en archivo_contable o data.")

    h(doc, "10. Problemas conocidos y mantenimiento")
    bullets(doc, [
        "Funciones UI desconectadas del enrutador: pantallaLogistica (carga JSON), pantallaCarga(id), bloqueMes en Contabilidad.",
        "Exportación Excel de despachos no incorpora documento/referencia locales; filtro documento en API general no recupera SIMED de Boxbeef.",
        "GET /api/paso/revision puede reescribir el resultado al recalcular.",
        "Sesión: cookie de larga duración en navegador; [PENDIENTE DE CONFIRMAR] política de expiración en servidor.",
        "Pruebas: node --test sobre *.test.js en src.",
        "Cache-bust del frontend: query ?v= en index.html al cambiar app.js/estilos.",
    ])

    h(doc, "11. Lista de pendientes de confirmar")
    bullets(doc, [
        "Versión de Node en servidores de desarrollo/producción.",
        "Si las cargas SIMED individuales se usan por otra herramienta.",
        "Regla de negocio deseada para cruzar la referencia literal Canastilla con el Excel.",
        "Despliegue, HTTPS y exposición de red.",
        "Política de respaldo y retención del Excel/revisiones.",
    ])

    path = OUT / "documentacion_proyecto.docx"
    doc.save(path)
    return path


# ---------------------------------------------------------------------------
# 2. Manual de usuario general
# ---------------------------------------------------------------------------
def doc_manual_general():
    doc = Document()
    portada(doc, "Manual de usuario general", "Guía para todos los roles")

    h(doc, "1. Introducción")
    p(doc, "Este programa sirve para el paso de comprobantes entre empresas: Logística confirma el documento SIMED y la referencia del empaque; Contabilidad cruza el Excel con esos datos; el Administrador gestiona el acceso.")
    captura(doc, "Pantalla de ingreso con marca Colbeef")

    h(doc, "2. Requisitos")
    bullets(doc, [
        "Navegador actualizado.",
        "Usuario y clave asignados por el administrador.",
        "Para Contabilidad: archivo Excel del paso de comprobantes (hoja Hoja1).",
        "Conexión a la dirección del sistema indicada por TI (ejemplo local: http://127.0.0.1:3000/).",
    ])

    h(doc, "3. Ingreso al sistema")
    numbered(doc, [
        "Abra la dirección del programa.",
        "En Ingresar escriba Usuario y Clave.",
        "Pulse Entrar.",
    ])
    captura(doc, "Formulario Ingresar con campos Usuario, Clave y botón Entrar")
    p(doc, "Si las credenciales fallan, verá un aviso en rojo bajo el formulario. Use Salir (arriba a la derecha) para cerrar la sesión cuando esté dentro.")

    h(doc, "4. Navegación y elementos comunes")
    bullets(doc, [
        "Encabezado: marca Colbeef, título del programa, texto de ayuda (lede) y botón Salir.",
        "Desplegables Realizados y Diferencias: pulse el título para abrir o cerrar.",
        "Textos largos en tablas: use la flecha para expandir.",
        "Tablas anchas: desplácese horizontalmente; el mensaje «Desplaza hacia los lados…» lo recuerda.",
        "Celdas marcadas en Contabilidad: selecciónelas para leer el detalle del problema.",
        "No hay botón de exportación ni de aprobación en la interfaz.",
    ])
    captura(doc, "Encabezado con Salir visible tras el ingreso")

    h(doc, "5. Módulo Logística — Documento SIMED")
    p(doc, "Para qué sirve: consultar despachos del día o del mes y registrar documento SIMED, cantidad, cajas/canastillas y referencia.")
    numbered(doc, [
        "Elija Ver por: Día o Mes.",
        "Seleccione la fecha o el mes.",
        "Pulse Consultar.",
        "Complete Documento SIMED (ej. H7-403).",
        "Ajuste Cantidad si aplica.",
        "Marque Cajas y/o Canastillas e indique la cantidad de cada uno.",
        "En Referencia: con Cajas use el desplegable; con solo Canastillas verá Canastilla; Olímpica con caja queda en 30-10-100019.",
        "Pulse Guardar.",
    ])
    captura(doc, "Tabla de despachos con columnas editables y botón Guardar")
    captura(doc, "Desplegable Realizados con documentos guardados")

    h(doc, "6. Módulo Contabilidad — Paso de comprobantes entre empresas")
    p(doc, "Para qué sirve: cargar el Excel una vez (o reemplazarlo) y revisar el cruce con lo guardado por Logística.")
    numbered(doc, [
        "Seleccione el Archivo Excel.",
        "Pulse Cargar y cruzar (o Reemplazar y cruzar si ya había uno).",
        "Revise el resumen (sin diferencias / renglones con diferencias).",
        "Abra Diferencias si hace falta.",
        "Use la tabla: columnas de documento, códigos, centro, descripción, cantidad, fechas y Fecha registro logística.",
        "Seleccione una celda marcada para ver el motivo.",
    ])
    captura(doc, "Formulario de carga Excel y barra de resultados")
    captura(doc, "Tabla de revisión con celdas marcadas y panel Diferencias")

    h(doc, "7. Módulo Administrador")
    bullets(doc, [
        "Inicio: enlaces Usuarios, Registrar documento y referencia, Cargar el Excel y revisar, Uso del programa.",
        "Usuarios: Agregar, Editar, Guardar cambios, Cancelar, Eliminar.",
        "Uso del programa: guía breve de los tres roles.",
    ])
    captura(doc, "Pantalla Administrador con los tres botones principales")
    captura(doc, "Pantalla Usuarios con tabla y formulario")

    h(doc, "8. Mensajes de error y cómo resolverlos")
    table(doc, ["Mensaje o situación", "Qué hacer"], [
        ["Credenciales inválidas / aviso al entrar", "Verificar usuario y clave con el administrador"],
        ["SIRT no está disponible", "Avisar a TI; el programa no puede leer despachos"],
        ["No hay despachos en el período", "Probar otra fecha/mes"],
        ["Campos de empaque en rojo al guardar", "Si marcó Cajas o Canastillas, indique un número entero mayor que 0"],
        ["El Excel no tiene las columnas…", "Usar la hoja Hoja1 con las columnas exigidas del paso"],
        ["Celdas marcadas / Diferencias", "Leer el motivo: cruce, centro o unidades"],
        ["No se puede eliminar la cuenta actual", "Entrar con otro administrador para borrarla"],
        ["Debe quedar al menos un administrador", "No eliminar el último perfil admin"],
    ])

    h(doc, "9. Preguntas frecuentes")
    bullets(doc, [
        "¿Puedo cambiar datos en SIRT desde aquí? No. Solo se leen.",
        "¿Qué es Realizados? Lista de documentos SIMED ya guardados por Logística.",
        "¿Cada cuánto se actualiza Contabilidad? Al recargar y, con archivo guardado, cada 15 segundos.",
        "¿Dónde está Aprobar? No existe en el sistema.",
        "¿Cómo exporto el cruce? No hay exportación del resultado en la interfaz.",
    ])

    h(doc, "10. Glosario")
    table(doc, ["Término", "Significado"], [
        ["SIRT", "Sistema de origen de los despachos (solo lectura)"],
        ["Documento SIMED / H7", "Identificador que Logística escribe (ej. H7-403)"],
        ["Referencia", "Código de caja (30-10-…) o Canastilla"],
        ["Paso de comprobantes", "Excel que Contabilidad cruza con Logística"],
        ["Centro de costo", "309 Olímpica / 600 otros, según reglas del cruce"],
        ["Realizados", "Documentos ya registrados localmente"],
        ["Fecha registro logística", "Momento en que Logística guardó el registro"],
    ])

    path = OUT / "manual_usuario_general.docx"
    doc.save(path)
    return path


# ---------------------------------------------------------------------------
# 3. Manuales por rol
# ---------------------------------------------------------------------------
def doc_rol_logistica():
    doc = Document()
    portada(doc, "Manual de rol — Logística", "Solo pantallas y tareas de Logística")

    h(doc, "1. Responsabilidades")
    bullets(doc, [
        "Consultar despachos del día o del mes.",
        "Registrar el documento SIMED y la referencia de empaque.",
        "Ajustar cantidad y marcar cajas/canastillas cuando corresponda.",
        "Dejar los datos listos para que Contabilidad cruce el Excel.",
    ])

    h(doc, "2. Qué puede y qué no puede hacer")
    p(doc, "Puede:", bold=True)
    bullets(doc, [
        "Entrar a Documento SIMED y ver Realizados.",
        "Editar documento, cantidad, cajas, canastillas y referencia.",
        "Guardar cambios.",
        "Quitar un registro local vaciando el documento y guardando.",
    ])
    p(doc, "No puede:", bold=True)
    bullets(doc, [
        "Abrir Contabilidad ni Usuarios.",
        "Aprobar renglones ni exportar desde la pantalla.",
        "Modificar despachos en SIRT.",
        "Ver la guía Uso del programa (solo admin).",
    ])

    h(doc, "3. Pantallas a las que tiene acceso")
    bullets(doc, ["Ingresar", "Documento SIMED (#logistica)", "Realizados (desplegable)"])
    captura(doc, "Pantalla Documento SIMED tras Consultar")

    h(doc, "4. Tareas habituales (orden de trabajo)")
    numbered(doc, [
        "Entrar con su usuario de Logística.",
        "En Ver por elija Día o Mes y pulse Consultar.",
        "Revise Realizados si necesita ver lo ya guardado.",
        "Por cada fila: escriba Documento SIMED.",
        "Marque Cajas o Canastillas e indique cantidades.",
        "Confirme Referencia (desplegable de caja o texto Canastilla).",
        "Pulse Guardar y verifique el aviso de confirmación.",
        "Al terminar, pulse Salir.",
    ])

    h(doc, "5. Errores frecuentes")
    table(doc, ["Situación", "Solución"], [
        ["No aparecen filas", "Cambiar fecha/mes; confirmar con TI si SIRT responde"],
        ["No deja guardar empaque", "Completar cantidad > 0 en el empaque marcado"],
        ["Olímpica no cambia de 30-10-100019 con caja", "Es correcto; con solo canastillas debe decir Canastilla"],
        ["Perdí un documento de Realizados", "Si se vació el SIMED y se guardó, el registro local se eliminó; vuelva a escribirlo"],
    ])

    path = OUT / "manual_rol_logistica.docx"
    doc.save(path)
    return path


def doc_rol_contabilidad():
    doc = Document()
    portada(doc, "Manual de rol — Contabilidad", "Solo pantallas y tareas de Contabilidad")

    h(doc, "1. Responsabilidades")
    bullets(doc, [
        "Cargar o reemplazar el Excel de paso de comprobantes.",
        "Revisar el cruce con los documentos de Logística.",
        "Detectar diferencias de centro de costo, unidades o cruce faltante.",
    ])

    h(doc, "2. Qué puede y qué no puede hacer")
    p(doc, "Puede:", bold=True)
    bullets(doc, [
        "Usar Paso de comprobantes entre empresas.",
        "Ver Realizados y Diferencias.",
        "Cargar y cruzar / Reemplazar y cruzar.",
        "Seleccionar celdas marcadas para leer el detalle.",
    ])
    p(doc, "No puede:", bold=True)
    bullets(doc, [
        "Editar documentos SIMED ni referencias de Logística.",
        "Corregir celdas del Excel dentro del programa.",
        "Administrar usuarios.",
        "Aprobar ni exportar el resultado desde la UI.",
    ])

    h(doc, "3. Pantallas a las que tiene acceso")
    bullets(doc, ["Ingresar", "Paso de comprobantes entre empresas (#contabilidad)", "Realizados", "Diferencias"])
    captura(doc, "Pantalla Contabilidad con archivo en uso y tabla de cruce")

    h(doc, "4. Tareas habituales (orden de trabajo)")
    numbered(doc, [
        "Entrar con usuario de Contabilidad.",
        "Si es la primera vez: elegir Archivo Excel y Cargar y cruzar.",
        "Si ya hay archivo: usar Reemplazar archivo solo cuando deba cambiar el Excel.",
        "Abrir Realizados para ver qué ha registrado Logística.",
        "Revisar el chip de diferencias y la tabla.",
        "Abrir Diferencias y anotar documento, referencia, cliente y motivo.",
        "Seleccionar celdas marcadas para el detalle.",
        "Coordinar con Logística las correcciones; el cruce se actualiza al recargar o cada 15 segundos.",
        "Salir al terminar.",
    ])

    h(doc, "5. Errores frecuentes")
    table(doc, ["Situación", "Solución"], [
        ["Excel rechazado por columnas", "Verificar hoja Hoja1 y columnas tipo, comprobante, número, secuencia, identificación y centro"],
        ["Todo pendiente de cruce", "Confirmar que Logística ya guardó el mismo documento y referencia"],
        ["Centro incorrecto", "Olímpica → 309; otros → 600"],
        ["Unidades distintas", "Comparar cantidad del Excel con la cantidad guardada por Logística"],
        ["Fecha registro logística en —", "Ese renglón aún no cruzó con un registro de Logística"],
    ])

    path = OUT / "manual_rol_contabilidad.docx"
    doc.save(path)
    return path


def doc_rol_admin():
    doc = Document()
    portada(doc, "Manual de rol — Administrador", "Inicio, usuarios y acceso a ambos flujos")

    h(doc, "1. Responsabilidades")
    bullets(doc, [
        "Gestionar cuentas de acceso.",
        "Abrir Logística o Contabilidad cuando deba apoyar la operación.",
        "Consultar la guía Uso del programa.",
    ])

    h(doc, "2. Qué puede y qué no puede hacer")
    p(doc, "Puede:", bold=True)
    bullets(doc, [
        "Todo lo de Logística y Contabilidad.",
        "Crear, editar y eliminar usuarios (con restricciones).",
        "Ver Uso del programa.",
    ])
    p(doc, "No puede:", bold=True)
    bullets(doc, [
        "Eliminar su propia sesión de usuario desde Usuarios (botón deshabilitado).",
        "Eliminar el último administrador.",
        "Aprobar ni exportar desde la interfaz (no existen esas funciones).",
    ])

    h(doc, "3. Pantallas a las que tiene acceso")
    bullets(doc, [
        "Administrador (#admin)",
        "Usuarios (#usuarios)",
        "Uso del programa (#uso)",
        "Documento SIMED (#logistica)",
        "Paso de comprobantes (#contabilidad)",
    ])
    captura(doc, "Inicio Administrador")
    captura(doc, "Uso del programa")

    h(doc, "4. Tareas habituales (orden de trabajo)")
    numbered(doc, [
        "Entrar con usuario administrador.",
        "En Administrador, ir a Usuarios para altas o cambios de clave/perfil.",
        "Usar Agregar o Editar → Guardar cambios.",
        "Si debe operar: Registrar documento y referencia, o Cargar el Excel y revisar.",
        "Volver al inicio con el enlace correspondiente.",
        "Salir al terminar.",
    ])

    h(doc, "5. Errores frecuentes")
    table(doc, ["Situación", "Solución"], [
        ["No elimina una cuenta", "No puede ser la suya ni el último admin"],
        ["Usuario duplicado", "Elegir otro identificador de usuario"],
        ["Perfil incorrecto al crear", "Elegir Logística, Contabilidad o Administrador en el desplegable"],
    ])

    path = OUT / "manual_rol_administrador.docx"
    doc.save(path)
    return path


# ---------------------------------------------------------------------------
# PPT resumen
# ---------------------------------------------------------------------------
def add_title_slide(prs, title, subtitle):
    slide = prs.slides.add_slide(prs.slide_layouts[0])
    slide.shapes.title.text = title
    slide.placeholders[1].text = subtitle


def add_bullets_slide(prs, title, items):
    slide = prs.slides.add_slide(prs.slide_layouts[1])
    slide.shapes.title.text = title
    body = slide.placeholders[1].text_frame
    body.clear()
    for i, item in enumerate(items):
        if i == 0:
            body.text = item
        else:
            p = body.add_paragraph()
            p.text = item
            p.level = 0


def ppt_resumen():
    prs = Presentation()
    add_title_slide(prs, "Boxbeef / Paso de comprobantes", f"Colbeef · Resumen ejecutivo · {FECHA}")
    add_bullets_slide(prs, "Para qué sirve", [
        "Logística registra SIMED y referencia sobre despachos de SIRT",
        "Contabilidad cruza el Excel de paso de comprobantes",
        "Admin gestiona usuarios y puede abrir ambos flujos",
        "SIRT solo se lee; no se modifica",
    ])
    add_bullets_slide(prs, "Roles", [
        "Logística: Documento SIMED + Realizados",
        "Contabilidad: Cargar/reemplazar Excel + Diferencias",
        "Administrador: Usuarios + ambos módulos + Uso del programa",
        "No hay rol de aprobación",
    ])
    add_bullets_slide(prs, "Arquitectura (resumen)", [
        "Navegador → Express (API + UI estática)",
        "PostgreSQL/SIRT: lectura de despachos",
        "MySQL: documento, referencia_caja, archivo_contable",
        "Archivos locales: usuarios y sesiones",
    ])
    add_bullets_slide(prs, "Reglas clave", [
        "Olímpica + caja → 30-10-100019; solo canastillas → Canastilla",
        "Centro esperado: 309 Olímpica / 600 otros",
        "Cruce por documento (tipo+comprobante+número) y referencia (línea-grupo-producto)",
        "Cantidad del Excel vs cantidad guardada por Logística",
    ])
    add_bullets_slide(prs, "Documentos entregados", [
        "documentacion_proyecto.docx — técnico",
        "manual_usuario_general.docx — todos los roles",
        "manual_rol_logistica / contabilidad / administrador.docx",
        "Este PowerPoint — visión rápida",
    ])
    add_bullets_slide(prs, "Pendientes de confirmar", [
        "Uso de cargas SIMED individuales (API sin UI)",
        "Cruce de la referencia Canastilla con el Excel",
        "Despliegue productivo y versión de Node",
        "Política de respaldos",
    ])
    path = OUT / "resumen_boxbeef.pptx"
    prs.save(path)
    return path


def main():
    paths = [
        doc_proyecto(),
        doc_manual_general(),
        doc_rol_logistica(),
        doc_rol_contabilidad(),
        doc_rol_admin(),
        ppt_resumen(),
    ]
    for path in paths:
        print(path)


if __name__ == "__main__":
    main()
