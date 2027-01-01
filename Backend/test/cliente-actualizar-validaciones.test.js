// actualizarCliente: campos con tipo incorrecto dan 400 y no llegan a las consultas
jest.mock("../modules/cliente", () => ({ findById: jest.fn(), findOne: jest.fn(), findByIdAndUpdate: jest.fn() }))

const Cliente = require("../modules/cliente")
const { actualizarCliente } = require("../controllers/cliente")

const crearRes = () => {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}

describe("actualizarCliente: validaciones de tipo", () => {
  beforeEach(() => jest.clearAllMocks())

  test.each([
    ["correo como objeto", { correocliente: { $ne: null } }, "El campo correocliente debe ser texto"],
    ["celular numérico", { celularcliente: 3001234567 }, "El campo celularcliente debe ser texto"],
    ["nombre como lista", { nombrecliente: ["a"] }, "El campo nombrecliente debe ser texto"],
    ["estado como texto", { estadocliente: "true" }, "El campo estadocliente debe ser verdadero o falso"],
  ])("%s responde 400", async (_n, body, message) => {
    const res = crearRes()
    await actualizarCliente({ params: { id: "1" }, body }, res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(res.json).toHaveBeenCalledWith({ message })
    expect(Cliente.findById).not.toHaveBeenCalled()
    expect(Cliente.findOne).not.toHaveBeenCalled()
  })

  test("datos válidos actualizan", async () => {
    Cliente.findById.mockResolvedValue({ correocliente: "a@a.com", celularcliente: "1" })
    Cliente.findByIdAndUpdate.mockResolvedValue({ nombrecliente: "Ana" })
    const res = crearRes()
    await actualizarCliente({ params: { id: "1" }, body: { nombrecliente: "Ana", estadocliente: false } }, res)
    expect(res.status).toHaveBeenCalledWith(200)
  })
})
