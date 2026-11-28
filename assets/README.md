# Authored 3D assets

Authored `.glb` files that replace the procedural stand-ins, one at a time behind a feature flag (RFC §7).

Art spec:

* 1 unit = 1 m, +Y up, +Z forward, pivot at the base centre.
* Characters share one rig of at most 26 bones, with clips `Idle, Walk, Run, Use_POS, Clean_Table,
  Brew_Junior, Brew_Senior, Prep_Pastry, Sit_Idle, Sit_Drink, Sit_Work`.
* glTF 2.0 binary with Draco compression; a shared 512–1024 px gradient and decal atlas.
* Outlines are generated at load time (inverted hull) unless a separate outline mesh is flagged in the file.
* Budgets: Tier 1 bundle under 4 MB, total under 8.5 MB, whole scene under 60,000 triangles.

Layout: `characters/`, `furniture/`, `props/`, `city/`, `textures/`. Source files (`.blend`) stay
out of the repo or go to Git LFS.
