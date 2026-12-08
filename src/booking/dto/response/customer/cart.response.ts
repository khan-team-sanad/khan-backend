// Shapes returned to the customer by the cart endpoints.

// A package tool that could not be added in full (POST /bookings/cart/items with packageId).
export interface MissingTool {
  toolId: number;
  name: string;
  requested: number;
  added: number;
}

// Returned as `notice` when a package was only partly available.
export interface PackageNotice {
  message: string;
  missingTools: MissingTool[];
}

// The cart's temporary hold (`hold` on every cart response).
export interface CartHold {
  expiresAt: Date | null;
  isActive: boolean;
  message: string;
}

// A cart line removed at confirm because its tool was deactivated or no copy was left.
export interface UnavailableTool {
  toolId: number;
  name: string;
  unavailableCount: number;
}

// Body of the 409 error of POST /bookings/confirm when the cart had to be changed (C14, C82).
// The changes are already saved; the customer reviews the cart and confirms again.
export interface CartChangedNotice {
  message: string;
  removedTools: UnavailableTool[];
  splitPackages: { packageId: number; name: string }[];
}

// Tools the customer may tick on confirm. A tool with no fee is listed under unsupportedTools and is simply not offered.
export interface TechnicianPreview {
  fee: number;
  available: boolean;
  selectableTools: { id: number; name: string; technicianFee: number }[];
  unsupportedTools: string[];
}
