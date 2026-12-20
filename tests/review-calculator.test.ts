import { describe, expect, it } from "vitest";
import {
  calculateReviewImpact,
  clampRating,
  clampReviewCount,
} from "../lib/review-calculator";

describe("calculateReviewImpact", () => {
  it("computes weighted average and positive difference", () => {
    const result = calculateReviewImpact({
      currentReviews: 40,
      currentRating: 4.0,
      additionalReviews: 10,
      additionalRating: 5.0,
    });

    expect(result.totalReviews).toBe(50);
    expect(result.currentRating).toBe(4.0);
    expect(result.projectedRating).toBeCloseTo(4.2, 5);
    expect(result.ratingDifference).toBeCloseTo(0.2, 5);
  });

  it("computes negative difference when additional rating is lower", () => {
    const result = calculateReviewImpact({
      currentReviews: 20,
      currentRating: 4.5,
      additionalReviews: 5,
      additionalRating: 3.0,
    });

    expect(result.totalReviews).toBe(25);
    expect(result.projectedRating).toBeCloseTo(4.2, 5);
    expect(result.ratingDifference).toBeCloseTo(-0.3, 5);
  });

  it("handles zero total reviews without NaN", () => {
    const result = calculateReviewImpact({
      currentReviews: 0,
      currentRating: 4.5,
      additionalReviews: 0,
      additionalRating: 5.0,
    });

    expect(result.totalReviews).toBe(0);
    expect(result.projectedRating).toBeNull();
    expect(result.ratingDifference).toBeNull();
  });

  it("handles zero current reviews with positive additional reviews", () => {
    const result = calculateReviewImpact({
      currentReviews: 0,
      currentRating: 1.0,
      additionalReviews: 12,
      additionalRating: 4.8,
    });

    expect(result.totalReviews).toBe(12);
    expect(result.projectedRating).toBeCloseTo(4.8, 5);
    expect(result.ratingDifference).toBe(0);
  });

  it("clamps ratings to [1, 5] and counts to >= 0", () => {
    expect(clampRating(0)).toBe(1);
    expect(clampRating(6.4)).toBe(5);
    expect(clampRating(Number.NaN)).toBe(1);
    expect(clampReviewCount(-5)).toBe(0);
    expect(clampReviewCount(12.6)).toBe(13);
  });

  it("caps finite review counts at an arithmetic-safe maximum", () => {
    expect(clampReviewCount(Number.MAX_SAFE_INTEGER + 100)).toBe(Number.MAX_SAFE_INTEGER);
    expect(clampReviewCount(Infinity)).toBe(0);
    expect(clampReviewCount(Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER);
  });
});
