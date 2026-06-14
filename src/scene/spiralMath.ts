export const PHI = (1 + Math.sqrt(5)) / 2;
export const B = Math.log(PHI) / (Math.PI / 2);

export function getPoint(
  theta: number,
  a = 1,
  offsetX = 0,
  offsetY = 0
): { x: number; y: number; r: number; theta: number } {
  const r = a * Math.exp(B * theta);
  return {
    x: offsetX + r * Math.cos(theta),
    y: offsetY + r * Math.sin(theta),
    r,
    theta,
  };
}

export function getTangent(theta: number, a = 1) {
  const r = a * Math.exp(B * theta);
  const dr = r * B;
  const dx = dr * Math.cos(theta) - r * Math.sin(theta);
  const dy = dr * Math.sin(theta) + r * Math.cos(theta);
  const len = Math.sqrt(dx * dx + dy * dy);
  return { x: dx / len, y: dy / len };
}

export function generatePoints(
  count: number,
  a: number,
  offsetX: number,
  offsetY: number,
  startTheta = 0,
  thetaStep = 0.5
) {
  const points: { x: number; y: number; r: number; theta: number; index: number }[] = [];
  for (let i = 0; i < count; i++) {
    const theta = startTheta + i * thetaStep;
    const point = getPoint(theta, a, offsetX, offsetY);
    points.push({ ...point, index: i });
  }
  return points;
}
