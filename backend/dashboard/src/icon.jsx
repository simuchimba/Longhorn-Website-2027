import icons from "../icons.json";

export function Icon({ name, size = 20 }) {
  // Our own bundled file, never user input.
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icons[name] ?? icons.layers }} />
  );
}
