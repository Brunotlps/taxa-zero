-- Campanha Taxa Zero: o script criar-teste recria as corridas simuladas do motorista de teste (provider_id -1).
-- "Hoje" simulado em 30/12/2026:
--   semana de 21/12 (fechada):      16 corridas de parceiro (Diamante) + 3 de turno pago (1 frota, 2 diária)
--   semana de 28/12 (em andamento):  5 corridas de parceiro + 3 de turno pago (2 frota, 1 diária)
-- As de turno pago não aparecem na lista nem contam. Também volta o termo para "não aceito".
create function public.taxa_zero_admin_semear_teste()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from taxa_zero.motoristas where provider_id = -1 and teste) then
    raise exception 'motorista_teste_nao_existe' using errcode = 'P0002';
  end if;

  delete from taxa_zero.corridas_teste where provider_id = -1;
  insert into taxa_zero.corridas_teste
    (request_id, provider_id, resultado, fim_local, frota_dedicada, payment_mode, cupom, desconto_cupom, gmv_cheio, cobrado_passageiro, repasse)
  values
    -- semana de 21/12: parceiro
    (-1001, -1, 'concluida', '2026-12-21 07:40', 0, 1, null,       0,  14.20, 14.20, 11.29),
    (-1002, -1, 'concluida', '2026-12-21 09:15', 0, 9, null,       0,  18.90, 18.90, 15.03),
    (-1003, -1, 'concluida', '2026-12-21 12:05', 0, 9, 'JIPA12',   12, 22.40, 10.40, 17.81),
    (-1004, -1, 'concluida', '2026-12-21 18:30', 0, 7, null,       0,  11.49, 0,     9.13),
    (-1005, -1, 'concluida', '2026-12-22 08:10', 0, 1, null,       0,  12.95, 12.95, 10.30),
    (-1006, -1, 'concluida', '2026-12-22 13:45', 0, 9, null,       0,  25.60, 25.60, 20.35),
    (-1007, -1, 'concluida', '2026-12-22 19:20', 0, 1, 'BEMVINDO', 0,  17.75, 2.75,  14.11),
    (-1008, -1, 'concluida', '2026-12-23 07:55', 0, 9, null,       0,  16.30, 16.30, 12.96),
    (-1009, -1, 'concluida', '2026-12-23 11:30', 0, 1, null,       0,  13.80, 13.80, 10.97),
    (-1010, -1, 'concluida', '2026-12-23 17:05', 0, 9, null,       0,  21.10, 21.10, 16.77),
    (-1011, -1, 'concluida', '2026-12-24 08:20', 0, 1, null,       0,  15.40, 15.40, 12.24),
    (-1012, -1, 'concluida', '2026-12-24 10:50', 0, 9, null,       0,  19.70, 19.70, 15.66),
    (-1014, -1, 'concluida', '2026-12-25 16:10', 0, 9, null,       0,  14.90, 14.90, 11.85),
    (-1015, -1, 'concluida', '2026-12-26 09:30', 0, 1, null,       0,  18.20, 18.20, 14.47),
    (-1016, -1, 'concluida', '2026-12-26 20:45', 0, 9, 'JIPA12',   12, 20.80, 8.80,  16.54),
    (-1017, -1, 'concluida', '2026-12-27 11:05', 0, 7, null,       0,  13.40, 0,     10.65),
    -- semana de 21/12: turno pago
    (-1013, -1, 'concluida', '2026-12-24 14:00', 1, 9, null,       0,  16.70, 16.70, 0),     -- frota
    (-1023, -1, 'concluida', '2026-12-25 07:20', 0, 9, null,       0,  17.40, 17.40, 0),     -- diária
    (-1024, -1, 'concluida', '2026-12-27 15:40', 0, 1, null,       0,  21.90, 21.90, 0),     -- diária
    -- semana de 28/12: parceiro
    (-1018, -1, 'concluida', '2026-12-28 08:00', 0, 1, null,       0,  12.60, 12.60, 10.02),
    (-1019, -1, 'concluida', '2026-12-28 17:35', 0, 9, null,       0,  22.30, 22.30, 17.73),
    (-1020, -1, 'concluida', '2026-12-29 10:15', 0, 9, null,       0,  15.10, 15.10, 12.00),
    (-1021, -1, 'concluida', '2026-12-29 19:50', 0, 1, 'BEMVINDO', 0,  16.90, 1.90,  13.44),
    (-1022, -1, 'concluida', '2026-12-30 07:45', 0, 9, null,       0,  19.30, 19.30, 15.34),
    -- semana de 28/12: turno pago
    (-1025, -1, 'concluida', '2026-12-28 12:30', 1, 9, null,       0,  18.10, 18.10, 0),     -- frota
    (-1026, -1, 'concluida', '2026-12-29 14:20', 0, 1, null,       0,  14.60, 14.60, 0),     -- diária
    (-1027, -1, 'concluida', '2026-12-30 09:10', 1, 9, null,       0,  23.50, 23.50, 0);     -- frota

  update taxa_zero.motoristas set aceite_em = null where provider_id = -1;
end;
$$;

revoke all on function public.taxa_zero_admin_semear_teste() from public, anon, authenticated;
grant execute on function public.taxa_zero_admin_semear_teste() to service_role;
