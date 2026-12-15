import { z } from 'zod';
export const enrollCourseSchema = z.object({
    courseId: z.coerce.number().int().positive(),
});
const uuidSchema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
const numberSchema = z.coerce.number().int().positive();
export const enrollStudentsSchema = z.object({
    id: z.coerce.number().int().positive(),
    // Accepte un UUID réel ou un rang (1, 2, 3...) renvoyé par GET /test/courses
    idEtudients: z
        .array(uuidSchema.or(numberSchema))
        .min(1)
        .transform((ids) => [...new Set(ids.map(String))]),
});
//# sourceMappingURL=enrollment.schema.js.map