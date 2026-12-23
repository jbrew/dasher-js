import { test } from "node:test";
import assert from "node:assert/strict";
import { createPPMModel, encode, decode, ALPHABETS } from "../src/index.js";

const TEXT = "so sweet and so cold so sweet";

function trained() {
  const model = createPPMModel(ALPHABETS.LOWERCASE);
  model.train(TEXT);
  return model;
}

test("gives every letter some room, and all of them together exactly 1", () => {
  const model = trained();
  for (const written of ["", "so ", "sweet", "q"]) {
    const context = model.createContext();
    for (const letter of written) model.enterToken(context, letter);
    const next = model.getContinuations(context);
    assert.equal(next.length, ALPHABETS.LOWERCASE.length);
    assert.equal(next.reduce((sum, { prob }) => sum + prob, 0), 1);
  }
});

test("gives letters it has never seen the same room, wherever they are in the alphabet", () => {
  const model = trained();
  const next = model.getContinuations(model.createContext());
  const of = (letter) => next.find(({ token }) => token === letter).prob;
  assert.ok(Math.abs(of("b") - of("z")) < 0.001);
});

test("encodes and decodes letters", () => {
  const model = trained();
  for (const written of ["so sweet", "zebra", "vet us"]) {
    const letters = [...written];
    assert.deepEqual(decode(encode(letters, model), model).slice(0, letters.length), letters);
  }
});

test("fails to encode with probabilities that sum to more than 1", () => {
  const next = [["a", 0.6], ["b", 0.5], ["c", 0.2]].map(([token, prob]) => ({ token, prob }));
  const model = { createContext: () => ({}), enterToken: () => {}, getContinuations: () => next };
  assert.throws(() => encode(["c"], model), /no room/);
});
