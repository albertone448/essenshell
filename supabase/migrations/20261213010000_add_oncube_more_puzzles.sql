-- Add 4x4, 5x5, and Pyraminx puzzles to OnCube catalog (idempotent).
-- Existing users keep their current oncube_user_puzzles rows untouched;
-- new puzzles appear disabled in "Cubos" until the user enables them.

insert into public.oncube_puzzles (id, name, position)
values
  ('4x4', '4x4', 2),
  ('5x5', '5x5', 3),
  ('pyraminx', 'Pyraminx', 4)
on conflict (id) do nothing;
