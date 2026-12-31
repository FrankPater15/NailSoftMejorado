// crearCita: identificadores y servicios con tipo o formato incorrecto dan 400, no 500
jest.mock("../modules/cita", () => jest.fn())
jest.mock("../modules/cliente", () => ({ findById: jest.fn() }))
jest.mock("../modules/empleado", () => ({ findById: jest.fn() }))
jest.mock("../modules/servicio", () => ({}))
jest.mock("../helpers/avisosCita", () => ({ enviarConfirmacion: jest.fn(), enviarCancelacion: jest.fn() }))

const Cliente = require("../modules/cliente")
const Empleado = require("../modules/empleado")
const { crearCita } = require("../controllers/cita")

const ID = "64b7f0c2a1b2c3d4e5f60718"
const crearRes = () => {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}
const base = () => ({
  nombreempleado: ID,
  nombrecliente: ID,
  fechacita: "2030-01-07",
  horacita: "10:00",
  duracionTotal: 60,
  montototal: 50,
  servicios: [{ servicio: ID, nombreServicio: "Manicura", precio: 50 }],
})
const crear = async (cambios) => {
  const res = crearRes()
  await crearCita({ body: { ...base(), ...cambios }, usuario: {} }, res)
  return res
}

describe("crearCita: validaciones de identificadores", () => {
  beforeEach(() => jest.clearAllMocks())

  test.each([
    ["empleado mal formado", { nombreempleado: "xyz" }, "El identificador del empleado no es válido"],
    ["empleado como objeto", { nombreempleado: { $ne: null } }, "El identificador del empleado no es válido"],
    ["cliente mal formado", { nombrecliente: "123" }, "El identificador del cliente no es válido"],
    ["servicios sin lista", { servicios: "abc" }, "Debe proporcionar al menos un servicio"],
    ["servicios vacíos", { servicios: [] }, "Debe proporcionar al menos un servicio"],
    ["servicio como texto mal formado", { servicios: ["abc"] }, "El identificador de un servicio no es válido"],
    ["servicio mal formado", { servicios: [{ servicio: "nope" }] }, "El identificador de un servicio no es válido"],
  ])("%s responde 400", async (_n, cambios, message) => {
    const res = await crear(cambios)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(res.json).toHaveBeenCalledWith({ message })
    expect(Empleado.findById).not.toHaveBeenCalled()
    expect(Cliente.findById).not.toHaveBeenCalled()
  })
})
