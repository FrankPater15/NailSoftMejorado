import { beforeEach, describe, expect, test, vi } from "vitest"

vi.mock("sweetalert2", () => ({ default: { fire: vi.fn(() => new Promise(() => {})) } }))

// Carga el módulo limpio en cada prueba (guarda un estado interno "cerrandoSesion")
const cargar = async () => {
  vi.resetModules()
  const Swal = (await import("sweetalert2")).default
  const { default: cliente } = await import("./axiosConfig")
  return { Swal, cliente }
}

// Adaptador falso: responde con el estado y los datos indicados, o devuelve la configuración recibida
const responder = (cliente, status, data = {}) => {
  cliente.defaults.adapter = (config) =>
    status >= 400
      ? Promise.reject(Object.assign(new Error("fallo"), { config, response: { status, data, config } }))
      : Promise.resolve({ status, data, config, headers: {}, statusText: "OK" })
}

describe("interceptor de petición", () => {
  beforeEach(() => localStorage.clear())

  test("agrega el token a las peticiones a la API", async () => {
    const { cliente } = await cargar()
    localStorage.setItem("token", "abc")
    responder(cliente, 200)
    const { config } = await cliente.get("/citas")
    expect(config.headers.Authorization).toBe("Bearer abc")
  })

  test("no manda el token a sitios de terceros", async () => {
    const { cliente } = await cargar()
    localStorage.setItem("token", "abc")
    responder(cliente, 200)
    const { config } = await cliente.get("https://otro-sitio.com/datos", { baseURL: "" })
    expect(config.headers.Authorization).toBeUndefined()
  })
})

describe("interceptor de respuesta", () => {
  beforeEach(() => localStorage.clear())

  test("un 401 cierra la sesión local y avisa", async () => {
    const { cliente, Swal } = await cargar()
    localStorage.setItem("token", "abc")
    responder(cliente, 401, { msg: "Token vencido" })
    await expect(cliente.get("/citas")).rejects.toBeTruthy()
    expect(localStorage.getItem("token")).toBeNull()
    expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({ title: "Sesión expirada", text: "Token vencido" }))
  })

  test("un 401 del login no cierra la sesión ni muestra alerta", async () => {
    const { cliente, Swal } = await cargar()
    localStorage.setItem("token", "abc")
    responder(cliente, 401, { msg: "Credenciales inválidas" })
    await expect(cliente.post("/auth/login", {})).rejects.toBeTruthy()
    expect(localStorage.getItem("token")).toBe("abc")
    expect(Swal.fire).not.toHaveBeenCalled()
  })

  test("una cuenta inactiva cierra la sesión con su propio mensaje", async () => {
    const { cliente, Swal } = await cargar()
    localStorage.setItem("token", "abc")
    responder(cliente, 403, { cuentaInactiva: true })
    await expect(cliente.get("/citas")).rejects.toBeTruthy()
    expect(localStorage.getItem("token")).toBeNull()
    expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({ title: "Cuenta inactiva" }))
  })

  test("un 403 por falta de permiso avisa pero conserva la sesión", async () => {
    const { cliente, Swal } = await cargar()
    localStorage.setItem("token", "abc")
    responder(cliente, 403, { permisoDesactivado: true })
    await expect(cliente.get("/usuarios")).rejects.toBeTruthy()
    expect(localStorage.getItem("token")).toBe("abc")
    expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({ title: "Acceso denegado" }))
  })

  test("otros errores (500) se propagan sin alertas", async () => {
    const { cliente, Swal } = await cargar()
    responder(cliente, 500)
    await expect(cliente.get("/citas")).rejects.toBeTruthy()
    expect(Swal.fire).not.toHaveBeenCalled()
  })
})
