import type { AreaPoint } from "@/services/dineInLocationService";

// Local planar approximation is accurate enough for a small editor preview.
// PostGIS remains authoritative when the restaurant saves the perimeter.
export function estimatePolygonAreaSquareMeters(points: AreaPoint[]): number {
  if (points.length < 3) return 0;

  const radians = Math.PI / 180;
  const metresPerRadian = 6_371_008.8;
  const latitude = points.reduce((sum, point) => sum + point[1], 0) / points.length;
  const xScale = metresPerRadian * Math.cos(latitude * radians) * radians;
  const yScale = metresPerRadian * radians;
  const [originLongitude, originLatitude] = points[0];

  let doubleArea = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    const currentX = (current[0] - originLongitude) * xScale;
    const currentY = (current[1] - originLatitude) * yScale;
    const nextX = (next[0] - originLongitude) * xScale;
    const nextY = (next[1] - originLatitude) * yScale;
    doubleArea += currentX * nextY - nextX * currentY;
  }

  return Math.abs(doubleArea) / 2;
}
