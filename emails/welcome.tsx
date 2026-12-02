import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
  pixelBasedPreset,
} from "react-email";

type WelcomeEmailProps = {
  firstName?: string | null;
  appUrl: string;
};

export default function WelcomeEmail({ firstName, appUrl }: WelcomeEmailProps) {
  const greeting = firstName?.trim() ? `Hi ${firstName.trim()},` : "Hey,";

  return (
    <Html lang="en">
      <Tailwind
        config={{
          presets: [pixelBasedPreset],
          theme: {
            extend: {
              colors: {
                ink: "#0A0A0A",
                muted: "#5A5A5A",
                line: "#E5E5E5",
                brand: "#111111",
              },
            },
          },
        }}
      >
        <Head />
        <Body className="bg-white font-sans text-ink">
          <Preview>
            Welcome to ShotStudio — App Store screenshots in a minute.
          </Preview>
          <Container className="max-w-[560px] mx-auto px-6 py-10">
            <Section>
              <Text className="text-base font-bold tracking-tight m-0">
                <span style={{ color: "#fb923c" }}>Shot</span>Studio
              </Text>
            </Section>

            <Section className="mt-8">
              <Heading className="text-2xl font-semibold tracking-tight m-0">
                Welcome to ShotStudio
              </Heading>
              <Text className="text-base leading-6 text-ink mt-4 mb-0">
                {greeting}
              </Text>
              <Text className="text-base leading-6 text-ink mt-3 mb-0">
                Upload your app icon and three mobile screenshots, give us your
                app name and tagline, and you&apos;ll have four polished App
                Store images in under a minute. No subscriptions, no design
                tools.
              </Text>
            </Section>

            <Section className="mt-8">
              <Button
                href={`${appUrl}/home`}
                className="bg-brand text-white px-5 py-3 rounded-md text-sm font-medium no-underline box-border"
              >
                Open ShotStudio
              </Button>
            </Section>

            <Hr className="border-line border-solid my-8" />

            <Section>
              <Text className="text-xs leading-5 text-muted m-0">
                <Link href={`${appUrl}/terms`} className="text-muted underline">
                  Terms
                </Link>
                {" · "}
                <Link
                  href={`${appUrl}/privacy`}
                  className="text-muted underline"
                >
                  Privacy
                </Link>
              </Text>
              <Text className="text-xs leading-5 text-muted mt-3 mb-0">
                <Link href={appUrl} className="text-muted underline">
                  shotstudio.dev
                </Link>{" "}
                — App Store screenshots, in a minute.
              </Text>
              <Text className="text-xs leading-5 text-muted mt-1 mb-0">
                © 2026 ShotStudio
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

WelcomeEmail.PreviewProps = {
  firstName: "Alex",
  appUrl: "https://shotstudio.dev",
} satisfies WelcomeEmailProps;

export { WelcomeEmail };
