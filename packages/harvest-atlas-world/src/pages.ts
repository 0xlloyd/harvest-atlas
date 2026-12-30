// Addresses of the readable pages that packages/harvest-atlas-site builds around the globe.
import { atlas } from 'harvest-atlas';
import type { Region } from 'harvest-atlas';

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** `in-season/united-states/florida/`. A region sits under its country, so two Georgias can coexist. */
export function regionPath(region: Region): string {
  const parent = region.parent && atlas.getRegion(region.parent);
  return `${parent ? regionPath(parent) : 'in-season/'}${slug(region.name)}/`;
}

export const cropPath = (id: string) => `crops/${id}/`;
