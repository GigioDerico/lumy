-- customers
CREATE TABLE IF NOT EXISTS public.customers (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id    uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  name        text NOT NULL,
  phone       text,
  deleted_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS customers_salon_idx ON public.customers (salon_id) WHERE deleted_at IS NULL;

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

-- employees
CREATE TABLE IF NOT EXISTS public.employees (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id    uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  name        text NOT NULL,
  deleted_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS employees_salon_idx ON public.employees (salon_id) WHERE deleted_at IS NULL;

ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

-- services
CREATE TABLE IF NOT EXISTS public.services (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id         uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  name             text NOT NULL,
  duration_minutes integer NOT NULL,
  price            integer NOT NULL, -- centavos
  deleted_at       timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS services_salon_idx ON public.services (salon_id) WHERE deleted_at IS NULL;

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

-- appointments
CREATE TABLE IF NOT EXISTS public.appointments (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id    uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id),
  service_id  uuid NOT NULL REFERENCES public.services(id),
  employee_id uuid NOT NULL REFERENCES public.employees(id),
  status      text NOT NULL DEFAULT 'Pendente'
              CHECK (status IN ('Confirmado', 'Pendente', 'Finalizado', 'Cancelado')),
  start_time  timestamptz NOT NULL,
  end_time    timestamptz NOT NULL,
  deleted_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS appointments_salon_start_idx
  ON public.appointments (salon_id, start_time)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS appointments_salon_employee_idx
  ON public.appointments (salon_id, employee_id)
  WHERE deleted_at IS NULL;

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
