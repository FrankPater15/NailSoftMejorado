// detserviciosPost: servicio y precio con tipo incorrecto dan 400, no 500
jest.mock("../modules/detalleservicio", () => jest.fn())
jest.mock("../modules/servicio", () => ({ findById: jest.fn() }))

const Detalleservicio = require("../modules/detalleservicio")
const Servicio = require("../modules/servicio")
const { detserviciosPost } = require("../controllers/detalleservicio")

const ID = "64b7f0c2a1b2c3d4e5f60718"
const crearRes = () => {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}

describe("detserviciosPost", () => {
  beforeEach(() => jest.clearAllMocks())

  test.each([
    ["servicio mal formado", { servicio: "x", precioTotal: 10 }, "El identificador del servicio no es válido."],
    ["servicio como objeto", { servicio: { $ne: null }, precioTotal: 10 }, "El identificador del servicio no es válido."],
    ["precio negativo", { servicio: ID, precioTotal: -3 }, "El precio total debe ser un número mayor que cero."],
    ["precio como texto", { servicio: ID, precioTotal: "10" }, "El precio total debe ser un número mayor que cero."],
  ])("%s responde 400", async (_n, body, msg) => {
    const res = crearRes()
    await detserviciosPost({ body }, res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(res.json).toHaveBeenCalledWith({ msg })
    expect(Servicio.findById).not.toHaveBeenCalled()
  })

  test("sin cuerpo responde 400", async () => {
    const res = crearRes()
    await detserviciosPost({}, res)
    expect(res.status).toHaveBeenCalledWith(400)
  })

  test("datos válidos crean el detalle", async () => {
    Servicio.findById.mockResolvedValue({})
    Detalleservicio.mockImplementation((d) => ({ ...d, save: jest.fn().mockResolvedValue() }))
    const res = crearRes()
    await detserviciosPost({ body: { servicio: ID, precioTotal: 25 } }, res)
    expect(res.status).toHaveBeenCalledWith(201)
  })
})
