import { expect, test } from "bun:test";

import { Ping } from "./ping";

test("only one ping per second, even when read on every frame", () => {
  const sent: number[] = [];
  const ping = new Ping((sequence) => sent.push(sequence));

  expect(ping.read(0)).toBeNull();
  ping.receive(1, 27.8);
  ping.receive(1, 100);
  expect(ping.read(999)).toBe(28);
  expect(sent).toEqual([1]);
  expect(ping.read(1000)).toBe(28);
  expect(sent).toEqual([1, 2]);
});

test("a delayed reply cannot replace a newer measurement or survive a reconnect", () => {
  const sent: number[] = [];
  const ping = new Ping((sequence) => sent.push(sequence));

  ping.read(0);
  ping.receive(1, 15);
  ping.read(1000);
  expect(ping.read(2500)).toBe(15);
  expect(ping.read(5000)).toBeNull();
  ping.receive(2, 5001);
  expect(ping.read(5002)).toBeNull();
  ping.receive(3, 5005);
  expect(ping.read(5010)).toBe(5);
  ping.reset();
  expect(ping.read(5011)).toBeNull();
  expect(sent).toEqual([1, 2, 3, 4]);
});
