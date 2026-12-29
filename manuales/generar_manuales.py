"""Genera los manuales de usuario de Cajas (Beefbox)."""

from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

SALIDA = Path(__file__).resolve().parent
IMG = SALIDA / "img"
VERDE = RGBColor(0x1B, 0x5E, 0x3B)
TINTA = RGBColor(0x1F, 0x29, 0x37)
SUAVE = RGBColor(0x4B, 0x55, 0x63)


def sombrear(celda, color):
    tc = celda._tc
    tcPr = tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:fill"), color)
    tcPr.append(shd)


def fuente(run, *, size=11, bold=False, color=TINTA, italic=False):
    run.font.name = "Calibri"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Calibri")
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    run.font.color.rgb = color


def parrafo(doc, texto, *, bold=False, italic=False, size=11, color=TINTA, center=False, space=8):
    p = doc.add_paragraph()
    if center:
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(texto)
    fuente(run, size=size, bold=bold, color=color, italic=italic)
    p.paragraph_format.space_after = Pt(space)
    p.paragraph_format.space_before = Pt(0)
    return p


def titulo(doc, texto, nivel=1):
    p = doc.add_heading(texto, level=nivel)
    for run in p.runs:
        fuente(run, size=16 if nivel == 1 else 13, bold=True, color=VERDE)
    return p


def vinetas(doc, items):
    for item in items:
        p = doc.add_paragraph(style="List Bullet")
        run = p.add_run(item)
        fuente(run)
        p.paragraph_format.space_after = Pt(3)


def pasos(doc, items):
    for i, item in enumerate(items, 1):
        p = doc.add_paragraph()
        run = p.add_run(f"{i}. {item}")
        fuente(run)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.left_indent = Cm(0.4)


def tabla(doc, encabezados, filas):
    t = doc.add_table(rows=1 + len(filas), cols=len(encabezados))
    t.style = "Table Grid"
    for i, texto in enumerate(encabezados):
        celda = t.rows[0].cells[i]
        celda.text = ""
        run = celda.paragraphs[0].add_run(texto)
        fuente(run, size=10, bold=True, color=RGBColor(0xFF, 0xFF, 0xFF))
        sombrear(celda, "1B5E3B")
    for r, fila in enumerate(filas, 1):
        for c, texto in enumerate(fila):
            celda = t.rows[r].cells[c]
            celda.text = ""
            run = celda.paragraphs[0].add_run(texto)
            fuente(run, size=10)
            if r % 2 == 0:
                sombrear(celda, "F3F7F4")
    doc.add_paragraph()


def portada(doc, titulo_manual, subtitulo):
    parrafo(doc, "COLBEEF", bold=True, size=12, color=VERDE, center=True, space=2)
    parrafo(doc, titulo_manual, bold=True, size=22, color=VERDE, center=True, space=4)
    parrafo(doc, subtitulo, size=12, color=SUAVE, center=True, space=2)
    parrafo(doc, "Programa de Cajas · Beefbox", size=11, color=SUAVE, center=True, space=2)
    parrafo(doc, "Diciembre 2026", size=11, color=SUAVE, center=True, space=14)


def nuevo():
    doc = Document()
    seccion = doc.sections[0]
    seccion.top_margin = Cm(2)
    seccion.bottom_margin = Cm(2)
    seccion.left_margin = Cm(2.2)
    seccion.right_margin = Cm(2.2)
    estilo = doc.styles["Normal"]
    estilo.font.name = "Calibri"
    estilo.font.size = Pt(11)
    return doc


def figura(doc, nombre, leyenda):
    ruta = IMG / nombre
    if not ruta.exists():
        parrafo(doc, f"[Pantalla pendiente: {nombre}]", italic=True, color=SUAVE, center=True)
        return
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(str(ruta), width=Cm(16.2))
    p.paragraph_format.space_after = Pt(2)
    parrafo(doc, leyenda, italic=True, size=9, color=SUAVE, center=True, space=12)


def guardar(doc, nombre):
    ruta = SALIDA / nombre
    doc.save(ruta)
    return ruta


def manual_general():
    doc = nuevo()
    portada(doc, "Manual general de usuario", "Para quien usa o supervisa el paso de comprobantes")

    titulo(doc, "1. Para qué sirve Cajas")
    parrafo(
        doc,
        "Cajas es el programa de Beefbox donde Logística y Contabilidad dejan el mismo despacho relacionado. "
        "Logística registra el documento SIMED y la referencia de la caja. Contabilidad carga el Excel de paso "
        "de comprobantes y revisa que el documento, la referencia, la cantidad y el centro de costo coincidan.",
    )
    parrafo(
        doc,
        "La fecha, el cliente, el lote, el producto, la placa y el resto del despacho salen de SIRT. "
        "Esos datos se consultan; no se escriben a mano.",
    )

    titulo(doc, "2. Dónde se abre")
    tabla(
        doc,
        ["Quién", "Dónde entra", "Qué abre"],
        [
            ["Logística", "WorkColbeef → Logística → Inventarios", "Menú Cajas"],
            ["Contabilidad", "WorkColbeef → Administrativo → Contabilidad", "Módulo Cajas, si la cuenta tiene acceso"],
            ["Administrador", "Inventarios o Contabilidad, o la página directa", "Todos los apartados de su pantalla"],
            ["Ingreso directo", "http://192.168.20.205:3002", "Usuario y clave de Cajas"],
        ],
    )
    parrafo(doc, "El portal de WorkColbeef está en http://192.168.20.205:8000.")
    figura(doc, "01-workcolbeef-ingreso.png", "Figura 1. Ingreso a WorkColbeef.")
    figura(doc, "02-inventarios-ingreso.png", "Figura 2. Ingreso a Inventarios, desde donde Logística abre Cajas.")
    figura(doc, "40-inventarios-menu.png", "Figura 3. Menú de Inventarios con el apartado Cajas.")
    figura(doc, "03-contabilidad-ingreso.png", "Figura 4. Ingreso a Contabilidad.")
    figura(doc, "60-contabilidad-modulo.png", "Figura 5. Módulo Cajas dentro de Contabilidad. El rol Contabilidad ve Realizados y Cruce.")
    figura(doc, "04-cajas-ingreso.png", "Figura 6. Ingreso directo a Cajas.")

    titulo(doc, "3. Roles")
    tabla(
        doc,
        ["Rol", "Qué hace", "Qué ve"],
        [
            ["Logística", "Registra el documento SIMED y la referencia", "Realizados y Documento SIMED"],
            ["Contabilidad", "Carga el Excel y revisa el cruce", "Realizados y Cruce"],
            ["Administrador", "Puede hacer el trabajo de los dos roles y administrar cuentas", "Todos los apartados, Usuarios y la guía de uso"],
        ],
    )
    parrafo(
        doc,
        "Cada persona entra con su propio usuario. El manual de cada rol explica solo lo que ese rol necesita.",
    )

    titulo(doc, "4. Cómo se relacionan los dos lados")
    pasos(
        doc,
        [
            "Logística consulta el día o el mes y escribe el documento SIMED, por ejemplo H7-403.",
            "Confirma la referencia de la caja y guarda.",
            "El documento aparece en Realizados, la misma lista que ve Contabilidad.",
            "Contabilidad carga el Excel una vez. El archivo queda guardado.",
            "El cruce compara el Excel con lo que Logística guardó. Se actualiza solo cada 15 segundos.",
        ],
    )

    titulo(doc, "5. Referencias de caja")
    parrafo(doc, "Las referencias válidas son estas:")
    vinetas(
        doc,
        [
            "30-10-24, 30-10-25, 30-10-26 y 30-10-45.",
            "30-10-100019, que corresponde siempre a Olímpica.",
            "Canastilla, cuando el despacho sale solo en canastillas y no en cajas.",
        ],
    )
    parrafo(
        doc,
        "Los clientes distintos de Olímpica parten de 30-10-24. Olímpica queda siempre en 30-10-100019.",
    )

    titulo(doc, "6. Realizados")
    parrafo(
        doc,
        "Realizados lista los documentos que ya se guardaron: día del cargue, documento, cliente, referencia y cantidad. "
        "Es la misma lista para Logística y Contabilidad. Se actualiza sola cada 15 segundos. "
        "Si todavía no hay documentos, la pantalla indica que Logística aún no los registra.",
    )
    figura(doc, "10-logistica-realizados.png", "Figura 7. Realizados en la página directa de Cajas.")
    figura(doc, "13-logistica-documento-referencia.png", "Figura 8. Documento SIMED y referencia que escribe Logística.")
    figura(doc, "22-contabilidad-diferencias.png", "Figura 9. Diferencias del cruce que revisa Contabilidad.")

    titulo(doc, "7. Centro de costo")
    parrafo(
        doc,
        "En el cruce, el centro de costo correcto es 309 para Olímpica y 600 para los demás clientes. "
        "Si el centro está vacío o no coincide, la celda queda marcada y el motivo aparece en Diferencias.",
    )

    titulo(doc, "8. Si algo no aparece")
    vinetas(
        doc,
        [
            "Si Cajas no responde, avise a Desarrollo y Tecnología. No vuelva a cargar el mismo documento a ciegas.",
            "Si un despacho no sale al consultar el día, confirme la fecha. La tabla solo muestra despachos de SIRT de ese período.",
            "Si Diferencias dice que no hay un registro de Logística, ese documento y esa referencia todavía no están guardados, o el número no coincide con el documento SIMED.",
            "Si su usuario no ve Cajas, pida el acceso a quien administra las cuentas.",
        ],
    )
    return guardar(doc, "Manual-general-Cajas.docx")


def manual_logistica():
    doc = nuevo()
    portada(doc, "Manual de Logística", "Registro del documento SIMED y de la referencia de la caja")

    titulo(doc, "1. Su trabajo en Cajas")
    parrafo(
        doc,
        "Logística consulta los despachos y deja registrado el documento SIMED y la referencia. "
        "Cuando guarda, Contabilidad ya puede verificar ese documento.",
    )
    parrafo(doc, "En Inventarios, el rol Operador entra a Cajas como Logística. Ve dos apartados: Realizados y Documento SIMED.")

    titulo(doc, "2. Cómo entrar")
    pasos(
        doc,
        [
            "Abra WorkColbeef en http://192.168.20.205:8000 e ingrese con su usuario.",
            "En Logística abra Inventarios.",
            "En el menú principal elija Cajas.",
        ],
    )
    parrafo(doc, "También puede entrar directo en http://192.168.20.205:3002 con el usuario de Cajas que le asignaron. En esa página elija Usuario y Clave, y pulse Entrar. En Documento SIMED, el período se elige en Ver por: Día o Mes.")
    figura(doc, "01-workcolbeef-ingreso.png", "Figura 1. Ingreso a WorkColbeef.")
    figura(doc, "02-inventarios-ingreso.png", "Figura 2. Ingreso a Inventarios.")
    figura(doc, "40-inventarios-menu.png", "Figura 3. En el menú principal elija Cajas.")
    figura(doc, "04-cajas-ingreso.png", "Figura 4. Ingreso directo a Cajas.")

    titulo(doc, "3. Realizados")
    parrafo(
        doc,
        "Abra Realizados para ver los documentos ya guardados. La lista es la misma que ve Contabilidad y se actualiza cada 15 segundos. "
        "Logística consulta esta lista. Eliminar un documento cargado por error le corresponde al administrador.",
    )
    figura(doc, "41-inventarios-logistica-realizados.png", "Figura 5. Realizados dentro de Inventarios.")
    figura(doc, "10-logistica-realizados.png", "Figura 6. Realizados en la página directa de Cajas.")

    titulo(doc, "4. Consultar los despachos")
    pasos(
        doc,
        [
            "Abra Documento SIMED.",
            "Elija Día o Mes.",
            "Indique la fecha o el mes y pulse Consultar.",
            "Revise el resumen: clientes, cuántos ya tienen documento y cuántos siguen pendientes.",
        ],
    )
    parrafo(
        doc,
        "Cada renglón es un cliente de ese despacho. La fecha, el cliente, la cantidad, el lote, el producto, la placa y el resto salen de SIRT. "
        "Las filas sin documento quedan marcadas como pendientes.",
    )
    figura(doc, "42-inventarios-logistica-documento.png", "Figura 7. Consulta por día o mes en Inventarios.")
    figura(doc, "43-inventarios-logistica-despachos.png", "Figura 8. Resumen de despachos después de Consultar.")
    figura(doc, "11-logistica-documento.png", "Figura 9. Consulta en la página directa de Cajas.")
    figura(doc, "12-logistica-despachos.png", "Figura 10. Despachos del día en la página directa.")
    figura(doc, "13-logistica-documento-referencia.png", "Figura 11. Desplace la tabla para escribir el documento SIMED y la referencia.")

    titulo(doc, "5. Qué debe escribir")
    tabla(
        doc,
        ["Campo", "Qué hacer"],
        [
            ["Documento SIMED", "Escriba el documento, por ejemplo H7-403. Admite hasta 40 caracteres."],
            ["Referencia", "Confirme la referencia de la caja. Olímpica queda en 30-10-100019."],
            ["Cantidad", "Si hace falta corregirla, use un entero igual o mayor que 0."],
            ["Cajas", "Si marca Cajas, indique cuántas son. El mínimo es 1."],
            ["Canastillas", "Si marca Canastillas, indique cuántas son. El mínimo es 1."],
        ],
    )
    parrafo(
        doc,
        "Si el despacho sale solo en canastillas y no en cajas, la referencia queda en Canastilla. "
        "Para los demás clientes puede elegir 30-10-24, 30-10-25, 30-10-26 o 30-10-45.",
    )

    titulo(doc, "6. Guardar")
    pasos(
        doc,
        [
            "Revise el documento y la referencia de cada renglón que va a dejar listo.",
            "Pulse Guardar.",
            "Espere el mensaje de que los documentos quedaron guardados y que Contabilidad ya puede verificarlos.",
        ],
    )
    parrafo(
        doc,
        "Si no cambió nada, el programa indica que no hay cambios para guardar. "
        "Si una cantidad queda en rojo, corríjala antes de guardar: debe ser un entero válido y, si el empaque está marcado, mayor que 0.",
    )

    titulo(doc, "7. Recomendaciones")
    vinetas(
        doc,
        [
            "Guarde el documento el mismo día del despacho, para que Contabilidad lo encuentre en el cruce.",
            "No deje el documento a medias: un renglón sin documento sigue pendiente.",
            "No cambie la referencia de Olímpica. El programa la deja en 30-10-100019.",
            "Después de guardar, abra Realizados y confirme que el documento, el cliente y la referencia quedaron bien.",
        ],
    )
    return guardar(doc, "Manual-Logistica-Cajas.docx")


def manual_contabilidad():
    doc = nuevo()
    portada(doc, "Manual de Contabilidad", "Cruce del Excel de paso de comprobantes con lo que registró Logística")

    titulo(doc, "1. Su trabajo en Cajas")
    parrafo(
        doc,
        "Contabilidad revisa que el Excel de paso de comprobantes coincida con el documento SIMED y la referencia que guardó Logística. "
        "El rol de Contabilidad ve Realizados y Cruce. El documento SIMED lo escribe Logística.",
    )

    titulo(doc, "2. Cómo entrar")
    pasos(
        doc,
        [
            "Abra WorkColbeef en http://192.168.20.205:8000 e ingrese con su usuario.",
            "En Administrativo abra Contabilidad.",
            "En el inicio abra el módulo Cajas.",
        ],
    )
    parrafo(
        doc,
        "Si no ve el módulo Cajas, su cuenta de Contabilidad todavía no tiene ese acceso. Pídalo a quien administra Contabilidad. "
        "También puede entrar directo en http://192.168.20.205:3002 con el usuario de Cajas que le asignaron.",
    )
    figura(doc, "03-contabilidad-ingreso.png", "Figura 1. Ingreso a Contabilidad.")
    figura(doc, "04-cajas-ingreso.png", "Figura 2. Ingreso directo a Cajas.")

    titulo(doc, "3. Realizados")
    parrafo(
        doc,
        "Realizados muestra los documentos que Logística ya guardó: día del cargue, documento, cliente, referencia y cantidad. "
        "La lista se actualiza sola cada 15 segundos. Úsela para saber qué despachos ya quedaron listos para cruzar.",
    )
    figura(doc, "20-contabilidad-realizados.png", "Figura 3. Realizados en la página directa de Cajas.")

    titulo(doc, "4. Cargar el Excel")
    pasos(
        doc,
        [
            "Abra Cruce.",
            "Elija el archivo Excel de paso de comprobantes, en formato .xlsx.",
            "Pulse Cargar y cruzar. En Contabilidad y en la página directa, si ya hay un archivo, el botón dice Reemplazar y cruzar.",
            "Espere el resultado. El nombre del archivo en uso queda visible.",
        ],
    )
    parrafo(
        doc,
        "El Excel se carga una vez y queda guardado. Al volver a abrir Cajas, el cruce se hace de nuevo con ese archivo. "
        "Si necesita cambiarlo, elija el archivo nuevo y pulse Reemplazar y cruzar.",
    )
    figura(doc, "62-contabilidad-cajas-cruce.png", "Figura 4. Cruce dentro de Contabilidad. El rol Contabilidad ve Realizados y Cruce.")
    figura(doc, "21-contabilidad-cruce.png", "Figura 5. Cruce en la página directa de Cajas.")

    titulo(doc, "5. Leer el resultado")
    tabla(
        doc,
        ["Apartado", "Qué muestra"],
        [
            ["Diferencias", "Los renglones que hay que revisar: documento, referencia, cliente, centro cargado, centro correcto y motivo."],
            ["Excel cruzado", "El Excel completo. Las celdas en rojo no cruzan. La columna Qué revisar explica el motivo."],
            ["Pendiente de cruce", "La lista de renglones que siguen sin pareja. Si un renglón del Excel no encuentra el documento y la referencia de Logística, el motivo también aparece en Diferencias, en Qué revisar."],
        ],
    )
    parrafo(doc, "El cruce se actualiza solo cada 15 segundos, con lo último que Logística haya guardado.")
    figura(doc, "22-contabilidad-diferencias.png", "Figura 6. Diferencias, con el motivo en Qué revisar.")

    titulo(doc, "6. Qué revisa el cruce")
    vinetas(
        doc,
        [
            "El documento del Excel se arma con tipo de documento, comprobante y número. Debe coincidir con el documento SIMED que guardó Logística.",
            "La referencia del Excel se arma con el código de línea, el código de grupo y el código de producto. Debe coincidir con la referencia que guardó Logística.",
            "La cantidad del Excel debe ser igual a la cantidad que dejó Logística.",
            "El centro de costo debe ser 309 si el cliente es Olímpica, y 600 para los demás.",
            "Si el centro está vacío, el renglón también queda para revisión.",
        ],
    )

    titulo(doc, "7. Cuando hay una diferencia")
    pasos(
        doc,
        [
            "Abra Diferencias y lea el motivo.",
            "Si el documento no está en Logística, espere a que Logística lo guarde o confirme el número con ellos.",
            "Si la cantidad no coincide, compare el Excel con la cantidad que aparece en Realizados.",
            "Si el centro de costo está mal, corríjalo en el comprobante y vuelva a cargar el Excel.",
            "Cuando el motivo desaparece de Diferencias, ese renglón ya cruzó.",
        ],
    )

    titulo(doc, "8. Recomendaciones")
    vinetas(
        doc,
        [
            "Cargue el Excel del período que está revisando y deje ese archivo como el archivo en uso.",
            "No interprete una celda en rojo sin leer el motivo: puede ser documento, cantidad o centro de costo.",
            "Si Realizados todavía no muestra un documento, Diferencias seguirá indicando que falta el registro de Logística.",
        ],
    )
    return guardar(doc, "Manual-Contabilidad-Cajas.docx")


def manual_administrador():
    doc = nuevo()
    portada(doc, "Manual del administrador", "Supervisión de Cajas, cuentas y corrección de documentos")

    titulo(doc, "1. Qué puede hacer el administrador")
    parrafo(
        doc,
        "El administrador ve el trabajo de Logística y el de Contabilidad. Además crea las cuentas, elimina un documento cargado por error "
        "y consulta la guía de uso del programa.",
    )
    tabla(
        doc,
        ["Pantalla", "Apartados del administrador"],
        [
            ["Inventarios → Cajas", "Realizados, Documento SIMED, Cruce, Cuentas y Uso del programa"],
            ["Contabilidad → Cajas", "Realizados, Cruce, Documento SIMED, Usuarios y Uso del programa"],
            ["Página directa de Cajas", "Inicio con Usuarios, registro de Logística, revisión de Contabilidad y Uso del programa"],
        ],
    )
    parrafo(
        doc,
        "En Inventarios, las cuentas de Cajas las gestiona el rol Administrador. El Super Admin ve Cajas; el apartado Cuentas queda para el Administrador.",
    )

    titulo(doc, "2. Cómo entrar")
    vinetas(
        doc,
        [
            "Inventarios: WorkColbeef → Logística → Inventarios → Cajas.",
            "Contabilidad: WorkColbeef → Administrativo → Contabilidad → Cajas.",
            "Directo: http://192.168.20.205:3002, con su usuario de administrador de Cajas.",
        ],
    )
    figura(doc, "30-admin-inicio.png", "Figura 1. Inicio del administrador en la página directa de Cajas.")
    figura(doc, "50-inventarios-admin-cajas.png", "Figura 2. Cajas del administrador dentro de Inventarios.")
    figura(doc, "60-contabilidad-modulo.png", "Figura 3. Cajas del administrador dentro de Contabilidad, con todos los apartados.")

    titulo(doc, "3. Documento SIMED")
    parrafo(
        doc,
        "El administrador puede consultar el día o el mes y guardar el documento SIMED y la referencia, igual que Logística. "
        "Las reglas son las mismas: Olímpica queda en 30-10-100019, los demás usan una referencia válida, y si marca cajas o canastillas debe indicar la cantidad.",
    )
    parrafo(doc, "El detalle del registro está en el manual de Logística.")
    figura(doc, "63-contabilidad-admin-documento.png", "Figura 4. Documento SIMED del administrador en Contabilidad.")
    figura(doc, "33-admin-logistica.png", "Figura 5. Realizados del administrador, con la opción Eliminar.")

    titulo(doc, "4. Cruce")
    parrafo(
        doc,
        "El administrador puede cargar o reemplazar el Excel y revisar Diferencias, Excel cruzado y Pendiente de cruce, igual que Contabilidad. "
        "En Inventarios el botón se llama Cargar y cruzar, también cuando reemplaza el archivo. En Contabilidad y en la página directa, si ya hay un archivo, el botón dice Reemplazar y cruzar. "
        "El detalle del cruce está en el manual de Contabilidad.",
    )
    figura(doc, "51-inventarios-admin-cruce.png", "Figura 6. Cruce del administrador en Inventarios.")
    figura(doc, "34-admin-contabilidad.png", "Figura 7. Revisión de Contabilidad abierta por el administrador.")

    titulo(doc, "5. Eliminar un documento cargado por error")
    pasos(
        doc,
        [
            "Abra Realizados.",
            "En Inventarios, abra Eliminar un documento cargado por error, elija el documento y marque la confirmación.",
            "En Contabilidad, use el botón de eliminar de esa fila y confirme.",
            "En la página directa de Cajas, elimine el documento desde la lista de Realizados.",
        ],
    )
    parrafo(
        doc,
        "Elimine solo el documento equivocado. Después de borrarlo, Logística puede volver a consultar el despacho y guardar el documento correcto.",
    )
    figura(doc, "61-contabilidad-cajas-realizados.png", "Figura 8. En Contabilidad, el administrador elimina el documento desde la fila.")

    titulo(doc, "6. Cuentas de Cajas")
    parrafo(doc, "En Usuarios o Cuentas puede crear, editar y eliminar las cuentas con las que se entra a Cajas.")
    pasos(
        doc,
        [
            "Escriba el usuario, el nombre, el perfil y la clave.",
            "El usuario admite letras, números, punto y arroba, de 3 a 40 caracteres.",
            "El nombre debe tener entre 2 y 80 caracteres.",
            "La clave debe tener entre 4 y 80 caracteres.",
            "El perfil debe ser Logística, Contabilidad o Administrador.",
            "Guarde la cuenta.",
        ],
    )
    parrafo(doc, "Para editar, elija la cuenta, cambie los datos y guarde. Si deja la clave vacía al editar, se conserva la clave actual.")
    vinetas(
        doc,
        [
            "Siempre debe quedar al menos un administrador.",
            "No puede eliminar la cuenta con la que entró.",
            "Un usuario repetido no se guarda.",
            "Logística y Contabilidad no ven este apartado.",
        ],
    )
    figura(doc, "31-admin-usuarios.png", "Figura 9. Cuentas en la página directa de Cajas.")
    figura(doc, "52-inventarios-admin-cuentas.png", "Figura 10. Cuentas del administrador en Inventarios.")
    figura(doc, "64-contabilidad-admin-usuarios.png", "Figura 11. Usuarios del administrador en Contabilidad.")

    titulo(doc, "7. Uso del programa")
    parrafo(
        doc,
        "La guía Uso del programa solo la ve el administrador. Resume el trabajo de Logística, el de Contabilidad y las reglas de las cuentas. "
        "Los manuales de cada rol amplían esos pasos.",
    )
    figura(doc, "32-admin-uso.png", "Figura 12. Uso del programa, visible solo para el administrador.")

    titulo(doc, "8. Qué revisar cuando alguien no puede trabajar")
    vinetas(
        doc,
        [
            "Si Logística no ve Cajas en Inventarios, su rol debe ser Operador, Administrador o Super Admin.",
            "Si una cuenta de Contabilidad no ve el módulo Cajas, esa cuenta necesita el acceso a Cajas. El administrador de Contabilidad lo ve siempre.",
            "Si un documento quedó mal guardado, elimínelo y pida que se vuelva a registrar.",
            "Si Cajas no responde, avise a Desarrollo y Tecnología.",
        ],
    )
    return guardar(doc, "Manual-Administrador-Cajas.docx")


if __name__ == "__main__":
    rutas = [manual_general(), manual_logistica(), manual_contabilidad(), manual_administrador()]
    for ruta in rutas:
        print(ruta)
