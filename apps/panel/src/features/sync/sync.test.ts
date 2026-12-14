import * as contratos from "@abasto/contracts";
import type { RenglonInventarioDto, UnidadGestion } from "@abasto/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Cambio } from "./types";

const { ApiError } = contratos;

const api = {
  listar: vi.fn(),
  registrarMovimiento: vi.fn(),
  confirmarConteo: vi.fn(),
  actualizarUbicacion: vi.fn(),
};
const comprobarServidor = vi.fn();
let usuarioId = "luisa";

vi.mock("@/lib/api", () => ({ api: { existencias: api }, comprobarServidor }));
vi.mock("@/features/auth/session", () => ({
  obtenerSesion: () => ({ usuario: { id: usuarioId } }),
}));

const datos = new Map<string, string>();
vi.stubGlobal("localStorage", {
  get length() {
    return datos.size;
  },
  key: (i: number) => [...datos.keys()][i] ?? null,
  getItem: (clave: string) => datos.get(clave) ?? null,
  setItem: (clave: string, valor: string) => void datos.set(clave, valor),
  removeItem: (clave: string) => void datos.delete(clave),
});
vi.stubGlobal("navigator", { onLine: true });

const unidad: UnidadGestion = { tipo: "farmacia", id: "f1" };
const textos = { titulo: "Dipirona", detalle: "Dispensación" };
const sinRed = () => new ApiError(0, { title: "Sin conexión" }, "red");

const renglon = (cambios: Partial<RenglonInventarioDto> = {}): RenglonInventarioDto => ({
  id: "i1",
  productoId: "p1",
  codigo: "DIP",
  nombre: "Dipirona",
  tipo: "MEDICAMENTO",
  categoria: "Analgésicos",
  formaFarmaceutica: "TABLETA",
  concentracion: "300 mg",
  presentacion: null,
  unidadInventario: "TABLETA",
  requiereReceta: false,
  cantidad: 100,
  cantidadVencida: 0,
  precioUnitario: 2,
  montoTotal: 200,
  minimo: 50,
  maximo: 200,
  estadoDisponibilidad: "DISPONIBLE",
  nivelConfianza: "VERIFICADA",
  ultimaActualizacionEn: "2026-12-01T10:00:00Z",
  ubicacion: null,
  lotes: [{ id: "l1", codigo: "A", fechaVencimiento: "2099-01-01", cantidad: 100, vencido: false }],
  ...cambios,
});

const salida = (cantidad: number, loteId = "l1", idCliente = crypto.randomUUID()): Cambio => ({
  tipo: "movimiento",
  datos: { idCliente, productoId: "p1", tipo: "SALIDA_DISPENSACION", cantidad, loteId },
});
const entrada = (cantidad: number, codigoLote: string): Cambio => ({
  tipo: "movimiento",
  datos: {
    idCliente: crypto.randomUUID(),
    productoId: "p1",
    tipo: "ENTRADA_DISTRIBUCION",
    cantidad,
    codigoLote,
    fechaVencimiento: "2098-01-01",
  },
});

/** Módulos recién cargados, como al abrir el navegador: solo sobrevive lo guardado. */
async function abrir() {
  vi.resetModules();
  // El mismo ApiError en todas partes: se reconoce con instanceof
  vi.doMock("@abasto/contracts", () => contratos);
  const [conexion, almacen, sincronizador] = await Promise.all([
    import("./connection"),
    import("./store"),
    import("./synchronizer"),
  ]);
  return { ...conexion, ...almacen, ...sincronizador };
}

beforeEach(() => {
  datos.clear();
  usuarioId = "luisa";
  for (const simulada of [...Object.values(api), comprobarServidor]) simulada.mockReset();
  comprobarServidor.mockResolvedValue({ status: "ok" });
});

describe("registrar", () => {
  it("con conexión envía el cambio y no deja nada en la cola", async () => {
    const panel = await abrir();
    panel.guardarInventario(unidad, [renglon()]);
    api.registrarMovimiento.mockResolvedValue(renglon({ cantidad: 90 }));

    const { pendiente } = await panel.registrar(unidad, salida(10), textos);

    expect(pendiente).toBe(false);
    expect(panel.leerOperaciones()).toEqual([]);
    expect(panel.leerInventario(unidad)?.[0]?.cantidad).toBe(90);
    // La hora es la del servidor: el reloj del dispositivo solo cuenta en lo que se envía tarde
    expect(api.registrarMovimiento.mock.calls[0]?.[1].registradoEn).toBeUndefined();
  });

  it("si la red falla a mitad, guarda el cambio con el mismo identificador", async () => {
    const panel = await abrir();
    panel.guardarInventario(unidad, [renglon()]);
    api.registrarMovimiento.mockRejectedValueOnce(sinRed());

    const { pendiente, renglones } = await panel.registrar(
      unidad,
      salida(60, "l1", "op-1"),
      textos,
    );

    expect(pendiente).toBe(true);
    expect(renglones[0]).toMatchObject({ cantidad: 40, estadoDisponibilidad: "BAJO_STOCK" });
    expect(panel.hayConexion()).toBe(false);

    api.registrarMovimiento.mockResolvedValue(renglon({ cantidad: 40 }));
    await panel.revisarConexion();
    expect(api.registrarMovimiento.mock.calls.map(([, { idCliente }]) => idCliente)).toEqual([
      "op-1",
      "op-1",
    ]);
    expect(panel.leerOperaciones()).toEqual([]);
  });

  it("un rechazo del servidor se muestra en el momento y no se guarda", async () => {
    const panel = await abrir();
    api.registrarMovimiento.mockRejectedValue(new ApiError(400, { detail: "Solo quedan 5." }));

    await expect(panel.registrar(unidad, salida(10), textos)).rejects.toThrow("Solo quedan 5.");
    expect(panel.leerOperaciones()).toEqual([]);
  });

  it("con la sesión vencida no se pierde: espera a que la cuenta entre de nuevo", async () => {
    const panel = await abrir();
    api.registrarMovimiento.mockRejectedValue(new ApiError(401));

    expect((await panel.registrar(unidad, salida(10), textos)).pendiente).toBe(true);
    expect(panel.estadoEnvio().sesionVencida).toBe(true);
    expect(panel.leerOperaciones()).toHaveLength(1);
  });

  it("si el dispositivo no puede guardar, no dice que quedó guardado", async () => {
    const panel = await abrir();
    panel.informarConexion(false);
    const guardar = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    await expect(panel.registrar(unidad, salida(10), textos)).rejects.toThrow(/no tiene espacio/);
    guardar.mockRestore();
  });
});

describe("sincronizar", () => {
  it("lo guardado sobrevive a cerrar el navegador y se envía en orden con su hora", async () => {
    const antes = await abrir();
    antes.guardarInventario(unidad, [renglon()]);
    antes.informarConexion(false);
    for (const cantidad of [1, 2, 3]) await antes.registrar(unidad, salida(cantidad), textos);
    const horas = antes.leerOperaciones().map(({ registradaEn }) => registradaEn);
    expect(api.registrarMovimiento).not.toHaveBeenCalled();

    const despues = await abrir();
    expect(despues.leerOperaciones()).toHaveLength(3);
    expect(
      despues.conPendientes(despues.leerInventario(unidad)!, despues.leerOperaciones())[0],
    ).toMatchObject({ cantidad: 94 });

    api.registrarMovimiento.mockResolvedValue(renglon());
    await despues.sincronizar();

    const enviados = api.registrarMovimiento.mock.calls.map(([, envio]) => envio);
    expect(enviados.map(({ cantidad }) => cantidad)).toEqual([1, 2, 3]);
    expect(enviados.map(({ registradoEn }) => registradoEn)).toEqual(horas);
    expect(datos.size).toBe(1);
  });

  it("si la conexión vuelve a caer, conserva lo que falta", async () => {
    const panel = await abrir();
    panel.informarConexion(false);
    for (const cantidad of [1, 2]) await panel.registrar(unidad, salida(cantidad), textos);

    api.registrarMovimiento.mockResolvedValueOnce(renglon()).mockRejectedValueOnce(sinRed());
    await panel.revisarConexion();

    expect(panel.leerOperaciones()).toHaveLength(1);
    expect(panel.leerOperaciones()[0]?.rechazo).toBeUndefined();
    expect(panel.hayConexion()).toBe(false);
  });

  it("lo que el servidor rechaza queda con su motivo y no frena a los demás", async () => {
    const panel = await abrir();
    panel.guardarInventario(unidad, [renglon()]);
    panel.informarConexion(false);
    for (const cantidad of [80, 5]) await panel.registrar(unidad, salida(cantidad), textos);

    api.registrarMovimiento
      .mockRejectedValueOnce(new ApiError(400, { errors: { cantidad: ["Solo quedan 20."] } }))
      .mockResolvedValueOnce(renglon({ cantidad: 15 }));
    await panel.revisarConexion();

    const [rechazada, ...otras] = panel.leerOperaciones();
    expect(otras).toEqual([]);
    expect(rechazada?.rechazo).toBe("Solo quedan 20.");

    // No se reenvía sola, solo si alguien lo decide
    await panel.sincronizar();
    expect(api.registrarMovimiento).toHaveBeenCalledTimes(2);
    api.registrarMovimiento.mockResolvedValue(renglon());
    await panel.reintentar(rechazada!);
    expect(panel.leerOperaciones()).toEqual([]);
  });

  it("cada cuenta envía solo lo suyo", async () => {
    const panel = await abrir();
    panel.informarConexion(false);
    await panel.registrar(unidad, salida(1), textos);

    usuarioId = "pedro";
    await panel.revisarConexion();
    expect(api.registrarMovimiento).not.toHaveBeenCalled();
    expect(panel.leerOperaciones()).toHaveLength(1);
  });

  it("varias llamadas a la vez no duplican el envío", async () => {
    const panel = await abrir();
    panel.informarConexion(false);
    await panel.registrar(unidad, salida(1), textos);
    api.registrarMovimiento.mockResolvedValue(renglon());

    await Promise.all([panel.sincronizar(), panel.sincronizar(), panel.revisarConexion()]);
    expect(api.registrarMovimiento).toHaveBeenCalledTimes(1);
  });

  it("un lote que entró sin conexión se puede mover antes de enviarlo", async () => {
    const panel = await abrir();
    panel.guardarInventario(unidad, [renglon()]);
    panel.informarConexion(false);
    const { renglones } = await panel.registrar(unidad, entrada(30, " n-7 "), textos);
    const nuevo = renglones[0]!.lotes[0]!;
    expect(nuevo).toMatchObject({ codigo: "N-7", cantidad: 30 });

    const tras = await panel.registrar(unidad, salida(10, nuevo.id), textos);
    expect(tras.renglones[0]).toMatchObject({ cantidad: 120 });

    const conLote = renglon({
      lotes: [
        { id: "real", codigo: "N-7", fechaVencimiento: "2098-01-01", cantidad: 30, vencido: false },
      ],
    });
    api.registrarMovimiento.mockResolvedValue(conLote);
    api.listar.mockResolvedValue([conLote]);
    await panel.revisarConexion();
    expect(api.registrarMovimiento.mock.calls[1]?.[1]).toMatchObject({ loteId: "real" });
    expect(panel.leerOperaciones()).toEqual([]);
  });
});

describe("inventario sin conexión", () => {
  it("el conteo y la ubicación se ven aplicados antes de enviarse", async () => {
    const panel = await abrir();
    panel.guardarInventario(unidad, [renglon(), renglon({ id: "i2", productoId: "p2" })]);
    panel.informarConexion(false);
    await panel.registrar(
      unidad,
      {
        tipo: "conteo",
        datos: {
          idCliente: "c1",
          motivo: "Cambio de guardia",
          renglones: [
            { inventarioId: "i1", lotes: [{ loteId: "l1", cantidadSistema: 100, cantidad: 0 }] },
          ],
        },
      },
      textos,
    );
    await panel.registrar(
      unidad,
      { tipo: "ubicacion", inventarioId: "i2", ubicacion: "Estante B" },
      textos,
    );

    const visto = panel.conPendientes(panel.leerInventario(unidad)!, panel.leerOperaciones());
    expect(visto[0]).toMatchObject({ cantidad: 0, lotes: [], estadoDisponibilidad: "AGOTADO" });
    expect(visto[1]).toMatchObject({ cantidad: 100, ubicacion: "Estante B" });
  });

  it("repite la consulta si un cambio se confirmó mientras llegaba", async () => {
    const panel = await abrir();
    panel.guardarInventario(unidad, [renglon()]);
    api.registrarMovimiento.mockResolvedValue(renglon({ cantidad: 90 }));
    api.listar
      .mockImplementationOnce(async () => {
        await panel.registrar(unidad, salida(10), textos);
        return [renglon()];
      })
      .mockResolvedValueOnce([renglon({ cantidad: 90 })]);

    await panel.cargarInventario(unidad);
    expect(panel.leerInventario(unidad)?.[0]?.cantidad).toBe(90);
  });

  it("al salir se borra el inventario, pero no los cambios sin enviar", async () => {
    const panel = await abrir();
    panel.guardarInventario(unidad, [renglon()]);
    panel.informarConexion(false);
    await panel.registrar(unidad, salida(1), textos);

    panel.olvidarInventarios();
    expect(panel.leerInventario(unidad)).toBeNull();
    expect((await abrir()).leerOperaciones()).toHaveLength(1);
  });
});
