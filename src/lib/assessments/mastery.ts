import type { Evaluation } from '@/lib/diagnostic';

export function buildMasteryUpdate(previousScore: number, evaluation: Evaluation, conceptId: string) {
  const weight = 0.7 * Math.max(0.5, evaluation.confidence);
  const finalScore = Math.round(previousScore * (1 - weight) + evaluation.score * weight);
  const masteryLevel = finalScore >= 80 ? 'mastered'
    : finalScore >= 60 ? 'proficient'
    : finalScore >= 30 ? 'developing'
    : 'beginner';
  return { masteryUpdated: true as const, previousScore, finalScore, masteryLevel, conceptId };
}
