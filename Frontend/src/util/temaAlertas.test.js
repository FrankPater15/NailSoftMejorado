import { beforeAll, describe, expect, test, vi } from "vitest"

// Se sustituye SweetAlert2 para ver con qué opciones termina llamándose a fire
const { fireOriginal } = vi.hoisted(() => ({ fireOriginal: vi.fn((opciones) => Promise.resolve(opciones)) }))
vi.mock("sweetalert2", () => ({ default: { fire: fireOriginal } }))
vi.mock("../styles/alertas.css", () => ({}))

import Swal from "sweetalert2"
import { aplicarTemaAlertas } from "./temaAlertas"

const ultimaLlamada = () => fireOriginal.mock.calls.at(-1)[0]

describe("aplicarTemaAlertas", () => {
  beforeAll(() => aplicarTemaAlertas())

  test("un confirmar sin color usa el estilo de marca", async () => {
    await Swal.fire({ title: "Guardar" })
    expect(ultimaLlamada().customClass.confirmButton).toBe("ns-alerta-btn ns-alerta-btn--primario")
    expect(ultimaLlamada().customClass.popup).toBe("ns-alerta")
  })

  test("los rojos escritos a mano se convierten en peligro, sin importar mayúsculas", async () => {
    for (const color of ["#d33", "#DC3545", " #ef4444 "]) {
      await Swal.fire({ title: "Borrar", confirmButtonColor: color })
      expect(ultimaLlamada().customClass.confirmButton).toContain("--peligro")
    }
  })

  test("los ámbares se convierten en aviso", async () => {
    await Swal.fire({ title: "Atención", confirmButtonColor: "#f59e0b" })
    expect(ultimaLlamada().customClass.confirmButton).toContain("--aviso")
  })

  test("cancelar y negar son neutros y los colores se descartan", async () => {
    await Swal.fire({ title: "x", cancelButtonColor: "#d33", denyButtonColor: "#d33", confirmButtonColor: "#d33" })
    const opciones = ultimaLlamada()
    expect(opciones.customClass.cancelButton).toContain("--neutro")
    expect(opciones.customClass.denyButton).toContain("--neutro")
    expect(opciones).not.toHaveProperty("confirmButtonColor")
    expect(opciones).not.toHaveProperty("cancelButtonColor")
    expect(opciones).not.toHaveProperty("denyButtonColor")
  })

  test("conserva las clases propias que pase la pantalla", async () => {
    await Swal.fire({ title: "x", customClass: { popup: "mi-popup", confirmButton: "mio" } })
    expect(ultimaLlamada().customClass.popup).toBe("ns-alerta mi-popup")
    expect(ultimaLlamada().customClass.confirmButton).toBe("ns-alerta-btn ns-alerta-btn--primario mio")
  })

  test("la forma corta fire(título, texto, icono) sigue funcionando", async () => {
    await Swal.fire("Listo", "Se guardó", "success")
    expect(ultimaLlamada()).toMatchObject({ title: "Listo", html: "Se guardó", icon: "success" })
  })

  test("aplicar el tema dos veces no envuelve fire otra vez", async () => {
    aplicarTemaAlertas()
    fireOriginal.mockClear()
    await Swal.fire({ title: "x" })
    expect(fireOriginal).toHaveBeenCalledTimes(1)
  })
})
