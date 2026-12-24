// Utilidades para limitar a cada cliente a sus propios datos
jest.mock("../modules/cliente", () => ({ findOne: jest.fn() }))

const Cliente = require("../modules/cliente")
const { esRolCliente, obtenerClienteActual, mismoId } = require("../helpers/clienteActual")

describe("esRolCliente", () => {
  test("ignora mayúsculas y rechaza otros roles o vacío", () => {
    expect(esRolCliente({ userRole: "Cliente" })).toBe(true)
    expect(esRolCliente({ userRole: "cliente" })).toBe(true)
    expect(esRolCliente({ userRole: "Admin" })).toBe(false)
    expect(esRolCliente({})).toBe(false)
  })
})

describe("mismoId", () => {
  test("compara ObjectId, strings y documentos poblados", () => {
    expect(mismoId("1", "1")).toBe(true)
    expect(mismoId({ _id: "1" }, "1")).toBe(true)
    expect(mismoId({ toString: () => "1" }, "1")).toBe(true)
    expect(mismoId("1", "2")).toBe(false)
    expect(mismoId(null, "1")).toBe(false)
    expect(mismoId("1", undefined)).toBe(false)
  })
})

describe("obtenerClienteActual", () => {
  beforeEach(() => jest.clearAllMocks())

  test("busca por usuario y por correo sin distinguir mayúsculas", async () => {
    Cliente.findOne.mockResolvedValue({ _id: "c1" })
    const req = { userId: "u1", usuario: { email: " Ana@Correo.com " } }
    await obtenerClienteActual(req)
    const { $or } = Cliente.findOne.mock.calls[0][0]
    expect($or[0]).toEqual({ usuario: "u1" })
    expect($or[1].correocliente.test("ana@correo.com")).toBe(true)
    expect($or[1].correocliente.test("otra@correo.com")).toBe(false)
  })

  test("escapa los caracteres especiales del correo", async () => {
    Cliente.findOne.mockResolvedValue(null)
    await obtenerClienteActual({ userId: "u1", usuario: { email: "a+b@x.com" } })
    const regex = Cliente.findOne.mock.calls[0][0].$or[1].correocliente
    expect(regex.test("a+b@x.com")).toBe(true)
    expect(regex.test("aab@xucom")).toBe(false)
    expect(regex.test("ab@x.com")).toBe(false)
  })

  test("sin correo busca solo por usuario", async () => {
    Cliente.findOne.mockResolvedValue(null)
    await obtenerClienteActual({ userId: "u1" })
    expect(Cliente.findOne.mock.calls[0][0].$or).toEqual([{ usuario: "u1" }])
  })

  test("devuelve null si no hay perfil y guarda el resultado en la petición", async () => {
    Cliente.findOne.mockResolvedValue(undefined)
    const req = { userId: "u1" }
    expect(await obtenerClienteActual(req)).toBeNull()
    expect(await obtenerClienteActual(req)).toBeNull()
    expect(Cliente.findOne).toHaveBeenCalledTimes(1)
  })
})
