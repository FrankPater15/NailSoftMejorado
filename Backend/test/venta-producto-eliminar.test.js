// eliminarVentaProducto: Mongoose 7 ya no tiene documento.remove(); debe usar deleteOne
jest.mock("../modules/ventaproductos", () => ({ findById: jest.fn() }))
jest.mock("../modules/producto", () => ({}))
jest.mock("../modules/cliente", () => ({}))

const VentaProducto = require("../modules/ventaproductos")
const { eliminarVentaProducto } = require("../controllers/ventaProducto")

const crearRes = () => {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}

describe("eliminarVentaProducto", () => {
  beforeEach(() => jest.clearAllMocks())

  test("elimina la venta con deleteOne y responde 200", async () => {
    const venta = { deleteOne: jest.fn().mockResolvedValue({}) }
    VentaProducto.findById.mockResolvedValue(venta)
    const res = crearRes()
    await eliminarVentaProducto({ params: { id: "abc" } }, res)
    expect(venta.deleteOne).toHaveBeenCalled()
    expect(res.status).toHaveBeenCalledWith(200)
  })

  test("si no existe responde 404", async () => {
    VentaProducto.findById.mockResolvedValue(null)
    const res = crearRes()
    await eliminarVentaProducto({ params: { id: "abc" } }, res)
    expect(res.status).toHaveBeenCalledWith(404)
  })
})
