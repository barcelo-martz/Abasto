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
  aproximada: false,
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

describe("API de supervisión", () => {
  const farmaciaId = "00000000-0000-0000-0000-0000000000f1";
  const productoId = "00000000-0000-0000-0000-000000000001";

  it("lee el stock del municipio sin indicar cuál", async () => {
    let ruta = "";
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (input) => {
          ruta = new URL(String(input)).pathname;
          return Response.json({
            municipio: "Centro Habana",
            farmacias: [{ id: farmaciaId, codigo: "F-003", nombre: "Farmacia", estado: "ACTIVA" }],
            productos: [
              {
                id: productoId,
                codigo: "MED-0003",
                nombre: "Amoxicilina",
                concentracion: null,
                categoria: "Antibióticos",
                unidadInventario: "CAPSULA",
              },
            ],
            existencias: [
              {
                farmaciaId,
                productoId,
                cantidad: 4,
                cantidadVencida: 0,
                minimo: 10,
                maximo: null,
                estadoDisponibilidad: "BAJO_STOCK",
                nivelConfianza: "VERIFICADA",
                ultimaActualizacionEn: "2026-12-01T15:00:00Z",
              },
            ],
          });
        },
      }),
    );

    const stock = await api.supervision.stock();

    expect(ruta).toBe("/api/panel/municipal-stock");
    expect(stock.existencias[0]?.estadoDisponibilidad).toBe("BAJO_STOCK");
  });

  it("ajusta los límites de un producto en una farmacia", async () => {
    let peticion: [unknown, RequestInit | undefined] | undefined;
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (url, init) => {
          peticion = [url, init];
          return Response.json({
            farmaciaId,
            productoId,
            cantidad: 4,
            cantidadVencida: 0,
            minimo: 3,
            maximo: null,
            estadoDisponibilidad: "DISPONIBLE",
            nivelConfianza: "VERIFICADA",
            ultimaActualizacionEn: "2026-12-01T15:00:00Z",
          });
        },
      }),
    );

    const existencia = await api.supervision.ajustarLimites(farmaciaId, productoId, {
      minimo: 3,
      maximo: null,
    });

    expect(peticion?.[0]).toBe(
      `http://api/api/panel/municipal-stock/${farmaciaId}/products/${productoId}/limits`,
    );
    expect(peticion?.[1]).toMatchObject({ method: "PUT", body: '{"minimo":3,"maximo":null}' });
    expect(existencia.estadoDisponibilidad).toBe("DISPONIBLE");
  });

  it("lista las alertas de ruptura y las marca como vistas", async () => {
    const peticiones: [unknown, string | undefined, unknown][] = [];
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (url, init) => {
          peticiones.push([url, init?.method, init?.body]);
          if (init?.method === "POST") return new Response(null, { status: 204 });
          return Response.json([
            {
              id: productoId,
              farmaciaId,
              farmacia: "Farmacia Vedado",
              productoId,
              producto: "Amoxicilina",
              concentracion: null,
              unidadInventario: "CAPSULA",
              tipo: "MINIMO_ALCANZADO",
              vista: false,
              disponible: 4,
              minimo: 10,
              creadaEn: "2026-12-01T15:00:00.123456Z",
            },
          ]);
        },
      }),
    );

    const [alerta] = await api.supervision.alertas();
    await api.supervision.marcarAlertasVistas({ ids: [productoId] });

    expect(alerta?.tipo).toBe("MINIMO_ALCANZADO");
    expect(peticiones).toEqual([
      ["http://api/api/panel/alerts", "GET", undefined],
      ["http://api/api/panel/alerts/seen", "POST", JSON.stringify({ ids: [productoId] })],
    ]);
  });
});

describe("API de existencias", () => {
  const farmaciaId = "00000000-0000-0000-0000-0000000000f1";
  const farmacia = { tipo: "farmacia", id: farmaciaId } as const;
  const renglon = {
    id: "00000000-0000-0000-0000-000000000011",
    productoId: "00000000-0000-0000-0000-000000000001",
    codigo: "MED-0003",
    nombre: "Amoxicilina",
    tipo: "MEDICAMENTO",
    categoria: "Antibióticos",
    formaFarmaceutica: "CAPSULA",
    concentracion: "500 mg",
    presentacion: null,
    unidadInventario: "CAPSULA",
    requiereReceta: true,
    cantidad: 4,
    cantidadVencida: 0,
    precioUnitario: 5,
    montoTotal: 20,
    minimo: 10,
    maximo: null,
    estadoDisponibilidad: "BAJO_STOCK",
    nivelConfianza: "VERIFICADA",
    ultimaActualizacionEn: "2026-12-01T15:00:00Z",
    ubicacion: "Estante A-01",
    lotes: [
      {
        id: "00000000-0000-0000-0000-000000000021",
        codigo: "L1",
        fechaVencimiento: "2027-12-01",
        cantidad: 4,
        vencido: false,
      },
    ],
  };

  function preparar(respuesta: unknown) {
    const peticiones: { url: URL; metodo?: string; cuerpo: unknown }[] = [];
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (input, init) => {
          peticiones.push({
            url: new URL(String(input)),
            metodo: init?.method,
            cuerpo: init?.body ? JSON.parse(String(init.body)) : undefined,
          });
          return new Response(JSON.stringify(respuesta), {
            headers: { "Content-Type": "application/json" },
          });
        },
      }),
    );
    return { api, peticiones };
  }

  it("lee el inventario con sus lotes", async () => {
    const { api, peticiones } = preparar([renglon]);

    const inventario = await api.existencias.listar(farmacia);

    expect(inventario[0]?.lotes[0]?.fechaVencimiento).toBe("2027-12-01");
    expect(peticiones[0]?.url.pathname).toBe(`/api/panel/pharmacy/${farmaciaId}/inventory`);
  });

  it("lee el inventario de un almacén en su propia ruta", async () => {
    const { api, peticiones } = preparar([renglon]);
    const id = "00000000-0000-0000-0000-0000000000a1";

    const inventario = await api.existencias.listar({ tipo: "almacen", id });

    expect(inventario[0]?.montoTotal).toBe(20);
    expect(peticiones[0]?.url.pathname).toBe(`/api/panel/warehouse/${id}/inventory`);
  });

  it("registra y confirma una distribución", async () => {
    const id = "00000000-0000-0000-0000-0000000000d1";
    const lineaId = "00000000-0000-0000-0000-0000000000d2";
    const { api, peticiones } = preparar({
      id,
      codigo: "D-000001",
      estado: "EN_TRANSITO",
      almacen: "Almacén Central",
      farmaciaId,
      farmacia: "Farmacia Línea",
      montoTotal: 20,
      registradaPor: "Carlos Rivera",
      registradaEn: "2026-12-01T15:00:00Z",
      confirmadaPor: null,
      cerradaEn: null,
      observaciones: null,
      notaCierre: null,
      lineas: [
        {
          id: lineaId,
          productoId: renglon.productoId,
          codigo: "MED-0003",
          nombre: "Amoxicilina",
          concentracion: "500 mg",
          unidadInventario: "CAPSULA",
          lote: "L-1",
          fechaVencimiento: "2027-12-01",
          cantidadEnviada: 4,
          cantidadRecibida: null,
          precioUnitario: 5,
          montoTotal: 20,
          precioFarmacia: null,
        },
      ],
    });

    await api.distribuciones.registrar({
      idCliente: id,
      farmaciaId,
      lineas: [{ productoId: renglon.productoId, cantidad: 4 }],
    });
    await api.distribuciones.confirmar(id, { lineas: [{ lineaId, cantidadRecibida: 4 }] });

    expect(peticiones.map(({ metodo, url }) => `${metodo} ${url.pathname}`)).toEqual([
      "POST /api/panel/distributions",
      `POST /api/panel/distributions/${id}/confirm`,
    ]);
  });

  it("filtra el historial y omite los filtros vacíos", async () => {
    const { api, peticiones } = preparar({
      items: [],
      total: 0,
      pagina: 1,
      tamanoPagina: 20,
      totalPaginas: 0,
    });

    await api.existencias.movimientos(farmacia, {
      tipo: "SALIDA_DISPENSACION",
      inventarioId: undefined,
    });

    expect(peticiones[0]?.url.search).toBe("?tipo=SALIDA_DISPENSACION");
  });

  it("registra un movimiento con el identificador del cliente", async () => {
    const { api, peticiones } = preparar(renglon);

    await api.existencias.registrarMovimiento(farmacia, {
      idCliente: "00000000-0000-0000-0000-0000000000aa",
      productoId: renglon.productoId,
      tipo: "SALIDA_DISPENSACION",
      cantidad: 8,
      loteId: renglon.lotes[0]?.id,
    });

    expect(peticiones[0]?.metodo).toBe("POST");
    expect(peticiones[0]?.url.pathname).toMatch(/\/inventory\/movements$/);
    expect(peticiones[0]?.cuerpo).toMatchObject({
      idCliente: "00000000-0000-0000-0000-0000000000aa",
      cantidad: 8,
    });
  });
});

describe("API de traslados", () => {
  const id = "00000000-0000-0000-0000-0000000000a1";
  const traslado = {
    id,
    codigo: "T-000001",
    estado: "EN_TRANSITO",
    farmaciaOrigenId: "00000000-0000-0000-0000-0000000000f1",
    farmaciaOrigen: "Farmacia Vedado",
    farmaciaDestinoId: "00000000-0000-0000-0000-0000000000f2",
    farmaciaDestino: "Farmacia Línea",
    productoId: "00000000-0000-0000-0000-000000000001",
    producto: "Amoxicilina",
    concentracion: "500 mg",
    unidadInventario: "CAPSULA",
    cantidadSolicitada: 20,
    cantidadAprobada: 15,
    motivo: "Se agotó",
    comentarioResolucion: null,
    solicitadoPor: "Ana Pérez",
    solicitadoEn: "2026-12-01T15:00:00.123456Z",
    resueltoEn: "2026-12-01T16:00:00Z",
    disponibleOrigen: null,
  };

  it("aprueba un traslado y lee el resultado", async () => {
    let peticion: [unknown, RequestInit | undefined] | undefined;
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (url, init) => {
          peticion = [url, init];
          return Response.json(traslado);
        },
      }),
    );

    const aprobado = await api.traslados.aprobar(id, { cantidad: 15, comentario: null });

    expect(peticion?.[0]).toBe(`http://api/api/panel/transfers/${id}/approve`);
    expect(peticion?.[1]).toMatchObject({
      method: "POST",
      body: '{"cantidad":15,"comentario":null}',
    });
    expect(aprobado.cantidadAprobada).toBe(15);
  });

  it("pide las farmacias que tienen un producto", async () => {
    let ruta: unknown;
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (url) => {
          ruta = url;
          return Response.json([
            {
              farmaciaId: traslado.farmaciaOrigenId,
              nombre: "Vedado",
              direccion: "Calle 23",
              disponible: 40,
            },
          ]);
        },
      }),
    );

    const [origen] = await api.traslados.origenes(traslado.productoId);

    expect(ruta).toBe(`http://api/api/panel/transfers/sources?productoId=${traslado.productoId}`);
    expect(origen?.disponible).toBe(40);
  });
});

describe("API de contacto", () => {
  it("envía un mensaje y lee la bandeja del administrador", async () => {
    const peticiones: [unknown, string | undefined][] = [];
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (url, init) => {
          peticiones.push([url, init?.method]);
          if (init?.method === "POST") return new Response(null, { status: 204 });
          return Response.json({
            items: [
              {
                id: "00000000-0000-0000-0000-0000000000c1",
                nombre: "Elena Ruiz",
                contacto: "+53 5 123 4567",
                asunto: "Dato incorrecto",
                mensaje: "La farmacia está cerrada.",
                estado: "NUEVO",
                registrado: false,
                recibidoEn: "2026-12-01T15:00:00.123456Z",
                respuesta: null,
                respondidoPor: null,
                respondidoEn: null,
              },
            ],
            total: 1,
            pagina: 1,
            tamanoPagina: 20,
            totalPaginas: 1,
          });
        },
      }),
    );

    await api.contacto.enviar({
      nombre: "Elena Ruiz",
      contacto: "+53 5 123 4567",
      asunto: "Dato incorrecto",
      mensaje: "La farmacia está cerrada.",
    });
    const bandeja = await api.admin.mensajes({ estado: "NUEVO" });

    expect(peticiones).toEqual([
      ["http://api/api/contact", "POST"],
      ["http://api/api/admin/messages?estado=NUEVO", "GET"],
    ]);
    expect(bandeja.items[0]?.estado).toBe("NUEVO");
  });
});

describe("API de parámetros", () => {
  it("guarda solo los parámetros que cambian", async () => {
    let peticion: [unknown, RequestInit | undefined] | undefined;
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (url, init) => {
          peticion = [url, init];
          return Response.json([
            {
              clave: "confianza.horasDesactualizada",
              grupo: "Confianza del dato",
              etiqueta: "Dato desactualizado después de",
              ayuda: "Pasadas estas horas sin confirmar…",
              unidad: "horas",
              valor: 72,
              minimo: 2,
              maximo: 2160,
              porDefecto: 168,
              actualizadoPor: "Rosa Vidal",
              actualizadoEn: "2026-12-01T15:00:00.123456Z",
            },
          ]);
        },
      }),
    );

    const [parametro] = await api.admin.guardarParametros({
      valores: { "confianza.horasDesactualizada": 72 },
    });

    expect(peticion?.[0]).toBe("http://api/api/admin/settings");
    expect(peticion?.[1]).toMatchObject({
      method: "PUT",
      body: '{"valores":{"confianza.horasDesactualizada":72}}',
    });
    expect(parametro?.valor).toBe(72);
  });
});

describe("API de alternativas", () => {
  it("pide las alternativas de un producto en un municipio", async () => {
    let ruta: unknown;
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (url) => {
          ruta = url;
          return Response.json({
            agotado: true,
            farmaciasConExistencia: 0,
            items: [
              {
                id: "00000000-0000-0000-0000-0000000000b1",
                codigo: "MED-0009",
                nombre: "Paracetamol jarabe",
                concentracion: "120 mg por 5 ml",
                presentacion: "Frasco de 100 ml",
                formaFarmaceutica: "JARABE",
                principiosActivos: ["Paracetamol"],
                farmaciasConExistencia: 3,
                validada: false,
                motivo: null,
              },
            ],
          });
        },
      }),
    );

    const alternativas = await api.catalogo.alternativas("00000000-0000-0000-0000-000000000001", {
      municipioId: "00000000-0000-0000-0000-0000000000a1",
    });

    expect(ruta).toBe(
      "http://api/api/catalog/products/00000000-0000-0000-0000-000000000001/alternatives?municipioId=00000000-0000-0000-0000-0000000000a1",
    );
    expect(alternativas.agotado).toBe(true);
    expect(alternativas.items[0]?.formaFarmaceutica).toBe("JARABE");
  });
});

describe("API de cuenta y ciudadanos", () => {
  it("guarda el perfil y bloquea a un ciudadano", async () => {
    const peticiones: [unknown, string | undefined, unknown][] = [];
    const perfil = {
      id: "00000000-0000-0000-0000-0000000000c1",
      correo: "elena@correo.cu",
      nombres: "Elena",
      apellidos: "Ruiz",
      telefono: null,
      provinciaId: "00000000-0000-0000-0000-0000000000a1",
      provincia: "La Habana",
      municipioId: "00000000-0000-0000-0000-0000000000a2",
      municipio: "Playa",
    };
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (url, init) => {
          peticiones.push([url, init?.method, init?.body]);
          if (String(url).includes("citizens"))
            return Response.json({
              ...perfil,
              estado: "BLOQUEADO",
              registradoEn: "2026-12-01T15:00:00.123456Z",
              ultimoAccesoEn: null,
              provinciaId: undefined,
              municipioId: undefined,
            });
          return Response.json(perfil);
        },
      }),
    );

    await api.cuenta.actualizarPerfil({
      nombres: "Elena",
      apellidos: "Ruiz",
      provinciaId: perfil.provinciaId,
      municipioId: perfil.municipioId,
    });
    const bloqueado = await api.admin.cambiarEstadoCiudadano(perfil.id, {
      estado: "BLOQUEADO",
      motivo: "Abuso",
    });

    expect(peticiones.map(([url, metodo]) => [url, metodo])).toEqual([
      ["http://api/api/account/profile", "PUT"],
      [`http://api/api/admin/citizens/${perfil.id}/status`, "PUT"],
    ]);
    expect(bloqueado.estado).toBe("BLOQUEADO");
  });
});

describe("API de listas", () => {
  it("consulta la cobertura de una lista y guarda la lista", async () => {
    const peticiones: [unknown, string | undefined, unknown][] = [];
    const lista = {
      id: "00000000-0000-0000-0000-0000000000d1",
      nombre: "Mamá",
      actualizadaEn: "2026-12-01T15:00:00.123456Z",
      productos: [
        {
          productoId: "00000000-0000-0000-0000-000000000001",
          nombre: "Paracetamol",
          concentracion: "500 mg",
        },
      ],
    };
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (url, init) => {
          peticiones.push([url, init?.method, init?.body]);
          if (String(url).includes("list-availability"))
            return Response.json({ productos: [], totalFarmacias: 0, farmacias: [] });
          if (String(url).includes("route-plan"))
            return Response.json({
              productos: [],
              paradas: [
                {
                  orden: 1,
                  farmaciaId: "00000000-0000-0000-0000-0000000000f1",
                  nombre: "Farmacia 1",
                  direccion: "Calle 1",
                  municipio: "Plaza",
                  telefono: null,
                  latitud: 23.1,
                  longitud: -82.4,
                  distanciaDesdeAnteriorMetros: null,
                  segundosDesdeAnterior: null,
                  productos: [],
                  tambienTiene: [],
                },
              ],
              sinFarmacia: [],
              distanciaTotalMetros: 0,
              segundosTotal: null,
              porCalles: false,
              trazado: [],
            });
          return Response.json(lista);
        },
      }),
    );

    await api.catalogo.coberturaLista({
      productoIds: [lista.productos[0]!.productoId],
      orden: "COBERTURA",
    });
    const recorrido = await api.catalogo.recorrido({
      productoIds: [lista.productos[0]!.productoId],
    });
    const guardada = await api.cuenta.guardarLista(lista.id, {
      nombre: "Mamá",
      productoIds: [lista.productos[0]!.productoId],
    });

    expect(peticiones.map(([url, metodo]) => [url, metodo])).toEqual([
      ["http://api/api/catalog/list-availability", "POST"],
      ["http://api/api/catalog/route-plan", "POST"],
      [`http://api/api/account/lists/${lista.id}`, "PUT"],
    ]);
    expect(recorrido.paradas[0]?.distanciaDesdeAnteriorMetros).toBeNull();
    expect(guardada.productos).toHaveLength(1);
  });
});

describe("API de avisos de llegada", () => {
  it("pide, lista y cancela avisos, y lee las notificaciones del ciudadano", async () => {
    const peticiones: [string, string | undefined, unknown][] = [];
    const aviso = {
      id: "00000000-0000-0000-0000-0000000000a1",
      productoId: "00000000-0000-0000-0000-000000000001",
      nombre: "Paracetamol",
      concentracion: "500 mg",
      municipioId: null,
      municipio: null,
      activo: true,
      creadoEn: "2026-12-01T15:00:00.123456Z",
      avisadoEn: null,
    };
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (url, init) => {
          peticiones.push([String(url), init?.method, init?.body]);
          if (init?.method === "DELETE" || String(url).endsWith("/read"))
            return new Response(null, { status: 204 });
          if (String(url).endsWith("/notifications"))
            return Response.json({ sinLeer: 0, items: [] });
          return Response.json(
            String(url).endsWith("arrival-alerts") && init?.method !== "POST" ? [aviso] : aviso,
          );
        },
      }),
    );

    const creado = await api.cuenta.crearAviso({ productoId: aviso.productoId, municipioId: null });
    const avisos = await api.cuenta.avisos();
    await api.cuenta.cancelarAviso(aviso.id);
    const notificaciones = await api.cuenta.notificaciones();
    await api.cuenta.marcarNotificacionesLeidas({ ids: null });

    expect(creado.activo).toBe(true);
    expect(avisos).toHaveLength(1);
    expect(notificaciones.sinLeer).toBe(0);
    expect(peticiones.map(([url, metodo]) => [url, metodo])).toEqual([
      ["http://api/api/account/arrival-alerts", "POST"],
      ["http://api/api/account/arrival-alerts", "GET"],
      [`http://api/api/account/arrival-alerts/${aviso.id}`, "DELETE"],
      ["http://api/api/account/notifications", "GET"],
      ["http://api/api/account/notifications/read", "POST"],
    ]);
  });
});

describe("API de carga de existencias", () => {
  it("sube el archivo como formulario y lee las filas rechazadas", async () => {
    let peticion: [string, RequestInit | undefined] | undefined;
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (input, init) => {
          peticion = [String(input), init];
          return Response.json({
            importacionId: null,
            aplicada: false,
            totalFilas: 2,
            filasValidas: 1,
            sinCambios: 0,
            cambios: [
              {
                fila: 2,
                codigo: "MED-0003",
                nombre: "Amoxicilina",
                lote: "L1",
                anterior: 10,
                nueva: 7,
                loteNuevo: false,
                productoNuevo: false,
              },
            ],
            rechazadas: [{ fila: 3, codigo: "X", lote: null, causa: "Falta el número de lote." }],
          });
        },
      }),
    );
    const almacenId = "00000000-0000-0000-0000-000000000009";

    const resultado = await api.existencias.importar(
      { tipo: "almacen", id: almacenId },
      new Blob(["codigo,lote,cantidad"], { type: "text/csv" }),
      "existencias.csv",
      false,
    );

    expect(peticion?.[0]).toBe(
      `http://api/api/panel/warehouse/${almacenId}/inventory/imports?aplicar=false`,
    );
    const cuerpo = peticion?.[1]?.body;
    expect(cuerpo).toBeInstanceOf(FormData);
    expect(((cuerpo as FormData).get("archivo") as File).name).toBe("existencias.csv");
    expect(resultado.rechazadas[0]?.causa).toBe("Falta el número de lote.");
  });
});

describe("API de recetas", () => {
  it("envía la foto como formulario y lee los medicamentos", async () => {
    let peticion: [string, RequestInit | undefined] | undefined;
    const api = crearApi(
      crearClienteHttp({
        baseUrl: "http://api",
        fetchImpl: async (input, init) => {
          peticion = [String(input), init];
          return Response.json({
            proveedor: "TESSERACT",
            textoLeido: "Amoxicilina 500 mg",
            medicamentos: [
              { linea: "Amoxicilina 500 mg", confianza: 1, opciones: paginaProductos.items },
            ],
          });
        },
      }),
    );

    const lectura = await api.recetas.leer(
      new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" }),
      "receta.jpg",
    );

    expect(peticion?.[0]).toBe("http://api/api/prescriptions/read");
    expect(peticion?.[1]?.method).toBe("POST");
    expect(((peticion?.[1]?.body as FormData).get("imagen") as File).name).toBe("receta.jpg");
    expect(lectura.medicamentos[0]?.opciones[0]?.nombre).toBe("Amoxicilina");
  });
});
