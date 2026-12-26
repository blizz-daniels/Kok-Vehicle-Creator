# KoK Vehicle Creator

KoK Vehicle Creator is a browser-based 3D workshop for Kings of Kala. Choose one of twelve vehicle platforms, build its exterior, configure its interior and gameplay data, and export a binary glTF model plus a versioned KoK recipe. The studio runs on Vite, TypeScript and Three.js. Projects and imported GLBs are stored locally in IndexedDB.

## Run and verify

Use Node.js 22.12+ or Node.js 24.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

The production build is in `dist/`. Serve it over HTTPS or localhost. The service worker caches the editor, its local fonts and the platform previews on the first successful production visit. You can also run the built site offline using a local static server after downloading the build. A WebGL2 browser is needed for 3D previews. Browser storage is per site and browser profile. Download JSON and GLB backups for work that needs to survive clearing browser data.

With the development server running, run `npx playwright install chromium` once, then `npm run test:browser`. Set `KOK_CHROMIUM` to an existing Chromium binary to use it instead, or set `KOK_TEST_URL` to test a different server. The suite checks editing, undo, IndexedDB, JSON download, GLB download and separate-scene reimport. Against the dev server it also verifies the complete GLB round trip for all twelve platforms.

## Use the workshop

- **Exterior** controls bodywork, dimensions, wheels, light housings, paint, glazing, damage presets and decal text. Openings preview their separate pivots.
- **Interior** provides cabin and seat cameras, selectable cutaways, upholstery, instruments, steering and optional accessories. A reference GLB can be placed at the driver seat for scale checks.
- **Mechanical** contains game-engine fields, collision proxies and named interaction and attachment nodes. Use the marker and collision toggles to inspect their local placement.
- **Save** keeps the recipe and a thumbnail in the browser. **Open** exposes search, collections, editable demo vehicles and import of a KoK JSON recipe. **Randomize** uses a reproducible seed with platform, exterior, interior and mechanical locks.
- **Export** offers whole vehicles, a reduced traffic profile and separate component assemblies. The separate GLB inspector can load an external model or the last exported model without changing the recipe.

## Coordinate and hierarchy conventions

| Item | Convention |
| --- | --- |
| Units | Metres |
| Axes | +Y up, +Z forward, −X vehicle left |
| Root | `kok_vehicle` at ground level, on the vehicle centreline and wheelbase midpoint |
| Wheels | `wheel_front_left`, `wheel_front_right`, `wheel_rear_left`, `wheel_rear_right`; single wheels omit the side suffix |
| Steering | Wheel spin nodes sit below independent `*_steer` parents |
| Openings | `door_front_left`, `door_front_right`, applicable rear/cargo openings, `bonnet`, `boot` or `tailgate` |
| Seats | `seat_driver` and `seat_passenger_*`, with occupant and entrance transforms in JSON |
| Markers | Empty named vehicle-local nodes under `markers` |
| Clips | `preview_*` keys open and close functional panels or glass |

The editor recipe is the source of truth. `src/recipe.ts` defines platform proportions, bounds, variants and presets. `src/vehicle.ts` computes the platform layout, builds the component hierarchy and owns its GPU resources. `src/export.ts` derives the game document from the same layout, validates it against a Draft 7 JSON Schema and verifies exported binary models by reimporting them. `src/viewport.ts` keeps editor cameras, reference characters, cutaways and gizmos outside of export.

The **Vehicle JSON** action emits a `kok-vehicle` 1.0.0 document. **JSON Schema** downloads the matching machine-readable schema. Use the same vehicle ID for the JSON and full GLB. Read the named nodes and translate the metadata into the game engine’s vehicle, collision and animation systems. Physics properties are authored tuning data. The game’s existing integration specification was not included with the brief, so this release uses the proposed versioned format.

## Prepare custom assets

1. In Blender, model in metres and place the object origin at its mounting point. Use a consistent vehicle-forward direction and apply object transforms. Check the exported file in an independent glTF viewer.
2. Export glTF Binary with embedded buffers and textures. Keep PBR materials simple, join only static pieces, and keep the pivot hierarchy for movable parts.
3. In **Import**, choose the asset category and a compatible attachment. Calibrate position, rotation and scale for that platform. Save the calibration as a reusable local asset. Assets attached to functional nodes such as door and wheel pivots inherit their motion.
4. Export an assembled GLB to embed the imported geometry. An exported recipe refers to local imported asset IDs. Preserve the original GLBs if the recipe needs to be edited in another browser.

Third-party bodywork and full vehicle geometry can be mounted manually. Automatic topology matching, conversion of arbitrary complete models into new native platforms, and auto-fitting functional parts are outside this release. Vehicle art and platform thumbnails are original procedural geometry. Production art that needs painted damage maps, higher-detail seats, brand artwork or mesh-specific panel deformation should be prepared in Blender and calibrated for each target platform.

## Performance

Only the active vehicle is assembled in the viewport. Rendering pauses when the camera and preview controls are idle. The studio has resolution and shadow controls, and the quality profiles use different mesh detail where available. Counts in the status bar are measured from the active model. The profile budgets are targets and excess triangle counts are warnings. Automated checks ran with Chromium and software WebGL. A benchmark on a physical 4 GB machine remains outstanding.

### Kalagun builds and wear

Under Vehicle platform, choose one of six editable Kalagun builds. Undo restores the previous configuration. The chassis and axle pivots stay in metres. Under Wheels & tyres, choose shared rims and tyres or override each axle separately. Tread wear thins the raised blocks until bald at 100%. Use sidewall stripes and wheel dirt independently. Under Vehicle condition, choose a preset first, then tune paint fade, road dust and (on enclosed vehicles) door rust and scratches. The marks travel with opening doors. These are visual parameters. Grip and durability are still tuned explicitly in Mechanical.

Editable JSON stores the new settings in appearance, with resolved rim design, tread pattern, wear and sidewall saved on each wheel. GLB stores the visible geometry. Existing 1.0 recipes inherit defaults when the new controls are absent.

## Boatyard

Open **Project tools → Boatyard** to work on a vessel independently of the open road vehicle. Choose a canoe, pilot launch, lagoon taxi, sailer, cabin cruiser or cargo ship. Orbit and zoom the preview, adjust length, beam and two colours, and try throttle and rudder. Save the recipe before closing the workshop. The controls reset on closing or changing hull.

**Export GLB** produces a waterline-centred model facing +Z, with a rudder and boarding markers. **Save recipe** exports version 1 of `kok-marine` with metre dimensions, speed in knots and collision envelopes. The workshop helm simulates speed and heading. It does not implement waves, marine navigation or in-game boarding. The matching game module is generated from `src/marine.ts` and the capital map uses all six default designs.
