import { api } from '@/services/dbOperations';

export interface FaceMatchResult {
  matchedPersonId: string | null;
  confidence: number;
}

/**
 * @deprecated This mock function is no longer used.
 * Public reports are now processed directly via FastAPI's /analyze-report endpoint.
 */
export async function matchPublicReportImage(imageUrl: string): Promise<FaceMatchResult> {
  // Simulate AI processing delay
  await new Promise(r => setTimeout(r, 1500));

  // Determine mock confidence (10 to 99)
  const confidence = Math.floor(Math.random() * 90) + 10;

  if (confidence > 80) {
    try {
      // Find a random missing person to match against
      const { data: missingPersons } = await api.missingPersons.get();
      
      if (missingPersons && missingPersons.length > 0) {
        // Just pick the first one for the placeholder
        const target = missingPersons[0];
        console.log(`[AI Matcher] High confidence match found: ${target.full_name} (${confidence}%)`);
        return {
          matchedPersonId: target.id,
          confidence,
        };
      }
    } catch (err) {
      console.error('[AI Matcher] Error fetching match candidates:', err);
    }
  }

  console.log(`[AI Matcher] No strong match found (Max confidence: ${confidence}%)`);
  return {
    matchedPersonId: null,
    confidence,
  };
}
