/** SVG rendered into an Image needs an explicit namespace to decode in browsers. */
export function createQrImageDataUrl(svgMarkup: string): string {
  const imageMarkup = svgMarkup.replace(
    /^<svg\b/,
    '<svg xmlns="http://www.w3.org/2000/svg"',
  );
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(imageMarkup)}`;
}
