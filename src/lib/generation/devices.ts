export const DEVICE_IDS = ["iphone", "ipad"] as const;

export type DeviceId = (typeof DEVICE_IDS)[number];

export const DEFAULT_DEVICE: DeviceId = "iphone";

export type Device = {
  id: DeviceId;
  label: string;
  aspectRatio: string;
  width: number;
  height: number;
  mockup: string;
};

export const DEVICES: Record<DeviceId, Device> = {
  iphone: {
    id: "iphone",
    label: "iPhone",
    aspectRatio: "9:16",
    width: 1290,
    height: 2796,
    mockup:
      "a modern iPhone 16 Pro mockup at its natural proportions: slim uniform bezels, Dynamic Island, titanium frame. The whole phone is visible, centered, with breathing room below it.",
  },
  ipad: {
    id: "ipad",
    label: "iPad",
    aspectRatio: "3:4",
    width: 2064,
    height: 2752,
    mockup:
      "a modern iPad Pro mockup in portrait at its natural tablet proportions: slim uniform bezels on all four sides, rounded display corners, aluminium frame, full-screen display. The whole tablet is visible, centered, with breathing room below it.",
  },
};
