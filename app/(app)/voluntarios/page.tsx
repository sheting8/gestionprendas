"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { createClient } from "@/lib/supabase/client";

interface Resultado {
  rut: string;
  nombre_completo: string;
  calidad: string | null;
}

function sanitize(q: string) {
  return q.replace(/[,()%*]/g, "").trim();
}

export default function VoluntariosPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [resultados, setResultados] = useState<Resultado[]>([]);
  const [queryBuscada, setQueryBuscada] = useState<string | null>(null);

  const q = sanitize(query);
  const loading = q.length >= 2 && queryBuscada !== q;

  useEffect(() => {
    if (q.length < 2) return;

    let cancelado = false;
    const timeout = setTimeout(async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from("voluntarios")
        .select("rut, nombre_completo, calidad")
        .or(`nombre_completo.ilike.%${q}%,rut.ilike.%${q}%`)
        .order("nombre_completo")
        .limit(20);

      if (!cancelado) {
        setResultados(data ?? []);
        setQueryBuscada(q);
      }
    }, 250);

    return () => {
      cancelado = true;
      clearTimeout(timeout);
    };
  }, [q]);

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Voluntarios</h1>
      <Command shouldFilter={false} className="rounded-lg border">
        <CommandInput
          placeholder="Buscar por nombre o RUT..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          {q.length < 2 ? (
            <CommandEmpty>Escribe al menos 2 caracteres para buscar.</CommandEmpty>
          ) : loading ? (
            <CommandEmpty>Buscando...</CommandEmpty>
          ) : resultados.length === 0 ? (
            <CommandEmpty>Sin resultados.</CommandEmpty>
          ) : (
            <CommandGroup heading="Resultados">
              {resultados.map((v) => (
                <CommandItem
                  key={v.rut}
                  value={v.rut}
                  onSelect={() => router.push(`/voluntarios/${v.rut}`)}
                >
                  <div className="flex flex-col">
                    <span>{v.nombre_completo}</span>
                    <span className="text-xs text-muted-foreground">
                      {v.rut}
                      {v.calidad ? ` · ${v.calidad}` : ""}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </div>
  );
}
