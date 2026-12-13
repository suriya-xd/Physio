# Body models

Place two files here, named exactly:

- `male.glb`
- `female.glb`

Export them from MakeHuman 1.x (CC0 output): one default adult male and one default adult female, in the "A-pose" (arms about 30 degrees from the torso, palms facing forward so biceps and forearm flexors face the front). Export as GLB, at most 5 MB each.

The viewer scales each model to 1.8 units tall, feet at y=0. After adding them, run `npm run dev`, mount `BodyViewer` with `debugAnchors` and check the anchors in `src/shared/targets.ts` sit on the right muscles.
