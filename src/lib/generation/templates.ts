import type { DeviceId } from "./devices";

export const TEMPLATE_IDS = ["classic", "split"] as const;

export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const DEFAULT_TEMPLATE: TemplateId = "classic";

export type Template = {
  id: TemplateId;
  label: string;
  description: string;
  devices: readonly DeviceId[];
};

export const TEMPLATES: Record<TemplateId, Template> = {
  classic: {
    id: "classic",
    label: "Classic",
    description: "Your icon first, then one device in each image.",
    devices: ["iphone", "iphone_duo", "ipad"],
  },
  split: {
    id: "split",
    label: "Split iPhone",
    description: "One big iPhone runs across the first two images.",
    devices: ["iphone"],
  },
};

export function templateFits({
  template,
  device,
}: {
  template: TemplateId;
  device: DeviceId;
}): boolean {
  return TEMPLATES[template].devices.includes(device);
}
