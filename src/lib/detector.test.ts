import { describe, it, expect } from "vitest";
import { detectProgress } from "./detector";

describe("detectProgress", () => {
  it("basic title + volume", () => {
    const r = detectProgress("아인 9권");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ title: "아인", number: 9, unit: "권", date: null });
  });

  it("date + title + volume", () => {
    const r = detectProgress("2/25 아인 9권");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ title: "아인", number: 9, unit: "권", date: "2/25" });
  });

  it("title + episode", () => {
    const r = detectProgress("원피스 120화");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ title: "원피스", number: 120, unit: "화" });
  });

  it("volume range", () => {
    const r = detectProgress("아인 8-9권");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ title: "아인", number: 8, numberEnd: 9, unit: "권" });
  });

  it("no space between title and number", () => {
    const r = detectProgress("아인9권");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ title: "아인", number: 9 });
  });

  it("multiple entries in one message", () => {
    const r = detectProgress("아인 9권, 원피스 120화");
    expect(r).toHaveLength(2);
    const titles = new Set(r.map((e) => e.title));
    expect(titles).toEqual(new Set(["아인", "원피스"]));
  });

  it("english title", () => {
    const r = detectProgress("One Piece 120화");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ title: "One Piece", number: 120 });
  });

  it("mixed title with special chars", () => {
    const r = detectProgress("SPY×FAMILY 12권");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ title: "SPY×FAMILY", number: 12 });
  });

  it("long Korean title", () => {
    const r = detectProgress("약속의 네버랜드 20권");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ title: "약속의 네버랜드", number: 20 });
  });

  it("date with dot separator", () => {
    const r = detectProgress("2.25 아인 9권");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ title: "아인", date: "2/25" });
  });

  it("no match on plain chat", () => {
    expect(detectProgress("오늘 날씨 좋다")).toHaveLength(0);
  });

  it("no match on number without unit", () => {
    expect(detectProgress("나루토 30번째가 재밌었어")).toHaveLength(0);
  });

  it("empty string", () => {
    expect(detectProgress("")).toHaveLength(0);
  });
});
