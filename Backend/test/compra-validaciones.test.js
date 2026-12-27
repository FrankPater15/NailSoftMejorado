// crearCompra y actualizarCompra: los datos con tipo o formato incorrecto dan 400, no 500
jest.mock("../modules/compra", () => jest.fn())
jest.mock("../modules/proveedor", () => ({ findById: jest.fn() }))
jest.mock("../modules/insumo", () => ({ find: jest.fn() }))

const Proveedor = require("../modules/proveedor")
const { crearCompra, actualizarCompra } = require("../controllers/compra")

const ID = "64b7f0c2a1b2c3d4e5f60718"
const crearRes = () => {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}
const base = () => ({
  proveedor: ID,
  recibo: "R-1",
  fechaCompra: "2020-01-01",
  insumos: [{ insumo: ID, cantidad: 2, precio: 10 }],
})
const crear = async (cambios) => {
  const res = crearRes()
  await crearCompra({ body: { ...base(), ...cambios } }, res)
  return res
}

describe("crearCompra: validaciones de tipo", () => {
  beforeEach(() => jest.clearAllMocks())

  test.each([
    ["proveedor numérico", { proveedor: 123 }, "Debe seleccionar un proveedor."],
    ["proveedor como objeto", { proveedor: { $ne: null } }, "Debe seleccionar un proveedor."],
    ["recibo numérico", { recibo: 55 }, "Debe ingresar el número de recibo."],
    ["proveedor con id mal formado", { proveedor: "no-es-un-id" }, "El identificador del proveedor no es válido."],
    [
      "insumo con id mal formado",
      { insumos: [{ insumo: "xyz", cantidad: 1 }] },
      "El identificador del insumo no es válido.",
    ],
  ])("%s responde 400", async (_n, cambios, mensaje) => {
    const res = await crear(cambios)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(res.json).toHaveBeenCalledWith({ mensaje })
    expect(Proveedor.findById).not.toHaveBeenCalled()
  })
})

describe("actualizarCompra: validaciones de tipo", () => {
  test.each([
    [{ proveedor: 7 }, "El proveedor no puede estar vacío."],
    [{ proveedor: "   " }, "El proveedor no puede estar vacío."],
    [{ recibo: 7 }, "El recibo no puede estar vacío."],
    [{ recibo: "" }, "El recibo no puede estar vacío."],
  ])("%j responde 400", async (body, mensaje) => {
    const res = crearRes()
    await actualizarCompra({ params: { id: ID }, body }, res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(res.json).toHaveBeenCalledWith({ mensaje })
  })
})
