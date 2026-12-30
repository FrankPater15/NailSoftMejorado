// Los nombres que no son texto se rechazan con mensaje en lugar de lanzar TypeError
jest.mock("../modules/categoriaproducto", () => ({}))
jest.mock("../modules/producto", () => ({}))
jest.mock("../modules/insumo", () => ({}))
jest.mock("../modules/bajaproducto", () => ({}))

const { validarNombreCategoria, validarDescripcion } = require("../controllers/categoriaProducto")
const { validarNombreProducto } = require("../controllers/productos")
const { validarNombreInsumo } = require("../controllers/insumo")

const raros = [123, {}, ["a"], true]

test.each(raros)("categoría: %p no lanza error y es inválido", (v) => {
  expect(validarNombreCategoria(v).valido).toBe(false)
})
test.each(raros)("producto: %p no lanza error y devuelve mensaje", (v) => {
  expect(typeof validarNombreProducto(v)).toBe("string")
})
test.each(raros)("insumo: %p no lanza error y devuelve mensaje", (v) => {
  expect(typeof validarNombreInsumo(v)).toBe("string")
})
test("descripción de categoría que no es texto es inválida", () => {
  expect(validarDescripcion(42).valido).toBe(false)
  expect(validarDescripcion(undefined).valido).toBe(true)
  expect(validarDescripcion("Esmaltes y acabados").valido).toBe(true)
})
test("nombres de texto válidos siguen aceptándose", () => {
  expect(validarNombreCategoria("Esmaltes").valido).toBe(true)
  expect(validarNombreProducto("Lima Ñandú")).toBeNull()
  expect(validarNombreInsumo("Acetona 500ml")).toBeNull()
})
