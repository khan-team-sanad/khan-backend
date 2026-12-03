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

// Listed in the 400 error of POST /bookings/confirm when a tool was taken and has no replacement.
export interface UnavailableTool {
  toolId: number;
  name: string;
  unavailableCount: number;
}
