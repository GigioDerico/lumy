ALTER TABLE public.salons
  ADD COLUMN professional_service_prices_visible boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.salons.professional_service_prices_visible IS
  'Exibe o valor completo dos serviços realizados no acesso profissional. Quando false, exibe somente comissões.';
