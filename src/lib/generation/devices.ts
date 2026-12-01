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
      "Render the app's screen inside a modern iPhone 16 Pro device mockup: slim uniform bezels, Dynamic Island, titanium frame, no home button. Keep the device at its natural proportions — do not stretch vertically. Center the phone with breathing room above and below.",
  },
  ipad: {
    id: "ipad",
    label: "iPad",
    aspectRatio: "3:4",
    width: 2064,
    height: 2752,
    mockup:
      "Render the app's screen inside a modern iPad Pro device mockup in portrait: slim uniform bezels on all four sides, rounded display corners, aluminium frame, no home button, no notch. Keep the device at its natural iPad proportions — do not stretch it or make it look like a phone. Center the tablet with breathing room above and below.",
  },
};
