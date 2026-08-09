-- Vista agregada para el resumen de stock (Prompt 7). PostgREST limita las
-- respuestas a max_rows (1000 por defecto) por lo que traer todas las filas
-- de items al cliente para contar en JS trunca los resultados en catalogos
-- con mas de 1000 activos. Agregando por cod_prenda/estado en la base, la
-- respuesta queda acotada a (# prendas x # estados), muy por debajo del limite.

-- security_invoker: sin esto, la vista evalua RLS con los permisos del
-- dueno de la vista (postgres, que se salta RLS), no con los del rol que
-- realmente hace la consulta -- filtrando datos a anon sin importar RLS.
create or replace view stock_por_prenda
with (security_invoker = true)
as
select cod_prenda, estado, count(*)::int as cantidad
from items
group by cod_prenda, estado;

revoke select on stock_por_prenda from public, anon;
grant select on stock_por_prenda to authenticated;
