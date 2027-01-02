// ventaserviciosPost/Put: datos mal formados dan 400 con un mensaje claro, no 500
jest.mock("../modules/ventaservicio", () => jest.fn())
jest.mock("../modules/contador", () => ({ findOneAndUpdate: jest.fn() }))
jest.mock("../modules/cita", () => ({ findById: jest.fn() }))
jest.mock("../modules/cliente", () => ({ findById: jest.fn() }))
jest.mock("../modules/servicio", () => ({ find: jest.fn() }))
jest.mock("../modules/empleado", () => ({ findById: jest.fn() }))

const Cita = require("../modules/cita")
const { ventaserviciosPost, ventaserviciosPut, validarDatosVentaServicio } = require("../controllers/ventaservicio")

const ID = "64b7f0c2a1b2c3d4e5f60718"
const valido = { cita: ID, cliente: ID, empleado: ID, servicios: [{ servicio: ID }], precioTotal: 50, estado: "pendiente" }
const crearRes = () => {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}

describe("validarDatosVentaServicio", () => {
  test("datos correctos no dan error", () => {
    expect(validarDatosVentaServicio(valido)).toBeNull()
  })

  test.each([
    ["cita mal formada", { cita: "x" }, "El identificador de la cita no es válido."],
    ["cliente como objeto", { cliente: { $ne: null } }, "El identificador del cliente no es válido."],
    ["empleado mal formado", { empleado: "1" }, "El identificador del empleado no es válido."],
    ["servicios que no es lista", { servicios: "abc" }, "Debe indicar al menos un servicio."],
    ["servicios vacío", { servicios: [] }, "Debe indicar al menos un servicio."],
    ["servicio mal formado", { servicios: [{ servicio: "x" }] }, "El identificador de un servicio no es válido."],
    ["servicio nulo", { servicios: [null] }, "El identificador de un servicio no es válido."],
    ["precio como texto", { precioTotal: "50" }, "El precio total debe ser un número mayor que cero."],
    ["precio negativo", { precioTotal: -1 }, "El precio total debe ser un número mayor que cero."],
    ["falta el estado", { estado: undefined }, "Cita, cliente, empleado, servicios, precio total y estado son obligatorios."],
  ])("%s", (_n, cambio, msg) => {
    expect(validarDatosVentaServicio({ ...valido, ...cambio })).toBe(msg)
  })

  test("sin cuerpo pide los campos obligatorios", () => {
    expect(validarDatosVentaServicio(undefined)).toMatch(/obligatorios/)
  })
})

describe("controladores", () => {
  beforeEach(() => jest.clearAllMocks())

  test("Post con servicios que no es lista responde 400 sin consultar la base", async () => {
    const res = crearRes()
    await ventaserviciosPost({ body: { ...valido, servicios: "abc" } }, res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(Cita.findById).not.toHaveBeenCalled()
  })

  test("Put con cita mal formada responde 400", async () => {
    const res = crearRes()
    await ventaserviciosPut({ params: { id: ID }, body: { ...valido, cita: "x" } }, res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(res.json).toHaveBeenCalledWith({ msg: "El identificador de la cita no es válido." })
  })
})
