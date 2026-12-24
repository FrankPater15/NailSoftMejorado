// Middleware validarJWT: cabecera, token, usuario, contraseña cambiada, cuenta y rol
jest.mock("../modules/usuario", () => ({ findById: jest.fn() }))

process.env.JWT_SECRET = "un-secreto-de-prueba-bastante-largo-123456"
const User = require("../modules/usuario")
const { firmarTokenSesion } = require("../helpers/tokens")
const { validarJWT } = require("../middlewares/verificartoken")

const crearRes = () => {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}
const peticion = (header) => ({ header: () => header })
const usuarioDB = (extra = {}) => ({
  estado: true,
  rol: { estadoRol: true, nombreRol: "Admin" },
  ...extra,
})
const conUsuario = (usuario) => User.findById.mockReturnValue({ populate: jest.fn().mockResolvedValue(usuario) })

describe("validarJWT", () => {
  beforeEach(() => jest.clearAllMocks())

  test("sin cabecera responde 401", async () => {
    const res = crearRes()
    const next = jest.fn()
    await validarJWT(peticion(undefined), res, next)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(next).not.toHaveBeenCalled()
  })

  test("un token inválido responde 401", async () => {
    const res = crearRes()
    await validarJWT(peticion("Bearer basura"), res, jest.fn())
    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith({ msg: "Token no válido o expirado" })
  })

  test("acepta el token con o sin prefijo Bearer y deja el usuario en la petición", async () => {
    const token = firmarTokenSesion({ userId: "u1" })
    for (const header of [`Bearer ${token}`, token]) {
      conUsuario(usuarioDB())
      const req = peticion(header)
      const next = jest.fn()
      await validarJWT(req, crearRes(), next)
      expect(next).toHaveBeenCalledTimes(1)
      expect(req.userId).toBe("u1")
      expect(req.userRole).toBe("Admin")
    }
  })

  test("usuario que ya no existe: 401", async () => {
    conUsuario(null)
    const res = crearRes()
    await validarJWT(peticion(firmarTokenSesion({ userId: "u1" })), res, jest.fn())
    expect(res.status).toHaveBeenCalledWith(401)
  })

  test("token emitido antes del cambio de contraseña: 401", async () => {
    conUsuario(usuarioDB({ passwordChangedAt: new Date(Date.now() + 60000) }))
    const res = crearRes()
    const next = jest.fn()
    await validarJWT(peticion(firmarTokenSesion({ userId: "u1" })), res, next)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(next).not.toHaveBeenCalled()
  })

  test("cuenta inactiva: 401 con cuentaInactiva", async () => {
    conUsuario(usuarioDB({ estado: false }))
    const res = crearRes()
    await validarJWT(peticion(firmarTokenSesion({ userId: "u1" })), res, jest.fn())
    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json.mock.calls[0][0].cuentaInactiva).toBe(true)
  })

  test("rol desactivado o ausente: 403 con rolDesactivado", async () => {
    for (const rol of [{ estadoRol: false, nombreRol: "Admin" }, null]) {
      conUsuario(usuarioDB({ rol }))
      const res = crearRes()
      await validarJWT(peticion(firmarTokenSesion({ userId: "u1" })), res, jest.fn())
      expect(res.status).toHaveBeenCalledWith(403)
      expect(res.json.mock.calls[0][0].rolDesactivado).toBe(true)
    }
  })

  test("un error de base de datos responde 500", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {})
    User.findById.mockReturnValue({ populate: jest.fn().mockRejectedValue(new Error("caída")) })
    const res = crearRes()
    await validarJWT(peticion(firmarTokenSesion({ userId: "u1" })), res, jest.fn())
    expect(res.status).toHaveBeenCalledWith(500)
    console.error.mockRestore()
  })
})
