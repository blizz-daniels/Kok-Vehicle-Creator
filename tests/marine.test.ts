import { test } from "node:test";
import assert from "node:assert/strict";
import { vessels, buildBoat, pilot } from "../src/marine";
import { Box3 } from "three";
for (const recipe of vessels)
  test(recipe.id + " marine geometry and helm", () => {
    const boat = buildBoat(recipe),
      b = new Box3().setFromObject(boat);
    assert(b.min.y < 0 && b.max.y > 0 && b.max.z >= 0.49 * recipe.length);
    assert(boat.getObjectByName("helm") && boat.getObjectByName("rudder"));
    const state = { speed: 0, x: 0, z: 0, yaw: 0 };
    for (let i = 0; i < 300; i++) pilot(recipe, state, 1, 0.3, 1 / 60);
    assert(state.speed > 0 && state.yaw > 0 && state.x > 0);
  });
