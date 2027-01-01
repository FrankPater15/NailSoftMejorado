// crearVentaProducto y actualizarVentaProducto: datos incorrectos dan 400 sin tocar la base
jest.mock("../modules/ventaproductos", () => jest.fn())
jest.mock("../modules/producto", () => ({ findById: jest.fn() }))
jest.mock("../modules/cliente", () => ({ findById: jest.fn() }))

const VentaProducto = require("../modules/ventaproductos")
const Producto = require("../modules/producto")
const Cliente = require("../modules/cliente")
const { crearVentaProducto, actualizarVentaProducto } = require("../controllers/ventaProducto")

const ID = "64b7f0c2a1b2c3d4e5f60718"
const crearRes = () => {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}
const base = () => ({ nombreProducto: ID, nombreCliente: ID, precio: 10, cantidad: 2 })

describe("crearVentaProducto: validaciones", () => {
  beforeEach(() => jest.clearAllMocks())

  test.each([
    ["producto mal formado", { nombreProducto: "x" }, "El identificador del producto no es válido."],
    ["cliente como objeto", { nombreCliente: { $ne: null } }, "El identificador del cliente no es válido."],
    ["precio negativo", { precio: -5 }, "El precio debe ser un número mayor que cero."],
    ["precio como texto", { precio: "10" }, "El precio debe ser un número mayor que cero."],
    ["cantidad cero", { cantidad: 0 }, "La cantidad debe ser un entero mayor o igual a 1."],
    ["cantidad decimal", { cantidad: 1.5 }, "La cantidad debe ser un entero mayor o igual a 1."],
    ["descripción numérica", { descripcion: 7 }, "La descripción debe ser texto."],
  ])("%s responde 400", async (_n, cambios, msg) => {
    const res = crearRes()
    await crearVentaProducto({ body: { ...base(), ...cambios } }, res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(res.json).toHaveBeenCalledWith({ msg })
    expect(Producto.findById).not.toHaveBeenCalled()
  })

  test("sin cuerpo responde 400", async () => {
    const res = crearRes()
    await crearVentaProducto({}, res)
    expect(res.status).toHaveBeenCalledWith(400)
  })

  test("datos válidos guardan la venta con subtotal", async () => {
    Producto.findById.mockResolvedValue({})
    Cliente.findById.mockResolvedValue({})
    const guardar = jest.fn().mockResolvedValue()
    VentaProducto.mockImplementation((d) => ({ ...d, save: guardar }))
    const res = crearRes()
    await crearVentaProducto({ body: base() }, res)
    expect(res.status).toHaveBeenCalledWith(201)
    expect(VentaProducto).toHaveBeenCalledWith(expect.objectContaining({ subtotal: 20, total: 20 }))
  })
})

describe("actualizarVentaProducto: validaciones", () => {
  beforeEach(() => jest.clearAllMocks())

  test("cantidad inválida responde 400 antes de buscar la venta", async () => {
    VentaProducto.findById = jest.fn()
    const res = crearRes()
    await actualizarVentaProducto({ params: { id: ID }, body: { cantidad: -1 } }, res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(VentaProducto.findById).not.toHaveBeenCalled()
  })

  test("una actualización parcial no exige producto ni cliente", async () => {
    const venta = { cantidad: 1, precio: 5, save: jest.fn().mockResolvedValue() }
    VentaProducto.findById = jest.fn().mockResolvedValue(venta)
    const res = crearRes()
    await actualizarVentaProducto({ params: { id: ID }, body: { cantidad: 3 } }, res)
    expect(res.status).toHaveBeenCalledWith(200)
    expect(venta.subtotal).toBe(15)
    expect(Producto.findById).not.toHaveBeenCalled()
  })
})
