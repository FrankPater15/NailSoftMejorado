// Middleware verificarPermisos y soloAdmin: cada motivo de rechazo y el caso permitido
jest.mock("../modules/usuario", () => ({ findById: jest.fn() }))
jest.mock("../modules/rol", () => ({ findById: jest.fn() }))
jest.mock("../modules/permiso", () => ({ findOne: jest.fn() }))

const Usuario = require("../modules/usuario")
const Rol = require("../modules/rol")
const Permiso = require("../modules/permiso")
const verificarPermisos = require("../middlewares/verificarPermisos")
const { soloAdmin } = require("../middlewares/restricciones")

const crearRes = () => {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}
const conRol = (rol) => Rol.findById.mockReturnValue({ populate: jest.fn().mockResolvedValue(rol) })
const rolConPermisos = (permisos, extra = {}) => ({ estadoRol: true, permisoRol: permisos, ...extra })
const ejecutar = async (requeridos, req) => {
  const res = crearRes()
  const next = jest.fn()
  await verificarPermisos(requeridos)({ userId: "u1", usuario: { estado: true, rol: "r1" }, ...req }, res, next)
  return { res, next }
}

describe("verificarPermisos", () => {
  beforeEach(() => jest.clearAllMocks())

  test("sin userId responde 401", async () => {
    const { res, next } = await ejecutar(["verUsuarios"], { userId: undefined })
    expect(res.status).toHaveBeenCalledWith(401)
    expect(next).not.toHaveBeenCalled()
  })

  test("si validarJWT no cargó el usuario lo busca, y un usuario inexistente da 401", async () => {
    Usuario.findById.mockResolvedValue(null)
    const { res } = await ejecutar(["verUsuarios"], { usuario: undefined })
    expect(Usuario.findById).toHaveBeenCalledWith("u1")
    expect(res.status).toHaveBeenCalledWith(401)
  })

  test("usuario inactivo responde 401", async () => {
    const { res } = await ejecutar(["verUsuarios"], { usuario: { estado: false, rol: "r1" } })
    expect(res.status).toHaveBeenCalledWith(401)
  })

  test("rol inexistente o desactivado responde 403", async () => {
    conRol(null)
    expect((await ejecutar(["verUsuarios"], {})).res.status).toHaveBeenCalledWith(403)
    conRol(rolConPermisos([], { estadoRol: false }))
    const { res } = await ejecutar(["verUsuarios"], {})
    expect(res.status).toHaveBeenCalledWith(403)
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ rolDesactivado: true }))
  })

  test("usa el _id del rol cuando viene poblado", async () => {
    conRol(rolConPermisos([{ nombrePermiso: "verUsuarios", activo: true }]))
    await ejecutar(["verUsuarios"], { usuario: { estado: true, rol: { _id: "r9" } } })
    expect(Rol.findById).toHaveBeenCalledWith("r9")
  })

  test("deja pasar si el rol tiene todos los permisos activos", async () => {
    conRol(rolConPermisos([{ nombrePermiso: "a", activo: true }, { nombrePermiso: "b" }]))
    const { res, next } = await ejecutar(["a", "b"], {})
    expect(next).toHaveBeenCalledTimes(1)
    expect(res.status).not.toHaveBeenCalled()
    expect(Permiso.findOne).not.toHaveBeenCalled()
  })

  test("un permiso asignado pero desactivado responde 403", async () => {
    conRol(rolConPermisos([{ nombrePermiso: "a", activo: false }]))
    const { res, next } = await ejecutar(["a"], {})
    expect(res.status).toHaveBeenCalledWith(403)
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ permisoDesactivado: true, nombrePermiso: "a" }))
    expect(next).not.toHaveBeenCalled()
  })

  test("distingue permiso inexistente, desactivado en el sistema y no asignado", async () => {
    conRol(rolConPermisos([]))
    Permiso.findOne.mockResolvedValueOnce(null)
    let r = await ejecutar(["x"], {})
    expect(r.res.json).toHaveBeenCalledWith(expect.objectContaining({ permisoInexistente: true }))
    Permiso.findOne.mockResolvedValueOnce({ activo: false })
    r = await ejecutar(["x"], {})
    expect(r.res.json).toHaveBeenCalledWith(expect.objectContaining({ permisoDesactivado: true }))
    Permiso.findOne.mockResolvedValueOnce({ activo: true })
    r = await ejecutar(["x"], {})
    expect(r.res.json).toHaveBeenCalledWith(expect.objectContaining({ permisoNoAsignado: true }))
    expect(r.next).not.toHaveBeenCalled()
  })

  test("ignora permisos poblados nulos y responde 500 si la base falla", async () => {
    conRol(rolConPermisos([null, { nombrePermiso: "a", activo: true }]))
    expect((await ejecutar(["a"], {})).next).toHaveBeenCalled()
    Rol.findById.mockImplementation(() => { throw new Error("caída") })
    const spy = jest.spyOn(console, "error").mockImplementation(() => {})
    const { res } = await ejecutar(["a"], {})
    expect(res.status).toHaveBeenCalledWith(500)
    spy.mockRestore()
  })
})

describe("soloAdmin", () => {
  const probar = (usuario) => {
    const res = crearRes()
    const next = jest.fn()
    soloAdmin({ usuario }, res, next)
    return { res, next }
  }
  test("acepta esAdmin o el rol llamado Admin", () => {
    expect(probar({ rol: { esAdmin: true } }).next).toHaveBeenCalled()
    expect(probar({ rol: { nombreRol: "Admin" } }).next).toHaveBeenCalled()
  })
  test("rechaza a otros roles y a quien no tiene rol", () => {
    for (const usuario of [{ rol: { nombreRol: "Empleado" } }, { rol: "r1" }, {}, undefined]) {
      const { res, next } = probar(usuario)
      expect(res.status).toHaveBeenCalledWith(403)
      expect(next).not.toHaveBeenCalled()
    }
  })
})
