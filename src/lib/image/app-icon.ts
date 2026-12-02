const APP_ICON_TYPES = ["image/png", "image/jpeg"];

export function appIconProblem({
  type,
  width,
  height,
}: {
  type: string;
  width: number;
  height: number;
}): string | null {
  if (!APP_ICON_TYPES.includes(type)) {
    return "Please upload your app icon as a PNG or JPEG.";
  }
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
