// verificarRolActivo y límite de intentos (respuesta 429 en español)
jest.mock("../modules/usuario", () => ({ findById: jest.fn() }))

const express = require("express")
const request = require("supertest")
const Usuario = require("../modules/usuario")
const verificarRolActivo = require("../middlewares/verificarRolActivo")
const { limitadorSolicitudReset } = require("../middlewares/limitadores")

const crearRes = () => {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}
const conUsuario = (u) => Usuario.findById.mockReturnValue({ populate: jest.fn().mockResolvedValue(u) })

describe("verificarRolActivo", () => {
  beforeEach(() => jest.clearAllMocks())

  test("sin userId deja pasar para que otro middleware decida", async () => {
    const next = jest.fn()
    await verificarRolActivo({}, crearRes(), next)
    expect(next).toHaveBeenCalled()
    expect(Usuario.findById).not.toHaveBeenCalled()
  })

  test("rol activo continúa", async () => {
    conUsuario({ rol: { estadoRol: true } })
    const next = jest.fn()
    await verificarRolActivo({ userId: "u1" }, crearRes(), next)
    expect(next).toHaveBeenCalled()
  })

  test("rol desactivado responde 403 con rolDesactivado", async () => {
    conUsuario({ rol: { estadoRol: false } })
    const res = crearRes()
    const next = jest.fn()
    await verificarRolActivo({ userId: "u1" }, res, next)
    expect(res.status).toHaveBeenCalledWith(403)
    expect(res.json.mock.calls[0][0].rolDesactivado).toBe(true)
    expect(next).not.toHaveBeenCalled()
  })

  test("usuario o rol inexistente responde 403", async () => {
    for (const u of [null, { rol: null }]) {
      conUsuario(u)
      const res = crearRes()
      await verificarRolActivo({ userId: "u1" }, res, jest.fn())
      expect(res.status).toHaveBeenCalledWith(403)
    }
  })

  test("un error de base de datos responde 500", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {})
    Usuario.findById.mockReturnValue({ populate: jest.fn().mockRejectedValue(new Error("x")) })
    const res = crearRes()
    await verificarRolActivo({ userId: "u1" }, res, jest.fn())
    expect(res.status).toHaveBeenCalledWith(500)
    console.error.mockRestore()
  })
})

describe("limitadores", () => {
  test("al pasar el máximo responde 429 con message, msg y demasiadosIntentos", async () => {
    const app = express()
    app.post("/reset", limitadorSolicitudReset, (req, res) => res.json({ ok: true }))

    for (let i = 0; i < 5; i++) {
      await request(app).post("/reset").expect(200)
    }
    const res = await request(app).post("/reset")
    expect(res.status).toBe(429)
    expect(res.body.demasiadosIntentos).toBe(true)
    expect(res.body.message).toBe(res.body.msg)
    expect(res.body.message).toMatch(/Demasiadas solicitudes de recuperación.*60 minutos/)
  })
})
