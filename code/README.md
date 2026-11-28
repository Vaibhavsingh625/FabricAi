# FabricAI – Sketch to CNC

A starter engineering workspace for:
1. Wolf Mouth Straight
2. Wolf Mouth Inclined
3. Rectangle to Round

## Engineering status (v2)
- **Wolf mouth straight / inclined**: closed-form ideal-cylinder intersection. Pattern is developed on the branch *mean* diameter `(d − E)`, so `P = π(d − E)`. Verified against the reference app: D=220, d=168, h=150, E=4 gives P = 515.22; 12 divisions → A 42.94, 1=40.00 … 4=76.68; 8 divisions → A 64.40, 1=40.00, 2=56.52, 3=76.68.
- **Rectangle to round**: concentric transition triangulated into flat triangles (4 corner fans + 4 side triangles) and unfolded edge-to-edge as one connected strip. Corner-to-point lengths g0…gn, side and chord lengths are listed. A is×B and D are outside sizes; the pattern uses `A−E`, `B−E`, `D−E`.
- Inclined convention: `h` = vertical height from the main-pipe axis to the *centre* of the branch end; `α` is measured from the main axis; station 1 is the shortest generator.
- DXF is 1:1 in mm (layers CUT / FOLD / LABELS). SVG is a scaled preview. Kerf and weld gap are not applied. Always check scale and dimensions in CAD before cutting.

## Requirements
- Node.js 20 LTS or newer
- npm
- Optional Supabase project for real authentication and cloud-saved projects

## Run locally
1. Extract the ZIP.
2. Open the `fabricai` folder in VS Code.
3. Open Terminal > New Terminal.
4. Run `npm install`.
5. Copy `.env.example` to `.env` and optionally add Supabase URL and anon key.
6. Run `npm run dev`.
7. Open the local URL printed by Vite (normally http://localhost:5173).

If Supabase is not configured, the app runs in local demo mode. Demo authentication and project saving use browser localStorage and are not secure multi-user authentication. Use Supabase before public launch.

## Supabase setup (recommended before sharing)
1. Create a free project at https://supabase.com.
2. In Project Settings > API, copy Project URL and anon/public key into `.env`.
3. Create a `projects` table:

```sql
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  fitting_type text not null,
  inputs jsonb not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.projects enable row level security;
create policy "Users manage own projects" on public.projects
for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

4. Enable Email auth in Authentication > Providers.
5. Restart `npm run dev`. Registration/login and project save/load will use Supabase.

## Free deployment on Cloudflare Pages
1. Push this folder to a GitHub repository.
2. In Cloudflare dashboard, open Workers & Pages > Create > Pages > Connect to Git.
3. Select the repository.
4. Framework preset: Vite.
5. Build command: `npm run build`.
6. Build output directory: `dist`.
7. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build environment variables if using Supabase.
8. Deploy. Cloudflare Pages has a free tier; usage limits and terms can change.

Alternative: deploy the `dist` folder to Netlify or Vercel free tiers, subject to their current limits.

## Engineering conventions in this MVP
- Units: mm
- Diameters: outside diameter
- Thickness reference: outside surface; ideal geometry and manufacturing allowances remain separate
- Inclined angle: measured from main pipe axis
- Wolf-mouth h: vertical height to the highest point of branch rim
- Rectangle-to-round: centered; seam begins at a rectangle corner
- Continuous-sheet intent: one connected blank with a joining seam
- Physical segments and planning divisions are separate inputs

## Current model limitations
- Wolf-mouth formulas assume ideal circular cylinders, a perpendicular main/branch axis plane and the selected upper intersection branch. Confirm actual pipe layout, branch centreline position and drawing convention before fabrication.
- Rectangle-to-round is geometrically non-developable as a smooth exact surface in general. The app provides station/generator calculations, not a certified production-quality mesh unfolding solver.
- Only Wolf mouth (straight, inclined) and Round Rectangle are live; other catalogue cards are greyed "Soon" placeholders.
- The AI upload panel is a UI placeholder until a secure server-side vision function is connected. Do not expose AI provider secret keys in the browser.
- DXF/SVG/PDF export contains the current calculated pattern data. Always verify scale, units, seam and dimensions in CAD before cutting.
