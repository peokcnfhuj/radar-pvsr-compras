import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { resolveRadarObject } from "./radarObjectResolver";

describe("resolveRadarObject", () => {
  it("maps smartphone and iPhone synonyms to celular", () => {
    assert.equal(resolveRadarObject({ query: "celular" }).id, "celular");
    assert.equal(resolveRadarObject({ query: "iPhone 13 128GB" }).id, "celular");
    assert.equal(resolveRadarObject({ query: "smartphone Samsung Galaxy S23" }).id, "celular");
    assert.equal(resolveRadarObject({ query: "Redmi Note 13" }).id, "celular");
  });

  it("maps PlayStation, PS5, Xbox and Switch synonyms to videogame", () => {
    assert.equal(resolveRadarObject({ query: "playstation 5" }).id, "videogame");
    assert.equal(resolveRadarObject({ query: "PS5 Slim 1TB" }).id, "videogame");
    assert.equal(resolveRadarObject({ query: "Xbox Series X" }).id, "videogame");
    assert.equal(resolveRadarObject({ query: "Nintendo Switch OLED" }).id, "videogame");
  });

  it("maps cars, motorcycles, and bicycles distinctly", () => {
    assert.equal(resolveRadarObject({ query: "Honda Civic 2019" }).id, "carro");
    assert.equal(resolveRadarObject({ query: "carro usado barato" }).id, "carro");
    assert.equal(resolveRadarObject({ query: "Honda CG 160 Titan" }).id, "moto");
    assert.equal(resolveRadarObject({ query: "moto Yamaha Fazer 250" }).id, "moto");
    assert.equal(resolveRadarObject({ query: "bicicleta Caloi aro 29" }).id, "bicicleta");
  });

  it("maps laptops, PCs, tablets, TVs, cameras, watches, and headphones", () => {
    assert.equal(resolveRadarObject({ query: "MacBook Air M2" }).id, "notebook");
    assert.equal(resolveRadarObject({ query: "notebook Dell Inspiron" }).id, "notebook");
    assert.equal(resolveRadarObject({ query: "PC Gamer RTX 4060" }).id, "pc");
    assert.equal(resolveRadarObject({ query: "iPad Air 5" }).id, "tablet");
    assert.equal(resolveRadarObject({ query: "Smart TV Samsung 55 4K" }).id, "tv");
    assert.equal(resolveRadarObject({ query: "Câmera Canon EOS R50" }).id, "camera");
    assert.equal(resolveRadarObject({ query: "Apple Watch Series 9" }).id, "relogio");
    assert.equal(resolveRadarObject({ query: "Fone AirPods Pro 2" }).id, "fone");
  });

  it("maps home appliances, furniture, sneakers, and guitars", () => {
    assert.equal(resolveRadarObject({ query: "Geladeira Brastemp Frost Free" }).id, "geladeira");
    assert.equal(resolveRadarObject({ query: "Fogão 5 bocas cooktop" }).id, "fogao");
    assert.equal(resolveRadarObject({ query: "Ar-condicionado Split Inverter 12000 BTU" }).id, "ar_condicionado");
    assert.equal(resolveRadarObject({ query: "Sofá retrátil 3 lugares" }).id, "sofa");
    assert.equal(resolveRadarObject({ query: "Mesa de jantar com 6 cadeiras" }).id, "mesa");
    assert.equal(resolveRadarObject({ query: "Cama box casal colchão molas" }).id, "cama");
    assert.equal(resolveRadarObject({ query: "Tênis Nike Air Jordan 1" }).id, "tenis");
    assert.equal(resolveRadarObject({ query: "Violão Tagima aço elétrico" }).id, "violao");
  });

  it("falls back cleanly to activeSculptureId and selectedCategory when query is empty or unknown", () => {
    assert.equal(
      resolveRadarObject({ query: "", activeSculptureId: "console", selectedCategory: "Games" }).id,
      "videogame",
    );
    assert.equal(
      resolveRadarObject({ query: "item generico sem match", selectedCategory: "Móveis" }).id,
      "sofa",
    );
    assert.equal(
      resolveRadarObject({ query: "", selectedCategory: "Casa" }).id,
      "geladeira",
    );
  });
});
