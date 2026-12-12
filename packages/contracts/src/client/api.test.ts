import { describe, expect, it } from "vitest";
import { crearApi } from "./api";
import { crearClienteHttp } from "./http";

const paginaProductos = {
  items: [
    {
      id: "00000000-0000-0000-0000-000000000001",
      codigo: "MED-0003",
      nombre: "Amoxicilina",
      nombreComercial: null,
      tipo: "MEDICAMENTO",
      categoria: "Antibióticos",
      formaFarmaceutica: "CAPSULA",
      viaAdministracion: "ORAL",
      concentracion: "500 mg",
      presentacion: "Blíster de 10 cápsulas",
      unidadInventario: "CAPSULA",
      requiereReceta: true,
      principiosActivos: ["Amoxicilina"],
      farmaciasConExistencia: 3,
    },
  ],
  total: 1,
  pagina: 1,
  tamanoPagina: 20,
  totalPaginas: 1,
};

describe("API de catálogo", () => {
  it("consulta farmacias con filtros territoriales y estado", async () => {
    let url = "";
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (input) => {
          url = String(input);
          return new Response(
            JSON.stringify({
              items: [],
              total: 0,
              pagina: 1,
              tamanoPagina: 10,
              totalPaginas: 0,
            }),
            { headers: { "Content-Type": "application/json" } },
          );
        },
      }),
    );

    await api.catalogo.buscarFarmacias({
      consulta: "23 y L",
      provinciaId: "00000000-0000-0000-0000-000000000001",
      municipioId: "00000000-0000-0000-0000-000000000002",
      tipoPropiedad: "ESTATAL",
      estado: "ACTIVA",
      abiertaAhora: true,
      pagina: 2,
      tamanoPagina: 10,
    });

    const requestUrl = new URL(url);
    expect(requestUrl.pathname).toBe("/api/catalog/pharmacies");
    expect(requestUrl.searchParams.get("q")).toBe("23 y L");
    expect(requestUrl.searchParams.get("provinciaId")).toBe("00000000-0000-0000-0000-000000000001");
    expect(requestUrl.searchParams.get("municipioId")).toBe("00000000-0000-0000-0000-000000000002");
    expect(requestUrl.searchParams.get("tipoPropiedad")).toBe("ESTATAL");
    expect(requestUrl.searchParams.get("estado")).toBe("ACTIVA");
    expect(requestUrl.searchParams.get("abiertaAhora")).toBe("true");
    expect(requestUrl.searchParams.get("pagina")).toBe("2");
  });

  it("consulta los productos con filtros paginados y valida la respuesta", async () => {
    let url = "";
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (input) => {
          url = String(input);
          return new Response(JSON.stringify(paginaProductos), {
            headers: { "Content-Type": "application/json" },
          });
        },
      }),
    );

    const pagina = await api.catalogo.buscarProductos({
      consulta: "Amoxicilina 500 mg",
      tipo: "MEDICAMENTO",
      pagina: 2,
      tamanoPagina: 20,
    });

    const requestUrl = new URL(url);
    expect(requestUrl.pathname).toBe("/api/catalog/products");
    expect(requestUrl.searchParams.get("q")).toBe("Amoxicilina 500 mg");
    expect(requestUrl.searchParams.get("tipo")).toBe("MEDICAMENTO");
    expect(requestUrl.searchParams.get("pagina")).toBe("2");
    expect(pagina.items[0]?.codigo).toBe("MED-0003");
  });

  it("consulta disponibilidad filtrada por territorio y ubicación", async () => {
    let url = "";
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (input) => {
          url = String(input);
          return new Response(
            JSON.stringify({
              items: [],
              total: 0,
              pagina: 1,
              tamanoPagina: 3,
              totalPaginas: 0,
            }),
            { headers: { "Content-Type": "application/json" } },
          );
        },
      }),
    );

    await api.catalogo.disponibilidadPorFarmacia("00000000-0000-0000-0000-000000000001", {
      municipioId: "00000000-0000-0000-0000-000000000002",
      latitud: 23.1385,
      longitud: -82.3995,
      soloStockVerificado: true,
      abiertaAhora: true,
      tipoPropiedad: "ESTATAL",
      pagina: 1,
      tamanoPagina: 3,
    });

    const requestUrl = new URL(url);
    expect(requestUrl.pathname).toBe(
      "/api/catalog/products/00000000-0000-0000-0000-000000000001/availability",
    );
    expect(requestUrl.searchParams.get("municipioId")).toBe("00000000-0000-0000-0000-000000000002");
    expect(requestUrl.searchParams.get("latitud")).toBe("23.1385");
    expect(requestUrl.searchParams.get("longitud")).toBe("-82.3995");
    expect(requestUrl.searchParams.get("soloStockVerificado")).toBe("true");
    expect(requestUrl.searchParams.get("abiertaAhora")).toBe("true");
    expect(requestUrl.searchParams.get("tipoPropiedad")).toBe("ESTATAL");
  });
});

describe("API de administración", () => {
  it("consulta el panel, el directorio, una ficha y las asignaciones con sus contratos", async () => {
    const id = "00000000-0000-0000-0000-000000000001";
    const rutas: string[] = [];
    const usuario = {
      id,
      correo: "ana@example.cu",
      nombres: "Ana",
      apellidos: "Pérez",
      rol: "ADMINISTRADOR",
      estado: "ACTIVO",
      farmaciaId: null,
      almacenId: null,
      municipioId: null,
      farmaciaNombre: null,
      almacenNombre: null,
      municipioNombre: null,
      telefono: null,
      carnetIdentidad: null,
      provinciaId: null,
      direccion: null,
      ultimoAccesoEn: null,
    };
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (input) => {
          const ruta = new URL(String(input)).pathname;
          rutas.push(ruta);
          const respuesta =
            ruta === "/api/admin/dashboard"
              ? {
                  usuariosPanel: 1,
                  usuariosActivos: 1,
                  usuariosPendientes: 0,
                  usuariosBloqueados: 0,
                  farmaciasActivas: 2,
                  farmaciasTotal: 3,
                  productosActivos: 4,
                  auditoriaReciente: [],
                }
              : ruta.endsWith("/options")
                ? { farmacias: [], almacenes: [], municipios: [] }
                : ruta.endsWith("/users")
                  ? [usuario]
                  : usuario;
          return new Response(JSON.stringify(respuesta), {
            headers: { "Content-Type": "application/json" },
          });
        },
      }),
    );

    expect((await api.admin.dashboard()).usuariosPanel).toBe(1);
    expect((await api.admin.listarUsuarios())[0]?.id).toBe(id);
    expect((await api.admin.obtenerUsuario(id)).correo).toBe("ana@example.cu");
    expect((await api.admin.opcionesUsuarios()).municipios).toEqual([]);
    expect(rutas).toEqual([
      "/api/admin/dashboard",
      "/api/admin/users",
      `/api/admin/users/${id}`,
      "/api/admin/users/options",
    ]);
  });

  it("solicita la eliminación de una cuenta por DELETE", async () => {
    let method = "";
    let ruta = "";
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (input, init) => {
          method = init?.method ?? "";
          ruta = new URL(String(input)).pathname;
          return new Response(null, { status: 204 });
        },
      }),
    );

    await api.admin.eliminarUsuario("00000000-0000-0000-0000-000000000001");

    expect(method).toBe("DELETE");
    expect(ruta).toBe("/api/admin/users/00000000-0000-0000-0000-000000000001");
  });
});
