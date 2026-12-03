export interface UnitOwnershipInput {
  isOwnedByOwner: boolean;
  ownerId?: number;
  ownerCommissionRate?: number;
}

// Owner units keep the chosen owner and commission.
// Company units are stored with no owner and no commission (anything else sent is ignored).
export function unitOwnership(unit: UnitOwnershipInput) {
  return unit.isOwnedByOwner
    ? { ownerId: unit.ownerId!, ownerCommissionRate: unit.ownerCommissionRate! }
    : { ownerId: null, ownerCommissionRate: null };
}
