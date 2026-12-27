// Middleware validarId: rechaza identificadores mal formados con 400 y deja pasar los válidos
const express = require("express")
const http = require("http")
const { validarId, protegerIds } = require("../middlewares/validarId")

const crearRes = () => {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}

describe("validarId", () => {
  test("un id de 24 caracteres hexadecimales continúa", () => {
    const next = jest.fn()
    const res = crearRes()
    validarId({}, res, next, "64b7f0c2a1b2c3d4e5f60718")
    expect(next).toHaveBeenCalled()
    expect(res.status).not.toHaveBeenCalled()
  })

  test.each(["abc", "undefined", "123", "64b7f0c2a1b2c3d4e5f6071", "zzzzzzzzzzzzzzzzzzzzzzzz", "docedoce123x"])(
    "rechaza %s con 400",
    (valor) => {
      const next = jest.fn()
      const res = crearRes()
      validarId({}, res, next, valor)
      expect(res.status).toHaveBeenCalledWith(400)
      expect(res.json).toHaveBeenCalledWith({ message: "El identificador indicado no es válido." })
      expect(next).not.toHaveBeenCalled()
    }
  )
})

describe("protegerIds en un router real", () => {
  const pedir = (servidor, ruta) =>
    new Promise((resolve, reject) => {
      http
        .get({ port: servidor.address().port, path: ruta }, (r) => {
          let cuerpo = ""
          r.on("data", (c) => (cuerpo += c))
          r.on("end", () => resolve({ status: r.statusCode, cuerpo }))
        })
        .on("error", reject)
    })

  let servidor
  beforeAll((done) => {
    const router = express.Router()
    router.get("/:id", (req, res) => res.json({ id: req.params.id }))
    router.get("/cita/:citaId", (req, res) => res.json({ cita: req.params.citaId }))
    router.get("/nombre/:nombre", (req, res) => res.json({ nombre: req.params.nombre }))
    const app = express()
    app.use("/api", protegerIds(router))
    servidor = app.listen(0, () => done())
  })
  afterAll((done) => { servidor.close(() => done()) })

  test("id válido llega al controlador", async () => {
    const r = await pedir(servidor, "/api/64b7f0c2a1b2c3d4e5f60718")
    expect(r.status).toBe(200)
  })
  test("id inválido responde 400", async () => {
    expect((await pedir(servidor, "/api/no-es-un-id")).status).toBe(400)
  })
  test("citaId inválido responde 400", async () => {
    expect((await pedir(servidor, "/api/cita/xyz")).status).toBe(400)
  })
  test("otros parámetros no se validan", async () => {
    expect((await pedir(servidor, "/api/nombre/Manicura")).status).toBe(200)
  })
})
