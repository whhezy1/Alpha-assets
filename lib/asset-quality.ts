/**
 * Data-quality checks for the Asset registry, used by the backend Assets
 * checker (/api-docs). Each check returns a human-readable issue label; an
 * asset with no issues is considered clean. These checks catch the classic
 * registration typos: duplicated serials, malformed MACs, inverted dates,
 * and status/custodian mismatches.
 */

export type AssetQualityInput = {
  id: string;
  tag: string;
  assetType: string;
  serial: string | null;
  macAddress: string | null;
  imei: string | null;
  status: string;
  custodianId: string | null;
  externalCustodianId?: string | null;
  purchaseDate: Date | null;
  warrantyExpiry: Date | null;
  seats: number | null;
  renewalDate: Date | null;
};

/**
 * Normalizes a MAC address to AA:BB:CC:DD:EE:FF form. Accepts 1–2 digit hex
 * segments separated by ":" or "-" (seeded demo data uses e.g. A4:7:11:…),
 * padding each segment to two digits. Returns null when not a valid MAC.
 */
export function normalizeMacAddress(value: string): string | null {
  const parts = value.trim().split(/[:-]/);
  if (parts.length !== 6) return null;
  if (!parts.every((part) => /^[0-9A-Fa-f]{1,2}$/.test(part))) return null;
  return parts.map((part) => part.toUpperCase().padStart(2, "0")).join(":");
}

export type DuplicateSerialMap = Map<string, Array<{ id: string; tag: string }>>;

/** Normalized-serial → assets carrying it. Built once per scan so duplicate
 * detection is O(n) instead of an O(n²) find-per-asset. */
export function buildDuplicateSerialMap(all: AssetQualityInput[]): DuplicateSerialMap {
  const map: DuplicateSerialMap = new Map();
  for (const other of all) {
    const key = (other.serial?.trim().toLowerCase() ?? "");
    if (!key) continue;
    const list = map.get(key) ?? [];
    list.push({ id: other.id, tag: other.tag });
    map.set(key, list);
  }
  return map;
}

export function checkAsset(
  asset: AssetQualityInput,
  all: AssetQualityInput[],
  dupMap?: DuplicateSerialMap,
): string[] {
  const issues: string[] = [];
  const serial = asset.serial?.trim() ?? "";

  if (serial) {
    const key = serial.toLowerCase();
    const list = dupMap?.get(key);
    const duplicate = list
      ? list.find((other) => other.id !== asset.id)
      : all.find(
          (other) =>
            other.id !== asset.id &&
            (other.serial?.trim().toLowerCase() ?? "") === key,
        );
    if (duplicate) issues.push(`Duplicate serial — also on ${duplicate.tag}`);
  } else if (asset.assetType === "HARDWARE") {
    issues.push("Missing serial number");
  }

  const mac = asset.macAddress?.trim() ?? "";
  if (mac && !normalizeMacAddress(mac)) issues.push("MAC address format looks wrong");

  const imei = asset.imei?.trim() ?? "";
  if (imei && !/^\d{15}$/.test(imei.replace(/\s/g, ""))) issues.push("IMEI should be 15 digits");

  if (asset.purchaseDate && asset.warrantyExpiry && asset.warrantyExpiry < asset.purchaseDate) {
    issues.push("Warranty ends before purchase");
  }
  if (asset.purchaseDate && asset.purchaseDate.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    issues.push("Purchase date is in the future");
  }

  if (asset.status === "Assigned" && !asset.custodianId && !asset.externalCustodianId) {
    issues.push("Assigned but no custodian");
  }
  if ((asset.status === "In Stock" || asset.status === "Ordered") && (asset.custodianId || asset.externalCustodianId)) {
    issues.push("Available but custodian still set");
  }

  if (asset.assetType === "SOFTWARE") {
    if (!asset.seats) issues.push("No licence seats recorded");
    if (!asset.renewalDate) issues.push("No renewal date");
  }

  return issues;
}

/** Maps every asset id to its issue list (empty array = clean). */
export function assetIssuesMap(assets: AssetQualityInput[]): Map<string, string[]> {
  const dupMap = buildDuplicateSerialMap(assets);
  return new Map(assets.map((asset) => [asset.id, checkAsset(asset, assets, dupMap)]));
}
