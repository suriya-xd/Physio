# Body models

`male.glb` and `female.glb` are MakeHuman exports (CC0): one default adult male and one default adult female in the default standing pose, arms about 30 degrees from the torso.

They were exported from MakeHuman as Collada (`.dae`) and converted to GLB with assimpjs. The eye texture was then embedded with glTF-Transform, so each file is self-contained (about 3.7 MB).

The viewer scales each model to 1.8 units tall, with the feet at y=0, the model facing +z, and the model's left on +x. The click anchors in `src/shared/targets.ts` were measured on these exact meshes in that normalized space. If you replace a model, re-measure them:

1. Run `npm run dev` and open `http://localhost:5173/?debugAnchors` to see every anchor as a labelled dot. This only works in dev.
2. Check every anchor on both bodies, from the front and the back. Hands, head, feet and the front of the knee must stay unselectable: `classifyPoint` returns null beyond `PICK_THRESHOLD` (0.12).
3. Update `tests/client/geometry.test.ts`, which uses surface points of these models.
