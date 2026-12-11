import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { deflateRawSync } from "node:zlib"

export const runtime = "nodejs"

type Cell = string | number | null | undefined

function xml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

function columnName(index: number) {
  let name = ""
  while (index > 0) {
    const remainder = (index - 1) % 26
    name = String.fromCharCode(65 + remainder) + name
    index = Math.floor((index - 1) / 26)
  }
  return name
}

function crc32(data: Buffer) {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function zip(files: Array<{ name: string; data: string }>) {
  const local: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const file of files) {
    const name = Buffer.from(file.name)
    const source = Buffer.from(file.data, "utf8")
    const compressed = deflateRawSync(source)
    const crc = crc32(source)
    const header = Buffer.alloc(30)
    header.writeUInt32LE(0x04034b50, 0)
    header.writeUInt16LE(20, 4)
    header.writeUInt16LE(0, 6)
    header.writeUInt16LE(8, 8)
    header.writeUInt32LE(crc, 14)
    header.writeUInt32LE(compressed.length, 18)
    header.writeUInt32LE(source.length, 22)
    header.writeUInt16LE(name.length, 26)
    local.push(header, name, compressed)

    const directory = Buffer.alloc(46)
    directory.writeUInt32LE(0x02014b50, 0)
    directory.writeUInt16LE(20, 4)
    directory.writeUInt16LE(20, 6)
    directory.writeUInt16LE(0, 8)
    directory.writeUInt16LE(8, 10)
    directory.writeUInt32LE(crc, 16)
    directory.writeUInt32LE(compressed.length, 20)
    directory.writeUInt32LE(source.length, 24)
    directory.writeUInt16LE(name.length, 28)
    directory.writeUInt32LE(offset, 42)
    central.push(directory, name)
    offset += header.length + name.length + compressed.length
  }
  const centralSize = central.reduce((sum, part) => sum + part.length, 0)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(centralSize, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...local, ...central, end])
}

function cell(value: Cell, row: number, col: number, style = 0) {
  if (value === null || value === undefined || value === "") return ""
  const ref = columnName(col) + row
  if (typeof value === "number" && Number.isFinite(value)) {
    return '<c r="' + ref + '" s="' + style + '" t="n"><v>' + value + '</v></c>'
  }
  return '<c r="' + ref + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + xml(value) + '</t></is></c>'
}

function csvDate(value: string | null) {
  return value ? new Date(value).toLocaleString("es-CO", { timeZone: "America/Bogota" }) : ""
}

export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 401 })

  const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin")
  if (adminError || !isAdmin) return NextResponse.json({ error: "No tienes permisos de administrador." }, { status: 403 })

  const url = new URL(request.url)
  const start = url.searchParams.get("start")
  const end = url.searchParams.get("end")
  const validDate = (value: string | null) => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const parsed = new Date(value + "T00:00:00.000Z")
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }
  if (!validDate(start) || !validDate(end) || start! > end!) {
    return NextResponse.json({ error: "Selecciona un rango de fechas válido." }, { status: 400 })
  }

  // Full selected calendar days in Colombia (UTC-5).
  const startInclusive = start! + "T05:00:00.000Z"
  const endExclusive = new Date(Date.parse(end! + "T05:00:00.000Z") + 86400000).toISOString()
  const { data: orders, error } = await supabase
    .from("orders")
    .select("order_number, created_at, updated_at, status, customer_name, customer_phone, delivery_method, department, city, neighborhood, address, reference, notes, subtotal, shipping_cost, total, payment_method, payment_status, cancellation_reason, cancelled_at, confirmed_at, delivered_at, archived_at, order_items(product_name, quantity, unit_price, line_total)")
    .gte("created_at", startInclusive)
    .lt("created_at", endExclusive)
    .order("created_at", { ascending: true })

  if (error) return NextResponse.json({ error: "No se pudieron consultar los pedidos." }, { status: 500 })

  const headers = [
    "Número de pedido","Fecha de creación","Última actualización","Estado","Cliente","Teléfono",
    "Tipo de entrega","Departamento","Ciudad","Barrio","Dirección","Referencia","Notas",
    "Producto","Cantidad","Precio unitario","Total línea","Subtotal","Costo de envío","Total pedido",
    "Método de pago","Estado de pago","Motivo de cancelación","Fecha de cancelación",
    "Fecha de confirmación","Fecha de entrega","Fecha de archivado",
  ]
  const dataRows: Cell[][] = []
  for (const order of orders ?? []) {
    const items = order.order_items?.length ? order.order_items : [null]
    for (const item of items) {
      dataRows.push([
        order.order_number, csvDate(order.created_at), csvDate(order.updated_at), order.status,
        order.customer_name, order.customer_phone, order.delivery_method, order.department,
        order.city, order.neighborhood, order.address, order.reference, order.notes,
        item?.product_name ?? "", item?.quantity ?? "", item?.unit_price ?? "", item?.line_total ?? "",
        order.subtotal, order.shipping_cost, order.total, order.payment_method, order.payment_status,
        order.cancellation_reason, csvDate(order.cancelled_at), csvDate(order.confirmed_at),
        csvDate(order.delivered_at), csvDate(order.archived_at),
      ])
    }
  }

  const lastRow = Math.max(4, dataRows.length + 4)
  const title = "OROMIEL MAKEUP | REPORTE DE PEDIDOS"
  const subtitle = "Periodo: " + start + " al " + end + " | Generado: " + new Date().toLocaleString("es-CO", { timeZone: "America/Bogota" })
  const rowsXml = [
    '<row r="1" ht="30" customHeight="1"><c r="A1" s="1" t="inlineStr"><is><t>' + xml(title) + '</t></is></c></row>',
    '<row r="2" ht="22" customHeight="1"><c r="A2" s="2" t="inlineStr"><is><t>' + xml(subtitle) + '</t></is></c></row>',
    '<row r="3" ht="10"><c r="A3"/></row>',
    '<row r="4" ht="32" customHeight="1">' + headers.map((value, index) => cell(value, 4, index + 1, 3)).join("") + '</row>',
    ...dataRows.map((values, rowIndex) => '<row r="' + (rowIndex + 5) + '">' + values.map((value, index) => {
      const moneyColumn = [16, 17, 18, 19, 20].includes(index + 1)
      return cell(value, rowIndex + 5, index + 1, moneyColumn && typeof value === "number" ? 4 : 0)
    }).join("") + '</row>'),
  ].join("")
  const widths = [22,22,22,16,24,18,18,18,20,20,30,28,32,32,12,18,18,18,18,18,18,18,32,22,22,22,22]
  const colsXml = widths.map((width, index) => '<col min="' + (index + 1) + '" max="' + (index + 1) + '" width="' + width + '" customWidth="1"/>').join("")
  const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    '<cols>' + colsXml + '</cols><sheetData>' + rowsXml + '</sheetData><autoFilter ref="A4:AA' + lastRow + '"/><mergeCells count="2"><mergeCell ref="A1:AA1"/><mergeCell ref="A2:AA2"/></mergeCells></worksheet>'
  const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fontsquot; #,##0"/></numFmts><fonts count="3"><font><sz val="10"/><name val="Aptos"/></font><font><b/><sz val="16"/><color rgb="FFFFFFFF"/><name val="Aptos Display"/></font><font><sz val="10"/><color rgb="FF6B6258"/><name val="Aptos"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4B3528"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFC99B55"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border/><border><bottom style="thin"><color rgb="FFE5D8C8"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="3" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" horizontal="center" wrapText="1"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>'
  const workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Pedidos" sheetId="1" r:id="rId1"/></sheets></workbook>'
  const files = [
    { name: "[Content_Types].xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
    { name: "_rels/.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: "xl/workbook.xml", data: workbook },
    { name: "xl/_rels/workbook.xml.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { name: "xl/styles.xml", data: styles },
    { name: "xl/worksheets/sheet1.xml", data: sheet },
  ]
  const file = zip(files)
  return new Response(new Uint8Array(file), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="oromiel-pedidos-' + start + '-a-' + end + '.xlsx"',
      "Cache-Control": "no-store",
    },
  })
}
