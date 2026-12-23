declare module "cloudflare:workers" {
  export const env: {
    IMAGES: {
      info(
        stream: ReadableStream<Uint8Array>,
      ): Promise<
        | { format: "image/svg+xml" }
        | { format: string; width: number; height: number }
      >;
      input(stream: ReadableStream<Uint8Array>): {
        transform(options: {
          trim?: { left: number } | { right: number };
          width: number;
          height: number;
          fit: "cover";
        }): {
          output(options: {
            format: "image/png" | "rgba";
          }): Promise<{ response(): Response }>;
        };
      };
    };
  };
}
