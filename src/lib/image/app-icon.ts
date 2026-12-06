import { BRIEF_MESSAGES, isBriefImageType } from "@/lib/generation/brief";

export function appIconProblem({
  type,
  width,
  height,
}: {
  type: string;
  width: number;
  height: number;
}): string | null {
  if (!isBriefImageType(type)) return BRIEF_MESSAGES.appIconType;
  if (width !== height) {
    return "Please upload a square app icon, such as your 1024×1024 PNG.";
  }
  return null;
}

export async function checkAppIcon(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  try {
    return appIconProblem({
      type: file.type,
      width: bitmap.width,
      height: bitmap.height,
    });
  } finally {
    bitmap.close();
  }
}
