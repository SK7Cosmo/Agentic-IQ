import { connection, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { requireApiViewer, withViewer } from '@/lib/auth/authorization';
import { concepts, learnerMastery } from '@/lib/db/schema';
import { apiError } from '@/lib/http';

/**
 * Adaptive recommendations endpoint.
 * Based on concept mastery levels and prerequisites, recommends next learning activities.
 */
export async function GET() {
  await connection();
  try {
    const viewer = await requireApiViewer('student');
    const { mastery, allConcepts } = await withViewer(viewer, async tx => ({
      mastery: await tx.select({ conceptId: learnerMastery.conceptId, score: learnerMastery.score })
        .from(learnerMastery).where(eq(learnerMastery.userId, viewer.id)),
      allConcepts: await tx.select({ id: concepts.id, title: concepts.title, prerequisites: concepts.prerequisites, moduleId: concepts.moduleId })
        .from(concepts).orderBy(asc(concepts.orderIndex), asc(concepts.id)),
    }));
    const masteryMap = new Map(mastery.map(item => [item.conceptId, item.score]));

    const recommendations: {
      type: 'new' | 'revisit' | 'practice' | 'fast-track';
      conceptId: string;
      conceptTitle: string;
      reason: string;
      priority: number;
    }[] = [];

    for (const concept of allConcepts) {
      const score = masteryMap.get(concept.id);

      if (score == null) {
        // Unassessed concept — recommend as new
        recommendations.push({
          type: 'new',
          conceptId: concept.id,
          conceptTitle: concept.title,
          reason: 'Start fresh — this concept has not been assessed yet.',
          priority: 3,
        });
      } else if (score < 30) {
        // Beginner — recommend revisit
        recommendations.push({
          type: 'revisit',
          conceptId: concept.id,
          conceptTitle: concept.title,
          reason: `Your score of ${score}% indicates foundational gaps. Revisit core ideas.`,
          priority: 5,
        });
      } else if (score < 60) {
        // Developing — recommend practice
        recommendations.push({
          type: 'practice',
          conceptId: concept.id,
          conceptTitle: concept.title,
          reason: `You're developing in this concept (${score}%). Additional practice will solidify understanding.`,
          priority: 4,
        });
      } else if (score >= 80) {
        // Mastered — optionally fast-track
        recommendations.push({
          type: 'fast-track',
          conceptId: concept.id,
          conceptTitle: concept.title,
          reason: `Strong mastery (${score}%). You can fast-track advanced topics here.`,
          priority: 1,
        });
      }
    }

    // Sort by priority (5 = highest)
    recommendations.sort((a, b) => b.priority - a.priority);

    return NextResponse.json({
      recommendations: recommendations.slice(0, 5),
      totalConcepts: allConcepts.length,
      assessedConcepts: mastery.length,
    });
  } catch (error) {
    return apiError(error, 'Recommendations');
  }
}
