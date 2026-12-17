import { z } from "zod";

import { isSafeImageUrl, MAX_IMAGE_SRC_LENGTH } from "@/src/lib/security";

export { isSafeImageUrl };

export const safeImageSrcSchema = z
  .string()
  .min(1)
  .max(MAX_IMAGE_SRC_LENGTH)
  .refine(isSafeImageUrl, {
    message: "Invalid image source: only HTTPS URLs and base64 PNG/JPEG/WEBP data URIs are allowed",
  });

const pointSchema = z.tuple([z.number(), z.number(), z.number()]);
const baseElementSchema = z.object({
  id: z.string().min(1),
  groupId: z.string().nullish(),
});

export const stickySchema = baseElementSchema.extend({
  type: z.literal("sticky"),
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  text: z.string(),
  fontSize: z.number().min(1).max(72),
  color: z.string(),
  fillColor: z.string(),
});

export type StickyElement = z.infer<typeof stickySchema>;

export const elementSchema = z.discriminatedUnion("type", [
  stickySchema,
  baseElementSchema.extend({ type: z.literal("hand") }),
  baseElementSchema.extend({
    type: z.literal("straightLine"),
    x1: z.number(),
    y1: z.number(),
    x2: z.number(),
    y2: z.number(),
    strokeColor: z.string(),
    strokeWidth: z.number(),
    strokeStyle: z.enum(["solid", "dashed", "dotted"]).optional(),
    roughness: z.number().optional(),
  }),
  baseElementSchema.extend({
    type: z.enum(["triangle", "diamond", "rectangle", "circle"]),
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
    strokeColor: z.string(),
    fillColor: z.string().optional(),
    strokeWidth: z.number(),
    strokeStyle: z.enum(["solid", "dashed", "dotted"]).optional(),
    fillStyle: z.enum(["none", "hachure", "solid", "cross-hatch"]).optional(),
    roughness: z.number().optional(),
  }),
  baseElementSchema.extend({
    type: z.literal("freehand"),
    points: z.array(pointSchema),
    color: z.string(),
    size: z.number(),
    strokeColor: z.string().optional(),
    strokeWidth: z.number().optional(),
    strokeStyle: z.enum(["solid", "dashed", "dotted"]).optional(),
  }),
  baseElementSchema.extend({
    type: z.literal("arrow"),
    startId: z.string().nullish(),
    endId: z.string().nullish(),
    points: z.tuple([pointSchema, pointSchema]),
    strokeColor: z.string(),
    strokeWidth: z.number(),
    strokeStyle: z.enum(["solid", "dashed", "dotted"]).optional(),
  }),
  baseElementSchema.extend({
    type: z.literal("text"),
    x: z.number(),
    y: z.number(),
    text: z.string(),
    fontSize: z.number(),
    color: z.string(),
    strokeColor: z.string().optional(),
    fontFamily: z.enum(["handwritten", "sans", "mono"]).optional(),
    textAlign: z.enum(["left", "center", "right"]).optional(),
  }),
  baseElementSchema.extend({
    type: z.literal("image"),
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
    src: safeImageSrcSchema,
  }),
]);

export const shareDataSchema = z.array(elementSchema);
export const shareBoardDataSchema = z.object({
  elements: shareDataSchema,
  backgroundColor: z.string().optional(),
  backgroundGrid: z.string().optional(),
});
export const createShareRequestSchema = z
  .object({ data: shareBoardDataSchema })
  .strict();
export const shareTokenSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/, "Invalid share token format");

export const boardIdSchema = z
  .string()
  .min(1)
  .max(36)
  .regex(/^[A-Za-z0-9_-]+$/, "Invalid board ID format");
export const sharedBoardResponseSchema = z.object({
  data: shareBoardDataSchema,
  expiresAt: z.number(),
});
export type Element = z.infer<typeof elementSchema>;
export type SharedBoardData = z.infer<typeof shareBoardDataSchema>;
export type SharedBoardResponse = z.infer<typeof sharedBoardResponseSchema>;
