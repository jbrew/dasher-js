import { test } from "node:test";
import assert from "node:assert/strict";
import { DasherModel, ORIGIN_Y } from "../src/index.js";

const WORDS = [["a", 0.4], ["b", 0.3], ["c", 0.2], ["d", 0.1]].map(([token, prob], i) => ({ token, prob, color: i }));
const languageModel = {
  createContext: () => [],
  cloneContext: (context) => [...context],
  enterToken: (context, token) => context.push(token),
  getContinuations: () => WORDS.map((word) => ({ ...word })),
};

test("shows the top K tokens, and one to keep in place of the last", () => {
  const model = new DasherModel({ languageModel, topK: 2 });
  model.init();
  const tokens = (keep) => {
    model.root.children = null;
    model.expandNode(model.root, keep);
    return model.root.children.map(({ token }) => token);
  };
  assert.deepEqual(tokens(), ["a", "b"]);
  assert.deepEqual(tokens("b"), ["a", "b"]);
  assert.deepEqual(tokens("d"), ["a", "d"]);
});

test("backs up to a written token that is no longer among the top K", () => {
  const model = new DasherModel({ languageModel });
  model.init();
  model.makeRoot(model.root.children.find(({ token }) => token === "d"));
  model.oldRoots = [];
  model.setTopK(2);
  const written = model.root;
  assert.ok(model.reparentRoot());
  assert.ok(model.root.children.includes(written));
  assert.equal(written.color, 3);
});

test("gives rebuilt boxes their tokens", () => {
  const model = new DasherModel({ languageModel });
  model.init();
  for (const token of ["b", "c", "a"]) model.makeRoot(model.root.children.find((child) => child.token === token));
  model.oldRoots = [];
  const tokens = [model.root.token];
  while (model.reparentRoot()) tokens.unshift(model.root.token);
  assert.deepEqual(tokens, ["", "b", "c", "a"]);
});

test("records each written token's bounds", () => {
  const model = new DasherModel({ languageModel });
  model.init();
  const { y1, y2 } = model.getNodeDasherBounds(model.root.children[1], 0, 1);
  const size = 3000 / (y2 - y1);
  model.rootmin = ORIGIN_Y - 1500 - y1 * size;
  model.rootmax = model.rootmin + size;
  model.updateOutput();
  const [{ token, lbnd, hbnd }] = model.outputItems;
  assert.equal(token, "b");
  assert.ok(Math.abs(lbnd / 65536 - 0.4) < 0.001 && Math.abs(hbnd / 65536 - 0.7) < 0.001);
});
