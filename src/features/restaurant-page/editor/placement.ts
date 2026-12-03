import { canPlaceBlock, getTemplate } from "../templateRegistry";
import type { PageBlock, PageConfig } from "../types";

const copyConfig = (config: PageConfig): PageConfig => ({
  ...config,
  blocks: config.blocks.map((block) => ({
    ...block,
    settings: { ...block.settings, actions: block.settings.actions?.map((action) => ({ ...action })) },
  })),
});

const normalizeZoneOrder = (blocks: PageBlock[], zoneId: string): PageBlock[] => {
  const ordered = blocks
    .filter((block) => block.zone === zoneId)
    .sort((left, right) => left.order - right.order)
    .map((block, index) => ({ ...block, order: index }));

  return blocks.map((block) => ordered.find((candidate) => candidate.id === block.id) ?? block);
};

export function moveBlockToZone(
  config: PageConfig,
  blockId: string,
  targetZoneId: string,
): PageConfig {
  const block = config.blocks.find((candidate) => candidate.id === blockId);
  const template = getTemplate(config.templateId);
  const targetZone = template.zones.find((zone) => zone.id === targetZoneId);

  if (!block || !targetZone || !canPlaceBlock(template, block, targetZoneId)) return config;

  const enabledInTarget = config.blocks.filter(
    (candidate) => candidate.id !== blockId && candidate.zone === targetZoneId && candidate.enabled,
  ).length;
  if (block.enabled && enabledInTarget >= targetZone.maxBlocks) return config;

  const next = copyConfig(config);
  const moved = next.blocks.find((candidate) => candidate.id === blockId)!;
  const sourceZoneId = moved.zone;
  moved.zone = targetZoneId;
  moved.order = Math.max(-1, ...next.blocks
    .filter((candidate) => candidate.id !== blockId && candidate.zone === targetZoneId)
    .map((candidate) => candidate.order)) + 1;

  next.blocks = normalizeZoneOrder(next.blocks, sourceZoneId);
  next.blocks = normalizeZoneOrder(next.blocks, targetZoneId);
  return next;
}

export function reorderBlockInZone(
  config: PageConfig,
  blockId: string,
  direction: "up" | "down",
): PageConfig {
  const block = config.blocks.find((candidate) => candidate.id === blockId);
  if (!block) return config;

  const zoneBlocks = config.blocks
    .filter((candidate) => candidate.zone === block.zone)
    .sort((left, right) => left.order - right.order);
  const index = zoneBlocks.findIndex((candidate) => candidate.id === blockId);
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || targetIndex < 0 || targetIndex >= zoneBlocks.length) return config;

  const next = copyConfig(config);
  const nextZoneBlocks = next.blocks
    .filter((candidate) => candidate.zone === block.zone)
    .sort((left, right) => left.order - right.order);
  [nextZoneBlocks[index], nextZoneBlocks[targetIndex]] = [nextZoneBlocks[targetIndex], nextZoneBlocks[index]];
  nextZoneBlocks.forEach((candidate, order) => {
    candidate.order = order;
  });
  return next;
}
