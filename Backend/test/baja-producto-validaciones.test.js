// Validaciones de bajas de producto: tipos incorrectos no lanzan TypeError
jest.mock("../modules/bajaproducto", () => ({}))
jest.mock("../modules/insumo", () => ({}))

const { validarInsumo, validarObservaciones } = require("../controllers/bajaproducto")

test.each([123, {}, null, undefined, "  "])("insumo %p es inválido", (v) => {
  expect(validarInsumo(v).valido).toBe(false)
})
test("insumo con id de texto es válido", () => {
  expect(validarInsumo("64b7f0c2a1b2c3d4e5f60718").valido).toBe(true)
})
test.each([123, {}, null, undefined, ""])("observaciones %p es inválido", (v) => {
  expect(validarObservaciones(v).valido).toBe(false)
})
test("observaciones largas se rechazan y las normales se aceptan", () => {
  expect(validarObservaciones("a".repeat(301)).valido).toBe(false)
  expect(validarObservaciones("Producto vencido").valido).toBe(true)
})
