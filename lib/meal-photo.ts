import { Buffer } from 'node:buffer';
import { getLlmProvider, type LlmImage } from '@/lib/llm';
import { MEAL_PHOTO_SYSTEM_PROMPT } from '@/lib/prompts/meal-photo-prompt';
import { parseMealEstimate, type MealEstimate } from '@/lib/schemas/meal';

// Reads one photo with the configured provider. Null when the answer holds no
// usable estimate. A failed provider call throws its LlmError. The bytes are
// sent to the provider and dropped: nothing here writes them anywhere.
export async function readMealPhoto(
  bytes: Uint8Array,
  mimeType: LlmImage['mimeType'],
): Promise<MealEstimate | null> {
  const { text } = await getLlmProvider().complete({
    task: 'meal-photo',
    system: MEAL_PHOTO_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: 'Estimate this meal.',
        images: [{ mimeType, base64: Buffer.from(bytes).toString('base64') }],
      },
    ],
    // The JSON is short; the rest is room for models that think first.
    maxTokens: 4000,
    temperature: 0,
  });
  return parseMealEstimate(text);
}
