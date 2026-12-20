export interface ReviewImpactInput {
  currentReviews: number;
  currentRating: number;
  additionalReviews: number;
  additionalRating: number;
}

export interface ReviewImpactResult {
  currentRating: number;
  projectedRating: number | null;
  totalReviews: number;
  ratingDifference: number | null;
}

export const DEFAULT_REVIEW_INPUT: ReviewImpactInput = {
  currentReviews: 42,
  currentRating: 4.3,
  additionalReviews: 15,
  additionalRating: 4.9,
};

export function clampRating(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(5, Math.max(1, value));
}

const MAX_SAFE_REVIEW_COUNT = Number.MAX_SAFE_INTEGER;

export function clampReviewCount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_SAFE_REVIEW_COUNT, Math.max(0, Math.round(value)));
}

export function calculateReviewImpact(
  input: ReviewImpactInput
): ReviewImpactResult {
  const currentReviews = clampReviewCount(input.currentReviews);
  const currentRating = clampRating(input.currentRating);
  const additionalReviews = clampReviewCount(input.additionalReviews);
  const additionalRating = clampRating(input.additionalRating);

  const totalReviews = currentReviews + additionalReviews;

  if (totalReviews === 0) {
    return {
      currentRating,
      projectedRating: null,
      totalReviews: 0,
      ratingDifference: null,
    };
  }

  const projectedRating =
    (currentReviews * currentRating + additionalReviews * additionalRating) /
    totalReviews;

  const ratingDifference =
    currentReviews > 0 ? projectedRating - currentRating : 0;

  return {
    currentRating,
    projectedRating,
    totalReviews,
    ratingDifference,
  };
}
