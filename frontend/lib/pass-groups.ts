import type { DigitalPass } from '@/types/campaign';

export interface PassDesignGroup {
  key: string;
  baseName: string;
  pass: DigitalPass | null;
  ficha: DigitalPass | null;
  passIds: string[];
  description: string;
}

/**
 * Extrae el nombre base de un DigitalPass eliminando sufijos ("(Pase)", "(Ficha)")
 * o prefijos ("Pase ", "Ficha ") para poder emparejar ambos stickers del mismo diseño.
 */
export function extractPassBaseName(rawName: string): string {
  const trimmed = rawName.trim();
  const withoutSuffix = trimmed.replace(/\s*\((Pase|Ficha)\)\s*$/i, '').trim();
  if (withoutSuffix !== trimmed && withoutSuffix.length > 0) {
    return withoutSuffix;
  }
  const withoutPrefix = trimmed.replace(/^(Pase|Ficha)\s+/i, '').trim();
  if (withoutPrefix !== trimmed && withoutPrefix.length > 0) {
    return withoutPrefix;
  }
  return trimmed;
}

export function groupDigitalPasses(passes: DigitalPass[] | undefined): PassDesignGroup[] {
  if (!passes || passes.length === 0) return [];

  const groupsMap = new Map<string, PassDesignGroup>();

  for (const item of passes) {
    const baseName = extractPassBaseName(item.name);
    const normalizedKey = baseName.toLowerCase();
    const isFicha = item.kind === 'FICHA';

    const existing = groupsMap.get(normalizedKey);
    if (!existing) {
      groupsMap.set(normalizedKey, {
        key: normalizedKey,
        baseName,
        pass: isFicha ? null : item,
        ficha: isFicha ? item : null,
        passIds: [item.id],
        description: item.description,
      });
      continue;
    }

    if (isFicha && !existing.ficha) {
      existing.ficha = item;
    } else if (!isFicha && !existing.pass) {
      existing.pass = item;
    } else {
      // Si ya existía uno del mismo tipo con ese nombre base, crear un grupo separado
      const fallbackKey = `${normalizedKey}::${item.id}`;
      groupsMap.set(fallbackKey, {
        key: fallbackKey,
        baseName: item.name,
        pass: isFicha ? null : item,
        ficha: isFicha ? item : null,
        passIds: [item.id],
        description: item.description,
      });
      continue;
    }

    existing.passIds = [existing.pass?.id, existing.ficha?.id].filter(
      (id): id is string => Boolean(id),
    );
  }

  return Array.from(groupsMap.values());
}

export function isPassGroupSelected(group: PassDesignGroup, selectedIds: string[]): boolean {
  return group.passIds.some((id) => selectedIds.includes(id));
}

export function togglePassGroupSelection(group: PassDesignGroup, selectedIds: string[]): string[] {
  const groupSet = new Set(group.passIds);
  if (isPassGroupSelected(group, selectedIds)) {
    return selectedIds.filter((id) => !groupSet.has(id));
  }
  const merged = new Set(selectedIds);
  for (const id of group.passIds) {
    merged.add(id);
  }
  return Array.from(merged);
}

export function getGroupVariantLabel(group: PassDesignGroup): string {
  if (group.pass && group.ficha) return 'Pase + Ficha';
  if (group.pass) return 'Solo Pase';
  return 'Solo Ficha';
}
