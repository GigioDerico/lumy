# Quickstart: Operação de Recepção

## Prerequisites

- Node.js 20+ and `pnpm` installed
- Supabase CLI (`supabase`) installed and project linked
- Environment variables configured (`.env.local` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`)

## 1. Apply Database Migration

```bash
# Create migration (if not already created by implement step)
supabase migration new add_arrived_at_to_appointments

# Edit the generated SQL to add the column:
# ALTER TABLE public.appointments ADD COLUMN arrived_at timestamptz NULL;

# Apply locally
supabase db reset

# Or apply to remote
supabase db push
```

## 2. Install Toast Dependency

```bash
pnpm add sonner
```

Add `<Toaster />` to `app/layout.tsx` (inside providers).

## 3. Run Development Server

```bash
pnpm dev
```

## 4. Test Endpoints

### GET /api/operacao/recepcao

```bash
curl -s http://localhost:3000/api/operacao/recepcao \
  -H "Cookie: <your-session-cookie>" | jq .
```

Expected: `200` with `appointments` array and `summary` object.

### POST /api/operacao/recepcao/chegada

```bash
curl -s -X POST http://localhost:3000/api/operacao/recepcao/chegada \
  -H "Content-Type: application/json" \
  -H "Cookie: <your-session-cookie>" \
  -d '{"appointment_id": "<valid-uuid>"}' | jq .
```

Expected: `200` with updated appointment and `arrived_at` timestamp.

### DELETE /api/operacao/recepcao/chegada

```bash
curl -s -X DELETE http://localhost:3000/api/operacao/recepcao/chegada \
  -H "Content-Type: application/json" \
  -H "Cookie: <your-session-cookie>" \
  -d '{"appointment_id": "<valid-uuid-with-arrived_at>"}' | jq .
```

Expected: `200` with updated appointment and `arrived_at` reset to `null`.

## 5. Manual UI Test Checklist

- [ ] Open `/recepcao` as `admin` → loads without errors.
- [ ] Open `/recepcao` as `receptionist` → loads without errors.
- [ ] Open `/recepcao` unauthenticated → redirects to login.
- [ ] Mobile (320px): cards stacked, arrival button visible, touch target >= 44px.
- [ ] Tablet (768px): 2-column layout, no horizontal overflow.
- [ ] Desktop (1024px+): 3-column grid, all info visible.
- [ ] Click "Registrar chegada" → toast confirms, card updates without reload.
- [ ] Click "Desfazer chegada" → toast confirms, card reverts to "aguardando" without reload.
- [ ] Try on cancelled appointment → error toast, no state change.
- [ ] Try on finalized appointment → desfazer chegada blocked, error toast.
- [ ] Finalized and cancelled appointments appear with reduced opacity / muted style.
- [ ] Verify all appointments of the day are shown, not only confirmed.

## 6. RLS Validation

Run the RLS test helper (if available) or manually verify:

```sql
-- As a user from salon A, you should NOT see appointments from salon B
SET LOCAL ROLE authenticated;
SET request.jwt.claim.sub = '<user-from-salon-a>';
SELECT * FROM public.appointments WHERE salon_id = '<salon-b-uuid>';
-- Expected: 0 rows
```
