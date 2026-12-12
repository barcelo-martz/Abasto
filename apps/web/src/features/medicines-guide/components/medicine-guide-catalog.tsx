"use client";

import { api } from "@/lib/api";
import type { ProductoResumenDto } from "@abasto/contracts";
import { Alert, FilterChip, Icon, Select } from "@abasto/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { MedicalDisclaimer } from "./medical-disclaimer";
import { MedicineAlphabetFilter } from "./medicine-alphabet-filter";
import { MedicineCatalogGrid } from "./medicine-catalog-grid";
import { MedicineCatalogHero, type RegimenFiltro } from "./medicine-catalog-hero";
import { MedicineCategoryCarousel } from "./medicine-category-carousel";

type Orden = "alfabetico" | "disponibilidad";
type DisponibilidadFiltro = "todas" | "con-existencia" | "sin-existencia";
const TAMANO_PAGINA = 100;
const EMPTY_MEDICINES: ProductoResumenDto[] = [];

export function MedicineGuideCatalog({ initialQuery = "" }: { initialQuery?: string }) {
  const [consulta, setConsulta] = useState(initialQuery);
  const [consultaAplicada, setConsultaAplicada] = useState(initialQuery.trim());
  const [regimen, setRegimen] = useState<RegimenFiltro>("todos");
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<string | null>(null);
  const [letraSeleccionada, setLetraSeleccionada] = useState<string | null>(null);
  const [disponibilidad, setDisponibilidad] = useState<DisponibilidadFiltro>("todas");
  const [orden, setOrden] = useState<Orden>("alfabetico");
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setConsultaAplicada(consulta.trim());
      setPagina(1);
      setCategoriaSeleccionada(null);
      setLetraSeleccionada(null);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [consulta]);

  const medicinesQuery = useQuery({
    queryKey: ["catalogo", "guia-medicamentos", consultaAplicada, pagina],
    queryFn: ({ signal }) =>
      api.catalogo.buscarProductos(
        {
          consulta: consultaAplicada || undefined,
          tipo: "MEDICAMENTO",
          pagina,
          tamanoPagina: TAMANO_PAGINA,
        },
        { signal },
      ),
  });
  const medicines = medicinesQuery.data?.items ?? EMPTY_MEDICINES;

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const medicine of medicines) {
      counts.set(medicine.categoria, (counts.get(medicine.categoria) ?? 0) + 1);
    }
    return [...counts].map(([name, count]) => ({ name, count }));
  }, [medicines]);

  const availableLetters = useMemo(
    () => [...new Set(medicines.map((medicine) => firstLetter(medicine.nombre)))].sort(),
    [medicines],
  );

  const visibleMedicines = useMemo(() => {
    const filtered = medicines.filter((medicine) => {
      if (categoriaSeleccionada && medicine.categoria !== categoriaSeleccionada) return false;
      if (letraSeleccionada && firstLetter(medicine.nombre) !== letraSeleccionada) return false;
      if (regimen === "receta" && !medicine.requiereReceta) return false;
      if (regimen === "libre" && medicine.requiereReceta) return false;
      if (disponibilidad === "con-existencia" && medicine.farmaciasConExistencia === 0)
        return false;
      if (disponibilidad === "sin-existencia" && medicine.farmaciasConExistencia > 0) return false;
      return true;
    });

    return filtered.sort((a, b) =>
      orden === "disponibilidad"
        ? b.farmaciasConExistencia - a.farmaciasConExistencia || a.nombre.localeCompare(b.nombre)
        : a.nombre.localeCompare(b.nombre),
    );
  }, [categoriaSeleccionada, disponibilidad, letraSeleccionada, medicines, orden, regimen]);

  function applySearch(value = consulta) {
    const next = value.trim();
    setConsulta(value);
    setConsultaAplicada(next);
    setPagina(1);
    setCategoriaSeleccionada(null);
    setLetraSeleccionada(null);
  }

  function clearFilters() {
    setConsulta("");
    setConsultaAplicada("");
    setRegimen("todos");
    setCategoriaSeleccionada(null);
    setLetraSeleccionada(null);
    setDisponibilidad("todas");
    setOrden("alfabetico");
    setPagina(1);
  }

  return (
    <main className="min-h-[calc(100vh-280px)] w-full bg-surface">
      <MedicineCatalogHero
        query={consulta}
        onQueryChange={setConsulta}
        onSearch={applySearch}
        regimen={regimen}
        onRegimenChange={setRegimen}
        medicines={medicines}
        total={medicinesQuery.data?.total ?? 0}
        categoryCount={categories.length}
      />

      <MedicineCategoryCarousel
        categories={categories}
        selected={categoriaSeleccionada}
        onSelect={(category) => {
          setCategoriaSeleccionada(category);
          setLetraSeleccionada(null);
        }}
        total={medicinesQuery.data?.total ?? 0}
      />

      <MedicineAlphabetFilter
        letters={availableLetters}
        selected={letraSeleccionada}
        onSelect={(letter) => {
          setLetraSeleccionada(letter);
          setCategoriaSeleccionada(null);
        }}
      />

      <section className="mx-auto flex w-full max-w-[1440px] flex-col gap-space-md px-margin-mobile py-space-xl lg:px-margin-desktop">
        <div className="flex flex-col justify-between gap-space-md border-b border-outline-variant/30 pb-space-md lg:flex-row lg:items-end">
          <div className="flex flex-col gap-space-2xs">
            <span className="font-label-sm text-label-sm font-bold uppercase tracking-wider text-secondary">
              Información del catálogo
            </span>
            <h2 className="font-headline-lg text-headline-lg tracking-tight text-primary">
              {categoriaSeleccionada ?? "Medicamentos registrados"}
            </h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {visibleMedicines.length} resultados en esta selección
              {letraSeleccionada ? ` · letra ${letraSeleccionada}` : ""}
              {consultaAplicada ? ` · búsqueda: “${consultaAplicada}”` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-space-sm">
            <div className="flex flex-wrap gap-space-xs">
              <FilterChip
                selected={disponibilidad === "todas"}
                onSelectedChange={() => setDisponibilidad("todas")}
              >
                Todas
              </FilterChip>
              <FilterChip
                selected={disponibilidad === "con-existencia"}
                onSelectedChange={() => setDisponibilidad("con-existencia")}
              >
                Con existencia
              </FilterChip>
              <FilterChip
                selected={disponibilidad === "sin-existencia"}
                onSelectedChange={() => setDisponibilidad("sin-existencia")}
              >
                Sin existencia
              </FilterChip>
            </div>
            <label
              htmlFor="medicine-catalog-sort"
              className="flex items-center gap-space-xs rounded-xl bg-surface-container-lowest px-space-sm shadow-sm"
            >
              <Icon name="sort" size={18} className="text-secondary" />
              <span className="sr-only">Ordenar resultados</span>
              <Select
                id="medicine-catalog-sort"
                value={orden}
                onValueChange={(value) => setOrden(value as Orden)}
                options={[
                  { value: "alfabetico", label: "Orden alfabético" },
                  { value: "disponibilidad", label: "Mayor disponibilidad" },
                ]}
                className="h-11 min-h-11 w-52 border-0 bg-transparent px-1 shadow-none"
              />
            </label>
          </div>
        </div>

        {medicinesQuery.data && medicinesQuery.data.total > medicines.length && (
          <Alert
            tone="info"
            icon="info"
            description={`Se muestran ${medicines.length} de ${medicinesQuery.data.total} medicamentos en esta página.`}
          />
        )}

        <MedicineCatalogGrid
          medicines={visibleMedicines}
          loading={medicinesQuery.isLoading}
          error={medicinesQuery.isError}
          onRetry={() => void medicinesQuery.refetch()}
          total={medicinesQuery.data?.total ?? 0}
          page={medicinesQuery.data?.pagina ?? pagina}
          pageCount={medicinesQuery.data?.totalPaginas ?? 0}
          onPageChange={(nextPage) => {
            setPagina(nextPage);
            setCategoriaSeleccionada(null);
            setLetraSeleccionada(null);
          }}
          onClearFilters={clearFilters}
        />
      </section>

      <section className="w-full bg-surface-container-high/60 py-space-xl">
        <div className="mx-auto max-w-[1440px] px-margin-mobile lg:px-margin-desktop">
          <div className="relative flex flex-col items-start gap-space-md overflow-hidden rounded-2xl bg-gradient-to-r from-primary to-primary-container p-space-lg text-on-primary shadow-xl md:flex-row md:items-center">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-secondary text-on-secondary shadow-md">
              <Icon name="clinical_notes" size={30} />
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="font-headline-md text-headline-md text-on-primary">
                Información para una consulta responsable
              </h2>
              <p className="max-w-3xl font-body-md text-body-md leading-relaxed text-primary-fixed-dim">
                La ficha muestra los datos disponibles en el catálogo. Las indicaciones no
                sustituyen una evaluación profesional y la disponibilidad puede cambiar.
              </p>
            </div>
          </div>
          <div className="mt-space-md">
            <MedicalDisclaimer />
          </div>
        </div>
      </section>
    </main>
  );
}

function firstLetter(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .charAt(0)
    .toUpperCase();
}
