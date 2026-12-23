import type { TemplateId } from "@/lib/generation/templates";
import { cn } from "@/lib/utils";

type Screens = readonly [
  string | undefined,
  string | undefined,
  string | undefined,
];

function Picture({ src, className }: { src?: string; className: string }) {
  return (
    <span
      className={cn("block bg-foreground/20 bg-cover bg-top", className)}
      style={src ? { backgroundImage: `url("${src}")` } : undefined}
    />
  );
}

function Phone({ src, className }: { src?: string; className: string }) {
  return (
    <span
      className={cn(
        "absolute block aspect-[1290/2796] overflow-hidden rounded-[12%/5.5%] bg-black p-[2px] ring-1 ring-foreground/30",
        className,
      )}
    >
      <Picture src={src} className="h-full w-full rounded-[10%/4.6%]" />
    </span>
  );
}

function Headline({ className }: { className: string }) {
  return (
    <span className={cn("absolute block space-y-1", className)}>
      <span className="block h-1 rounded-full bg-foreground/70" />
      <span className="mx-auto block h-1 w-2/3 rounded-full bg-foreground/70" />
    </span>
  );
}

const TILE =
  "relative block aspect-[1290/2796] overflow-hidden rounded-md bg-foreground/10";

function ShotTile({ src }: { src?: string }) {
  return (
    <span className={TILE}>
      <Headline className="inset-x-[18%] top-[9%]" />
      <Phone src={src} className="left-[14%] top-[24%] w-[72%]" />
    </span>
  );
}

function BrandHeroTile({ icon }: { icon?: string }) {
  return (
    <span className={TILE}>
      <Picture
        src={icon}
        className="absolute left-[28%] top-[30%] aspect-square w-[44%] rounded-[22%]"
      />
      <Headline className="inset-x-[18%] top-[56%]" />
    </span>
  );
}

function SplitTile({
  half,
  icon,
  screen,
}: {
  half: "left" | "right";
  icon?: string;
  screen?: string;
}) {
  return (
    <span className={TILE}>
      <span
        className={cn(
          "absolute inset-y-0 block w-[200%]",
          half === "left" ? "left-0" : "-left-full",
        )}
      >
        <Picture
          src={icon}
          className="absolute left-[7%] top-[7%] aspect-square w-[15%] rounded-[22%]"
        />
        <Headline className="left-[66%] right-[8%] top-[9%]" />
        <Phone
          src={screen}
          className="left-[24%] top-[27%] w-[52%] rotate-[15deg]"
        />
      </span>
    </span>
  );
}

export function TemplatePreview({
  template,
  icon,
  screens,
}: {
  template: TemplateId;
  icon?: string;
  screens: Screens;
}) {
  return (
    <span aria-hidden="true" className="grid grid-cols-4 gap-1.5">
      {template === "split" ? (
        <>
          <SplitTile half="left" icon={icon} screen={screens[0]} />
          <SplitTile half="right" icon={icon} screen={screens[0]} />
        </>
      ) : (
        <>
          <BrandHeroTile icon={icon} />
          <ShotTile src={screens[0]} />
        </>
      )}
      <ShotTile src={screens[1]} />
      <ShotTile src={screens[2]} />
    </span>
  );
}
