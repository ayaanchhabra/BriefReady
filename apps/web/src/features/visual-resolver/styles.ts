export const aspects = ['colours', 'typography', 'layout', 'spacing', 'buttons', 'images', 'animation'] as const;
export type Aspect = typeof aspects[number];
export type Choices = Record<Aspect, string>;

// Each option name maps to the Tailwind classes used in the preview.
export const options: Record<Aspect, Record<string, string>> = {
  colours: { 'Black and white': 'bg-[#fff] text-black', 'Dark and gold': 'bg-stone-900 text-amber-200', 'Navy and white': 'bg-[#f8fafc] text-blue-900', 'Bright pink and yellow': 'bg-yellow-100 text-pink-700', 'Dark with neon blue': 'bg-slate-950 text-cyan-300', 'Cream and dark red': 'bg-orange-50 text-red-900' },
  typography: { 'Clean sans': 'font-sans', 'Classic serif': 'font-serif', 'Typewriter': 'font-mono' },
  layout: { 'Centred': 'text-center', 'Left aligned': 'text-left', 'Side by side': 'text-left sm:grid sm:grid-cols-2 sm:gap-4' },
  spacing: { 'Compact': 'p-3 space-y-2', 'Comfortable': 'p-6 space-y-4', 'Very open': 'p-10 space-y-8' },
  buttons: { 'Square': 'rounded-none', 'Slightly rounded': 'rounded-md', 'Pill': 'rounded-full' },
  images: { 'Sharp edges': 'rounded-none', 'Rounded': 'rounded-2xl', 'Circle': 'rounded-full aspect-square mx-auto' },
  animation: { 'None': '', 'Gentle': 'motion-safe:transition-transform motion-safe:hover:scale-105', 'Lively': 'motion-safe:animate-bounce' },
};

const make = (...v: string[]) => Object.fromEntries(aspects.map((a, i) => [a, v[i]])) as Choices;
export const templates: Record<string, Choices> = {
  Minimalist: make('Black and white', 'Clean sans', 'Left aligned', 'Very open', 'Square', 'Sharp edges', 'None'),
  Luxury: make('Dark and gold', 'Classic serif', 'Centred', 'Very open', 'Square', 'Sharp edges', 'Gentle'),
  Corporate: make('Navy and white', 'Clean sans', 'Side by side', 'Comfortable', 'Slightly rounded', 'Rounded', 'None'),
  Playful: make('Bright pink and yellow', 'Clean sans', 'Centred', 'Comfortable', 'Pill', 'Circle', 'Lively'),
  Futuristic: make('Dark with neon blue', 'Typewriter', 'Side by side', 'Compact', 'Pill', 'Rounded', 'Gentle'),
  Editorial: make('Cream and dark red', 'Classic serif', 'Side by side', 'Comfortable', 'Square', 'Sharp edges', 'None'),
};
